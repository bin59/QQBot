/**
 * 群友档案 ·「一键获取群成员」的两条路：
 *   1) 首选官方 `GET /v2/groups/{group_openid}/members`（bot.syncRoster）—— 对齐名单：新人补档、
 *      官方没有的标「已退出」、名字变了记变更历史。
 *      但这个接口是 QQ 开放平台的**白名单能力**，没开通的应用会报
 *      `40012010 应用无接口访问权限`（也有 `11253` 这类），整群都拉不到。
 *   2) 官方没权限时，改用 **Q群管家（qun.qq.com）** 的成员名单顶替：贴一次 qun.qq.com 的 Cookie，
 *      按群号分页拉全员并并进档案（QQ 号 / 群名片 / 入群时间 / 群内最后发言 / 身份，同样记变更历史）。
 *
 * 本文件负责第 2 条路的批量拉取；Cookie 只在请求里用一次，不落库（和「从 Q群 导入」一样）。
 */
import type { BotDatabase } from '../db';
import { fetchQunMembers, PAGE_SIZE, type QunFetch } from '../qun';

/** 官方群成员接口「没权限」的报错：40012010 应用无接口访问权限 / 11253 需白名单 / 无权限… */
export function isOfficialMembersDenied(message: string): boolean {
  return /40012010|11253|无接口访问权限|无接口权限|无权限|permission|not allowed|unauthorized/i.test(String(message ?? ''));
}

export interface QunMembersPullResult {
  /** 实际走的通道 */
  via: 'qun';
  /** 拉到的成员条数（去重后） */
  fetched: number;
  added: number;
  /** 补全/更新过资料的人数（群名片、QQ 号、入群时间、最后发言、身份等） */
  updated: number;
  claimed: number;
  rejoined: number;
  /** 标记成已退出的人数（只有完整拿到名单的对账才标） */
  left: number;
  groups: number;
  succeeded: string[];
  failed: Array<{ groupOpenid: string; error: string }>;
}

/**
 * 用 Q群管家的名单批量并进档案。
 * @param groups 目标群 OpenID 列表（群号从 db.getGroups() 的 groupCode 取；没记群号的群会进 failed）
 * @param cookie qun.qq.com 的 Cookie 整行（或 cURL 文本，parseCookieInput 会认）
 */
export async function pullMembersViaQun(
  db: BotDatabase,
  options: {
    groups: string[];
    cookie: string;
    /** 粘的是浏览器「Copy as cURL」整段时传这里（原样重放，最不容易被风控） */
    curl?: string;
    max?: number;
    markLeft?: boolean;
    fetchImpl?: QunFetch;
  },
): Promise<QunMembersPullResult> {
  const out: QunMembersPullResult = {
    via: 'qun', fetched: 0, added: 0, updated: 0, claimed: 0, rejoined: 0, left: 0,
    groups: options.groups.length, succeeded: [], failed: [],
  };
  if (options.groups.length === 0) return out;

  const groups = typeof db.getGroups === 'function' ? await db.getGroups().catch(() => []) : [];
  const codeOf = new Map<string, string>();
  for (const group of groups || []) codeOf.set(group.groupOpenid, String(group.groupCode ?? '').trim());

  for (const groupOpenid of options.groups) {
    const groupCode = codeOf.get(groupOpenid) ?? '';
    if (!groupCode) {
      out.failed.push({ groupOpenid, error: '这个群还没记群号：在「从 Q群 导入」里填一次群号（qun.qq.com 地址 #gid= 后面那串）' });
      continue;
    }
    try {
      const pulled = await fetchQunMembers({
        groupCode,
        cookie: options.cookie,
        curl: options.curl,
        pageSize: PAGE_SIZE,
        max: options.max ?? 5000,
        fetchImpl: options.fetchImpl,
      });
      const complete = pulled.members.length >= pulled.total;
      const result = await db.importQunMembers({
        groupOpenid,
        groupCode: pulled.groupCode || groupCode,
        rows: pulled.members,
        markLeft: options.markLeft !== false && complete,
      });
      out.fetched += pulled.members.length;
      out.added += result.added;
      out.updated += result.updated;
      out.claimed += result.claimed;
      out.rejoined += result.rejoined;
      out.left += result.left;
      out.succeeded.push(groupOpenid);
    } catch (error) {
      out.failed.push({ groupOpenid, error: error instanceof Error ? error.message : String(error) });
    }
  }
  return out;
}