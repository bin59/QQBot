import assert from 'node:assert/strict';
import test from 'node:test';
import { loadConfig } from '../src/config';
import { Logger } from '../src/logger';
import { QQBot } from '../src/bot';
import { LocalHttpServer } from '../src/http';
import { ACHIEVEMENTS, raceOfDay, shDay } from '../src/fun';
import { waitPort } from './support';

const logger = new Logger('error');

/** 假库：只实现趣味玩法面板用到的聚合与列表方法。 */
function fakeDb() {
  const settings = new Map<string, string>();
  return {
    persistent: true,
    getSetting: async (key: string) => (settings.has(key) ? { value: settings.get(key)!, updatedAt: '' } : null),
    saveSetting: async (key: string, value: string) => { settings.set(key, value); return ''; },
    settingsMap: settings,
    getGroups: async () => [{ groupOpenid: 'G1', name: '秘密基地', groupCode: '' }],
    funOverviewStats: async () => ({
      unlocked: 4, achievers: 2, raceBetsToday: 3, raceStakeToday: 50, raceUnsettledToday: 1,
      raceWonToday: 1, wheelToday: 2, wheelTotal: 9, openVotes: 1, totalVotes: 2,
      ballots: 3, pets: 1, bonds: 1, activeBombs: 0,
    }),
    achievementUnlockCounts: async () => [{ code: 'first_checkin', count: 2 }, { code: 'streak7', count: 1 }],
    listRaceBets: async (day: string) => day ? [
      { id: 1, day: '2026-12-19', openid: 'U1', name: '鱼片', horse: 4, stake: 20, odds: 1.6, checkinKey: 'k', settled: false, won: false, payout: 0, createdAt: '2026-12-19 10:00:00' },
      { id: 2, day: '2026-12-19', openid: 'U2', name: '阿鱼', horse: 4, stake: 20, odds: 1.6, checkinKey: 'k', settled: true, won: true, payout: 32, createdAt: '2026-12-19 10:01:00' },
      { id: 3, day: '2026-12-19', openid: 'U3', name: '南瓜', horse: 1, stake: 10, odds: 2.2, checkinKey: 'k', settled: true, won: false, payout: 0, createdAt: '2026-12-19 10:02:00' },
    ] : [],
    listWheelLogs: async () => [
      { id: 2, openid: 'U1', name: '鱼片', prize: '+20 积分', delta: 15, day: '2026-12-19', createdAt: '2026-12-19 11:00:00' },
    ],
    listRecentVotes: async () => [
      { id: 7, groupOpenid: 'G1', title: '今晚打不打本', optionsJson: '["打","不打","看情况"]', createdBy: 'U1', createdByName: '鱼片', closed: false, createdAt: '2026-12-19 09:00:00' },
    ],
    listBallots: async (voteId: number) => (voteId === 7 ? [
      { voteId: 7, userOpenid: 'U1', name: '鱼片', optionIndex: 0 },
      { voteId: 7, userOpenid: 'U2', name: '阿鱼', optionIndex: 0 },
      { voteId: 7, userOpenid: 'U3', name: '南瓜', optionIndex: 2 },
    ] : []),
    listAllPets: async () => [
      { groupOpenid: 'G1', name: '小南瓜', exp: 35, feeds: 7, lastFedBy: '鱼片', lastFedAt: '2026-12-19 23:00:00.000000', createdAt: '2026-12-18 09:00:00' },
    ],
    listRecentBonds: async () => [
      { aOpenid: 'U1', aName: '鱼片', bOpenid: 'U2', bName: '阿鱼', createdAt: '2026-12-19 08:00:00' },
    ],
    listActiveBombs: async () => [],
  } as any;
}

async function withServer(db: any, run: (base: string, headers: Record<string, string>, bot: QQBot) => Promise<void>) {
  const env = {
    ...process.env,
    QQBOT_HTTP_PORT: '0',
    QQBOT_HTTP_TOKEN: 'fun-token',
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
    await run(base, { 'X-Local-Token': 'fun-token', 'Content-Type': 'application/json' }, bot);
  } finally {
    server.stop();
  }
}

test('接口：趣味玩法概览 —— 统计、今日赛马、成就徽章', async () => {
  await withServer(fakeDb(), async (base, headers) => {
    const data = await (await fetch(`${base}/api/fun/overview`, { headers })).json();
    assert.equal(data.ok, true);
    assert.equal(data.day, shDay());
    assert.equal(data.stats.unlocked, 4);
    assert.equal(data.stats.raceBetsToday, 3);
    assert.equal(data.stats.openVotes, 1);
    assert.equal(data.race.horses.length, 6);
    assert.equal(data.race.winner, raceOfDay(shDay()).winner);
    // 押注明细：命中的那匹按 bets 聚合
    const horse = data.race.horses.find((h: any) => h.bets === 2);
    assert.ok(horse, '应该有一匹马被押了 2 注');
    assert.equal(horse.stake, 40);
    assert.equal(data.race.bets, 3);
    assert.equal(data.race.totalStake, 50);
    // 徽章墙：全量定义 + 解锁人数
    assert.equal(data.achievements.length, ACHIEVEMENTS.length);
    assert.equal(data.achievements.find((a: any) => a.code === 'first_checkin').unlocked, 2);
    assert.equal(data.achievements.find((a: any) => a.code === 'fishWhale').unlocked, 0);
  });
});

test('接口：赛马明细 / 转盘流水 / 投票计票 / 宠物等级 / 结缘', async () => {
  await withServer(fakeDb(), async (base, headers) => {
    const race = await (await fetch(`${base}/api/fun/race`, { headers })).json();
    assert.equal(race.bets.length, 3);
    assert.equal(race.bets[1].won, true);
    assert.equal(race.bets[1].payout, 32);

    const wheel = await (await fetch(`${base}/api/fun/wheel?limit=10`, { headers })).json();
    assert.equal(wheel.rows.length, 1);
    assert.equal(wheel.rows[0].prize, '+20 积分');

    const votes = await (await fetch(`${base}/api/fun/votes`, { headers })).json();
    assert.equal(votes.rows[0].group, '秘密基地');
    assert.deepEqual(votes.rows[0].options.map((o: any) => [o.label, o.count]), [['打', 2], ['不打', 0], ['看情况', 1]]);
    assert.equal(votes.rows[0].options[0].percent, 66.7);
    assert.equal(votes.rows[0].total, 3);

    const pets = await (await fetch(`${base}/api/fun/pets`, { headers })).json();
    assert.equal(pets.rows[0].group, '秘密基地');
    assert.equal(pets.rows[0].level, 3);
    assert.equal(pets.rows[0].form, '小兽');

    const bonds = await (await fetch(`${base}/api/fun/bonds`, { headers })).json();
    assert.equal(bonds.rows[0].aName, '鱼片');
    assert.equal(bonds.rows[0].bName, '阿鱼');
  });
});

test('接口：成就列表 / 炸弹 / 方法不支持与未知路径', async () => {
  await withServer(fakeDb(), async (base, headers) => {
    const ach = await (await fetch(`${base}/api/fun/achievements`, { headers })).json();
    assert.equal(ach.total, ACHIEVEMENTS.length);
    const bombs = await (await fetch(`${base}/api/fun/bombs`, { headers })).json();
    assert.deepEqual(bombs.rows, []);
    const post = await fetch(`${base}/api/fun/overview`, { method: 'POST', headers, body: '{}' });
    assert.equal(post.status, 405);
    const missing = await fetch(`${base}/api/fun/nope`, { headers });
    assert.equal(missing.status, 404);
  });
});

test('接口：每日玩法播报 —— 概览带播报状态，POST 立即发送到勾选的群并记下当天日期', async () => {
  const db = fakeDb();
  await withServer(db, async (base, headers, bot) => {
    // 默认是关的
    const off = await (await fetch(`${base}/api/fun/overview`, { headers })).json();
    assert.equal(off.digest.enabled, false);
    assert.equal(off.digest.status, 'disabled');

    const save = await bot.settings.update({ funDigest: { enabled: true, time: '12:00', groups: ['G1', 'G2'] } });
    assert.equal(save.ok, true);
    const sent: Array<{ scene: string; openid: string; message: any }> = [];
    (bot as any).sendTo = async (scene: string, openid: string, message: any) => {
      sent.push({ scene, openid, message });
      return {};
    };

    const over = await (await fetch(`${base}/api/fun/overview`, { headers })).json();
    assert.equal(over.digest.enabled, true);
    assert.equal(over.digest.time, '12:00');
    assert.equal(over.digest.groups.length, 2);
    assert.equal(over.digest.groups[0].name, '秘密基地');
    assert.ok(['waiting', 'due', 'sent'].includes(over.digest.status));

    const res = await (await fetch(`${base}/api/fun/digest/send`, { method: 'POST', headers, body: '{}' })).json();
    assert.equal(res.ok, true);
    assert.equal(res.sent, 2);
    assert.equal(sent.length, 2);
    assert.equal(sent[0].scene, 'group');
    assert.equal(sent[0].openid, 'G1');
    assert.match(sent[0].message.markdown.content, /今日玩法速报/);
    assert.ok(sent[0].message.keyboard, '播报带分类按钮');

    // 发到已保存名单 = 今天的排期用掉
    const after = await (await fetch(`${base}/api/fun/overview`, { headers })).json();
    assert.equal(after.digest.status, 'sent');
    assert.match(String(db.settingsMap.get('fun_digest_last')), /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/, '记的是真实发送时刻');

    // 没勾群又没传 groups → 400
    await bot.settings.update({ funDigest: { groups: [] } });
    const empty = await fetch(`${base}/api/fun/digest/send`, { method: 'POST', headers, body: '{}' });
    assert.equal(empty.status, 400);
  });
});

test('接口：数据库未启用时明确报 503，不出假数据', async () => {
  const db = fakeDb();
  db.persistent = false;
  await withServer(db, async (base, headers) => {
    const res = await fetch(`${base}/api/fun/overview`, { headers });
    assert.equal(res.status, 503);
    const data = await res.json();
    assert.equal(data.ok, false);
    assert.match(data.error, /数据库未启用/);
  });
});