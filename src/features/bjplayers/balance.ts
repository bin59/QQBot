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
import { BALANCE_HISTORY_TABLE, BALANCE_LEDGER_TABLE, num, toMs } from './common';
import { getBjPool, getPlanPool, rows } from './local';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });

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



