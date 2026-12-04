#!/usr/bin/env node
/**
 * QQBot 数据库同步导出（本地 -> 云端 / 任意库之间）
 *
 * 只依赖项目已有的 mysql2，不依赖 mysqldump，Windows 直接用。
 * 生成的是幂等 SQL（INSERT ... ON DUPLICATE KEY UPDATE），云端可重复导入。
 *
 * 用法：
 *   node scripts/sync-db.mjs                          # 最近 2 天增量，写 deploy/sync/*.sql
 *   node scripts/sync-db.mjs --days 3
 *   node scripts/sync-db.mjs --since 2026-12-02       # 指定起始时间
 *   node scripts/sync-db.mjs --full                   # 全量
 *   node scripts/sync-db.mjs --from cloud             # 从云端反向导（读 .env.cloud）
 *   node scripts/sync-db.mjs --from .env.other        # 换任意配置文件
 *   node scripts/sync-db.mjs --to qqbot_test          # 文件里的 USE 换成别的库
 *   node scripts/sync-db.mjs --to cloud --apply       # 导完直接写进云端库
 *   node scripts/sync-db.mjs --tables members,mutes --exclude settings
 *
 * 连接配置：
 *   --from local（默认）读 .env 的 QQBOT_DB_HOST/PORT/USER/PASSWORD/NAME
 *   --from cloud        读 .env.cloud，优先 QQBOT_SYNC_DB_*，也兼容 QQBOT_DB_*
 *   其它值当作 env 文件路径，同样先 SYNC 再 DB
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mysql from 'mysql2/promise';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/* ---------------------------------------------------------------- 参数 */

function die(msg) {
  console.error(`\x1b[31m  ✗ ${msg}\x1b[0m`);
  process.exit(1);
}

function info(msg) {
  console.log(`\x1b[36m  · ${msg}\x1b[0m`);
}

function ok(msg) {
  console.log(`\x1b[32m  ✓ ${msg}\x1b[0m`);
}

function usage() {
  console.log(`
QQBot 数据同步导出

  node scripts/sync-db.mjs [选项]

选项
  --from <local|cloud|env文件>  源库，默认 local（读 .env）
  --to   <local|cloud|库名>     目标库：写进 SQL 的 USE，--apply 时也写这里
  --since <时间>                起始时间，如 2026-12-02 / "2026-12-02 08:00"
  --days <n>                    最近 n 天（默认 2，--since 优先）
  --full                        全量，忽略时间
  --tables <a,b>                只导这些表（可不带 bot_ 前缀）
  --exclude <a,b>               排除这些表
  --out <路径>                  输出文件（默认 deploy/sync/qqbot-sync-<时间>.sql）
  --apply                       导出后直接写入目标库
  --dry-run                     只统计，不写文件不写库
  --no-use                      不生成 USE 语句（导入时自己指定库）
  --verbose                     打印每张表的条数
  -h, --help                    显示本帮助
`);
}

function parseArgs(argv) {
  const opts = {
    from: 'local',
    to: null,
    since: null,
    days: 2,
    full: false,
    tables: null,
    exclude: [],
    out: null,
    apply: false,
    dryRun: false,
    use: true,
    verbose: false,
  };
  const need = (i, flag) => {
    const v = argv[i + 1];
    if (v === undefined) die(`${flag} 缺少参数值`);
    return v;
  };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    switch (arg) {
      case '--from': opts.from = need(i, arg); i += 1; break;
      case '--to': opts.to = need(i, arg); i += 1; break;
      case '--since': opts.since = need(i, arg); i += 1; break;
      case '--days': opts.days = Number(need(i, arg)); i += 1; break;
      case '--full': opts.full = true; break;
      case '--tables': opts.tables = need(i, arg).split(',').map((s) => s.trim()).filter(Boolean); i += 1; break;
      case '--exclude': opts.exclude.push(...need(i, arg).split(',').map((s) => s.trim()).filter(Boolean)); i += 1; break;
      case '--out': opts.out = need(i, arg); i += 1; break;
      case '--apply': opts.apply = true; break;
      case '--dry-run': opts.dryRun = true; break;
      case '--no-use': opts.use = false; break;
      case '--verbose': opts.verbose = true; break;
      case '-h':
      case '--help': usage(); process.exit(0); break;
      default: die(`未知参数 ${arg}（--help 看用法）`);
    }
  }
  if (!Number.isFinite(opts.days) || opts.days <= 0) die('--days 需要正数');
  if (opts.dryRun && opts.apply) die('--dry-run 和 --apply 不能一起用');
  return opts;
}

/* ------------------------------------------------------------ env 读取 */

function readEnvFile(file) {
  if (!fs.existsSync(file)) return null;
  const map = {};
  for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    const m = /^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/.exec(line);
    if (!m) continue;
    let value = m[2].trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    map[m[1]] = value;
  }
  return map;
}

/** local/cloud/env 文件 -> 连接信息 */
function resolveConn(spec) {
  const isLocal = spec === 'local';
  const isCloud = spec === 'cloud';
  let file;
  if (isLocal) file = path.join(ROOT, '.env');
  else if (isCloud) file = path.join(ROOT, '.env.cloud');
  else file = path.resolve(ROOT, spec);

  const env = readEnvFile(file);
  if (!env) {
    const hint = isCloud
      ? '\n    复制 .env 为 .env.cloud，把 QQBOT_DB_HOST 等改成云端连接即可。'
      : '';
    die(`找不到配置文件 ${file}${hint}`);
  }

  const pick = (...keys) => {
    for (const key of keys) {
      if (env[key] !== undefined && env[key] !== '') return env[key];
    }
    return undefined;
  };

  const prefixes = isLocal ? ['QQBOT_DB_'] : ['QQBOT_SYNC_DB_', 'QQBOT_DB_'];
  const get = (field) => pick(...prefixes.map((p) => `${p}${field}`));

  const database = get('NAME');
  if (!database) die(`${file} 里没读到库名（QQBOT_DB_NAME）`);

  return {
    label: isLocal ? 'local' : isCloud ? 'cloud' : spec,
    file,
    host: get('HOST') || '127.0.0.1',
    port: Number(get('PORT') || 3306),
    user: get('USER') || 'root',
    password: get('PASSWORD') || '',
    database,
    prefix: get('PREFIX') || 'bot_',
  };
}

/* ------------------------------------------------------------ 表策略 */

/**
 * 能按时间增量的表；没登记的表默认全量（安全）。
 * 这些列都会随记录更新而变化（ON UPDATE CURRENT_TIMESTAMP），所以增量不会漏掉改过的行。
 */
const TIME_COLUMN = {
  checkins: 'updated_at',
  countdowns: 'created_at',
  logs: 'time',
  messages: 'received_at',
  members: 'last_seen',
  member_names: 'changed_at',
  command_usage: 'used_at',
  mc_bindings: 'bound_at',
  mc_quota: 'updated_at',
  group_config: 'updated_at',
  events: 'received_at',
  keywords: 'created_at',
  ai_sessions: 'updated_at',
  ai_logs: 'created_at',
  mod_settings: 'updated_at',
  mod_violations: 'created_at',
  game_stats: 'updated_at',
  member_profiles: 'updated_at',
  gacha_logs: 'created_at',
  settings: 'updated_at',
};

/** 会被就地改、但时间列不可靠（或无时间列）的表，一律全量；这些表都很小。 */
const FULL_TABLES = new Set(['mutes', 'schedules', 'feeds', 'send_targets', 'meta']);

/* ------------------------------------------------------------ SQL 生成 */

function quoteIdent(name) {
  return `\`${String(name).replace(/`/g, '``')}\``;
}

function sqlLiteral(value) {
  if (value === null || value === undefined) return 'NULL';
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) return 'NULL';
    return String(value);
  }
  if (typeof value === 'bigint') return value.toString();
  if (typeof value === 'boolean') return value ? '1' : '0';
  if (Buffer.isBuffer(value)) return `X'${value.toString('hex')}'`;
  if (value instanceof Date) {
    const p = (n, w = 2) => String(n).padStart(w, '0');
    const base = `${value.getFullYear()}-${p(value.getMonth() + 1)}-${p(value.getDate())} `
      + `${p(value.getHours())}:${p(value.getMinutes())}:${p(value.getSeconds())}`;
    return `'${base}.${p(value.getMilliseconds(), 3)}'`;
  }
  const text = String(value)
    .replace(/\\/g, '\\\\')
    .replace(/'/g, "\\'")
    .replace(/\0/g, '\\0')
    .replace(/\n/g, '\\n')
    .replace(/\r/g, '\\r')
    .replace(/\x1a/g, '\\Z');
  return `'${text}'`;
}

/** 生成幂等 INSERT 语句数组（按 chunk 分块，避免单条过长） */
function buildInsert(table, columns, pkColumns, rows, chunkSize = 100) {
  if (rows.length === 0) return [];
  const tableSql = quoteIdent(table);
  const colsSql = columns.map(quoteIdent).join(', ');
  const pk = new Set(pkColumns);
  const updatable = columns.filter((c) => !pk.has(c));

  const statements = [];
  for (let i = 0; i < rows.length; i += chunkSize) {
    const chunk = rows.slice(i, i + chunkSize);
    const values = chunk
      .map((row) => `(${columns.map((c) => sqlLiteral(row[c])).join(', ')})`)
      .join(',\n');
    let tail;
    if (updatable.length === 0) {
      // 纯主键表（如 bot_meta）重复就跳过
      tail = 'ON DUPLICATE KEY UPDATE ' + quoteIdent(columns[0]) + ' = ' + quoteIdent(columns[0]);
    } else {
      tail = `ON DUPLICATE KEY UPDATE ${updatable
        .map((c) => `${quoteIdent(c)} = VALUES(${quoteIdent(c)})`)
        .join(', ')}`;
    }
    statements.push(`INSERT INTO ${tableSql} (${colsSql}) VALUES\n${values}\n${tail};`);
  }
  return statements;
}

/* ------------------------------------------------------------ 主流程 */

const TABLE_LABELS = {
  checkins: '签到/积分',
  countdowns: '倒计时',
  logs: '运行日志',
  messages: '消息流水',
  members: '群友',
  member_names: '改名记录',
  command_usage: '命令统计',
  mc_bindings: 'MC 绑定',
  mc_quota: '名额',
  group_config: '群配置',
  send_targets: '常用目标',
  events: '事件流水',
  keywords: '关键词',
  ai_sessions: 'AI 会话',
  ai_logs: 'AI 对话',
  mod_settings: '管理设置',
  mod_violations: '违规记录',
  mutes: '禁言记录',
  schedules: '定时任务',
  game_stats: '游戏数据',
  feeds: '订阅源',
  member_profiles: '群友档案',
  gacha_logs: '抽卡记录',
  settings: '设置',
  meta: '迁移标记',
};

function shortName(table, prefix) {
  return table.startsWith(prefix) ? table.slice(prefix.length) : table;
}

function padTime(input) {
  // 2026-12-02 -> 2026-12-02 00:00:00；2026-12-02 08:00 -> 补秒
  const m = /^(\d{4}-\d{2}-\d{2})(?:[ T](\d{2}:\d{2})(:\d{2})?)?$/.exec(input.trim());
  if (!m) die(`时间格式不对：${input}（用 2026-12-02 或 "2026-12-02 08:00"）`);
  return `${m[1]} ${m[2] ? (m[3] ? m[2] + m[3] : `${m[2]}:00`) : '00:00:00'}`;
}

function stamp(date = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}${p(date.getMonth() + 1)}${p(date.getDate())}`
    + `-${p(date.getHours())}${p(date.getMinutes())}${p(date.getSeconds())}`;
}

function humanTime(date = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${p(date.getMonth() + 1)}-${p(date.getDate())} `
    + `${p(date.getHours())}:${p(date.getMinutes())}:${p(date.getSeconds())}`;
}

function formatSize(bytes) {
  if (bytes >= 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
  if (bytes >= 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${bytes} B`;
}

async function connect(conn, { withDatabase = true } = {}) {
  const config = {
    host: conn.host,
    port: conn.port,
    user: conn.user,
    password: conn.password,
    charset: 'utf8mb4',
    dateStrings: true, // DATETIME 原样返回字符串，避免时区偏移
    supportBigNumbers: true,
    bigNumberStrings: true,
  };
  if (withDatabase) config.database = conn.database;
  try {
    return await mysql.createConnection(config);
  } catch (error) {
    die(`连不上 ${conn.user}@${conn.host}:${conn.port}/${withDatabase ? conn.database : ''}\n    ${error.message}`);
  }
}

async function listTables(db, prefix, database) {
  const escaped = prefix.replace(/[\\%_]/g, (c) => `\\${c}`);
  const [rows] = await db.query(
    `SELECT TABLE_NAME AS name FROM information_schema.TABLES
      WHERE TABLE_SCHEMA = ? AND TABLE_NAME LIKE ? ORDER BY TABLE_NAME`,
    [database, `${escaped}%`],
  );
  return rows.map((r) => r.name);
}

async function columnsOf(db, tables, database) {
  if (tables.length === 0) return new Map();
  const [rows] = await db.query(
    `SELECT TABLE_NAME AS tbl, COLUMN_NAME AS col, EXTRA AS extra
       FROM information_schema.COLUMNS
      WHERE TABLE_SCHEMA = ? AND TABLE_NAME IN (?)
      ORDER BY TABLE_NAME, ORDINAL_POSITION`,
    [database, tables],
  );
  const map = new Map();
  for (const row of rows) {
    // 只跳过真正的生成列（VIRTUAL/STORED GENERATED）；
    // 时间列的 DEFAULT_GENERATED 是默认值标记，必须保留。
    if (/\b(?:VIRTUAL|STORED)\s+GENERATED\b/i.test(row.extra ?? '')) continue;
    if (!map.has(row.tbl)) map.set(row.tbl, []);
    map.get(row.tbl).push(row.col);
  }
  return map;
}

async function pkOf(db, tables, database) {
  if (tables.length === 0) return new Map();
  const [rows] = await db.query(
    `SELECT TABLE_NAME AS tbl, COLUMN_NAME AS col
       FROM information_schema.STATISTICS
      WHERE TABLE_SCHEMA = ? AND TABLE_NAME IN (?) AND INDEX_NAME = 'PRIMARY'
      ORDER BY TABLE_NAME, SEQ_IN_INDEX`,
    [database, tables],
  );
  const map = new Map();
  for (const row of rows) {
    if (!map.has(row.tbl)) map.set(row.tbl, []);
    map.get(row.tbl).push(row.col);
  }
  return map;
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const source = resolveConn(opts.from);
  const target = opts.to ? resolveConn(/^(local|cloud)$/.test(opts.to) ? opts.to : 'local') : null;
  const targetDb = opts.to
    ? (target && /^(local|cloud)$/.test(opts.to) ? target.database : opts.to)
    : source.database;

  // 时间范围
  let since = null;
  if (!opts.full) {
    if (opts.since) since = padTime(opts.since);
    else since = padTime(humanTime(new Date(Date.now() - opts.days * 86400_000)));
  }

  const startedAt = new Date();
  const db = await connect(source);
  let tables;
  try {
    tables = await listTables(db, source.prefix, source.database);
  } finally {
    // 连接留着继续查，这里不关
  }
  if (tables.length === 0) die(`${source.database} 里没有 ${source.prefix}* 表`);

  // 表过滤
  const normalize = (name) => (name.startsWith(source.prefix) ? name.slice(source.prefix.length) : name);
  if (opts.tables?.length) {
    const wanted = new Set(opts.tables.map(normalize));
    tables = tables.filter((t) => wanted.has(normalize(t)));
    const found = new Set(tables.map(normalize));
    const missing = [...wanted].filter((w) => !found.has(w));
    if (missing.length) die(`这些表不存在：${missing.join(', ')}`);
  }
  if (opts.exclude.length) {
    const blocked = new Set(opts.exclude.map(normalize));
    tables = tables.filter((t) => !blocked.has(normalize(t)));
  }
  if (tables.length === 0) die('过滤后没有要导的表');

  const [cols, pks] = await Promise.all([
    columnsOf(db, tables, source.database),
    pkOf(db, tables, source.database),
  ]);

  const parts = [];
  const statements = [];
  const summary = [];
  let totalRows = 0;

  for (const table of tables) {
    const key = normalize(table);
    const rule = TIME_COLUMN[key] ? { time: TIME_COLUMN[key] } : { full: true };
    const incremental = !opts.full && !FULL_TABLES.has(key) && Boolean(rule.time);
    const columns = cols.get(table) ?? [];
    const pk = pks.get(table) ?? [];
    if (columns.length === 0) {
      info(`跳过 ${table}（没读到列）`);
      continue;
    }
    if (pk.length === 0) {
      console.warn(`\x1b[33m  ! ${table} 没有主键，重复导入会报错\x1b[0m`);
    }

    let sql = `SELECT * FROM ${quoteIdent(table)}`;
    const params = [];
    if (incremental) {
      sql += ` WHERE ${quoteIdent(rule.time)} >= ?`;
      params.push(since);
    }
    if (pk.length) sql += ` ORDER BY ${pk.map(quoteIdent).join(', ')}`;

    const [rows] = await db.query(sql, params);
    const label = TABLE_LABELS[key] ?? '';
    const range = incremental ? `${rule.time} ≥ ${since}` : '全量';
    if (rows.length === 0) {
      if (opts.verbose) info(`${table}（${label}）：0 行`);
      continue;
    }

    totalRows += rows.length;
    summary.push({ table, rows: rows.length, range });
    const inserts = buildInsert(table, columns, pk, rows);
    statements.push(...inserts);
    parts.push(
      `-- ${table}${label ? `（${label}）` : ''}：${rows.length} 行，${range}\n`
      + inserts.join('\n\n'),
    );
    if (opts.verbose) info(`${table}（${label}）：${rows.length} 行，${range}`);
  }

  await db.end();

  if (totalRows === 0) {
    die(since ? `${since} 之后没有可导的数据，改用 --full 或更早的 --since` : '没有可导的数据');
  }

  const header = [
    '-- ============================================================',
    '-- QQBot 数据库同步文件',
    `-- 源库    ${source.user}@${source.host}:${source.port}/${source.database}`,
    `-- 目标库  ${targetDb}`,
    `-- 范围    ${since ? `${since} 之后（增量）` : '全量'}`,
    `-- 生成    ${humanTime(startedAt)}`,
    `-- 内容    ${summary.length} 张表 / ${totalRows} 行`,
    '--',
    '-- 导入：',
    `--   mysql -h <主机> -u <账号> -p ${targetDb} < 本文件`,
    '-- 说明：',
    '--   全部为幂等 upsert，可重复执行；主键相同则更新为源库的值。',
    '--   目标库需先有表结构（部署新版后启动一次会自动补列，或先导 deploy/schema.sql）。',
    '-- ============================================================',
    'SET NAMES utf8mb4;',
    "SET @OLD_SQL_MODE=@@SQL_MODE, SQL_MODE='NO_AUTO_VALUE_ON_ZERO';",
    'SET @OLD_FOREIGN_KEY_CHECKS=@@FOREIGN_KEY_CHECKS, FOREIGN_KEY_CHECKS=0;',
    '',
  ];
  if (opts.use) header.push(`USE ${quoteIdent(targetDb)};`, '');

  const footer = [
    '',
    'SET FOREIGN_KEY_CHECKS=@OLD_FOREIGN_KEY_CHECKS;',
    'SET SQL_MODE=@OLD_SQL_MODE;',
    '',
    '-- 完成',
    '',
  ];

  const content = [...header, ...parts, ...footer].join('\n');

  const outFile = opts.out
    ? path.resolve(ROOT, opts.out)
    : path.join(ROOT, 'deploy', 'sync', `qqbot-sync-${stamp(startedAt)}.sql`);

  console.log('');
  console.log(`\x1b[1m源库\x1b[0m ${source.user}@${source.host}:${source.port}/${source.database}`
    + `  →  \x1b[1m目标库\x1b[0m ${targetDb}`);
  console.log(`\x1b[1m范围\x1b[0m ${since ? `${since} 之后` : '全量'}`
    + `   \x1b[1m表\x1b[0m ${summary.length} 张 / ${totalRows} 行`);
  console.log('');
  for (const item of summary) {
    console.log(`  ${item.table.padEnd(22)} ${String(item.rows).padStart(6)} 行  ${item.range}`);
  }
  console.log('');

  if (opts.dryRun) {
    ok('dry-run：没有写文件');
    return;
  }

  fs.mkdirSync(path.dirname(outFile), { recursive: true });
  fs.writeFileSync(outFile, content, 'utf8');
  ok(`已生成 ${path.relative(ROOT, outFile)}（${formatSize(Buffer.byteLength(content))}）`);

  if (!opts.apply) {
    console.log(`  导入命令：mysql -h <主机> -u <账号> -p ${targetDb} < ${path.relative(ROOT, outFile)}`);
    return;
  }

  // 直接写入目标库
  if (!opts.to) die('--apply 需要配合 --to（例如 --to cloud）');
  const targetConn = resolveConn(/^(local|cloud)$/.test(opts.to) ? opts.to : 'local');
  targetConn.database = targetDb;
  const tdb = await connect(targetConn, { withDatabase: false });

  try {
    // 目标库不存在就直接建
    await tdb.query(
      `CREATE DATABASE IF NOT EXISTS ${quoteIdent(targetDb)} CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`,
    );
    await tdb.changeUser({ database: targetDb });

    const targetTables = new Set(await listTables(tdb, source.prefix, targetDb));
    const missingTables = summary.map((s) => s.table).filter((t) => !targetTables.has(t));
    if (missingTables.length) {
      die(`目标库缺表：${missingTables.join(', ')}\n    先在云端启动一次新版程序（会自动建表/补列），或先导入 deploy/schema.sql`);
    }

    const targetCols = await columnsOf(tdb, summary.map((s) => s.table), targetDb);
    const missingCols = [];
    for (const item of summary) {
      const have = new Set(targetCols.get(item.table) ?? []);
      for (const col of cols.get(item.table) ?? []) {
        if (!have.has(col)) missingCols.push(`${item.table}.${col}`);
      }
    }
    if (missingCols.length) {
      die(`目标库缺列：${missingCols.join(', ')}\n    先让云端跑一次新版程序（启动时 ensureColumn 会自动补），再执行 --apply`);
    }

    await tdb.query('SET NAMES utf8mb4');
    await tdb.query("SET SQL_MODE='NO_AUTO_VALUE_ON_ZERO'");
    await tdb.query('SET FOREIGN_KEY_CHECKS=0');
    for (const statement of statements) await tdb.query(statement);
    await tdb.query('SET FOREIGN_KEY_CHECKS=1');
    ok(`已写入 ${targetConn.user}@${targetConn.host}:${targetConn.port}/${targetDb}：`
      + `${summary.length} 张表 / ${totalRows} 行（${statements.length} 条语句）`);
  } finally {
    await tdb.end();
  }
}

main().catch((error) => {
  console.error(`\x1b[31m  ✗ ${error.stack ?? error.message}\x1b[0m`);
  process.exit(1);
});
