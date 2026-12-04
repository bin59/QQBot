import assert from 'node:assert/strict';
import test from 'node:test';
import { Router } from '../src/router';
import { NullDatabase, type BotDatabase } from '../src/db';
import { NullPlanReader, type PlanBalance, type PlanLookup, type PlanProfile } from '../src/plan';
import {
  formatAgo,
  formatMoney,
  formatPlaytime,
  formatWhen,
  registerServerInfoCommands,
} from '../src/features/serverinfo';
import { Logger } from '../src/logger';
import type { MessageContext } from '../src/types';
import type { QQBot } from '../src/bot';

const logger = new Logger('error');

function makeCtx(content: string, overrides: Partial<MessageContext> = {}): MessageContext {
  return {
    scene: 'group', eventId: 'e1', msgId: 'm1', targetOpenid: 'G1',
    userOpenid: 'U1', authorName: '鱼片', content, rawContent: content,
    timestamp: '', attachments: [], isBot: false, dedupeKey: 'k', payload: { op: 0 },
    ...overrides,
  };
}

function balanceRow(name: string, balance: number, platform: 'java' | 'bedrock' = 'java'): PlanBalance {
  return { uuid: `uuid-${name}`, name, platform, balance };
}

function profileRow(patch: Partial<PlanProfile> = {}): PlanProfile {
  return {
    uuid: 'uuid-1', name: 'PumpkinVegetable', nickname: '南瓜', platform: 'java',
    balance: 15869.88, balanceRank: 4,
    registered: new Date('2026-05-11T10:00:00+08:00').getTime(),
    lastSeen: new Date('2026-12-01T12:01:00+08:00').getTime(),
    online: false, totalSeconds: 695667, sessions: 628,
    mobKills: 1889, deaths: 155, pvpKills: 61, pvpDeaths: 44,
    avgPing: 48.85, banned: false, opped: true,
    ...patch,
  };
}

function fakePlan(patch: Partial<PlanLookup> = {}): PlanLookup {
  return {
    search: async () => [],
    topBalances: async () => [],
    balanceCount: async () => 0,
    profile: async () => null,
    onlinePlayers: async () => [],
    summary: async () => null,
    close: async () => {},
    ...patch,
  };
}

function makeRouter(plan: PlanLookup, db: BotDatabase = new NullDatabase()): Router {
  const router = new Router({ commandPrefix: '/' } as any, logger);
  registerServerInfoCommands(router, db);
  return router;
}

function makeBot(plan: PlanLookup, db: BotDatabase = new NullDatabase()): { bot: QQBot; replies: string[] } {
  const replies: string[] = [];
  const bot = {
    config: { commandPrefix: '/' },
    // router 只用到 recordCommand；命令内部用的是 registerServerInfoCommands 传进去的 db
    db: { recordCommand: async () => {} },
    plan,
    reply: async (_ctx: MessageContext, text: string) => { replies.push(text); return {}; },
  } as unknown as QQBot;
  return { bot, replies };
}

test('格式化：千分位、时长、相对时间', () => {
  assert.equal(formatMoney(97290.489, 0), '97,290');
  assert.equal(formatMoney(15869.88), '15,869.88');
  assert.equal(formatMoney(0), '0.00');
  assert.equal(formatMoney(999), '999.00');
  assert.equal(formatMoney(1234567.5, 0), '1,234,568');

  assert.equal(formatPlaytime(695667), '8 天 1 小时');
  assert.equal(formatPlaytime(3720), '1 小时 2 分');
  assert.equal(formatPlaytime(90), '1 分钟');
  assert.equal(formatPlaytime(30), '不到 1 分钟');

  const now = new Date('2026-12-04T19:00:00+08:00').getTime();
  assert.equal(formatAgo(now - 30_000, now), '刚刚');
  assert.equal(formatAgo(now - 5 * 60_000, now), '5 分钟前');
  assert.equal(formatAgo(now - 3 * 3_600_000, now), '3 小时前');
  assert.equal(formatAgo(now - 2 * 86_400_000, now), '2 天前');
  assert.equal(formatAgo(0, now), '无记录');
  assert.equal(formatWhen(0), '无记录');
});

test('/南瓜币：名次、千分位、翻页提示', async () => {
  const rows = Array.from({ length: 10 }, (_, i) => balanceRow(`player${i + 1}`, (10 - i) * 1000));
  const plan = fakePlan({ topBalances: async () => rows, balanceCount: async () => 15 });
  const router = makeRouter(plan);
  const { bot, replies } = makeBot(plan);

  await router.handle(makeCtx('/南瓜币'), bot);
  const text = replies[0]!;
  assert.match(text, /南瓜币排行榜 · 共 15 人/);
  assert.match(text, /1\. player1\s+10,000/);
  assert.match(text, /第 1\/2 页 · \/南瓜币 2 看下一页/);

  // 第二页要翻到 offset 10
  let captured = -1;
  const page2 = fakePlan({
    topBalances: async (_limit, offset) => { captured = offset; return [balanceRow('last', 500)]; },
    balanceCount: async () => 15,
  });
  const router2 = makeRouter(page2);
  const bot2 = makeBot(page2);
  await router2.handle(makeCtx('/南瓜币 2', { userOpenid: 'U2' }), bot2.bot);
  assert.equal(captured, 10);
  assert.match(bot2.replies[0]!, /11\. last/);
});

test('/南瓜币：没有采样数据时说明原因', async () => {
  const plan = fakePlan({ topBalances: async () => [], balanceCount: async () => 0 });
  const router = makeRouter(plan);
  const { bot, replies } = makeBot(plan);
  await router.handle(makeCtx('/南瓜币'), bot);
  assert.match(replies[0]!, /还没有南瓜币采样数据/);
});

test('/玩家：档案字段齐全', async () => {
  const plan = fakePlan({ profile: async () => profileRow() });
  const router = makeRouter(plan);
  const { bot, replies } = makeBot(plan);

  await router.handle(makeCtx('/玩家 PumpkinVegetable'), bot);
  const text = replies[0]!;
  assert.match(text, /玩家档案 · PumpkinVegetable（南瓜）/);
  assert.match(text, /Java · OP/);
  assert.match(text, /南瓜币 {2}15,869\.88（第 4 名）/);
  assert.match(text, /累计 8 天 1 小时 · 登录 628 次/);
  assert.match(text, /怪物 1,889 · 玩家 61/);
  assert.match(text, /阵亡 {2}155 次（被玩家 44 次）/);
  assert.match(text, /平均 49 ms/);
  assert.match(text, /首次 {2}2026-05-11/);
});

test('/玩家：找不到人时给出下一步', async () => {
  const plan = fakePlan({ profile: async () => null });
  const router = makeRouter(plan);
  const { bot, replies } = makeBot(plan);
  await router.handle(makeCtx('/玩家 不存在的人'), bot);
  assert.match(replies[0]!, /没有「不存在的人」/);
  assert.match(replies[0]!, /\/id/);
});

test('/在线：空列表与有数据', async () => {
  const empty = fakePlan({ onlinePlayers: async () => [] });
  const router = makeRouter(empty);
  const bot1 = makeBot(empty);
  await router.handle(makeCtx('/在线'), bot1.bot);
  assert.match(bot1.replies[0]!, /现在服里没人/);

  const plan = fakePlan({
    onlinePlayers: async () => [
      { name: 'PumpkinVegetable', platform: 'java', since: Date.now() - 4_320_000, seconds: 4320, ping: 42.4 },
      { name: '.Player1', platform: 'bedrock', since: Date.now() - 600_000, seconds: 600, ping: null },
    ],
  });
  const router2 = makeRouter(plan);
  const bot2 = makeBot(plan);
  await router2.handle(makeCtx('/在线', { userOpenid: 'U2' }), bot2.bot);
  const text = bot2.replies[0]!;
  assert.match(text, /当前在线 2 人/);
  assert.match(text, /1\. PumpkinVegetable · 已在线 1 小时 12 分 · 42ms/);
  assert.match(text, /2\. \.Player1 · 已在线 10 分钟 ·基岩/);
});

test('/服务器：TPS / CPU / 内存 / 玩家数', async () => {
  const plan = fakePlan({
    summary: async () => ({
      serverName: 'Plan', version: '5.9 build 3705',
      players: 323, online: 0, todayActive: 12, weekNew: 2,
      tps: 19.99, mspt: 7.04, cpu: 6.2, ramMb: 11263, entities: 569, chunks: 750,
    }),
  });
  const router = makeRouter(plan);
  const { bot, replies } = makeBot(plan);
  await router.handle(makeCtx('/服务器'), bot);
  const text = replies[0]!;
  assert.match(text, /服务器概况 · Plan 5\.9/);
  assert.match(text, /TPS 19\.99 · MSPT 7\.0 ms · CPU 6\.2%/);
  assert.match(text, /内存 11\.0 GB · 实体 569 · 区块 750/);
  assert.match(text, /玩家 323 人 · 在线 0 · 今日活跃 12 · 本周新增 2/);
});

test('/我的南瓜币：未绑定提示，绑定了查自己的余额', async () => {
  const plan = fakePlan({ profile: async () => profileRow() });
  const noBind = {
    ...new NullDatabase(),
    getMcBindings: async () => [],
  } as unknown as BotDatabase;
  const router = makeRouter(plan, noBind);
  const bot1 = makeBot(plan, noBind);
  await router.handle(makeCtx('/我的南瓜币'), bot1.bot);
  assert.match(bot1.replies[0]!, /还没绑定游戏 ID/);

  const withBind = {
    ...new NullDatabase(),
    getMcBindings: async () => [{
      id: 1, qqOpenid: 'U1', platform: 'java', playerName: 'PumpkinVegetable',
      uuid: 'uuid-1', boundBy: '', note: '', boundAt: '',
    }],
  } as unknown as BotDatabase;
  const router2 = makeRouter(plan, withBind);
  const bot2 = makeBot(plan, withBind);
  await router2.handle(makeCtx('/我的南瓜币', { userOpenid: 'U2' }), bot2.bot);
  assert.match(bot2.replies[0]!, /PumpkinVegetable：15,869\.88 南瓜币 · 第 4 名/);
});

test('Plan 没启用时给出明确原因', async () => {
  const router = makeRouter(new NullPlanReader());
  const bot = makeBot(new NullPlanReader());
  await router.handle(makeCtx('/南瓜币'), bot.bot);
  assert.match(bot.replies[0]!, /服务器数据没连上/);
  assert.match(bot.replies[0]!, /QQBOT_PLAN_ENABLED/);
});
