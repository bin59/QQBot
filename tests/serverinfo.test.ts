import assert from 'node:assert/strict';
import test from 'node:test';
import { Router } from '../src/router';
import { NullDatabase, type BotDatabase } from '../src/db';
import { NullPlanReader, type PlanBalance, type PlanLookup, type PlanPlayerRow, type PlanProfile, type PlanRankRow } from '../src/plan';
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

function rankRow(name: string, value: number, extra = 0, platform: 'java' | 'bedrock' = 'java'): PlanRankRow {
  return { uuid: `uuid-${name}`, name, platform, value, extra };
}

function playerRow(patch: Partial<PlanPlayerRow> = {}): PlanPlayerRow {
  return {
    uuid: 'uuid-1', name: 'PumpkinVegetable', platform: 'java',
    lastSeen: Date.now() - 3 * 3_600_000, online: false,
    totalSeconds: 695667, sessions: 628,
    ...patch,
  };
}

function fakePlan(patch: Partial<PlanLookup> = {}): PlanLookup {
  return {
    search: async () => [],
    topBalances: async () => [],
    balanceCount: async () => 0,
    profile: async () => null,
    topPlaytime: async () => [],
    topDeaths: async () => [],
    topKills: async () => [],
    rankCount: async () => 0,
    listPlayers: async () => [],
    playerCount: async () => 0,
    onlinePlayers: async () => [],
    summary: async () => null,
    close: async () => {},
    ...patch,
  };
}

function makeRouter(
  plan: PlanLookup,
  db: BotDatabase = new NullDatabase(),
  deps: { skinOf?: (uuid: string, apiBase: string) => Promise<Buffer | null> } = {},
): Router {
  const router = new Router({ commandPrefix: '/' } as any, logger);
  registerServerInfoCommands(router, db, deps);
  return router;
}

function makeBot(plan: PlanLookup, db: BotDatabase = new NullDatabase(), skin = false): { bot: QQBot; replies: string[] } {
  const replies: string[] = [];
  const bot = {
    config: { commandPrefix: '/', ...(skin ? { skin: { enabled: true, apiBase: 'https://littleskin.cn' } } : {}) },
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
  assert.match(text, /🥇 player1 · 10,000/);
  assert.match(text, /🥈 player2 · 9,000/);
  assert.match(text, /🔟 player10 · 1,000/);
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
  assert.match(bot2.replies[0]!, /11\. last · 500/);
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
  assert.match(text, /平台 {4}Java · OP/);
  assert.match(text, /南瓜币 {2}15,869\.88（第 4 名）/);
  assert.match(text, /在线 {4}8 天 1 小时（含挂机）· 登录 628 次/);
  assert.match(text, /最近 {4}2026-12-01 12:01/);
  assert.match(text, /击杀 {4}怪物 1,889 · 玩家 61/);
  assert.match(text, /阵亡 {4}155 次（被玩家 44 次）/);
  assert.match(text, /延迟 {4}平均 49 ms/);
  assert.match(text, /首次 {4}2026-05-11/);
  // 档案和榜单共用一条分隔线，标题下留一根
  assert.match(text, /\n─{6,}\n/);
});

test('/玩家：Java 玩家先发档案，再发渲染好的皮肤图', async () => {
  const plan = fakePlan({ profile: async () => profileRow() });
  const png = Buffer.from('fake-skin-png');
  const seen: string[] = [];
  const router = makeRouter(plan, new NullDatabase(), {
    skinOf: async (uuid, apiBase) => { seen.push(`${uuid}|${apiBase}`); return png; },
  });
  const replies: string[] = [];
  const media: string[] = [];
  const bot = {
    config: { commandPrefix: '/', skin: { enabled: true, apiBase: 'https://littleskin.cn' } },
    db: { recordCommand: async () => {} },
    plan,
    reply: async (_ctx: MessageContext, text: string) => { replies.push(text); return {}; },
    replyMedia: async (_ctx: MessageContext, source: string) => { media.push(source); return {}; },
  } as unknown as QQBot;

  await router.handle(makeCtx('/玩家 PumpkinVegetable'), bot);
  assert.match(replies[0]!, /玩家档案 · PumpkinVegetable/);
  assert.deepEqual(seen, ['uuid-1|https://littleskin.cn']);
  assert.deepEqual(media, [png.toString('base64')]);
});

test('/玩家：皮肤站没查到皮肤时补一句说明', async () => {
  const plan = fakePlan({ profile: async () => profileRow() });
  const router = makeRouter(plan, new NullDatabase(), { skinOf: async () => null });
  const replies: string[] = [];
  const media: string[] = [];
  const bot = {
    config: { commandPrefix: '/', skin: { enabled: true, apiBase: 'https://littleskin.cn' } },
    db: { recordCommand: async () => {} },
    plan,
    reply: async (_ctx: MessageContext, text: string) => { replies.push(text); return {}; },
    replyMedia: async (_ctx: MessageContext, source: string) => { media.push(source); return {}; },
  } as unknown as QQBot;

  await router.handle(makeCtx('/玩家 PumpkinVegetable'), bot);
  assert.match(replies[1]!, /没查到这套皮肤/);
  assert.equal(media.length, 0);
});

test('/玩家：基岩版不发图，说明皮肤在客户端', async () => {
  const plan = fakePlan({ profile: async () => profileRow({ platform: 'bedrock', name: '.Player1' }) });
  const router = makeRouter(plan, new NullDatabase(), { skinOf: async () => Buffer.from('x') });
  const { bot, replies } = makeBot(plan, new NullDatabase(), true);
  await router.handle(makeCtx('/玩家 .Player1'), bot);
  assert.match(replies[0]!, /基岩版皮肤只存在客户端/);
  assert.equal(replies.length, 1);
});

test('/玩家：找不到人时给出下一步', async () => {
  const plan = fakePlan({ profile: async () => null });
  const router = makeRouter(plan);
  const { bot, replies } = makeBot(plan);
  await router.handle(makeCtx('/玩家 不存在的人'), bot);
  assert.match(replies[0]!, /没有「不存在的人」/);
  assert.match(replies[0]!, /\/id/);
});

test('/在线榜：时长、登录次数、翻页', async () => {
  const plan = fakePlan({
    topPlaytime: async (_limit, offset) => (offset === 0
      ? [rankRow('tiebi', 695667, 628), rankRow('.Player1', 3600, 3, 'bedrock')]
      : [rankRow('last', 600, 1)]),
    rankCount: async () => 15,
  });
  const router = makeRouter(plan);
  const { bot, replies } = makeBot(plan);

  await router.handle(makeCtx('/在线榜'), bot);
  const text = replies[0]!;
  assert.match(text, /在线时长榜（含挂机） · 共 15 人/);
  assert.match(text, /🥇 tiebi · 8 天 1 小时 · 628 次登录/);
  assert.match(text, /🥈 \.Player1（基岩） · 1 小时 · 3 次登录/);
  assert.match(text, /第 1\/2 页 · \/在线榜 2 看下一页/);

  let captured = -1;
  const page2 = fakePlan({
    topPlaytime: async (_limit, offset) => { captured = offset; return [rankRow('last', 600, 1)]; },
    rankCount: async () => 15,
  });
  const router2 = makeRouter(page2);
  const bot2 = makeBot(page2);
  await router2.handle(makeCtx('/在线榜 2', { userOpenid: 'U2' }), bot2.bot);
  assert.equal(captured, 10);
  assert.match(bot2.replies[0]!, /11\. last · 10 分钟 · 1 次登录/);
});

test('/阵亡榜：次数与被玩家击杀', async () => {
  const plan = fakePlan({
    topDeaths: async () => [rankRow('tiebi', 1234, 56), rankRow('newbie', 3)],
    rankCount: async () => 2,
  });
  const router = makeRouter(plan);
  const { bot, replies } = makeBot(plan);
  await router.handle(makeCtx('/阵亡榜'), bot);
  const text = replies[0]!;
  assert.match(text, /阵亡榜 · 共 2 人/);
  assert.match(text, /🥇 tiebi · 1,234 次 · 被玩家杀 56 次/);
  assert.match(text, /🥈 newbie · 3 次$/m);
  // 单页且没截断就不留页脚，版面更干净
  assert.doesNotMatch(text, /第 1\/1 页/);
});

test('/击杀榜：总击杀与其中的玩家击杀', async () => {
  const plan = fakePlan({
    topKills: async () => [rankRow('tiebi', 2345, 120), rankRow('.Player2', 88, 0, 'bedrock')],
    rankCount: async () => 2,
  });
  const router = makeRouter(plan);
  const { bot, replies } = makeBot(plan);
  await router.handle(makeCtx('/击杀榜'), bot);
  const text = replies[0]!;
  assert.match(text, /击杀榜 · 共 2 人/);
  assert.match(text, /🥇 tiebi · 2,345 杀 · 玩家 120/);
  assert.match(text, /🥈 \.Player2（基岩） · 88 杀$/m);
});

test('三个排行榜：没数据时说明原因', async () => {
  const plan = fakePlan();
  const router = makeRouter(plan);
  const { bot, replies } = makeBot(plan);
  await router.handle(makeCtx('/在线榜', { userOpenid: 'A' }), bot);
  await router.handle(makeCtx('/阵亡榜', { userOpenid: 'B' }), bot);
  await router.handle(makeCtx('/击杀榜', { userOpenid: 'C' }), bot);
  assert.match(replies[0]!, /还没有在线时长记录/);
  assert.match(replies[1]!, /还没有阵亡记录/);
  assert.match(replies[2]!, /还没有击杀记录/);
});

test('/玩家列表：在线标记、最近在线、翻页', async () => {
  const now = Date.now();
  const plan = fakePlan({
    listPlayers: async (_limit, offset) => (offset === 0
      ? [
        playerRow({
          name: '.Player60748935', platform: 'bedrock', online: true,
          lastSeen: now - 600_000, totalSeconds: 1_245_600, sessions: 851,
        }),
        playerRow(),
      ]
      : [playerRow({ name: 'lastone', lastSeen: now - 30 * 86_400_000, totalSeconds: 0, sessions: 0 })]),
    playerCount: async () => 285,
  });
  const router = makeRouter(plan);
  const { bot, replies } = makeBot(plan);

  await router.handle(makeCtx('/玩家列表'), bot);
  const text = replies[0]!;
  assert.match(text, /玩家列表 · 共 285 人/);
  assert.match(text, /🎮 本页 1 人在线/);
  assert.match(text, /01 · \.Player60748935（基岩） · 🟢 在线中 · 累计 14 天 10 小时/);
  assert.match(text, /02 · PumpkinVegetable · 3 小时前 · 累计 8 天 1 小时/);
  assert.match(text, /第 1\/10 页 · \/玩家列表 2 看下一页 · 只列前 150 名/);

  let captured = -1;
  const page2 = fakePlan({
    listPlayers: async (_limit, offset) => { captured = offset; return [playerRow({ name: 'lastone' })]; },
    playerCount: async () => 285,
  });
  const router2 = makeRouter(page2);
  const bot2 = makeBot(page2);
  await router2.handle(makeCtx('/玩家列表 2', { userOpenid: 'U2' }), bot2.bot);
  assert.equal(captured, 15);
  assert.match(bot2.replies[0]!, /16 · lastone/);
  assert.doesNotMatch(bot2.replies[0]!, /人在线/);
});

test('/玩家列表：没有记录与翻过头', async () => {
  const empty = fakePlan({ listPlayers: async () => [], playerCount: async () => 0 });
  const router = makeRouter(empty);
  const bot1 = makeBot(empty);
  await router.handle(makeCtx('/玩家列表'), bot1.bot);
  assert.match(bot1.replies[0]!, /还没有玩家记录/);

  const gone = fakePlan({ listPlayers: async () => [], playerCount: async () => 3 });
  const router2 = makeRouter(gone);
  const bot2 = makeBot(gone);
  await router2.handle(makeCtx('/玩家列表 2', { userOpenid: 'U2' }), bot2.bot);
  assert.match(bot2.replies[0]!, /没有第 2 页了，一共 1 页/);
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
  assert.match(text, /01 · PumpkinVegetable · 已在线 1 小时 12 分 · 42ms/);
  assert.match(text, /02 · \.Player1（基岩） · 已在线 10 分钟$/m);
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
  assert.match(text, /TPS 19\.99 🟢 · MSPT 7\.0 ms · CPU 6\.2%/);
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
  assert.match(bot2.replies[0]!, /PumpkinVegetable · 15,869\.88 南瓜币（第 4 名）/);
});

test('Plan 没启用时给出明确原因', async () => {
  const router = makeRouter(new NullPlanReader());
  const bot = makeBot(new NullPlanReader());
  await router.handle(makeCtx('/南瓜币'), bot.bot);
  assert.match(bot.replies[0]!, /服务器数据没连上/);
  assert.match(bot.replies[0]!, /QQBOT_PLAN_ENABLED/);
});
