import type { CheckinRow } from './fun';
import type { EventRow, MessageRow, ViolationRow } from './common';
import type { McBindingRow } from './mc';

export interface MemberRow {
  openid: string;
  /** QQ 号：Q 群管家（qun.qq.com）导入才有，官方事件里拿不到，未知就是空串 */
  qqUin: string;
  /** 官方事件自带的 QQ 头像原图 URL（thirdqq.qlogo.cn），空表示未知 */
  avatar: string;
  /** 最近一次说话用的名字（群里是群名片，私聊是 QQ 名字），只作展示兜底 */
  name: string;
  /** 群昵称（群名片）：只从群消息取 */
  groupName: string;
  /** QQ 名字：只从私聊消息取；没私聊过就是空串 */
  c2cName: string;
  scene: string;
  messageCount: number;
  firstSeen: string;
  lastSeen: string;
  /** 以下为档案页聚合字段，均由 LEFT JOIN 补齐，缺数据为 0 / 空串。 */
  points: number;
  streak: number;
  bindingCount: number;
  commandCount: number;
  violationCount: number;
  /** 改名次数（member_names 里的记录条数） */
  nameChanges: number;
  /** 累计花掉的积分（消费不掉级） */
  spentPoints: number;
  /** 累计钓鱼积分（经验只按 20% 计） */
  fishPoints: number;
  /** 总经验：后端算好，列表与档案共用同一套口径 */
  exp: number;
  note: string;
  tagsJson: string;
  favorite: boolean;
  /** 待过几个群（member_groups 里的行数，含已退群） */
  groupCount: number;
  /** 所在群的名字，`|` 分隔，最近活跃的在前（最多 5 个） */
  groupNames: string;
  /** 各群名片的合集（`|` 分隔，带重复）：同一个人在每个群的群名片可能不一样，搜索用 */
  groupCards: string;
  /** 带状态前缀的群清单：`+群名` 在群 / `-群名` 已退群，顺序与 groupIds 一致 */
  groupList: string;
  /** 所在群的 OpenID，`|` 分隔，与 groupNames 一一对应 */
  groupIds: string;
  /** 当前还在的群数量 */
  activeGroups: number;
  /** 已经退出的群数量 */
  leftGroups: number;
  /** 其中有几个群是被踢出去的（thinking 状态里标「已被踢出」） */
  kickedGroups: number;
  /** 最近一次发言（优先 Q 群管家的群内最后发言，没有就用最近活跃） */
  lastSpeakAt: string;
}

/** 群目录：机器人见过的群 + 名字（名字靠官方接口刷新，拿不到就留空用尾号兜底）。 */
export interface GroupRow {
  groupOpenid: string;
  name: string;
  /** 群号（qun.qq.com 的 gid，导入成员时用；不知道就是空） */
  groupCode: string;
  /** 当前还在这个群的人数（in_group=1） */
  memberCount: number;
  /** 已退群但档案还在的人数 */
  leftCount: number;
  /** 累计建过档的人数（含退群） */
  knownCount: number;
  messageCount: number;
  lastSeen: string;
}

/** Q 群管家（qun.qq.com）名单里的一行。 */
export interface QunMemberRow {
  uin: string;
  nickname: string;
  card: string;
  role: number;
  joinAt: string | null;
  lastSpeakAt: string | null;
  level: number;
  points: number;
}

export interface QunImportResult {
  groupOpenid: string;
  groupCode: string;
  /** 名单里有效的人数 */
  fetched: number;
  /** 新建档案（本地原来没这个人） */
  added: number;
  /** 命中已有 QQ 号档案，补上昵称 / 群名片 / 入群时间 */
  updated: number;
  /** 按群名片 / QQ 昵称认领回来的老档案（本地原来只存了 OpenID） */
  claimed: number;
  /** 本地标着已退群、这次名单里有，改回在群 */
  rejoined: number;
  /** 本地在群、名单里没有，被标成已退群（只有勾了「对账」才算） */
  left: number;
  /** 本次名单匹配到的所有 openid，供「全部导入完成后统一对账」使用 */
  matchedOpenids?: string[];
  /** 本次名单里的 QQ 号，供统一对账使用 */
  uins?: string[];
  samples: Array<{ action: 'added' | 'updated' | 'claimed'; uin: string; openid: string; label: string }>;
  dryRun: boolean;
}

/** 某位群友在某个群的记录。 */
export interface MemberGroupRow {
  groupOpenid: string;
  groupName: string;
  /** 本群的群名片（同一个人在不同群的群名片不一样，按群单独记） */
  card: string;
  messageCount: number;
  /** 是否还在这个群（false = 已退群，历史发言仍保留） */
  inGroup: boolean;
  /** 退群时间，还在群里就是空串 */
  leftAt: string;
  /** Q 群管家导入的 QQ 号，没有就是空串 */
  qqUin: string;
  /** 入群时间（Q 群管家给的时间，比本地第一次见他更准），未知空串 */
  joinAt: string;
  /** 群内最后发言时间（Q 群管家口径），未知空串 */
  lastSpeakAt: string;
  /** 群身份：0 成员 / 1 管理员 / 2 群主（Q 群管家口径） */
  qunRole: number;
  /** 离开方式：'' 还在群里 / 'left' 自己退的（或同步发现不在了）/ 'kicked' 被踢出 */
  leaveKind: string;
  /** 谁踢的（仅 leaveKind='kicked' 有值） */
  kickedBy: string;
  /** 被踢时间，未知空串 */
  kickedAt: string;
  firstSeen: string;
  lastSeen: string;
}

/** 群友资料变更流水（每个字段一条）：改名前 → 改名后，谁改的 / 什么时候。 */
export interface MemberChangeRow {
  id: number;
  openid: string;
  /** 群相关字段（inGroup / joinAt / lastSpeakAt / qunRole …）属于哪个群；跨群的字段为空串 */
  groupOpenid: string;
  groupName: string;
  /** groupName / c2cName / qqUin / joinAt / lastSpeakAt / qunRole / inGroup … */
  field: string;
  oldValue: string;
  newValue: string;
  /** official（同步官方名单）/ qun（Q群导入）/ event（进出群事件）/ kick（后台踢出） */
  source: string;
  changedAt: string;
}

/** 后台「批量管理」筛人用的：某群某人的群内档案 + 积分 + 绑定的游戏名。 */
export interface MemberGroupProfileRow {
  openid: string;
  name: string;
  qqUin: string;
  messageCount: number;
  inGroup: boolean;
  leaveKind: string;
  lastSeen: string;
  lastSpeakAt: string;
  joinAt: string;
  qunRole: number;
  points: number;
  /** 绑定的 MC 角色名，逗号分隔（没绑就是空串） */
  gameNames: string;
}

/** 后台「选群友」组件用的精简成员：一个 OpenID 一行，带游戏角色与公会归属。 */
export interface MemberPickRow {
  openid: string;
  /** 展示名：群昵称优先，其次最近发言名 / QQ 名字 */
  name: string;
  groupName: string;
  /** 绑定过的游戏角色名（Java 优先），没绑就是空串 */
  gameName: string;
  messageCount: number;
  lastSeen: string;
  /** 所在的公会 id，0 表示没公会 */
  guildId: number;
  guildName: string;
  /** 待过几个群 */
  groupCount: number;
  /** 所在群名字，`|` 分隔（最近活跃在前，最多 3 个） */
  groupNames: string;
  /** 带状态前缀的群清单：`+群名` 在群 / `-群名` 已退群 */
  groupList: string;
  /** 所在群 OpenID，`|` 分隔 */
  groupIds: string;
  /** 当前还在的群数量 */
  activeGroups: number;
  /** 已退出的群数量 */
  leftGroups: number;
}

/** 群友改名留痕：一次昵称变化一行。 */
export interface MemberNameRow {
  id: number;
  scene: string;
  oldName: string;
  newName: string;
  changedAt: string;
}

/**
 * 判断一次名称变化是否值得留痕（只在「同一场景内」比较）。
 * 群名片和 QQ 名字是两个东西：同一个人在群里叫 PumpkinVegetable、私聊里叫「狂笑南瓜切蔬菜」，
 * 来回切不是改名，所以调用方必须拿同一场景的上一次名字来比，跨场景差异到这里之前就已经排除了。
 */
export function shouldRecordRename(
  prev: string,
  next: string,
  latest: { oldName: string; newName: string } | null,
): boolean {
  if (!prev || !next || prev === next) return false;
  if (latest && (next === latest.oldName || next === latest.newName)) return false;
  return true;
}

/** 群友表里两种名字的当前值，用来判断这次发言算不算改名。 */
export interface MemberNameState {
  groupName: string;
  c2cName: string;
  lastGroupOpenid: string;
}

/**
 * 算出这次发言要不要记一条「名称变更」，要记就返回旧名，不用记返回空串。
 * 群名片和 QQ 名字是两套东西：只跟同一场景的上一次名字比，
 * 群名片只跟同一个群里比（换群卡片本来就可能不一样），所以来回切不会误记成改名。
 */
export function renameInScene(
  scene: string,
  groupOpenid: string,
  next: string,
  state: MemberNameState | null,
): string {
  if (!next || !state) return '';
  const inGroup = scene === 'group';
  const prev = inGroup ? state.groupName : state.c2cName;
  if (inGroup && state.lastGroupOpenid && state.lastGroupOpenid !== groupOpenid) return '';
  return shouldRecordRename(prev, next, null) ? prev : '';
}

/** QQ 原生 @ 在消息里是 <@OPENID> / <@!OPENID>，展示时统一换成 @昵称。 */
const MENTION_RE = /<@!?([0-9A-Za-z_-]{16,})>/g;

/** 抽出文本里被 @ 的 OpenID。 */
export function mentionIds(text: string): string[] {
  const ids: string[] = [];
  for (const match of String(text ?? '').matchAll(MENTION_RE)) ids.push(match[1]!);
  return ids;
}

/** 把 <@OPENID> 换成 @昵称；查不到昵称时用 @群友，绝不把 ID 露给界面。 */
export function replaceMentions(text: string, names: Map<string, string>): string {
  const source = String(text ?? '');
  if (!source.includes('<@')) return source;
  return source.replace(MENTION_RE, (_all, id: string) => `@${names.get(id) || '群友'}`);
}

/** 网页后台给群友打的备注、标签与收藏。 */
export interface MemberProfileRow {
  openid: string;
  scene: string;
  note: string;
  tagsJson: string;
  favorite: boolean;
  updatedAt: string;
}

export interface MemberActivity {
  date: string;
  count: number;
}

export interface MemberCommandStat {
  command: string;
  count: number;
  lastUsed: string;
}

/** 群友档案聚合结果：消息、签到、MC、命令、违规、事件、游戏数据一次取齐。 */
export interface MemberDetail {
  member: MemberRow | null;
  profile: MemberProfileRow;
  level: number;
  levelName: string;
  exp: number;
  expCurrent: number;
  expNext: number;
  activity: MemberActivity[];
  weekMessages: number;
  monthMessages: number;
  activeDays: number;
  checkin: CheckinRow | null;
  checkinRank: number;
  commands: MemberCommandStat[];
  bindings: McBindingRow[];
  violations: ViolationRow[];
  events: EventRow[];
  gameStats: Record<string, unknown>;
  recentMessages: MessageRow[];
  /** 昵称变更历史，新的在前。 */
  nameHistory: MemberNameRow[];
  /** 待过的群（含各自发言数），新的在前。 */
  groups: MemberGroupRow[];
  /** 资料变更历史（每个字段的改前 → 改后），新的在前。 */
  changes: MemberChangeRow[];
}

/** 钓鱼收入只有 20% 计入等级经验，避免钓得多的人等级虚高。 */
export const FISH_EXP_RATE = 0.2;

/**
 * 总经验：发言 ×1 + 签到积分 ×2 + 命令 ×3，钓鱼积分按 `FISH_EXP_RATE` 折算。
 * `earnedPoints` 是「当前积分 + 已花积分」（累计获得），`fishPoints` 是其中来自钓鱼的部分。
 */
export function memberExp(input: {
  messageCount?: number;
  commandCount?: number;
  earnedPoints?: number;
  fishPoints?: number;
}): number {
  const earned = Math.max(0, Math.floor(input.earnedPoints ?? 0));
  const fish = Math.min(Math.max(0, Math.floor(input.fishPoints ?? 0)), earned);
  const fromCheckin = earned - fish;
  const fromFish = Math.floor(fish * FISH_EXP_RATE);
  return (input.messageCount ?? 0) + (fromCheckin + fromFish) * 2 + (input.commandCount ?? 0) * 3;
}

/** 发言 1 点、积分 2 点、命令 3 点；等级按总经验平方根增长。 */
export function memberLevel(exp: number): { level: number; name: string; current: number; next: number } {
  const safe = Math.max(0, Math.floor(exp));
  const level = Math.max(1, Math.floor(Math.sqrt(safe / 10)) + 1);
  const current = (level - 1) ** 2 * 10;
  const next = level ** 2 * 10;
  const names = ['潜水', '萌新', '常客', '活跃', '话痨', '元老', '传说'];
  const name = names[Math.min(names.length - 1, Math.floor(level / 2))]!;
  return { level, name, current, next };
}

export interface CommandUsageRow {
  id: number;
  command: string;
  userOpenid: string;
  scene: string;
  usedAt: string;
  /** 群友昵称：只在后台展示用，OpenID 不外显 */
  memberName?: string;
}
