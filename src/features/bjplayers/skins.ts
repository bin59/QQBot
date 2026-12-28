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
import { defaultSkinFor, fileToUrl, normUuid, num } from './common';
import { getBjPool, getPlanPool, resolveSkinFile, row, rows } from './local';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });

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



