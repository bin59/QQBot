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
import { createPool, type Pool, type RowDataPacket } from 'mysql2/promise';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });

const UUID_RE = /^[0-9a-fA-F-]{36}$/;
const DEFAULT_STEVE = '/skins/default-steve.png';
const DEFAULT_ALEX = '/skins/default-alex.png';
const BALANCE_HISTORY_TABLE = 'balance_history';
const BALANCE_LEDGER_TABLE = 'balance_ledger';

function num(v: any): number {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}
function toMs(v: any): number {
  const n = num(v);
  if (!n) return 0;
  return n > 1e11 ? n : n * 1000;
}
function normUuid(v: unknown): string {
  const s = String(v || '').trim().toLowerCase();
  return UUID_RE.test(s) ? s : '';
}
function fileToUrl(rel: string): string {
  return '/uploads/' + String(rel || '').split(path.sep).join('/').replace(/^\/+/, '');
}
function defaultSkinFor(uuid: string) {
  let h = 0;
  for (let i = 0; i < uuid.length; i++) h = (h * 31 + uuid.charCodeAt(i)) | 0;
  const alex = Math.abs(h) % 2 === 0;
  return { uuid, skinUrl: alex ? DEFAULT_ALEX : DEFAULT_STEVE, model: alex ? 'slim' : 'classic', source: 'none' };
}
function parseComponent(raw: string): string | null {
  if (raw.includes('<Component') || raw.includes('disallowed words')) return null;
  try {
    const v = JSON.parse(raw);
    if (typeof v === 'string') return v === 'None' ? null : v;
    if (v && typeof v === 'object' && typeof v.text === 'string') return v.text.includes('<Component') ? null : v.text;
    return null;
  } catch {
    return raw === 'None' ? null : raw;
  }
}

/** 管理员 UUID 白名单（与 BlockJournal .env 的 ADMIN_UUIDS 一致，可用 QQBOT_BJ_ADMIN_UUIDS 覆盖） */
const DEFAULT_ADMIN_UUIDS = '890ed86d-d169-41c0-a622-73804133bf29';
export function bjAdminUuids(): string[] {
  return (process.env.QQBOT_BJ_ADMIN_UUIDS || DEFAULT_ADMIN_UUIDS)
    .split(/[,，\s]+/).map((x) => x.trim().toLowerCase()).filter(Boolean);
}
export function isBjAdminUuid(uuid: string): boolean {
  const u = normUuid(uuid);
  if (!u) return false;
  return bjAdminUuids().includes(u);
}

/* ---------------- BlockJournal 现成数据自动发现 ----------------
 * 线上 QQBot 与 BlockJournal 通常同机部署（默认 /opt/blockjournal），
 * 这里自动读取 BJ 的 .env.cloud/.env、server/uploads/skins 与 server/data/join-times.json，
 * 免去在 QQBot 的 .env 里重复配置数据库、拷皮肤文件。显式 QQBOT_BJ_* 仍然优先。 */
function bjHomeDirs(): string[] {
  const cwd = process.cwd();
  const list: string[] = [];
  const add = (p: string) => { const r = path.resolve(p); if (r && !list.includes(r)) list.push(r); };
  if (process.env.QQBOT_BJ_HOME) add(process.env.QQBOT_BJ_HOME);
  add(path.resolve(cwd, '..', 'blockjournal'));
  add(path.resolve(cwd, '..', 'BlockJournal'));
  add(path.resolve(cwd, '..', '..', 'blockjournal'));
  add(path.resolve(cwd, '..', '..', 'BlockJournal'));
  for (const p of ['/opt/blockjournal', '/opt/BlockJournal', '/www/wwwroot/blockjournal', '/srv/blockjournal', '/root/blockjournal']) add(p);
  return list;
}
function parseEnvFile(file: string): Record<string, string> {
  const out: Record<string, string> = {};
  try {
    const text = fs.readFileSync(file, 'utf8');
    for (const line of text.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const i = trimmed.indexOf('=');
      if (i <= 0) continue;
      const k = trimmed.slice(0, i).trim();
      let v = trimmed.slice(i + 1).trim();
      if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1);
      if (k) out[k] = v;
    }
  } catch { /* 读不到就算了 */ }
  return out;
}
let bjFileEnvCache: Record<string, string> | null | undefined;
function bjFileEnv(): Record<string, string> {
  if (bjFileEnvCache !== undefined) return bjFileEnvCache || {};
  bjFileEnvCache = null;
  const files: string[] = [];
  if (process.env.QQBOT_BJ_ENV_FILE) files.push(process.env.QQBOT_BJ_ENV_FILE);
  for (const dir of bjHomeDirs()) {
    files.push(path.join(dir, '.env.cloud'), path.join(dir, '.env'));
  }
  for (const file of files) {
    try {
      if (!fs.existsSync(file)) continue;
      const env = parseEnvFile(file);
      if (env.DB_CLOUD_PASSWORD || env.DB_CLOUD_USER || env.DB_LOCAL_PASSWORD || env.DB_LOCAL_USER) {
        bjFileEnvCache = env;
        return env;
      }
    } catch { /* 继续找下一个 */ }
  }
  return {};
}
function bjDbConfig(fallback: { host: string; port: number; user: string; password: string }) {
  const fe = bjFileEnv();
  const useLocal = String(fe.DB_MODE || 'cloud').toLowerCase() === 'local';
  const pfx = useLocal ? 'DB_LOCAL_' : 'DB_CLOUD_';
  const pick = (suffix: string) => fe[pfx + suffix] ?? fe['DB_LOCAL_' + suffix] ?? fe['DB_CLOUD_' + suffix];
  return {
    host: process.env.QQBOT_BJ_DB_HOST || pick('HOST') || fallback.host,
    port: Number(process.env.QQBOT_BJ_DB_PORT || pick('PORT') || fallback.port),
    user: process.env.QQBOT_BJ_DB_USER || pick('USER') || fallback.user,
    password: process.env.QQBOT_BJ_DB_PASSWORD ?? pick('PASSWORD') ?? fallback.password,
    database: process.env.QQBOT_BJ_DB || pick('NAME') || 'postracker',
  };
}

/* ---------------- 连接池（懒建，只读） ---------------- */
let planPool: Pool | null = null;
let bjPool: Pool | null = null;

function dbEnv() {
  return {
    host: process.env.QQBOT_DB_HOST || '127.0.0.1',
    port: Number(process.env.QQBOT_DB_PORT || 3306),
    user: process.env.QQBOT_DB_USER || 'root',
    password: process.env.QQBOT_DB_PASSWORD || '',
  };
}
function getPlanPool(): Pool {
  if (!planPool) {
    const e = dbEnv();
    planPool = createPool({
      host: e.host, port: e.port, user: e.user, password: e.password,
      database: process.env.QQBOT_PLAN_DB || 'plan',
      charset: 'utf8mb4', connectionLimit: 5, waitForConnections: true, connectTimeout: 8000,
    });
  }
  return planPool;
}
function getBjPool(): Pool {
  if (!bjPool) {
    const c = bjDbConfig(dbEnv());
    bjPool = createPool({
      host: c.host, port: c.port, user: c.user, password: c.password,
      database: c.database,
      charset: 'utf8mb4', connectionLimit: 3, waitForConnections: true, connectTimeout: 8000,
    });
  }
  return bjPool;
}

/* 皮肤文件：QQBot 目录与 BlockJournal 现成目录（server/uploads、public）都找 */
function skinSearchRoots(): string[] {
  const cwd = process.cwd();
  const roots: string[] = [];
  const add = (p: string) => { const r = path.resolve(p); if (!roots.includes(r)) roots.push(r); };
  add(path.join(cwd, 'public'));
  add(path.join(cwd, 'server', 'uploads'));
  add(path.join(__dirname, '..', '..', 'public'));
  for (const home of bjHomeDirs()) {
    add(path.join(home, 'server', 'uploads'));
    add(path.join(home, 'public'));
    add(path.join(home, 'dist'));
  }
  return roots;
}
/** 把数据库里的 file（如 skins/<uuid>/<hash>.png）或 URL 相对路径解析成真实磁盘文件 */
export function resolveSkinFile(raw: string): string | null {
  const rel = String(raw || '').replace(/^\/+/, '').replace(/^uploads\//, '');
  if (!rel || rel.includes('..') || rel.includes('\0')) return null;
  const alts = [rel];
  if (rel.startsWith('skins/')) alts.push(rel.slice('skins/'.length));
  for (const root of skinSearchRoots()) {
    for (const a of alts) {
      const p = path.resolve(root, a);
      if (!p.startsWith(root + path.sep) && p !== root) continue;
      try { if (fs.existsSync(p) && fs.statSync(p).isFile()) return p; } catch { /* ignore */ }
    }
  }
  return null;
}
async function rows(pool: Pool, sql: string, args: unknown[] = []): Promise<RowDataPacket[]> {
  try {
    const [rs] = await pool.query(sql, args);
    return rs as RowDataPacket[];
  } catch (e: any) {
    if (process.env.QQBOT_BJ_DEBUG) console.error('[bjplayers]', e?.message || e, sql.slice(0, 200));
    return [];
  }
}
async function row(pool: Pool, sql: string, args: unknown[] = []): Promise<RowDataPacket | undefined> {
  const list = await rows(pool, sql, args);
  return list[0];
}
async function scalar<T>(pool: Pool, sql: string, args: unknown[] = []): Promise<T | undefined> {
  const r = await row(pool, sql, args);
  return r ? (Object.values(r)[0] as T) : undefined;
}

/* ---------------- 加入时间快照 ---------------- */
interface JoinHit { first: number; rank: number | null; name: string; source: 'snapshot' }
let joinByUuid: Map<string, JoinHit> | null = null;
let joinByName: Map<string, JoinHit> | null = null;
function joinSnapshotCandidates(): string[] {
  const list: string[] = [];
  const add = (p: string) => { const r = path.resolve(p); if (!list.includes(r)) list.push(r); };
  if (process.env.QQBOT_BJ_JOIN_FILE) add(process.env.QQBOT_BJ_JOIN_FILE);
  add(path.join(process.cwd(), 'data', 'join-times.json'));
  add(path.join(__dirname, '..', '..', 'data', 'join-times.json'));
  for (const home of bjHomeDirs()) {
    add(path.join(home, 'server', 'data', 'join-times.json'));
    add(path.join(home, 'data', 'join-times.json'));
  }
  return list;
}
function loadJoinSnapshot(): boolean {
  if (joinByUuid) return true;
  const file = joinSnapshotCandidates().find((p) => fs.existsSync(p));
  if (!file) return false;
  try {
    const data = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (!Array.isArray(data?.players) || !data?.players?.length) return false;
    joinByUuid = new Map();
    joinByName = new Map();
    for (const p of data.players) {
      const hit: JoinHit = {
        first: num(p.first), rank: p.rank === null || p.rank === undefined ? null : num(p.rank),
        name: String(p.name || ''), source: 'snapshot',
      };
      for (const u of [p.uuid, ...(p.uuids || [])]) {
        if (u) joinByUuid.set(String(u).toLowerCase(), hit);
      }
      if (p.name) joinByName.set(String(p.name).toLowerCase(), hit);
    }
    return true;
  } catch {
    return false;
  }
}
export function lookupJoin(uuid: string, name?: string): JoinHit | null {
  if (!loadJoinSnapshot()) return null;
  return joinByUuid?.get(String(uuid || '').toLowerCase())
    || (name ? joinByName?.get(String(name).toLowerCase()) : undefined)
    || null;
}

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

/* ---------------- 南瓜币历史 / 明细 / 全服走势（postracker 库） ---------------- */
export interface BalanceLedgerEntry {
  t: number; amount: number; balance: number; type: string; counterpart: string; note: string;
}
export interface BalanceLedgerResult {
  entries: BalanceLedgerEntry[];
  summary: { income: number; expense: number; net: number; trades: number };
  hasData: boolean;
}
export function getBalanceHistory(uuid: string): Promise<Array<{ t: number; balance: number }>> {
  return rows(getBjPool(),
    `SELECT balance, recorded_at FROM \`${BALANCE_HISTORY_TABLE}\` WHERE lower(uuid) = lower(?) ORDER BY recorded_at ASC`,
    [uuid]).then((list) => list.map((r) => ({ t: num(r.recorded_at), balance: num(r.balance) })));
}
export async function getBalanceLedger(uuid: string, limit = 200): Promise<BalanceLedgerResult> {
  const cap = Math.min(Math.max(limit, 1), 500);
  const list = await rows(getBjPool(),
    `SELECT type, amount, balance_after, counterpart, note, recorded_at
     FROM \`${BALANCE_LEDGER_TABLE}\` WHERE lower(uuid) = lower(?)
     ORDER BY recorded_at DESC LIMIT ?`, [uuid, cap]);
  const raw: BalanceLedgerEntry[] = list.map((r) => ({
    t: num(r.recorded_at), amount: Math.round(num(r.amount) * 100) / 100,
    balance: Math.round(num(r.balance_after) * 100) / 100,
    type: ['add', 'subtract', 'set', 'pay', 'system'].includes(String(r.type)) ? String(r.type) : 'system',
    counterpart: String(r.counterpart || ''), note: String(r.note || ''),
  }));
  const folded: BalanceLedgerEntry[] = [];
  for (const e of raw) {
    const last = folded[folded.length - 1];
    if (last && last.balance === e.balance) {
      if (e.type !== 'system' && last.type === 'system') folded[folded.length - 1] = e;
      continue;
    }
    folded.push(e);
  }
  let income = 0, expense = 0, trades = 0;
  for (const e of folded) {
    if (e.amount > 0) income += e.amount;
    else if (e.amount < 0) expense += -e.amount;
    if (e.amount !== 0 && ['pay', 'add', 'subtract'].includes(e.type)) trades += 1;
  }
  return {
    entries: folded,
    summary: {
      income: Math.round(income * 100) / 100,
      expense: Math.round(expense * 100) / 100,
      net: Math.round((income - expense) * 100) / 100,
      trades,
    },
    hasData: folded.length > 0,
  };
}
let serverBalCache: { at: number; data: Array<{ t: number; total: number }> } | null = null;
export async function getServerBalanceHistory(opts: { days?: number; maxPoints?: number } = {}): Promise<Array<{ t: number; total: number }>> {
  const now = Date.now();
  if (serverBalCache && now - serverBalCache.at < 60_000) return serverBalCache.data;
  const days = Math.min(Math.max(opts.days ?? 365, 1), 365);
  const cutoff = now - days * 86400000;
  const maxPoints = opts.maxPoints ?? 240;
  const list = await rows(getBjPool(),
    `SELECT uuid, balance, recorded_at FROM \`${BALANCE_HISTORY_TABLE}\` WHERE recorded_at >= ? ORDER BY recorded_at ASC`,
    [cutoff]);
  if (!list.length) { serverBalCache = { at: now, data: [] }; return []; }
  const finalMap = new Map<string, number>();
  for (const r of list) {
    const u = String(r.uuid || '').toLowerCase(), b = num(r.balance);
    if (u && Number.isFinite(b)) finalMap.set(u, b);
  }
  let total = 0;
  for (const v of finalMap.values()) total += v;
  const last = new Map<string, number>(finalMap);
  const raw: Array<{ t: number; total: number }> = [];
  for (const r of list) {
    const u = String(r.uuid || '').toLowerCase(), b = num(r.balance);
    if (!u || !Number.isFinite(b)) continue;
    total += b - (last.get(u) as number);
    last.set(u, b);
    raw.push({ t: num(r.recorded_at), total });
  }
  const dedup: Array<{ t: number; total: number }> = [];
  for (const p of raw) {
    const prev = dedup[dedup.length - 1];
    if (prev && prev.total === p.total) prev.t = p.t;
    else dedup.push(p);
  }
  let series = dedup;
  if (dedup.length > maxPoints) {
    const step = Math.ceil(dedup.length / maxPoints);
    const sampled: Array<{ t: number; total: number }> = [];
    for (let i = 0; i < dedup.length; i += step) sampled.push(dedup[i]);
    const tail = dedup[dedup.length - 1];
    if (sampled[sampled.length - 1] !== tail) sampled.push(tail);
    series = sampled;
  }
  serverBalCache = { at: now, data: series };
  return series;
}

/* ---------------- 按名字搜索（管理员查 UUID） ---------------- */
export async function searchPlayersByName(keyword: string, limit = 50) {
  const kw = String(keyword || '').trim().toLowerCase();
  if (!kw) return [];
  const like = `%${kw}%`, prefix = `${kw}%`;
  const cap = Math.min(Math.max(Number(limit) || 50, 1), 100);
  const list = await rows(getPlanPool(),
    `SELECT u.uuid, u.name, u.registered,
            COALESCE(MAX(s.session_end), 0) AS last_seen,
            COALESCE(SUM(s.session_end - s.session_start), 0) AS play_ms,
            COUNT(s.id) AS sessions,
            CASE
              WHEN LOWER(u.uuid) = ? OR LOWER(u.uuid) LIKE ? THEN 'uuid'
              WHEN LOWER(u.name) LIKE ? THEN 'name'
              ELSE 'nickname'
            END AS matched_by
     FROM plan_users u
     LEFT JOIN plan_sessions s ON s.user_id = u.id
     WHERE LOWER(u.name) LIKE ?
        OR LOWER(u.uuid) LIKE ?
        OR LOWER(u.uuid) IN (SELECT LOWER(n.uuid) FROM plan_nicknames n WHERE LOWER(n.nickname) LIKE ?)
     GROUP BY u.id, u.uuid, u.name, u.registered
     ORDER BY (LOWER(u.name) = ?) DESC,
              (LOWER(u.name) LIKE ?) DESC,
              last_seen DESC
     LIMIT ${cap}`,
    [kw, like, like, like, like, like, kw, prefix]);
  return list.map((u) => ({
    uuid: String(u.uuid || ''), name: String(u.name || ''),
    registered: toMs(u.registered), lastSeen: toMs(u.last_seen),
    totalPlayMs: num(u.play_ms), sessionCount: num(u.sessions),
    matchedBy: ['name', 'nickname', 'uuid'].includes(String(u.matched_by)) ? String(u.matched_by) : 'name',
  }));
}

/* ---------------- 皮肤（postracker 的 player_skins / skin_history） ---------------- */
export interface SkinVersion { file: string; skinUrl: string; model: string; source: string; capturedAt: number }
export async function getSkinVersions(uuid: string, limit = 30): Promise<SkinVersion[]> {
  const list = await rows(getBjPool(),
    'SELECT file, hash, model, source, captured_at FROM skin_history WHERE uuid = ? ORDER BY captured_at DESC LIMIT ?',
    [normUuid(uuid), Math.max(1, Math.min(60, limit))]);
  return list.map((x) => ({
    file: String(x.file || ''), skinUrl: fileToUrl(String(x.file || '')),
    model: x.model === 'slim' ? 'slim' : 'classic',
    source: ['auto', 'upload', 'bedrock', 'none'].includes(String(x.source)) ? String(x.source) : 'auto',
    capturedAt: num(x.captured_at),
  }));
}
export async function getSkinVersionsByPk(pk: string, limit = 30): Promise<SkinVersion[]> {
  const key = String(pk || '').trim();
  if (!/^[0-9a-f]{8,32}$/i.test(key)) return [];
  const hit = await row(getBjPool(), 'SELECT uuid FROM player_skins WHERE pk = ? LIMIT 1', [key.toLowerCase()]);
  return hit?.uuid ? getSkinVersions(String(hit.uuid), limit) : [];
}
export async function getSkin(uuid: string, name = '') {
  const key = normUuid(uuid);
  if (!key) return defaultSkinFor('');
  const r = await row(getBjPool(),
    'SELECT uuid, name, skin_url, file, model, source FROM player_skins WHERE uuid = ?', [key]);
  if (r && r.source !== 'none') {
    const rawFile = String(r.file || '').replace(/^\/+/, '');
    const localUrl = rawFile && resolveSkinFile(rawFile) ? '/uploads/' + rawFile : '';
    const skinUrl = String(r.skin_url || '') || localUrl;
    if (skinUrl) {
      return {
        uuid: key, name: String(r.name || name), skinUrl,
        model: r.model === 'slim' ? 'slim' : 'classic', source: String(r.source || 'auto'),
      };
    }
  }
  return defaultSkinFor(key);
}
export async function playerExists(uuid: string): Promise<boolean> {
  return Boolean(await row(getPlanPool(), 'SELECT 1 AS ok FROM plan_users WHERE lower(uuid) = lower(?)', [normUuid(uuid)]));
}

/* ---------------- 路由分发（与 BlockJournal 前端 api/index.ts 一一对应） ---------------- */
export interface BjApiResult { status: number; data: Record<string, any> }
function ok(data: Record<string, any>): BjApiResult { return { status: 200, data }; }
function err(status: number, message: string): BjApiResult { return { status, data: { error: message } }; }
function requireUuidAndMe(uuid: unknown, me: unknown): BjApiResult | null {
  if (!UUID_RE.test(String(uuid || '').trim())) return err(400, 'UUID 格式不正确');
  const m = normUuid(me);
  if (!m) return err(403, '请先在页面输入你的 UUID');
  const u = normUuid(uuid);
  if (m !== u && !isBjAdminUuid(m)) return err(403, '只能查看自己的玩家信息');
  return null;
}

/** 皮肤墙公开标识：uuid 的 sha256 前 24 位，不暴露 UUID */
export function publicKey(uuid: string): string {
  return crypto.createHash('sha256').update(String(uuid || '').toLowerCase()).digest('hex').slice(0, 24);
}

/** 全服皮肤墙：与 BlockJournal listSkins 同一口径（Plan 玩家 ∪ player_skins ∪ skin_history） */
export async function listSkinsWall(): Promise<{
  players: Array<{ name: string; skinUrl: string; model: string; source: string; count: number; key: string }>;
  total: number; real: number; pending: number; totalSkins: number;
}> {
  const [all, skinRows, histRows] = await Promise.all([
    getAllPlayers(),
    rows(getBjPool(), 'SELECT uuid, name, skin_url, file, model, source FROM player_skins'),
    rows(getBjPool(), 'SELECT LOWER(uuid) AS uuid, COUNT(*) AS c FROM skin_history GROUP BY LOWER(uuid)').catch(() => []),
  ]);
  const skinMap = new Map<string, any>();
  for (const r of skinRows) {
    const u = String(r.uuid || '').toLowerCase();
    if (u) skinMap.set(u, r);
  }
  const histCount = new Map<string, number>();
  for (const r of histRows) histCount.set(String(r.uuid || ''), num(r.c));

  const out: Array<{ name: string; skinUrl: string; model: string; source: string; count: number; key: string }> = [];
  let pending = 0;
  for (const p of all) {
    const name = String(p.name || '').trim();
    if (!name) continue;
    const uuid = String(p.uuid || '').toLowerCase();
    const row = skinMap.get(uuid);
    const hc = histCount.get(uuid) || 0;
    const rawFile = String(row?.file || '').replace(/^\/+/, '');
    const localUrl = rawFile ? '/uploads/' + rawFile : '';
    const remoteUrl = String(row?.skin_url || '');
    const source = String(row?.source || 'none');
    const hasFile = rawFile ? Boolean(resolveSkinFile(rawFile)) : false;
    const usable = row && source !== 'none' && (hasFile ? localUrl : remoteUrl);
    if (usable) {
      out.push({
        name: String(row?.name || name), skinUrl: hasFile ? localUrl : remoteUrl,
        model: row?.model === 'slim' ? 'slim' : 'classic', source,
        count: 1 + hc, key: publicKey(uuid),
      });
    } else {
      if (!row) pending += 1;
      const d = defaultSkinFor(uuid);
      out.push({ name, skinUrl: d.skinUrl, model: d.model, source: d.source, count: hc, key: publicKey(uuid) });
    }
  }
  const rank = (s: string) => (s === 'upload' ? 0 : s === 'bedrock' ? 1 : s === 'auto' ? 2 : 3);
  out.sort((a, b) => rank(a.source) - rank(b.source) || a.name.localeCompare(b.name));
  return {
    players: out, total: out.length,
    real: out.filter((x) => x.source !== 'none').length,
    pending,
    totalSkins: out.reduce((s, x) => s + (x.count || 0), 0),
  };
}

/* ---------------- 加入时间快照（与 BlockJournal server/data/join-times.json 同一份） ---------------- */
interface JoinSnapshot {
  generatedAt: number; snapshotAt: number; openedAt: number; source: string;
  players: Array<{ uuid: string; uuids: string[]; name: string; first: number; last: number; playHours: number; geo: string; rank: number | null; suspect: string }>;
  monthly: Array<{ month: string; real: number; bots: number; cumulative: number }>;
  hourly: unknown; retention: unknown; cohort: unknown; elders: unknown;
  stats: { totalReal: number; totalAll: number; bots: number; active30: number; core: number; totalHours: number; medianHours: number; bedrock: number; java: number; offline: number };
}
let joinSnapshotCache: JoinSnapshot | null = null;
export function getJoinSnapshot(): JoinSnapshot | null {
  if (joinSnapshotCache) return joinSnapshotCache;
  for (const file of joinSnapshotCandidates()) {
    try {
      if (!fs.existsSync(file)) continue;
      const data = JSON.parse(fs.readFileSync(file, 'utf8'));
      if (Array.isArray(data) || !data?.players) continue;
      joinSnapshotCache = data as JoinSnapshot;
      return joinSnapshotCache;
    } catch { /* 换下一个候选 */ }
  }
  return null;
}
function beijingMonth(ms: number): string {
  return new Date(ms + 8 * 3600_000).toISOString().slice(0, 7);
}
export async function getJoinOverview(): Promise<any | null> {
  const snap = getJoinSnapshot();
  if (!snap) return null;
  const known = new Set<string>();
  for (const p of snap.players) {
    known.add(String(p.uuid).toLowerCase());
    for (const u of p.uuids || []) known.add(String(u).toLowerCase());
    known.add(String(p.name || '').toLowerCase());
  }
  let fresh: Array<{ uuid: string; name: string; registered: number }> = [];
  try {
    fresh = (await getAllPlayers())
      .filter((p) => p.uuid && !known.has(String(p.uuid).toLowerCase()) && !known.has(String(p.name || '').toLowerCase())
        && p.registered > snap.snapshotAt)
      .map((p) => ({ uuid: p.uuid, name: p.name, registered: p.registered || 0 }));
  } catch { /* Plan 挂了不影响历史快照 */ }
  const extra = new Map<string, number>();
  for (const p of fresh) {
    if (!p.registered || p.registered < snap.openedAt) continue;
    const m = beijingMonth(p.registered);
    extra.set(m, (extra.get(m) || 0) + 1);
  }
  const monthly = snap.monthly.map((m) => ({ ...m }));
  for (const [m, n] of extra) {
    const hit = monthly.find((x) => x.month === m);
    if (hit) hit.real += n;
    else monthly.push({ month: m, real: n, bots: 0, cumulative: 0 });
  }
  monthly.sort((a, b) => a.month.localeCompare(b.month));
  let run = 0;
  for (const m of monthly) { run += m.real; m.cumulative = run; }
  const nowMonth = beijingMonth(Date.now());
  const { players: _players, ...pub } = snap;
  return {
    ...pub, monthly, liveNew: fresh.length,
    totalPlayers: snap.stats.totalReal + fresh.length,
    thisMonth: monthly.find((m) => m.month === nowMonth)?.real || 0,
    monthLabel: nowMonth,
    serverDays: Math.max(1, Math.floor((Date.now() - snap.openedAt) / 86400_000) + 1),
    sourceNote: '历史玩家取服务端 firstPlayed，快照之后的新玩家由 Plan 自动补齐',
  };
}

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
