import fs from 'node:fs';
import path from 'node:path';
import { createPool, type Pool, type PoolConnection, type ResultSetHeader, type RowDataPacket } from 'mysql2/promise';
import type { Config } from '../config';
import type { Logger, LogEntry } from '../logger';
import type { MessageContext, Scene } from '../types';
import {
  CHALLENGE_SIGNUP_HOURS, GUILD_WAR_MISSIONS, LANE_TARGET, LANES, LIVE_HOURS, READY_TIMEOUT_HOURS,
  SEASON_DAYS, SIGNUP_HOURS, WAR_CHAT_POINTS, WAR_DONATE_CAP, WAR_DONATE_RATE, WAR_REWARD,
  WAR_SIGNUPS, WAR_STARTERS, laneLabel, rewardFor, seasonPointsFor,
  type GuildWarLane, type GuildWarStatus,
} from '../guildwar';

export type { GuildWarLane, GuildWarStatus } from '../guildwar';

/** 数据库统一使用服务器本地时间（MySQL DATETIME 不带时区）。 */
export function toMysqlTime(input: Date | number | string = new Date()): string {
  const date = input instanceof Date ? input : new Date(input);
  const safe = Number.isNaN(date.getTime()) ? new Date() : date;
  const pad = (value: number, size = 2): string => String(value).padStart(size, '0');
  return `${safe.getFullYear()}-${pad(safe.getMonth() + 1)}-${pad(safe.getDate())} ` +
    `${pad(safe.getHours())}:${pad(safe.getMinutes())}:${pad(safe.getSeconds())}.${pad(safe.getMilliseconds(), 3)}`;
}

/**
 * 把前端传来的时间（YYYY-MM-DD / YYYY-MM-DDTHH:mm / ISO）统一成 MySQL 时间。
 * 只给日期时，起始取 00:00:00、结束取 23:59:59。
 */
export function normalizeQueryTime(value: string | undefined | null, endOfDay = false): string | undefined {
  const raw = String(value ?? '').trim();
  if (!raw) return undefined;
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return `${raw} ${endOfDay ? '23:59:59' : '00:00:00'}`;
  const simple = raw.match(/^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2})(?::(\d{2}))?/);
  if (simple) return `${simple[1]} ${simple[2]}:${simple[3] ?? '00'}`;
  const parsed = new Date(raw);
  return Number.isNaN(parsed.getTime()) ? undefined : toMysqlTime(parsed).slice(0, 19);
}

/** LIKE 查询里的通配符转义，避免用户输入的 % 变成“匹配所有”。 */
export function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (char) => `\\${char}`);
}

/** 记录类查询的通用条件：关键词 + 时间范围 + 分页。 */
export interface RecordQuery {
  keyword?: string;
  from?: string;
  to?: string;
  limit?: number;
  offset?: number;
}

export interface MessageQuery extends RecordQuery {
  scene?: string;
  userOpenid?: string;
  /** 指定群聊的群 OpenID（消息记录页按群分页用） */
  groupOpenid?: string;
  /** 只要某种事件类型（服务器转发卡用 SERVER_RELAY） */
  eventType?: string;
  /** 排除某种事件类型（群聊卡排除 SERVER_RELAY，避免和服务器卡重复） */
  excludeEventType?: string;
  /** 增量拉取：只要这条时间（含）之后的新消息（右下角气泡轮询用，回包只有新消息） */
  since?: string;
}

/**
 * 消息记录页的「会话卡片」：所有存在的群、私聊，以及服务器转发卡。
 * 没有消息的群 / 私聊也要列出来（total=0、lastAt 为空），页面照样显示卡片。
 */
export interface MessageConversationRow {
  /** 会话唯一键：`g:<群openid>` / `u:<用户openid>` / `__server__` */
  key: string;
  scene: 'group' | 'c2c' | 'server';
  /** 群 OpenID / 私聊对象的 userOpenid；服务器卡为空串 */
  openid: string;
  /** 显示名：群名 / 私聊昵称；没名字用尾号兜底 */
  title: string;
  /** 这个会话的消息条数（群聊不含 SERVER_RELAY） */
  total: number;
  /** 最近一条消息时间 `YYYY-MM-DD HH:mm:ss`，没消息为空串 */
  lastAt: string;
}

export interface EventQuery extends RecordQuery {
  eventType?: string;
}

export interface LogQuery extends RecordQuery {
  level?: string;
}

export interface Paged<T> {
  rows: T[];
  total: number;
}

export interface CheckinRow {
  key: string;
  name: string;
  last: string | null;
  streak: number;
  total: number;
  points: number;
  /** 已经花掉的积分（抽卡等消费），等级/经验按 points + spentPoints 算，花分不掉级。 */
  spentPoints: number;
  /** 累计从钓鱼拿到的积分：只按 20% 计入等级经验，避免钓鱼把等级冲太高。 */
  fishPoints: number;
}

/** 群友 ↔ 机器人好感：一人一行（跨群合并），`todayDate` 用来按天重置今日上限。 */
export interface FavorBotRow {
  openid: string;
  name: string;
  score: number;
  todayScore: number;
  todayDate: string | null;
  lastGainAt: string | null;
}

/** 群友 ↔ 群友好感：有向一条（A → B），互送就是两条，双向合计时两边相加。 */
export interface FavorPairRow {
  fromOpenid: string;
  fromName: string;
  toOpenid: string;
  toName: string;
  score: number;
  totalGiven: number;
  lastDate: string | null;
  updatedAt: string;
}

/** 群友人气榜：按「收到的好感」聚合出来的一行。 */
export interface FavorReceivedRow {
  openid: string;
  name: string;
  received: number;
  givers: number;
}

/** 好感流水：谁给谁加了多少、什么来源、送好感的留言。 */
export interface FavorLogRow {
  id: number;
  kind: string;
  fromOpenid: string;
  fromName: string;
  toOpenid: string;
  toName: string;
  delta: number;
  reason: string;
  message: string;
  scene: string;
  groupOpenid: string;
  day: string;
  createdAt: string;
}

export interface CountdownRow {
  id: string;
  name: string;
  target: string;
  owner: string;
  createdAt: string;
}

/** 成就解锁记录（一人一个 code 只一行）。 */
export interface AchievementRow {
  openid: string;
  code: string;
  unlockedAt: string;
}

/** 赛马押注：一人一天一注。 */
export interface RaceBetRow {
  id: number;
  day: string;
  openid: string;
  name: string;
  horse: number;
  stake: number;
  odds: number;
  checkinKey: string;
  settled: boolean;
  won: boolean;
  payout: number;
  createdAt: string;
}

/** 转盘流水。 */
export interface WheelLogRow {
  id: number;
  openid: string;
  name: string;
  prize: string;
  delta: number;
  day: string;
  createdAt: string;
}

/** 数字炸弹：每个会话一条状态。 */
export interface BombRow {
  groupOpenid: string;
  low: number;
  high: number;
  secret: number;
  active: boolean;
  startedBy: string;
  guessCount: number;
}

/** 群投票。 */
export interface VoteRow {
  id: number;
  groupOpenid: string;
  title: string;
  optionsJson: string;
  createdBy: string;
  createdByName: string;
  closed: boolean;
  createdAt: string;
}

/** 投票选票：同一人一人一票（可改选项）。 */
export interface VoteBallotRow {
  voteId: number;
  userOpenid: string;
  name: string;
  optionIndex: number;
}

/** 群宠物。 */
export interface PetRow {
  groupOpenid: string;
  name: string;
  exp: number;
  feeds: number;
  lastFedBy: string;
  lastFedAt: string | null;
  createdAt: string;
}

/** 结缘关系（a_openid < b_openid 排序存）。 */
export interface BondRow {
  aOpenid: string;
  aName: string;
  bOpenid: string;
  bName: string;
  createdAt: string;
}

/** 恋爱模拟存档：每个玩家每个角色一份进度。 */
export interface LoveSaveRow {
  openid: string;
  characterId: string;
  chapter: number;
  affection: number;
  trust: number;
  heart: number;
  ending: string;
  updatedAt: string;
}

/** 海龟汤对局：每开一局插一行，status='playing' 的那行就是当前进行中的一局。 */
export interface SoupGameRow {
  id: number;
  /** group:<群openid> 或 c2c:<用户openid>：每个会话各自一局 */
  sceneKey: string;
  puzzleId: number;
  /** playing / solved / revealed / abandoned */
  status: string;
  startedBy: string;
  startedByName: string;
  solvedBy: string;
  solvedByName: string;
  /** 已提问次数 */
  questions: number;
  /** 已用提示次数 */
  hints: number;
  /** 开局日（YYYY-MM-DD，东八区） */
  day: string;
  createdAt: string;
  updatedAt: string;
  finishedAt: string;
}

export interface MessageRow {
  id: string;
  scene: string;
  eventType: string;
  groupOpenid: string;
  userOpenid: string;
  authorName: string;
  content: string;
  /** 附件（图片 / 视频 / 语音 / 文件的官方链接等）JSON 字符串；老消息 / 纯文本为空串 */
  attachments: string;
  /** 结构化卡片（小程序 / 分享卡片）数据 JSON 字符串；没有就是空串 */
  arkData: string;
  eventTime: string;
  receivedAt: string;
}

export interface MemberRow {
  openid: string;
  /** QQ 号：Q 群管家（qun.qq.com）导入才有，官方事件里拿不到，未知就是空串 */
  qqUin: string;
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

export type McPlatform = 'java' | 'bedrock';

export interface McBindingRow {
  id: number;
  qqOpenid: string;
  platform: McPlatform;
  playerName: string;
  uuid: string;
  boundBy: string;
  note: string;
  boundAt: string;
  /** 群友昵称：只在后台展示用，OpenID 不外显 */
  memberName?: string;
}

export interface McPlayerRow {
  platform: McPlatform;
  playerName: string;
  uuid: string;
  /** 最近一次登录上报的 IP（插件 PLAYER_JOIN 携带） */
  lastIp: string;
  /** 最近一次登录所在服务器 id */
  lastServer: string;
  /** 绑定的 QQ OpenID（未绑定为空） */
  qqOpenid: string;
  loginCount: number;
  firstSeen: string;
  lastSeen: string;
  /** 群友昵称：只在后台展示用，OpenID 不外显 */
  memberName?: string;
}

/** 插件上报的玩家登录信息（名字/UUID/IP/所在服务器）。 */
export interface McPlayerLoginInfo {
  name: string;
  uuid?: string;
  ip?: string;
  serverId?: string;
}

export interface McQuotaRow {
  qqOpenid: string;
  javaLimit: number;
  bedrockLimit: number;
  note: string;
  updatedAt: string;
  /** 群友昵称：只在后台展示用，OpenID 不外显 */
  memberName?: string;
}

export interface McBindResult {
  ok: boolean;
  message: string;
  binding?: McBindingRow;
}

/** 公会里的身份：会长唯一，副会长可多个。 */
export type GuildRole = 'leader' | 'vice' | 'member';
/** 加入方式：自由加入 / 需要审批。 */
export type GuildJoinMode = 'open' | 'approve';

export interface GuildRow {
  id: number;
  name: string;
  notice: string;
  /** 公会长期介绍：宗旨、招募要求等，跟公告分开存 */
  description: string;
  ownerOpenid: string;
  joinMode: GuildJoinMode;
  createdAt: string;
  /** 成员数、总贡献：列表与名片用的聚合值 */
  memberCount: number;
  contribution: number;
}

export interface GuildMemberRow {
  guildId: number;
  openid: string;
  displayName: string;
  role: GuildRole;
  /** 贡献 = 发言 + 捐献 */
  contribution: number;
  chatPoints: number;
  donatedPoints: number;
  joinedAt: string;
  lastActive: string;
}

export interface GuildRequestRow {
  guildId: number;
  openid: string;
  displayName: string;
  createdAt: string;
}

/** 公会公告历史：每次发布留底，名片上的 notice 只是最新一条。 */
export interface GuildAnnouncementRow {
  id: number;
  guildId: number;
  authorOpenid: string;
  authorName: string;
  content: string;
  /** 发布时是否 @ 了公会全体成员 */
  atAll: boolean;
  createdAt: string;
}

/**
 * 公会战：一个赛季 4 周、每周一轮；一轮里两个公会各出 8 人，分三路抢据点。
 * 全部数据落在机器人自己的库，和游戏无关，靠群活跃 / 捐献 / 军令累计战功。
 * 类型定义在纯规则模块 `guildwar.ts`，这里 re-export 方便调用方只引 db。
 */

export interface GuildSeasonRow {
  id: number;
  /** 第几赛季，只增不减 */
  seq: number;
  name: string;
  status: 'active' | 'ended';
  startsAt: string;
  endsAt: string;
  createdAt: string;
}

export interface GuildWarRow {
  id: number;
  seasonId: number;
  round: number;
  status: GuildWarStatus;
  guildA: number;
  guildB: number | null;
  aScore: number;
  bScore: number;
  aFlags: number;
  bFlags: number;
  aPower: number;
  bPower: number;
  signupUntil: string;
  startsAt: string;
  endsAt: string;
  /** 0 = 平局，null = 还没结算 */
  winnerId: number | null;
  mvpOpenid: string;
  mvpName: string;
  note: string;
  createdAt: string;
  settledAt: string;
  /** 连表带出来的公会名，解散后会变空 */
  aName: string;
  bName: string;
}

export interface GuildWarPlayerRow {
  warId: number;
  guildId: number;
  openid: string;
  displayName: string;
  lane: GuildWarLane;
  power: number;
  score: number;
  isStarter: boolean;
  signedAt: string;
  updatedAt: string;
}

export interface GuildWarFlagRow {
  warId: number;
  lane: GuildWarLane;
  guildId: number;
  capturedAt: string;
}

export interface GuildWarEventRow {
  id: number;
  warId: number;
  guildId: number;
  openid: string;
  /** 连表带出的玩家名，系统事件为空 */
  name: string;
  kind: 'start' | 'signup' | 'lane' | 'chat' | 'donate' | 'mission' | 'flag' | 'settle' | 'mvp' | 'reward' | 'match' | 'cancel' | 'manual';
  points: number;
  note: string;
  createdAt: string;
}

export interface GuildWarStatsRow {
  guildId: number;
  seasonId: number;
  guildName: string;
  played: number;
  wins: number;
  losses: number;
  draws: number;
  points: number;
  streak: number;
  bestStreak: number;
  flagsFor: number;
  flagsAgainst: number;
  scoreFor: number;
  scoreAgainst: number;
  mvpCount: number;
  updatedAt: string;
}

/** 一路的战况：两边各自的总战功。 */
export interface GuildWarLaneScore {
  lane: GuildWarLane;
  guildA: number;
  guildB: number;
}

/** 公会战面板一次给前端的数据。 */
export interface GuildWarMission {
  code: 'checkin' | 'chat' | 'donate';
  name: string;
  desc: string;
  progress: number;
  target: number;
  reward: number;
  done: boolean;
  claimed: boolean;
}

export interface GroupConfigRow {
  groupOpenid: string;
  welcomeEnabled: boolean;
  welcomeText: string;
  note: string;
  /** 本群是否允许机器人接闲聊；null 表示跟随全局默认。 */
  chatEnabled: boolean | null;
  updatedAt: string;
}

export interface ScheduleRow {
  id: number;
  scene: Scene;
  openid: string;
  kind: 'at' | 'daily' | 'every';
  spec: string;
  content: string;
  enabled: boolean;
  nextRun: string;
  lastRun: string;
  createdBy: string;
  createdAt: string;
}

/** 后台筛定时任务的条件，全部可选。 */
export interface ScheduleFilter {
  scene?: Scene | '';
  kind?: 'at' | 'daily' | 'every' | '';
  /** true 只看启用，false 只看停用，null / undefined 全看 */
  enabled?: boolean | null;
  /** 按内容分类：morning / night / activity / text */
  contentType?: 'morning' | 'night' | 'activity' | 'text' | '';
  /** 只看某个活动的提醒（content = activity:<id>:<stage>） */
  activityId?: number;
  /** 匹配内容或 openid */
  keyword?: string;
}

/** 定时任务概况（后台统计卡用）。 */
export interface ScheduleOverview {
  total: number;
  enabled: number;
  disabled: number;
  atCount: number;
  dailyCount: number;
  everyCount: number;
  /** 24 小时内待执行 */
  soon: number;
  /** 最近一次将执行的时间 */
  nextAt: string;
}

/** 活动状态：报名中 → 报名截止 → 进行中 → 已结束；取消是终态。 */
export type ActivityStatus = 'open' | 'closed' | 'ongoing' | 'finished' | 'canceled';

/** 报名状态：正常报名 / 候补 / 已到场 / 缺席 / 已取消。 */
export type ActivitySignupStatus = 'signed' | 'waitlist' | 'present' | 'absent' | 'canceled';

/** 群活动：一次副本团、比赛、观影会之类，带报名和提醒。 */
export interface ActivityRow {
  id: number;
  groupOpenid: string;
  title: string;
  description: string;
  /** 开始时间（本地时间字符串 YYYY-MM-DD HH:mm:ss） */
  startAt: string;
  /** 结束时间，空表示按开始后 2 小时估算 */
  endAt: string;
  /** 报名截止时间，空表示到开始为止 */
  signupUntil: string;
  /** 名额上限，0 = 不限 */
  capacity: number;
  status: ActivityStatus;
  /** 提前提醒分钟数，逗号分隔，如 "30,5" */
  remindBefore: string;
  /** 1 = 通知与开始提醒带 @全体成员（需要 Markdown 能力） */
  mentionAll: number;
  /** 通知卡片时间行显隐，3 位依次为 开始 / 结束 / 截止，缺省 '111' 全显示 */
  showDetail?: string;
  createdBy: string;
  /** 已群发通知次数 */
  notifyCount: number;
  createdAt: string;
}

/** 活动模板：只存相对信息（时长 / 名额 / 提醒），一键复用时再配具体时间。 */
export interface ActivityTemplateRow {
  id: number;
  groupOpenid: string;
  name: string;
  title: string;
  description: string;
  /** 活动时长（分钟） */
  durationMin: number;
  capacity: number;
  remindBefore: string;
  mentionAll: number;
  createdBy: string;
  useCount: number;
  createdAt: string;
}

/**
 * 图库：早安 / 晚安配图池。
 * `path` 要么是完整 https 外链，要么是本站相对路径（/greetings/xxx.webp），
 * 后者发送时拼上「媒体基址」，所以换域名只改一处设置。
 */
export interface GreetingImageRow {
  id: number;
  /** morning / night / both（both = 早晚都能用） */
  kind: GreetingKind;
  path: string;
  /** 媒体类型：image / video / audio / file（图库不只存图片，视频 / 语音 / 文件也记） */
  mediaType: string;
  /** 原始文件名 / 链接标题（上传时的文件名，外链取路径末段） */
  name: string;
  /** 链接型条目（QQ 附件链接）的预计过期时间（'YYYY-MM-DD HH:mm:ss'）；本地文件为空串 */
  expiresAt: string;
  width: number;
  height: number;
  bytes: number;
  enabled: number;
  useCount: number;
  lastUsedAt: string;
  createdBy: string;
  createdAt: string;
}

export type GreetingKind = 'morning' | 'night' | 'both' | 'media';

/** 消息记录里出现过的图片附件（图库「历史资源」候选）：一条 = 一个图片 url。 */
/** 按 contentType / 文件名把附件归成 image / video / audio / file（图库媒体类型）。 */
export function historyMediaType(contentType: string, name: string): string {
  const ct = String(contentType ?? '').toLowerCase();
  if (ct.startsWith('image/')) return 'image';
  if (ct.startsWith('video/')) return 'video';
  if (ct.startsWith('audio/')) return 'audio';
  const ext = /\.[a-z0-9]+$/i.exec(String(name ?? '').split(/[?#]/)[0] ?? '');
  const e = (ext ? ext[0] : '').toLowerCase();
  if (/\.(png|jpe?g|gif|webp|bmp|avif|heic)$/.test(e)) return 'image';
  if (/\.(mp4|mov|m4v|webm|mkv|avi|flv)$/.test(e)) return 'video';
  if (/\.(mp3|wav|ogg|m4a|aac|flac|amr|silk)$/.test(e)) return 'audio';
  if (ct) return 'file';
  return 'file';
}

export interface HistoryImageAttachment {
  url: string;
  /** 媒体类型：image / video / audio / file */
  mediaType: string;
  filename: string;
  contentType: string;
  width: number;
  height: number;
  size: number;
  /** 本地缓存的相对路径（/msg-media/xxx.jpg）；收到时预下载成功的才有 */
  local: string;
  /** 来源消息 id / 场景 / 群 / 发送者 / 时间 */
  messageId: string;
  scene: string;
  groupOpenid: string;
  groupName: string;
  authorName: string;
  receivedAt: string;
}

export interface ActivitySignupRow {
  id: number;
  activityId: number;
  openid: string;
  name: string;
  note: string;
  status: ActivitySignupStatus;
  signedAt: string;
}

/** 单个活动的出勤统计。 */
export interface ActivityStats {
  activity: ActivityRow;
  /** 有效报名（含到场、缺席） */
  signed: number;
  waitlist: number;
  present: number;
  absent: number;
  canceled: number;
  /** 出勤率 0~1，按「到场 / 有效报名」算 */
  rate: number;
}

export interface GameStatsRow {
  userOpenid: string;
  dataJson: string;
  updatedAt: string;
}

/** 每次抽卡的流水记录，用于后台图鉴与统计。 */
export interface GachaLogRow {
  id: number;
  userOpenid: string;
  name: string;
  scene: string;
  groupOpenid: string;
  cardId: string;
  cardName: string;
  rarity: string;
  createdAt: string;
}

export interface GachaStats {
  total: number;
  users: number;
  byRarity: Record<string, number>;
  byCard: Array<{ cardId: string; cardName: string; rarity: string; count: number }>;
  top: Array<{ userOpenid: string; name: string; count: number; ssr: number }>;
}

/** 单个群友的图鉴统计（后台按群友筛选图鉴用）。 */
export interface GachaMemberStats {
  total: number;
  byRarity: Record<string, number>;
  byCard: Array<{ cardId: string; cardName: string; rarity: string; count: number }>;
}

export interface FeedRow {
  id: number;
  scene: Scene;
  openid: string;
  url: string;
  keyword: string;
  lastGuid: string;
  enabled: boolean;
  createdAt: string;
}

/** 命令名统一格式：去前导斜杠和空白、转小写。内置命令名与自定义命令名都按这个比。 */
export function normalizeCommandName(value: unknown): string {
  return String(value ?? '').trim().replace(/^\/+/, '').trim().toLowerCase();
}

/** 别名输入按逗号 / 中文逗号 / 顿号 / 空白 / 换行拆分，去重去空。 */
export function parseCommandAliases(value: unknown): string[] {
  const raw = Array.isArray(value) ? value.join(',') : String(value ?? '');
  const out: string[] = [];
  for (const part of raw.split(/[,，、\s]+/)) {
    const name = normalizeCommandName(part);
    if (name && !out.includes(name)) out.push(name);
  }
  return out;
}

/** 网页后台定义的自定义命令：群里发 /name 或任一 /aliases 时回复同一段 reply。 */
export interface CustomCommandRow {
  id: number;
  name: string;
  /** 别名列表（已小写）；和 name 指向同一条回复、共用命中计数。 */
  aliases: string[];
  reply: string;
  scope: 'all' | 'group';
  groupOpenid: string;
  enabled: boolean;
  hitCount: number;
  createdAt: string;
}

export interface AiSessionRow {
  userOpenid: string;
  historyJson: string;
  updatedAt: string;
}

/** AI 问答流水：每次真正调用大模型都留一条，成功失败都记。 */
export interface AiLogRow {
  id: number;
  scene: string;
  groupOpenid: string;
  userOpenid: string;
  userName: string;
  /** chat=群聊闲聊 / ai=/ai 命令 / auto=普通消息自动回复 */
  source: string;
  model: string;
  question: string;
  answer: string;
  ok: boolean;
  error: string;
  latencyMs: number;
  createdAt: string;
}

export interface AiLogQuery {
  /** 群友昵称（模糊）或 OpenID（精确） */
  user?: string;
  /** 问题或回复里的关键词 */
  keyword?: string;
  source?: string;
  scene?: string;
  ok?: boolean;
  from?: string;
  to?: string;
  limit?: number;
  offset?: number;
}

export interface ModSettingRow {
  groupOpenid: string;
  enabled: boolean;
  rateLimit: number;
  repeatLimit: number;
  action: 'warn' | 'delete' | 'mute';
  muteSeconds: number;
  blacklistJson: string;
  updatedAt: string;
}

export interface ViolationRow {
  id: number;
  groupOpenid: string;
  userOpenid: string;
  reason: string;
  action: string;
  createdAt: string;
}

/** 禁言操作记录：既当审计日志，也用来算「谁还在禁言中」。 */
export interface MuteRow {
  id: number;
  groupOpenid: string;
  memberOpenid: string;
  memberName: string;
  action: 'mute' | 'unmute';
  seconds: number;
  reason: string;
  operatorOpenid: string;
  operatorName: string;
  /** 到期时间（本地时间字符串），解禁记录为空。 */
  expireAt: string;
  revoked: boolean;
  createdAt: string;
}

/** 非消息类事件（成员进出、入群申请、按钮、审核等）的审计记录。 */
export interface EventRow {
  id: number;
  eventType: string;
  scene: string;
  groupOpenid: string;
  userOpenid: string;
  summary: string;
  rawJson: string;
  receivedAt: string;
}

/** 网页后台「发消息」页保存的常用目标，按场景分开。 */
export interface SendTargetRow {
  id: number;
  scene: Scene;
  openid: string;
  label: string;
  useCount: number;
  lastUsedAt: string;
  createdAt: string;
}

/** 把用户写法归一化为 java / bedrock。 */
export function normalizeMcPlatform(value: string): McPlatform | null {
  const text = value.trim().toLowerCase();
  if (text === 'java' || text === 'je' || text === 'java版') return 'java';
  if (text === 'bedrock' || text === 'be' || text === '基岩' || text === '基岩版') return 'bedrock';
  return null;
}

/** 校验 UUID 写法：允许标准 8-4-4-4-12，也允许基岩 XUID 等纯数字/短标识。 */
export function normalizeMcUuid(value: string | undefined): string {
  const text = (value ?? '').trim();
  if (!text) return '';
  return /^[0-9a-fA-F-]{32,36}$/.test(text) || /^\d{6,20}$/.test(text) ? text.slice(0, 64) : '';
}

export interface StoreFile {
  checkins: Record<string, { name: string; last: string; streak: number; total: number; points: number }>;
  countdowns: Array<{ id: string; name: string; target: string; owner: string; createdAt: string }>;
}
