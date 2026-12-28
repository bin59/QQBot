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
import { joinSnapshotCandidates } from './joinsnapshot';
import { getAllPlayers } from './players';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });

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



