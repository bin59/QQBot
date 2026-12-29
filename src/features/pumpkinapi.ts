/**
 * 网页后台「服务器 · 兑换南瓜币」接口：
 *   GET  /api/pumpkin/audit          全库积分自检（找出漏算进账户的积分）
 *   POST /api/pumpkin/repair         补回漏算积分（事务，把差额加回 points）
 *   GET  /api/pumpkin/overview        配置 + 积分榜 + 兑换记录 + 桥接服务器在线状态
 *   POST /api/pumpkin/settings        保存配置（兑换比例 / 目标服务器 / 每日定时 / 周期定时）
 *   POST /api/pumpkin/run             手动立即执行一次兑换
 *   POST /api/pumpkin/exchange-one    单人兑换并 @ 通知本人
 */
import type { BotDatabase } from '../db';
import type { Logger } from '../logger';
import type { QQBot } from '../bot';
import { exchangeSinglePumpkin, pumpkinBoard, runPumpkinExchange } from './pumpkin';

export interface PumpkinApiInput {
  method: string;
  pathname: string;
  query: URLSearchParams;
  body?: Record<string, unknown>;
  bot: QQBot;
  db: BotDatabase;
  log: Logger;
}

export interface PumpkinApiResult {
  status: number;
  data: unknown;
}

function ok(data: Record<string, unknown>): PumpkinApiResult {
  return { status: 200, data: { ok: true, ...data } };
}

function fail(status: number, error: string): PumpkinApiResult {
  return { status, data: { ok: false, error } };
}

async function overview(bot: QQBot, db: BotDatabase, query: URLSearchParams): Promise<Record<string, unknown>> {
  const limit = Math.min(200, Math.max(1, Number(query.get('limit')) || 20));
  const offset = Math.max(0, Number(query.get('offset')) || 0);
  const boardLimit = Math.min(200, Math.max(1, Number(query.get('boardLimit')) || 20));
  const boardOffset = Math.max(0, Number(query.get('boardOffset')) || 0);
  const [config, records, total] = await Promise.all([
    db.getPumpkinExchangeConfig(),
    db.listPumpkinExchanges(limit, offset),
    db.countPumpkinExchanges(),
  ]);
  const allBoard = await pumpkinBoard(db, config, 2000).catch(() => []);
  const board = allBoard.slice(boardOffset, boardOffset + boardLimit);
  const boardReady = allBoard.filter((row) => row.canExchange).length;
  const servers = typeof bot.mcBridgeHub?.state === 'function'
    ? bot.mcBridgeHub.state().map((item) => ({ id: item.id, name: item.name, connected: item.connected }))
    : [];
  const audit = typeof db.auditCheckinGaps === 'function'
    ? await db.auditCheckinGaps().catch(() => ({ rows: [], totalGap: 0, totals: { points: 0, spentPoints: 0, fishPoints: 0, earnedPoints: 0 } }))
    : { rows: [], totalGap: 0, totals: { points: 0, spentPoints: 0, fishPoints: 0, earnedPoints: 0 } };
  return {
    config,
    board,
    boardTotal: allBoard.length,
    boardReady,
    boardLimit,
    boardOffset,
    records,
    total,
    limit,
    offset,
    servers,
    audit,
  };
}

export async function handlePumpkinApi(input: PumpkinApiInput): Promise<PumpkinApiResult | null> {
  const { method, pathname, query, body, bot, db, log } = input;
  if (!pathname.startsWith('/api/pumpkin/')) return null;
  const action = pathname.slice('/api/pumpkin/'.length).replace(/\/+$/, '');

  try {
    if (method === 'GET' && action === 'overview') {
      return ok(await overview(bot, db, query));
    }
    if (method === 'GET' && action === 'audit') {
      const audit = typeof db.auditCheckinGaps === 'function' ? await db.auditCheckinGaps() : { rows: [], totalGap: 0, totals: { points: 0, spentPoints: 0, fishPoints: 0, earnedPoints: 0 } };
      return ok({ audit });
    }
    if (method === 'POST' && action === 'repair') {
      const repaired = typeof db.repairCheckinGaps === 'function'
        ? await db.repairCheckinGaps()
        : { repaired: [], totalGap: 0 };
      const audit = typeof db.auditCheckinGaps === 'function' ? await db.auditCheckinGaps() : { rows: [], totalGap: 0, totals: { points: 0, spentPoints: 0, fishPoints: 0, earnedPoints: 0 } };
      log.info('补回漏算积分', { count: repaired.repaired.length, totalGap: repaired.totalGap });
      return ok({ result: repaired, audit });
    }
    if (method === 'POST' && action === 'settings') {
      const payload = body ?? {};
      const saved = await db.savePumpkinExchangeConfig({
        enabled: payload.enabled === undefined ? undefined : payload.enabled === true || payload.enabled === '1',
        rate: payload.rate === undefined ? undefined : Number(payload.rate),
        serverId: payload.serverId === undefined ? undefined : String(payload.serverId),
        minPoints: payload.minPoints === undefined ? undefined : Number(payload.minPoints),
        dailyEnabled: payload.dailyEnabled === undefined ? undefined : payload.dailyEnabled === true || payload.dailyEnabled === '1',
        dailyTime: payload.dailyTime === undefined ? undefined : String(payload.dailyTime),
        intervalEnabled: payload.intervalEnabled === undefined ? undefined : payload.intervalEnabled === true || payload.intervalEnabled === '1',
        intervalMin: payload.intervalMin === undefined ? undefined : Number(payload.intervalMin),
        groupId: payload.groupId === undefined ? undefined : String(payload.groupId),
        pushEnabled: payload.pushEnabled === undefined ? undefined : payload.pushEnabled === true || payload.pushEnabled === '1',
        pushGroups: payload.pushGroups === undefined || !Array.isArray(payload.pushGroups)
          ? undefined
          : payload.pushGroups.map((item) => String(item ?? '').trim()).filter(Boolean),
      });
      return ok({ config: saved });
    }
    if (method === 'POST' && action === 'run') {
      const result = await runPumpkinExchange(bot, db, 'manual', log);
      const state = await overview(bot, db, new URLSearchParams({ limit: '50' }));
      return ok({ result, ...state });
    }
    if (method === 'POST' && action === 'exchange-one') {
      const result = await exchangeSinglePumpkin(bot, db, {
        openid: body?.openid === undefined ? undefined : String(body.openid),
        key: body?.key === undefined ? undefined : String(body.key),
      }, log);
      if (!result.ok) return fail(400, result.reason || result.detail || '兑换失败');
      const state = await overview(bot, db, new URLSearchParams({ limit: '50' }));
      return ok({ result, ...state });
    }
    return fail(404, '接口不存在');
  } catch (error) {
    log.warn('兑换南瓜币接口异常', { action, error: String(error) });
    return fail(500, `操作失败：${String(error)}`);
  }
}
