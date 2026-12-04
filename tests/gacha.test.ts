import assert from 'node:assert/strict';
import test from 'node:test';
import { loadConfig } from '../src/config';
import { Logger } from '../src/logger';
import type { BotDatabase } from '../src/db';
import { Router } from '../src/router';
import type { QQBot } from '../src/bot';
import type { MessageContext, SendResult } from '../src/types';
import { shanghaiDate } from '../src/features/popular';
import {
  FISH_DAILY_LIMIT, GACHA_CARDS, GACHA_COST, GACHA_DAILY_LIMIT, RARITY_RATES,
  cardImagePath, fishRemaining, gachaRemaining, registerGameCommands, rollRarity,
} from '../src/features/games';

const logger = new Logger('error');
const config = loadConfig({ dryRun: true });

function context(): MessageContext {
  return {
    scene: 'group', eventId: 'e1', msgId: 'm1', targetOpenid: 'G1', userOpenid: 'U1',
    authorName: '鱼片', content: '/抽卡', rawContent: '/抽卡', timestamp: '',
    attachments: [], isBot: false, dedupeKey: 'k1',
    payload: {} as MessageContext['payload'],
  };
}

function fakeBot(sent: string[], fail = false): QQBot {
  return {
    replyImage: async (_ctx: MessageContext, source: string): Promise<SendResult> => {
      if (fail) throw new Error('模拟发图失败');
      sent.push(source);
      return {};
    },
    logger: { warn: () => {} },
  } as unknown as QQBot;
}

/** 内存版数据库：只实现抽卡用到的几个方法，方便验证积分与限次。 */
function memoryDb(seed: Record<string, unknown> = {}, initialCheckin = 0) {
  const store = new Map<string, string>([['U1', JSON.stringify(seed)]]);
  const logs: Array<{ cardId: string; cardName: string; rarity: string }> = [];
  let checkinPoints = initialCheckin;
  let spentPoints = 0;
  let fishPoints = 0;
  const db = {
    getGameData: async (openid: string) => (store.has(openid)
      ? { userOpenid: openid, dataJson: store.get(openid)!, updatedAt: '' }
      : null),
    setGameData: async (openid: string, json: string) => { store.set(openid, json); },
    insertGachaLog: async (log: { cardId: string; cardName: string; rarity: string }) => { logs.push(log); },
    getCheckin: async (key: string) => (checkinPoints > 0 || spentPoints > 0 || fishPoints > 0
      ? { key, name: '鱼片', last: null, streak: 0, total: 0, points: checkinPoints, spentPoints, fishPoints }
      : null),
    addCheckinPoints: async (_key: string, _name: string, amount: number, source?: 'checkin' | 'fish') => {
      checkinPoints += amount;
      if (source === 'fish' && amount > 0) fishPoints += amount;
      return checkinPoints;
    },
    spendCheckinPoints: async (_key: string, amount: number) => {
      if (amount <= 0) return true;
      if (checkinPoints < amount) return false;
      checkinPoints -= amount;
      spentPoints += amount;
      return true;
    },
  } as unknown as BotDatabase;
  return {
    db, logs,
    data: () => JSON.parse(store.get('U1') ?? '{}') as Record<string, any>,
    point: () => checkinPoints,
    spent: () => spentPoints,
    fishPoint: () => fishPoints,
  };
}

function commandByName(db: BotDatabase, name: string) {
  const router = new Router(config, logger);
  registerGameCommands(router, db);
  const command = router.list().find((item) => item.name === name);
  assert.ok(command, `没有找到命令 ${name}`);
  return command!;
}

test('卡池 20 张，ID 唯一，稀有度分布正确', () => {
  assert.equal(GACHA_CARDS.length, 20);
  assert.equal(new Set(GACHA_CARDS.map((card) => card.id)).size, 20);
  const counts = GACHA_CARDS.reduce<Record<string, number>>((acc, card) => {
    acc[card.rarity] = (acc[card.rarity] ?? 0) + 1;
    return acc;
  }, {});
  assert.deepEqual(counts, { N: 7, R: 6, SR: 5, SSR: 2 });
});

test('概率表：SSR 0.5%，四档合计 100%', () => {
  const total = RARITY_RATES.reduce((sum, item) => sum + item.weight, 0);
  assert.equal(total, 1000);
  const ssr = RARITY_RATES.find((item) => item.rarity === 'SSR')!;
  assert.equal(ssr.weight, 5, 'SSR 权重应为 5/1000 = 0.5%');
  assert.equal(new Set(RARITY_RATES.map((item) => item.rarity)).size, 4);
});

test('rollRarity 按千分比落在正确区间', () => {
  assert.equal(rollRarity(0), 'N');
  assert.equal(rollRarity(0.4999), 'N');
  assert.equal(rollRarity(0.5), 'R');
  assert.equal(rollRarity(0.7999), 'R');
  assert.equal(rollRarity(0.8), 'SR');
  assert.equal(rollRarity(0.99499), 'SR');
  assert.equal(rollRarity(0.995), 'SSR');
  assert.equal(rollRarity(0.999999), 'SSR');
  // 越界输入被夹住，不会抛错
  assert.equal(rollRarity(1), 'SSR');
  assert.equal(rollRarity(-1), 'N');
});

test('gachaRemaining：跨天自动归零', () => {
  const today = shanghaiDate();
  assert.equal(gachaRemaining({}, today), GACHA_DAILY_LIMIT);
  assert.equal(gachaRemaining({ gachaDay: today, gachaCount: 2 }, today), 1);
  assert.equal(gachaRemaining({ gachaDay: today, gachaCount: 99 }, today), 0);
  assert.equal(gachaRemaining({ gachaDay: '2000-01-01', gachaCount: 3 }, today), GACHA_DAILY_LIMIT);
});

test('20 张卡面图全部存在且路径合法', () => {
  for (const card of GACHA_CARDS) {
    const image = cardImagePath(card.id);
    assert.ok(image, `${card.name} 缺少卡面图`);
    assert.ok(image.endsWith(`${card.id}.png`));
  }
  assert.equal(cardImagePath('../evil'), null);
  assert.equal(cardImagePath('not-exist'), null);
});

test('/抽卡 扣 10 积分、记流水、发卡面图', async () => {
  const mem = memoryDb({}, 30);
  const sent: string[] = [];
  const result = await commandByName(mem.db, '抽卡').handler({
    ctx: context(), bot: fakeBot(sent), args: [], rawArgs: '', reply: async () => ({}),
  });

  assert.equal(sent.length, 1);
  assert.match(sent[0]!, /[\\/]cards[\\/][a-z0-9_-]+\.png$/);
  assert.equal(mem.logs.length, 1);
  assert.match(String(result), /抽到【.+】· (N|R|SR|SSR)/);
  assert.match(String(result), /卡池共 20 张/);
  assert.match(String(result), /-10 积分，剩余 20 分 · 今日 1\/3 次/);

  const data = mem.data();
  assert.equal(mem.point(), 20);
  assert.equal(mem.spent(), 10);
  assert.equal(data.gachaCount, 1);
  assert.equal(data.gachaDay, shanghaiDate());
  assert.equal(data.cards[mem.logs[0]!.cardName], 1);
});

test('积分不足直接拒绝，不扣分也不记流水', async () => {
  const mem = memoryDb({}, 9);
  const sent: string[] = [];
  const result = await commandByName(mem.db, '抽卡').handler({
    ctx: context(), bot: fakeBot(sent), args: [], rawArgs: '', reply: async () => ({}),
  });

  assert.equal(sent.length, 0);
  assert.equal(mem.logs.length, 0);
  assert.match(String(result), /要 10 积分/);
  assert.match(String(result), /你现在只有 9 分/);
  assert.equal(mem.point(), 9);
});

test('钓鱼积分就是签到积分：两份收入进同一个账户', async () => {
  const mem = memoryDb({}, 50);
  const result = await commandByName(mem.db, '钓鱼').handler({
    ctx: context(), bot: fakeBot([]), args: [], rawArgs: '', reply: async () => ({}),
  });
  const gained = Number(/(-|\+)(\d+) 分/.exec(String(result))?.[2] ?? 0);
  assert.ok(gained > 0, '钓鱼应该加分');
  assert.equal(mem.point(), 50 + gained);
  assert.equal(mem.fishPoint(), gained, '钓鱼收入要单独记一份来源，供经验折算');
  assert.match(String(result), new RegExp(`当前积分 ${50 + gained}`));
  assert.match(String(result), new RegExp(`今日 1/${FISH_DAILY_LIMIT} 次`));
  // 游戏数据里不再单独存 coins
  assert.equal(mem.data().coins, undefined);
  assert.equal(mem.data().fish, 1);
  assert.equal(mem.data().fishCount, 1);
  assert.equal(mem.data().fishDay, shanghaiDate());

  // 同一份积分可以直接拿去抽卡
  const draw = await commandByName(mem.db, '抽卡').handler({
    ctx: context(), bot: fakeBot([]), args: [], rawArgs: '', reply: async () => ({}),
  });
  assert.match(String(draw), /抽到【.+】/);
  assert.equal(mem.point(), 50 + gained - GACHA_COST);
});

test('每天最多 3 次，第 4 次被拒绝', async () => {
  const mem = memoryDb({}, 100);
  const command = commandByName(mem.db, '抽卡');
  const ctx = context();
  for (let index = 0; index < GACHA_DAILY_LIMIT; index += 1) {
    const result = await command.handler({
      ctx, bot: fakeBot([]), args: [], rawArgs: '', reply: async () => ({}),
    });
    assert.match(String(result), new RegExp(`今日 ${index + 1}/${GACHA_DAILY_LIMIT} 次`));
  }
  assert.equal(mem.point(), 100 - GACHA_COST * GACHA_DAILY_LIMIT);

  const blocked = await command.handler({
    ctx, bot: fakeBot([]), args: [], rawArgs: '', reply: async () => ({}),
  });
  assert.match(String(blocked), /用完了/);
  assert.equal(mem.logs.length, GACHA_DAILY_LIMIT);
  assert.equal(mem.point(), 100 - GACHA_COST * GACHA_DAILY_LIMIT);
});

test('跨天后次数重置，可以继续抽', async () => {
  const mem = memoryDb({ gachaDay: '2000-01-01', gachaCount: 3 }, 50);
  const result = await commandByName(mem.db, '抽卡').handler({
    ctx: context(), bot: fakeBot([]), args: [], rawArgs: '', reply: async () => ({}),
  });
  assert.match(String(result), /今日 1\/3 次/);
  assert.equal(mem.point(), 40);
});

test('卡面图发送失败时回退纯文本，命令不报错', async () => {
  const mem = memoryDb({}, 10);
  const result = await commandByName(mem.db, '抽卡').handler({
    ctx: context(), bot: fakeBot([], true), args: [], rawArgs: '', reply: async () => ({}),
  });
  assert.match(String(result), /抽到【.+】/);
  assert.equal(mem.logs.length, 1);
  assert.equal(mem.point(), 0);
});

test('钓鱼每天最多 5 次，第 6 次被拒绝且不加分', async () => {
  const mem = memoryDb({}, 0);
  const command = commandByName(mem.db, '钓鱼');
  const ctx = context();
  let gained = 0;
  for (let index = 0; index < FISH_DAILY_LIMIT; index += 1) {
    const result = await command.handler({
      ctx, bot: fakeBot([]), args: [], rawArgs: '', reply: async () => ({}),
    });
    gained += Number(/([-+])(\d+) 分/.exec(String(result))?.[2] ?? 0);
    assert.match(String(result), new RegExp(`今日 ${index + 1}/${FISH_DAILY_LIMIT} 次`));
  }
  assert.equal(mem.point(), gained);
  assert.equal(mem.fishPoint(), gained);

  const blocked = await command.handler({
    ctx, bot: fakeBot([]), args: [], rawArgs: '', reply: async () => ({}),
  });
  assert.match(String(blocked), /钓鱼机会已经用完了/);
  assert.equal(mem.point(), gained, '用完次数不能再加分');
  assert.equal(mem.fishPoint(), gained);
  assert.equal(mem.data().fish, FISH_DAILY_LIMIT);
  assert.equal(mem.data().fishCount, FISH_DAILY_LIMIT);
});

test('钓鱼跨天后次数重置', async () => {
  const mem = memoryDb({ fishDay: '2000-01-01', fishCount: FISH_DAILY_LIMIT }, 10);
  assert.equal(fishRemaining({ fishDay: '2000-01-01', fishCount: FISH_DAILY_LIMIT }, shanghaiDate()), FISH_DAILY_LIMIT);
  const result = await commandByName(mem.db, '钓鱼').handler({
    ctx: context(), bot: fakeBot([]), args: [], rawArgs: '', reply: async () => ({}),
  });
  assert.match(String(result), new RegExp(`今日 1/${FISH_DAILY_LIMIT} 次`));
  assert.ok(mem.point() > 10);
  assert.equal(mem.data().fishDay, shanghaiDate());
});

test('钓鱼次数按人独立计数', async () => {
  const mem = memoryDb({ fishDay: shanghaiDate(), fishCount: FISH_DAILY_LIMIT }, 10);
  const full = await commandByName(mem.db, '钓鱼').handler({
    ctx: context(), bot: fakeBot([]), args: [], rawArgs: '', reply: async () => ({}),
  });
  assert.match(String(full), /用完了/);

  const other = { ...context(), userOpenid: 'U2', authorName: '另一个群友' };
  const db = mem.db as unknown as { getGameData: (id: string) => Promise<unknown> };
  const original = db.getGameData;
  db.getGameData = async (id: string) => (id === 'U2' ? null : original(id));
  const ok = await commandByName(mem.db, '钓鱼').handler({
    ctx: other, bot: fakeBot([]), args: [], rawArgs: '', reply: async () => ({}),
  });
  assert.match(String(ok), new RegExp(`今日 1/${FISH_DAILY_LIMIT} 次`));
});
