#!/usr/bin/env node
/**
 * 把 EasyBot 旧主程序的绑定数据（SQLite）迁到 QQBot 的 bot_mc_bindings（MySQL）。
 *
 * EasyBot 里存的是 QQ 号（SocialAccount.Uuid），QQBot 绑定表按成员 openid 记；
 * 这里用 bot_members.qq_uin 把 QQ 号换成 openid，对不上的沿用项目约定写成
 * `qun:<QQ号>` 占位（等以后和真实 openid 合并）。
 *
 * 用法（默认只预览，不写库）：
 *   node scripts/migrate-easybot-bindings.cjs
 *   node scripts/migrate-easybot-bindings.cjs --apply
 *   node scripts/migrate-easybot-bindings.cjs --apply --sql dist-deploy/easybot-bindings-migrate.sql
 * 可选：--eb <EasyBot.db 路径> --env <'.env 路径'>
 */
const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');

const ROOT = path.resolve(__dirname, '..');
const DEFAULT_EB = 'F:/game/pc/MC/开服/所需插件、工具等/EasyBot/EasyBot实装/EasyBot.db';
const TARGET_SERVER_ID = 'leaf-26.3-survival';
const ORIGIN_NOTE = `群服互通:${TARGET_SERVER_ID}`;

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
  return /^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}:\d{2}/.test(s) ? s.replace('T', ' ').slice(0, 23) : s;
}

async function main() {
  const apply = hasFlag('--apply');
  const ebPath = arg('--eb', DEFAULT_EB);
  const envPath = arg('--env', path.join(ROOT, '.env'));
  const sqlPath = arg('--sql', '');
  const env = loadEnv(envPath);
  const prefix = env.QQBOT_DB_PREFIX || 'bot_';

  if (!fs.existsSync(ebPath)) throw new Error(`找不到 EasyBot 数据库：${ebPath}`);

  // 1) 读 EasyBot 绑定（只读）
  const { DatabaseSync } = require('node:sqlite');
  const eb = new DatabaseSync(ebPath, { readOnly: true });
  const ebRows = eb.prepare(`
    SELECT p.Id AS pid, p.Name AS playerName, p.Uuid AS uuid,
           p.CreatedTime AS createdAt, p.LastUpdatedTime AS updatedAt,
           s.Uuid AS qq, s.Name AS qqName, s.Platform AS qqPlatform
    FROM Player p JOIN SocialAccount s ON s.Id = p.SocialAccountId
    WHERE p.SocialAccountId IS NOT NULL AND p.SocialAccountId <> ''
    ORDER BY p.Id
  `).all();
  eb.close();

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
    // 2) QQ 号 → openid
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
        // 同一 QQ 有多条档案时优先真实 openid
        if (!prev || (String(prev.openid).startsWith('qun:') && !openid.startsWith('qun:'))) {
          memberByUin.set(uin, { openid, name: String(m.name || '') });
        }
      }
    }

    // 3) 现有绑定
    const [existingRows] = await conn.query(
      `SELECT \`id\`, \`qq_openid\`, \`platform\`, \`player_name\`, \`uuid\`, \`bound_by\`, \`note\`,
              DATE_FORMAT(\`bound_at\`, '%Y-%m-%d %H:%i:%s.%f') AS \`boundAt\`
       FROM ${T('mc_bindings')}`,
    );
    const existingByPlayer = new Map(existingRows.map((r) => [`${r.platform}\u0000${r.player_name}`, r]));

    const plans = [];
    const stats = { total: ebRows.length, java: 0, bedrock: 0, realOpenid: 0, qunPlaceholder: 0, noMember: 0 };
    const kindByQq = new Map();
    for (const r of ebRows) {
      const uin = String(r.qq || '').trim();
      let openid, kind;
      const member = memberByUin.get(uin);
      if (!member) { openid = `qun:${uin}`; kind = 'no-member'; stats.noMember++; }
      else if (String(member.openid).startsWith('qun:')) { openid = member.openid; kind = 'qun'; stats.qunPlaceholder++; }
      else { openid = member.openid; kind = 'real'; stats.realOpenid++; }
      if (!kindByQq.has(uin)) kindByQq.set(uin, kind);

      const playerName = String(r.playerName ?? '').trim();
      const platform = playerName.startsWith('.') ? 'bedrock' : 'java';
      stats[platform]++;
      const uuid = String(r.uuid ?? '').trim();
      const boundAt = truncMs(r.createdAt);
      const key = `${platform}\u0000${playerName}`;
      const old = existingByPlayer.get(key);
      let action;
      if (!old) action = 'insert';
      else if (String(old.qq_openid) === openid) action = old.uuid === uuid ? 'skip-same' : 'fill-uuid';
      else action = 'conflict';
      plans.push({
        action, openid, kind, platform, playerName, uuid, boundAt,
        qq: uin, qqName: r.qqName || '', oldId: old ? old.id : 0, oldOpenid: old ? old.qq_openid : '', oldUuid: old ? old.uuid : '',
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
    for (const p of plans) if (p.action === 'insert') addCount(p.openid, p.platform);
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
    console.log('=== EasyBot 绑定预览 ===');
    console.log('EasyBot.db:', ebPath);
    console.log('QQBot 库:', `${env.QQBOT_DB_HOST}:${env.QQBOT_DB_PORT}/${env.QQBOT_DB_NAME}`, '前缀', prefix);
    console.log('绑定总数:', stats.total, '| Java', stats.java, '| 基岩', stats.bedrock);
    console.log('唯一 QQ 号:', uins.length, '| 真实 openid 行', stats.realOpenid, '| qun 占位行', stats.qunPlaceholder, '| 无成员档案行', stats.noMember);
    console.log('动作:', count(plans, (p) => p.action));
    console.log('现有绑定保留未动:', existingRows.length - plans.filter((p) => p.action === 'fill-uuid').length, '条（含被更新的同一条）');
    console.log('配额放宽:', quotaPlans);

    const byAction = (name) => plans.filter((p) => p.action === name);
    for (const name of ['conflict', 'fill-uuid']) {
      const list = byAction(name);
      if (list.length) {
        console.log(`\n[${name}] ${list.length} 条:`);
        for (const p of list) console.log(' ', p.platform, p.playerName, p.qq, p.qqName, '原=', p.oldOpenid, '目标=', p.openid);
      }
    }
    const skipped = plans.filter((p) => p.action === 'skip-same');
    console.log('\n已存在且完全一致（跳过）:', skipped.length);
    const noMemberList = plans.filter((p) => p.kind === 'no-member');
    console.log('无成员档案（写成 qun:<QQ号> 占位）:', noMemberList.length, '条 /', new Set(noMemberList.map((p) => p.qq)).size, '个 QQ');
    for (const p of noMemberList) console.log(' ', p.qq, p.qqName, '→', p.platform, p.playerName);

    // 6) 输出 SQL（可用于线上库）
    if (sqlPath) {
      const toInsert = plans.filter((p) => p.action === 'insert');
      const lines = [
        `-- EasyBot 绑定迁移到 QQBot：${stats.total} 条（Java ${stats.java} / 基岩 ${stats.bedrock}）`,
        `-- 生成时间：${new Date().toISOString()} 目标库：${env.QQBOT_DB_NAME} 前缀：${prefix}`,
        '-- 用法：mysql -u<user> -p<password> <database> < easybot-bindings-migrate.sql',
        'START TRANSACTION;',
        '',
      ];
      for (const p of toInsert) {
        lines.push(
          `INSERT INTO \`${prefix}mc_bindings\` (\`qq_openid\`,\`platform\`,\`player_name\`,\`uuid\`,\`bound_by\`,\`note\`,\`bound_at\`)` +
          ` VALUES (${q(p.openid)},${q(p.platform)},${q(p.playerName)},${q(p.uuid)},${q(p.openid)},${q(ORIGIN_NOTE)},${q(p.boundAt)})` +
          ' ON DUPLICATE KEY UPDATE `uuid` = IF(`uuid` = \'\', VALUES(`uuid`), `uuid`);',
        );
      }
      for (const p of byAction('fill-uuid')) {
        lines.push(
          `UPDATE \`${prefix}mc_bindings\` SET \`uuid\` = ${q(p.uuid)}` +
          ` WHERE \`platform\` = ${q(p.platform)} AND \`player_name\` = ${q(p.playerName)} AND \`qq_openid\` = ${q(p.openid)} AND \`uuid\` = \'\';`,
        );
      }
      if (quotaPlans.length) {
        lines.push('', '-- 同一 QQ 绑的角色超过默认 1/1 时放宽名额');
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

    // 7) 备份现有绑定
    const backupFile = path.join(require('os').tmpdir(), `qqbot-mc-bindings-backup-${Date.now()}.json`);
    fs.writeFileSync(backupFile, JSON.stringify(existingRows, null, 2), 'utf8');
    console.log('\n现有绑定备份:', backupFile);

    // 8) 落库
    await conn.beginTransaction();
    try {
      let inserted = 0;
      let updated = 0;
      for (const p of plans) {
        if (p.action === 'insert') {
          await conn.query(
            `INSERT INTO ${T('mc_bindings')}
              (\`qq_openid\`,\`platform\`,\`player_name\`,\`uuid\`,\`bound_by\`,\`note\`,\`bound_at\`)
             VALUES (?,?,?,?,?,?,?)`,
            [p.openid, p.platform, p.playerName, p.uuid, p.openid, ORIGIN_NOTE, p.boundAt],
          );
          inserted++;
        } else if (p.action === 'fill-uuid') {
          const [res] = await conn.query(
            `UPDATE ${T('mc_bindings')} SET \`uuid\` = ? WHERE \`id\` = ? AND \`uuid\` = ''`,
            [p.uuid, p.oldId],
          );
          updated += Number(res.affectedRows || 0);
        }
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
      console.log(`已写入：新增 ${inserted} 条，补 UUID ${updated} 条，配额 ${quotaPlans.length} 条。`);
    } catch (error) {
      await conn.rollback();
      throw error;
    }

    // 9) 落库后核对
    const [check] = await conn.query(
      `SELECT \`platform\`, COUNT(*) c, SUM(\`qq_openid\` LIKE 'qun:%') qun FROM ${T('mc_bindings')} GROUP BY \`platform\``,
    );
    const [total] = await conn.query(`SELECT COUNT(*) c FROM ${T('mc_bindings')}`);
    console.log('核对：绑定总行数', total[0].c, '|', check.map((r) => `${r.platform} ${r.c}（其中 qun 占位 ${r.qun}）`).join('，'));
  } finally {
    await conn.end();
  }
}

main().catch((error) => {
  console.error('迁移失败:', error && error.message ? error.message : error);
  process.exit(1);
});
