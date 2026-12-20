import assert from 'node:assert/strict';
import test from 'node:test';
import { loadConfig } from '../src/config';
import { Logger } from '../src/logger';
import { QQBot } from '../src/bot';
import { LocalHttpServer } from '../src/http';
import { buildDailyFortune, formatDailyFortuneMarkdown } from '../src/fortune';
import { waitPort } from './support';

const logger = new Logger('error');

function today(): string {
  return new Date(Date.now() + 8 * 3600_000).toISOString().slice(0, 10);
}

/** 假库：只实现运势面板用到的 getMembers / getMember。 */
function fakeDb(members: Array<{ openid: string; name: string; groupName?: string; messageCount?: number }>) {
  const rows = members.map((m) => ({
    openid: m.openid,
    name: m.name,
    groupName: m.groupName ?? '',
    c2cName: '',
    messageCount: m.messageCount ?? 1,
  }));
  return {
    getMembers: async (limit?: number) => rows.slice(0, limit ?? rows.length),
    getMember: async (openid: string, scene?: string) => rows.find((row) => row.openid === openid && (!scene || scene === 'group')) ?? null,
  } as any;
}

async function withServer(db: any, run: (base: string, headers: Record<string, string>) => Promise<void>) {
  const env = {
    ...process.env,
    QQBOT_HTTP_PORT: '0',
    QQBOT_HTTP_TOKEN: 'fortune-token',
    QQBOT_DB_ENABLED: 'false',
  };
  const cfg = loadConfig({ dryRun: true }, env);
  const bot = new QQBot(cfg, logger);
  bot.logger = logger;
  bot.db = db;
  const server = new LocalHttpServer(bot, logger);
  server.start();
  const base = `http://127.0.0.1:${await waitPort(server)}`;
  try {
    await run(base, { 'X-Local-Token': 'fortune-token', 'Content-Type': 'application/json' });
  } finally {
    server.stop();
  }
}

test('接口：运势概览 —— 人数、平均分、等级分布、最旺与语料库', async () => {
  const db = fakeDb([
    { openid: 'U1', name: '鱼片', groupName: '鱼片片' },
    { openid: 'U2', name: '阿鱼' },
    { openid: 'U3', name: '南瓜' },
  ]);
  await withServer(db, async (base, headers) => {
    const data = await (await fetch(`${base}/api/fortune/overview`, { headers })).json();
    assert.equal(data.ok, true);
    assert.equal(data.date, today());
    assert.equal(data.stats.members, 3);

    // 与群里 /运势 同一套：逐人算出来的分数和值完全对得上
    const scores = ['U1', 'U2', 'U3'].map((openid) => buildDailyFortune({ key: openid, name: '', date: today() }).score);
    const avg = Math.round((scores.reduce((a, b) => a + b, 0) / 3) * 10) / 10;
    assert.equal(data.stats.avgScore, avg);

    assert.equal(data.levels.length, 6);
    assert.equal(data.levels[0].name, '大吉');
    assert.equal(data.levels[0].min, 90);
    assert.equal(data.levels[0].max, 100);
    assert.equal(data.levels[5].name, '大凶');
    assert.equal(data.levels[5].min, 0);
    assert.equal(data.levels.reduce((sum: number, row: any) => sum + row.count, 0), 3);

    assert.ok(data.stats.best && data.stats.worst);
    assert.ok(data.stats.best.score >= data.stats.worst.score);
    // 最高分的人必须就是逐人算出来的最高分
    const top = Math.max(...scores);
    assert.equal(data.stats.best.score, top);

    assert.equal(data.library.sayings > 10000, true);
    assert.equal(data.library.total > 20000, true);
    assert.equal(data.sources.length, 6);

    // 群昵称优先于 QQ 名
    const board = await (await fetch(`${base}/api/fortune/board?limit=10`, { headers })).json();
    assert.equal(board.rows.length, 3);
    assert.ok(board.rows.some((row: any) => row.name === '鱼片片'));
  });
});

test('接口：运势榜按分数倒序、可搜索，成员运势和 /运势 一模一样', async () => {
  const db = fakeDb([
    { openid: 'U1', name: '鱼片' },
    { openid: 'U2', name: '阿鱼' },
    { openid: 'U3', name: '南瓜' },
  ]);
  await withServer(db, async (base, headers) => {
    const board = await (await fetch(`${base}/api/fortune/board?limit=2`, { headers })).json();
    assert.equal(board.total, 3);
    assert.equal(board.overall, 3);
    assert.equal(board.rows.length, 2);
    assert.ok(board.rows[0].score >= board.rows[1].score);
    assert.equal(board.rows[0].rank, 1);

    const searched = await (await fetch(`${base}/api/fortune/board?q=${encodeURIComponent('南瓜')}`, { headers })).json();
    assert.equal(searched.total, 1);
    assert.equal(searched.rows[0].name, '南瓜');
    assert.equal(searched.rows[0].score, buildDailyFortune({ key: 'U3', name: '南瓜', date: today() }).score);

    const member = await (await fetch(`${base}/api/fortune/member?openid=U1`, { headers })).json();
    const expected = buildDailyFortune({ key: 'U1', name: '鱼片', date: today() });
    assert.equal(member.ok, true);
    assert.equal(member.name, '鱼片');
    assert.equal(member.found, true);
    assert.equal(member.fortune.score, expected.score);
    assert.equal(member.fortune.level, expected.level);
    assert.equal(member.fortune.sign.title, expected.sign.title);
    assert.equal(member.markdown, formatDailyFortuneMarkdown('鱼片', expected));

    // 档案里没见过的 OpenID 也能算（用兜底名字），但 found=false
    const unknown = await (await fetch(`${base}/api/fortune/member?openid=U404`, { headers })).json();
    assert.equal(unknown.found, false);
    assert.equal(unknown.name, '群友');

    const missing = await (await fetch(`${base}/api/fortune/member`, { headers })).json();
    assert.equal(missing.ok, false);
    assert.equal(missing.error, '缺少 openid');

    const notFound = await fetch(`${base}/api/fortune/nope`, { headers });
    assert.equal(notFound.status, 404);

    const notGet = await fetch(`${base}/api/fortune/overview`, { method: 'POST', headers });
    assert.equal(notGet.status, 405);
  });
});

test('接口：没发过言的占位档案不算进运势榜（Q群导入行 name 可能是乱码）', async () => {
  const db = fakeDb([
    { openid: 'U1', name: '鱼片', messageCount: 5 },
    { openid: 'qun:123456', name: 'E7D3EC00334EFBB1D40A77C50ECAFFD1', messageCount: 0 },
  ]);
  await withServer(db, async (base, headers) => {
    const data = await (await fetch(`${base}/api/fortune/overview`, { headers })).json();
    assert.equal(data.stats.members, 1);
    assert.equal(data.stats.best.name, '鱼片');
    const board = await (await fetch(`${base}/api/fortune/board`, { headers })).json();
    assert.equal(board.total, 1);
    assert.equal(board.overall, 1);
  });
});

test('接口：没有群友档案时不出假数据，平均分 0、最旺为空', async () => {
  await withServer(fakeDb([]), async (base, headers) => {
    const data = await (await fetch(`${base}/api/fortune/overview`, { headers })).json();
    assert.equal(data.ok, true);
    assert.equal(data.stats.members, 0);
    assert.equal(data.stats.avgScore, 0);
    assert.equal(data.stats.best, null);
    assert.equal(data.stats.worst, null);
    assert.equal(data.levels.reduce((sum: number, row: any) => sum + row.count, 0), 0);

    const board = await (await fetch(`${base}/api/fortune/board?limit=10`, { headers })).json();
    assert.equal(board.rows.length, 0);
    assert.equal(board.total, 0);
  });
});