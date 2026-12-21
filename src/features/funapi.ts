/**
 * 网页后台「趣味玩法」接口（群玩法 → 🎮 趣味玩法）：
 *   GET /api/fun/overview   概览统计 + 今日赛马信息 + 成就 / 规则常量
 *   GET /api/fun/race?day=  某天的赛马：马匹赔率、冠军、押注明细（默认今天）
 *   GET /api/fun/wheel      转盘流水（倒序）
 *   GET /api/fun/votes      最近投票 + 实时计票
 *   GET /api/fun/pets       各群宠物（等级 / 经验 / 被喂次数）
 *   GET /api/fun/bonds      结缘列表
 *   GET /api/fun/achievements  徽章墙（定义 + 全网解锁人数）
 *   POST /api/fun/digest/send  立即发一条每日玩法播报（发到已勾选的群，或请求体里的 groups）
 *
 * 赛马结果不落库（按日期哈希）；押注、转盘、投票、宠物、结缘、成就都读本地 MySQL。
 */
import type { BotDatabase, VoteRow } from '../db';
import type { QQBot } from '../bot';
import type { Logger } from '../logger';
import { FUN_DIGEST_LAST_KEY, funDigestState, sendFunDigest } from './funpush';
import { formatLocal } from '../timeutil';
import {
  ACHIEVEMENTS, GUIDE_CATEGORIES, PET_FEED_COOLDOWN_SEC, PET_FEED_EXP, PET_FORM_NAMES, PET_LEVEL_EXP,
  RACE_CLOSE_HOUR, RACE_STAKE_MAX, RACE_STAKE_MIN, WHEEL_COST, WHEEL_DAILY_LIMIT, WHEEL_PRIZES,
  petLevelOf, raceBettingOpen, raceOfDay, shDay,
} from '../fun';

export interface FunApiInput {
  method: string;
  pathname: string;
  query: URLSearchParams;
  /** POST 时的 JSON 请求体（目前只有 /api/fun/digest/send 用） */
  body?: Record<string, any>;
  /** 发播报要用的机器人（拿 settings 与 sendTo）；不上传就不支持立即发送 */
  bot?: QQBot;
  db: BotDatabase;
  log: Logger;
}

export interface FunApiResult {
  status: number;
  data: unknown;
}

function ok(data: Record<string, unknown>): FunApiResult {
  return { status: 200, data: { ok: true, ...data } };
}

function fail(status: number, error: string): FunApiResult {
  return { status, data: { ok: false, error } };
}

function clampLimit(value: string | null, fallback: number, max: number): number {
  const parsed = Number(value ?? fallback);
  return Number.isFinite(parsed) ? Math.max(1, Math.min(max, Math.floor(parsed))) : fallback;
}

/** 群名 / 群号映射：投票、宠物、炸弹都按 group_openid 存，后台展示要能认出是哪个群。 */
async function groupLabels(db: BotDatabase): Promise<Map<string, string>> {
  const map = new Map<string, string>();
  if (typeof (db as any).getGroups !== 'function') return map;
  try {
    const groups = await db.getGroups();
    for (const group of groups || []) {
      const label = String(group.name || '').trim() || (group.groupCode ? `群 ${group.groupCode}` : `群 ${group.groupOpenid.slice(0, 8)}…`);
      map.set(group.groupOpenid, label);
    }
  } catch { /* 群名查不到就直接显示短 openid */ }
  return map;
}

function groupLabel(map: Map<string, string>, openid: string): string {
  return map.get(openid) ?? (openid ? `群 ${openid.slice(0, 8)}…` : '—');
}

function parseOptions(optionsJson: string): string[] {
  try {
    const parsed = JSON.parse(optionsJson || '[]');
    return Array.isArray(parsed) ? parsed.map((item) => String(item)) : [];
  } catch {
    return [];
  }
}

async function voteTally(db: BotDatabase, vote: VoteRow, groups: Map<string, string>): Promise<{
  id: number; title: string; group: string; groupOpenid: string; closed: boolean; createdBy: string;
  createdAt: string; total: number; options: Array<{ index: number; label: string; count: number; percent: number }>;
  voters: string[];
}> {
  const options = parseOptions(vote.optionsJson);
  const ballots = typeof db.listBallots === 'function' ? await db.listBallots(vote.id).catch(() => []) : [];
  const counts = new Array(options.length).fill(0);
  for (const ballot of ballots) {
    if (ballot.optionIndex >= 0 && ballot.optionIndex < counts.length) counts[ballot.optionIndex] += 1;
  }
  const total = ballots.length;
  return {
    id: vote.id,
    title: vote.title,
    group: groupLabel(groups, vote.groupOpenid),
    groupOpenid: vote.groupOpenid,
    closed: vote.closed,
    createdBy: vote.createdByName || vote.createdBy,
    createdAt: vote.createdAt,
    total,
    options: options.map((label, index) => ({
      index: index + 1, label, count: counts[index],
      percent: total ? Math.round((counts[index] / total) * 1000) / 10 : 0,
    })),
    voters: ballots.map((ballot) => ballot.name || ballot.userOpenid),
  };
}

/** 后台「立即发送播报」：发到已勾选的群（或请求体 groups），发成功且用的是已保存名单时把今天记为已发。 */
async function sendDigestNow(input: FunApiInput): Promise<FunApiResult> {
  const bot = input.bot;
  if (!bot || typeof bot.settings?.get !== 'function') return fail(400, '当前环境不支持发送播报');
  const config = bot.settings.get().funDigest;
  const raw = input.body?.groups;
  const override = Array.isArray(raw) ? raw.map((item) => String(item ?? '').trim()).filter(Boolean) : [];
  const targets = override.length ? [...new Set(override)] : (config?.groups ?? []);
  if (targets.length === 0) return fail(400, '还没勾选要发送的群：先勾群并保存，或传 groups');
  const day = shDay();
  let sent = 0;
  const failed: Array<{ group: string; error: string }> = [];
  for (const group of targets) {
    try {
      await sendFunDigest(bot, input.db, 'group', group);
      sent += 1;
    } catch (error) {
      failed.push({ group, error: error instanceof Error ? error.message : String(error) });
    }
  }
  // 发到已保存的名单 = 今天的排期已用掉，记下真实发送时刻避免定时器再发一遍。
  // 只在真发出去至少一条时记；全失败不记，交给定时器下个 tick 重试。
  if (!override.length && sent > 0 && typeof input.db.saveSetting === 'function') {
    await input.db.saveSetting(FUN_DIGEST_LAST_KEY, formatLocal(Date.now(), true)).catch(() => '');
  }
  return ok({ day, sent, failed, targets: targets.length });
}

export async function handleFunApi(input: FunApiInput): Promise<FunApiResult | null> {
  const { method, pathname, query, db } = input;
  if (!pathname.startsWith('/api/fun')) return null;
  if (db.persistent === false) {
    return fail(503, '数据库未启用：趣味玩法的数据都要靠 MySQL，先在 .env 里开启 QQBOT_DB_ENABLED');
  }
  if (method === 'POST' && pathname === '/api/fun/digest/send') {
    return sendDigestNow(input);
  }
  if (method !== 'GET') return fail(405, '只支持 GET');

  const day = shDay();
  const groups = await groupLabels(db);

  if (pathname === '/api/fun/overview') {
    const stats = await db.funOverviewStats(day);
    const race = raceOfDay(day);
    const bets = await db.listRaceBets(day).catch(() => []);
    const byHorse = race.horses.map((horse) => {
      const horseBets = bets.filter((bet) => bet.horse === horse.id);
      return {
        id: horse.id, name: horse.name, emoji: horse.emoji, odds: horse.odds,
        bets: horseBets.length, stake: horseBets.reduce((sum, bet) => sum + bet.stake, 0),
      };
    });
    const counts = await db.achievementUnlockCounts().catch(() => []);
    const unlockMap = new Map(counts.map((row) => [row.code, row.count]));
    const digestConfig = input.bot?.settings?.get?.().funDigest;
    const lastRow = typeof db.getSetting === 'function' ? await db.getSetting(FUN_DIGEST_LAST_KEY).catch(() => null) : null;
    const digestState = funDigestState(digestConfig, lastRow?.value ?? '');
    return ok({
      day,
      stats,
      digest: {
        ...digestState,
        enabled: digestConfig?.enabled === true,
        time: digestConfig?.time ?? '',
        groups: (digestConfig?.groups ?? []).map((id) => ({ openid: id, name: groupLabel(groups, id) })),
      },
      race: {
        day, winner: race.winner, line: race.line, horses: byHorse,
        closeHour: RACE_CLOSE_HOUR, stakeMin: RACE_STAKE_MIN, stakeMax: RACE_STAKE_MAX,
        bettingOpen: raceBettingOpen(),
        bets: bets.length,
        totalStake: bets.reduce((sum, bet) => sum + bet.stake, 0),
      },
      wheel: {
        cost: WHEEL_COST, dailyLimit: WHEEL_DAILY_LIMIT,
        prizes: WHEEL_PRIZES.map((prize) => ({ label: prize.label, weight: prize.weight, points: prize.points ?? 0, petExp: prize.petExp ?? 0 })),
      },
      achievements: ACHIEVEMENTS.map((def) => ({
        code: def.code, name: def.name, icon: def.icon, desc: def.desc, reward: def.reward, unlocked: unlockMap.get(def.code) || 0,
      })),
      pet: { feedExp: PET_FEED_EXP, cooldownSec: PET_FEED_COOLDOWN_SEC, forms: PET_FORM_NAMES, levelExp: PET_LEVEL_EXP },
      categories: GUIDE_CATEGORIES.map((category) => ({ key: category.key, label: category.label })),
    });
  }

  if (pathname === '/api/fun/race') {
    const date = String(query.get('day') ?? day).trim().slice(0, 10);
    const safeDay = /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : day;
    const race = raceOfDay(safeDay);
    const bets = await db.listRaceBets(safeDay).catch(() => []);
    return ok({
      day: safeDay,
      winner: race.winner,
      line: race.line,
      horses: race.horses.map((horse) => ({
        id: horse.id, name: horse.name, emoji: horse.emoji, odds: horse.odds,
        bets: bets.filter((bet) => bet.horse === horse.id).length,
        stake: bets.filter((bet) => bet.horse === horse.id).reduce((sum, bet) => sum + bet.stake, 0),
      })),
      bets: bets.map((bet) => ({
        id: bet.id, name: bet.name || bet.openid, openid: bet.openid, horse: bet.horse,
        stake: bet.stake, odds: bet.odds, settled: bet.settled, won: bet.won, payout: bet.payout, createdAt: bet.createdAt,
      })),
      closeHour: RACE_CLOSE_HOUR,
    });
  }

  if (pathname === '/api/fun/wheel') {
    const limit = clampLimit(query.get('limit'), 50, 200);
    const rows = await db.listWheelLogs(limit).catch(() => []);
    return ok({ rows, total: rows.length });
  }

  if (pathname === '/api/fun/votes') {
    const limit = clampLimit(query.get('limit'), 20, 100);
    const votes = await db.listRecentVotes(limit).catch(() => []);
    const rows = await Promise.all(votes.map((vote) => voteTally(db, vote, groups)));
    return ok({ rows, total: rows.length });
  }

  if (pathname === '/api/fun/pets') {
    const limit = clampLimit(query.get('limit'), 100, 500);
    const pets = await db.listAllPets(limit).catch(() => []);
    const rows = pets.map((pet) => {
      const level = petLevelOf(pet.exp);
      return {
        group: groupLabel(groups, pet.groupOpenid),
        groupOpenid: pet.groupOpenid,
        name: pet.name,
        exp: pet.exp,
        level: level.level,
        form: level.name,
        feeds: pet.feeds,
        lastFedBy: pet.lastFedBy,
        lastFedAt: pet.lastFedAt || '',
        createdAt: pet.createdAt,
      };
    });
    return ok({ rows, total: rows.length });
  }

  if (pathname === '/api/fun/bonds') {
    const limit = clampLimit(query.get('limit'), 100, 500);
    const bonds = await db.listRecentBonds(limit).catch(() => []);
    return ok({
      rows: bonds.map((bond) => ({
        aName: bond.aName || bond.aOpenid, bName: bond.bName || bond.bOpenid,
        aOpenid: bond.aOpenid, bOpenid: bond.bOpenid, createdAt: bond.createdAt,
      })),
      total: bonds.length,
    });
  }

  if (pathname === '/api/fun/achievements') {
    const counts = await db.achievementUnlockCounts().catch(() => []);
    const unlockMap = new Map(counts.map((row) => [row.code, row.count]));
    return ok({
      rows: ACHIEVEMENTS.map((def) => ({
        code: def.code, name: def.name, icon: def.icon, desc: def.desc, reward: def.reward,
        unlocked: unlockMap.get(def.code) || 0,
      })),
      total: ACHIEVEMENTS.length,
    });
  }

  if (pathname === '/api/fun/bombs') {
    const bombs = await db.listActiveBombs().catch(() => []);
    return ok({
      rows: bombs.map((bomb) => ({
        group: groupLabel(groups, bomb.groupOpenid), groupOpenid: bomb.groupOpenid,
        low: bomb.low, high: bomb.high, secret: bomb.secret, guesses: bomb.guessCount, startedBy: bomb.startedBy,
      })),
    });
  }

  return fail(404, '接口不存在');
}