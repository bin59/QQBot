import type { QunMember } from './types';

function toTime(value: unknown): string | null {
  const raw = String(value ?? '').trim();
  if (!raw) return null;
  const num = Number(raw);
  let date: Date;
  if (Number.isFinite(num) && num > 0) {
    date = new Date(num > 1e12 ? num : num * 1000);
  } else {
    // 粘贴进来的表格多半是 '2024-03-01 12:00:00' / '2024/3/1 12:00'
    const normalized = raw.replace(/\./g, '-').replace(/\//g, '-');
    date = new Date(normalized);
    if (Number.isNaN(date.getTime())) return null;
  }
  if (Number.isNaN(date.getTime())) return null;
  const pad = (n: number): string => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ` +
    `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

/** 把接口 / 粘贴的任意一行归一成 QunMember；没有 QQ 号就返回 null。 */
export function normalizeQunMember(raw: Record<string, unknown>): QunMember | null {
  if (!raw || typeof raw !== 'object') return null;
  const pick = (...keys: string[]): unknown => {
    for (const key of keys) {
      if (raw[key] !== undefined && raw[key] !== null && raw[key] !== '') return raw[key];
    }
    return '';
  };
  const uin = String(pick('uin', 'qq', 'QQ', 'QQ号', 'qq号', 'uin_str')).trim().replace(/^o/, '');
  if (!/^\d{4,12}$/.test(uin)) return null;
  const roleRaw = pick('role', '身份', '角色');
  const role = /群主|owner/i.test(String(roleRaw)) ? 2
    : /管理|admin/i.test(String(roleRaw)) ? 1
      : Number.isFinite(Number(roleRaw)) ? Number(roleRaw) : 0;
  const level = Number(pick('level', '群等级', 'lvl'));
  const points = Number(pick('point', 'points', '积分', '群积分'));
  return {
    uin,
    nickname: String(pick('nick', 'nickname', 'name', '昵称', 'QQ昵称')).trim().slice(0, 120),
    card: String(pick('card', 'group_name', '群名片', '名片')).trim().slice(0, 120),
    role: role === 2 ? 2 : role === 1 ? 1 : 0,
    joinAt: toTime(pick('join_time', 'jointime', '入群时间', 'joinAt')),
    lastSpeakAt: toTime(pick('last_speak_time', 'lastmsgtime', '最后发言', 'lastSpeakAt')),
    level: Number.isFinite(level) ? Math.max(0, Math.trunc(level)) : 0,
    points: Number.isFinite(points) ? Math.max(0, Math.trunc(points)) : 0,
  };
}

export interface QunResponse {
  ec?: number;
  count?: number;
  /** 标准字段；有的版本叫 mems / member_list，也见过包一层 data 的 */
  members?: Array<Record<string, unknown>>;
  mems?: Array<Record<string, unknown>>;
  member_list?: Array<Record<string, unknown>>;
  data?: { count?: number; members?: Array<Record<string, unknown>> };
  errmsg?: string;
  msg?: string;
  [key: string]: unknown;
}

/** 解析一次接口返回：统一成 { ec, total, members, error }。 */
export interface QunPage {
  ec: number;
  total: number;
  members: QunMember[];
  error: string;
  /** 诊断：接口到底回了什么（ec / count / 有哪些 key）。排「拉取全是 0」用 */
  debug: string;
}

/** 把接口原文缩成一句人话：ec=0 count=0 keys=[…] body={…} */
export function describeQunPayload(payload: unknown, bodyText = ''): string {
  const data = (payload ?? {}) as QunResponse;
  const nested = (data.data ?? {}) as Record<string, unknown>;
  const rows = Array.isArray(data.members) ? data.members
    : Array.isArray(data.mems) ? data.mems
      : Array.isArray(data.member_list) ? data.member_list
        : Array.isArray(nested.members) ? nested.members as Array<Record<string, unknown>>
          : [];
  const keys = Object.keys(data).slice(0, 12).join(',');
  const head = `ec=${Number(data.ec ?? 0)} count=${Number(data.count ?? nested.count ?? 0)} 成员=${rows.length} keys=[${keys}]`;
  const body = String(bodyText || '').replace(/\s+/g, ' ').slice(0, 300);
  return body ? `${head} body=${body}` : head;
}

export function parseQunResponse(payload: unknown, bodyText = ''): QunPage {
  const data = (payload ?? {}) as QunResponse;
  const nested = (data.data ?? {}) as { count?: number; members?: Array<Record<string, unknown>> };
  const ec = Number(data.ec ?? 0);
  const rows = Array.isArray(data.members) ? data.members
    : Array.isArray(data.mems) ? data.mems
      : Array.isArray(data.member_list) ? data.member_list
        : Array.isArray(nested.members) ? nested.members
          : [];
  const members: QunMember[] = [];
  for (const row of rows) {
    const member = normalizeQunMember(row);
    if (member) members.push(member);
  }
  const rawCount = Number(data.count ?? nested.count ?? (data as { total?: unknown }).total ?? 0);
  const total = Number.isFinite(rawCount) && rawCount > 0 ? rawCount : members.length;
  const error = ec === 0 ? ''
    : ec === 1000 ? 'Cookie 无效或已过期（qq.com 那边认为没登录），重新复制一次'
      : ec === 1001 ? '当前 QQ 没有这个群的管理权限，或者群号填错了'
        : ec === 1002 ? '调用太频繁，等几分钟再试'
          : ec === 4 ? '请求被拒（ec=4）：这份 Cookie 的 skey 和 bkn 对不上，重抄一次整行；还可以把网页请求里的 bkn 填进「bkn（可选）」'
            : `qun 接口返回 ec=${ec}${data.errmsg || data.msg ? `（${data.errmsg || data.msg}）` : ''}`;
  return { ec, total, members, error, debug: describeQunPayload(payload, bodyText) };
}

/**
 * 按群号分页拉全员。
 * bkn 先按去掉 `@` 的 skey 算，失败（ec≠0）再换一种写法重试一次。
 */


