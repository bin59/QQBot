import assert from 'node:assert/strict';
import test from 'node:test';
import { loadConfig } from '../src/config';
import { Logger } from '../src/logger';
import { QQBot } from '../src/bot';
import { NullDatabase } from '../src/db';
import { Router } from '../src/router';
import { LocalHttpServer } from '../src/http';
import { GACHA_CARDS, registerGameCommands } from '../src/features/games';
import type { MessageContext, SendResult } from '../src/types';
import { waitPort } from './support';

const logger = new Logger('error', undefined, 20);

function context(): MessageContext {
  return {
    scene: 'group', eventId: 'e1', msgId: 'm1', targetOpenid: 'G1', userOpenid: 'U1',
    authorName: '鱼片', content: '/抽卡', rawContent: '/抽卡', timestamp: '',
    attachments: [], isBot: false, dedupeKey: 'k1', payload: {} as MessageContext['payload'],
  };
}

test('/抽卡 每次都写入一条流水', async () => {
  const config = loadConfig({ dryRun: true });
  const router = new Router(config, logger);
  const logs: Array<Record<string, unknown>> = [];
  const db: any = new NullDatabase();
  db.insertGachaLog = async (input: Record<string, unknown>) => { logs.push(input); };
  // 抽卡要花积分，这里给足余额（每天限 3 次，正好跑满）
  db.getGameData = async () => ({ userOpenid: 'U1', dataJson: '{}', updatedAt: '' });
  db.setGameData = async () => {};
  db.getCheckin = async (key: string) => ({
    key, name: '鱼片', last: null, streak: 0, total: 0, points: 999, spentPoints: 0,
  });
  db.spendCheckinPoints = async () => true;
  registerGameCommands(router, db);
  const command = router.list().find((item) => item.name === '抽卡')!;
  const bot = {
    replyImage: async (): Promise<SendResult> => ({}),
    logger: { warn: () => {} },
  } as unknown as QQBot;

  for (let i = 0; i < 3; i++) {
    await command.handler({ ctx: context(), bot, args: [], rawArgs: '', reply: async () => ({}) });
  }
  assert.equal(logs.length, 3);
  assert.equal(logs[0]!.userOpenid, 'U1');
  assert.equal(logs[0]!.name, '鱼片');
  assert.equal(logs[0]!.scene, 'group');
  assert.equal(logs[0]!.groupOpenid, 'G1');
  assert.ok(GACHA_CARDS.some((card) => card.id === logs[0]!.cardId && card.name === logs[0]!.cardName));
  assert.ok(['N', 'R', 'SR', 'SSR'].includes(String(logs[0]!.rarity)));
});

test('图鉴接口：卡池、流水筛选、统计与卡面缩略图', async () => {
  const env = {
    ...process.env,
    QQBOT_HTTP_PORT: '0',
    QQBOT_HTTP_TOKEN: 'gacha-token',
    QQBOT_DB_ENABLED: 'false',
  };
  const config = loadConfig({ dryRun: true }, env);
  const bot = new QQBot(config, logger);
  bot.logger = logger;

  let filter: Record<string, unknown> = {};
  let memberQuery = '';
  const db: any = new NullDatabase();
  db.getGachaLogs = async (input: Record<string, unknown>) => {
    filter = input;
    return [{
      id: 1, userOpenid: 'U1', name: '鱼片', scene: 'group', groupOpenid: 'G1',
      cardId: 'pumpkinpie', cardName: '南瓜派大师', rarity: 'SSR', createdAt: '2026-12-03 23:00:00',
    }];
  };
  db.getGachaMemberStats = async (user: string) => {
    memberQuery = user;
    return {
      total: 4, byRarity: { SSR: 1 },
      byCard: [{ cardId: 'pumpkinpie', cardName: '南瓜派大师', rarity: 'SSR', count: 1 }],
    };
  };
  db.getGachaStats = async () => ({
    total: 10, users: 3, byRarity: { N: 6, SSR: 1 },
    byCard: [{ cardId: 'pumpkinpie', cardName: '南瓜派大师', rarity: 'SSR', count: 1 }],
    top: [{ userOpenid: 'U1', name: '鱼片', count: 4, ssr: 1 }],
  });
  bot.db = db;

  const server = new LocalHttpServer(bot, logger);
  server.start();
  const base = `http://127.0.0.1:${await waitPort(server)}`;
  const headers = { 'X-Local-Token': 'gacha-token' };

  try {
    assert.equal((await fetch(`${base}/api/gacha/cards`)).status, 401);
    const cards = await (await fetch(`${base}/api/gacha/cards`, { headers })).json();
    assert.equal(cards.cards.length, 20);

    // 按群友检索图鉴：带 user 时额外返回该群友的拥有情况
    const mine = await (await fetch(`${base}/api/gacha/cards?user=${encodeURIComponent('鱼片')}`, { headers })).json();
    assert.equal(mine.cards.length, 20);
    assert.equal(memberQuery, '鱼片');
    assert.equal(mine.stats.total, 4);
    assert.equal(mine.stats.byCard[0].cardId, 'pumpkinpie');

    const logs = await (await fetch(`${base}/api/gacha/logs?rarity=SSR&user=U1&limit=10&offset=2`, { headers })).json();
    assert.equal(logs.ok, true);
    assert.equal(logs.logs[0].cardName, '南瓜派大师');
    assert.deepEqual(filter, { userOpenid: 'U1', rarity: 'SSR', limit: 10, offset: 2 });

    const stats = await (await fetch(`${base}/api/gacha/stats`, { headers })).json();
    assert.equal(stats.stats.total, 10);
    assert.equal(stats.stats.byRarity.SSR, 1);
    assert.equal(stats.stats.top[0].name, '鱼片');

    const image = await fetch(`${base}/cards/pumpkinpie.png`);
    assert.equal(image.status, 200);
    assert.equal(image.headers.get('content-type'), 'image/png');
    assert.ok((await image.arrayBuffer()).byteLength > 10000);
    assert.equal((await fetch(`${base}/cards/evil.txt`)).status, 400);
  } finally {
    server.stop();
  }
});
