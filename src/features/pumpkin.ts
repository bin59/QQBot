/**
 * 「服务器 · 兑换南瓜币」：把统一总积分（bot_checkins.points，签到 / 钓鱼 / 活动等全部累加，
 * 按 openid 汇总群聊与私聊账户）按 1:N（默认 1:2）兑换成游戏内南瓜币，
 * 通过 MCQQBotBridge 下发 `eco give <player> <coins>`。
 *
 * 顺序：先原子扣全部积分账户 → 再让插件执行 eco give → 失败立即回滚积分；
 * 每笔（含失败）都写 bot_pumpkin_exchanges 流水，网页可查。
 * 单人兑换后固定 @ 通知本人；定时触发由 Scheduler 每 30 秒 tick 调用，每日定时与周期定时默认都关闭。
 */
import type { BotDatabase, McBindingRow, PointEntry } from '../db';
import type { PumpkinBoundMemberRow, PumpkinExchangeConfig } from '../db/pumpkin';
import type { QQBot } from '../bot';
import type { Logger } from '../logger';
import { formatLocalTime } from './msgmedia';

export type PumpkinMode = 'manual' | 'daily' | 'interval' | 'single';

export interface PumpkinBoardRow {
  rank: number;
  /** 主积分账户 key（bot_checkins.key，含 scene 前缀，兼容原字段） */
  key: string;
  /** 该玩家所有积分账户及各自余额（总积分 = 各项之和，兑换时全部扣掉） */
  entries: PointEntry[];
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
  /** 扣掉的积分账户明细（失败回滚用） */
  entries?: PointEntry[];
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

/** 单人兑换后 @ 通知本人：推送群 + 当前统计群 + 该玩家所在群（去重，失败只记日志）。 */
export async function notifySinglePumpkin(
  bot: QQBot,
  db: BotDatabase,
  config: PumpkinExchangeConfig,
  winner: PumpkinWinner,
  log?: Logger,
): Promise<number> {
  const groups = new Set<string>();
  if (config.pushEnabled) {
    for (const id of config.pushGroups || []) {
      const trimmed = String(id ?? '').trim();
      if (trimmed) groups.add(trimmed);
    }
  }
  if (config.groupId) groups.add(config.groupId);
  const openid = String(winner.openid || stripScenePrefix(winner.key)).trim();
  if (!groups.size && openid && typeof db.getMemberGroups === 'function') {
    const memberGroups = await db.getMemberGroups(openid).catch(() => []) as Array<{
      groupOpenid?: string; inGroup?: number | boolean; lastSeen?: string;
    }>;
    memberGroups
      .filter((g) => g.groupOpenid && g.inGroup !== 0 && g.inGroup !== false)
      .sort((a, b) => String(b.lastSeen ?? '').localeCompare(String(a.lastSeen ?? '')))
      .slice(0, 2)
      .forEach((g) => groups.add(String(g.groupOpenid)));
  }
  if (!groups.size) return 0;
  const message = buildPumpkinPushMessage([winner]);
  let sent = 0;
  for (const groupOpenid of groups) {
    try {
      try {
        await bot.sendTo('group', groupOpenid, { msg_type: 2, markdown: { content: message.markdown } });
      } catch {
        await bot.sendTo('group', groupOpenid, { msg_type: 0, content: message.plain });
      }
      sent += 1;
    } catch (error) {
      log?.warn('单人兑换 @ 通知失败', { groupOpenid, openid, error: String(error) });
    }
  }
  return sent;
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

/**
 * 去掉 bot_checkins.key 的 scene 前缀：只识别 `group:<openid>` / `c2c:<openid>` → `<openid>`，
 * 其他前缀（`qun:` / `guild:` 等）原样保留，与 `getUnifiedPoints` / `CHECKIN_OPENID_SQL` 口径一致。
 */
export function stripScenePrefix(value: string): string {
  const text = String(value ?? '').trim();
  if (text.startsWith('group:')) return text.slice(6);
  if (text.startsWith('c2c:')) return text.slice(4);
  return text;
}

/** 同一玩家多条绑定的优先级：当前 openid 直接绑定 > 旧 qun 绑定；Java > 基岩；最近绑定。 */
function bindingScore(row: { platform?: string; isDirect?: number }): number {
  return (row.isDirect ? 2 : 0) + (row.platform === 'java' ? 1 : 0);
}

/** 解析 `key=points,key2=points2` 形式的积分账户明细。 */
function parseCheckinKeys(text: string): PointEntry[] {
  return String(text ?? '').split(',')
    .map((pair) => {
      const pos = pair.lastIndexOf('=');
      const key = pos > 0 ? pair.slice(0, pos).trim() : pair.trim();
      const points = pos > 0 ? Math.max(0, Math.trunc(Number(pair.slice(pos + 1)) || 0)) : 0;
      return { key, points };
    })
    .filter((entry) => entry.key && entry.points > 0)
    .sort((a, b) => Number(b.key.startsWith('group:')) - Number(a.key.startsWith('group:')) || a.key.localeCompare(b.key));
}

function makeBoardRow(
  config: PumpkinExchangeConfig,
  input: { openid: string; key: string; entries: PointEntry[]; name: string; points?: number; bind?: { playerName?: string; platform?: string } },
): PumpkinBoardRow {
  const entries = input.entries.filter((entry) => entry.key && entry.points > 0);
  const points = entries.length
    ? entries.reduce((sum, entry) => sum + entry.points, 0)
    : Math.max(0, Math.trunc(Number(input.points) || 0));
  const playerName = String(input.bind?.playerName ?? '').trim();
  const coins = Math.round(points * config.rate);
  let reason = '';
  if (!playerName) reason = '未绑定 MC 玩家';
  else if (points < config.minPoints) reason = `积分不足（需 ${config.minPoints} 分）`;
  else if (!SAFE_PLAYER.test(playerName)) reason = '玩家名不合法';
  else if (coins <= 0 || coins > 1_000_000) reason = '兑换数量超限';
  return {
    rank: 0,
    key: input.key || entries[0]?.key || '',
    entries,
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

interface UnifiedAccountLite {
  openid: string;
  name: string;
  points: number;
  entries: PointEntry[];
}

/** 取全站按 openid 汇总的总积分账户明细（与后台总积分榜同源，不设行数截断；fixture 回退旧读取）。 */
async function loadUnifiedPointAccounts(db: BotDatabase): Promise<UnifiedAccountLite[]> {
  if (typeof db.listUnifiedPointAccounts === 'function') {
    return db.listUnifiedPointAccounts();
  }
  const checkins = await db.getCheckins(100_000);
  const byOpenid = new Map<string, UnifiedAccountLite>();
  for (const row of checkins) {
    const key = String(row.key ?? '');
    const openid = stripScenePrefix(key);
    if (!openid) continue;
    const points = Math.max(0, Math.trunc(Number(row.points) || 0));
    const name = String(row.name ?? '');
    let item = byOpenid.get(openid);
    if (!item) {
      item = { openid, name, points: 0, entries: [] };
      byOpenid.set(openid, item);
    }
    if (!item.name && name) item.name = name;
    item.points += points;
    if (points > 0) item.entries.push({ key, points });
  }
  return Array.from(byOpenid.values());
}

/**
 * 统一总积分榜 + 绑定关系 + 按当前汇率折算的南瓜币。
 * 总积分 = 同一 openid 名下所有积分账户之和（签到 / 钓鱼 / 游戏 / 活动都进 bot_checkins.points，
 * 群聊与私聊账户一并累加），直接复用 `listUnifiedPointAccounts`（与后台积分榜 / 群友档案同源，
 * 全表汇总不截断），兑换时所有账户一起原子扣除。
 * - 配置了 groupId：取该群「有角色绑定数据」的玩家（兼容直接 openid 绑定与旧 EasyBot 的 qun:<QQ号> 绑定）。
 * - 未配置 groupId：取全部积分账户，按去掉 scene 前缀后的 openid 汇总并匹配绑定。
 */
export async function pumpkinBoard(db: BotDatabase, config: PumpkinExchangeConfig, limit = 2000): Promise<PumpkinBoardRow[]> {
  const size = Math.min(5000, Math.max(1, Math.trunc(limit)));
  const accounts = await loadUnifiedPointAccounts(db);
  const accountMap = new Map(accounts.map((item) => [item.openid, item]));

  if (config.groupId) {
    const raw: PumpkinBoundMemberRow[] = typeof db.listPumpkinGroupBindings === 'function'
      ? await db.listPumpkinGroupBindings(config.groupId, 2000).catch(() => [])
      : [];
    const merged = new Map<string, {
      openid: string; key: string; entries: PointEntry[]; name: string; points: number; best: PumpkinBoundMemberRow;
    }>();
    for (const item of raw) {
      const openid = stripScenePrefix(item.openid);
      if (!openid) continue;
      // 真实库：积分一律取全站统一总积分明细，避免因选群 SQL 漏掉私聊 / 钓鱼账户
      // 轻量 fixture（无 listUnifiedPointAccounts）：沿用绑定行自带的 checkinKeys
      const account = accountMap.get(openid);
      const unified = typeof db.listUnifiedPointAccounts === 'function' ? account : undefined;
      const entries = unified
        ? unified.entries
        : parseCheckinKeys(item.checkinKeys || (item.checkinKey ? `${item.checkinKey}=${item.points}` : ''));
      const points = unified ? unified.points : item.points;
      const prev = merged.get(openid);
      if (!prev) {
        merged.set(openid, {
          openid, key: entries[0]?.key || item.checkinKey || '', entries,
          name: item.name || account?.name || '', points, best: item,
        });
        continue;
      }
      if (!prev.name && item.name) prev.name = item.name;
      const better = bindingScore(item) > bindingScore(prev.best)
        || (bindingScore(item) === bindingScore(prev.best) && item.boundAt > prev.best.boundAt);
      if (better) prev.best = item;
    }
    const rows = Array.from(merged.values()).map((item) => makeBoardRow(config, {
      openid: item.openid,
      key: item.key,
      entries: item.entries,
      name: item.name,
      points: item.points,
      bind: item.best,
    }));
    rows.sort((a, b) => b.points - a.points || a.name.localeCompare(b.name, 'zh-Hans-CN'));
    rows.forEach((row, index) => { row.rank = index + 1; });
    return rows.slice(0, size);
  }

  const bindings = await db.getMcBindings(undefined, 1000).catch(() => [] as McBindingRow[]);
  const byOpenid = new Map<string, McBindingRow>();
  for (const row of bindings) {
    const qq = String(row.qqOpenid ?? '').trim();
    if (!qq || qq.startsWith('qun:')) continue;
    const openid = stripScenePrefix(qq);
    const prev = byOpenid.get(openid);
    if (!prev || bindingScore(row) > bindingScore(prev)) byOpenid.set(openid, row);
  }
  const rows = accounts.map((account) => makeBoardRow(config, {
    openid: account.openid,
    key: account.entries[0]?.key || '',
    entries: account.entries,
    name: account.name,
    points: account.points,
    bind: byOpenid.get(account.openid),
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

/** 原子扣除该玩家的全部积分账户；失败返回 null（余额已变化）。 */
async function deductPumpkinEntries(db: BotDatabase, row: PumpkinBoardRow): Promise<PointEntry[] | null> {
  const entries = row.entries.length ? row.entries : [{ key: row.key, points: row.points }];
  if (typeof db.spendUnifiedPoints === 'function') {
    return (await db.spendUnifiedPoints(entries)) ? entries : null;
  }
  // 兼容未实现原子多账户扣分的轻量实现（含单测 fixture）
  const done: PointEntry[] = [];
  for (const entry of entries) {
    if (!(await db.spendCheckinPoints(entry.key, entry.points))) {
      for (const prev of done) await db.addCheckinPoints(prev.key, row.name, prev.points);
      return null;
    }
    done.push(entry);
  }
  return done;
}

/** eco give 失败时把扣掉的每个账户原样退回。 */
async function restorePumpkinEntries(db: BotDatabase, row: PumpkinBoardRow, entries: PointEntry[], log?: Logger): Promise<void> {
  for (const entry of entries) {
    try {
      await db.addCheckinPoints(entry.key, row.name, entry.points);
    } catch (error) {
      log?.error('积分兑换回滚失败', { key: entry.key, error: String(error) });
    }
  }
}

interface ExecutedPumpkinRow {
  status: 'success' | 'failed' | 'skipped';
  detail: string;
  winner?: PumpkinWinner;
}

/** 对单个玩家执行完整兑换流程：原子扣总积分 → eco give → 失败回滚，并写流水。 */
async function executePumpkinRow(
  bot: QQBot,
  db: BotDatabase,
  config: PumpkinExchangeConfig,
  row: PumpkinBoardRow,
  serverId: string,
  mode: PumpkinMode,
  log?: Logger,
): Promise<ExecutedPumpkinRow> {
  const deducted = await deductPumpkinEntries(db, row);
  if (!deducted) {
    return { status: 'skipped', detail: '积分余额已变化' };
  }
  let reply: { success: boolean; text: string } | null = null;
  let errorText = '';
  try {
    reply = await bot.mcBridgeHub!.runCommand(serverId, `eco give ${row.playerName} ${row.coins}`);
  } catch (error) {
    errorText = String(error);
  }
  const ok = Boolean(reply && reply.success !== false && !looksLikeFailure(reply.text));
  const detail = ok
    ? String(reply?.text ?? '').trim().slice(0, 900) || 'eco give 已执行'
    : (errorText || (reply ? `eco give 返回失败：${reply.text || '未知错误'}` : '桥接无响应（超时）')).slice(0, 900);
  if (!ok) {
    await restorePumpkinEntries(db, row, deducted, log);
  }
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
  return ok
    ? {
      status: 'success', detail,
      winner: {
        key: row.key, entries: deducted, openid: row.openid, name: row.name,
        playerName: row.playerName, points: row.points, coins: row.coins,
      },
    }
    : { status: 'failed', detail };
}

/** 执行一次全部兑换（手动或定时共用），带并发互斥。 */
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
      const outcome = await executePumpkinRow(bot, db, config, row, serverId, mode, log);
      base.details.push({
        name: row.name, playerName: row.playerName, points: row.points, coins: row.coins,
        status: outcome.status, detail: outcome.detail,
      });
      if (outcome.status === 'success' && outcome.winner) {
        base.succeeded += 1;
        base.coins += row.coins;
        winners.push(outcome.winner);
      } else if (outcome.status === 'failed') {
        base.failed += 1;
      } else {
        base.skipped += 1;
      }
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

export interface SinglePumpkinInput {
  openid?: string;
  key?: string;
}

export interface SinglePumpkinResult {
  ok: boolean;
  status: 'success' | 'failed' | 'skipped';
  reason?: string;
  detail?: string;
  serverId?: string;
  points?: number;
  coins?: number;
  playerName?: string;
  /** 已 @ 通知到的群数 */
  notified: number;
}

/** 单人手动兑换：只扣这一人的总积分，成功后固定 @ 通知本人。 */
export async function exchangeSinglePumpkin(
  bot: QQBot,
  db: BotDatabase,
  input: SinglePumpkinInput,
  log?: Logger,
): Promise<SinglePumpkinResult> {
  const targetOpenid = stripScenePrefix(input.openid || input.key || '');
  const targetKey = String(input.key ?? '').trim();
  if (!targetOpenid && !targetKey) return { ok: false, status: 'skipped', reason: '缺少玩家标识', notified: 0 };
  if (running) return { ok: false, status: 'skipped', reason: '上一轮兑换还在进行中', notified: 0 };
  running = true;
  try {
    const config = await db.getPumpkinExchangeConfig();
    if (!config.enabled) return { ok: false, status: 'skipped', reason: '兑换开关已关闭', notified: 0 };
    const serverId = pickPumpkinServer(bot, config);
    if (!serverId || !bot.mcBridgeHub?.runCommand) {
      return { ok: false, status: 'skipped', reason: '没有在线的 MC 服务器（桥接未连接）', notified: 0 };
    }
    const board = await pumpkinBoard(db, config, 5000);
    const row = board.find((item) =>
      (targetOpenid && item.openid === targetOpenid) || (targetKey && item.key === targetKey),
    );
    if (!row) return { ok: false, status: 'skipped', reason: '没找到该玩家的积分账户', notified: 0 };
    if (!row.canExchange) return { ok: false, status: 'skipped', reason: row.reason, notified: 0 };

    const outcome = await executePumpkinRow(bot, db, config, row, serverId, 'single', log);
    if (outcome.status !== 'success' || !outcome.winner) {
      return {
        ok: false, status: outcome.status, reason: outcome.detail, detail: outcome.detail,
        serverId, points: row.points, coins: row.coins, playerName: row.playerName, notified: 0,
      };
    }
    const notified = await notifySinglePumpkin(bot, db, config, outcome.winner, log);
    log?.info('单人兑换南瓜币完成', {
      openid: row.openid, playerName: row.playerName, points: row.points, coins: row.coins, notified,
    });
    return {
      ok: true, status: 'success', serverId, points: row.points, coins: row.coins,
      playerName: row.playerName, detail: outcome.detail, notified,
    };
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
