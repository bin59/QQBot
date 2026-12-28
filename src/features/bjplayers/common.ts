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

dotenv.config({ path: path.resolve(process.cwd(), '.env') });

export const UUID_RE = /^[0-9a-fA-F-]{36}$/;
const DEFAULT_STEVE = '/skins/default-steve.png';
const DEFAULT_ALEX = '/skins/default-alex.png';
export const BALANCE_HISTORY_TABLE = 'balance_history';
export const BALANCE_LEDGER_TABLE = 'balance_ledger';

export function num(v: any): number {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}
export function toMs(v: any): number {
  const n = num(v);
  if (!n) return 0;
  return n > 1e11 ? n : n * 1000;
}
export function normUuid(v: unknown): string {
  const s = String(v || '').trim().toLowerCase();
  return UUID_RE.test(s) ? s : '';
}
export function fileToUrl(rel: string): string {
  return '/uploads/' + String(rel || '').split(path.sep).join('/').replace(/^\/+/, '');
}
export function defaultSkinFor(uuid: string) {
  let h = 0;
  for (let i = 0; i < uuid.length; i++) h = (h * 31 + uuid.charCodeAt(i)) | 0;
  const alex = Math.abs(h) % 2 === 0;
  return { uuid, skinUrl: alex ? DEFAULT_ALEX : DEFAULT_STEVE, model: alex ? 'slim' : 'classic', source: 'none' };
}
export function parseComponent(raw: string): string | null {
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



