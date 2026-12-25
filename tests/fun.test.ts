import assert from 'node:assert/strict';
import test from 'node:test';
import { loadConfig } from '../src/config';
import { Logger } from '../src/logger';
import { Router } from '../src/router';
import type { BotDatabase } from '../src/db';
import type { MessageContext } from '../src/types';
import type { QQBot } from '../src/bot';
import {
  ACHIEVEMENTS, GUIDE_CATEGORIES, PET_FORM_NAMES, RACE_CLOSE_HOUR, RACE_STAKE_MIN, WHEEL_DAILY_LIMIT, WHEEL_PRIZES,
  bombGuess, buildGuideButtons, buildGuideMarkdown, petLevelOf, pickBombSecret, raceOfDay, racePayout,
  shDay, shHour, spinWheel, tarotOfDay, wheelTotalWeight,
} from '../src/fun';
import { registerFunCommands } from '../src/features/fun';
import { registerGameCommands } from '../src/features/games';
import { registerPopularFeatures } from '../src/features/popular';
import { registerFavorCommands } from '../src/features/favor';
import { buildGuideResult, createGuidePlugin, guideImageUrl } from '../src/features/guide';
import { clearMediaBaseCache } from '../src/features/greeting';

const logger = new Logger('error');
const config = loadConfig({ dryRun: true });

function context(content: string, patch: Partial<MessageContext> = {}): MessageContext {
  return {
    scene: 'group', eventId: 'e1', msgId: `m-${content}`, targetOpenid: 'G1', userOpenid: 'U1',
    authorName: '鱼片', content, rawContent: content, timestamp: '',
    attachments: [], isBot: false, dedupeKey: `k-${content}`, payload: { op: 0, d: {} },
    ...patch,
  };
}

/** 内存版趣味玩法数据库：按 SQL 版语义实现，供命令测试用。 */
function memoryFunDb() {
  const checkins = new Map<string, any>();
  const botFavors = new Map<string, any>();
  const pairs = new Map<string, any>();
  const received = new Map<string, { received: number; givers: number }>();
  const gameData = new Map<string, any>();
  const achievements = new Map<string, Set<string>>();
  const bets: any[] = [];
  const wheelLogs: any[] = [];
  const bombs = new Map<string, any>();
  const votes: any[] = [];
  const ballots: any[] = [];
  const pets = new Map<string, any>();
  const bonds: any[] = [];
  const settings = new Map<string, string>([['media_base', 'https://bot.example.com']]);
  const members = [
    { openid: 'U1', name: '鱼片' }, { openid: 'U2', name: '阿鱼' }, { openid: 'U3', name: '南瓜' },
  ];
  let nextVoteId = 0;
  let nextBetId = 0;

  const ensureCheckin = (key: string, name = '') => {
    let row = checkins.get(key);
    if (!row) {
      row = { key, name, last: null, streak: 0, total: 0, points: 0, spentPoints: 0, fishPoints: 0 };
      checkins.set(key, row);
    }
    return row;
  };

  const db: any = {
    // ---- 档案 / 积分 ----
    async getMember(openid: string) { return members.find((item) => item.openid === openid) ?? null; },
    async findMembersByName(name: string) {
      return members.filter((item) => item.name.includes(name)).map((item) => ({ openid: item.openid, name: item.name, scene: 'group' }));
    },
    async getCheckin(key: string) { return checkins.get(key) ?? null; },
    async addCheckinPoints(key: string, name: string, amount: number) {
      const row = ensureCheckin(key, name);
      row.points += amount;
      return row.points;
    },
    async spendCheckinPoints(key: string, amount: number) {
      const row = checkins.get(key);
      if (!row || row.points < amount) return false;
      row.points -= amount;
      row.spentPoints += amount;
      return true;
    },
    async getSetting(key: string) {
      const value = settings.get(key);
      return value === undefined ? null : { value, updatedAt: '' };
    },
    // ---- 好感 ----
    async getBotFavor(openid: string) { return botFavors.get(openid) ?? null; },
    async getFavorPair(from: string, to: string) { return pairs.get(`${from}|${to}`) ?? null; },
    async getFavorReceivedOf(openid: string) { return received.get(openid) ?? { received: 0, givers: 0 }; },
    // ---- 游戏数据 ----
    async getGameData(openid: string) { return gameData.get(openid) ?? null; },
    // ---- 成就 ----
    async listAchievements(openid: string) {
      return [...(achievements.get(openid) ?? [])].map((code) => ({ openid, code, unlockedAt: '' }));
    },
    async unlockAchievement(openid: string, code: string) {
      const set = achievements.get(openid) ?? new Set<string>();
      if (set.has(code)) return false;
      set.add(code);
      achievements.set(openid, set);
      return true;
    },
    // ---- 赛马 ----
    async getRaceBetOf(day: string, openid: string) {
      return bets.find((bet) => bet.day === day && bet.openid === openid) ?? null;
    },
    async addRaceBet(input: any) {
      nextBetId += 1;
      const bet = {
        id: nextBetId, day: input.day, openid: input.openid, name: input.name, horse: input.horse,
        stake: input.stake, odds: input.odds, checkinKey: input.checkinKey, settled: false, won: false, payout: 0,
      };
      bets.push(bet);
      return nextBetId;
    },
    async listRaceBets(day: string) { return bets.filter((bet) => bet.day === day); },
    async listUnsettledRaceBets(day: string) { return bets.filter((bet) => bet.day === day && !bet.settled); },
    async settleRaceBet(id: number, won: boolean, payout: number) {
      const bet = bets.find((item) => item.id === id);
      if (bet) { bet.settled = true; bet.won = won; bet.payout = payout; }
    },
    async countRaceWins(openid: string) { return bets.filter((bet) => bet.openid === openid && bet.won).length; },
    // ---- 转盘 ----
    async countWheelToday(openid: string, day: string) {
      return wheelLogs.filter((log) => log.openid === openid && log.day === day).length;
    },
    async countWheelSpins(openid: string) { return wheelLogs.filter((log) => log.openid === openid).length; },
    async insertWheelLog(input: any) { wheelLogs.push({ ...input }); },
    // ---- 数字炸弹 ----
    async getBomb(sceneKey: string) { return bombs.get(sceneKey) ?? null; },
    async saveBomb(input: any) {
      bombs.set(input.groupOpenid, {
        groupOpenid: input.groupOpenid, low: input.low, high: input.high, secret: input.secret,
        active: true, startedBy: input.startedBy, guessCount: 0,
      });
    },
    async updateBombRange(sceneKey: string, low: number, high: number) {
      const bomb = bombs.get(sceneKey);
      if (bomb) { bomb.low = low; bomb.high = high; bomb.guessCount += 1; }
    },
    async closeBomb(sceneKey: string) {
      const bomb = bombs.get(sceneKey);
      if (bomb) bomb.active = false;
    },
    // ---- 投票 ----
    async createVote(input: any) {
      nextVoteId += 1;
      votes.push({
        id: nextVoteId, groupOpenid: input.groupOpenid, title: input.title, optionsJson: JSON.stringify(input.options),
        createdBy: input.createdBy, createdByName: input.createdByName, closed: false, createdAt: '2026-12-19 10:00:00',
      });
      return nextVoteId;
    },
    async getVote(id: number) { return votes.find((vote) => vote.id === id) ?? null; },
    async listVotes(sceneKey: string, onlyOpen = true) {
      return votes.filter((vote) => vote.groupOpenid === sceneKey && (!onlyOpen || !vote.closed));
    },
    async castVote(voteId: number, openid: string, name: string, optionIndex: number) {
      const existing = ballots.find((item) => item.voteId === voteId && item.userOpenid === openid);
      if (existing) { existing.optionIndex = optionIndex; existing.name = name; return; }
      ballots.push({ voteId, userOpenid: openid, name, optionIndex });
    },
    async listBallots(voteId: number) { return ballots.filter((item) => item.voteId === voteId); },
    async closeVote(voteId: number) {
      const vote = votes.find((item) => item.id === voteId);
      if (vote) vote.closed = true;
    },
    // ---- 宠物 ----
    async getPet(sceneKey: string) { return pets.get(sceneKey) ?? null; },
    async ensurePet(sceneKey: string, name: string) {
      let pet = pets.get(sceneKey);
      if (!pet) {
        pet = { groupOpenid: sceneKey, name, exp: 0, feeds: 0, lastFedBy: '', lastFedAt: null, lastFedMs: null, createdAt: '' };
        pets.set(sceneKey, pet);
      }
      return pet;
    },
    async feedPet(sceneKey: string, expDelta: number, fedBy: string) {
      const pet = pets.get(sceneKey)!;
      pet.exp += expDelta;
      pet.feeds += 1;
      pet.lastFedBy = fedBy;
      pet.lastFedMs = Date.now();
      pet.lastFedAt = '';
      return pet;
    },
    async getPetFeedAgo(sceneKey: string) {
      const pet = pets.get(sceneKey);
      if (!pet || pet.lastFedMs === null) return null;
      return Math.max(0, Math.floor((Date.now() - pet.lastFedMs) / 1000));
    },
    async renamePet(sceneKey: string, name: string) {
      const pet = pets.get(sceneKey);
      if (pet) pet.name = name;
    },
    // ---- 结缘 ----
    async getBondBetween(a: string, b: string) {
      return bonds.find((bond) => bond.aOpenid === a && bond.bOpenid === b) ?? null;
    },
    async listBondsOf(openid: string) {
      return bonds.filter((bond) => bond.aOpenid === openid || bond.bOpenid === openid);
    },
    async createBond(a: string, b: string, aName: string, bName: string) {
      if (bonds.some((bond) => bond.aOpenid === a && bond.bOpenid === b)) return false;
      bonds.push({ aOpenid: a, aName, bOpenid: b, bName, createdAt: '2026-12-19 10:00:00' });
      return true;
    },
    async removeBond(a: string, b: string) {
      const index = bonds.findIndex((bond) => bond.aOpenid === a && bond.bOpenid === b);
      if (index >= 0) { bonds.splice(index, 1); return 1; }
      return 0;
    },
    // ---- 周报 ----
    async weekReportStats(openid: string) {
      if (openid === 'U1') {
        return {
          total: 123, chars: 4567,
          hours: [{ hour: 21, count: 38 }, { hour: 10, count: 12 }],
          days: [{ day: '2026-12-17', count: 52 }, { day: '2026-12-16', count: 20 }],
          commands: [{ command: '签到', count: 12 }, { command: '抽卡', count: 3 }],
        };
      }
      return { total: 0, chars: 0, hours: [], days: [], commands: [] };
    },
  };

  return {
    db: db as unknown as BotDatabase,
    raw: db,
    checkins, botFavors, pairs, received, gameData, achievements, bets, wheelLogs, bombs, votes,
    ballots, pets, bonds, members,
  };
}

function botStub(router?: Router) {
  return {
    logger: { warn: () => {}, info: () => {}, debug: () => {}, error: () => {} },
    isAdmin: () => false,
    router,
  } as unknown as QQBot;
}

async function runCommand(name: string, ctx: MessageContext, db: BotDatabase, router?: Router, bot?: QQBot) {
  const r = router ?? new Router(config, logger);
  if (!router) registerFunCommands(r, db);
  const command = r.list().find((item) => item.name === name);
  assert.ok(command, `没有命令 /${name}`);
  return command!.handler({
    ctx, bot: bot ?? botStub(r), args: [], rawArgs: ctx.content.replace(/^\/\S+\s*/, ''), reply: async () => ({}),
  });
}

/** 临时把 Date.now 固定到某个时刻（东八区时间字符串），测完还原。 */
async function atTime<T>(iso: string, run: () => Promise<T>): Promise<T> {
  const realNow = Date.now;
  const fixed = Date.parse(iso);
  Date.now = () => fixed;
  try {
    return await run();
  } finally {
    Date.now = realNow;
  }
}

const MORNING = '2026-12-19T10:00:00+08:00';
const NIGHT = '2026-12-19T20:30:00+08:00';

// ---------------------------------------------------------------------------

test('趣味玩法纯规则：赛马/转动/炸弹/宠物/塔罗都是确定性的', () => {
  const race = raceOfDay('2026-12-19');
  assert.equal(race.horses.length, 6);
  assert.ok(race.horses.every((horse) => horse.odds >= 1.5 && horse.odds <= 6.1));
  assert.equal(raceOfDay('2026-12-19').winner, race.winner);
  assert.equal(raceOfDay('2026-12-19').horses[0]!.odds, race.horses[0]!.odds);
  assert.ok(race.winner >= 1 && race.winner <= 6);
  assert.ok(racePayout(50, 2.4) === 120);

  assert.equal(wheelTotalWeight(), WHEEL_PRIZES.reduce((sum, item) => sum + item.weight, 0));
  assert.equal(spinWheel(0).key, 'none');
  assert.equal(spinWheel(0.999999).key, 'pet5');

  assert.equal(pickBombSecret(1, 100, 0), 1);
  assert.equal(pickBombSecret(1, 100, 0.999), 100);
  assert.deepEqual(bombGuess({ low: 1, high: 100, secret: 42 }, 42), { hit: true, low: 1, high: 100 });
  assert.deepEqual(bombGuess({ low: 1, high: 100, secret: 42 }, 30), { hit: false, low: 31, high: 100 });
  assert.deepEqual(bombGuess({ low: 1, high: 100, secret: 42 }, 60), { hit: false, low: 1, high: 59 });

  assert.equal(petLevelOf(0).level, 1);
  assert.equal(petLevelOf(0).name, PET_FORM_NAMES[0]);
  assert.equal(petLevelOf(10).level, 2);
  assert.equal(petLevelOf(100000).next, null);
  assert.equal(petLevelOf(100000).progress, 100);

  const tarot = tarotOfDay('U1', '2026-12-19');
  assert.equal(tarotOfDay('U1', '2026-12-19').card.id, tarot.card.id);
  assert.equal(tarotOfDay('U1', '2026-12-19').reversed, tarot.reversed);
  assert.notEqual(tarotOfDay('U1', '2026-12-20').card.id + tarotOfDay('U1', '2026-12-20').reversed * 100,
    Number(`${tarot.card.id}`) + (tarot.reversed ? 100 : 0), );

  assert.equal(ACHIEVEMENTS.length, 14);
  assert.equal(shDay(Date.parse('2026-12-19T23:30:00+08:00')), '2026-12-19');
  assert.equal(shHour(Date.parse('2026-12-19T23:30:00+08:00')), 23);
});

test('/赛马：10 点能看赛道，/押注 扣分下注（每人每天一注），20:30 开奖派奖', async () => {
  const mem = memoryFunDb();
  mem.checkins.set('group:U1', {
    key: 'group:U1', name: '鱼片', last: null, streak: 0, total: 0, points: 100, spentPoints: 0, fishPoints: 0,
  });
  const race = raceOfDay('2026-12-19');

  await atTime(MORNING, async () => {
    const card = String(await runCommand('赛马', context('/赛马'), mem.db));
    assert.match(card, /今日赛马 · 2026-12-19/);
    assert.match(card, /南瓜快跑/);
    assert.match(card, /押注/);

    const bet = String(await runCommand('押注', context(`/押注 ${race.winner} ${RACE_STAKE_MIN}`), mem.db));
    assert.match(bet, /押注成功/);
    assert.equal(mem.checkins.get('group:U1').points, 100 - RACE_STAKE_MIN);
    assert.equal(mem.bets.length, 1);
    assert.equal(mem.bets[0].horse, race.winner);

    const again = String(await runCommand('押注', context(`/押注 1 ${RACE_STAKE_MIN}`), mem.db));
    assert.match(again, /今天已经押过啦/);
    assert.equal(mem.bets.length, 1);
  });

  await atTime(NIGHT, async () => {
    const result = String(await runCommand('赛马', context('/赛马'), mem.db));
    assert.match(result, /已开奖/);
    assert.match(result, /冠军/);
    const bet = mem.bets[0];
    assert.equal(bet.settled, true);
    assert.equal(bet.won, true);
    assert.equal(bet.payout, racePayout(RACE_STAKE_MIN, bet.odds));
    assert.equal(mem.checkins.get('group:U1').points, 100 - RACE_STAKE_MIN + bet.payout);
  });
});

test('/押注：20:00 后不能再押，积分不足也不让押', async () => {
  const mem = memoryFunDb();
  mem.checkins.set('group:U1', {
    key: 'group:U1', name: '鱼片', last: null, streak: 0, total: 0, points: 100, spentPoints: 0, fishPoints: 0,
  });
  await atTime(NIGHT, async () => {
    const closed = String(await runCommand('押注', context('/押注 1 5'), mem.db));
    assert.match(closed, /已经开奖啦/);
    assert.equal(mem.bets.length, 0);
  });
  await atTime(MORNING, async () => {
    const poor = memoryFunDb();
    const reply = String(await runCommand('押注', context('/押注 1 5'), poor.db));
    assert.match(reply, /积分不够/);
    const bad = String(await runCommand('押注', context('/押注 9 5'), mem.db));
    assert.match(bad, /1~6/);
  });
});

test('/转盘：扣 5 积分、写流水、每天限次；奖品按权重落袋', async () => {
  const mem = memoryFunDb();
  mem.checkins.set('group:U1', {
    key: 'group:U1', name: '鱼片', last: null, streak: 0, total: 0, points: 100, spentPoints: 0, fishPoints: 0,
  });
  const realRandom = Math.random;
  Math.random = () => 0;
  try {
    await atTime(MORNING, async () => {
      const first = String(await runCommand('转盘', context('/转盘'), mem.db));
      assert.match(first, /幸运转盘/);
      assert.match(first, /谢谢参与/);
      assert.equal(mem.checkins.get('group:U1').points, 100 - 5);
      assert.equal(mem.wheelLogs.length, 1);
      assert.equal(mem.wheelLogs[0].delta, -5);

      // 转满 3 次当天被拦
      await runCommand('转盘', context('/转盘'), mem.db);
      await runCommand('转盘', context('/转盘'), mem.db);
      const blocked = String(await runCommand('转盘', context('/转盘'), mem.db));
      assert.match(blocked, new RegExp(`今天已经转过 ${WHEEL_DAILY_LIMIT} 次`));
      assert.equal(mem.wheelLogs.length, WHEEL_DAILY_LIMIT);
    });
  } finally {
    Math.random = realRandom;
  }

  const poor = memoryFunDb();
  const reply = String(await runCommand('转盘', context('/转盘'), poor.db));
  assert.match(reply, /积分不够/);
});

test('/数字炸弹：开局 → 猜错缩范围 → 猜中 BOOM 结束', async () => {
  const mem = memoryFunDb();
  const start = String(await runCommand('数字炸弹', context('/数字炸弹'), mem.db));
  assert.match(start, /数字炸弹已埋好/);
  const bomb = mem.bombs.get('G1');
  assert.ok(bomb && bomb.active);

  // 猜一个比炸弹小的数（炸弹 > 1 时）
  if (bomb.secret > 1) {
    const miss = String(await runCommand('数字炸弹', context('/数字炸弹 1'), mem.db));
    assert.match(miss, /没炸/);
    assert.equal(mem.bombs.get('G1').low, 2);
  }
  const range = mem.bombs.get('G1');
  const out = String(await runCommand('数字炸弹', context('/数字炸弹 999'), mem.db));
  assert.match(out, /不在里面/);

  const hit = String(await runCommand('数字炸弹', context(`/数字炸弹 ${bomb.secret}`), mem.db));
  assert.match(hit, /BOOM/);
  assert.equal(mem.bombs.get('G1').active, false);
  assert.ok(range);

  // 结束后的猜测被提示重新开局
  const after = String(await runCommand('数字炸弹', context('/数字炸弹 5'), mem.db));
  assert.match(after, /还没有|没有进行中|范围/);

  const custom = String(await runCommand('数字炸弹', context('/数字炸弹 开始 50'), mem.db));
  assert.match(custom, /1 ~ 50/);
});

test('/投票：发起 → 投票 → 看结果 → 结束；投票人不能替发起人结束', async () => {
  const mem = memoryFunDb();
  const create = String(await runCommand('投票', context('/投票 今晚打不打本 | 打 | 不打'), mem.db));
  assert.match(create, /投票 #1 已发起：今晚打不打本/);
  assert.match(create, /1\. 打/);
  assert.equal(mem.votes.length, 1);

  const vote = String(await runCommand('投票', context('/投票 1 2'), mem.db));
  assert.match(vote, /投好啦/);
  assert.match(vote, /不打/);

  // 另一个人投第 1 项，再改票第 2 项
  await runCommand('投票', context('/投票 1 1', { userOpenid: 'U2', authorName: '阿鱼' }), mem.db);
  const tally = String(await runCommand('投票', context('/投票 1'), mem.db));
  assert.match(tally, /共 2 票/);
  assert.match(tally, /打 .* 1 票 50%/);
  assert.match(tally, /不打 .* 1 票 50%/);

  const denied = String(await runCommand('投票', context('/投票 结束 1', { userOpenid: 'U2', authorName: '阿鱼' }), mem.db));
  assert.match(denied, /只有发起人/);
  const closed = String(await runCommand('投票', context('/投票 结束 1'), mem.db));
  assert.match(closed, /已结束/);
  assert.equal(mem.votes[0].closed, true);
  const after = String(await runCommand('投票', context('/投票 1 1'), mem.db));
  assert.match(after, /已经结束啦/);
});

test('/宠物：/宠物 看状态，/喂宠物 领养 + 冷却，升级会「进化」', async () => {
  const mem = memoryFunDb();
  const empty = String(await runCommand('宠物', context('/宠物'), mem.db));
  assert.match(empty, /还没有宠物/);

  await atTime(MORNING, async () => {
    const first = String(await runCommand('喂宠物', context('/喂宠物'), mem.db));
    assert.match(first, /领养了一只本群宠物/);
    assert.match(first, /喂了/);
    const pet = mem.pets.get('G1');
    assert.equal(pet.exp, 5);
    assert.equal(pet.feeds, 1);

    const blocked = String(await runCommand('喂宠物', context('/喂宠物'), mem.db));
    assert.match(blocked, /刚吃饱啦/);
  });

  await atTime('2026-12-19T10:02:00+08:00', async () => {
    const fed = String(await runCommand('喂宠物', context('/喂宠物'), mem.db));
    assert.match(fed, /喂了/);
    assert.equal(mem.pets.get('G1').exp, 10);
    assert.match(fed, /进化啦/);
  });

  const renamed = String(await runCommand('宠物', context('/宠物 改名 小团子'), mem.db));
  assert.match(renamed, /现在叫「小团子」/);
  const view = String(await runCommand('宠物', context('/宠物'), mem.db));
  assert.match(view, /本群宠物「小团子」/);
  assert.match(view, /Lv\.2/);
});

test('/结缘：双向好感不够不给结，够了成功结缘，可解除', async () => {
  const mem = memoryFunDb();
  const notEnough = String(await runCommand('结缘', context('/结缘 <@U2>'), mem.db));
  assert.match(notEnough, /0\/30/);

  mem.pairs.set('U1|U2', { fromOpenid: 'U1', toOpenid: 'U2', score: 18, totalGiven: 6 });
  mem.pairs.set('U2|U1', { fromOpenid: 'U2', toOpenid: 'U1', score: 12, totalGiven: 4 });
  const ok = String(await runCommand('结缘', context('/结缘 <@U2>'), mem.db));
  assert.match(ok, /结缘成功/);
  assert.match(ok, /双向好感合计 30 分/);
  assert.equal(mem.bonds.length, 1);

  const again = String(await runCommand('结缘', context('/结缘 <@U2>'), mem.db));
  assert.match(again, /已经结缘啦/);

  const status = String(await runCommand('结缘', context('/结缘'), mem.db));
  assert.match(status, /阿鱼/);

  const remove = String(await runCommand('结缘', context('/结缘 解除 <@U2>'), mem.db));
  assert.match(remove, /解除结缘/);
  assert.equal(mem.bonds.length, 0);
});

test('/周报：汇总发言/时段/命令/签到/好感/战绩', async () => {
  const mem = memoryFunDb();
  const reply = String(await runCommand('周报', context('/周报'), mem.db));
  assert.match(reply, /鱼片 的群周报/);
  assert.match(reply, /发言 \*\*123\*\* 条/);
  assert.match(reply, /最活跃时段：\*\*21 点\*\*/);
  assert.match(reply, /最活跃的一天：\*\*12-17\*\*/);
  assert.match(reply, /签到×12/);
  assert.match(reply, /本周评语/);

  const other = String(await runCommand('周报', context('/周报 南瓜'), mem.db));
  assert.match(other, /南瓜 的群周报/);
  assert.match(other, /这周有点安静/);
});

test('/成就：达成条件自动解锁并发奖励积分，不重复发', async () => {
  const mem = memoryFunDb();
  mem.checkins.set('group:U1', {
    key: 'group:U1', name: '鱼片', last: null, streak: 7, total: 30, points: 0, spentPoints: 100, fishPoints: 0,
  });
  mem.gameData.set('U1', { dataJson: JSON.stringify({ fish: 10, bestFish: '鲸鱼娘', cards: { a: 1, b: 2, c: 1, d: 1, e: 2 } }) });
  mem.botFavors.set('U1', { openid: 'U1', name: '鱼片', score: 60, todayScore: 0, todayDate: null, lastGainAt: null });
  mem.received.set('U1', { received: 30, givers: 2 });
  mem.bets.push({ id: 1, day: '2026-12-18', openid: 'U1', horse: 1, stake: 5, odds: 2, won: true, settled: true, payout: 10 });
  for (let i = 0; i < 5; i += 1) {
    mem.wheelLogs.push({ openid: 'U1', day: '2026-12-18', prize: 'x', delta: 0 });
  }

  const first = String(await runCommand('成就', context('/成就'), mem.db));
  assert.match(first, /成就徽章墙/);
  assert.match(first, /已解锁 \d+\/14/);
  assert.match(first, /新解锁/);
  const unlockedFirst = new Set(mem.achievements.get('U1'));
  assert.ok(unlockedFirst.has('first_checkin'));
  assert.ok(unlockedFirst.has('fishWhale'));
  assert.ok(unlockedFirst.has('favor60'));
  assert.ok(unlockedFirst.has('raceWin'));
  assert.ok(unlockedFirst.has('wheel5'));
  assert.ok(unlockedFirst.has('spend100'));
  // 奖励积分进账户
  assert.ok(mem.checkins.get('group:U1').points > 0);
  const pointsAfterFirst = mem.checkins.get('group:U1').points;

  const second = String(await runCommand('成就', context('/成就'), mem.db));
  assert.doesNotMatch(second, /新解锁/);
  assert.equal(mem.checkins.get('group:U1').points, pointsAfterFirst, '解锁过的不再发奖励');
  assert.equal(mem.achievements.get('U1').size, unlockedFirst.size);
});

test('@机器人欢迎卡：介绍 + 图片 + 分类按钮一排两个；带文字 / 命令不抢答', async () => {
  const mem = memoryFunDb();
  const result = await buildGuideResult(mem.db);
  assert.match(result.markdown, /^# 🎃猫娘机器人$/m);
  assert.match(result.markdown, /南瓜国际服ai助手，陪你玩转群聊的猫娘助手～签到、抽卡、钓鱼、运势、好感、养成、小游戏都在这儿。/);
  assert.match(result.markdown, /!\[🎃猫娘机器人 #640px #320px\]\(https:\/\/bot\.example\.com\/bot-card\.png\)/);
  const rows = result.buttons;
  const categoryCount = GUIDE_CATEGORIES.length;
  assert.equal(rows.length, Math.ceil(categoryCount / 2));
  // 一排两个，最后一行可能只有一个（分类数为奇数时）
  assert.ok(rows.slice(0, -1).every((row) => row.length === 2), '前几排每排两个按钮');
  rows.forEach((row) => row.forEach((button) => {
    assert.equal(button.actionType, 2);
    assert.match(button.data ?? '', /^\/玩法 /);
  }));
  assert.ok(rows.length <= 5, '官方 keyboard 最多 5 行');
  assert.deepEqual(rows.flat().map((button) => button.data), GUIDE_CATEGORIES.map((category) => `/玩法 ${category.key}`));
  // 没配媒体基址时不出图
  assert.doesNotMatch(buildGuideMarkdown(''), /!\[/);
  assert.equal(buildGuideButtons().length, Math.ceil(categoryCount / 2));

  let captured: { content?: string; rows?: unknown; options?: unknown } = {};
  const bot = {
    logger,
    isAdmin: () => false,
    replyWithButtons: async (_ctx: MessageContext, content: string, buttons: unknown, options: unknown) => {
      captured = { content, rows: buttons, options };
      return {};
    },
    reply: async () => ({}),
  } as unknown as QQBot;
  const plugin = createGuidePlugin(mem.db, logger);
  const mentionCtx = context('<@BOT>', {
    payload: { op: 0, d: { mentions: [{ member_openid: 'BOT', is_you: true }] } } as MessageContext['payload'],
  });
  const handled = await plugin.onMessage!(mentionCtx, bot);
  assert.equal(handled, true);
  assert.match(String(captured.content), /🎃猫娘机器人/);
  assert.match(String(captured.content), /bot-card\.png/);
  assert.equal((captured.rows as unknown[][]).length, Math.ceil(GUIDE_CATEGORIES.length / 2));
  assert.deepEqual(captured.options, { markdown: true });

  // 频道风格的 <@!BOT> 也算「只 @」
  const bang = await plugin.onMessage!(context('<@!BOT>', { payload: { op: 0, d: { mentions: [{ member_openid: 'BOT', is_you: true }] } } as MessageContext['payload'] }), bot);
  assert.equal(bang, true);

  // 带文字（闲聊）和带命令的消息不要被它抢走
  const withText = await plugin.onMessage!(context('<@BOT> 你好', {
    payload: { op: 0, d: { mentions: [{ member_openid: 'BOT', is_you: true }] } } as MessageContext['payload'],
  }), bot);
  assert.equal(withText, false);
  const withCommand = await plugin.onMessage!(context('<@BOT> /签到', {
    payload: { op: 0, d: { mentions: [{ member_openid: 'BOT', is_you: true }] } } as MessageContext['payload'],
  }), bot);
  assert.equal(withCommand, false);
  // 不是 @ 机器人也不管
  const plain = await plugin.onMessage!(context('今晚吃什么'), bot);
  assert.equal(plain, false);

  // 配图地址：媒体基址 + /bot-card.png；没配置时为空
  assert.equal(await guideImageUrl(mem.db), 'https://bot.example.com/bot-card.png');
  mem.raw.getSetting = async () => null;
  clearMediaBaseCache(mem.db); // getMediaBase 有 5 秒缓存，绕过 setMediaBase 改库后手动失效
  assert.equal(await guideImageUrl(mem.db), '');
});

test('/玩法：不带分类出欢迎卡（带按钮），带分类列出该分类命令', async () => {
  const mem = memoryFunDb();
  const router = new Router(config, logger);
  registerFunCommands(router, mem.db);
  registerGameCommands(router, mem.db);
  registerPopularFeatures(router, mem.db);
  registerFavorCommands(router, mem.db);
  const bot = botStub(router);

  const card = await runCommand('玩法', context('/玩法'), mem.db, router, bot) as { markdown: string; buttons: any[][] };
  assert.match(card.markdown, /🎃猫娘机器人/);
  assert.equal(card.buttons.length, Math.ceil(GUIDE_CATEGORIES.length / 2));

  const entertainment = String(await runCommand('玩法', context('/玩法 娱乐'), mem.db, router, bot));
  assert.match(entertainment, /娱乐玩法/);
  assert.match(entertainment, /\/抽卡/);
  assert.match(entertainment, /\/赛马/);

  const unknown = String(await runCommand('玩法', context('/玩法 不存在'), mem.db, router, bot));
  assert.match(unknown, /没有「不存在」这个分类/);
  const all = String(await runCommand('玩法', context('/玩法 全部'), mem.db, router, bot));
  assert.match(all, /\/help/);
});