/**
 * 「服务器 · 兑换南瓜币」：把群内签到积分（bot_checkins.points）按 1:N（默认 1:2）
 * 兑换成游戏内南瓜币，通过 MCQQBotBridge 下发 `eco give <player> <coins>`。
 *
 * 顺序：先原子扣积分 → 再让插件执行 eco give → 失败立即回滚积分；
 * 每笔（含失败）都写 bot_pumpkin_exchanges 流水，网页可查。
 * 定时触发由 Scheduler 每 30 秒 tick 调用，每日定时与周期定时默认都关闭。
 */
import type { BotDatabase, McBindingRow } from '../db';
import type { PumpkinExchangeConfig } from '../db/pumpkin';
import type { QQBot } from '../bot';
import type { Logger } from '../logger';
import { formatLocalTime } from './msgmedia';

export type PumpkinMode = 'manual' | 'daily' | 'interval';

export interface PumpkinBoardRow {
  rank: number;
  key: string;
  name: string;
  points: number;
  coins: number;
  playerName: string;
  platform: string;
  canExchange: boolean;
  reason: string;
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

/** 群内积分榜 + 绑定关系 + 按当前汇率折算的南瓜币。 */
export async function pumpkinBoard(db: BotDatabase, config: PumpkinExchangeConfig, limit = 200): Promise<PumpkinBoardRow[]> {
  const size = Math.min(500, Math.max(1, Math.trunc(limit)));
  const [checkins, bindings] = await Promise.all([
    db.getCheckins(size),
    db.getMcBindings(undefined, 1000).catch(() => [] as McBindingRow[]),
  ]);
  const byQq = new Map<string, McBindingRow>();
  for (const row of bindings) {
    const qq = String(row.qqOpenid ?? '').trim();
    if (!qq) continue;
    const prev = byQq.get(qq);
    // 同一 QQ 有多条绑定时优先 Java，其次按最近绑定
    if (!prev || (prev.platform !== 'java' && row.platform === 'java')) byQq.set(qq, row);
  }
  return checkins.map((row, index) => {
    const key = String(row.key ?? '');
    const points = Math.max(0, Math.trunc(Number(row.points) || 0));
    const bind = byQq.get(key);
    const playerName = String(bind?.playerName ?? '').trim();
    const coins = Math.round(points * config.rate);
    let reason = '';
    if (points < config.minPoints) reason = `不足 ${config.minPoints} 分`;
    else if (!playerName) reason = '未绑定 MC 玩家';
    else if (!SAFE_PLAYER.test(playerName)) reason = '玩家名不合法';
    else if (coins <= 0 || coins > 1_000_000) reason = '兑换数量超限';
    return {
      rank: index + 1,
      key,
      name: String(row.name ?? ''),
      points,
      coins,
      playerName,
      platform: String(bind?.platform ?? ''),
      canExchange: !reason,
      reason,
    };
  });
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
