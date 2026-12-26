/**
 * 网页后台「好感度」接口：
 *   GET /api/favor/overview  概览 + 规则
 *   GET /api/favor/boards    三类榜单（bot / received / pairs），统一用 limit/offset + sort/order
 *   GET /api/favor/logs      好感流水（按类型、关键词筛选，倒序分页 + sort/order）
 */
import type { BotDatabase, FavorBotRow, FavorPairRow, FavorReceivedRow } from '../db';
import type { Logger } from '../logger';
import { BOT_FAVOR_LEVELS, FAVOR_LIMIT_TEXT, FAVOR_RULES, botFavorLevel, pairFavorLevel } from '../favor';
import { shanghaiDate } from './popular';

export interface FavorApiInput {
  method: string;
  pathname: string;
  query: URLSearchParams;
  db: BotDatabase;
  log: Logger;
}

export interface FavorApiResult {
  status: number;
  data: unknown;
}

function ok(data: Record<string, unknown>): FavorApiResult {
  return { status: 200, data: { ok: true, ...data } };
}

function fail(status: number, error: string): FavorApiResult {
  return { status, data: { ok: false, error } };
}

function clampLimit(value: string | null, fallback: number, max: number): number {
  const parsed = Number(value ?? fallback);
  return Number.isFinite(parsed) ? Math.max(1, Math.min(max, Math.floor(parsed))) : fallback;
}

function clampOffset(value: string | null): number {
  const parsed = Number(value ?? 0);
  return Number.isFinite(parsed) ? Math.max(0, Math.floor(parsed)) : 0;
}

export async function handleFavorApi(input: FavorApiInput): Promise<FavorApiResult | null> {
  const { method, pathname, query, db } = input;
  if (!pathname.startsWith('/api/favor')) return null;
  if (method !== 'GET') return fail(405, '只支持 GET');

  if (pathname === '/api/favor/overview') {
    const stats = await db.favorStats(shanghaiDate());
    return ok({
      stats,
      rules: { ...FAVOR_RULES, limitText: FAVOR_LIMIT_TEXT },
      levels: BOT_FAVOR_LEVELS.map((item, index) => ({
        level: index + 1, name: item.name, min: item.min, tone: item.tone ?? '',
      })),
    });
  }

  if (pathname === '/api/favor/boards') {
    const rawKind = String(query.get('kind') ?? '').toLowerCase();
    const kind = rawKind === 'received' || rawKind === 'pairs' ? rawKind : 'bot';
    const limit = clampLimit(query.get('limit'), 20, 1000);
    const offset = clampOffset(query.get('offset'));
    const sort = String(query.get('sort') ?? '').trim();
    const order = String(query.get('order') ?? '').trim().toLowerCase() === 'asc' ? 'asc' : 'desc';

    if (kind === 'received') {
      const [rows, total] = await Promise.all([
        db.listFavorReceived(limit, offset, sort, order),
        db.countFavorReceived(),
      ]);
      return ok({
        kind, total,
        rows: rows.map((row: FavorReceivedRow) => ({
          openid: row.openid, name: row.name, received: row.received, givers: row.givers,
          level: pairFavorLevel(row.received).level, levelName: pairFavorLevel(row.received).name,
        })),
      });
    }

    if (kind === 'pairs') {
      const [rows, total] = await Promise.all([
        db.listFavorPairs(limit, offset, sort, order),
        db.countFavorPairs(),
      ]);
      return ok({
        kind, total,
        rows: rows.map((row: FavorPairRow) => {
          const level = pairFavorLevel(row.score);
          return {
            fromOpenid: row.fromOpenid, fromName: row.fromName,
            toOpenid: row.toOpenid, toName: row.toName,
            score: row.score, totalGiven: row.totalGiven, lastDate: row.lastDate,
            level: level.level, levelName: level.name,
          };
        }),
      });
    }

    const [rows, total] = await Promise.all([
      db.listBotFavors(limit, offset, sort, order),
      db.countBotFavors(),
    ]);
    return ok({
      kind: 'bot', total,
      rows: rows.map((row: FavorBotRow) => {
        const level = botFavorLevel(row.score);
        return {
          openid: row.openid, name: row.name, score: row.score, todayScore: row.todayScore,
          todayDate: row.todayDate, lastGainAt: row.lastGainAt,
          level: level.level, levelName: level.name,
        };
      }),
    });
  }

  if (pathname === '/api/favor/logs') {
    const kind = String(query.get('kind') ?? '').trim();
    const keyword = String(query.get('keyword') ?? '').trim();
    const openid = String(query.get('openid') ?? '').trim();
    const limit = clampLimit(query.get('limit'), 50, 1000);
    const offset = clampOffset(query.get('offset'));
    const sort = String(query.get('sort') ?? '').trim();
    const order = String(query.get('order') ?? '').trim().toLowerCase() === 'asc' ? 'asc' : 'desc';
    const result = await db.queryFavorLogs({ kind, keyword, openid, limit, offset, sort, order });
    return ok({ total: result.total, rows: result.rows });
  }

  return fail(404, '接口不存在');
}