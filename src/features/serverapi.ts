/**
 * 网页后台「服务器」模块接口。
 * 数据全部来自 Plan 只读库（bot.plan），不连 MC 服务器进程、不写 Plan 的表。
 * 挂在 `/api/server...` 下，由 http.ts 拦截后交给这里。
 */
import type { QQBot } from '../bot';
import type { Logger } from '../logger';
import type { BotDatabase } from '../db';
import { NullPlanReader, type PlanLookup } from '../plan';

export interface ServerApiInput {
  method: string;
  pathname: string;
  query: URLSearchParams;
  body: Record<string, any>;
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
    if (!plan) return unavailable();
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
    return ok({
      available: true,
      summary,
      servers,
      serverCount: servers.length,
      onlineCount: summary?.online ?? online.length,
      online: online.slice(0, 50),
    });
  }

  if (pathname === '/api/server/players') {
    if (!plan) return unavailable();
    const { limit, offset } = pageParams(query);
    const [page, total, online] = await Promise.all([
      plan.listPlayers(limit, offset), plan.playerCount(), plan.onlinePlayers(),
    ]);
    return ok({ available: true, rows: page, total, onlineCount: online.length, limit, offset });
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
    const profile = await plan.profile(keyword);
    return ok({ available: true, profile });
  }

  if (pathname === '/api/server/commands') {
    const commands = bot.router.list()
      .filter((command) => command.visibility === 'serverinfo')
      .map((command) => ({ name: command.name, aliases: command.aliases ?? [], description: command.description }));
    return ok({ commands });
  }

  return null;
}
