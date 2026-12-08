/**
 * 一次性回填公会「群发言贡献」。
 *
 * 背景：guild-activity 插件的定时落库以前没被启动，历史群消息没记成贡献。
 * 本脚本从 bot_messages 按「同一个人 60 秒只算一次」重算，并加到公会成员的
 * chat_points / contribution 上；命令消息不计，非公会成员不计。
 *
 * 用法（在项目根目录执行）：
 *   node scripts/backfill-guild-chat-points.cjs                  # 只预览，不写库
 *   node scripts/backfill-guild-chat-points.cjs --apply          # 实际写库
 *   node scripts/backfill-guild-chat-points.cjs --apply --until=2026-12-08T23:00:00+08:00
 *
 * --force  已经回填过也强制再跑一遍（可能重复计分，慎用）。
 * 建议在【部署修复版并重启机器人之前】执行，避免和新计数重叠。
 */
const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');

const root = path.resolve(__dirname, '..');
const env = {};
for (const line of fs.readFileSync(path.join(root, '.env'), 'utf8').split(/\r?\n/)) {
  const m = /^([A-Z0-9_]+)=(.*)$/.exec(line.trim());
  if (m) env[m[1]] = m[2].replace(/^["']|["']$/g, '');
}
// 允许用环境变量临时覆盖（测试 / 临时库用），平时不设置就走 .env
for (const key of ['QQBOT_DB_HOST', 'QQBOT_DB_PORT', 'QQBOT_DB_USER', 'QQBOT_DB_PASSWORD', 'QQBOT_DB_NAME', 'QQBOT_DB_PREFIX', 'QQBOT_COMMAND_PREFIX']) {
  if (process.env[key] !== undefined) env[key] = process.env[key];
}

const args = process.argv.slice(2);
const apply = args.includes('--apply');
const force = args.includes('--force');
const untilArg = args.find((a) => a.startsWith('--until='));
const until = untilArg ? new Date(untilArg.slice('--until='.length)) : new Date();
if (Number.isNaN(until.getTime())) {
  console.error('--until 不是合法时间');
  process.exit(2);
}

const p = env.QQBOT_DB_PREFIX || 'bot_';
const commandPrefix = env.QQBOT_COMMAND_PREFIX || '/';
const marker = 'guild_chat_backfill_v1';
const CREDIT_MS = 60_000;

async function main() {
  const conn = await mysql.createConnection({
    host: env.QQBOT_DB_HOST,
    port: Number(env.QQBOT_DB_PORT || 3306),
    user: env.QQBOT_DB_USER,
    password: env.QQBOT_DB_PASSWORD,
    database: env.QQBOT_DB_NAME,
  });
  try {
    const [marks] = await conn.query(`SELECT \`v\` FROM \`${p}meta\` WHERE \`k\` = ?`, [marker]);
    if (marks.length && !force) {
      console.log(`已回填过（${marks[0].v}）。要再跑一次请加 --force（可能重复计分）。`);
      return;
    }

    const [members] = await conn.query(
      `SELECT \`user_openid\`, \`chat_points\`, \`contribution\` FROM \`${p}guild_members\``,
    );
    if (members.length === 0) {
      console.log('没有公会成员，跳过。');
      return;
    }

    const [messages] = await conn.query(
      `SELECT \`user_openid\`, \`received_at\`, \`content\` FROM \`${p}messages\`
       WHERE \`scene\` = 'group' AND \`user_openid\` <> '' AND \`received_at\` < ?
       ORDER BY \`user_openid\`, \`received_at\``,
      [until],
    );

    const counts = new Map();
    const lastCredit = new Map();
    for (const row of messages) {
      const openid = String(row.user_openid);
      const content = String(row.content ?? '').trimStart();
      if (content.startsWith(commandPrefix)) continue;
      const ts = new Date(row.received_at).getTime();
      if (Number.isNaN(ts)) continue;
      if (ts - (lastCredit.get(openid) ?? -Infinity) < CREDIT_MS) continue;
      lastCredit.set(openid, ts);
      counts.set(openid, (counts.get(openid) ?? 0) + 1);
    }

    const rows = members
      .map((m) => ({
        openid: m.user_openid,
        add: counts.get(m.user_openid) ?? 0,
        before: m.contribution,
      }))
      .filter((m) => m.add > 0)
      .sort((a, b) => b.add - a.add);

    console.log(`截止 ${until.toISOString()}：群消息 ${messages.length} 条，公会成员 ${members.length} 人，可回填 ${rows.length} 人。`);
    for (const r of rows) console.log(`  ${r.openid}  +${r.add}（当前贡献 ${r.before}）`);
    const total = rows.reduce((sum, r) => sum + r.add, 0);
    console.log(`合计 +${total} 点贡献。`);

    if (!apply) {
      console.log('预览模式：没写库。确认后加 --apply 执行。');
      return;
    }

    await conn.beginTransaction();
    for (const r of rows) {
      await conn.execute(
        `UPDATE \`${p}guild_members\`
         SET \`chat_points\` = \`chat_points\` + ?, \`contribution\` = \`contribution\` + ?
         WHERE \`user_openid\` = ?`,
        [r.add, r.add, r.openid],
      );
    }
    await conn.execute(
      `INSERT INTO \`${p}meta\` (\`k\`, \`v\`) VALUES (?, ?)
       ON DUPLICATE KEY UPDATE \`v\` = VALUES(\`v\`)`,
      [marker, until.toISOString()],
    );
    await conn.commit();
    console.log(`已写库：${rows.length} 人 +${total} 点，标记 ${marker}=${until.toISOString()}`);
  } finally {
    await conn.end();
  }
}

main().catch((error) => {
  console.error('回填失败：', error.message);
  process.exit(1);
});
