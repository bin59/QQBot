/**
 * 网页后台「服务器」模块接口。
 * 数据全部来自 Plan 只读库（bot.plan），不连 MC 服务器进程、不写 Plan 的表。
 * 挂在 `/api/server...` 下，由 http.ts 拦截后交给这里。
 */
import type { QQBot } from '../bot';
import type { Logger } from '../logger';
import type { BotDatabase } from '../db';
import { NullPlanReader, type PlanLookup } from '../plan';
import type { BridgeOnlinePlayer, BridgeServerInfo } from '../mcbridgehub';

export interface ServerApiInput {
  method: string;
  pathname: string;
  query: URLSearchParams;
  body: Record<string, unknown>;
  bot: QQBot;
  db: BotDatabase;
  log: Logger;
}

export interface ServerApiResult {
  status: number;
  data: unknown;
}

type RankKind = 'balance' | 'playtime' | 'deaths' | 'kills';
const RANK_KINDS: RankKind[] = ['balance', 'playtime', 'deaths', 'kills'];

function ok(data: Record<string, unknown>): ServerApiResult {
  return { status: 200, data: { ok: true, ...data } };
}

function fail(status: number, error: string): ServerApiResult {
  return { status, data: { ok: false, error } };
}

function planOf(bot: QQBot): PlanLookup | null {
  const plan = bot.plan as PlanLookup | undefined;
  if (!plan) return null;
  // NullPlanReader 也有全套方法，但它代表「Plan 没连上」，不能拿空数据骗前端。
  if (plan instanceof NullPlanReader) return null;
  return plan;
}

function pageParams(query: URLSearchParams): { limit: number; offset: number } {
  const limit = Number(query.get('limit'));
  const offset = Number(query.get('offset'));
  return {
    limit: Number.isFinite(limit) ? Math.max(1, Math.min(50, Math.floor(limit))) : 20,
    offset: Number.isFinite(offset) ? Math.max(0, Math.floor(offset)) : 0,
  };
}

/**
 * 群服互通（MCQQBotBridge 插件）实时在线：
 *   - 在线名单：给插件发 PLAYER_LIST，插件回它自己看到的在线玩家（名字 / UUID / 基岩标记）；
 *   - 插件没回包（老版本不支持 / 超时）就退回 hub 从 PLAYER_JOIN / 进退服事件累积的名单；
 *   - 服务器名字与版本：GET_SERVER_INFO（没回包就不带）。
 * 结果按 serverId 缓存 8 秒（刷新页面 / 两个接口同时拉也不会把插件问爆）；断开连接时清缓存。
 */
export interface BridgeOverviewServer {
  id: string;
  name: string;
  connected: boolean;
  pluginVersion: string;
  serverDescription: string;
  lastSeen: number;
  /** live = 插件 PLAYER_LIST 回的；events = 插件事件累积的；none = 没连上 */
  source: 'live' | 'events' | 'none';
  count: number;
  players: BridgeOnlinePlayer[];
  serverInfo: BridgeServerInfo | null;
}

export interface BridgeOverview {
  available: boolean;
  enabled: boolean;
  total: number;
  connected: number;
  onlineCount: number;
  servers: BridgeOverviewServer[];
}

const BRIDGE_CACHE_TTL_MS = 8000;
const bridgeCache = new Map<string, { at: number; players: BridgeOnlinePlayer[] | null; info: BridgeServerInfo | null }>();

/** 清掉群服互通在线缓存（测试 / 手动刷新用）。 */
export function clearBridgeCache(): void {
  bridgeCache.clear();
}

async function bridgeOverview(bot: QQBot): Promise<BridgeOverview> {
  const empty: BridgeOverview = { available: false, enabled: false, total: 0, connected: 0, onlineCount: 0, servers: [] };
  const hub = bot.mcBridgeHub;
  if (!hub || typeof hub.state !== 'function') return empty;
  let states: ReturnType<typeof hub.state> = [];
  try {
    states = hub.state();
  } catch {
    return empty;
  }
  const enabled = bot.settings?.get?.().mcBridge?.enabled !== false;
  const now = Date.now();
  const servers: BridgeOverviewServer[] = [];
  for (const srv of states) {
    let entry = bridgeCache.get(srv.id);
    if (srv.connected && (!entry || now - entry.at > BRIDGE_CACHE_TTL_MS)) {
      const queryPlayers = typeof hub.queryPlayers === 'function' ? hub.queryPlayers(srv.id).catch(() => null) : Promise.resolve(null);
      const queryInfo = typeof hub.queryServerInfo === 'function' ? hub.queryServerInfo(srv.id).catch(() => null) : Promise.resolve(null);
      const [players, info] = await Promise.all([queryPlayers, queryInfo]);
      entry = { at: now, players, info };
      bridgeCache.set(srv.id, entry);
    }
    if (!srv.connected) bridgeCache.delete(srv.id);
    const live = srv.connected ? (entry?.players ?? null) : null;
    const players: BridgeOnlinePlayer[] = live ?? (srv.players || []).map((name) => ({
      name,
      uuid: typeof hub.playerUuid === 'function' ? hub.playerUuid(srv.id, name) : '',
      bedrock: name.startsWith('.'),
    }));
    servers.push({
      id: srv.id,
      name: srv.name || srv.id,
      connected: srv.connected,
      pluginVersion: srv.pluginVersion || '',
      serverDescription: srv.serverDescription || '',
      lastSeen: srv.lastSeen || 0,
      source: !srv.connected ? 'none' : (live !== null ? 'live' : 'events'),
      count: players.length,
      players,
      serverInfo: srv.connected ? (entry?.info ?? null) : null,
    });
  }
  const connected = servers.filter((item) => item.connected);
  return {
    available: states.length > 0,
    enabled,
    total: states.length,
    connected: connected.length,
    onlineCount: connected.reduce((sum, item) => sum + item.count, 0),
    servers,
  };
}

/** 后台的服务器数据接口；没匹配到路径返回 null，让 http.ts 交给后面的路由。 */
export async function handleServerApi(input: ServerApiInput): Promise<ServerApiResult | null> {
  const { method, pathname, query, bot } = input;
  if (!pathname.startsWith('/api/server')) return null;
  if (method !== 'GET') return fail(405, '服务器数据接口只支持 GET');

  const plan = planOf(bot);
  const unavailable = () => ok({
    available: false,
    reason: 'Plan 只读库未启用（QQBOT_PLAN_ENABLED=false、未配置 Plan 数据库，或正在 dry-run）。',
  });

  if (pathname === '/api/server/overview') {
    // 群服互通（MCQQBotBridge 插件）实时在线——先拿它，Plan 没连上也能出实时在线
    const bridge = await bridgeOverview(bot);
    if (!plan) {
      const reason = 'Plan 只读库未启用（QQBOT_PLAN_ENABLED=false、未配置 Plan 数据库，或正在 dry-run）。';
      return ok({ available: false, reason, bridge });
    }
    const [summary, servers] = await Promise.all([
      plan.summary(),
      typeof plan.serverOverviews === 'function' ? plan.serverOverviews() : Promise.resolve([]),
    ]);
    // 全部服务器的在线名单（附服务器名），以及汇总在线数
    const online: Array<Record<string, unknown>> = [];
    for (const server of servers) {
      for (const player of server.onlinePlayers) {
        online.push({ ...player, serverId: server.id, serverName: server.name });
      }
    }
    // 兼容没有 serverOverviews 的旧 Plan 实现：退回旧的整体在线名单
    if (servers.length === 0 && typeof plan.onlinePlayers === 'function') {
      const legacy = await plan.onlinePlayers().catch(() => []);
      for (const player of legacy) online.push({ ...player });
    }
    // 在线口径：群服互通有已连接的服务器就用 MCQQBotBridge 的实时在线（Plan 的 session 采样滞后）；
    // 否则退回 Plan 汇总。
    const bridgeLive = bridge.connected > 0;
    const bridgeOnline: Array<Record<string, unknown>> = [];
    for (const srv of bridge.servers) {
      if (!srv.connected) continue;
      for (const p of srv.players) {
        bridgeOnline.push({
          name: p.name, platform: p.bedrock ? 'bedrock' : 'java',
          serverId: srv.id, serverName: srv.name, seconds: null, ping: null,
        });
      }
    }
    const planOnlineCount = summary?.online ?? online.length;
    return ok({
      available: true,
      summary,
      servers,
      serverCount: servers.length,
      bridge,
      onlineSource: bridgeLive ? 'bridge' : 'plan',
      onlineCount: bridgeLive ? bridge.onlineCount : planOnlineCount,
      planOnlineCount,
      online: (bridgeLive ? bridgeOnline : online).slice(0, 200),
    });
  }

  if (pathname === '/api/server/players') {
    if (!plan) return unavailable();
    const { limit, offset } = pageParams(query);
    const [page, total, online, bridge] = await Promise.all([
      plan.listPlayers(limit, offset), plan.playerCount(), plan.onlinePlayers(), bridgeOverview(bot),
    ]);
    const onlineCount = bridge.connected > 0 ? bridge.onlineCount : online.length;
    // 群服互通在线玩家名（玩家列表的「状态」列用）：插件实时名单优先
    const onlineNames: string[] = [];
    for (const srv of bridge.servers) {
      if (!srv.connected) continue;
      for (const p of srv.players) onlineNames.push(p.name);
    }
    return ok({
      available: true, rows: page, total, onlineCount, onlineSource: bridge.connected > 0 ? 'bridge' : 'plan',
      onlineNames, limit, offset,
    });
  }

  if (pathname === '/api/server/ranks') {
    if (!plan) return unavailable();
    const raw = query.get('kind') ?? 'balance';
    const kind: RankKind = (RANK_KINDS as string[]).includes(raw) ? raw as RankKind : 'balance';
    const { limit, offset } = pageParams(query);
    const read = {
      balance: () => plan.topBalances(limit, offset),
      playtime: () => plan.topPlaytime(limit, offset),
      deaths: () => plan.topDeaths(limit, offset),
      kills: () => plan.topKills(limit, offset),
    }[kind];
    const count = kind === 'balance'
      ? plan.balanceCount()
      : plan.rankCount(kind as Exclude<RankKind, 'balance'>);
    const [rows, total] = await Promise.all([read(), count]);
    return ok({ available: true, kind, rows, total, limit, offset });
  }

  // 玩家名输入框的候选（后台「MC 绑定」等）：按游戏 ID / 中文昵称 / UUID 模糊找，最多 8 条。
  if (pathname === '/api/server/psearch') {
    if (!plan) return ok({ available: false, rows: [] });
    const keyword = query.get('q')?.trim() ?? '';
    if (!keyword) return ok({ available: true, rows: [] });
    const rows = await plan.search(keyword);
    return ok({ available: true, rows });
  }

  if (pathname === '/api/server/player') {
    if (!plan) return unavailable();
    const keyword = query.get('keyword')?.trim() ?? '';
    if (!keyword) return fail(400, '请填游戏 ID / 中文昵称 / UUID');
    const [profile, details, allBindings] = await Promise.all([
      plan.profile(keyword),
      typeof plan.playerDetails === 'function' ? plan.playerDetails(keyword).catch(() => null) : Promise.resolve(null),
      typeof input.db.getMcBindings === 'function' ? input.db.getMcBindings(undefined, 500).catch(() => []) : Promise.resolve([]),
    ]);
    const bindings = profile ? (allBindings || [])
      .filter((row) => row.playerName?.toLowerCase() === profile.name.toLowerCase()
        || (profile.uuid && row.uuid && row.uuid.toLowerCase() === profile.uuid.toLowerCase()))
      .map((row) => ({
        qqOpenid: row.qqOpenid, memberName: row.memberName || '', platform: row.platform,
        playerName: row.playerName, boundAt: row.boundAt || '', note: row.note || '',
      })) : [];
    return ok({ available: true, profile, details, bindings });
  }

  if (pathname === '/api/server/commands') {
    const commands = bot.router.list()
      .filter((command) => command.visibility === 'serverinfo')
      .map((command) => ({ name: command.name, aliases: command.aliases ?? [], description: command.description }));
    return ok({ commands });
  }

  return null;
}
