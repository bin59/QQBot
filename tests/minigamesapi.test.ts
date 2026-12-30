import assert from 'node:assert/strict';
import { test } from 'node:test';
import { handleMiniGamesApi } from '../src/features/minigamesapi';
import { Logger } from '../src/logger';
import { FISH, GACHA_CARDS, IDIOMS, RARITY_RATES, TRUTHS } from '../src/features/games';
import { TAROT_CARDS } from '../src/fun';

const log = new Logger('error');

function makeInput(overrides: Record<string, unknown> = {}) {
  const db: any = {
    persistent: true,
    counts: async () => ({ game_stats: 7, gacha_logs: 42, love_saves: 3 }),
    getCommandUsage: async () => [
      { command: '钓鱼', usedAt: '2026-12-30 10:00:00' },
      { command: '钓鱼', usedAt: '2026-12-30 09:00:00' },
      { command: 'ping', usedAt: '2026-12-30 08:00:00' },
      { command: '赛马', usedAt: '2026-12-30 07:00:00' },
    ],
  };
  const bot: any = {
    settings: { get: () => ({ games: { gachaCost: 8, gachaDailyLimit: 2, fishDailyLimit: 4 } }) },
  };
  return {
    method: 'GET',
    pathname: '/api/minigames/overview',
    query: new URLSearchParams(),
    db,
    bot,
    log,
    ...overrides,
  } as any;
}

test('小游戏菜单目录返回所有真实玩法数据与运行参数', async () => {
  const result = await handleMiniGamesApi(makeInput());
  assert.equal(result?.status, 200);
  const data: any = result?.data;
  assert.equal(data.ok, true);
  assert.deepEqual(data.settings.games, { gachaCost: 8, gachaDailyLimit: 2, fishDailyLimit: 4 });

  assert.equal(data.catalog.fish.list.length, FISH.length);
  assert.equal(data.catalog.fish.dailyLimit, 4);
  assert.equal(data.catalog.gacha.cards.length, GACHA_CARDS.length);
  assert.equal(data.catalog.gacha.rarities.length, RARITY_RATES.length);
  assert.equal(data.catalog.gacha.cost, 8);
  assert.equal(data.catalog.idiom.list.length, IDIOMS.length);
  assert.equal(data.catalog.truth.list.length, TRUTHS.length);
  assert.equal(data.catalog.tarot.cards.length, TAROT_CARDS.length);
  assert.ok(data.catalog.wheel.prizes.length > 0);
  assert.ok(data.catalog.pet.forms.length > 0);
  assert.equal(data.catalog.links.length, 6);
  assert.equal(data.catalog.links[0].sub, 'gacha');

  assert.equal(data.counts.gacha_logs, 42);
  assert.equal(data.counts.love_saves, 3);
});

test('命令热度只统计小游戏命令并按次数降序', async () => {
  const result = await handleMiniGamesApi(makeInput());
  const usage: any[] = (result?.data as any).usage;
  assert.equal(usage.length, 2);
  assert.equal(usage[0].command, '钓鱼');
  assert.equal(usage[0].count, 2);
  assert.equal(usage[1].command, '赛马');
  assert.equal(usage[1].count, 1);
});

test('非该接口返回 null；POST 405；数据库未启用 503', async () => {
  assert.equal(await handleMiniGamesApi(makeInput({ pathname: '/api/other' })), null);
  assert.equal((await handleMiniGamesApi(makeInput({ method: 'POST' })))?.status, 405);
  const noDb = makeInput();
  noDb.db.persistent = false;
  assert.equal((await handleMiniGamesApi(noDb))?.status, 503);
});
