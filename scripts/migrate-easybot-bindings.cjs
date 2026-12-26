#!/usr/bin/env node
/**
 * 把 EasyBot 旧主程序的玩家 / 绑定数据迁到 QQBot（MySQL 的 bot_mc_bindings + bot_mc_players）。
 *
 * 数据来源两种：
 *   1) --json <文件>：从云端正式 EasyBot WebUI 接口导出的玩家数组
 *      （GET http://<EasyBot>:5000/api/robot/players?page=1..N&pageSize=100，登录后带 Cookie；
 *       云端生产库才是最新数据，本机 F: 盘的 EasyBot.db 是 2026-08-11 旧副本，只有 100 条绑定）。
 *   2) 不传 --json：读本地 EasyBot.db（SQLite，只读）——旧副本，仅作兜底。
 *
 * EasyBot 里存的是 QQ 号（SocialAccount.Uuid），QQBot 绑定表按成员 openid 记；
 * 用 bot_members.qq_uin 把 QQ 号换成 openid，对不上的写 `qun:<QQ号>` 占位。
 *
 * 迁移内容：
 *   - 绑定（只迁有 QQ 号的：SocialAccount 非空）→ bot_mc_bindings
 *     已存在同一玩家：同 QQ 只补空 UUID；不同 QQ 记为 conflict 不动。本地已有、EasyBot 没有的行保留不删。
 *   - 全部玩家（含未绑 QQ 的）→ bot_mc_players（玩家信息表）
 *     已有时只补空字段、first_seen 取更早、last_seen 取更晚，不覆盖登录次数等实时数据。
 *   - 同一 QQ 绑了多个平台角色超过默认名额时，在 bot_mc_quota 自动放宽到实际数量。
 *
 * 用法（默认只预览，不写库）：
 *   node scripts/migrate-easybot-bindings.cjs --json <players.json>
 *   node scripts/migrate-easybot-bindings.cjs --json <players.json> --apply
 *   node scripts/migrate-easybot-bindings.cjs --json <players.json> --apply --sql dist-deploy/easybot-bindings-migrate.sql
 * 可选：--eb <EasyBot.db 路径> --env <'.env 路径'>
 */
const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');

const ROOT = path.resolve(__dirname, '..');
const DEFAULT_EB = 'F:/game/pc/MC/开服/所需插件、工具等/EasyBot/EasyBot实装/EasyBot.db';
const DEFAULT_SERVER_ID = 'leaf-26.3-survival';

function arg(name, fallback = '') {
  const i = process.argv.indexOf(name);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
}
function hasFlag(name) { return process.argv.includes(name); }

function loadEnv(file) {
  const out = {};
  for (const raw of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const i = line.indexOf('=');
    if (i < 0) continue;
    out[line.slice(0, i).trim()] = line.slice(i + 1).trim();
  }
  return out;
}
function q(v) {
  if (v === null || v === undefined) return 'NULL';
  return `'${String(v).replace(/\\/g, '\\\\').replace(/'/g, "''")}'`;
}
function truncMs(v) {
  const s = String(v ?? '').trim();
  if (!s) return '';
  if (/^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}:\d{2}/.test(s)) return s.replace('T', ' ').slice(0, 23);
  return s;
}

/** 读本地 EasyBot.db（旧副本，SQLite 只读）→ 统一结构 */
function readSqliteSource(ebPath) {
  const { DatabaseSync } = require('node:sqlite');
  const eb = new DatabaseSync(ebPath, { readOnly: true });
  const rows = eb.prepare(`
    SELECT p.Id AS pid, p.Name AS playerName, p.Uuid AS uuid, p.Ip AS ip,
           p.CreatedTime AS createdAt, p.LastUpdatedTime AS updatedAt,
           s.Uuid AS qq, s.Name AS qqName, s.Platform AS qqPlatform
    FROM Player p LEFT JOIN SocialAccount s ON s.Id = p.SocialAccountId
    ORDER BY p.Id
  `).all();
  eb.close();
  return rows.map((r) => ({
    playerName: r.playerName,
    uuid: r.uuid || '',
    createdAt: r.createdAt || '',
    updatedAt: r.updatedAt || '',
    ip: r.ip || '',
    qq: String(r.qq || '').trim(),
    qqName: r.qqName || '',
    servers: [],
  }));
}

/** 读云端 EasyBot WebUI `/api/robot/players` 导出的 JSON 数组 → 统一结构 */
function readJsonSource(jsonPath) {
  const arr = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
  if (!Array.isArray(arr)) throw new Error('--json 文件应是玩家数组（/api/robot/players 的 data）');
  return arr.map((p) => ({
    playerName: String(p.name || '').trim(),
    uuid: String(p.uuid || '').trim(),
    createdAt: String(p.createdTime || ''),
    updatedAt: String(p.lastUpdatedTime || ''),
    ip: String(p.ip || ''),
    qq: String((p.socialAccount && p.socialAccount.uuid) || '').trim(),
    qqName: String((p.socialAccount && p.socialAccount.name) || ''),
    servers: Array.isArray(p.servers)
      ? p.servers.map((s) => ({ name: String(s.name || ''), token: String(s.token || '') }))
      : [],
  }));
}

async function main() {
  const apply = hasFlag('--apply');
  const jsonPath = arg('--json', '');
  const ebPath = arg('--eb', DEFAULT_EB);
  const envPath = arg('--env', path.join(ROOT, '.env'));
  const sqlPath = arg('--sql', '');
  const env = loadEnv(envPath);
  const prefix = env.QQBOT_DB_PREFIX || 'bot_';

  let srcRows;
  if (jsonPath) {
    if (!fs.existsSync(jsonPath)) throw new Error(`找不到 JSON 文件：${jsonPath}`);
    srcRows = readJsonSource(jsonPath);
  } else {
    if (!fs.existsSync(ebPath)) throw new Error(`找不到 EasyBot 数据库：${ebPath}`);
    srcRows = readSqliteSource(ebPath);
  }
  const ebRows = srcRows.filter((r) => r.qq && r.playerName);

  const conn = await mysql.createConnection({
    host: env.QQBOT_DB_HOST || '127.0.0.1',
    port: Number(env.QQBOT_DB_PORT || 3306),
    user: env.QQBOT_DB_USER || 'root',
    password: env.QQBOT_DB_PASSWORD || '',
    database: env.QQBOT_DB_NAME || 'qqbot',
    charset: 'utf8mb4',
  });

  try {
    const T = (name) => `\`${env.QQBOT_DB_NAME || 'qqbot'}\`.\`${prefix}${name}\``;

    // 0) QQBot 群服互通服务器映射：EasyBot server token → QQBot server id
    const srvByToken = new Map();
    try {
      const [setRows] = await conn.query(`SELECT \`v\` FROM ${T('settings')} WHERE \`k\` = 'runtime'`);
      for (const r of setRows) {
        const runtime = JSON.parse(r.v || '{}');
        const servers = runtime && runtime.mcBridge && runtime.mcBridge.servers;
        if (!Array.isArray(servers)) continue;
        for (const s of servers) {
          if (s && s.token && s.id) srvByToken.set(String(s.token), { id: String(s.id), name: String(s.name || s.id) });
        }
      }
    } catch { /* 设置读不到就退回 EasyBot 服务器名 */ }
    const primaryId = srvByToken.size
      ? ([...srvByToken.values()].find((s) => s.id === DEFAULT_SERVER_ID) || [...srvByToken.values()][0]).id
      : DEFAULT_SERVER_ID;

    function pickServer(r) {
      const mapped = (r.servers || []).map((s) => srvByToken.get(s.token)).filter(Boolean);
      if (mapped.length) return mapped.find((x) => x.id === primaryId) || mapped[0];
      return null;
    }
    function serverLabel(r) {
      const m = pickServer(r);
      if (m) return m.id;
      const s = (r.servers || [])[0];
      return s ? s.name : '';
    }

    // 1) QQ 号 → openid
    const uins = [...new Set(ebRows.map((r) => String(r.qq || '').trim()).filter(Boolean))];
    const memberByUin = new Map();
    if (uins.length) {
      const [mem] = await conn.query(
        `SELECT \`openid\`, \`qq_uin\`, \`name\` FROM ${T('members')} WHERE \`qq_uin\` IN (?)`,
        [uins],
      );
      for (const m of mem) {
        const uin = String(m.qq_uin || '').trim();
        const openid = String(m.openid || '').trim();
        if (!uin || !openid) continue;
        const prev = memberByUin.get(uin);
        if (!prev || (String(prev.openid).startsWith('qun:') && !openid.startsWith('qun:'))) {
          memberByUin.set(uin, { openid, name: String(m.name || '') });
        }
      }
    }
    function resolveOpenid(uin) {
      const member = memberByUin.get(uin);
      if (!member) return { openid: `qun:${uin}`, kind: 'no-member' };
      if (String(member.openid).startsWith('qun:')) return { openid: member.openid, kind: 'qun' };
      return { openid: member.openid, kind: 'real' };
    }

    // 2) 现有绑定
    const [existingRows] = await conn.query(
      `SELECT \`id\`, \`qq_openid\`, \`platform\`, \`player_name\`, \`uuid\`, \`bound_by\`, \`note\`,
              DATE_FORMAT(\`bound_at\`, '%Y-%m-%d %H:%i:%s.%f') AS \`boundAt\`
       FROM ${T('mc_bindings')}`,
    );
    const existingByPlayer = new Map(existingRows.map((r) => [`${r.platform}\u0000${r.player_name}`, r]));

    const plans = [];
    const stats = { total: srcRows.length, bound: ebRows.length, unbound: srcRows.length - ebRows.length, java: 0, bedrock: 0, realOpenid: 0, qunPlaceholder: 0, noMember: 0 };
    for (const r of ebRows) {
      const uin = String(r.qq || '').trim();
      const { openid, kind } = resolveOpenid(uin);
      if (kind === 'no-member') stats.noMember++;
      else if (kind === 'qun') stats.qunPlaceholder++;
      else stats.realOpenid++;

      const playerName = String(r.playerName ?? '').trim();
      const platform = playerName.startsWith('.') ? 'bedrock' : 'java';
      stats[platform]++;
      const uuid = String(r.uuid ?? '').trim();
      const boundAt = truncMs(r.createdAt) || truncMs(r.updatedAt);
      const key = `${platform}\u0000${playerName}`;
      const old = existingByPlayer.get(key);
      let action;
      if (!old) action = 'insert';
      else if (String(old.qq_openid) === openid) action = old.uuid === uuid ? 'skip-same' : 'fill-uuid';
      else if (String(old.qq_openid).startsWith('qun:')) action = 'reassign'; // 旧占位 QQ 已换绑，按 EasyBot 最新归属更新
      else action = 'conflict';
      plans.push({
        action, openid, kind, platform, playerName, uuid, boundAt,
        note: `群服互通:${serverLabel(r)}`,
        qq: uin, qqName: r.qqName || '', oldId: old ? old.id : 0, oldOpenid: old ? old.qq_openid : '', oldUuid: old ? old.uuid : '',
      });
    }

    // 3) 全部玩家 → 玩家信息表（含未绑 QQ 的）
    const [existingPlayers] = await conn.query(
      `SELECT \`platform\`, \`player_name\`, \`uuid\`, \`last_ip\`, \`last_server\`, \`qq_openid\`, \`login_count\`
       FROM ${T('mc_players')}`,
    );
    const existingPlayerKeys = new Set(existingPlayers.map((r) => `${r.platform}\u0000${r.player_name}`));
    const playerPlans = [];
    const playerStats = { total: srcRows.length, existing: 0, insert: 0 };
    for (const r of srcRows) {
      const playerName = String(r.playerName ?? '').trim();
      if (!playerName) continue;
      const platform = playerName.startsWith('.') ? 'bedrock' : 'java';
      const uin = String(r.qq || '').trim();
      const qqOpenid = uin ? resolveOpenid(uin).openid : '';
      const key = `${platform}\u0000${playerName}`;
      const existed = existingPlayerKeys.has(key);
      if (existed) playerStats.existing++; else playerStats.insert++;
      playerPlans.push({
        existed, platform, playerName,
        uuid: String(r.uuid || '').trim(),
        lastIp: String(r.ip || '').trim(),
        lastServer: serverLabel(r),
        qqOpenid,
        firstSeen: truncMs(r.createdAt),
        lastSeen: truncMs(r.updatedAt),
      });
    }

    // 4) 名额：某个 QQ 绑的数量超过默认值（1/1）时放宽到实际数量
    const defaultJava = Number(env.QQBOT_MC_DEFAULT_JAVA || 1);
    const defaultBedrock = Number(env.QQBOT_MC_DEFAULT_BEDROCK || 1);
    const countByOpenid = new Map();
    const addCount = (openid, platform) => {
      const item = countByOpenid.get(openid) || { java: 0, bedrock: 0 };
      item[platform]++;
      countByOpenid.set(openid, item);
    };
    for (const old of existingRows) addCount(String(old.qq_openid), String(old.platform));
    for (const p of plans) {
      if (p.action === 'insert') addCount(p.openid, p.platform);
      else if (p.action === 'reassign') {
        const item = countByOpenid.get(p.oldOpenid) || { java: 0, bedrock: 0 };
        item[p.platform] = Math.max(0, item[p.platform] - 1);
        countByOpenid.set(p.oldOpenid, item);
        addCount(p.openid, p.platform);
      }
    }
    const quotaPlans = [];
    for (const [openid, c] of countByOpenid) {
      if (c.java > defaultJava || c.bedrock > defaultBedrock) {
        quotaPlans.push({
          openid,
          javaLimit: Math.max(defaultJava, c.java),
          bedrockLimit: Math.max(defaultBedrock, c.bedrock),
        });
      }
    }

    // 5) 报告
    const count = (arr, fn) => arr.reduce((m, x) => { const k = fn(x); m[k] = (m[k] || 0) + 1; return m; }, {});
    console.log('=== EasyBot 数据迁移预览 ===');
    console.log('数据来源:', jsonPath ? `云端 WebUI 导出 JSON：${jsonPath}` : `本地 EasyBot.db（旧副本）：${ebPath}`);
    console.log('QQBot 库:', `${env.QQBOT_DB_HOST || '127.0.0.1'}:${env.QQBOT_DB_PORT || 3306}/${env.QQBOT_DB_NAME || 'qqbot'}`, '前缀', prefix);
    console.log('EasyBot 玩家总数:', stats.total, '| 有 QQ 绑定', stats.bound, '（Java', stats.java, '/ 基岩', stats.bedrock, '）| 未绑 QQ', stats.unbound);
    console.log('唯一 QQ 号:', uins.length, '| 真实 openid 行', stats.realOpenid, '| qun 占位行', stats.qunPlaceholder, '| 无成员档案行', stats.noMember);
    console.log('绑定动作:', count(plans, (p) => p.action), '| 现有绑定（保留不删）', existingRows.length);
    console.log('玩家信息表: 目标', playerPlans.length, '条（新增', playerStats.insert, '，已存在更新', playerStats.existing, '），现有', existingPlayers.length, '条');
    console.log('配额放宽:', quotaPlans.length, '个 QQ');

    const byAction = (name) => plans.filter((p) => p.action === name);
    for (const name of ['conflict', 'fill-uuid', 'reassign']) {
      const list = byAction(name);
      if (list.length) {
        console.log(`\n[${name}] ${list.length} 条:`);
        for (const p of list) console.log(' ', p.platform, p.playerName, p.qq, p.qqName, '原=', p.oldOpenid, '目标=', p.openid);
      }
    }
    console.log('\n已存在且完全一致（跳过）:', byAction('skip-same').length);
    const noMemberList = plans.filter((p) => p.kind === 'no-member');
    console.log('无成员档案（写成 qun:<QQ号> 占位）:', noMemberList.length, '条 /', new Set(noMemberList.map((p) => p.qq)).size, '个 QQ');
    for (const p of noMemberList) console.log(' ', p.qq, p.qqName, '→', p.platform, p.playerName);
    const orphan = existingRows.filter((r) => !plans.some((p) => `${p.platform}\u0000${p.playerName}` === `${r.platform}\u0000${r.player_name}`));
    if (orphan.length) {
      console.log('\n本地已有、EasyBot 没有（保留不删）:', orphan.length, '条');
      for (const r of orphan) console.log(' ', r.platform, r.player_name, r.qq_openid);
    }

    // 6) 输出 SQL（可用于线上库）
    if (sqlPath) {
      const toInsert = plans.filter((p) => p.action === 'insert');
      const lines = [
        `-- EasyBot 数据迁移到 QQBot：玩家 ${stats.total}（绑定 ${stats.bound}：Java ${stats.java} / 基岩 ${stats.bedrock}；未绑 QQ ${stats.unbound}）`,
        `-- 生成时间：${new Date().toISOString()} 目标库：${env.QQBOT_DB_NAME} 前缀：${prefix}`,
        '-- 用法：mysql -u<user> -p<password> <database> < easybot-bindings-migrate.sql',
        'START TRANSACTION;',
        '',
      ];
      for (const p of toInsert) {
        lines.push(
          `INSERT INTO \`${prefix}mc_bindings\` (\`qq_openid\`,\`platform\`,\`player_name\`,\`uuid\`,\`bound_by\`,\`note\`,\`bound_at\`)` +
          ` VALUES (${q(p.openid)},${q(p.platform)},${q(p.playerName)},${q(p.uuid)},${q(p.openid)},${q(p.note)},${q(p.boundAt)})` +
          ' ON DUPLICATE KEY UPDATE `uuid` = IF(`uuid` = \'\', VALUES(`uuid`), `uuid`);',
        );
      }
      for (const p of byAction('fill-uuid')) {
        lines.push(
          `UPDATE \`${prefix}mc_bindings\` SET \`uuid\` = ${q(p.uuid)}` +
          ` WHERE \`platform\` = ${q(p.platform)} AND \`player_name\` = ${q(p.playerName)} AND \`qq_openid\` = ${q(p.openid)} AND \`uuid\` = \'\';`,
        );
      }
      for (const p of byAction('reassign')) {
        lines.push(
          `UPDATE \`${prefix}mc_bindings\` SET \`qq_openid\` = ${q(p.openid)}, \`bound_by\` = ${q(p.openid)}, \`note\` = ${q(p.note)}, \`uuid\` = ${q(p.uuid)}, \`bound_at\` = ${q(p.boundAt)}` +
          ` WHERE \`id\` = ${p.oldId} AND \`qq_openid\` = ${q(p.oldOpenid)};`,
        );
      }
      if (playerPlans.length) {
        lines.push('', '-- 玩家信息（登录上报）表：全量玩家，含未绑 QQ 的');
        for (const p of playerPlans) {
          const first = p.firstSeen || '1970-01-01 00:00:00.000';
          const last = p.lastSeen || first;
          lines.push(
            `INSERT INTO \`${prefix}mc_players\` (\`platform\`,\`player_name\`,\`uuid\`,\`last_ip\`,\`last_server\`,\`qq_openid\`,\`login_count\`,\`first_seen\`,\`last_seen\`)` +
            ` VALUES (${q(p.platform)},${q(p.playerName)},${q(p.uuid)},${q(p.lastIp)},${q(p.lastServer)},${q(p.qqOpenid)},0,${q(first)},${q(last)})` +
            ' ON DUPLICATE KEY UPDATE `uuid` = IF(`uuid` = \'\', VALUES(`uuid`), `uuid`), `last_ip` = IF(`last_ip` = \'\', VALUES(`last_ip`), `last_ip`),' +
            ' `last_server` = IF(`last_server` = \'\', VALUES(`last_server`), `last_server`), `qq_openid` = IF(`qq_openid` = \'\', VALUES(`qq_openid`), `qq_openid`),' +
            ' `first_seen` = LEAST(`first_seen`, VALUES(`first_seen`)), `last_seen` = GREATEST(`last_seen`, VALUES(`last_seen`));',
          );
        }
      }
      if (quotaPlans.length) {
        lines.push('', '-- 同一 QQ 绑的角色超过默认名额时放宽名额');
        for (const qt of quotaPlans) {
          lines.push(
            `INSERT INTO \`${prefix}mc_quota\` (\`qq_openid\`,\`java_limit\`,\`bedrock_limit\`,\`note\`)` +
            ` VALUES (${q(qt.openid)},${qt.javaLimit},${qt.bedrockLimit},'EasyBot迁移')` +
            ' ON DUPLICATE KEY UPDATE `java_limit` = GREATEST(`java_limit`, VALUES(`java_limit`)), `bedrock_limit` = GREATEST(`bedrock_limit`, VALUES(`bedrock_limit`));',
          );
        }
      }
      lines.push('', 'COMMIT;', '');
      const out = path.resolve(ROOT, sqlPath);
      fs.mkdirSync(path.dirname(out), { recursive: true });
      fs.writeFileSync(out, lines.join('\n'), 'utf8');
      console.log('\nSQL 已写出:', out);
    }

    if (!apply) {
      console.log('\n当前为预览模式，未写入数据库。加 --apply 执行。');
      return;
    }

    // 7) 备份现有绑定与玩家信息
    const stamp = Date.now();
    const backupFile = path.join(require('os').tmpdir(), `qqbot-mc-bindings-backup-${stamp}.json`);
    fs.writeFileSync(backupFile, JSON.stringify({ bindings: existingRows, players: existingPlayers }, null, 2), 'utf8');
    console.log('\n现有数据备份:', backupFile);

    // 8) 落库
    await conn.beginTransaction();
    try {
      let inserted = 0;
      let updated = 0;
      let playerUpserted = 0;
      for (const p of plans) {
        if (p.action === 'insert') {
          await conn.query(
            `INSERT INTO ${T('mc_bindings')}
              (\`qq_openid\`,\`platform\`,\`player_name\`,\`uuid\`,\`bound_by\`,\`note\`,\`bound_at\`)
             VALUES (?,?,?,?,?,?,?)`,
            [p.openid, p.platform, p.playerName, p.uuid, p.openid, p.note, p.boundAt],
          );
          inserted++;
        } else if (p.action === 'fill-uuid') {
          const [res] = await conn.query(
            `UPDATE ${T('mc_bindings')} SET \`uuid\` = ? WHERE \`id\` = ? AND \`uuid\` = ''`,
            [p.uuid, p.oldId],
          );
          updated += Number(res.affectedRows || 0);
        } else if (p.action === 'reassign') {
          const [res] = await conn.query(
            `UPDATE ${T('mc_bindings')} SET \`qq_openid\` = ?, \`bound_by\` = ?, \`note\` = ?, \`uuid\` = ?, \`bound_at\` = ? WHERE \`id\` = ? AND \`qq_openid\` = ?`,
            [p.openid, p.openid, p.note, p.uuid, p.boundAt, p.oldId, p.oldOpenid],
          );
          updated += Number(res.affectedRows || 0);
        }
      }
      for (const p of playerPlans) {
        const first = p.firstSeen || '1970-01-01 00:00:00.000';
        const last = p.lastSeen || first;
        await conn.query(
          `INSERT INTO ${T('mc_players')}
            (\`platform\`,\`player_name\`,\`uuid\`,\`last_ip\`,\`last_server\`,\`qq_openid\`,\`login_count\`,\`first_seen\`,\`last_seen\`)
           VALUES (?,?,?,?,?,?,0,?,?)
           ON DUPLICATE KEY UPDATE
             \`uuid\` = IF(\`uuid\` = '', VALUES(\`uuid\`), \`uuid\`),
             \`last_ip\` = IF(\`last_ip\` = '', VALUES(\`last_ip\`), \`last_ip\`),
             \`last_server\` = IF(\`last_server\` = '', VALUES(\`last_server\`), \`last_server\`),
             \`qq_openid\` = IF(\`qq_openid\` = '', VALUES(\`qq_openid\`), \`qq_openid\`),
             \`first_seen\` = LEAST(\`first_seen\`, VALUES(\`first_seen\`)),
             \`last_seen\` = GREATEST(\`last_seen\`, VALUES(\`last_seen\`))`,
          [p.platform, p.playerName, p.uuid, p.lastIp, p.lastServer, p.qqOpenid, first, last],
        );
        playerUpserted++;
      }
      for (const qt of quotaPlans) {
        await conn.query(
          `INSERT INTO ${T('mc_quota')} (\`qq_openid\`,\`java_limit\`,\`bedrock_limit\`,\`note\`)
           VALUES (?,?,?,'EasyBot迁移')
           ON DUPLICATE KEY UPDATE \`java_limit\` = GREATEST(\`java_limit\`, VALUES(\`java_limit\`)),
             \`bedrock_limit\` = GREATEST(\`bedrock_limit\`, VALUES(\`bedrock_limit\`))`,
          [qt.openid, qt.javaLimit, qt.bedrockLimit],
        );
      }
      await conn.commit();
      console.log(`已写入：新增绑定 ${inserted} 条，补 UUID ${updated} 条，玩家信息 upsert ${playerUpserted} 条，配额 ${quotaPlans.length} 条。`);
    } catch (error) {
      await conn.rollback();
      throw error;
    }

    // 9) 落库后核对
    const [check] = await conn.query(
      `SELECT \`platform\`, COUNT(*) c, SUM(\`qq_openid\` LIKE 'qun:%') qun FROM ${T('mc_bindings')} GROUP BY \`platform\``,
    );
    const [total] = await conn.query(`SELECT COUNT(*) c FROM ${T('mc_bindings')}`);
    const [ptotal] = await conn.query(`SELECT COUNT(*) c FROM ${T('mc_players')}`);
    console.log('核对：绑定总行数', total[0].c, '|', check.map((r) => `${r.platform} ${r.c}（其中 qun 占位 ${r.qun}）`).join('，'), '| 玩家信息行数', ptotal[0].c);
  } finally {
    await conn.end();
  }
}

main().catch((error) => {
  console.error('迁移失败:', error && error.message ? error.message : error);
  process.exit(1);
});
