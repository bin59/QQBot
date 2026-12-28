import type { RouteContext } from './context';
import { json } from './common';
import { assetFromFile, sendTextAsset } from './assets';
import {
  getAllPlayers, getPlayerProfile, getBalanceHistory, getBalanceLedger,
  getSkin, getSkinVersions, lookupJoin, bjAdminUuids, handleBjPlayersApi, resolveSkinFile,
} from '../features/bjplayers';
import * as fs from 'node:fs';
import * as path from 'node:path';

const MIME: Record<string, string> = {
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.gif': 'image/gif', '.webp': 'image/webp', '.svg': 'image/svg+xml',
};

/** 皮肤材质静态图：/skins/... 与 /uploads/skins/... 会依次在 QQBot 目录与 BlockJournal 现成目录里找 */
export async function getBjSkinStatic(this: any, ctx: RouteContext): Promise<void> {
  const name = decodeURIComponent(ctx.url.pathname).replace(/^\/+/, '');
  if (name.includes('..') || name.includes('\0')) { json(ctx.res, 404, { ok: false, error: '资源不存在' }); return; }
  const file = resolveSkinFile(name);
  if (!file) { json(ctx.res, 404, { ok: false, error: '皮肤不存在' }); return; }
  ctx.res.writeHead(200, {
    'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream',
    'Cache-Control': 'public, max-age=86400',
  });
  fs.createReadStream(file).pipe(ctx.res);
}

/**
 * BlockJournal 玩家板块前端（/bj-portal）的全部接口：
 * 把 /api/bj/* 映射回 BJ 的 /api/* 契约，由 handleBjPlayersApi 统一处理。
 * 皮肤同步属于写操作，QQBot 侧只读降级。
 */
export async function getBjPortalApi(this: any, ctx: RouteContext): Promise<void> {
  const pathname = ctx.url.pathname;
  const method = ctx.method.toUpperCase();
  if (pathname === '/api/bj/players' && !ctx.query.get('uuid')) {
    return getBjPlayersView.call(this, ctx);
  }
  if (pathname === '/api/bj/player') {
    return getBjPlayerDetail.call(this, ctx);
  }
  if (pathname.startsWith('/api/bj/admin/skins/refresh')) {
    json(ctx.res, 200, { ok: false, error: 'QQBot 后台只读，请到 BlockJournal 执行皮肤同步' });
    return;
  }
  const mapped = '/api' + pathname.slice('/api/bj'.length);
  const result = await handleBjPlayersApi(method, mapped, ctx.query);
  if (!result) {
    json(ctx.res, 404, { error: '接口不存在' });
    return;
  }
  json(ctx.res, result.status, result.data);
}

/** BJ 玩家板块前端静态资源：/bj-portal/portal.js 与 /bj-portal/assets/portal.css */
export async function getBjPortalStatic(this: any, ctx: RouteContext): Promise<void> {
  const rel = decodeURIComponent(ctx.url.pathname).slice('/bj-portal/'.length);
  if (!/^(portal\.js|assets\/portal\.css)$/.test(rel)) {
    json(ctx.res, 404, { ok: false, error: '资源不存在' }); return;
  }
  const root = path.resolve(process.cwd(), 'public', 'bj-portal');
  const rootAlt = path.resolve(__dirname, '..', '..', 'public', 'bj-portal');
  const file = [root, rootAlt].map((r) => path.resolve(r, rel)).find((p) => p.startsWith(root) && fs.existsSync(p));
  if (!file) { json(ctx.res, 404, { ok: false, error: '资源不存在' }); return; }
  const cached = assetFromFile(file);
  if (!cached) { json(ctx.res, 404, { ok: false, error: '资源不存在' }); return; }
  const contentType = rel.endsWith('.js') ? 'text/javascript; charset=utf-8' : 'text/css; charset=utf-8';
  const cacheControl = ctx.url.searchParams.has('v') ? 'public, max-age=31536000, immutable' : 'no-cache';
  sendTextAsset(ctx.req, ctx.res, cached, contentType, cacheControl);
}

/** QQBot 原生玩家列表：用 BlockJournal 的全量聚合 SQL + 加入时间快照 */
export async function getBjPlayersView(this: any, ctx: RouteContext): Promise<void> {
  const list = await getAllPlayers();
  const players = list.map((p) => {
    const hit = lookupJoin(p.uuid, p.name);
    return {
      ...p,
      joinFirst: hit?.first || p.registered || 0,
      joinRank: hit?.rank ?? null,
      joinSource: hit ? 'snapshot' : 'plan',
    };
  });
  json(ctx.res, 200, { ok: true, players, total: players.length, adminUuid: bjAdminUuids()[0] || '' });
}

/** QQBot 原生玩家详情：BJ 档案 + 南瓜币曲线/明细 + 皮肤 + Plan 深度资料合并 */
export async function getBjPlayerDetail(this: any, ctx: RouteContext): Promise<void> {
  const uuid = String(ctx.query.get('uuid') || '').trim().toLowerCase();
  if (!/^[0-9a-fA-F-]{36}$/.test(uuid)) {
    json(ctx.res, 400, { ok: false, error: 'UUID 格式不正确' }); return;
  }
  const profile = await getPlayerProfile(uuid);
  if (!profile) {
    json(ctx.res, 404, { ok: false, error: '该 UUID 在 Plan 中没有记录' }); return;
  }
  const plan = (this.bot as any)?.plan;
  const db = (this.bot as any)?.db;
  const [balanceHistory, balanceLedger, skin, skinVersions, details, allBindings] = await Promise.all([
    getBalanceHistory(uuid),
    getBalanceLedger(uuid, 200),
    getSkin(uuid, profile.name),
    getSkinVersions(uuid, 30),
    typeof plan?.playerDetails === 'function' ? plan.playerDetails(uuid).catch(() => null) : Promise.resolve(null),
    typeof db?.getMcBindings === 'function' ? db.getMcBindings(undefined, 500).catch(() => []) : Promise.resolve([]),
  ]);
  const bindings = (allBindings || [])
    .filter((row: any) => row.playerName?.toLowerCase() === profile.name.toLowerCase()
      || (profile.uuid && row.uuid && row.uuid.toLowerCase() === profile.uuid.toLowerCase()))
    .map((row: any) => ({
      qqOpenid: row.qqOpenid, memberName: row.memberName || '', platform: row.platform,
      playerName: row.playerName, boundAt: row.boundAt || '', note: row.note || '',
    }));
  const hit = lookupJoin(uuid, profile.name);
  const join = hit
    ? { first: hit.first, rank: hit.rank, source: 'snapshot' }
    : { first: profile.firstJoin || profile.registered || 0, rank: null, source: 'plan' };
  json(ctx.res, 200, {
    ok: true, profile, join, balanceHistory, balanceLedger, skin, skinVersions, details, bindings,
  });
}
