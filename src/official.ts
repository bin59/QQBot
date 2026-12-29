/**
 * 官方 OpenAPI v2 最新增量适配（对照 bot.q.qq.com/wiki/develop/api-v2/changelog.html）。
 *
 * 覆盖 2026-12-11 的「群机器人状态与权限事件」、2026-12-18 的「自动建议 / 事件下线」，
 * 以及相关接口的新字段。这里只放纯函数，方便单测，不碰网络与数据库。
 */
import { asObj } from './types';

/** 20261211 新增的 4 类事件，Intent 都是 GROUP_AND_C2C_EVENT (1<<25)，默认已订阅。 */
export const OFFICIAL_GROUP_EVENTS = [
  'GROUP_BOT_PROACTIVE_MSG_CHANGE',
  'GROUP_BOT_RECV_SCOPE_CHANGE',
  'GROUP_MEMBER_ROLE_CHANGE',
  'GROUP_BOT_PERMISSION_CHANGE',
] as const;

/**
 * 20261218 下线：GROUP_MSG_RECEIVE / GROUP_MSG_REJECT 合并到
 * GROUP_BOT_RECV_SCOPE_CHANGE。老客户端或灰度环境可能仍会下发，继续认但标注清楚。
 */
export const DEPRECATED_GROUP_EVENTS = ['GROUP_MSG_RECEIVE', 'GROUP_MSG_REJECT'] as const;

export const PERMISSION_LABELS: Record<string, string> = {
  remove_member: '移出成员',
  recall_others_message: '撤回他人消息',
  at_all_members: '@全部成员',
};

export const ROLE_LABELS: Record<string, string> = {
  owner: '群主',
  admin: '管理员',
  member: '普通成员',
};

export const RECV_SCOPE_LABELS: Record<string, string> = {
  all: '全部消息',
  only_mention: '仅 @机器人 消息',
  mention_and_context: '@机器人 消息及上下文',
};

function labelOf(map: Record<string, string>, value: unknown): string {
  const key = String(value ?? '');
  return map[key] ?? (key || '未知');
}

function shortOpenid(value: unknown): string {
  const s = String(value ?? '');
  return s ? s.slice(0, 8) + '…' : '未知';
}

/** 权限快照（bot_state.admin_permissions / GROUP_MEMBER_ROLE_CHANGE.admin_permissions）。 */
export function formatPermissions(value: unknown): string {
  const list = Array.isArray(value) ? value : [];
  if (list.length === 0) return '无权限快照';
  return list
    .map((entry: unknown) => {
      const item = asObj(entry);
      const raw = String(item.permission ?? '');
      const authorized = item.group_authorized ?? item.enabled;
      const mark = authorized === undefined ? '' : authorized ? '已授权' : '未授权';
      return `${labelOf(PERMISSION_LABELS, raw)}${mark ? `（${mark}）` : ''}`;
    })
    .join('、');
}

/** 权限变更项（GROUP_BOT_PERMISSION_CHANGE.changes）。 */
export function formatPermissionChanges(value: unknown): string {
  const list = Array.isArray(value) ? value : [];
  if (list.length === 0) return '无权限项变更';
  return list
    .map((entry: unknown) => { const item = asObj(entry); return `${labelOf(PERMISSION_LABELS, item.permission)}${item.enabled ? '开启' : '关闭'}`; })
    .join('、');
}

/**
 * 新事件的人话描述；认不出来返回空串，交给调用方沿用旧逻辑。
 * d 是 payload.d（事件体）。
 */
export function describeOfficialEvent(type: string | undefined, d: Record<string, unknown> = {}): string {
  switch (type) {
    case 'GROUP_BOT_PROACTIVE_MSG_CHANGE': {
      const now = d.allow_proactive_msg === true;
      const before = d.previous_allow_proactive_msg === true;
      return `机器人主动消息开关：${before ? '开' : '关'} → ${now ? '开' : '关'}（操作者 ${shortOpenid(d.op_member_openid)}）`;
    }
    case 'GROUP_BOT_RECV_SCOPE_CHANGE': {
      const now = labelOf(RECV_SCOPE_LABELS, d.recv_msg_setting);
      const before = labelOf(RECV_SCOPE_LABELS, d.previous_recv_msg_setting);
      return `机器人接收消息范围：${before} → ${now}（操作者 ${shortOpenid(d.op_member_openid)}）`;
    }
    case 'GROUP_MEMBER_ROLE_CHANGE': {
      const now = labelOf(ROLE_LABELS, d.member_role);
      const before = labelOf(ROLE_LABELS, d.previous_member_role);
      return `群成员角色变更：${before} → ${now}（${shortOpenid(d.member_openid)}，操作者 ${shortOpenid(d.op_member_openid)}）`;
    }
    case 'GROUP_BOT_PERMISSION_CHANGE':
      return `机器人管理员权限变更：${formatPermissionChanges(d.changes)}（操作者 ${shortOpenid(d.op_member_openid)}）`;
    case 'GROUP_MSG_RECEIVE':
      return '群聊消息接收开启（官方已下线，改由 GROUP_BOT_RECV_SCOPE_CHANGE 下发）';
    case 'GROUP_MSG_REJECT':
      return '群聊消息接收关闭（官方已下线，改由 GROUP_BOT_RECV_SCOPE_CHANGE 下发）';
    default:
      return '';
  }
}

/** 群公告列表（GET /v2/groups/{openid}/announces）的单条展示。 */
export function formatAnnouncement(item: Record<string, unknown>, index: number): string {
  const kind = item?.type === 'instruction' ? '入群须知' : '公告';
  const tag = item?.pinned ? ' [置顶]' : '';
  const who = String(item?.publisher_name ?? '') || shortOpenid(item?.publisher_openid);
  const at = String(item?.publish_time ?? '').replace('T', ' ').slice(0, 16);
  const read = item?.type === 'instruction' ? '' : ` · ${Number(item?.read_count ?? 0)} 人已读`;
  const images = Array.isArray(item?.images) && item.images.length ? ` · ${item.images.length} 张图` : '';
  const content = String(item?.content ?? '').replace(/\s+/g, ' ').trim();
  return `${index + 1}. [${kind}]${tag} ${content}${read}${images}\n   ${who} · ${at}`;
}

/** 用户基本信息（GET /v2/users/{openid}/info）的展示。 */
export function formatUserInfo(value: Record<string, unknown>): string {
  const name = String(value?.username ?? '') || '未知昵称';
  const proactive = value?.allow_proactive_msg === true ? '接收主动推送' : '不接收主动推送';
  const union = value?.union_openid ? ` · union ${shortOpenid(value.union_openid)}` : '';
  const avatar = String(value?.avatar ?? '').trim();
  const avatarLine = avatar ? ` · 头像 ${avatar}` : '';
  return `${name} · ${proactive}${union}${avatarLine}`;
}

/** 群资料 / 机器人状态：把 20261211 新增字段并成一段人话。 */
export function formatGroupState(info: Record<string, unknown>, state: Record<string, unknown>): string {
  const lines = [
    `群名：${String(info?.group_name ?? info?.name ?? '') || '接口未返回'}`,
    `群主：${info?.owner_openid ? shortOpenid(info.owner_openid) : '接口未返回'}` +
      (info?.owner_union_openid ? `（union ${shortOpenid(info.owner_union_openid)}）` : ''),
  ];
  if (info?.union_group_openid) lines.push(`群统一标识：${shortOpenid(info.union_group_openid)}`);
  if (state?.admin_permissions !== undefined) {
    lines.push(`管理员权限：${formatPermissions(state.admin_permissions)}`);
  }
  for (const [key, text] of [
    ['allow_proactive_msg', '主动消息'],
    ['recv_msg_setting', '接收范围'],
  ] as const) {
    if (state?.[key] !== undefined) {
      const value = key === 'recv_msg_setting'
        ? labelOf(RECV_SCOPE_LABELS, state[key])
        : state[key] ? '允许' : '关闭';
      lines.push(`${text}：${value}`);
    }
  }
  return lines.join('\n');
}

/** 20261218 自动建议：单聊文本 / Markdown 可用，最多 3 条，每条最多 20 个汉字且不能为空。 */
export interface SuggestPrompt {
  text: string;
}

export function normalizeSuggestPrompt(value: unknown): { items: SuggestPrompt[]; error?: string } {
  if (value === undefined || value === null || value === '') return { items: [] };
  const raw = Array.isArray(value)
    ? value
    : typeof value === 'string'
      ? value.split(/[\n,，、]/).map((s) => ({ text: s }))
      : [];
  if (raw.length === 0) return { items: [] };
  if (raw.length > 3) return { items: [], error: '自动建议最多 3 条' };
  const items: SuggestPrompt[] = [];
  for (const entry of raw) {
    const text = String(
      typeof entry === 'string' ? entry : (entry && typeof entry === 'object' ? asObj(entry).text : ''),
    ).trim();
    if (!text) return { items: [], error: '自动建议不能为空' };
    if (text.length > 20) return { items: [], error: `自动建议每条最多 20 个汉字：${text.slice(0, 10)}…` };
    items.push({ text });
  }
  return { items };
}
