import assert from 'node:assert/strict';
import test from 'node:test';
import { loadConfig } from '../src/config';
import { Logger } from '../src/logger';
import { QQBot } from '../src/bot';
import { LocalHttpServer } from '../src/http';
import { SOUP_TOTAL } from '../src/soup';
import { getSoupRows } from '../src/data/soup';
import { waitPort } from './support';

const logger = new Logger('error');

function fakeDb() {
  const games = [
    {
      id: 2, sceneKey: 'group:G1', puzzleId: 1, status: 'playing',
      startedBy: 'U1', startedByName: '鱼片', solvedBy: '', solvedByName: '',
      questions: 3, hints: 1, day: '2026-12-23',
      createdAt: '2026-12-23 10:00:00', updatedAt: '2026-12-23 10:02:00', finishedAt: '',
    },
    {
      id: 1, sceneKey: 'group:G2', puzzleId: 2, status: 'solved',
      startedBy: 'U2', startedByName: '阿鱼', solvedBy: 'U3', solvedByName: '南瓜',
      questions: 5, hints: 2, day: '2026-12-22',
      createdAt: '2026-12-22 21:00:00', updatedAt: '2026-12-22 21:10:00', finishedAt: '2026-12-22 21:10:00',
    },
  ];
  return {
    persistent: true,
    async soupStats(_day: string) {
      return { total: 2, playing: 1, solved: 1, revealed: 0, todayTotal: 1, todaySolved: 0 };
    },
    async querySoupGames(filter: { status?: string; day?: string; limit?: number; offset?: number } = {}) {
      const filtered = games.filter((g) => (!filter.status || g.status === filter.status) && (!filter.day || g.day === filter.day));
      const limit = filter.limit ?? 30;
      const offset = filter.offset ?? 0;
      return { rows: filtered.slice(offset, offset + limit), total: filtered.length };
    },
  } as any;
}

async function withServer(db: any, run: (base: string, headers: Record<string, string>, bot: QQBot) => Promise<void>) {
  const env = {
    ...process.env,
    QQBOT_HTTP_PORT: '0',
    QQBOT_HTTP_TOKEN: 'soup-token',
    QQBOT_DB_ENABLED: 'false',
    QQBOT_AI_API_KEY: '',
  };
  const cfg = loadConfig({ dryRun: true }, env);
  const bot = new QQBot(cfg, logger);
  bot.logger = logger;
  bot.db = db;
  const server = new LocalHttpServer(bot, logger);
  server.start();
  const base = `http://127.0.0.1:${await waitPort(server)}`;
  try {
    await run(base, { 'X-Local-Token': 'soup-token', 'Content-Type': 'application/json' }, bot);
  } finally {
    server.stop();
  }
}

test('接口：海龟汤概览 —— 配置、统计、题库规模、最近对局', async () => {
  await withServer(fakeDb(), async (base, headers) => {
    const data = await (await fetch(`${base}/api/soup/overview`, { headers })).json();
    assert.equal(data.ok, true);
    assert.equal(data.settings.enabled, true);
    assert.equal(data.settings.maxQuestions, 30);
    assert.equal(data.settings.aiJudge, true);
    assert.equal(data.aiReady, false, '测试环境没有 AI 密钥');
    assert.equal(data.stats.total, 2);
    assert.equal(data.stats.playing, 1);
    assert.equal(data.stats.todayTotal, 1);
    assert.equal(data.library.total, SOUP_TOTAL);
    assert.ok(data.library.total >= 17000);
    assert.ok(Object.keys(data.library.bySource).includes('lpj'));
    assert.equal(data.library.difficultyLabels['1'], '简单');
    assert.equal(data.recent.length, 2);
    assert.equal(data.recent[0].title.length > 0, true);
    assert.ok(['简单', '中等', '烧脑'].includes(data.recent[0].difficultyLabel));
  });
});

test('接口：对局记录筛选（状态 / 日期），行里带题目标题与难度', async () => {
  await withServer(fakeDb(), async (base, headers) => {
    const all = await (await fetch(`${base}/api/soup/games`, { headers })).json();
    assert.equal(all.total, 2);
    assert.equal(all.rows[0].puzzleId, 1);
    assert.ok(all.rows[0].title.length > 0);
    assert.ok(all.rows[0].riddle.length > 0);
    assert.ok(all.rows[0].answer.length > 0);

    const playing = await (await fetch(`${base}/api/soup/games?status=playing`, { headers })).json();
    assert.equal(playing.total, 1);
    assert.equal(playing.rows[0].sceneKey, 'group:G1');

    const day = await (await fetch(`${base}/api/soup/games?day=2026-12-22`, { headers })).json();
    assert.equal(day.total, 1);
    assert.equal(day.rows[0].status, 'solved');
  });
});

test('接口：题库检索（搜汤面 / 汤底）、单题详情、题号越界、非 GET 405', async () => {
  await withServer(fakeDb(), async (base, headers) => {
    const all = await (await fetch(`${base}/api/soup/search?limit=5&offset=0`, { headers })).json();
    assert.equal(all.total, SOUP_TOTAL);
    assert.equal(all.rows.length, 5);
    assert.equal(all.rows[0].id, 1);

    // 用第一题的汤底里一个词去搜，应该能搜回来（可能多题命中）
    const keyword = getSoupRows()[0]!.a.slice(0, 4);
    const hit = await (await fetch(`${base}/api/soup/search?q=${encodeURIComponent(keyword)}&limit=50`, { headers })).json();
    assert.ok(hit.total >= 1);
    assert.ok(hit.rows.some((row: any) => row.id === 1));
    assert.ok(hit.rows[0].answer.length > 0);
    assert.ok(hit.rows[0].sourceLabel.length > 0);

    const one = await (await fetch(`${base}/api/soup/puzzle?id=1`, { headers })).json();
    assert.equal(one.id, 1);
    assert.equal(one.riddle, getSoupRows()[0]!.r);
    assert.equal(one.answer, getSoupRows()[0]!.a);

    const bad = await fetch(`${base}/api/soup/puzzle?id=${SOUP_TOTAL + 1}`, { headers });
    assert.equal(bad.status, 400);

    const post = await fetch(`${base}/api/soup/overview`, { method: 'POST', headers, body: '{}' });
    assert.equal(post.status, 405);

    const missing = await fetch(`${base}/api/soup/unknown`, { headers });
    assert.equal(missing.status, 404);
  });
});

test('接口：数据库未启用时对局记录回 503（题库检索不依赖库，照常）', async () => {
  await withServer({ persistent: false }, async (base, headers) => {
    const games = await fetch(`${base}/api/soup/games`, { headers });
    assert.equal(games.status, 503);
    const search = await (await fetch(`${base}/api/soup/search?limit=1`, { headers })).json();
    assert.equal(search.total, SOUP_TOTAL);
  });
});
test('接口：屏蔽 / 解禁题号 —— 写入设置、概览与检索带标记、已屏蔽清单、区块解禁与校验', async () => {
  await withServer(fakeDb(), async (base, headers, bot) => {
    const post = async (path: string, body: unknown) => {
      const res = await fetch(`${base}${path}`, {
        method: 'POST', headers, body: JSON.stringify(body),
      });
      return { status: res.status, data: await res.json() };
    };

    // 先屏蔽 1、2 和 5-7 区间
    const blocked = await post('/api/soup/block', { ids: '1, 2, 5-7' });
    assert.equal(blocked.status, 200);
    assert.deepEqual(blocked.data.blocked, [1, 2, 5, 6, 7]);
    assert.equal(blocked.data.blockedCount, 5);
    assert.equal(blocked.data.available, SOUP_TOTAL - 5);
    assert.equal(blocked.data.added, 5);
    // 真的写进了运行参数（群命令读的就是这份）
    assert.deepEqual(bot.settings.get().soup.blocked, [1, 2, 5, 6, 7]);

    // 重复屏蔽只算新增
    const again = await post('/api/soup/block', { ids: [2, 3] });
    assert.equal(again.status, 200);
    assert.equal(again.data.added, 1);
    assert.deepEqual(again.data.blocked, [1, 2, 3, 5, 6, 7]);

    // 概览带屏蔽数量
    const over = await (await fetch(`${base}/api/soup/overview`, { headers })).json();
    assert.equal(over.blocked.count, 6);
    assert.equal(over.blocked.available, SOUP_TOTAL - 6);
    assert.deepEqual(over.settings.blocked, [1, 2, 3, 5, 6, 7]);

    // 题库检索：被屏蔽的行带 blocked 标记
    const search = await (await fetch(`${base}/api/soup/search?limit=10`, { headers })).json();
    assert.equal(search.blockedTotal, 6);
    assert.equal(search.rows.find((row: any) => row.id === 1).blocked, true);
    assert.equal(search.rows.find((row: any) => row.id === 4).blocked, false);

    // 单题详情带 blocked
    assert.equal((await (await fetch(`${base}/api/soup/puzzle?id=2`, { headers })).json()).blocked, true);
    assert.equal((await (await fetch(`${base}/api/soup/puzzle?id=4`, { headers })).json()).blocked, false);

    // 已屏蔽清单：题号 + 题面
    const list = await (await fetch(`${base}/api/soup/blocked?limit=3`, { headers })).json();
    assert.equal(list.total, 6);
    assert.equal(list.rows.length, 3);
    assert.equal(list.rows[0].id, 1);
    assert.ok(list.rows[0].riddle.length > 0);

    // 解禁 2 道
    const un = await post('/api/soup/unblock', { ids: '2, 3' });
    assert.equal(un.status, 200);
    assert.deepEqual(un.data.blocked, [1, 5, 6, 7]);

    // 校验：非法 / 空 / 超范围
    assert.equal((await post('/api/soup/block', { ids: '0, abc' })).status, 400);
    assert.equal((await post('/api/soup/block', { ids: '' })).status, 400);
    assert.equal((await post('/api/soup/block', { ids: [SOUP_TOTAL + 1] })).status, 400);
    assert.equal((await post('/api/soup/unblock', { ids: [] })).status, 400);
    // 校验失败不动原值
    assert.deepEqual(bot.settings.get().soup.blocked, [1, 5, 6, 7]);

    // 全部解禁
    const all = await post('/api/soup/unblock', { all: true });
    assert.equal(all.status, 200);
    assert.deepEqual(all.data.blocked, []);
    assert.equal(all.data.available, SOUP_TOTAL);
    assert.deepEqual(bot.settings.get().soup.blocked, []);

    // POST 到只读接口仍是 405
    assert.equal((await post('/api/soup/blocked', {})).status, 405);
    assert.equal((await post('/api/soup/games', {})).status, 405);
  });
});
