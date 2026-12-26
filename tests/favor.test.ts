import assert from 'node:assert/strict';
import test from 'node:test';
import { loadConfig } from '../src/config';
import { Logger } from '../src/logger';
import { QQBot } from '../src/bot';
import { Router } from '../src/router';
import { LocalHttpServer } from '../src/http';
import type { BotDatabase, FavorBotRow, FavorLogRow, FavorPairRow } from '../src/db';
import type { MessageContext } from '../src/types';
import { FAVOR_RULES, botFavorLevel, pairFavorLevel, favorPromptFor } from '../src/favor';
import {
  favorGainNote, grantBotFavor, progressBar, registerFavorCommands,
} from '../src/features/favor';
import { registerPopularFeatures } from '../src/features/popular';
import { registerGameCommands } from '../src/features/games';
import { askWithHistory } from '../src/features/ai';
import { waitPort } from './support';

const logger = new Logger('error');
const config = loadConfig({ dryRun: true });

function today(): string {
  return new Date(Date.now() + 8 * 3600_000).toISOString().slice(0, 10);
}

function context(content: string, patch: Partial<MessageContext> = {}): MessageContext {
  return {
    scene: 'group', eventId: 'e1', msgId: `m-${content}`, targetOpenid: 'G1', userOpenid: 'U1',
    authorName: '鱼片', content, rawContent: content, timestamp: '',
    attachments: [], isBot: false, dedupeKey: `k-${content}`, payload: { op: 0, d: {} },
    ...patch,
  };
}

/** 内存版数据库：把好感度的表逻辑按 SQL 版的语义实现，供命令与接口测试用。 */
function memoryFavorDb() {
  const botFavors = new Map<string, FavorBotRow>();
  const pairs = new Map<string, FavorPairRow>();
  const logs: Array<FavorLogRow & { ts: number }> = [];
  const members = [
    { openid: 'U1', name: '鱼片' }, { openid: 'U2', name: '阿鱼' }, { openid: 'U3', name: '南瓜' },
    { openid: 'U4', name: '白菜' }, { openid: 'U5', name: '土豆' },
  ];
  const checkins = new Map<string, any>();
  const gameData: Record<string, string> = {};
  let logId = 0;
  // 可控时钟：流水带 ts，限流检查按「距今多少秒」算；测试里 clock.advance(秒) 就能跨过冷却
  let nowMs = Date.now();
  const clock = {
    advance(seconds: number) { nowMs += Math.max(0, seconds) * 1000; },
    timestamp() { return nowMs; },
  };
  const keyOf = (from: string, to: string) => `${from}|${to}`;

  const db: any = {
    async getMember(openid: string) { return members.find((m) => m.openid === openid) ?? null; },
    async findMembersByName(name: string) {
      return members.filter((m) => m.name.includes(name)).map((m) => ({ openid: m.openid, name: m.name, scene: 'group' }));
    },
    async getBotFavor(openid: string) { return botFavors.get(openid) ?? null; },
    async getBotFavorLimit(openid: string, reason: string) {
      let hourTotal = 0;
      let sinceReasonSec: number | null = null;
      for (const log of logs) {
        if (log.kind !== 'bot' || log.fromOpenid !== openid) continue;
        const ageSec = Math.floor((nowMs - Number((log as any).ts ?? nowMs)) / 1000);
        if (ageSec <= 3600) hourTotal += log.delta;
        if (log.reason === reason && (sinceReasonSec === null || ageSec < sinceReasonSec)) sinceReasonSec = Math.max(0, ageSec);
      }
      return { hourTotal, sinceReasonSec };
    },
    async getLastFavorGiftAgo(from: string) {
      let ago: number | null = null;
      for (const log of logs) {
        if (log.kind !== 'pair' || log.fromOpenid !== from) continue;
        const ageSec = Math.max(0, Math.floor((nowMs - Number((log as any).ts ?? nowMs)) / 1000));
        if (ago === null || ageSec < ago) ago = ageSec;
      }
      return ago;
    },
    async addBotFavor(input: { openid: string; name: string; delta: number; today: string; dailyCap: number }) {
      const row = botFavors.get(input.openid);
      const currentScore = row?.score ?? 0;
      const currentToday = row?.todayDate === input.today ? (row?.todayScore ?? 0) : 0;
      const added = Math.max(0, Math.min(input.delta, input.dailyCap - currentToday));
      if (added <= 0) return { added: 0, score: currentScore, todayScore: currentToday };
      const score = currentScore + added;
      const todayScore = currentToday + added;
      botFavors.set(input.openid, {
        openid: input.openid, name: input.name, score, todayScore, todayDate: input.today,
        lastGainAt: `${input.today} 12:00:00`,
      });
      return { added, score, todayScore };
    },
    async listBotFavors(limit = 10, offset = 0, sort = '', order = '') {
      const dir = order === 'asc' ? 1 : -1;
      const key = ['name', 'score', 'level', 'todayScore', 'lastGainAt'].includes(sort) ? (sort === 'level' ? 'score' : sort) : '';
      return [...botFavors.values()].filter((row) => row.score > 0)
        .sort((a: any, b: any) => {
          if (key) {
            const av = a[key] ?? '', bv = b[key] ?? '';
            const cmp = typeof av === 'number' && typeof bv === 'number'
              ? av - bv : String(av).localeCompare(String(bv));
            if (cmp) return cmp * dir;
          }
          return b.score - a.score || b.todayScore - a.todayScore;
        })
        .slice(offset, offset + limit);
    },
    async countBotFavors() { return [...botFavors.values()].filter((row) => row.score > 0).length; },
    async getFavorPair(from: string, to: string) { return pairs.get(keyOf(from, to)) ?? null; },
    async addFavorPair(input: { fromOpenid: string; fromName: string; toOpenid: string; toName: string; delta: number; today: string }) {
      const row = pairs.get(keyOf(input.fromOpenid, input.toOpenid));
      const score = (row?.score ?? 0) + input.delta;
      const totalGiven = (row?.totalGiven ?? 0) + 1;
      pairs.set(keyOf(input.fromOpenid, input.toOpenid), {
        fromOpenid: input.fromOpenid, fromName: input.fromName, toOpenid: input.toOpenid,
        toName: input.toName, score, totalGiven, lastDate: input.today, updatedAt: '',
      });
      return { added: input.delta, score, totalGiven, lastDate: input.today };
    },
    async countUserFavorGifts(from: string, day: string) {
      return logs.filter((log) => log.kind === 'pair' && log.fromOpenid === from && log.day === day).length;
    },
    async insertFavorLog(input: any) {
      logId += 1;
      logs.push({
        id: logId, kind: input.kind, fromOpenid: input.fromOpenid, fromName: input.fromName,
        toOpenid: input.toOpenid, toName: input.toName, delta: input.delta, reason: input.reason,
        message: input.message ?? '', scene: input.scene ?? '', groupOpenid: input.groupOpenid ?? '',
        day: input.day, createdAt: `${input.day} 12:00:00`, ts: nowMs,
      });
    },
    async queryFavorLogs(query: { kind?: string; openid?: string; keyword?: string; limit?: number; offset?: number; sort?: string; order?: string } = {}) {
      const filtered = logs.filter((log) => {
        if (query.kind && log.kind !== query.kind) return false;
        if (query.openid && ![log.fromOpenid, log.toOpenid].includes(query.openid)
          && !log.fromName.includes(query.openid) && !log.toName.includes(query.openid)) return false;
        if (query.keyword && !`${log.fromName}${log.toName}${log.reason}${log.message}`.includes(query.keyword)) return false;
        return true;
      });
      const keyMap: Record<string, string> = {
        kind: 'kind', fromName: 'fromName', from: 'fromName', toName: 'toName', delta: 'delta',
        reason: 'reason', message: 'message', createdAt: 'createdAt', time: 'createdAt',
      };
      const key = keyMap[String(query.sort || '')];
      const dir = query.order === 'asc' ? 1 : -1;
      filtered.sort((a: any, b: any) => {
        if (key) {
          const av = a[key] ?? '', bv = b[key] ?? '';
          const cmp = typeof av === 'number' && typeof bv === 'number'
            ? av - bv : String(av).localeCompare(String(bv));
          if (cmp) return cmp * dir;
        }
        return b.id - a.id;
      });
      const limit = Math.max(1, Math.min(1000, query.limit ?? 50));
      const offset = query.offset ?? 0;
      return { total: filtered.length, rows: filtered.slice(offset, offset + limit) };
    },
    async listFavorPairs(limit = 10, offset = 0, sort = '', order = '') {
      const dir = order === 'asc' ? 1 : -1;
      const key = ['pair', 'fromName', 'toName', 'score', 'level', 'totalGiven', 'lastDate'].includes(sort)
        ? ({ pair: 'fromName', level: 'score' } as Record<string, string>)[sort] || sort : '';
      return [...pairs.values()].filter((row) => row.score > 0)
        .sort((a: any, b: any) => {
          if (key) {
            const av = a[key] ?? '', bv = b[key] ?? '';
            const cmp = typeof av === 'number' && typeof bv === 'number'
              ? av - bv : String(av).localeCompare(String(bv));
            if (cmp) return cmp * dir;
          }
          return b.score - a.score || b.totalGiven - a.totalGiven;
        }).slice(offset, offset + limit);
    },
    async countFavorPairs() { return [...pairs.values()].filter((row) => row.score > 0).length; },
    async listFavorReceived(limit = 10, offset = 0, sort = '', order = '') {
      const grouped = new Map<string, { openid: string; name: string; received: number; givers: number }>();
      for (const row of pairs.values()) {
        if (row.score <= 0) continue;
        const item = grouped.get(row.toOpenid) ?? { openid: row.toOpenid, name: row.toName, received: 0, givers: 0 };
        item.received += row.score;
        item.givers += 1;
        grouped.set(row.toOpenid, item);
      }
      const dir = order === 'asc' ? 1 : -1;
      const key = ['name', 'received', 'givers'].includes(sort) ? sort : '';
      return [...grouped.values()].sort((a: any, b: any) => {
        if (key) {
          const av = a[key] ?? '', bv = b[key] ?? '';
          const cmp = typeof av === 'number' && typeof bv === 'number'
            ? av - bv : String(av).localeCompare(String(bv));
          if (cmp) return cmp * dir;
        }
        return b.received - a.received || b.givers - a.givers;
      }).slice(offset, offset + limit);
    },
    async countFavorReceived() { return (await db.listFavorReceived(10000, 0)).length; },
    async getFavorReceivedOf(openid: string) {
      const rows = [...pairs.values()].filter((row) => row.toOpenid === openid && row.score > 0);
      return { received: rows.reduce((sum, row) => sum + row.score, 0), givers: rows.length };
    },
    async favorStats(day: string) {
      const botRows = [...botFavors.values()].filter((row) => row.score > 0);
      const pairRows = [...pairs.values()].filter((row) => row.score > 0);
      return {
        botUsers: botRows.length,
        botScore: botRows.reduce((sum, row) => sum + row.score, 0),
        pairCount: pairRows.length,
        pairScore: pairRows.reduce((sum, row) => sum + row.score, 0),
        todayCount: logs.filter((log) => log.day === day).length,
        totalLogs: logs.length,
      };
    },
    // 签到 / 钓鱼 / 抽卡挂钩测试用的最小实现
    async getCheckin(key: string) { return checkins.get(key) ?? null; },
    async checkin(key: string, name: string, day: string, previous: string) {
      const row = checkins.get(key);
      if (row?.last === day) return `今天已经签过啦，连续 ${row.streak} 天，累计 ${row.points} 分`;
      const streak = row?.last === previous ? row.streak + 1 : 1;
      const gained = 10 + Math.min(streak, 7) * 2;
      const points = (row?.points ?? 0) + gained;
      checkins.set(key, { key, name, last: day, streak, total: (row?.total ?? 0) + 1, points, spentPoints: 0, fishPoints: 0 });
      return `签到成功！连续 ${streak} 天，获得 +${gained} 分，累计 ${points} 分`;
    },
    async addCheckinPoints(key: string, name: string, amount: number) {
      const row = checkins.get(key) ?? { key, name, last: null, streak: 0, total: 0, points: 0, spentPoints: 0, fishPoints: 0 };
      row.points += amount;
      checkins.set(key, row);
      return row.points;
    },
    async spendCheckinPoints(key: string, amount: number) {
      const row = checkins.get(key);
      if (!row || row.points < amount) return false;
      row.points -= amount;
      row.spentPoints += amount;
      return true;
    },
    async getGameData(openid: string) {
      return gameData[openid] ? { userOpenid: openid, dataJson: gameData[openid], updatedAt: '' } : null;
    },
    async setGameData(openid: string, json: string) { gameData[openid] = json; },
    async insertGachaLog() {},
  };

  return {
    db: db as unknown as BotDatabase,
    raw: db,
    botFavors,
    pairs,
    logs,
    clock,
  };
}

function botStub() {
  return {
    logger: { warn: () => {}, info: () => {}, debug: () => {}, error: () => {} },
    settings: undefined,
    replyImage: async () => ({}),
  } as unknown as import('../src/bot').QQBot;
}

async function runCommand(name: string, ctx: MessageContext, db: BotDatabase) {
  const router = new Router(config, logger);
  registerFavorCommands(router, db);
  const command = router.list().find((item) => item.name === name);
  assert.ok(command, `没有命令 /${name}`);
  return command!.handler({ ctx, bot: botStub(), args: [], rawArgs: ctx.content.replace(/^\/\S+\s*/, ''), reply: async () => ({}) });
}

test('好感等级：阈值、满级与进度', () => {
  assert.equal(botFavorLevel(0).level, 1);
  assert.equal(botFavorLevel(0).name, '陌生');
  assert.equal(botFavorLevel(9).level, 1);
  assert.equal(botFavorLevel(10).level, 2);
  assert.equal(botFavorLevel(29).name, '眼熟');
  assert.equal(botFavorLevel(30).name, '熟络');
  assert.equal(botFavorLevel(60).name, '朋友');
  assert.equal(botFavorLevel(100).level, 5);
  assert.equal(botFavorLevel(200).level, 6);
  assert.equal(botFavorLevel(400).level, 7);
  assert.equal(botFavorLevel(800).level, 8);
  assert.equal(botFavorLevel(800).name, '羁绊');
  assert.equal(botFavorLevel(800).next, null);
  assert.equal(botFavorLevel(800).toNext, 0);
  assert.equal(botFavorLevel(60).toNext, 40);
  assert.equal(botFavorLevel(80).progress, 50);
  assert.equal(botFavorLevel(-5).level, 1);
  assert.equal(botFavorLevel(-5).progress, 0);
  assert.equal(botFavorLevel(Number.NaN).level, 1);

  assert.equal(pairFavorLevel(0).name, '陌生');
  assert.equal(pairFavorLevel(6).name, '认识');
  assert.equal(pairFavorLevel(15).name, '有点好感');
  assert.equal(pairFavorLevel(30).name, '熟络');
  assert.equal(pairFavorLevel(400).name, '羁绊');
  assert.equal(pairFavorLevel(400).next, null);
});

test('进度条与规则常量', () => {
  assert.equal(progressBar(0), '░░░░░░░░░░');
  assert.equal(progressBar(100), '██████████');
  assert.equal(progressBar(50), '█████░░░░░');
  assert.equal(FAVOR_RULES.checkin, 5);
  assert.equal(FAVOR_RULES.giftPoints, 3);
  assert.equal(FAVOR_RULES.giftDailyLimit, 3);
  assert.ok(FAVOR_RULES.botDailyCap > 0);
});

test('机器人好感每天有上限，跨天后重置', async () => {
  const mem = memoryFavorDb();
  const ctx = context('/签到');
  const day1 = '2026-12-19';
  // 一次给满上限 + 再加：第二笔应加不进去
  const first = await mem.raw.addBotFavor({ openid: 'U1', name: '鱼片', delta: 50, today: day1, dailyCap: 50 });
  assert.equal(first.added, 50);
  assert.equal(first.score, 50);
  assert.equal(first.todayScore, 50);
  const overflow = await mem.raw.addBotFavor({ openid: 'U1', name: '鱼片', delta: 10, today: day1, dailyCap: 50 });
  assert.equal(overflow.added, 0);
  assert.equal(overflow.score, 50);
  // 跨天：今日额度重新计算
  const nextDay = await mem.raw.addBotFavor({ openid: 'U1', name: '鱼片', delta: 5, today: '2026-12-20', dailyCap: 50 });
  assert.equal(nextDay.added, 5);
  assert.equal(nextDay.score, 55);
  assert.equal(nextDay.todayScore, 5);
  assert.ok(ctx);
});

test('/签到 第一次 +5 好感，重复签到不重复加', async () => {
  const mem = memoryFavorDb();
  const router = new Router(config, logger);
  registerPopularFeatures(router, mem.db);
  const command = router.list().find((item) => item.name === '签到')!;
  const ctx = context('/签到');
  const first = await command.handler({ ctx, bot: botStub(), args: [], rawArgs: '', reply: async () => ({}) });
  assert.match(String(first), /好感 \+5/);
  assert.equal(mem.botFavors.get('U1')?.score, 5);
  const second = await command.handler({ ctx, bot: botStub(), args: [], rawArgs: '', reply: async () => ({}) });
  assert.doesNotMatch(String(second), /好感 \+/);
  assert.equal(mem.botFavors.get('U1')?.score, 5, '重复签到不能刷好感');
  assert.equal(mem.logs.length, 1);
  assert.equal(mem.logs[0]!.kind, 'bot');
  assert.equal(mem.logs[0]!.reason, '签到');
});

test('/钓鱼 与 /抽卡 都会涨机器人好感', async () => {
  const mem = memoryFavorDb();
  const router = new Router(config, logger);
  registerGameCommands(router, mem.db);
  const ctx = context('/钓鱼');
  const fish = router.list().find((item) => item.name === '钓鱼')!;
  const fishReply = await fish.handler({ ctx, bot: botStub(), args: [], rawArgs: '', reply: async () => ({}) });
  assert.match(String(fishReply), /好感 \+3/);
  assert.equal(mem.botFavors.get('U1')?.score, 3);

  // 给足积分再抽卡
  await mem.raw.addCheckinPoints('group:U1', '鱼片', 100);
  const gacha = router.list().find((item) => item.name === '抽卡')!;
  const before = mem.botFavors.get('U1')!.score;
  const gachaReply = await gacha.handler({ ctx: context('/抽卡'), bot: botStub(), args: [], rawArgs: '', reply: async () => ({}) });
  assert.match(String(gachaReply), /好感 \+2/);
  assert.equal(mem.botFavors.get('U1')!.score, before + 2);
});

test('机器人好感防刷：同来源冷却 + 滚动每小时上限 + 每天上限', async () => {
  const mem = memoryFavorDb();
  const ctx = context('hi');
  const first = await grantBotFavor(mem.db, ctx, FAVOR_RULES.chat, 'chat');
  assert.equal(first?.added, 1);

  // 立刻再聊：同来源冷却挡住
  const blocked = await grantBotFavor(mem.db, ctx, FAVOR_RULES.chat, 'chat');
  assert.equal(blocked?.added, 0);
  assert.equal(blocked?.limited, 'cooldown');
  assert.ok((blocked?.waitSec ?? 0) > 0);
  assert.match(favorGainNote(blocked), /好感冷却中/);
  assert.equal(mem.botFavors.get('U1')?.score, 1);

  // 别的来源不吃这个来源的冷却（换 /钓鱼 可以加）
  const fish = await grantBotFavor(mem.db, ctx, FAVOR_RULES.fish, 'fish');
  assert.equal(fish?.added, 3);
  assert.equal(mem.botFavors.get('U1')?.score, 4);

  // 等过了聊天冷却才能再加
  mem.clock.advance(FAVOR_RULES.cooldownSec.chat + 1);
  const again = await grantBotFavor(mem.db, ctx, FAVOR_RULES.chat, 'chat');
  assert.equal(again?.added, 1);
  assert.equal(mem.botFavors.get('U1')?.score, 5);

  // 滚动 1 小时上限：把这一小时塞满 15 分，换从没聊过的来源也被挡
  const mem2 = memoryFavorDb();
  await mem2.raw.insertFavorLog({
    kind: 'bot', fromOpenid: 'U2', fromName: '阿鱼', toOpenid: 'bot', toName: '机器人',
    delta: FAVOR_RULES.botHourlyCap, reason: '签到', day: today(),
  });
  const hourly = await grantBotFavor(mem2.db, context('x', { userOpenid: 'U2' }), FAVOR_RULES.fish, 'fish');
  assert.equal(hourly?.added, 0);
  assert.equal(hourly?.limited, 'hour');
  assert.match(favorGainNote(hourly), /这一小时的好感已经拿满/);

  // 每天上限：今天已 50 分，哪个来源都不再加
  const mem3 = memoryFavorDb();
  mem3.botFavors.set('U3', {
    openid: 'U3', name: '南瓜', score: 50, todayScore: FAVOR_RULES.botDailyCap, todayDate: today(), lastGainAt: null,
  });
  const daily = await grantBotFavor(mem3.db, context('x', { userOpenid: 'U3' }), FAVOR_RULES.idiom, 'idiom');
  assert.equal(daily?.added, 0);
  assert.equal(daily?.limited, 'daily');
  assert.match(favorGainNote(daily), /今天的好感已经拿满/);
});

test('/送好感 短时间限流：两次之间至少间隔 10 分钟（换对象也算）', async () => {
  const mem = memoryFavorDb();
  const first = String(await runCommand('送好感', context('/送好感 <@U2>'), mem.db));
  assert.match(first, /送了 \+3 好感/);

  const blocked = String(await runCommand('送好感', context('/送好感 <@U3>'), mem.db));
  assert.match(blocked, /两次送好感至少间隔 10 分钟/);
  assert.equal(await mem.raw.getFavorPair('U1', 'U3'), null, '冷却里换对象也不能送');

  mem.clock.advance(FAVOR_RULES.giftGapSec + 1);
  const second = String(await runCommand('送好感', context('/送好感 <@U3>'), mem.db));
  assert.match(second, /给「南瓜」送了 \+3 好感/);
});

test('/好感度：自己面板展示等级、今日上限与收到的好感', async () => {
  const mem = memoryFavorDb();
  // 直接放一条已有档案：总分 60（Lv.4 朋友），今日已得 50（到上限）
  mem.botFavors.set('U1', {
    openid: 'U1', name: '鱼片', score: 60, todayScore: 50, todayDate: today(), lastGainAt: `${today()} 12:00:00`,
  });
  await mem.raw.addFavorPair({ fromOpenid: 'U2', fromName: '阿鱼', toOpenid: 'U1', toName: '鱼片', delta: 6, today: today() });

  const reply = String(await runCommand('好感度', context('/好感度'), mem.db));
  assert.match(reply, /Lv\.4「朋友」/);
  assert.match(reply, /60 分/);
  assert.match(reply, /今日已获得 50\/50 分/);
  assert.match(reply, /收到群友好感 6 分（来自 1 人）/);
  assert.match(reply, /\/送好感/);
});

test('/好感度 @群友：双向好感分开显示，没有记录时给引导', async () => {
  const mem = memoryFavorDb();
  const empty = String(await runCommand('好感度', context('/好感度 <@U2>'), mem.db));
  assert.match(empty, /还没互相送过好感/);

  await mem.raw.addFavorPair({ fromOpenid: 'U1', fromName: '鱼片', toOpenid: 'U2', toName: '阿鱼', delta: 3, today: today() });
  await mem.raw.addFavorPair({ fromOpenid: 'U1', fromName: '鱼片', toOpenid: 'U2', toName: '阿鱼', delta: 3, today: today() });
  await mem.raw.addFavorPair({ fromOpenid: 'U2', fromName: '阿鱼', toOpenid: 'U1', toName: '鱼片', delta: 3, today: today() });
  const reply = String(await runCommand('好感度', context('/好感度 <@U2>'), mem.db));
  assert.match(reply, /你 → TA：6 分 · Lv\.2「认识」/);
  assert.match(reply, /TA → 你：3 分 · Lv\.1「陌生」/);
  assert.match(reply, /双向合计：9 分 · Lv\.2「认识」/);
});

test('/送好感：@ 群友 +3，写流水，留言跟着走', async () => {
  const mem = memoryFavorDb();
  const ctx = context('/送好感 <@U2> 今天也辛苦啦');
  ctx.payload = { op: 0, d: { mentions: [{ member_openid: 'U2', member_nickname: '阿鱼' }] } } as MessageContext['payload'];
  const reply = String(await runCommand('送好感', ctx, mem.db));
  assert.match(reply, /给「阿鱼」送了 \+3 好感（今日第 1\/3 次）/);
  assert.match(reply, /留言：今天也辛苦啦/);
  assert.match(reply, /你 → TA：3 分 · Lv\.1「陌生」/);
  const pair = await mem.raw.getFavorPair('U1', 'U2');
  assert.equal(pair.score, 3);
  assert.equal(pair.totalGiven, 1);
  assert.equal(pair.lastDate, today());
  assert.equal(mem.logs[0].kind, 'pair');
  assert.equal(mem.logs[0].message, '今天也辛苦啦');
  assert.equal(mem.logs[0].reason, '送好感');
  assert.equal(mem.logs[0].groupOpenid, 'G1');
});

test('/送好感：同一人每天一次、每天最多 3 次、不能送自己', async () => {
  const mem = memoryFavorDb();
  // 同一人第二次被拦
  await runCommand('送好感', context('/送好感 <@U2>'), mem.db);
  const again = String(await runCommand('送好感', context('/送好感 <@U2>'), mem.db));
  assert.match(again, /今天已经给「阿鱼」送过好感啦/);
  assert.equal((await mem.raw.getFavorPair('U1', 'U2')).score, 3, '重复送不加分');

  // 送满 3 个人后第 4 个被拦（每次之间跨过 10 分钟冷却）
  mem.clock.advance(FAVOR_RULES.giftGapSec + 1);
  await runCommand('送好感', context('/送好感 <@U3>'), mem.db);
  mem.clock.advance(FAVOR_RULES.giftGapSec + 1);
  await runCommand('送好感', context('/送好感 <@U4>'), mem.db);
  const fourth = String(await runCommand('送好感', context('/送好感 <@U5>'), mem.db));
  assert.match(fourth, /今天已经送过 3 次好感啦/);
  assert.equal(await mem.raw.getFavorPair('U1', 'U5'), null);

  // 不能送自己
  const self = String(await runCommand('送好感', context('/送好感 <@U1>'), mem.db));
  assert.match(self, /不能给自己送好感/);

  // 没带目标给用法提示
  const usage = String(await runCommand('送好感', context('/送好感'), mem.db));
  assert.match(usage, /要送好感给谁/);
});

test('/送好感：也认昵称，双向都有时显示合计', async () => {
  const mem = memoryFavorDb();
  const byName = String(await runCommand('送好感', context('/送好感 南瓜 加油'), mem.db));
  assert.match(byName, /给「南瓜」送了 \+3 好感/);
  assert.equal((await mem.raw.getFavorPair('U1', 'U3'))?.score, 3);

  await mem.raw.addFavorPair({ fromOpenid: 'U2', fromName: '阿鱼', toOpenid: 'U1', toName: '鱼片', delta: 6, today: today() });
  mem.clock.advance(FAVOR_RULES.giftGapSec + 1);
  const mutual = String(await runCommand('送好感', context('/送好感 <@U2>'), mem.db));
  assert.match(mutual, /双向合计：9 分/);
  assert.doesNotMatch(mutual, /TA 还没给你送过好感/);
});

test('/好感榜：机器人榜、人气榜、CP 榜都带翻页与跳转按钮', async () => {
  const mem = memoryFavorDb();
  const day = today();
  for (let i = 0; i < 12; i += 1) {
    await mem.raw.addBotFavor({ openid: `B${i}`, name: `玩家${i + 1}`, delta: 10 + i, today: day, dailyCap: 100 });
  }
  await mem.raw.addFavorPair({ fromOpenid: 'U1', fromName: '鱼片', toOpenid: 'U2', toName: '阿鱼', delta: 9, today: day });
  await mem.raw.addFavorPair({ fromOpenid: 'U3', fromName: '南瓜', toOpenid: 'U2', toName: '阿鱼', delta: 3, today: day });
  // 再造 10 个只收到 1 分的群友，让人气榜也有第 2 页（验证翻页按钮带着模式名）
  for (let i = 0; i < 10; i += 1) {
    await mem.raw.addFavorPair({ fromOpenid: 'U9', fromName: '路人', toOpenid: `R${i}`, toName: `路人${i}`, delta: 1, today: day });
  }

  const botBoard = await runCommand('好感榜', context('/好感榜'), mem.db);
  assert.ok(botBoard && typeof botBoard === 'object' && 'buttons' in botBoard, '应该返回带按钮的富文本');
  const rich = botBoard as { markdown: string; plain: string; buttons: Array<Array<{ data: string; label: string }>> };
  assert.match(rich.markdown, /机器人好感榜/);
  assert.match(rich.markdown, /玩家12/);
  assert.doesNotMatch(rich.markdown, /玩家1\*\*/, '第一页只放前 10 名');
  assert.match(rich.markdown, /第 1\/2 页/);
  const allButtons = rich.buttons.flat();
  assert.ok(allButtons.some((b) => b.label === '🤖鱼榜' && b.data === '/好感榜'));
  assert.ok(allButtons.some((b) => b.label === '💗人气' && b.data === '/好感榜 群友'));
  assert.ok(allButtons.some((b) => b.label === '💞CP' && b.data === '/好感榜 CP'));
  assert.ok(allButtons.some((b) => b.data === '/好感榜 2'), '第 2 页按钮');

  const page2 = await runCommand('好感榜', context('/好感榜 2'), mem.db) as { markdown: string };
  assert.match(page2.markdown, /第 2\/2 页/);
  assert.match(page2.markdown, /玩家1\*\*/);
  assert.match(page2.markdown, /共 12 人/);

  const received = await runCommand('好感榜', context('/好感榜 群友'), mem.db) as { markdown: string; buttons: any[] };
  assert.match(received.markdown, /群友人气榜/);
  assert.match(received.markdown, /阿鱼/);
  assert.match(received.markdown, /收到 12 分 · 来自 2 人/);
  const receivedButtons = received.buttons.flat();
  assert.ok(receivedButtons.some((b) => b.data === '/好感榜 群友 2'), '人气榜翻页要带「群友」');
  assert.ok(receivedButtons.some((b) => b.label === '💗人气' && b.data === '/好感榜 群友'));

  const pairs = await runCommand('好感榜', context('/好感榜 CP'), mem.db) as { markdown: string; buttons: any[] };
  assert.match(pairs.markdown, /群友 CP 榜/);
  assert.match(pairs.markdown, /鱼片 → 阿鱼/);
  assert.match(pairs.markdown, /9 分/);
  const cpButtons = pairs.buttons.flat();
  assert.ok(cpButtons.some((b) => b.data === '/好感榜 CP 2'), 'CP 榜翻页要带「CP」');

  const over = String(await runCommand('好感榜', context('/好感榜 9'), mem.db));
  assert.match(over, /没有第 9 页了，一共 2 页/);

  const empty = String(await runCommand('好感榜', context('/好感榜'), memoryFavorDb().db));
  assert.match(empty, /还没有人和机器人混熟/);
  const emptyReceived = String(await runCommand('好感榜', context('/好感榜 群友'), memoryFavorDb().db));
  assert.match(emptyReceived, /还没有人收到好感/);
  const emptyPairs = String(await runCommand('好感榜', context('/好感榜 CP'), memoryFavorDb().db));
  assert.match(emptyPairs, /还没有人送过好感/);
});

test('AI 提示词：按好感等级注入语气，0 分不注入', async () => {
  assert.match(favorPromptFor(60, '鱼片'), /Lv\.4「朋友」/);
  assert.match(favorPromptFor(60, '鱼片'), /鱼片/);
  assert.match(favorPromptFor(1000, '鱼片'), /Lv\.8「羁绊」/);

  const ai = {
    ...config.ai, enabled: true, apiKey: 'test-key', baseUrl: 'https://example.invalid/v1', model: 'test-model',
  };
  let captured: Array<{ role: string; content: string }> = [];
  const realFetch = globalThis.fetch;
  globalThis.fetch = (async (_url: string, init?: { body?: string }) => {
    captured = JSON.parse(String(init?.body ?? '{}')).messages;
    return new Response(JSON.stringify({ choices: [{ message: { content: '在的' } }] }), { status: 200 });
  }) as typeof fetch;

  try {
    const db: any = {
      getAiHistory: async () => null, setAiHistory: async () => {}, insertAiLog: async () => {},
      getBotFavor: async () => ({ openid: 'U1', name: '鱼片', score: 60, todayScore: 0, todayDate: null, lastGainAt: null }),
    };
    await askWithHistory({ ai }, db, 'U1', '在吗', logger, { meta: { userName: '鱼片', source: 'ai' } });
    assert.match(captured[0]!.content, /Lv\.4「朋友」/);
    assert.match(captured[0]!.content, /好感度/);
    assert.match(captured[0]!.content, /不要主动报出分数/);

    const zero: any = {
      getAiHistory: async () => null, setAiHistory: async () => {}, insertAiLog: async () => {},
      getBotFavor: async () => ({ openid: 'U1', name: '鱼片', score: 0, todayScore: 0, todayDate: null, lastGainAt: null }),
    };
    await askWithHistory({ ai }, zero, 'U1', '在吗', logger, { meta: { userName: '鱼片', source: 'ai' } });
    assert.doesNotMatch(captured[0]!.content, /长期好感度/);

    // 老测试用的假库没有 getBotFavor 方法，也不能炸
    const legacy: any = { getAiHistory: async () => null, setAiHistory: async () => {}, insertAiLog: async () => {} };
    await askWithHistory({ ai }, legacy, 'U1', '在吗', logger);
    assert.doesNotMatch(captured[0]!.content, /长期好感度/);
  } finally {
    globalThis.fetch = realFetch;
  }
});

test('接口：好感度概览、三类榜单与流水筛选', async () => {
  const env = {
    ...process.env,
    QQBOT_HTTP_PORT: '0',
    QQBOT_HTTP_TOKEN: 'favor-token',
    QQBOT_DB_ENABLED: 'false',
  };
  const cfg = loadConfig({ dryRun: true }, env);
  const bot = new QQBot(cfg, logger);
  bot.logger = logger;
  const mem = memoryFavorDb();
  const day = today();
  await mem.raw.addBotFavor({ openid: 'U1', name: '鱼片', delta: 12, today: day, dailyCap: 50 });
  await mem.raw.insertFavorLog({
    kind: 'bot', fromOpenid: 'U1', fromName: '鱼片', toOpenid: 'bot', toName: '机器人',
    delta: 12, reason: '签到', scene: 'group', groupOpenid: 'G1', day,
  });
  await mem.raw.addFavorPair({ fromOpenid: 'U1', fromName: '鱼片', toOpenid: 'U2', toName: '阿鱼', delta: 3, today: day });
  await mem.raw.insertFavorLog({
    kind: 'pair', fromOpenid: 'U1', fromName: '鱼片', toOpenid: 'U2', toName: '阿鱼',
    delta: 3, reason: '送好感', message: '加油', scene: 'group', groupOpenid: 'G1', day,
  });
  bot.db = mem.db;

  const server = new LocalHttpServer(bot, logger);
  server.start();
  const base = `http://127.0.0.1:${await waitPort(server)}`;
  const headers = { 'X-Local-Token': 'favor-token', 'Content-Type': 'application/json' };

  try {
    const overview = await (await fetch(`${base}/api/favor/overview`, { headers })).json();
    assert.equal(overview.ok, true);
    assert.equal(overview.stats.botUsers, 1);
    assert.equal(overview.stats.botScore, 12);
    assert.equal(overview.stats.pairCount, 1);
    assert.equal(overview.stats.pairScore, 3);
    assert.equal(overview.stats.todayCount, 2);
    assert.equal(overview.rules.giftPoints, 3);
    assert.equal(overview.rules.botHourlyCap, 15);
    assert.equal(overview.rules.giftGapSec, 600);
    assert.match(overview.rules.limitText, /每小时最多 \+15 分/);
    assert.equal(overview.levels[0].name, '陌生');
    assert.equal(overview.levels.length, 8);

    const botBoard = await (await fetch(`${base}/api/favor/boards?kind=bot&limit=10`, { headers })).json();
    assert.equal(botBoard.kind, 'bot');
    assert.equal(botBoard.total, 1);
    assert.equal(botBoard.rows[0].name, '鱼片');
    assert.equal(botBoard.rows[0].level, 2);
    assert.equal(botBoard.rows[0].levelName, '眼熟');
    assert.equal(botBoard.rows[0].todayScore, 12);

    const receivedBoard = await (await fetch(`${base}/api/favor/boards?kind=received`, { headers })).json();
    assert.equal(receivedBoard.kind, 'received');
    assert.equal(receivedBoard.rows[0].name, '阿鱼');
    assert.equal(receivedBoard.rows[0].received, 3);
    assert.equal(receivedBoard.rows[0].givers, 1);

    const pairsBoard = await (await fetch(`${base}/api/favor/boards?kind=pairs`, { headers })).json();
    assert.equal(pairsBoard.kind, 'pairs');
    assert.equal(pairsBoard.rows[0].fromName, '鱼片');
    assert.equal(pairsBoard.rows[0].toName, '阿鱼');
    assert.equal(pairsBoard.rows[0].score, 3);
    assert.equal(pairsBoard.rows[0].levelName, '陌生');

    const logs = await (await fetch(`${base}/api/favor/logs?kind=pair&keyword=${encodeURIComponent('加油')}`, { headers })).json();
    assert.equal(logs.ok, true);
    assert.equal(logs.total, 1);
    assert.equal(logs.rows[0].reason, '送好感');
    assert.equal(logs.rows[0].message, '加油');

    const botLogs = await (await fetch(`${base}/api/favor/logs?kind=bot&limit=10`, { headers })).json();
    assert.equal(botLogs.total, 1);
    assert.equal(botLogs.rows[0].toName, '机器人');

    const unauthorized = await fetch(`${base}/api/favor/overview`);
    assert.equal(unauthorized.status, 401);
  } finally {
    server.stop();
  }
});
test('接口：好感度榜单与流水支持列排序和 1000 条分页', async () => {
  const env = {
    ...process.env,
    QQBOT_HTTP_PORT: '0',
    QQBOT_HTTP_TOKEN: 'favor-sort-token',
    QQBOT_DB_ENABLED: 'false',
  };
  const cfg = loadConfig({ dryRun: true }, env);
  const bot = new QQBot(cfg, logger);
  bot.logger = logger;
  const mem = memoryFavorDb();
  const day = today();
  await mem.raw.addBotFavor({ openid: 'U1', name: 'Alice', delta: 5, today: day, dailyCap: 50 });
  await mem.raw.addBotFavor({ openid: 'U2', name: 'Bob', delta: 20, today: day, dailyCap: 50 });
  await mem.raw.addBotFavor({ openid: 'U3', name: 'Cara', delta: 12, today: day, dailyCap: 50 });
  await mem.raw.addFavorPair({ fromOpenid: 'U1', fromName: 'Alice', toOpenid: 'U2', toName: 'Bob', delta: 3, today: day });
  await mem.raw.addFavorPair({ fromOpenid: 'U1', fromName: 'Alice', toOpenid: 'U2', toName: 'Bob', delta: 3, today: day });
  await mem.raw.addFavorPair({ fromOpenid: 'U2', fromName: 'Bob', toOpenid: 'U1', toName: 'Alice', delta: 3, today: day });
  await mem.raw.addFavorPair({ fromOpenid: 'U3', fromName: 'Cara', toOpenid: 'U2', toName: 'Bob', delta: 5, today: day });
  for (const [name, delta] of [['Alice', 5], ['Bob', 20], ['Cara', 12]] as const) {
    await mem.raw.insertFavorLog({
      kind: 'bot', fromOpenid: 'U1', fromName: name, toOpenid: 'bot', toName: '机器人',
      delta, reason: '签到', scene: 'group', groupOpenid: 'G1', day,
    });
  }
  bot.db = mem.db;

  const server = new LocalHttpServer(bot, logger);
  server.start();
  const base = `http://127.0.0.1:${await waitPort(server)}`;
  const headers = { 'X-Local-Token': 'favor-sort-token', 'Content-Type': 'application/json' };
  const get = async (path: string) => (await fetch(base + path, { headers })).json();

  try {
    const botNameAsc = await get('/api/favor/boards?kind=bot&sort=name&order=asc&limit=1000');
    assert.equal(botNameAsc.total, 3);
    assert.deepEqual(botNameAsc.rows.map((r: any) => r.name), ['Alice', 'Bob', 'Cara']);

    const botScoreAsc = await get('/api/favor/boards?kind=bot&sort=score&order=asc&limit=1000');
    assert.deepEqual(botScoreAsc.rows.map((r: any) => r.score), [5, 12, 20]);

    const botDefault = await get('/api/favor/boards?kind=bot&limit=2');
    assert.deepEqual(botDefault.rows.map((r: any) => r.name), ['Bob', 'Cara']);

    const receivedDesc = await get('/api/favor/boards?kind=received&limit=1000');
    assert.deepEqual(receivedDesc.rows.map((r: any) => [r.name, r.received, r.givers]), [['Bob', 11, 2], ['Alice', 3, 1]]);

    const receivedNameDesc = await get('/api/favor/boards?kind=received&sort=name&order=desc&limit=1000');
    assert.deepEqual(receivedNameDesc.rows.map((r: any) => r.name), ['Bob', 'Alice']);

    const pairsTotal = await get('/api/favor/boards?kind=pairs&sort=totalGiven&order=desc&limit=1000');
    assert.equal(pairsTotal.rows[0].fromName, 'Alice');
    assert.equal(pairsTotal.rows[0].totalGiven, 2);

    const logsAsc = await get('/api/favor/logs?sort=delta&order=asc&limit=1000');
    assert.equal(logsAsc.total, 3);
    assert.equal(logsAsc.rows.length, 3);
    assert.deepEqual(logsAsc.rows.map((r: any) => r.delta), [5, 12, 20]);

    const logsPage = await get('/api/favor/logs?sort=delta&order=desc&limit=2&offset=1');
    assert.equal(logsPage.total, 3);
    assert.deepEqual(logsPage.rows.map((r: any) => r.delta), [12, 5]);

    const logsUnknownSort = await get('/api/favor/logs?sort=unknown&order=asc&limit=1000');
    assert.equal(logsUnknownSort.rows.length, 3);
  } finally {
    server.stop();
  }
});
