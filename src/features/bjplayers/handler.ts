/**
 * BlockJournal /players 页面后端（从 BlockJournal 项目直接搬入，只读）。
 *
 * 前端是 BlockJournal/dist 构建的 Vue 应用（public/players.html + public/assets），
 * 这里按原接口契约提供 /api/players/*、/api/skins/*、/api/admin/check-uuid 等接口。
 * 数据源：
 *   - Plan 库（QQBOT_PLAN_DB，默认 plan）：玩家档案、时长、世界、会话、击杀、昵称、扩展资料
 *   - BlockJournal 主库（QQBOT_BJ_DB，默认 postracker）：南瓜币历史/明细、皮肤记录
 *   - data/join-times.json：真实首次进服时间快照（快照优先，Plan registered 兜底）
 *
 * 全部 SELECT，不写 Plan / postracker 任何表；主库不可用时对应区块优雅降级。
 */
import * as fs from 'node:fs';
import * as path from 'node:path';
import * as crypto from 'node:crypto';
import dotenv from 'dotenv';
import { err, listSkinsWall, ok, requireUuidAndMe } from './api';
import type { BjApiResult } from './api';
import { getBalanceHistory, getBalanceLedger, getServerBalanceHistory, searchPlayersByName } from './balance';
import { UUID_RE, bjAdminUuids, isBjAdminUuid, normUuid } from './common';
import { lookupJoin } from './joinsnapshot';
import { getJoinOverview } from './overview';
import { getAllPlayers, getPlayerProfile } from './players';
import { getSkin, getSkinVersions, getSkinVersionsByPk } from './skins';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });

export async function handleBjPlayersApi(
  method: string, pathname: string, query: URLSearchParams, body: Record<string, any> = {},
): Promise<BjApiResult | null> {
  if (method === 'POST' && pathname === '/api/visitor/track') return ok({ ok: true });
  if (method === 'GET' && pathname === '/api/admin/me') {
    return ok({ loggedIn: true, username: 'admin', adminUuid: bjAdminUuids()[0] || '' });
  }
  if (method === 'GET' && pathname === '/api/admin/check-uuid') {
    return ok({ admin: isBjAdminUuid(String(query.get('uuid') || '')) });
  }
  if (method === 'GET' && pathname === '/api/admin/players/search') {
    const name = String(query.get('name') || '').trim();
    const me = String(query.get('me') || query.get('uuid') || '').trim();
    if (!name) return ok({ players: [] });
    if (me && !isBjAdminUuid(me)) return err(403, '只有管理员可以反查 UUID');
    return ok({ players: await searchPlayersByName(name, 50), mode: 'plan' });
  }

  if (method === 'GET' && pathname === '/api/players/names') {
    const raw = Number(query.get('limit'));
    const limit = Number.isFinite(raw) ? Math.min(200, Math.max(1, Math.floor(raw))) : 110;
    const all = await getAllPlayers();
    const named = all.filter((p) => p.name && !/^\s*$/.test(p.name))
      .map((p) => ({ name: p.name, minutes: Math.round(p.totalPlayMs / 60000), sessions: p.sessionCount }))
      .sort((a, b) => b.minutes - a.minutes);
    return ok({ players: named.slice(0, limit), total: all.length, cached: true });
  }
  if (method === 'GET' && pathname === '/api/players/ranking') {
    const raw = Number(query.get('limit'));
    const limit = Number.isFinite(raw) ? Math.min(50, Math.max(1, Math.floor(raw))) : 8;
    const named = (await getAllPlayers()).filter((p) => p.name && !/^\s*$/.test(p.name));
    const balance = named.map((p) => ({ name: p.name, value: Math.round(p.balance) }))
      .sort((a, b) => b.value - a.value).slice(0, limit);
    const playtime = named.map((p) => ({ name: p.name, value: Math.round(p.totalPlayMs / 60000) }))
      .sort((a, b) => b.value - a.value).slice(0, limit);
    return ok({ balance, playtime, cached: true });
  }
  if (method === 'GET' && pathname === '/api/players/list') {
    const me = String(query.get('me') || '').trim().toLowerCase();
    if (!me) return err(403, '请先在页面输入你的 UUID');
    if (!isBjAdminUuid(me)) return err(403, '只有管理员可以查看全部玩家');
    const list = await getAllPlayers();
    return ok({
      players: list.map((p) => {
        const hit = lookupJoin(p.uuid, p.name);
        return { ...p, joinFirst: hit?.first || p.registered || 0, joinRank: hit?.rank ?? null, joinSource: hit ? 'snapshot' : 'plan' };
      }),
    });
  }
  if (method === 'GET' && pathname === '/api/players/server-balance-history') {
    return ok({ series: await getServerBalanceHistory({ days: 365, maxPoints: 240 }) });
  }
  if (method === 'GET' && pathname === '/api/players/balance-history') {
    const deny = requireUuidAndMe(query.get('uuid'), query.get('me'));
    if (deny) return deny;
    return ok({ history: await getBalanceHistory(normUuid(query.get('uuid'))) });
  }
  if (method === 'GET' && pathname === '/api/players/balance-ledger') {
    const deny = requireUuidAndMe(query.get('uuid'), query.get('me'));
    if (deny) return deny;
    const raw = Number(query.get('limit'));
    return ok(await getBalanceLedger(normUuid(query.get('uuid')), Number.isFinite(raw) ? raw : 200));
  }
  if (method === 'GET' && pathname === '/api/players') {
    const uuid = String(query.get('uuid') || '').trim();
    const me = String(query.get('me') || '').trim();
    if (!UUID_RE.test(uuid)) return err(400, 'UUID 格式不正确');
    const deny = requireUuidAndMe(uuid, me);
    if (deny) return deny;
    const profile = await getPlayerProfile(uuid);
    if (!profile) return err(404, '该 UUID 在 Plan 中没有记录');
    const hit = lookupJoin(uuid, profile.name);
    const join = hit
      ? { first: hit.first, rank: hit.rank, source: 'snapshot' }
      : { first: profile.firstJoin || profile.registered || 0, rank: null, source: 'plan' };
    return ok({ profile, join });
  }

  if (method === 'GET' && pathname === '/api/skins') return ok(await listSkinsWall());
  if (method === 'GET' && pathname === '/api/join/overview') {
    const o = await getJoinOverview();
    return o ? ok(o) : err(503, '加入时间快照未部署');
  }
  if (method === 'GET' && pathname === '/api/join/stats') {
    const o = await getJoinOverview();
    if (!o) return err(503, '加入时间快照未部署');
    return ok({
      openedAt: o.openedAt, serverDays: o.serverDays, totalPlayers: o.totalPlayers,
      snapshotReal: o.stats.totalReal, liveNew: o.liveNew, thisMonth: o.thisMonth,
      monthLabel: o.monthLabel, active30: o.stats.active30, core: o.stats.core,
      totalHours: o.stats.totalHours,
    });
  }
  if (method === 'GET' && pathname === '/api/skins/history') {
    return ok({ versions: await getSkinVersionsByPk(String(query.get('key') || ''), 30) });
  }
  if (method === 'GET' && pathname === '/api/skins/mine') {
    const me = normUuid(query.get('me'));
    if (!me) return err(403, '请先在页面输入你的 UUID');
    return ok({ skin: await getSkin(me, '') });
  }
  const skinHist = /^\/api\/skins\/([0-9a-fA-F-]{36})\/history$/.exec(pathname);
  if (method === 'GET' && skinHist) {
    const target = normUuid(skinHist[1]);
    const deny = requireUuidAndMe(target, query.get('me'));
    if (deny) return deny;
    return ok({ versions: await getSkinVersions(target, 30) });
  }
  const skinOne = /^\/api\/skins\/([0-9a-fA-F-]{36})$/.exec(pathname);
  if (method === 'GET' && skinOne) {
    const target = normUuid(skinOne[1]);
    const deny = requireUuidAndMe(target, query.get('me'));
    if (deny) return deny;
    return ok({ skin: await getSkin(target, String(query.get('name') || '')) });
  }
  return null;
}



