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
import { num, parseComponent, toMs } from './common';
import { getPlanPool, row, rows, scalar } from './local';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });

/* ---------------- 全量玩家列表（原 BlockJournal SQL，带 15s 缓存） ---------------- */
export interface PlayerListEntry {
  uuid: string; name: string; registered: number; opped: boolean; banned: boolean;
  timesKicked: number; totalPlayMs: number; sessionCount: number; afkMs: number;
  mobKills: number; deaths: number; lastSeen: number; balance: number;
  joinFirst?: number; joinRank?: number | null; joinSource?: 'snapshot' | 'plan';
}
let allCache: { at: number; data: PlayerListEntry[] } | null = null;
async function loadAllPlayers(): Promise<PlayerListEntry[]> {
  const list = await rows(getPlanPool(),
    `SELECT u.uuid, u.name, u.registered, u.times_kicked,
            (SELECT MAX(i.opped) FROM plan_user_info i WHERE i.user_id = u.id) AS opped,
            (SELECT MAX(i.banned) FROM plan_user_info i WHERE i.user_id = u.id) AS banned,
            COALESCE(SUM(CASE WHEN s.session_end > 100000000000
                              THEN s.session_end - s.session_start
                              ELSE (s.session_end - s.session_start) * 1000 END), 0) AS play_ms,
            COUNT(s.id) AS sessions,
            COALESCE(SUM(s.afk_time), 0) AS afk_ms,
            COALESCE(SUM(s.mob_kills), 0) AS mobkills,
            COALESCE(SUM(s.deaths), 0) AS deaths,
            COALESCE(MAX(s.session_end), 0) AS last_seen,
            COALESCE(MAX(bal.balance), 0) AS balance
     FROM plan_users u LEFT JOIN plan_sessions s ON s.user_id = u.id
     LEFT JOIN (
        SELECT x.uuid AS uuid, x.balance AS balance FROM (
          SELECT v.uuid AS uuid,
            COALESCE(CASE
              WHEN v.double_value IS NOT NULL THEN v.double_value
              WHEN v.long_value IS NOT NULL THEN v.long_value
              WHEN v.string_value REGEXP '^[0-9]+[.]?[0-9]*$' THEN CAST(v.string_value AS DECIMAL(20,2))
              ELSE 0 END, 0) AS balance,
            ROW_NUMBER() OVER (
              PARTITION BY v.uuid
              ORDER BY CASE WHEN pl.name = 'EssentialsEco' THEN 0 ELSE 1 END, pr.id DESC
            ) AS rn
          FROM plan_extension_user_values v
          INNER JOIN plan_extension_providers pr ON pr.id = v.provider_id
          LEFT JOIN plan_extension_plugins pl ON pl.id = pr.plugin_id
          WHERE lower(pr.name) = 'balance'
        ) x WHERE x.rn = 1
     ) bal ON bal.uuid = u.uuid
     GROUP BY u.id, u.uuid, u.name, u.registered, u.times_kicked
     ORDER BY last_seen DESC, u.name ASC`);
  return list.map((u) => ({
    uuid: String(u.uuid || ''), name: String(u.name || ''),
    registered: toMs(u.registered), opped: Boolean(u.opped), banned: Boolean(u.banned),
    timesKicked: num(u.times_kicked), totalPlayMs: num(u.play_ms), sessionCount: num(u.sessions),
    afkMs: num(u.afk_ms), mobKills: num(u.mobkills), deaths: num(u.deaths),
    lastSeen: toMs(u.last_seen), balance: num(u.balance),
  }));
}
export async function getAllPlayers(): Promise<PlayerListEntry[]> {
  if (allCache && Date.now() - allCache.at < 15_000) return allCache.data;
  const data = await loadAllPlayers();
  allCache = { at: Date.now(), data };
  return data;
}

/* ---------------- 玩家档案（原 BlockJournal SQL，10s 缓存） ---------------- */
export interface PlayerProfile {
  uuid: string; name: string; registered: number; opped: boolean; banned: boolean;
  timesKicked: number; totalPlayMs: number; sessionCount: number; afkMs: number;
  mobKills: number; deaths: number; firstJoin: number; lastSeen: number;
  avgSessionMs: number; avgPing: number | null;
  worlds: Array<{ key: string; name: string; survivalMs: number; creativeMs: number; adventureMs: number; spectatorMs: number; totalMs: number }>;
  worldTotalMs: number; extension: Record<string, string | boolean | null>; groups: string[];
  nicknames: Array<{ nickname: string; lastUsed: number }>;
  kills: Array<{ weapon: string; victimUuid: string; victimName: string; date: number }>;
  sessions: Array<{ start: number; end: number; durationMs: number; afkMs: number; mobKills: number; deaths: number }>;
}
const profileCache = new Map<string, { at: number; data: PlayerProfile | null }>();
export async function getPlayerProfile(uuid: string): Promise<PlayerProfile | null> {
  const key = uuid.toLowerCase();
  const hit = profileCache.get(key);
  if (hit && Date.now() - hit.at < 10_000) return hit.data;
  const p = getPlanPool();
  const user = await row(p, 'SELECT uuid, id, name, registered, times_kicked FROM plan_users WHERE lower(uuid) = lower(?)', [key]);
  if (!user) { profileCache.set(key, { at: Date.now(), data: null }); return null; }
  const uid = num(user.id);
  const info = await row(p, 'SELECT opped, banned FROM plan_user_info WHERE user_id = ? ORDER BY server_id LIMIT 1', [uid]);
  const agg = await row(p,
    `SELECT COUNT(*) AS sessions,
            COALESCE(SUM(CASE WHEN session_end > 100000000000
                              THEN session_end - session_start
                              ELSE (session_end - session_start) * 1000 END), 0) AS play_ms,
            COALESCE(SUM(afk_time), 0) AS afk_ms,
            COALESCE(SUM(mob_kills), 0) AS mobkills,
            COALESCE(SUM(deaths), 0) AS deaths,
            COALESCE(MIN(session_start), 0) AS first_join,
            COALESCE(MAX(session_end), 0) AS last_seen
     FROM plan_sessions WHERE user_id = ?`, [uid]);
  const recentSessions = (await rows(p,
    `SELECT session_start, session_end, afk_time, mob_kills, deaths
     FROM plan_sessions WHERE user_id = ? ORDER BY session_start DESC LIMIT 12`, [uid])).map((s) => ({
    start: num(s.session_start), end: num(s.session_end),
    durationMs: Math.max(0, num(s.session_end) - num(s.session_start)),
    afkMs: num(s.afk_time), mobKills: num(s.mob_kills), deaths: num(s.deaths),
  }));
  const worldRows = await rows(p,
    `SELECT w.world_name AS world_name,
            COALESCE(SUM(wt.survival_time), 0) AS survival,
            COALESCE(SUM(wt.creative_time), 0) AS creative,
            COALESCE(SUM(wt.adventure_time), 0) AS adventure,
            COALESCE(SUM(wt.spectator_time), 0) AS spectator
     FROM plan_world_times wt JOIN plan_worlds w ON w.id = wt.world_id
     WHERE wt.user_id = ? GROUP BY w.world_name`, [uid]);
  const worlds = worldRows.map((w) => ({
    key: String(w.world_name || ''), name: String(w.world_name || ''),
    survivalMs: num(w.survival), creativeMs: num(w.creative),
    adventureMs: num(w.adventure), spectatorMs: num(w.spectator),
    totalMs: num(w.survival) + num(w.creative) + num(w.adventure) + num(w.spectator),
  })).sort((a, b) => b.totalMs - a.totalMs);
  const extRows = await rows(p,
    `SELECT pr.name AS \`key\`, v.string_value AS s, v.long_value AS l, v.double_value AS d,
            v.percentage_value AS p, v.boolean_value AS b, v.component_value AS c, v.group_value AS g
     FROM plan_extension_user_values v LEFT JOIN plan_extension_providers pr ON pr.id = v.provider_id
     LEFT JOIN plan_extension_plugins pl ON pl.id = pr.plugin_id
     WHERE lower(v.uuid) = lower(?)
     ORDER BY CASE WHEN pr.name = 'balance' AND pl.name <> 'EssentialsEco' THEN 0 ELSE 1 END, v.id`, [key]);
  const ext: Record<string, string | boolean | null> = {};
  for (const r of extRows) {
    if (!r.key) continue;
    if (r.b !== null && r.b !== undefined) ext[String(r.key)] = Boolean(r.b);
    else if (r.s !== null && r.s !== undefined) ext[String(r.key)] = String(r.s);
    else if (r.c !== null && r.c !== undefined) {
      const text = parseComponent(String(r.c));
      if (text !== null) ext[String(r.key)] = text;
    } else if (r.g !== null && r.g !== undefined) ext[String(r.key)] = String(r.g);
    else if (r.d !== null && r.d !== undefined) ext[String(r.key)] = String(r.d);
    else if (r.p !== null && r.p !== undefined) ext[String(r.key)] = `${Math.round(num(r.p) * 100) / 100}%`;
    else if (r.l !== null && r.l !== undefined) ext[String(r.key)] = String(r.l);
  }
  const groups = (await rows(p,
    `SELECT DISTINCT group_name FROM plan_extension_groups
     WHERE lower(uuid) = lower(?) AND group_name IS NOT NULL AND group_name <> ''`, [key]))
    .map((g) => String(g.group_name));
  const nicknames = (await rows(p,
    'SELECT nickname, last_used FROM plan_nicknames WHERE lower(uuid) = lower(?) ORDER BY last_used DESC LIMIT 8', [key]))
    .map((n) => ({ nickname: String(n.nickname), lastUsed: num(n.last_used) }));
  const killRows = await rows(p,
    `SELECT weapon, victim_uuid, date FROM plan_kills
     WHERE lower(killer_uuid) = lower(?) ORDER BY date DESC LIMIT 8`, [key]);
  let kills: PlayerProfile['kills'] = [];
  if (killRows.length) {
    const names = new Map<string, string>();
    for (const u of await rows(p,
      `SELECT uuid, name FROM plan_users WHERE lower(uuid) IN (${killRows.map(() => 'lower(?)').join(',')})`,
      killRows.map((k) => String(k.victim_uuid)))) {
      names.set(String(u.uuid).toLowerCase(), String(u.name || ''));
    }
    kills = killRows.map((k) => ({
      weapon: String(k.weapon || ''), victimUuid: String(k.victim_uuid || ''),
      victimName: names.get(String(k.victim_uuid).toLowerCase()) || '', date: num(k.date),
    }));
  }
  const ping = await scalar<number>(p,
    'SELECT AVG(avg_ping) AS v FROM (SELECT avg_ping FROM plan_ping WHERE user_id = ? ORDER BY date DESC LIMIT 20) t', [uid]);
  const registered = toMs(user.registered);
  const profile: PlayerProfile = {
    uuid: String(user.uuid || key), name: String(user.name || ''), registered,
    opped: Boolean(info?.opped), banned: Boolean(info?.banned), timesKicked: num(user.times_kicked),
    totalPlayMs: num(agg?.play_ms), sessionCount: num(agg?.sessions), afkMs: num(agg?.afk_ms),
    mobKills: num(agg?.mobkills), deaths: num(agg?.deaths),
    firstJoin: toMs(agg?.first_join) || registered, lastSeen: toMs(agg?.last_seen),
    avgSessionMs: agg?.sessions ? Math.round(num(agg.play_ms) / num(agg.sessions)) : 0,
    avgPing: ping == null ? null : Math.round(num(ping) * 10) / 10,
    worlds, worldTotalMs: worlds.reduce((s, w) => s + w.totalMs, 0),
    extension: ext, groups, nicknames, kills, sessions: recentSessions,
  };
  profileCache.set(key, { at: Date.now(), data: profile });
  return profile;
}



