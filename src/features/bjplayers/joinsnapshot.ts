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
import { num } from './common';
import { bjHomeDirs } from './local';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });

/* ---------------- 加入时间快照 ---------------- */
interface JoinHit { first: number; rank: number | null; name: string; source: 'snapshot' }
let joinByUuid: Map<string, JoinHit> | null = null;
let joinByName: Map<string, JoinHit> | null = null;
export function joinSnapshotCandidates(): string[] {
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



