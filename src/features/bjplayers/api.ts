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
import { UUID_RE, defaultSkinFor, isBjAdminUuid, normUuid, num } from './common';
import { getBjPool, resolveSkinFile, rows } from './local';
import { getAllPlayers } from './players';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });

/* ---------------- 路由分发（与 BlockJournal 前端 api/index.ts 一一对应） ---------------- */
export interface BjApiResult { status: number; data: Record<string, any> }
export function ok(data: Record<string, any>): BjApiResult { return { status: 200, data }; }
export function err(status: number, message: string): BjApiResult { return { status, data: { error: message } }; }
export function requireUuidAndMe(uuid: unknown, me: unknown): BjApiResult | null {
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



