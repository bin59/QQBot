/**
 * 「服务器 · 兑换南瓜币」：把群内签到积分（bot_checkins.points）按 1:N（默认 1:2）
 * 兑换成游戏内南瓜币，通过 MCQQBotBridge 下发 `eco give <player> <coins>`。
 *
 * 顺序：先原子扣积分 → 再让插件执行 eco give → 失败立即回滚积分；
 * 每笔（含失败）都写 bot_pumpkin_exchanges 流水，网页可查。
 * 定时触发由 Scheduler 每 30 秒 tick 调用，每日定时与周期定时默认都关闭。
 */
import type { BotDatabase, McBindingRow } from '../db';
import type { PumpkinBoundMemberRow, PumpkinExchangeConfig } from '../db/pumpkin';
import type { QQBot } from '../bot';
import type { Logger } from '../logger';
import { formatLocalTime } from './msgmedia';

export type PumpkinMode = 'manual' | 'daily' | 'interval';

export interface PumpkinBoardRow {
  rank: number;
  /** 积分账户 key（bot_checkins.key，含 scene 前缀，扣分必须用它） */
  key: string;
  /** 玩家 openid（去掉 group: / c2c: 前缀，用于绑定匹配与群内 @） */
  openid: string;
  name: string;
  points: number;
  coins: number;
  playerName: string;
  platform: string;
  canExchange: boolean;
  reason: string;
}

export interface PumpkinWinner {
  /** 积分账户 key（bot_checkins.key） */
  key: string;
  /** 玩家 openid（@ 本人用） */
  openid?: string;
  name: string;
  playerName: string;
  points: number;
  coins: number;
}

export interface PumpkinPushMessage {
  /** Markdown 版：单人会带上官方 <qqbot-at-user> 真 @ 标签 */
  markdown: string;
  /** 纯文本版：发送失败时兜底，单人为 @昵称 */
  plain: string;
}

/** 组装兑换结果群推送：单人 @本人，多人只发汇总不 @。 */
export function buildPumpkinPushMessage(winners: PumpkinWinner[], failed = 0): PumpkinPushMessage {
  if (winners.length === 1) {
    const w = winners[0]!;
    const openid = String(w.openid || w.key || '').replace(/"/g, '');
    const at = openid ? `<qqbot-at-user id="${openid}" /> ` : '';
    const body = `积分兑换南瓜币成功：消耗 ${w.points} 积分，获得 ${w.coins} 南瓜币，已发放到游戏账号「${w.playerName}」`;
    return {
      markdown: `${at}${body}`,
      plain: `@${w.name || '群友'} ${body}`,
    };
  }
  const coins = winners.reduce((sum, w) => sum + w.coins, 0);
  const names = winners.slice(0, 10).map((w) => w.playerName || w.name || '群友');
  const tail = names.length ? `（${names.join('、')}${winners.length > 10 ? ` 等 ${winners.length} 人` : ''}）` : '';
  const body = `🎃 积分兑换南瓜币完成：本轮 ${winners.length} 人兑换成功，共发放 ${coins} 南瓜币${tail}`
    + (failed ? `，${failed} 人发放失败已退回积分` : '');
  return { markdown: body, plain: body };
}

/** 把兑换结果推送到后台配置的指定群（失败只记日志，不影响兑换本身）。 */
export async function pushPumpkinResult(
  bot: QQBot,
  config: PumpkinExchangeConfig,
  winners: PumpkinWinner[],
  failed = 0,
  log?: Logger,
): Promise<number> {
  if (!config.pushEnabled || !winners.length) return 0;
  const groups = Array.from(new Set((config.pushGroups || []).map((id) => String(id ?? '').trim()).filter(Boolean)));
  if (!groups.length) return 0;
  const message = buildPumpkinPushMessage(winners, failed);
  let sent = 0;
  for (const groupOpenid of groups) {
    try {
      if (winners.length === 1) {
        try {
          await bot.sendTo('group', groupOpenid, { msg_type: 2, markdown: { content: message.markdown } });
        } catch {
          await bot.sendTo('group', groupOpenid, { msg_type: 0, content: message.plain });
        }
      } else {
        await bot.sendTo('group', groupOpenid, { msg_type: 0, content: message.plain });
      }
      sent += 1;
    } catch (error) {
      log?.warn('兑换南瓜币群推送失败', { groupOpenid, error: String(error) });
    }
  }
  return sent;
}

export interface PumpkinExchangeResult {
  ran: boolean;
  mode: PumpkinMode;
  serverId: string;
  total: number;
  succeeded: number;
  failed: number;
  skipped: number;
  coins: number;
  reason?: string;
  details: Array<{ name: string; playerName: string; points: number; coins: number; status: string; detail: string }>;
}

const SAFE_PLAYER = /^[A-Za-z0-9_.\-]{1,32}$/;
const ERROR_OUTPUT = /unknown command|执行异常|usage:|error:|没有权限|invalid|not found|does not exist|未知命令/i;
let running = false;

export function parsePumpkinLocalTime(text: string): number {
  const ms = Date.parse(String(text ?? '').trim().replace(' ', 'T'));
  return Number.isFinite(ms) ? ms : 0;
}

/** 东八区 HH:MM（与 scheduler.nextDaily 同源）。 */
export function pumpkinHHMM(nowMs = Date.now()): string {
  const d = new Date(nowMs + 8 * 3600_000);
  return `${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')}`;
}

/** 去掉 bot_checkins.key 的 scene 前缀：`group:<openid>` / `c2c:<openid>` → `<openid>`。 */
export function stripScenePrefix(value: string): string {
  const text = String(value ?? '').trim();
  const index = text.indexOf(':');
  return index > 0 ? text.slice(index + 1) : text;
}

/** 同一玩家多条绑定的优先级：当前 openid 直接绑定 > 旧 qun 绑定；Java > 基岩；最近绑定。 */
function bindingScore(row: { platform?: string; isDirect?: number }): number {
  return (row.isDirect ? 2 : 0) + (row.platform === 'java' ? 1 : 0);
}

function makeBoardRow(
  config: PumpkinExchangeConfig,
  input: { openid: string; key: string; name: string; points: number; bind?: { playerName?: string; platform?: string } },
): PumpkinBoardRow {
  const points = Math.max(0, Math.trunc(Number(input.points) || 0));
  const playerName = String(input.bind?.playerName ?? '').trim();
  const coins = Math.round(points * config.rate);
  let reason = '';
  if (!playerName) reason = '未绑定 MC 玩家';
  else if (points < config.minPoints) reason = `积分不足（需 ${config.minPoints} 分）`;
  else if (!SAFE_PLAYER.test(playerName)) reason = '玩家名不合法';
  else if (coins <= 0 || coins > 1_000_000) reason = '兑换数量超限';
  return {
    rank: 0,
    key: input.key,
    openid: input.openid,
    name: input.name || playerName || input.openid,
    points,
    coins,
    playerName,
    platform: String(input.bind?.platform ?? ''),
    canExchange: !reason,
    reason,
  };
}

/**
 * 群内积分榜 + 绑定关系 + 按当前汇率折算的南瓜币。
 * - 配置了 groupId：取该群「有角色绑定数据」的玩家（兼容直接 openid 绑定与旧 EasyBot 的 qun:<QQ号> 绑定）。
 * - 未配置 groupId：取全部签到积分榜，按去掉 scene 前缀后的 openid 匹配绑定。
 */
export async function pumpkinBoard(db: BotDatabase, config: PumpkinExchangeConfig, limit = 2000): Promise<PumpkinBoardRow[]> {
  const size = Math.min(5000, Math.max(1, Math.trunc(limit)));
  if (config.groupId) {
    const raw: PumpkinBoundMemberRow[] = typeof db.listPumpkinGroupBindings === 'function'
      ? await db.listPumpkinGroupBindings(config.groupId, 2000).catch(() => [])
      : [];
    const merged = new Map<string, {
      openid: string; key: string; name: string; points: number; best: PumpkinBoundMemberRow;
    }>();
    for (const item of raw) {
      const openid = stripScenePrefix(item.openid);
      if (!openid) continue;
      const prev = merged.get(openid);
      if (!prev) {
        merged.set(openid, {
          openid, key: item.checkinKey, name: item.name, points: item.points, best: item,
        });
        continue;
      }
      if (item.points > prev.points) { prev.points = item.points; prev.key = item.checkinKey; }
      if (!prev.name && item.name) prev.name = item.name;
      const better = bindingScore(item) > bindingScore(prev.best)
        || (bindingScore(item) === bindingScore(prev.best) && item.boundAt > prev.best.boundAt);
      if (better) prev.best = item;
    }
    const rows = Array.from(merged.values()).map((item) => makeBoardRow(config, {
      openid: item.openid,
      key: item.key,
      name: item.name,
      points: item.points,
      bind: item.best,
    }));
    rows.sort((a, b) => b.points - a.points || a.name.localeCompare(b.name, 'zh-Hans-CN'));
    rows.forEach((row, index) => { row.rank = index + 1; });
    return rows.slice(0, size);
  }

  const [checkins, bindings] = await Promise.all([
    db.getCheckins(size),
    db.getMcBindings(undefined, 1000).catch(() => [] as McBindingRow[]),
  ]);
  const byOpenid = new Map<string, McBindingRow>();
  for (const row of bindings) {
    const qq = String(row.qqOpenid ?? '').trim();
    if (!qq || qq.startsWith('qun:')) continue;
    const openid = stripScenePrefix(qq);
    const prev = byOpenid.get(openid);
    if (!prev || bindingScore(row) > bindingScore(prev)) byOpenid.set(openid, row);
  }
  // 同一 openid 可能同时有 group: 与 c2c: 两份签到账户，合并成一行并优先取群内账户
  const deduped = new Map<string, { key: string; name: string; points: number }>();
  for (const row of checkins) {
    const key = String(row.key ?? '');
    const openid = stripScenePrefix(key);
    if (!openid) continue;
    const prev = deduped.get(openid);
    const currentIsGroup = key.startsWith('group:');
    if (!prev || (currentIsGroup && !prev.key.startsWith('group:'))) {
      deduped.set(openid, {
        key,
        name: String(row.name ?? ''),
        points: Math.max(0, Math.trunc(Number(row.points) || 0)),
      });
    }
  }
  const rows = Array.from(deduped.entries()).map(([openid, item]) => makeBoardRow(config, {
    openid,
    key: item.key,
    name: item.name,
    points: item.points,
    bind: byOpenid.get(openid),
  }));
  rows.sort((a, b) => b.points - a.points || a.name.localeCompare(b.name, 'zh-Hans-CN'));
  rows.forEach((row, index) => { row.rank = index + 1; });
  return rows.slice(0, size);
}

export function pickPumpkinServer(bot: QQBot, config: PumpkinExchangeConfig): string {
  const hub = bot.mcBridgeHub;
  if (!hub || typeof hub.isConnected !== 'function') return '';
  const servers = bot.settings?.get?.().mcBridge?.servers ?? [];
  if (config.serverId && hub.isConnected(config.serverId)) return config.serverId;
  const online = servers.find((item) => item.enabled !== false && hub.isConnected(item.id));
  return online?.id ?? '';
}

function looksLikeFailure(text: string): boolean {
  return ERROR_OUTPUT.test(String(text ?? '').trim());
}

/** 执行一次兑换（手动或定时共用），带并发互斥。 */
export async function runPumpkinExchange(
  bot: QQBot,
  db: BotDatabase,
  mode: PumpkinMode,
  log?: Logger,
  nowMs = Date.now(),
): Promise<PumpkinExchangeResult> {
  const base: PumpkinExchangeResult = {
    ran: false, mode, serverId: '', total: 0, succeeded: 0, failed: 0, skipped: 0, coins: 0, details: [],
  };
  if (running) return { ...base, reason: '上一轮兑换还在进行中' };
  running = true;
  try {
    const config = await db.getPumpkinExchangeConfig();
    if (!config.enabled) return { ...base, reason: '兑换开关已关闭' };
    const serverId = pickPumpkinServer(bot, config);
    if (!serverId || !bot.mcBridgeHub?.runCommand) {
      return { ...base, reason: '没有在线的 MC 服务器（桥接未连接）' };
    }
    base.serverId = serverId;
    const board = await pumpkinBoard(db, config, 200);
    const candidates = board.filter((row) => row.canExchange && row.points >= config.minPoints);
    base.total = candidates.length;
    base.ran = true;
    const winners: PumpkinWinner[] = [];

    for (const row of candidates) {
      // 先原子扣积分：并发下只有一个请求能扣成功，避免重复发币。
      const deducted = await db.spendCheckinPoints(row.key, row.points);
      if (!deducted) {
        base.skipped += 1;
        base.details.push({ name: row.name, playerName: row.playerName, points: row.points, coins: row.coins, status: 'skipped', detail: '积分余额已变化' });
        continue;
      }
      let reply: { success: boolean; text: string } | null = null;
      let errorText = '';
      try {
        reply = await bot.mcBridgeHub.runCommand(serverId, `eco give ${row.playerName} ${row.coins}`);
      } catch (error) {
        errorText = String(error);
      }
      const ok = Boolean(reply && reply.success !== false && !looksLikeFailure(reply.text));
      const detail = ok
        ? String(reply?.text ?? '').trim().slice(0, 900) || 'eco give 已执行'
        : (errorText || (reply ? `eco give 返回失败：${reply.text || '未知错误'}` : '桥接无响应（超时）')).slice(0, 900);
      if (!ok) {
        // 发币失败：把积分原样退回去，不能白扣玩家的积分
        try {
          await db.addCheckinPoints(row.key, row.name, row.points);
        } catch (rollbackError) {
          log?.error('积分兑换回滚失败', { key: row.key, error: String(rollbackError) });
        }
        base.failed += 1;
      } else {
        base.succeeded += 1;
        base.coins += row.coins;
        winners.push({
          key: row.key,
          openid: row.openid,
          name: row.name,
          playerName: row.playerName,
          points: row.points,
          coins: row.coins,
        });
      }
      base.details.push({
        name: row.name, playerName: row.playerName, points: row.points, coins: row.coins,
        status: ok ? 'success' : 'failed', detail,
      });
      await db.addPumpkinExchange({
        key: row.key,
        name: row.name,
        playerName: row.playerName,
        serverId,
        points: row.points,
        coins: row.coins,
        rate: config.rate,
        mode,
        status: ok ? 'success' : 'failed',
        detail,
      }).catch((error) => log?.warn('兑换流水写入失败', { key: row.key, error: String(error) }));
    }

    const summary = `兑换 ${base.succeeded}/${base.total} 人 · 发放 ${base.coins} 南瓜币`
      + (base.failed ? ` · 失败 ${base.failed}` : '')
      + (base.skipped ? ` · 跳过 ${base.skipped}` : '');
    await db.savePumpkinExchangeConfig({
      lastAt: formatLocalTime(new Date(nowMs)),
      lastSummary: summary,
    }).catch(() => undefined);
    if (winners.length) {
      await pushPumpkinResult(bot, config, winners, base.failed, log);
    }
    if (base.succeeded || base.failed) {
      log?.info('积分兑换南瓜币完成', {
        mode, serverId, succeeded: base.succeeded, failed: base.failed, coins: base.coins,
      });
    }
    return base;
  } finally {
    running = false;
  }
}

/** Scheduler 每 30 秒调用：仅在用户手动开启每日定时或周期定时后触发。 */
export async function runPumpkinExchangeTick(
  bot: QQBot,
  db: BotDatabase,
  log?: Logger,
  nowMs = Date.now(),
): Promise<PumpkinExchangeResult> {
  const config = await db.getPumpkinExchangeConfig().catch(() => null);
  if (!config) return { ran: false, mode: 'daily', serverId: '', total: 0, succeeded: 0, failed: 0, skipped: 0, coins: 0, details: [], reason: 'unsupported' };
  const lastMs = parsePumpkinLocalTime(config.lastAt);
  const today = formatLocalTime(new Date(nowMs)).slice(0, 10);
  const lastDay = config.lastAt.slice(0, 10);

  let mode: PumpkinMode | null = null;
  if (config.dailyEnabled && /^([01]?\d|2[0-3]):[0-5]\d$/.test(config.dailyTime)) {
    const target = config.dailyTime;
    const current = pumpkinHHMM(nowMs);
    if (lastDay !== today && current >= target) mode = 'daily';
  }
  if (!mode && config.intervalEnabled) {
    if (!lastMs || nowMs - lastMs >= config.intervalMin * 60_000) mode = 'interval';
  }
  if (!mode) return { ran: false, mode: 'daily', serverId: '', total: 0, succeeded: 0, failed: 0, skipped: 0, coins: 0, details: [], reason: 'not-due' };
  return runPumpkinExchange(bot, db, mode, log, nowMs);
}
