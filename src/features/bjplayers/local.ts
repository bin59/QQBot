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

/* ---------------- BlockJournal 现成数据自动发现 ----------------
 * 线上 QQBot 与 BlockJournal 通常同机部署（默认 /opt/blockjournal），
 * 这里自动读取 BJ 的 .env.cloud/.env、server/uploads/skins 与 server/data/join-times.json，
 * 免去在 QQBot 的 .env 里重复配置数据库、拷皮肤文件。显式 QQBOT_BJ_* 仍然优先。 */
export function bjHomeDirs(): string[] {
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
export function getPlanPool(): Pool {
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
export function getBjPool(): Pool {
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
export async function rows(pool: Pool, sql: string, args: unknown[] = []): Promise<RowDataPacket[]> {
  try {
    const [rs] = await pool.query(sql, args);
    return rs as RowDataPacket[];
  } catch (e: any) {
    if (process.env.QQBOT_BJ_DEBUG) console.error('[bjplayers]', e?.message || e, sql.slice(0, 200));
    return [];
  }
}
export async function row(pool: Pool, sql: string, args: unknown[] = []): Promise<RowDataPacket | undefined> {
  const list = await rows(pool, sql, args);
  return list[0];
}
export async function scalar<T>(pool: Pool, sql: string, args: unknown[] = []): Promise<T | undefined> {
  const r = await row(pool, sql, args);
  return r ? (Object.values(r)[0] as T) : undefined;
}


