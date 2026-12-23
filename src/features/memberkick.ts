/**
 * 群友档案 · 批量踢出：按「维度」筛人（最后发言 / 最近活跃 / 入群时间 / 发言数 / 积分 /
 * MC 最后上线 / 是否报名某个活动 …）→ 返回候选人清单，供后台勾选后批量踢。
 *
 * 筛选规则是纯 JS（数据来自 db.listGroupMemberProfiles / listActivitySignups / plan.lastSeenByNames），
 * 不发消息、不写库；真正踢人走 bot.kickGroupMembers（官方 batch_remove_members，单次 ≤20）。
 */
import type { BotDatabase, MemberGroupProfileRow } from '../db';
import type { PlanLookup } from '../plan';

export interface KickCriteria {
  /** 在本群从没发过言（本群发言数 = 0） */
  neverSpoke?: boolean;
  /** 最后发言早于 N 天前（没有发言记录就用最近活跃时间算） */
  lastSpeakDays?: number;
  /** 最近活跃（member_groups.last_seen）早于 N 天前 */
  lastSeenDays?: number;
  /** 入群时间早于 N 天前（Q 群导入才有入群时间；没有的跳过） */
  joinedBeforeDays?: number;
  /** 本群发言数 ≤ N */
  maxMessages?: number;
  /** 签到积分 ≤ N */
  maxPoints?: number;
  /** MC 最后上线早于 N 天前（只筛有 MC 绑定的人；从未上线也算） */
  lastMcOnlineDays?: number;
  /** 报名了 / 没报名某个活动（activityId 必填） */
  activityId?: number;
  activityMode?: 'signed' | 'notSigned';
  /** 默认 true：管理员 / 群主不参与（防误踢） */
  protectAdmins?: boolean;
  /** 默认 false：只筛还在群的人；true 时把已退群 / 已被踢的也算进来 */
  includeLeft?: boolean;
}

export interface KickCandidateRow extends MemberGroupProfileRow {
  /** MC 最后上线时间（epoch ms；null = 没有绑定 / 查不到） */
  lastMcOnline: number | null;
  /** 是否报名了选中的活动（没选活动就是 null） */
  activitySigned: boolean | null;
}

export interface KickActivityOption {
  id: number;
  title: string;
  status: string;
  startAt: string;
}

export interface KickCandidateResult {
  rows: KickCandidateRow[];
  total: number;
  /** 因为「管理员保护」被排除的人数 */
  protectedCount: number;
  activities: KickActivityOption[];
  warnings: string[];
}

/** 'YYYY-MM-DD HH:mm:ss'（东八区本地时间）→ epoch ms；空串 / 非法返回 null。 */
export function parseLocalTime(value: string | null | undefined): number | null {
  const text = String(value ?? '').trim();
  if (!text) return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?/.exec(text);
  if (!match) return null;
  const ms = Date.UTC(
    Number(match[1]), Number(match[2]) - 1, Number(match[3]),
    Number(match[4]) - 8, Number(match[5]), Number(match[6] ?? 0),
  );
  return Number.isFinite(ms) ? ms : null;
}

const DAY_MS = 86_400_000;

function positiveNumber(value: unknown): number {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

function intValue(value: unknown, min: number, max: number): number | null {
  if (value === undefined || value === null || value === '') return null;
  const n = Number(value);
  if (!Number.isFinite(n)) return null;
  const v = Math.trunc(n);
  if (v < min || v > max) return null;
  return v;
}

/** 把后台传来的 JSON 收成合法筛选条件（非法数字按「没填」处理）。 */
export function normalizeKickCriteria(input: Record<string, unknown> | KickCriteria = {}): KickCriteria {
  const raw = input as Record<string, unknown>;
  const activityId = intValue(raw.activityId, 1, 1e9) ?? undefined;
  const mode = raw.activityMode === 'signed' || raw.activityMode === 'notSigned' ? raw.activityMode : undefined;
  return {
    neverSpoke: raw.neverSpoke === true || raw.neverSpoke === 1 || raw.neverSpoke === '1' || raw.neverSpoke === 'true',
    lastSpeakDays: intValue(raw.lastSpeakDays, 1, 3650) ?? undefined,
    lastSeenDays: intValue(raw.lastSeenDays, 1, 3650) ?? undefined,
    joinedBeforeDays: intValue(raw.joinedBeforeDays, 1, 3650) ?? undefined,
    maxMessages: intValue(raw.maxMessages, 0, 1_000_000) ?? undefined,
    maxPoints: intValue(raw.maxPoints, 0, 100_000_000) ?? undefined,
    lastMcOnlineDays: intValue(raw.lastMcOnlineDays, 1, 3650) ?? undefined,
    activityId: activityId && mode ? activityId : undefined,
    activityMode: activityId && mode ? mode : undefined,
    protectAdmins: raw.protectAdmins !== false && raw.protectAdmins !== 0 && raw.protectAdmins !== '0' && raw.protectAdmins !== 'false',
    includeLeft: raw.includeLeft === true || raw.includeLeft === 1 || raw.includeLeft === '1' || raw.includeLeft === 'true',
  };
}

/** 有没有至少填了一个「筛人」条件（没填条件时不能把全群当候选人）。 */
export function hasKickFilter(criteria: KickCriteria): boolean {
  return Boolean(
    criteria.neverSpoke
    || criteria.lastSpeakDays
    || criteria.lastSeenDays
    || criteria.joinedBeforeDays
    || criteria.maxMessages !== undefined
    || criteria.maxPoints !== undefined
    || criteria.lastMcOnlineDays
    || (criteria.activityId && criteria.activityMode),
  );
}

export async function findKickCandidates(
  db: BotDatabase,
  plan: PlanLookup | null | undefined,
  groupOpenid: string,
  criteriaInput: KickCriteria | Record<string, unknown>,
  now = Date.now(),
): Promise<KickCandidateResult> {
  const criteria = normalizeKickCriteria(criteriaInput as Record<string, unknown>);
  const warnings: string[] = [];
  const activities: KickActivityOption[] = [];
  if (typeof db.listActivities === 'function') {
    try {
      const list = await db.listActivities(groupOpenid, [], 30);
      for (const act of list ?? []) {
        activities.push({ id: act.id, title: act.title, status: act.status, startAt: act.startAt });
      }
    } catch {
      // 活动列表拿不到不影响其它维度
    }
  }

  let candidates: MemberGroupProfileRow[] = [];
  if (typeof db.listGroupMemberProfiles === 'function') {
    candidates = await db.listGroupMemberProfiles(groupOpenid);
  }
  const signupSet = new Set<string>();
  if (criteria.activityId && criteria.activityMode) {
    try {
      const signups = await db.listActivitySignups(
        criteria.activityId,
        ['signed', 'present', 'waitlist', 'absent'],
        1000,
      );
      for (const row of signups ?? []) signupSet.add(row.openid);
    } catch {
      warnings.push('活动报名名单读取失败，活动维度已跳过');
    }
  }

  // MC 最后上线（按绑定的角色名批量查 Plan）
  const mcLastSeen = new Map<string, number>();
  let planReady = false;
  if (criteria.lastMcOnlineDays) {
    const names: string[] = [];
    for (const item of candidates) {
      for (const name of String(item.gameNames || '').split(',')) {
        const trimmed = name.trim();
        if (trimmed) names.push(trimmed);
      }
    }
    if (!plan || typeof plan.lastSeenByNames !== 'function') {
      warnings.push('Plan 只读库未连接，MC 最后上线维度已跳过');
    } else if (names.length === 0) {
      planReady = true;
    } else {
      try {
        const map = await plan.lastSeenByNames([...new Set(names)]);
        for (const [name, ms] of Object.entries(map)) mcLastSeen.set(name.trim().toLowerCase(), Number(ms) || 0);
        planReady = true;
      } catch (error) {
        warnings.push(`Plan 查询失败，MC 最后上线维度已跳过：${error instanceof Error ? error.message : String(error)}`);
      }
    }
  }

  const protectAdmins = criteria.protectAdmins !== false;
  const cutoff = (days: number): number => now - days * DAY_MS;
  let protectedCount = 0;
  const rows: KickCandidateRow[] = [];

  for (const item of candidates) {
    if (!criteria.includeLeft && !item.inGroup) continue;
    if (protectAdmins && Number(item.qunRole ?? 0) > 0) {
      protectedCount += 1;
      continue;
    }
    if (criteria.neverSpoke && Number(item.messageCount ?? 0) > 0) continue;
    if (criteria.maxMessages !== undefined && Number(item.messageCount ?? 0) > Number(criteria.maxMessages)) continue;
    if (criteria.maxPoints !== undefined && Number(item.points ?? 0) > Number(criteria.maxPoints)) continue;

    if (criteria.lastSpeakDays) {
      const lastSpeak = parseLocalTime(item.lastSpeakAt) ?? parseLocalTime(item.lastSeen);
      // 从来没说过话的也算「很久没发言」；有记录的必须早于 N 天前
      if (lastSpeak !== null && lastSpeak > cutoff(criteria.lastSpeakDays)) continue;
    }
    if (criteria.lastSeenDays) {
      const lastSeen = parseLocalTime(item.lastSeen);
      if (lastSeen !== null && lastSeen > cutoff(criteria.lastSeenDays)) continue;
    }
    if (criteria.joinedBeforeDays) {
      const joinAt = parseLocalTime(item.joinAt);
      if (joinAt === null) continue; // 没有入群时间的人不纳入（Q 群导入才有）
      if (joinAt > cutoff(criteria.joinedBeforeDays)) continue;
    }
    if (criteria.activityId && criteria.activityMode) {
      const signed = signupSet.has(item.openid);
      if (criteria.activityMode === 'signed' && !signed) continue;
      if (criteria.activityMode === 'notSigned' && signed) continue;
    }

    let lastMcOnline: number | null = null;
    if (criteria.lastMcOnlineDays && planReady) {
      const names = String(item.gameNames || '').split(',').map((name) => name.trim().toLowerCase()).filter(Boolean);
      if (names.length === 0) continue; // 没有 MC 绑定：不算
      let latest = 0;
      for (const name of names) latest = Math.max(latest, mcLastSeen.get(name) ?? 0);
      // 0 = 从没进过服，也算「很久没上线」
      if (latest > 0 && latest > cutoff(criteria.lastMcOnlineDays)) continue;
      lastMcOnline = latest;
    } else if (criteria.lastMcOnlineDays && !planReady) {
      // Plan 不可用：这个维度无法判断 → 跳过（不凭猜测筛人）
      continue;
    }

    rows.push({
      ...item,
      lastMcOnline,
      activitySigned: criteria.activityId && criteria.activityMode ? signupSet.has(item.openid) : null,
    });
  }

  // 最久没来的排最前（按最近活跃升序；空值当最早）
  rows.sort((a, b) => {
    const ta = parseLocalTime(a.lastSeen) ?? 0;
    const tb = parseLocalTime(b.lastSeen) ?? 0;
    return ta - tb;
  });

  return { rows, total: rows.length, protectedCount, activities, warnings };
}