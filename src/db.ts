import fs from 'node:fs';
import path from 'node:path';
import { createPool, type Pool, type PoolConnection, type ResultSetHeader, type RowDataPacket } from 'mysql2/promise';
import type { Config } from './config';
import type { Logger, LogEntry } from './logger';
import type { MessageContext, Scene } from './types';
import {
  CHALLENGE_SIGNUP_HOURS, GUILD_WAR_MISSIONS, LANE_TARGET, LANES, LIVE_HOURS, READY_TIMEOUT_HOURS,
  SEASON_DAYS, SIGNUP_HOURS, WAR_CHAT_POINTS, WAR_DONATE_CAP, WAR_DONATE_RATE, WAR_REWARD,
  WAR_SIGNUPS, WAR_STARTERS, laneLabel, rewardFor, seasonPointsFor,
  type GuildWarLane, type GuildWarStatus,
} from './guildwar';

export type { GuildWarLane, GuildWarStatus } from './guildwar';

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
  /** 增量拉取：只要这条时间（含）之后的新消息（右下角气泡轮询用，回包只有新消息） */
  since?: string;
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

interface StoreFile {
  checkins: Record<string, { name: string; last: string; streak: number; total: number; points: number }>;
  countdowns: Array<{ id: string; name: string; target: string; owner: string; createdAt: string }>;
}

/** MySQL 持久化层：建表、迁移、以及全部运行时数据的读写。 */
export class Database {
  /** 真正落库；网页参数据此判断「改了会保留」还是「只在本次运行生效」。 */
  readonly persistent = true;
  private readonly pool: Pool;
  private readonly log: Logger;
  private readonly dbName: string;
  private readonly prefix: string;

  constructor(private readonly config: Config, logger: Logger) {
    this.log = logger.child('db');
    const db = config.db;
    this.dbName = db.database;
    this.prefix = db.tablePrefix;
    // 不预选 database，首次连接时先 CREATE DATABASE，之后全用全限定表名。
    this.pool = createPool({
      host: db.host,
      port: db.port,
      user: db.user,
      password: db.password,
      waitForConnections: true,
      connectionLimit: 5,
      dateStrings: true,
      charset: 'utf8mb4',
      connectTimeout: 10000,
    });
  }

  private t(name: string): string {
    return `\`${this.escapeIdent(this.dbName)}\`.\`${this.escapeIdent(this.prefix + name)}\``;
  }

  private escapeIdent(value: string): string {
    return value.replace(/`/g, '``');
  }

  private async q<T extends RowDataPacket[] | ResultSetHeader>(
    sql: string,
    params: Array<string | number | bigint | boolean | null> = [],
  ): Promise<T> {
    const [result] = await this.pool.execute(sql, params);
    return result as T;
  }

  /** 建库建表，并把旧 JSON 数据一次性迁移进来。返回迁移条数。 */
  async init(): Promise<number> {
    const conn = await this.pool.getConnection();
    try {
      await conn.query(
        `CREATE DATABASE IF NOT EXISTS \`${this.escapeIdent(this.dbName)}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`,
      );

      const ddl: string[] = [
        `CREATE TABLE IF NOT EXISTS ${this.t('checkins')} (
          \`key\` VARCHAR(255) NOT NULL,
          \`name\` VARCHAR(255) NOT NULL DEFAULT '',
          \`last_date\` DATE DEFAULT NULL,
          \`streak\` INT NOT NULL DEFAULT 0,
          \`total\` INT NOT NULL DEFAULT 0,
          \`points\` INT NOT NULL DEFAULT 0,
          \`spent_points\` INT NOT NULL DEFAULT 0,
          \`fish_points\` INT NOT NULL DEFAULT 0,
          \`updated_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
          PRIMARY KEY (\`key\`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

        `CREATE TABLE IF NOT EXISTS ${this.t('countdowns')} (
          \`id\` VARCHAR(32) NOT NULL,
          \`name\` VARCHAR(255) NOT NULL,
          \`target_date\` DATE NOT NULL,
          \`owner_openid\` VARCHAR(255) NOT NULL DEFAULT '',
          \`created_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
          PRIMARY KEY (\`id\`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

        `CREATE TABLE IF NOT EXISTS ${this.t('logs')} (
          \`id\` BIGINT NOT NULL AUTO_INCREMENT,
          \`time\` DATETIME(3) NOT NULL,
          \`level\` VARCHAR(10) NOT NULL,
          \`scope\` VARCHAR(100) NOT NULL DEFAULT '',
          \`message\` TEXT NOT NULL,
          \`fields_json\` TEXT DEFAULT NULL,
          PRIMARY KEY (\`id\`),
          KEY \`idx_logs_time\` (\`time\`),
          KEY \`idx_logs_level\` (\`level\`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

        `CREATE TABLE IF NOT EXISTS ${this.t('messages')} (
          \`id\` VARCHAR(255) NOT NULL,
          \`scene\` VARCHAR(10) NOT NULL,
          \`event_type\` VARCHAR(64) NOT NULL DEFAULT '',
          \`group_openid\` VARCHAR(255) NOT NULL DEFAULT '',
          \`user_openid\` VARCHAR(255) NOT NULL DEFAULT '',
          \`author_name\` VARCHAR(255) NOT NULL DEFAULT '',
          \`content\` TEXT NOT NULL,
          -- 附件 JSON（图片 / 视频 / 语音 / 文件的官方链接）：官方事件里的 attachments 字段
          \`attachments\` MEDIUMTEXT NULL,
          -- 结构化卡片（小程序 / 分享卡片）JSON：官方事件的 ark_data 字段
          \`ark_data\` MEDIUMTEXT NULL,
          \`event_time\` VARCHAR(64) NOT NULL DEFAULT '',
          \`received_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
          PRIMARY KEY (\`id\`),
          KEY \`idx_messages_received\` (\`received_at\`),
          KEY \`idx_messages_user\` (\`user_openid\`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

        `CREATE TABLE IF NOT EXISTS ${this.t('members')} (
          \`openid\` VARCHAR(255) NOT NULL,
          \`qq_uin\` VARCHAR(20) NOT NULL DEFAULT '',
          \`name\` VARCHAR(255) NOT NULL DEFAULT '',
          \`scene\` VARCHAR(10) NOT NULL DEFAULT '',
          \`group_name\` VARCHAR(255) NOT NULL DEFAULT '',
          \`c2c_name\` VARCHAR(255) NOT NULL DEFAULT '',
          \`last_group_openid\` VARCHAR(255) NOT NULL DEFAULT '',
          \`message_count\` INT NOT NULL DEFAULT 0,
          \`first_seen\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
          \`last_seen\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
          PRIMARY KEY (\`openid\`),
          KEY \`idx_member_uin\` (\`qq_uin\`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

        `CREATE TABLE IF NOT EXISTS ${this.t('member_groups')} (
          \`openid\` VARCHAR(255) NOT NULL,
          \`group_openid\` VARCHAR(255) NOT NULL,
          \`message_count\` INT NOT NULL DEFAULT 0,
          \`in_group\` TINYINT(1) NOT NULL DEFAULT 1,
          \`left_at\` DATETIME(3) DEFAULT NULL,
          \`qq_uin\` VARCHAR(20) NOT NULL DEFAULT '',
          \`join_at\` DATETIME(3) DEFAULT NULL,
          \`last_speak_at\` DATETIME(3) DEFAULT NULL,
          \`qun_role\` TINYINT NOT NULL DEFAULT 0,
          \`qun_synced_at\` DATETIME(3) DEFAULT NULL,
          -- 本群的群名片：同一个人在不同群的群名片不一样，按群单独记
          \`group_card\` VARCHAR(255) NOT NULL DEFAULT '',
          \`first_seen\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
          \`last_seen\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
          PRIMARY KEY (\`openid\`, \`group_openid\`),
          KEY \`idx_member_groups_group\` (\`group_openid\`, \`last_seen\`),
          KEY \`idx_member_groups_uin\` (\`qq_uin\`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

        `CREATE TABLE IF NOT EXISTS ${this.t('groups')} (
          \`group_openid\` VARCHAR(255) NOT NULL,
          \`name\` VARCHAR(255) NOT NULL DEFAULT '',
          \`group_code\` VARCHAR(20) NOT NULL DEFAULT '',
          \`last_seen\` DATETIME(3) DEFAULT NULL,
          \`updated_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
          PRIMARY KEY (\`group_openid\`),
          KEY \`idx_group_code\` (\`group_code\`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

        `CREATE TABLE IF NOT EXISTS ${this.t('member_changes')} (
          \`id\` BIGINT NOT NULL AUTO_INCREMENT,
          \`openid\` VARCHAR(255) NOT NULL,
          \`group_openid\` VARCHAR(255) NOT NULL DEFAULT '',
          \`field\` VARCHAR(32) NOT NULL DEFAULT '',
          \`old_value\` VARCHAR(500) NOT NULL DEFAULT '',
          \`new_value\` VARCHAR(500) NOT NULL DEFAULT '',
          \`source\` VARCHAR(24) NOT NULL DEFAULT '',
          \`changed_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
          PRIMARY KEY (\`id\`),
          KEY \`idx_member_changes_openid\` (\`openid\`, \`id\`),
          KEY \`idx_member_changes_field\` (\`field\`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

        `CREATE TABLE IF NOT EXISTS ${this.t('member_names')} (
          \`id\` BIGINT NOT NULL AUTO_INCREMENT,
          \`openid\` VARCHAR(255) NOT NULL,
          \`scene\` VARCHAR(10) NOT NULL DEFAULT '',
          \`old_name\` VARCHAR(255) NOT NULL DEFAULT '',
          \`new_name\` VARCHAR(255) NOT NULL DEFAULT '',
          \`changed_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
          PRIMARY KEY (\`id\`),
          KEY \`idx_names_openid\` (\`openid\`, \`id\`),
          KEY \`idx_names_time\` (\`changed_at\`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

        `CREATE TABLE IF NOT EXISTS ${this.t('command_usage')} (
          \`id\` BIGINT NOT NULL AUTO_INCREMENT,
          \`command\` VARCHAR(64) NOT NULL,
          \`user_openid\` VARCHAR(255) NOT NULL DEFAULT '',
          \`scene\` VARCHAR(10) NOT NULL DEFAULT '',
          \`used_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
          PRIMARY KEY (\`id\`),
          KEY \`idx_usage_command\` (\`command\`),
          KEY \`idx_usage_time\` (\`used_at\`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

        `CREATE TABLE IF NOT EXISTS ${this.t('mc_bindings')} (
          \`id\` BIGINT NOT NULL AUTO_INCREMENT,
          \`qq_openid\` VARCHAR(255) NOT NULL,
          \`platform\` VARCHAR(10) NOT NULL,
          \`player_name\` VARCHAR(64) NOT NULL,
          \`uuid\` VARCHAR(64) NOT NULL DEFAULT '',
          \`bound_by\` VARCHAR(255) NOT NULL DEFAULT '',
          \`note\` VARCHAR(255) NOT NULL DEFAULT '',
          \`bound_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
          PRIMARY KEY (\`id\`),
          UNIQUE KEY \`uq_mc_binding\` (\`qq_openid\`, \`platform\`, \`player_name\`),
          UNIQUE KEY \`uq_mc_player\` (\`platform\`, \`player_name\`),
          KEY \`idx_mc_qq\` (\`qq_openid\`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

        `CREATE TABLE IF NOT EXISTS ${this.t('mc_quota')} (
          \`qq_openid\` VARCHAR(255) NOT NULL,
          \`java_limit\` INT NOT NULL DEFAULT 1,
          \`bedrock_limit\` INT NOT NULL DEFAULT 1,
          \`note\` VARCHAR(255) NOT NULL DEFAULT '',
          \`updated_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
          PRIMARY KEY (\`qq_openid\`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

        `CREATE TABLE IF NOT EXISTS ${this.t('group_config')} (
          \`group_openid\` VARCHAR(255) NOT NULL,
          \`welcome_enabled\` TINYINT(1) NOT NULL DEFAULT 1,
          \`welcome_text\` VARCHAR(500) NOT NULL DEFAULT '',
          \`note\` VARCHAR(255) NOT NULL DEFAULT '',
          \`chat_enabled\` TINYINT(1) DEFAULT NULL,
          \`updated_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
          PRIMARY KEY (\`group_openid\`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

        `CREATE TABLE IF NOT EXISTS ${this.t('send_targets')} (
          \`id\` BIGINT NOT NULL AUTO_INCREMENT,
          \`scene\` VARCHAR(10) NOT NULL,
          \`openid\` VARCHAR(255) NOT NULL,
          \`label\` VARCHAR(100) NOT NULL DEFAULT '',
          \`use_count\` INT NOT NULL DEFAULT 0,
          \`last_used_at\` DATETIME(3) DEFAULT NULL,
          \`created_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
          PRIMARY KEY (\`id\`),
          UNIQUE KEY \`uq_send_target\` (\`scene\`, \`openid\`),
          KEY \`idx_send_target_scene\` (\`scene\`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

        `CREATE TABLE IF NOT EXISTS ${this.t('events')} (
          \`id\` BIGINT NOT NULL AUTO_INCREMENT,
          \`event_type\` VARCHAR(64) NOT NULL,
          \`scene\` VARCHAR(10) NOT NULL DEFAULT '',
          \`group_openid\` VARCHAR(255) NOT NULL DEFAULT '',
          \`user_openid\` VARCHAR(255) NOT NULL DEFAULT '',
          \`summary\` VARCHAR(500) NOT NULL DEFAULT '',
          \`raw_json\` TEXT DEFAULT NULL,
          \`received_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
          PRIMARY KEY (\`id\`),
          KEY \`idx_events_type\` (\`event_type\`),
          KEY \`idx_events_received\` (\`received_at\`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

        `CREATE TABLE IF NOT EXISTS ${this.t('custom_commands')} (
          \`id\` BIGINT NOT NULL AUTO_INCREMENT,
          \`name\` VARCHAR(64) NOT NULL,
          \`aliases\` VARCHAR(1000) NOT NULL DEFAULT '',
          \`reply\` TEXT NOT NULL,
          \`scope\` VARCHAR(10) NOT NULL DEFAULT 'all',
          \`group_openid\` VARCHAR(255) NOT NULL DEFAULT '',
          \`enabled\` TINYINT(1) NOT NULL DEFAULT 1,
          \`hit_count\` INT NOT NULL DEFAULT 0,
          \`created_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
          PRIMARY KEY (\`id\`),
          UNIQUE KEY \`uk_cc_name\` (\`name\`),
          KEY \`idx_cc_scope\` (\`scope\`, \`group_openid\`, \`enabled\`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

        `CREATE TABLE IF NOT EXISTS ${this.t('ai_sessions')} (
          \`user_openid\` VARCHAR(255) NOT NULL,
          \`history_json\` TEXT NOT NULL,
          \`updated_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
          PRIMARY KEY (\`user_openid\`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

        `CREATE TABLE IF NOT EXISTS ${this.t('ai_logs')} (
          \`id\` BIGINT NOT NULL AUTO_INCREMENT,
          \`scene\` VARCHAR(10) NOT NULL DEFAULT '',
          \`group_openid\` VARCHAR(255) NOT NULL DEFAULT '',
          \`user_openid\` VARCHAR(255) NOT NULL DEFAULT '',
          \`user_name\` VARCHAR(255) NOT NULL DEFAULT '',
          \`source\` VARCHAR(16) NOT NULL DEFAULT '',
          \`model\` VARCHAR(100) NOT NULL DEFAULT '',
          \`question\` TEXT NOT NULL,
          \`answer\` TEXT NOT NULL,
          \`ok\` TINYINT(1) NOT NULL DEFAULT 1,
          \`error\` VARCHAR(255) NOT NULL DEFAULT '',
          \`latency_ms\` INT NOT NULL DEFAULT 0,
          \`created_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
          PRIMARY KEY (\`id\`),
          KEY \`idx_ai_logs_time\` (\`created_at\`),
          KEY \`idx_ai_logs_user\` (\`user_openid\`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

        `CREATE TABLE IF NOT EXISTS ${this.t('mod_settings')} (
          \`group_openid\` VARCHAR(255) NOT NULL,
          \`enabled\` TINYINT(1) NOT NULL DEFAULT 1,
          \`rate_limit\` INT NOT NULL DEFAULT 20,
          \`repeat_limit\` INT NOT NULL DEFAULT 5,
          \`action\` VARCHAR(16) NOT NULL DEFAULT 'warn',
          \`mute_seconds\` INT NOT NULL DEFAULT 60,
          \`blacklist_json\` TEXT NOT NULL,
          \`updated_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
          PRIMARY KEY (\`group_openid\`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

        `CREATE TABLE IF NOT EXISTS ${this.t('mod_violations')} (
          \`id\` BIGINT NOT NULL AUTO_INCREMENT,
          \`group_openid\` VARCHAR(255) NOT NULL DEFAULT '',
          \`user_openid\` VARCHAR(255) NOT NULL DEFAULT '',
          \`reason\` VARCHAR(255) NOT NULL DEFAULT '',
          \`action\` VARCHAR(32) NOT NULL DEFAULT '',
          \`created_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
          PRIMARY KEY (\`id\`),
          KEY \`idx_violation_group\` (\`group_openid\`, \`id\`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

        `CREATE TABLE IF NOT EXISTS ${this.t('mutes')} (
          \`id\` BIGINT NOT NULL AUTO_INCREMENT,
          \`group_openid\` VARCHAR(255) NOT NULL DEFAULT '',
          \`member_openid\` VARCHAR(255) NOT NULL DEFAULT '',
          \`member_name\` VARCHAR(100) NOT NULL DEFAULT '',
          \`action\` VARCHAR(16) NOT NULL DEFAULT 'mute',
          \`seconds\` INT NOT NULL DEFAULT 0,
          \`reason\` VARCHAR(255) NOT NULL DEFAULT '',
          \`operator_openid\` VARCHAR(255) NOT NULL DEFAULT '',
          \`operator_name\` VARCHAR(100) NOT NULL DEFAULT '',
          \`expire_at\` DATETIME(3) DEFAULT NULL,
          \`revoked\` TINYINT(1) NOT NULL DEFAULT 0,
          \`auto_renew\` TINYINT(1) NOT NULL DEFAULT 0,
          \`renew_until\` DATETIME(3) DEFAULT NULL,
          \`created_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
          PRIMARY KEY (\`id\`),
          KEY \`idx_mutes_member\` (\`group_openid\`, \`member_openid\`, \`id\`),
          KEY \`idx_mutes_created\` (\`created_at\`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

        `CREATE TABLE IF NOT EXISTS ${this.t('schedules')} (
          \`id\` BIGINT NOT NULL AUTO_INCREMENT,
          \`scene\` VARCHAR(10) NOT NULL,
          \`openid\` VARCHAR(255) NOT NULL,
          \`kind\` VARCHAR(10) NOT NULL,
          \`spec\` VARCHAR(255) NOT NULL,
          \`content\` TEXT NOT NULL,
          \`enabled\` TINYINT(1) NOT NULL DEFAULT 1,
          \`next_run\` DATETIME(3) DEFAULT NULL,
          \`last_run\` DATETIME(3) DEFAULT NULL,
          \`created_by\` VARCHAR(255) NOT NULL DEFAULT '',
          \`created_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
          PRIMARY KEY (\`id\`),
          KEY \`idx_schedule_due\` (\`enabled\`, \`next_run\`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

        // 活动主表：一个群可以有多场，状态由 tickActivities 按时间推进。
        `CREATE TABLE IF NOT EXISTS ${this.t('activities')} (
          \`id\` BIGINT NOT NULL AUTO_INCREMENT,
          \`group_openid\` VARCHAR(255) NOT NULL,
          \`title\` VARCHAR(120) NOT NULL,
          \`description\` VARCHAR(1000) NOT NULL DEFAULT '',
          \`start_at\` DATETIME(3) NOT NULL,
          \`end_at\` DATETIME(3) DEFAULT NULL,
          \`signup_until\` DATETIME(3) DEFAULT NULL,
          \`capacity\` INT NOT NULL DEFAULT 0,
          \`status\` VARCHAR(16) NOT NULL DEFAULT 'open',
          \`remind_before\` VARCHAR(64) NOT NULL DEFAULT '30,5',
          \`mention_all\` TINYINT NOT NULL DEFAULT 0,
          \`created_by\` VARCHAR(255) NOT NULL DEFAULT '',
          \`notify_count\` INT NOT NULL DEFAULT 0,
          \`created_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
          \`updated_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
          PRIMARY KEY (\`id\`),
          KEY \`idx_activity_group\` (\`group_openid\`, \`status\`, \`start_at\`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

        // 活动模板：一键复用，同名覆盖（一个群一套名字）。
        `CREATE TABLE IF NOT EXISTS ${this.t('activity_templates')} (
          \`id\` BIGINT NOT NULL AUTO_INCREMENT,
          \`group_openid\` VARCHAR(255) NOT NULL,
          \`name\` VARCHAR(60) NOT NULL,
          \`title\` VARCHAR(120) NOT NULL,
          \`description\` VARCHAR(1000) NOT NULL DEFAULT '',
          \`duration_min\` INT NOT NULL DEFAULT 120,
          \`capacity\` INT NOT NULL DEFAULT 0,
          \`remind_before\` VARCHAR(64) NOT NULL DEFAULT '30,5',
          \`mention_all\` TINYINT NOT NULL DEFAULT 0,
          \`created_by\` VARCHAR(255) NOT NULL DEFAULT '',
          \`use_count\` INT NOT NULL DEFAULT 0,
          \`created_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
          \`updated_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
          PRIMARY KEY (\`id\`),
          UNIQUE KEY \`uk_activity_template\` (\`group_openid\`, \`name\`),
          KEY \`idx_activity_template_group\` (\`group_openid\`, \`use_count\`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

        // 图库：早安 / 晚安配图池。path 存相对路径，发送时拼媒体基址（换域名只改一处）。
        `CREATE TABLE IF NOT EXISTS ${this.t('greeting_images')} (
          \`id\` BIGINT NOT NULL AUTO_INCREMENT,
          \`kind\` VARCHAR(16) NOT NULL DEFAULT 'both',
          \`path\` VARCHAR(500) NOT NULL,
          \`width\` INT NOT NULL DEFAULT 0,
          \`height\` INT NOT NULL DEFAULT 0,
          \`bytes\` INT NOT NULL DEFAULT 0,
          -- 图库不只存图片：media_type = image / video / audio / file
          \`media_type\` VARCHAR(16) NOT NULL DEFAULT 'image',
          -- 原始文件名 / 链接标题
          \`name\` VARCHAR(255) NOT NULL DEFAULT '',
          -- 链接型条目（消息里的 QQ 附件链接）的预计过期时间；本地文件为 NULL
          \`expires_at\` DATETIME(3) NULL DEFAULT NULL,
          \`enabled\` TINYINT NOT NULL DEFAULT 1,
          \`use_count\` INT NOT NULL DEFAULT 0,
          \`last_used_at\` DATETIME(3) NULL DEFAULT NULL,
          \`created_by\` VARCHAR(255) NOT NULL DEFAULT '',
          \`created_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
          \`updated_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
          PRIMARY KEY (\`id\`),
          KEY \`idx_greeting_pick\` (\`enabled\`, \`kind\`, \`last_used_at\`),
          KEY \`idx_greeting_path\` (\`path\`(191))
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

        // 报名表：一个活动一个人只留一条，取消是改状态而不是删行，方便统计。
        `CREATE TABLE IF NOT EXISTS ${this.t('activity_signups')} (
          \`id\` BIGINT NOT NULL AUTO_INCREMENT,
          \`activity_id\` BIGINT NOT NULL,
          \`openid\` VARCHAR(255) NOT NULL,
          \`name\` VARCHAR(255) NOT NULL DEFAULT '',
          \`note\` VARCHAR(500) NOT NULL DEFAULT '',
          \`status\` VARCHAR(16) NOT NULL DEFAULT 'signed',
          \`signed_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
          \`updated_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
          PRIMARY KEY (\`id\`),
          UNIQUE KEY \`uk_activity_user\` (\`activity_id\`, \`openid\`),
          KEY \`idx_activity_signup_status\` (\`activity_id\`, \`status\`, \`signed_at\`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

        `CREATE TABLE IF NOT EXISTS ${this.t('game_stats')} (
          \`user_openid\` VARCHAR(255) NOT NULL,
          \`data_json\` TEXT NOT NULL,
          \`updated_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
          PRIMARY KEY (\`user_openid\`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

        `CREATE TABLE IF NOT EXISTS ${this.t('feeds')} (
          \`id\` BIGINT NOT NULL AUTO_INCREMENT,
          \`scene\` VARCHAR(10) NOT NULL,
          \`openid\` VARCHAR(255) NOT NULL,
          \`url\` VARCHAR(1000) NOT NULL,
          \`keyword\` VARCHAR(255) NOT NULL DEFAULT '',
          \`last_guid\` VARCHAR(500) NOT NULL DEFAULT '',
          \`enabled\` TINYINT(1) NOT NULL DEFAULT 1,
          \`created_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
          PRIMARY KEY (\`id\`),
          KEY \`idx_feed_enabled\` (\`enabled\`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

        `CREATE TABLE IF NOT EXISTS ${this.t('member_profiles')} (
          \`openid\` VARCHAR(255) NOT NULL,
          \`scene\` VARCHAR(10) NOT NULL DEFAULT '',
          \`note\` VARCHAR(500) NOT NULL DEFAULT '',
          \`tags_json\` VARCHAR(1000) NOT NULL DEFAULT '[]',
          \`favorite\` TINYINT(1) NOT NULL DEFAULT 0,
          \`updated_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
          PRIMARY KEY (\`openid\`, \`scene\`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

        `CREATE TABLE IF NOT EXISTS ${this.t('gacha_logs')} (
          \`id\` BIGINT NOT NULL AUTO_INCREMENT,
          \`user_openid\` VARCHAR(255) NOT NULL,
          \`name\` VARCHAR(100) NOT NULL DEFAULT '',
          \`scene\` VARCHAR(10) NOT NULL DEFAULT '',
          \`group_openid\` VARCHAR(255) NOT NULL DEFAULT '',
          \`card_id\` VARCHAR(64) NOT NULL,
          \`card_name\` VARCHAR(100) NOT NULL,
          \`rarity\` VARCHAR(4) NOT NULL,
          \`created_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
          PRIMARY KEY (\`id\`),
          KEY \`idx_gacha_user\` (\`user_openid\`, \`id\`),
          KEY \`idx_gacha_rarity\` (\`rarity\`, \`id\`),
          KEY \`idx_gacha_created\` (\`created_at\`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

        `CREATE TABLE IF NOT EXISTS ${this.t('guilds')} (
          \`id\` BIGINT NOT NULL AUTO_INCREMENT,
          \`name\` VARCHAR(32) NOT NULL,
          \`notice\` VARCHAR(500) NOT NULL DEFAULT '',
          \`description\` VARCHAR(1000) NOT NULL DEFAULT '',
          \`owner_openid\` VARCHAR(255) NOT NULL,
          \`join_mode\` VARCHAR(10) NOT NULL DEFAULT 'approve',
          \`created_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
          PRIMARY KEY (\`id\`),
          UNIQUE KEY \`uq_guild_name\` (\`name\`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

        `CREATE TABLE IF NOT EXISTS ${this.t('guild_members')} (
          \`guild_id\` BIGINT NOT NULL,
          \`user_openid\` VARCHAR(255) NOT NULL,
          \`role\` VARCHAR(10) NOT NULL DEFAULT 'member',
          \`display_name\` VARCHAR(255) NOT NULL DEFAULT '',
          \`contribution\` INT NOT NULL DEFAULT 0,
          \`chat_points\` INT NOT NULL DEFAULT 0,
          \`donated_points\` INT NOT NULL DEFAULT 0,
          \`joined_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
          \`last_active\` DATETIME(3) DEFAULT NULL,
          PRIMARY KEY (\`guild_id\`, \`user_openid\`),
          UNIQUE KEY \`uq_guild_member\` (\`user_openid\`),
          KEY \`idx_guild_contribution\` (\`guild_id\`, \`contribution\`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

        `CREATE TABLE IF NOT EXISTS ${this.t('guild_requests')} (
          \`id\` BIGINT NOT NULL AUTO_INCREMENT,
          \`guild_id\` BIGINT NOT NULL,
          \`user_openid\` VARCHAR(255) NOT NULL,
          \`display_name\` VARCHAR(255) NOT NULL DEFAULT '',
          \`created_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
          PRIMARY KEY (\`id\`),
          UNIQUE KEY \`uq_guild_request\` (\`guild_id\`, \`user_openid\`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

        `CREATE TABLE IF NOT EXISTS ${this.t('guild_announcements')} (
          \`id\` BIGINT NOT NULL AUTO_INCREMENT,
          \`guild_id\` BIGINT NOT NULL,
          \`author_openid\` VARCHAR(255) NOT NULL DEFAULT '',
          \`author_name\` VARCHAR(255) NOT NULL DEFAULT '',
          \`content\` VARCHAR(500) NOT NULL,
          \`at_all\` TINYINT(1) NOT NULL DEFAULT 0,
          \`created_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
          PRIMARY KEY (\`id\`),
          KEY \`idx_guild_announcement\` (\`guild_id\`, \`id\`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

        `CREATE TABLE IF NOT EXISTS ${this.t('guild_seasons')} (
          \`id\` BIGINT NOT NULL AUTO_INCREMENT,
          \`seq\` INT NOT NULL,
          \`name\` VARCHAR(40) NOT NULL,
          \`status\` VARCHAR(10) NOT NULL DEFAULT 'active',
          \`starts_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
          \`ends_at\` DATETIME(3) NOT NULL,
          \`created_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
          PRIMARY KEY (\`id\`),
          UNIQUE KEY \`uq_guild_season_seq\` (\`seq\`),
          KEY \`idx_guild_season_status\` (\`status\`, \`id\`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

        `CREATE TABLE IF NOT EXISTS ${this.t('guild_wars')} (
          \`id\` BIGINT NOT NULL AUTO_INCREMENT,
          \`season_id\` BIGINT NOT NULL,
          \`round\` INT NOT NULL DEFAULT 1,
          \`status\` VARCHAR(10) NOT NULL DEFAULT 'signup',
          \`guild_a\` BIGINT NOT NULL,
          \`guild_b\` BIGINT DEFAULT NULL,
          \`a_score\` INT NOT NULL DEFAULT 0,
          \`b_score\` INT NOT NULL DEFAULT 0,
          \`a_flags\` TINYINT NOT NULL DEFAULT 0,
          \`b_flags\` TINYINT NOT NULL DEFAULT 0,
          \`a_power\` INT NOT NULL DEFAULT 0,
          \`b_power\` INT NOT NULL DEFAULT 0,
          \`signup_until\` DATETIME(3) DEFAULT NULL,
          \`starts_at\` DATETIME(3) DEFAULT NULL,
          \`ends_at\` DATETIME(3) DEFAULT NULL,
          \`winner_id\` BIGINT DEFAULT NULL,
          \`mvp_openid\` VARCHAR(255) NOT NULL DEFAULT '',
          \`mvp_name\` VARCHAR(255) NOT NULL DEFAULT '',
          \`note\` VARCHAR(255) NOT NULL DEFAULT '',
          \`created_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
          \`settled_at\` DATETIME(3) DEFAULT NULL,
          PRIMARY KEY (\`id\`),
          KEY \`idx_guild_war_season\` (\`season_id\`, \`id\`),
          KEY \`idx_guild_war_a\` (\`guild_a\`, \`status\`),
          KEY \`idx_guild_war_b\` (\`guild_b\`, \`status\`),
          KEY \`idx_guild_war_status\` (\`status\`, \`signup_until\`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

        `CREATE TABLE IF NOT EXISTS ${this.t('guild_war_players')} (
          \`war_id\` BIGINT NOT NULL,
          \`guild_id\` BIGINT NOT NULL,
          \`user_openid\` VARCHAR(255) NOT NULL,
          \`display_name\` VARCHAR(255) NOT NULL DEFAULT '',
          \`lane\` VARCHAR(10) NOT NULL DEFAULT 'center',
          \`power\` INT NOT NULL DEFAULT 0,
          \`score\` INT NOT NULL DEFAULT 0,
          \`is_starter\` TINYINT(1) NOT NULL DEFAULT 1,
          \`signed_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
          \`updated_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
          PRIMARY KEY (\`war_id\`, \`user_openid\`),
          KEY \`idx_guild_war_player\` (\`war_id\`, \`guild_id\`, \`score\`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

        `CREATE TABLE IF NOT EXISTS ${this.t('guild_war_flags')} (
          \`war_id\` BIGINT NOT NULL,
          \`lane\` VARCHAR(10) NOT NULL,
          \`guild_id\` BIGINT NOT NULL,
          \`captured_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
          PRIMARY KEY (\`war_id\`, \`lane\`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

        `CREATE TABLE IF NOT EXISTS ${this.t('guild_war_events')} (
          \`id\` BIGINT NOT NULL AUTO_INCREMENT,
          \`war_id\` BIGINT NOT NULL,
          \`guild_id\` BIGINT NOT NULL DEFAULT 0,
          \`user_openid\` VARCHAR(255) NOT NULL DEFAULT '',
          \`kind\` VARCHAR(16) NOT NULL,
          \`points\` INT NOT NULL DEFAULT 0,
          \`note\` VARCHAR(255) NOT NULL DEFAULT '',
          \`created_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
          PRIMARY KEY (\`id\`),
          KEY \`idx_guild_war_event\` (\`war_id\`, \`id\`),
          KEY \`idx_guild_war_event_kind\` (\`war_id\`, \`kind\`, \`created_at\`),
          KEY \`idx_guild_war_event_user\` (\`war_id\`, \`user_openid\`, \`kind\`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

        `CREATE TABLE IF NOT EXISTS ${this.t('guild_war_stats')} (
          \`guild_id\` BIGINT NOT NULL,
          \`season_id\` BIGINT NOT NULL,
          \`played\` INT NOT NULL DEFAULT 0,
          \`wins\` INT NOT NULL DEFAULT 0,
          \`losses\` INT NOT NULL DEFAULT 0,
          \`draws\` INT NOT NULL DEFAULT 0,
          \`points\` INT NOT NULL DEFAULT 0,
          \`streak\` INT NOT NULL DEFAULT 0,
          \`best_streak\` INT NOT NULL DEFAULT 0,
          \`flags_for\` INT NOT NULL DEFAULT 0,
          \`flags_against\` INT NOT NULL DEFAULT 0,
          \`score_for\` INT NOT NULL DEFAULT 0,
          \`score_against\` INT NOT NULL DEFAULT 0,
          \`mvp_count\` INT NOT NULL DEFAULT 0,
          \`updated_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
          PRIMARY KEY (\`guild_id\`, \`season_id\`),
          KEY \`idx_guild_war_stats\` (\`season_id\`, \`points\`, \`wins\`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

        `CREATE TABLE IF NOT EXISTS ${this.t('settings')} (
          \`k\` VARCHAR(64) NOT NULL,
          \`v\` TEXT NOT NULL,
          \`updated_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
          PRIMARY KEY (\`k\`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

        `CREATE TABLE IF NOT EXISTS ${this.t('meta')} (
          \`k\` VARCHAR(64) NOT NULL,
          \`v\` VARCHAR(255) NOT NULL DEFAULT '',
          PRIMARY KEY (\`k\`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

        `CREATE TABLE IF NOT EXISTS ${this.t('favor_bot')} (
          \`openid\` VARCHAR(255) NOT NULL,
          \`name\` VARCHAR(255) NOT NULL DEFAULT '',
          \`score\` INT NOT NULL DEFAULT 0,
          \`today_score\` INT NOT NULL DEFAULT 0,
          \`today_date\` DATE DEFAULT NULL,
          \`last_gain_at\` DATETIME(3) DEFAULT NULL,
          \`created_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
          \`updated_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
          PRIMARY KEY (\`openid\`),
          KEY \`idx_favor_bot_score\` (\`score\`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

        `CREATE TABLE IF NOT EXISTS ${this.t('favor_pairs')} (
          \`from_openid\` VARCHAR(255) NOT NULL,
          \`to_openid\` VARCHAR(255) NOT NULL,
          \`from_name\` VARCHAR(255) NOT NULL DEFAULT '',
          \`to_name\` VARCHAR(255) NOT NULL DEFAULT '',
          \`score\` INT NOT NULL DEFAULT 0,
          \`total_given\` INT NOT NULL DEFAULT 0,
          \`last_date\` DATE DEFAULT NULL,
          \`created_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
          \`updated_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
          PRIMARY KEY (\`from_openid\`, \`to_openid\`),
          KEY \`idx_favor_pairs_score\` (\`score\`),
          KEY \`idx_favor_pairs_to\` (\`to_openid\`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

        `CREATE TABLE IF NOT EXISTS ${this.t('favor_logs')} (
          \`id\` BIGINT NOT NULL AUTO_INCREMENT,
          \`kind\` VARCHAR(16) NOT NULL DEFAULT 'bot',
          \`from_openid\` VARCHAR(255) NOT NULL DEFAULT '',
          \`from_name\` VARCHAR(255) NOT NULL DEFAULT '',
          \`to_openid\` VARCHAR(255) NOT NULL DEFAULT '',
          \`to_name\` VARCHAR(255) NOT NULL DEFAULT '',
          \`delta\` INT NOT NULL DEFAULT 0,
          \`reason\` VARCHAR(32) NOT NULL DEFAULT '',
          \`message\` VARCHAR(255) NOT NULL DEFAULT '',
          \`scene\` VARCHAR(16) NOT NULL DEFAULT '',
          \`group_openid\` VARCHAR(255) NOT NULL DEFAULT '',
          \`day\` VARCHAR(10) NOT NULL DEFAULT '',
          \`created_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
          PRIMARY KEY (\`id\`),
          KEY \`idx_favor_logs_created\` (\`created_at\`),
          KEY \`idx_favor_logs_from_day\` (\`from_openid\`, \`kind\`, \`day\`),
          KEY \`idx_favor_logs_kind\` (\`kind\`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

        `CREATE TABLE IF NOT EXISTS ${this.t('achievements')} (
          \`openid\` VARCHAR(255) NOT NULL,
          \`code\` VARCHAR(64) NOT NULL,
          \`unlocked_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
          PRIMARY KEY (\`openid\`, \`code\`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

        `CREATE TABLE IF NOT EXISTS ${this.t('race_bets')} (
          \`id\` BIGINT NOT NULL AUTO_INCREMENT,
          \`day\` VARCHAR(10) NOT NULL,
          \`openid\` VARCHAR(255) NOT NULL,
          \`name\` VARCHAR(255) NOT NULL DEFAULT '',
          \`horse\` TINYINT NOT NULL DEFAULT 0,
          \`stake\` INT NOT NULL DEFAULT 0,
          \`odds\` DECIMAL(6,2) NOT NULL DEFAULT 1.00,
          \`checkin_key\` VARCHAR(255) NOT NULL DEFAULT '',
          \`settled\` TINYINT(1) NOT NULL DEFAULT 0,
          \`won\` TINYINT(1) NOT NULL DEFAULT 0,
          \`payout\` INT NOT NULL DEFAULT 0,
          \`created_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
          PRIMARY KEY (\`id\`),
          KEY \`idx_race_day\` (\`day\`, \`settled\`),
          KEY \`idx_race_user\` (\`openid\`, \`day\`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

        `CREATE TABLE IF NOT EXISTS ${this.t('wheel_logs')} (
          \`id\` BIGINT NOT NULL AUTO_INCREMENT,
          \`openid\` VARCHAR(255) NOT NULL,
          \`name\` VARCHAR(255) NOT NULL DEFAULT '',
          \`prize\` VARCHAR(64) NOT NULL DEFAULT '',
          \`delta\` INT NOT NULL DEFAULT 0,
          \`day\` VARCHAR(10) NOT NULL DEFAULT '',
          \`created_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
          PRIMARY KEY (\`id\`),
          KEY \`idx_wheel_user_day\` (\`openid\`, \`day\`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

        `CREATE TABLE IF NOT EXISTS ${this.t('bombs')} (
          \`group_openid\` VARCHAR(255) NOT NULL,
          \`low\` INT NOT NULL DEFAULT 1,
          \`high\` INT NOT NULL DEFAULT 100,
          \`secret\` INT NOT NULL DEFAULT 0,
          \`active\` TINYINT(1) NOT NULL DEFAULT 1,
          \`started_by\` VARCHAR(255) NOT NULL DEFAULT '',
          \`guess_count\` INT NOT NULL DEFAULT 0,
          \`started_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
          \`updated_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
          PRIMARY KEY (\`group_openid\`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

        `CREATE TABLE IF NOT EXISTS ${this.t('votes')} (
          \`id\` BIGINT NOT NULL AUTO_INCREMENT,
          \`group_openid\` VARCHAR(255) NOT NULL DEFAULT '',
          \`title\` VARCHAR(200) NOT NULL DEFAULT '',
          \`options_json\` TEXT NOT NULL,
          \`created_by\` VARCHAR(255) NOT NULL DEFAULT '',
          \`created_by_name\` VARCHAR(255) NOT NULL DEFAULT '',
          \`closed\` TINYINT(1) NOT NULL DEFAULT 0,
          \`created_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
          PRIMARY KEY (\`id\`),
          KEY \`idx_vote_group\` (\`group_openid\`, \`closed\`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

        `CREATE TABLE IF NOT EXISTS ${this.t('vote_ballots')} (
          \`vote_id\` BIGINT NOT NULL,
          \`user_openid\` VARCHAR(255) NOT NULL,
          \`name\` VARCHAR(255) NOT NULL DEFAULT '',
          \`option_index\` INT NOT NULL DEFAULT 0,
          \`updated_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
          PRIMARY KEY (\`vote_id\`, \`user_openid\`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

        `CREATE TABLE IF NOT EXISTS ${this.t('pets')} (
          \`group_openid\` VARCHAR(255) NOT NULL,
          \`name\` VARCHAR(64) NOT NULL DEFAULT '',
          \`exp\` INT NOT NULL DEFAULT 0,
          \`feeds\` INT NOT NULL DEFAULT 0,
          \`last_fed_by\` VARCHAR(255) NOT NULL DEFAULT '',
          \`last_fed_at\` DATETIME(3) DEFAULT NULL,
          \`created_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
          \`updated_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
          PRIMARY KEY (\`group_openid\`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

        `CREATE TABLE IF NOT EXISTS ${this.t('bonds')} (
          \`a_openid\` VARCHAR(255) NOT NULL,
          \`b_openid\` VARCHAR(255) NOT NULL,
          \`a_name\` VARCHAR(255) NOT NULL DEFAULT '',
          \`b_name\` VARCHAR(255) NOT NULL DEFAULT '',
          \`created_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
          PRIMARY KEY (\`a_openid\`, \`b_openid\`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
        `CREATE TABLE IF NOT EXISTS ${this.t('love_saves')} (
          \`openid\` VARCHAR(255) NOT NULL,
          \`character_id\` VARCHAR(64) NOT NULL,
          \`chapter\` INT NOT NULL DEFAULT 0,
          \`affection\` INT NOT NULL DEFAULT 0,
          \`trust\` INT NOT NULL DEFAULT 0,
          \`heart\` INT NOT NULL DEFAULT 0,
          \`ending\` VARCHAR(32) NOT NULL DEFAULT '',
          \`updated_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
          PRIMARY KEY (\`openid\`, \`character_id\`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

        'CREATE TABLE IF NOT EXISTS ' + this.t('soup_games') + ' (' +
          ' id BIGINT NOT NULL AUTO_INCREMENT,' +
          ' scene_key VARCHAR(255) NOT NULL,' +
          ' puzzle_id INT NOT NULL,' +
          " status VARCHAR(16) NOT NULL DEFAULT 'playing'," +
          " started_by VARCHAR(255) NOT NULL DEFAULT ''," +
          " started_by_name VARCHAR(255) NOT NULL DEFAULT ''," +
          " solved_by VARCHAR(255) NOT NULL DEFAULT ''," +
          " solved_by_name VARCHAR(255) NOT NULL DEFAULT ''," +
          ' questions INT NOT NULL DEFAULT 0,' +
          ' hints INT NOT NULL DEFAULT 0,' +
          " day VARCHAR(10) NOT NULL DEFAULT ''," +
          ' finished_at DATETIME(3) DEFAULT NULL,' +
          ' created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),' +
          ' updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),' +
          ' PRIMARY KEY (id),' +
          ' KEY idx_soup_scene (scene_key, status),' +
          ' KEY idx_soup_day (day)' +
        ') ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci',
      ];
      for (const statement of ddl) await conn.query(statement);
      this.log.info('数据库表已就绪', { database: this.dbName, prefix: this.prefix, tables: ddl.length });
      await this.migrateCheckinColumns(conn);
      await this.migrateGroupConfigColumns(conn);
      await this.migrateMemberNameColumns(conn);
      await this.migrateMemberGroups(conn);
      // 群友进出：`in_group` 记当前是否还在这个群，`left_at` 记退群时间（只留历史，不删档）
      await this.ensureColumn(conn, 'member_groups', 'in_group', '`in_group` TINYINT(1) NOT NULL DEFAULT 1');
      await this.ensureColumn(conn, 'member_groups', 'left_at', '`left_at` DATETIME(3) DEFAULT NULL');
      // Q 群管家（qun.qq.com）导入：QQ 号 + 入群时间 + 群内最后发言 + 身份，官方事件里拿不到这些
      await this.ensureColumn(conn, 'members', 'qq_uin', "`qq_uin` VARCHAR(20) NOT NULL DEFAULT ''");
      await this.ensureColumn(conn, 'member_groups', 'qq_uin', "`qq_uin` VARCHAR(20) NOT NULL DEFAULT ''");
      await this.ensureColumn(conn, 'member_groups', 'join_at', '`join_at` DATETIME(3) DEFAULT NULL');
      await this.ensureColumn(conn, 'member_groups', 'last_speak_at', '`last_speak_at` DATETIME(3) DEFAULT NULL');
      await this.ensureColumn(conn, 'member_groups', 'qun_role', '`qun_role` TINYINT NOT NULL DEFAULT 0');
      await this.ensureColumn(conn, 'member_groups', 'qun_synced_at', '`qun_synced_at` DATETIME(3) DEFAULT NULL');
      // 20261223：离开方式（自己退的 left / 被踢的 kicked）与踢人记录
      await this.ensureColumn(conn, 'member_groups', 'leave_kind', "`leave_kind` VARCHAR(16) NOT NULL DEFAULT ''");
      await this.ensureColumn(conn, 'member_groups', 'kicked_by', "`kicked_by` VARCHAR(255) NOT NULL DEFAULT ''");
      await this.ensureColumn(conn, 'member_groups', 'kicked_at', '`kicked_at` DATETIME(3) DEFAULT NULL');
      // 20261225：群名片按群单独记（同一个人不同群的群名片不一样）
      await this.ensureColumn(conn, 'member_groups', 'group_card', "`group_card` VARCHAR(255) NOT NULL DEFAULT ''");
      // 20261225：消息附件（图片 / 视频 / 语音 / 文件的官方链接）JSON
      await this.ensureColumn(conn, 'messages', 'attachments', '`attachments` MEDIUMTEXT NULL');
      // 20261225：结构化卡片（小程序 / 分享卡片）JSON
      await this.ensureColumn(conn, 'messages', 'ark_data', '`ark_data` MEDIUMTEXT NULL');
      // 20261225：图库不只存图片：媒体类型 + 原始文件名
      await this.ensureColumn(conn, 'greeting_images', 'media_type', "`media_type` VARCHAR(16) NOT NULL DEFAULT 'image'");
      await this.ensureColumn(conn, 'greeting_images', 'name', "`name` VARCHAR(255) NOT NULL DEFAULT ''");
      // 20261225：消息附件链接自动进图库：kind='media'，链接预计过期时间 expires_at
      await this.ensureColumn(conn, 'greeting_images', 'expires_at', '`expires_at` DATETIME(3) NULL DEFAULT NULL');
      await this.ensureColumn(conn, 'groups', 'group_code', "`group_code` VARCHAR(20) NOT NULL DEFAULT ''");
      await this.ensureColumn(conn, 'custom_commands', 'aliases', "`aliases` VARCHAR(1000) NOT NULL DEFAULT ''");
      await this.ensureColumn(conn, 'guilds', 'description', "`description` VARCHAR(1000) NOT NULL DEFAULT ''");
      // 活动 @全体成员：老库补列，新库建表时已带
      await this.ensureColumn(conn, 'activities', 'mention_all', '`mention_all` TINYINT NOT NULL DEFAULT 0');
      await this.migrateMemberGroupCards(conn);
      await this.migrateLogTimezone(conn);
    } finally {
      conn.release();
    }
    const imported = await this.migrate();
    await this.migrateUnifiedPoints();
    return imported;
  }

  /**
   * 一次性把旧的「钓鱼积分」（`game_stats.coins`）并入唯一积分账户（`bot_checkins.points`）。
   * 统一后钓鱼和签到都往同一份积分里加，`coins` 只作历史字段并在合并后清零。
   * 用 `bot_meta.points_unified` 幂等，重复启动不会重复加。
   */
  private async migrateUnifiedPoints(): Promise<void> {
    try {
      const marks = await this.q<RowDataPacket[]>(
        `SELECT \`v\` FROM ${this.t('meta')} WHERE \`k\` = 'points_unified'`,
      );
      if (marks.length > 0) return;
      const rows = await this.q<RowDataPacket[]>(
        `SELECT \`user_openid\` AS \`openid\`, \`data_json\` AS \`dataJson\` FROM ${this.t('game_stats')}`,
      );
      let merged = 0;
      for (const row of rows) {
        const openid = String(row.openid ?? '');
        let data: Record<string, unknown>;
        try {
          data = JSON.parse(String(row.dataJson ?? '{}')) as Record<string, unknown>;
        } catch {
          continue;
        }
        const coins = Math.floor(Number(data.coins ?? 0));
        if (!openid || !Number.isFinite(coins) || coins <= 0) continue;
        // 优先并到已有签到行（群聊优先），都没有才新建群聊账户
        const existing = (await this.getCheckin(`group:${openid}`)) ?? (await this.getCheckin(`c2c:${openid}`));
        const key = existing?.key ?? `group:${openid}`;
        let name = existing?.name ?? '';
        if (!name) {
          const memberRows = await this.q<RowDataPacket[]>(
            `SELECT \`name\` FROM ${this.t('members')} WHERE \`openid\` = ? LIMIT 1`,
            [openid],
          );
          name = String(memberRows[0]?.name ?? '');
        }
        // 旧钓鱼币本质是钓鱼收入，标记来源，经验按 20% 折算
        await this.addCheckinPoints(key, name, coins, 'fish');
        data.coins = 0;
        await this.setGameData(openid, JSON.stringify(data));
        merged += 1;
      }
      await this.q(
        `INSERT INTO ${this.t('meta')} (\`k\`, \`v\`) VALUES ('points_unified', '1')
         ON DUPLICATE KEY UPDATE \`v\` = '1'`,
      );
      if (merged > 0) this.log.info('钓鱼积分已并入统一积分账户', { users: merged });
    } catch (error) {
      this.log.warn('钓鱼积分合并失败，跳过', { error: String(error) });
    }
  }

  /**
   * 老库补列：签到表加 `spent_points`（抽卡花掉的积分）与 `fish_points`（钓鱼累计收入）。
   * 等级/经验按 `points + spent_points` 计算，所以花积分抽卡不会掉级；
   * 钓鱼收入只按 20% 折算经验，所以需要单独记一份来源。
   */
  private async migrateCheckinColumns(conn: PoolConnection): Promise<void> {
    await this.ensureColumn(conn, 'checkins', 'spent_points', '`spent_points` INT NOT NULL DEFAULT 0');
    await this.ensureColumn(conn, 'checkins', 'fish_points', '`fish_points` INT NOT NULL DEFAULT 0');
  }

  /** 老库补列：群配置加 `chat_enabled`（本群是否允许机器人接闲聊）。 */
  private async migrateGroupConfigColumns(conn: PoolConnection): Promise<void> {
    await this.ensureColumn(conn, 'group_config', 'chat_enabled', '`chat_enabled` TINYINT(1) DEFAULT NULL');
  }

  /**
   * 老库补列：群友表拆出「群昵称」和「QQ 名字」。
   * 旧版只有一个 `name`，群里取群名片、私聊取 QQ 名字，两个值来回覆盖，
   * 结果把「群名片 ↔ QQ 名字」误记成改名。这里补列 + 从历史消息回填一次，
   * 并把已经误记的这类记录删掉（用 `bot_meta` 幂等，只跑一次）。
   */
  private async migrateMemberNameColumns(conn: PoolConnection): Promise<void> {
    await this.ensureColumn(conn, 'members', 'group_name', '`group_name` VARCHAR(255) NOT NULL DEFAULT \'\'');
    await this.ensureColumn(conn, 'members', 'c2c_name', '`c2c_name` VARCHAR(255) NOT NULL DEFAULT \'\'');
    await this.ensureColumn(conn, 'members', 'last_group_openid', '`last_group_openid` VARCHAR(255) NOT NULL DEFAULT \'\'');
    try {
      const [marks] = await conn.query<RowDataPacket[]>(
        `SELECT \`v\` FROM ${this.t('meta')} WHERE \`k\` = 'member_name_split'`,
      );
      if (marks.length > 0) return;

      // 回填：每人最近一条群消息的昵称 = 群名片，最近一条私聊消息的昵称 = QQ 名字
      await conn.query(
        `UPDATE ${this.t('members')} m
         JOIN (SELECT \`user_openid\`, \`author_name\`,
                      ROW_NUMBER() OVER (PARTITION BY \`user_openid\` ORDER BY \`received_at\` DESC) AS \`rn\`
               FROM ${this.t('messages')} WHERE \`scene\` = 'group' AND \`author_name\` <> '') g
           ON g.\`user_openid\` = m.\`openid\` AND g.\`rn\` = 1
         SET m.\`group_name\` = g.\`author_name\`
         WHERE m.\`group_name\` = ''`,
      );
      await conn.query(
        `UPDATE ${this.t('members')} m
         JOIN (SELECT \`user_openid\`, \`author_name\`,
                      ROW_NUMBER() OVER (PARTITION BY \`user_openid\` ORDER BY \`received_at\` DESC) AS \`rn\`
               FROM ${this.t('messages')} WHERE \`scene\` = 'c2c' AND \`author_name\` <> '') c
           ON c.\`user_openid\` = m.\`openid\` AND c.\`rn\` = 1
         SET m.\`c2c_name\` = c.\`author_name\`
         WHERE m.\`c2c_name\` = ''`,
      );
      await conn.query(
        `UPDATE ${this.t('members')} m
         JOIN (SELECT \`user_openid\`, \`group_openid\`,
                      ROW_NUMBER() OVER (PARTITION BY \`user_openid\` ORDER BY \`received_at\` DESC) AS \`rn\`
               FROM ${this.t('messages')} WHERE \`scene\` = 'group' AND \`group_openid\` <> '') g
           ON g.\`user_openid\` = m.\`openid\` AND g.\`rn\` = 1
         SET m.\`last_group_openid\` = g.\`group_openid\`
         WHERE m.\`last_group_openid\` = ''`,
      );

      // 回填补刀：老库的消息可能已经被清过，但签到表按 `group:openid` / `c2c:openid` 存过当时的名字
      await conn.query(
        `UPDATE ${this.t('members')} m
         JOIN ${this.t('checkins')} c ON c.\`key\` = CONCAT('group:', m.\`openid\`)
         SET m.\`group_name\` = c.\`name\`
         WHERE m.\`group_name\` = '' AND c.\`name\` <> ''`,
      );
      await conn.query(
        `UPDATE ${this.t('members')} m
         JOIN ${this.t('checkins')} c ON c.\`key\` = CONCAT('c2c:', m.\`openid\`)
         SET m.\`c2c_name\` = c.\`name\`
         WHERE m.\`c2c_name\` = '' AND c.\`name\` <> ''`,
      );

      // 清掉「群名片 → QQ 名字」和「QQ 名字 → 群名片」这类被误判成改名的记录
      // （MySQL 在未选库的连接上不支持多表 DELETE，所以先查 id 再按 id 删）
      const [badRows] = await conn.query<RowDataPacket[]>(
        `SELECT h.\`id\` AS \`id\` FROM ${this.t('member_names')} h
         JOIN ${this.t('members')} m ON m.\`openid\` = h.\`openid\`
         WHERE m.\`group_name\` <> '' AND m.\`c2c_name\` <> '' AND (
               (h.\`scene\` = 'c2c' AND h.\`old_name\` = m.\`group_name\` AND h.\`new_name\` = m.\`c2c_name\`)
            OR (h.\`scene\` = 'group' AND h.\`old_name\` = m.\`c2c_name\` AND h.\`new_name\` = m.\`group_name\`)
         )`,
      );
      const badIds = badRows.map((row) => Number(row.id)).filter((id) => Number.isFinite(id));
      if (badIds.length > 0) {
        await conn.query(
          `DELETE FROM ${this.t('member_names')} WHERE \`id\` IN (${badIds.map(() => '?').join(',')})`,
          badIds,
        );
      }
      await conn.query(
        `INSERT INTO ${this.t('meta')} (\`k\`, \`v\`) VALUES ('member_name_split', '1')
         ON DUPLICATE KEY UPDATE \`v\` = '1'`,
      );
      if (badIds.length > 0) {
        this.log.info('已清理群名片/QQ 名字互相覆盖产生的误记改名', { rows: badIds.length });
      }
    } catch (error) {
      this.log.warn('群友名称拆列迁移失败，跳过', { error: String(error) });
    }
  }

  /**
   * 从历史消息回填「谁在哪个群」和「见过哪些群」。
   * 用 `bot_meta.member_groups_v1` 幂等，只跑一次；之后的增量由 `upsertMember` 写。
   */
  private async migrateMemberGroups(conn: PoolConnection): Promise<void> {
    try {
      const [marks] = await conn.query<RowDataPacket[]>(
        `SELECT \`v\` FROM ${this.t('meta')} WHERE \`k\` = 'member_groups_v1'`,
      );
      if (marks.length > 0) return;

      await conn.query(
        `INSERT INTO ${this.t('member_groups')}
           (\`openid\`, \`group_openid\`, \`message_count\`, \`first_seen\`, \`last_seen\`)
         SELECT \`user_openid\`, \`group_openid\`, COUNT(*), MIN(\`received_at\`), MAX(\`received_at\`)
         FROM ${this.t('messages')}
         WHERE \`scene\` = 'group' AND \`group_openid\` <> '' AND \`user_openid\` <> ''
         GROUP BY \`user_openid\`, \`group_openid\`
         ON DUPLICATE KEY UPDATE
           \`message_count\` = VALUES(\`message_count\`),
           \`first_seen\` = LEAST(\`first_seen\`, VALUES(\`first_seen\`)),
           \`last_seen\` = GREATEST(\`last_seen\`, VALUES(\`last_seen\`))`,
      );
      await conn.query(
        `INSERT INTO ${this.t('groups')} (\`group_openid\`, \`last_seen\`)
         SELECT \`group_openid\`, MAX(\`received_at\`) FROM ${this.t('messages')}
         WHERE \`group_openid\` <> '' GROUP BY \`group_openid\`
         ON DUPLICATE KEY UPDATE \`last_seen\` = GREATEST(\`last_seen\`, VALUES(\`last_seen\`))`,
      );
      // 发送目标里人工填的标签，可以当群名先用着（官方接口刷新会覆盖）
      await conn.query(
        `UPDATE ${this.t('groups')} g
         JOIN ${this.t('send_targets')} t ON t.\`scene\` = 'group' AND t.\`openid\` = g.\`group_openid\`
         SET g.\`name\` = t.\`label\`
         WHERE g.\`name\` = '' AND t.\`label\` <> ''`,
      );
      await conn.query(
        `INSERT INTO ${this.t('meta')} (\`k\`, \`v\`) VALUES ('member_groups_v1', '1')
         ON DUPLICATE KEY UPDATE \`v\` = '1'`,
      );
      this.log.info('已从历史消息回填群友-群归属');
    } catch (error) {
      this.log.warn('群友-群归属回填失败，跳过', { error: String(error) });
    }
  }

  /**
   * 群名片按群单独记（`member_groups.group_card`）：老库刚加列时一次性回填。
   * 1) 先用 `bot_members.group_name` 回填它最近说话的那个群（`last_group_openid`）；
   * 2) 其它群再从历史群消息里取每个人在该群最后说的名字。
   * 用 `bot_meta.member_group_card_v1` 幂等，只跑一次。
   */
  private async migrateMemberGroupCards(conn: PoolConnection): Promise<void> {
    try {
      const [marks] = await conn.query<RowDataPacket[]>(
        `SELECT \`v\` FROM ${this.t('meta')} WHERE \`k\` = 'member_group_card_v1'`,
      );
      if (marks.length > 0) return;
      // 先：最近说话的群（快）
      await conn.query(
        `UPDATE ${this.t('member_groups')} mg
         JOIN ${this.t('members')} m ON m.\`openid\` = mg.\`openid\`
         SET mg.\`group_card\` = m.\`group_name\`
         WHERE mg.\`group_card\` = '' AND m.\`group_name\` <> ''
           AND m.\`last_group_openid\` = mg.\`group_openid\``,
      );
      // 再：其它群从历史群消息里取最后一次说的名字（该成员在该群）
      await conn.query(
        `UPDATE ${this.t('member_groups')} mg
         JOIN (
           SELECT \`user_openid\`, \`group_openid\`,
                  SUBSTRING_INDEX(GROUP_CONCAT(\`author_name\` ORDER BY \`received_at\` DESC, \`id\` DESC SEPARATOR '\x1f'), '\x1f', 1) AS \`card\`
           FROM ${this.t('messages')}
           WHERE \`scene\` = 'group' AND \`author_name\` <> '' AND \`group_openid\` <> '' AND \`user_openid\` <> ''
           GROUP BY \`user_openid\`, \`group_openid\`
         ) x ON x.\`user_openid\` = mg.\`openid\` AND x.\`group_openid\` = mg.\`group_openid\`
         SET mg.\`group_card\` = x.\`card\`
         WHERE mg.\`group_card\` = ''`,
      );
      await conn.query(
        `INSERT INTO ${this.t('meta')} (\`k\`, \`v\`) VALUES ('member_group_card_v1', '1')
         ON DUPLICATE KEY UPDATE \`v\` = '1'`,
      );
      this.log.info('已回填各群群名片');
    } catch (error) {
      this.log.warn('各群群名片回填失败，跳过', { error: String(error) });
    }
  }

  /**
   * 幂等补列：MySQL 8 没有 ADD COLUMN IF NOT EXISTS，先用 information_schema 判断。
   * 失败只 warn 不阻断启动（老库没权限改表时，机器人仍能跑起来）。
   */
  private async ensureColumn(
    conn: PoolConnection,
    table: 'checkins' | 'group_config' | 'members' | 'member_groups' | 'custom_commands' | 'guilds' | 'groups' | 'activities' | 'messages' | 'greeting_images',
    column: string,
    ddl: string,
  ): Promise<void> {
    try {
      const [rows] = await conn.query<RowDataPacket[]>(
        `SELECT \`COLUMN_NAME\` AS \`name\` FROM information_schema.\`COLUMNS\`
         WHERE \`TABLE_SCHEMA\` = ? AND \`TABLE_NAME\` = ? AND \`COLUMN_NAME\` = ?`,
        [this.dbName, `${this.prefix}${table}`, column],
      );
      if (rows.length > 0) return;
      await conn.query(`ALTER TABLE ${this.t(table)} ADD COLUMN ${ddl}`);
      this.log.info('表已补充列', { table: `${this.prefix}${table}`, column });
    } catch (error) {
      this.log.warn('补列失败，跳过', { table, column, error: String(error) });
    }
  }

  /**
   * 旧版本把日志时间按 UTC 写库（其余表都是本地时间），这里一次性对齐到本地时间。
   * 用 bot_meta 做幂等标记，重复启动不会重复偏移。
   */
  private async migrateLogTimezone(conn: PoolConnection): Promise<void> {
    try {
      const [marks] = await conn.query<RowDataPacket[]>(
        `SELECT \`v\` FROM ${this.t('meta')} WHERE \`k\` = 'log_time_local'`,
      );
      if (marks.length > 0) return;
      // getTimezoneOffset 返回「本地比 UTC 晚的分钟数」的相反数，东八区为 -480
      const offsetMinutes = -new Date().getTimezoneOffset();
      if (offsetMinutes !== 0) {
        const [result] = await conn.query<ResultSetHeader>(
          `UPDATE ${this.t('logs')} SET \`time\` = DATE_ADD(\`time\`, INTERVAL ? MINUTE)`,
          [offsetMinutes],
        );
        if (result.affectedRows > 0) {
          this.log.info('历史日志时间已对齐本地时区', { rows: result.affectedRows, offsetMinutes });
        }
      }
      await conn.query(
        `INSERT INTO ${this.t('meta')} (\`k\`, \`v\`) VALUES ('log_time_local', '1')
         ON DUPLICATE KEY UPDATE \`v\` = '1'`,
      );
    } catch (error) {
      this.log.warn('日志时区迁移失败，跳过', { error: String(error) });
    }
  }

  /** 把旧 data/store.json 的数据导入 MySQL，重复执行不会重复插入。 */
  private async migrate(): Promise<number> {
    const file = path.resolve(process.cwd(), this.config.dataFile);
    if (!fs.existsSync(file)) return 0;
    let parsed: StoreFile;
    try {
      parsed = JSON.parse(fs.readFileSync(file, 'utf8')) as StoreFile;
    } catch {
      this.log.warn('旧数据文件解析失败，跳过迁移', { file });
      return 0;
    }

    let count = 0;
    try {
      for (const [key, record] of Object.entries(parsed.checkins ?? {})) {
        await this.q(
          `INSERT INTO ${this.t('checkins')} (\`key\`, \`name\`, \`last_date\`, \`streak\`, \`total\`, \`points\`)
           VALUES (?, ?, ?, ?, ?, ?)
           ON DUPLICATE KEY UPDATE \`name\`=VALUES(\`name\`), \`points\`=VALUES(\`points\`)`,
          [key, record.name ?? '', record.last || null, record.streak ?? 0, record.total ?? 0, record.points ?? 0],
        );
        count += 1;
      }
      for (const item of parsed.countdowns ?? []) {
        await this.q(
          `INSERT INTO ${this.t('countdowns')} (\`id\`, \`name\`, \`target_date\`, \`owner_openid\`, \`created_at\`)
           VALUES (?, ?, ?, ?, ?)
           ON DUPLICATE KEY UPDATE \`name\`=VALUES(\`name\`), \`target_date\`=VALUES(\`target_date\`)`,
          [item.id, item.name, item.target, item.owner ?? '', item.createdAt ?? new Date().toISOString().slice(0, 10)],
        );
        count += 1;
      }
      if (count > 0) this.log.info('旧 JSON 数据已迁移到 MySQL', { rows: count, source: file });
    } catch (error) {
      this.log.warn('数据迁移失败（不影响新数据入库）', { error: String(error) });
    }
    return count;
  }

  // ---- 签到 ----

  async getCheckin(key: string): Promise<CheckinRow | null> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`key\`, \`name\`, DATE_FORMAT(\`last_date\`, '%Y-%m-%d') AS \`last\`, \`streak\`, \`total\`,
              \`points\`, COALESCE(\`spent_points\`, 0) AS \`spentPoints\`,
              COALESCE(\`fish_points\`, 0) AS \`fishPoints\`
       FROM ${this.t('checkins')} WHERE \`key\` = ? LIMIT 1`,
      [key],
    );
    return (rows[0] as unknown as CheckinRow) ?? null;
  }

  async getCheckins(limit = 100, offset = 0): Promise<CheckinRow[]> {
    const size = Math.max(1, Math.min(100_000, Math.trunc(limit)));
    const skip = Math.max(0, Math.trunc(offset));
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`key\`, \`name\`, DATE_FORMAT(\`last_date\`, '%Y-%m-%d') AS \`last\`, \`streak\`, \`total\`,
              \`points\`, COALESCE(\`spent_points\`, 0) AS \`spentPoints\`,
              COALESCE(\`fish_points\`, 0) AS \`fishPoints\`
       FROM ${this.t('checkins')} ORDER BY \`points\` DESC, \`total\` DESC LIMIT ${size} OFFSET ${skip}`,
    );
    return rows as unknown as CheckinRow[];
  }

  /** 签到总人数：积分榜按真实总数分页，不再截断。 */
  async countCheckins(): Promise<number> {
    const rows = await this.q<RowDataPacket[]>(`SELECT COUNT(*) AS \`count\` FROM ${this.t('checkins')}`);
    return Number(rows[0]?.count ?? 0);
  }

  /**
   * 积分统一账户加减分：签到与钓鱼共用 `bot_checkins.points`。
   * 第一次给小游戏加分时自动建行（`last_date` 留空，不影响后续签到）。
   * `source = 'fish'` 时同时累计 `fish_points`，供经验按 20% 折算时区分来源。
   */
  async addCheckinPoints(
    key: string,
    name: string,
    amount: number,
    source: 'checkin' | 'fish' = 'checkin',
  ): Promise<number> {
    if (!Number.isFinite(amount) || amount === 0) return (await this.getCheckin(key))?.points ?? 0;
    const value = Math.trunc(amount);
    if (source === 'fish' && value > 0) {
      await this.q(
        `INSERT INTO ${this.t('checkins')} (\`key\`, \`name\`, \`points\`, \`fish_points\`)
         VALUES (?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE \`name\` = VALUES(\`name\`), \`points\` = \`points\` + VALUES(\`points\`),
           \`fish_points\` = COALESCE(\`fish_points\`, 0) + VALUES(\`fish_points\`)`,
        [key, name.slice(0, 255), value, value],
      );
      return (await this.getCheckin(key))?.points ?? 0;
    }
    await this.q(
      `INSERT INTO ${this.t('checkins')} (\`key\`, \`name\`, \`points\`)
       VALUES (?, ?, ?)
       ON DUPLICATE KEY UPDATE \`name\` = VALUES(\`name\`), \`points\` = \`points\` + VALUES(\`points\`)`,
      [key, name.slice(0, 255), value],
    );
    return (await this.getCheckin(key))?.points ?? 0;
  }

  /**
   * 原子扣签到积分：只有余额足够才扣，借 `WHERE points >= ?` 防并发扣成负数。
   * 扣掉的部分累加到 `spent_points`，等级/经验统计不会因为消费而回退。
   */
  async spendCheckinPoints(key: string, amount: number): Promise<boolean> {
    if (amount <= 0) return true;
    const result = await this.q<ResultSetHeader>(
      `UPDATE ${this.t('checkins')}
       SET \`points\` = \`points\` - ?, \`spent_points\` = COALESCE(\`spent_points\`, 0) + ?
       WHERE \`key\` = ? AND \`points\` >= ?`,
      [amount, amount, key, amount],
    );
    return result.affectedRows > 0;
  }

  /** 原子签到：同一天重复签到只返回提示，不重复加分。 */
  async checkin(key: string, name: string, today: string, previous: string): Promise<string> {
    const existing = await this.getCheckin(key);
    if (existing?.last === today) {
      return `今天已经签过啦，连续 ${existing.streak} 天，累计 ${existing.points} 分`;
    }
    const streak = existing?.last === previous ? (existing?.streak ?? 0) + 1 : 1;
    const total = (existing?.total ?? 0) + 1;
    const gained = 10 + Math.min(streak, 7) * 2;
    const points = (existing?.points ?? 0) + gained;
    await this.q(
      `INSERT INTO ${this.t('checkins')} (\`key\`, \`name\`, \`last_date\`, \`streak\`, \`total\`, \`points\`)
       VALUES (?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE \`name\`=VALUES(\`name\`), \`last_date\`=VALUES(\`last_date\`),
         \`streak\`=VALUES(\`streak\`), \`total\`=VALUES(\`total\`), \`points\`=VALUES(\`points\`)`,
      [key, name, today, streak, total, points],
    );
    return `签到成功！连续 ${streak} 天，获得 +${gained} 分，累计 ${points} 分`;
  }

  async resetCheckins(): Promise<void> {
    await this.q(`DELETE FROM ${this.t('checkins')}`);
  }

  // ---- 好感度 ----

  /** 群友对机器人的好感档案（跨群合并，一人一行）。 */
  async getBotFavor(openid: string): Promise<FavorBotRow | null> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`openid\`, \`name\`, \`score\`, \`today_score\` AS \`todayScore\`,
              DATE_FORMAT(\`today_date\`, '%Y-%m-%d') AS \`todayDate\`,
              DATE_FORMAT(\`last_gain_at\`, '%Y-%m-%d %H:%i:%s') AS \`lastGainAt\`
       FROM ${this.t('favor_bot')} WHERE \`openid\` = ? LIMIT 1`,
      [openid],
    );
    const row = rows[0];
    if (!row) return null;
    return {
      openid: String(row.openid ?? openid),
      name: String(row.name ?? ''),
      score: Number(row.score ?? 0),
      todayScore: Number(row.todayScore ?? 0),
      todayDate: row.todayDate ? String(row.todayDate) : null,
      lastGainAt: row.lastGainAt ? String(row.lastGainAt) : null,
    };
  }

  /**
   * 加机器人好感：同一天最多加到 `dailyCap`，多出来的丢弃。
   * 返回实际加了多少和最新总分，调用方据此决定要不要写流水 / 提示「今天已满」。
   */
  async addBotFavor(input: {
    openid: string; name: string; delta: number; today: string; dailyCap: number;
  }): Promise<{ added: number; score: number; todayScore: number }> {
    const row = await this.getBotFavor(input.openid);
    const currentScore = row?.score ?? 0;
    const currentToday = row?.todayDate === input.today ? (row?.todayScore ?? 0) : 0;
    const want = Math.max(0, Math.trunc(Number(input.delta) || 0));
    const room = Math.max(0, Math.max(0, Math.trunc(input.dailyCap)) - currentToday);
    const added = Math.min(want, room);
    if (added <= 0) return { added: 0, score: currentScore, todayScore: currentToday };
    const score = currentScore + added;
    const todayScore = currentToday + added;
    await this.q(
      `INSERT INTO ${this.t('favor_bot')}
       (\`openid\`, \`name\`, \`score\`, \`today_score\`, \`today_date\`, \`last_gain_at\`)
       VALUES (?, ?, ?, ?, ?, NOW(3))
       ON DUPLICATE KEY UPDATE \`name\` = VALUES(\`name\`), \`score\` = VALUES(\`score\`),
         \`today_score\` = VALUES(\`today_score\`), \`today_date\` = VALUES(\`today_date\`),
         \`last_gain_at\` = NOW(3)`,
      [input.openid, input.name.slice(0, 255), score, todayScore, input.today],
    );
    return { added, score, todayScore };
  }

  /**
   * 防刷分用：某人对机器人的滚动 1 小时已得分，以及该来源最近一次加分距今多少秒（没记过为 null）。
   * 用流水表算（流水只在真正加到分时写入），重启不丢；索引走 (from_openid, kind) 前缀。
   */
  async getBotFavorLimit(openid: string, reason: string): Promise<{ hourTotal: number; sinceReasonSec: number | null }> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT COALESCE(SUM(CASE WHEN \`created_at\` >= DATE_SUB(NOW(3), INTERVAL 1 HOUR) THEN \`delta\` ELSE 0 END), 0) AS \`hourTotal\`,
              TIMESTAMPDIFF(SECOND, MAX(CASE WHEN \`reason\` = ? THEN \`created_at\` END), NOW(3)) AS \`sinceReasonSec\`
       FROM ${this.t('favor_logs')}
       WHERE \`kind\` = 'bot' AND \`from_openid\` = ?`,
      [reason, openid],
    );
    const row = rows[0] ?? {};
    const since = (row as any).sinceReasonSec;
    return {
      hourTotal: Math.max(0, Number(row.hourTotal ?? 0)),
      sinceReasonSec: since === null || since === undefined ? null : Math.max(0, Number(since)),
    };
  }

  /** 送好感冷却：距上一次送成功多少秒（没有记录返回 null）。 */
  async getLastFavorGiftAgo(fromOpenid: string): Promise<number | null> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT TIMESTAMPDIFF(SECOND, MAX(\`created_at\`), NOW(3)) AS \`sinceSec\`
       FROM ${this.t('favor_logs')} WHERE \`kind\` = 'pair' AND \`from_openid\` = ?`,
      [fromOpenid],
    );
    const value = (rows[0] as any)?.sinceSec;
    return value === null || value === undefined ? null : Math.max(0, Number(value));
  }

  /** 机器人好感榜（只列有分的），按分数倒序。 */
  async listBotFavors(limit = 10, offset = 0): Promise<FavorBotRow[]> {
    const size = Math.max(1, Math.min(500, Math.trunc(limit)));
    const skip = Math.max(0, Math.trunc(offset));
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`openid\`, \`name\`, \`score\`, \`today_score\` AS \`todayScore\`,
              DATE_FORMAT(\`today_date\`, '%Y-%m-%d') AS \`todayDate\`,
              DATE_FORMAT(\`last_gain_at\`, '%Y-%m-%d %H:%i:%s') AS \`lastGainAt\`
       FROM ${this.t('favor_bot')} WHERE \`score\` > 0
       ORDER BY \`score\` DESC, \`today_score\` DESC, \`updated_at\` ASC LIMIT ${size} OFFSET ${skip}`,
    );
    return rows.map((row) => ({
      openid: String(row.openid ?? ''),
      name: String(row.name ?? ''),
      score: Number(row.score ?? 0),
      todayScore: Number(row.todayScore ?? 0),
      todayDate: row.todayDate ? String(row.todayDate) : null,
      lastGainAt: row.lastGainAt ? String(row.lastGainAt) : null,
    }));
  }

  async countBotFavors(): Promise<number> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT COUNT(*) AS \`n\` FROM ${this.t('favor_bot')} WHERE \`score\` > 0`,
    );
    return Number(rows[0]?.n ?? 0);
  }

  /** 有向好感：A 对 B 的那一条。 */
  async getFavorPair(fromOpenid: string, toOpenid: string): Promise<FavorPairRow | null> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`from_openid\` AS \`fromOpenid\`, \`from_name\` AS \`fromName\`,
              \`to_openid\` AS \`toOpenid\`, \`to_name\` AS \`toName\`,
              \`score\`, \`total_given\` AS \`totalGiven\`,
              DATE_FORMAT(\`last_date\`, '%Y-%m-%d') AS \`lastDate\`,
              DATE_FORMAT(\`updated_at\`, '%Y-%m-%d %H:%i:%s') AS \`updatedAt\`
       FROM ${this.t('favor_pairs')} WHERE \`from_openid\` = ? AND \`to_openid\` = ? LIMIT 1`,
      [fromOpenid, toOpenid],
    );
    const row = rows[0];
    return row ? {
      fromOpenid: String(row.fromOpenid ?? fromOpenid),
      fromName: String(row.fromName ?? ''),
      toOpenid: String(row.toOpenid ?? toOpenid),
      toName: String(row.toName ?? ''),
      score: Number(row.score ?? 0),
      totalGiven: Number(row.totalGiven ?? 0),
      lastDate: row.lastDate ? String(row.lastDate) : null,
      updatedAt: String(row.updatedAt ?? ''),
    } : null;
  }

  /** 送一次好感：A → B 加 `delta` 分，`total_given` 记送过几次（不是分数）。 */
  async addFavorPair(input: {
    fromOpenid: string; fromName: string; toOpenid: string; toName: string; delta: number; today: string;
  }): Promise<{ added: number; score: number; totalGiven: number; lastDate: string }> {
    const row = await this.getFavorPair(input.fromOpenid, input.toOpenid);
    const added = Math.max(0, Math.trunc(Number(input.delta) || 0));
    const score = (row?.score ?? 0) + added;
    const totalGiven = (row?.totalGiven ?? 0) + (added > 0 ? 1 : 0);
    await this.q(
      `INSERT INTO ${this.t('favor_pairs')}
       (\`from_openid\`, \`to_openid\`, \`from_name\`, \`to_name\`, \`score\`, \`total_given\`, \`last_date\`)
       VALUES (?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE \`from_name\` = VALUES(\`from_name\`), \`to_name\` = VALUES(\`to_name\`),
         \`score\` = VALUES(\`score\`), \`total_given\` = VALUES(\`total_given\`),
         \`last_date\` = VALUES(\`last_date\`)`,
      [input.fromOpenid, input.toOpenid, input.fromName.slice(0, 255), input.toName.slice(0, 255),
        score, totalGiven, input.today],
    );
    return { added, score, totalGiven, lastDate: input.today };
  }

  /** 今天已经送出去几次好感（用于每天限次）。 */
  async countUserFavorGifts(fromOpenid: string, today: string): Promise<number> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT COUNT(*) AS \`n\` FROM ${this.t('favor_logs')}
       WHERE \`kind\` = 'pair' AND \`from_openid\` = ? AND \`day\` = ?`,
      [fromOpenid, today],
    );
    return Number(rows[0]?.n ?? 0);
  }

  /** 写一条好感流水。 */
  async insertFavorLog(input: {
    kind: 'bot' | 'pair'; fromOpenid: string; fromName: string; toOpenid: string; toName: string;
    delta: number; reason: string; message?: string; scene?: string; groupOpenid?: string; day: string;
  }): Promise<void> {
    await this.q(
      `INSERT INTO ${this.t('favor_logs')}
       (\`kind\`, \`from_openid\`, \`from_name\`, \`to_openid\`, \`to_name\`, \`delta\`, \`reason\`,
        \`message\`, \`scene\`, \`group_openid\`, \`day\`)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [input.kind, input.fromOpenid, input.fromName.slice(0, 255), input.toOpenid, input.toName.slice(0, 255),
        Math.trunc(input.delta), input.reason.slice(0, 32), String(input.message ?? '').slice(0, 255),
        input.scene ?? '', input.groupOpenid ?? '', input.day],
    );
  }

  /** 好感流水检索：按类型、涉及的人、关键词（名字/来源/留言）筛选，倒序分页。 */
  async queryFavorLogs(query: {
    kind?: string; openid?: string; keyword?: string; limit?: number; offset?: number;
  } = {}): Promise<Paged<FavorLogRow>> {
    const where: string[] = [];
    const params: Array<string | number> = [];
    if (query.kind === 'bot' || query.kind === 'pair') {
      where.push('`kind` = ?');
      params.push(query.kind);
    }
    if (query.openid) {
      where.push('(`from_openid` = ? OR `to_openid` = ? OR `from_name` LIKE ? OR `to_name` LIKE ?)');
      const like = `%${escapeLike(query.openid)}%`;
      params.push(query.openid, query.openid, like, like);
    }
    if (query.keyword) {
      const like = `%${escapeLike(query.keyword)}%`;
      where.push('(`from_name` LIKE ? OR `to_name` LIKE ? OR `reason` LIKE ? OR `message` LIKE ?)');
      params.push(like, like, like, like);
    }
    const clause = where.length ? ` WHERE ${where.join(' AND ')}` : '';
    const limit = Math.max(1, Math.min(200, Math.trunc(query.limit ?? 50)));
    const offset = Math.max(0, Math.trunc(query.offset ?? 0));
    const [countRows, rows] = await Promise.all([
      this.q<RowDataPacket[]>(`SELECT COUNT(*) AS \`n\` FROM ${this.t('favor_logs')}${clause}`, params),
      this.q<RowDataPacket[]>(
        `SELECT \`id\`, \`kind\`, \`from_openid\` AS \`fromOpenid\`, \`from_name\` AS \`fromName\`,
                \`to_openid\` AS \`toOpenid\`, \`to_name\` AS \`toName\`, \`delta\`, \`reason\`, \`message\`,
                \`scene\`, \`group_openid\` AS \`groupOpenid\`, \`day\`,
                DATE_FORMAT(\`created_at\`, '%Y-%m-%d %H:%i:%s') AS \`createdAt\`
         FROM ${this.t('favor_logs')}${clause}
         ORDER BY \`id\` DESC LIMIT ${limit} OFFSET ${offset}`,
        params,
      ),
    ]);
    return {
      total: Number(countRows[0]?.n ?? 0),
      rows: rows.map((row) => ({
        id: Number(row.id ?? 0),
        kind: String(row.kind ?? ''),
        fromOpenid: String(row.fromOpenid ?? ''),
        fromName: String(row.fromName ?? ''),
        toOpenid: String(row.toOpenid ?? ''),
        toName: String(row.toName ?? ''),
        delta: Number(row.delta ?? 0),
        reason: String(row.reason ?? ''),
        message: String(row.message ?? ''),
        scene: String(row.scene ?? ''),
        groupOpenid: String(row.groupOpenid ?? ''),
        day: String(row.day ?? ''),
        createdAt: String(row.createdAt ?? ''),
      })),
    };
  }

  /** 群友之间的好感对（CP 榜）：双向两条各自一行，按单条分数倒序。 */
  async listFavorPairs(limit = 10, offset = 0): Promise<FavorPairRow[]> {
    const size = Math.max(1, Math.min(500, Math.trunc(limit)));
    const skip = Math.max(0, Math.trunc(offset));
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`from_openid\` AS \`fromOpenid\`, \`from_name\` AS \`fromName\`,
              \`to_openid\` AS \`toOpenid\`, \`to_name\` AS \`toName\`,
              \`score\`, \`total_given\` AS \`totalGiven\`,
              DATE_FORMAT(\`last_date\`, '%Y-%m-%d') AS \`lastDate\`,
              DATE_FORMAT(\`updated_at\`, '%Y-%m-%d %H:%i:%s') AS \`updatedAt\`
       FROM ${this.t('favor_pairs')} WHERE \`score\` > 0
       ORDER BY \`score\` DESC, \`total_given\` DESC, \`updated_at\` ASC LIMIT ${size} OFFSET ${skip}`,
    );
    return rows.map((row) => ({
      fromOpenid: String(row.fromOpenid ?? ''),
      fromName: String(row.fromName ?? ''),
      toOpenid: String(row.toOpenid ?? ''),
      toName: String(row.toName ?? ''),
      score: Number(row.score ?? 0),
      totalGiven: Number(row.totalGiven ?? 0),
      lastDate: row.lastDate ? String(row.lastDate) : null,
      updatedAt: String(row.updatedAt ?? ''),
    }));
  }

  async countFavorPairs(): Promise<number> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT COUNT(*) AS \`n\` FROM ${this.t('favor_pairs')} WHERE \`score\` > 0`,
    );
    return Number(rows[0]?.n ?? 0);
  }

  /** 群友人气榜：按收到的好感总分聚合，谁收的、来自几个人。 */
  async listFavorReceived(limit = 10, offset = 0): Promise<FavorReceivedRow[]> {
    const size = Math.max(1, Math.min(500, Math.trunc(limit)));
    const skip = Math.max(0, Math.trunc(offset));
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`to_openid\` AS \`openid\`, MAX(\`to_name\`) AS \`name\`,
              SUM(\`score\`) AS \`received\`, COUNT(*) AS \`givers\`
       FROM ${this.t('favor_pairs')} WHERE \`score\` > 0
       GROUP BY \`to_openid\`
       ORDER BY \`received\` DESC, \`givers\` DESC LIMIT ${size} OFFSET ${skip}`,
    );
    return rows.map((row) => ({
      openid: String(row.openid ?? ''), name: String(row.name ?? ''),
      received: Number(row.received ?? 0), givers: Number(row.givers ?? 0),
    }));
  }

  async countFavorReceived(): Promise<number> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT COUNT(DISTINCT \`to_openid\`) AS \`n\` FROM ${this.t('favor_pairs')} WHERE \`score\` > 0`,
    );
    return Number(rows[0]?.n ?? 0);
  }

  /** 某个人一共收到了多少群友好感、来自几个人。 */
  async getFavorReceivedOf(openid: string): Promise<{ received: number; givers: number }> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT COALESCE(SUM(\`score\`), 0) AS \`received\`, COUNT(*) AS \`givers\`
       FROM ${this.t('favor_pairs')} WHERE \`to_openid\` = ? AND \`score\` > 0`,
      [openid],
    );
    return { received: Number(rows[0]?.received ?? 0), givers: Number(rows[0]?.givers ?? 0) };
  }

  /** 后台好感度概览卡用：参与人数、总好感、关系对、今日与累计记录数。 */
  async favorStats(today: string): Promise<{
    botUsers: number; botScore: number; pairCount: number; pairScore: number; todayCount: number; totalLogs: number;
  }> {
    const [botRows, pairRows, logRows, todayRows] = await Promise.all([
      this.q<RowDataPacket[]>(`SELECT COUNT(*) AS \`n\`, COALESCE(SUM(\`score\`), 0) AS \`total\` FROM ${this.t('favor_bot')} WHERE \`score\` > 0`),
      this.q<RowDataPacket[]>(`SELECT COUNT(*) AS \`n\`, COALESCE(SUM(\`score\`), 0) AS \`total\` FROM ${this.t('favor_pairs')} WHERE \`score\` > 0`),
      this.q<RowDataPacket[]>(`SELECT COUNT(*) AS \`n\` FROM ${this.t('favor_logs')}`),
      this.q<RowDataPacket[]>(`SELECT COUNT(*) AS \`n\` FROM ${this.t('favor_logs')} WHERE \`day\` = ?`, [today]),
    ]);
    return {
      botUsers: Number(botRows[0]?.n ?? 0),
      botScore: Number(botRows[0]?.total ?? 0),
      pairCount: Number(pairRows[0]?.n ?? 0),
      pairScore: Number(pairRows[0]?.total ?? 0),
      todayCount: Number(todayRows[0]?.n ?? 0),
      totalLogs: Number(logRows[0]?.n ?? 0),
    };
  }

  // ---- 趣味玩法（成就 / 赛马 / 转盘 / 炸弹 / 投票 / 宠物 / 结缘 / 周报） ----

  async listAchievements(openid: string): Promise<AchievementRow[]> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`openid\`, \`code\`, DATE_FORMAT(\`unlocked_at\`, '%Y-%m-%d %H:%i:%s') AS \`unlockedAt\`
       FROM ${this.t('achievements')} WHERE \`openid\` = ? ORDER BY \`unlocked_at\` ASC`,
      [openid],
    );
    return rows.map((row) => ({
      openid: String(row.openid ?? openid), code: String(row.code ?? ''), unlockedAt: String(row.unlockedAt ?? ''),
    }));
  }

  /** 解锁成就：已经解过返回 false（INSERT IGNORE 看 affectedRows）。 */
  async unlockAchievement(openid: string, code: string): Promise<boolean> {
    const result = await this.q<ResultSetHeader>(
      `INSERT IGNORE INTO ${this.t('achievements')} (\`openid\`, \`code\`) VALUES (?, ?)`,
      [openid, String(code).slice(0, 64)],
    );
    return result.affectedRows > 0;
  }

  async countRaceWins(openid: string): Promise<number> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT COUNT(*) AS \`n\` FROM ${this.t('race_bets')} WHERE \`openid\` = ? AND \`won\` = 1`, [openid],
    );
    return Number(rows[0]?.n ?? 0);
  }

  async countWheelSpins(openid: string): Promise<number> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT COUNT(*) AS \`n\` FROM ${this.t('wheel_logs')} WHERE \`openid\` = ?`, [openid],
    );
    return Number(rows[0]?.n ?? 0);
  }

  async countWheelToday(openid: string, day: string): Promise<number> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT COUNT(*) AS \`n\` FROM ${this.t('wheel_logs')} WHERE \`openid\` = ? AND \`day\` = ?`, [openid, day],
    );
    return Number(rows[0]?.n ?? 0);
  }

  /** 写一条转盘流水（抽完才写，用于每日限次与成就计数）。 */
  async insertWheelLog(input: { openid: string; name: string; prize: string; delta: number; day: string }): Promise<void> {
    await this.q(
      `INSERT INTO ${this.t('wheel_logs')} (\`openid\`, \`name\`, \`prize\`, \`delta\`, \`day\`) VALUES (?, ?, ?, ?, ?)`,
      [input.openid, input.name.slice(0, 255), input.prize.slice(0, 64), Math.trunc(input.delta), input.day],
    );
  }

  async getRaceBetOf(day: string, openid: string): Promise<RaceBetRow | null> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT * FROM ${this.t('race_bets')} WHERE \`day\` = ? AND \`openid\` = ? ORDER BY \`id\` DESC LIMIT 1`,
      [day, openid],
    );
    return rows[0] ? this.normalizeRaceBet(rows[0]!) : null;
  }

  private normalizeRaceBet(row: RowDataPacket): RaceBetRow {
    return {
      id: Number(row.id ?? 0), day: String(row.day ?? ''), openid: String(row.openid ?? ''),
      name: String(row.name ?? ''), horse: Number(row.horse ?? 0), stake: Number(row.stake ?? 0),
      odds: Number(row.odds ?? 0), checkinKey: String(row.checkin_key ?? ''),
      settled: Number(row.settled ?? 0) === 1, won: Number(row.won ?? 0) === 1,
      payout: Number(row.payout ?? 0), createdAt: String(row.created_at ?? ''),
    };
  }

  async addRaceBet(input: {
    day: string; openid: string; name: string; horse: number; stake: number; odds: number; checkinKey: string;
  }): Promise<number> {
    const result = await this.q<ResultSetHeader>(
      `INSERT INTO ${this.t('race_bets')}
       (\`day\`, \`openid\`, \`name\`, \`horse\`, \`stake\`, \`odds\`, \`checkin_key\`)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [input.day, input.openid, input.name.slice(0, 255), input.horse, Math.trunc(input.stake),
        Math.round(input.odds * 100) / 100, input.checkinKey],
    );
    return Number(result.insertId ?? 0);
  }

  async listRaceBets(day: string): Promise<RaceBetRow[]> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT * FROM ${this.t('race_bets')} WHERE \`day\` = ? ORDER BY \`id\` ASC`, [day],
    );
    return rows.map((row) => this.normalizeRaceBet(row));
  }

  async listUnsettledRaceBets(day: string): Promise<RaceBetRow[]> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT * FROM ${this.t('race_bets')} WHERE \`day\` = ? AND \`settled\` = 0`, [day],
    );
    return rows.map((row) => this.normalizeRaceBet(row));
  }

  async settleRaceBet(id: number, won: boolean, payout: number): Promise<void> {
    await this.q(
      `UPDATE ${this.t('race_bets')} SET \`settled\` = 1, \`won\` = ?, \`payout\` = ? WHERE \`id\` = ?`,
      [won ? 1 : 0, Math.trunc(payout), id],
    );
  }

  // ---- 数字炸弹 ----

  async getBomb(groupOpenid: string): Promise<BombRow | null> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`group_openid\`, \`low\`, \`high\`, \`secret\`, \`active\`, \`started_by\`, \`guess_count\`
       FROM ${this.t('bombs')} WHERE \`group_openid\` = ? LIMIT 1`, [groupOpenid],
    );
    const row = rows[0];
    return row ? {
      groupOpenid: String(row.group_openid), low: Number(row.low ?? 1), high: Number(row.high ?? 100),
      secret: Number(row.secret ?? 0), active: Number(row.active ?? 0) === 1,
      startedBy: String(row.started_by ?? ''), guessCount: Number(row.guess_count ?? 0),
    } : null;
  }

  async saveBomb(input: { groupOpenid: string; low: number; high: number; secret: number; startedBy: string }): Promise<void> {
    await this.q(
      `INSERT INTO ${this.t('bombs')} (\`group_openid\`, \`low\`, \`high\`, \`secret\`, \`active\`, \`started_by\`, \`guess_count\`)
       VALUES (?, ?, ?, ?, 1, ?, 0)
       ON DUPLICATE KEY UPDATE \`low\` = VALUES(\`low\`), \`high\` = VALUES(\`high\`), \`secret\` = VALUES(\`secret\`),
         \`active\` = 1, \`started_by\` = VALUES(\`started_by\`), \`guess_count\` = 0`,
      [input.groupOpenid, Math.trunc(input.low), Math.trunc(input.high), Math.trunc(input.secret), input.startedBy],
    );
  }

  async updateBombRange(groupOpenid: string, low: number, high: number): Promise<void> {
    await this.q(
      `UPDATE ${this.t('bombs')} SET \`low\` = ?, \`high\` = ?, \`guess_count\` = \`guess_count\` + 1 WHERE \`group_openid\` = ?`,
      [Math.trunc(low), Math.trunc(high), groupOpenid],
    );
  }

  async closeBomb(groupOpenid: string): Promise<void> {
    await this.q(`UPDATE ${this.t('bombs')} SET \`active\` = 0 WHERE \`group_openid\` = ?`, [groupOpenid]);
  }

  // ---- 群投票 ----

  async createVote(input: {
    groupOpenid: string; title: string; options: string[]; createdBy: string; createdByName: string;
  }): Promise<number> {
    const result = await this.q<ResultSetHeader>(
      `INSERT INTO ${this.t('votes')} (\`group_openid\`, \`title\`, \`options_json\`, \`created_by\`, \`created_by_name\`)
       VALUES (?, ?, ?, ?, ?)`,
      [input.groupOpenid, input.title.slice(0, 200), JSON.stringify(input.options), input.createdBy,
        input.createdByName.slice(0, 255)],
    );
    return Number(result.insertId ?? 0);
  }

  private normalizeVote(row: RowDataPacket): VoteRow {
    return {
      id: Number(row.id ?? 0), groupOpenid: String(row.group_openid ?? ''), title: String(row.title ?? ''),
      optionsJson: String(row.options_json ?? '[]'), createdBy: String(row.created_by ?? ''),
      createdByName: String(row.created_by_name ?? ''), closed: Number(row.closed ?? 0) === 1,
      createdAt: String(row.created_at ?? ''),
    };
  }

  async getVote(id: number): Promise<VoteRow | null> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT *, DATE_FORMAT(\`created_at\`, '%Y-%m-%d %H:%i:%s') AS \`created_at\` FROM ${this.t('votes')} WHERE \`id\` = ? LIMIT 1`,
      [id],
    );
    return rows[0] ? this.normalizeVote(rows[0]!) : null;
  }

  async listVotes(groupOpenid: string, onlyOpen = true, limit = 10): Promise<VoteRow[]> {
    const size = Math.max(1, Math.min(50, Math.trunc(limit)));
    const where = onlyOpen ? 'AND \`closed\` = 0' : '';
    const rows = await this.q<RowDataPacket[]>(
      `SELECT *, DATE_FORMAT(\`created_at\`, '%Y-%m-%d %H:%i:%s') AS \`created_at\` FROM ${this.t('votes')}
       WHERE \`group_openid\` = ? ${where} ORDER BY \`id\` DESC LIMIT ${size}`,
      [groupOpenid],
    );
    return rows.map((row) => this.normalizeVote(row));
  }

  async castVote(voteId: number, openid: string, name: string, optionIndex: number): Promise<void> {
    await this.q(
      `INSERT INTO ${this.t('vote_ballots')} (\`vote_id\`, \`user_openid\`, \`name\`, \`option_index\`)
       VALUES (?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE \`name\` = VALUES(\`name\`), \`option_index\` = VALUES(\`option_index\`)`,
      [voteId, openid, name.slice(0, 255), Math.trunc(optionIndex)],
    );
  }

  async listBallots(voteId: number): Promise<VoteBallotRow[]> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`vote_id\`, \`user_openid\`, \`name\`, \`option_index\` FROM ${this.t('vote_ballots')} WHERE \`vote_id\` = ?`,
      [voteId],
    );
    return rows.map((row) => ({
      voteId: Number(row.vote_id ?? 0), userOpenid: String(row.user_openid ?? ''),
      name: String(row.name ?? ''), optionIndex: Number(row.option_index ?? 0),
    }));
  }

  async closeVote(voteId: number): Promise<void> {
    await this.q(`UPDATE ${this.t('votes')} SET \`closed\` = 1 WHERE \`id\` = ?`, [voteId]);
  }

  // ---- 群宠物 ----

  private normalizePet(row: RowDataPacket): PetRow {
    return {
      groupOpenid: String(row.group_openid ?? ''), name: String(row.name ?? ''), exp: Number(row.exp ?? 0),
      feeds: Number(row.feeds ?? 0), lastFedBy: String(row.last_fed_by ?? ''),
      lastFedAt: row.last_fed_at ? String(row.last_fed_at) : null, createdAt: String(row.created_at ?? ''),
    };
  }

  async getPet(groupOpenid: string): Promise<PetRow | null> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`group_openid\`, \`name\`, \`exp\`, \`feeds\`, \`last_fed_by\`,
              DATE_FORMAT(\`last_fed_at\`, '%Y-%m-%d %H:%i:%s.%f') AS \`last_fed_at\`,
              DATE_FORMAT(\`created_at\`, '%Y-%m-%d %H:%i:%s') AS \`created_at\`
       FROM ${this.t('pets')} WHERE \`group_openid\` = ? LIMIT 1`, [groupOpenid],
    );
    return rows[0] ? this.normalizePet(rows[0]!) : null;
  }

  async ensurePet(groupOpenid: string, name: string): Promise<PetRow> {
    await this.q(
      `INSERT IGNORE INTO ${this.t('pets')} (\`group_openid\`, \`name\`) VALUES (?, ?)`,
      [groupOpenid, name.slice(0, 64)],
    );
    return (await this.getPet(groupOpenid))!;
  }

  async feedPet(groupOpenid: string, expDelta: number, fedBy: string): Promise<PetRow> {
    await this.q(
      `UPDATE ${this.t('pets')} SET \`exp\` = \`exp\` + ?, \`feeds\` = \`feeds\` + 1,
         \`last_fed_by\` = ?, \`last_fed_at\` = NOW(3) WHERE \`group_openid\` = ?`,
      [Math.trunc(expDelta), fedBy.slice(0, 64), groupOpenid],
    );
    return (await this.getPet(groupOpenid))!;
  }

  async renamePet(groupOpenid: string, name: string): Promise<void> {
    await this.q(`UPDATE ${this.t('pets')} SET \`name\` = ? WHERE \`group_openid\` = ?`, [name.slice(0, 64), groupOpenid]);
  }

  /** 距该宠物上次被喂多少秒（无记录 / 没喂过返回 null）。 */
  async getPetFeedAgo(groupOpenid: string): Promise<number | null> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`last_fed_at\`, TIMESTAMPDIFF(SECOND, \`last_fed_at\`, NOW(3)) AS \`ago\` FROM ${this.t('pets')} WHERE \`group_openid\` = ?`,
      [groupOpenid],
    );
    const value = (rows[0] as any)?.ago;
    return value === null || value === undefined ? null : Math.max(0, Number(value));
  }

  // ---- 结缘 ----

  async getBondBetween(aOpenid: string, bOpenid: string): Promise<BondRow | null> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`a_openid\`, \`a_name\`, \`b_openid\`, \`b_name\`, DATE_FORMAT(\`created_at\`, '%Y-%m-%d %H:%i:%s') AS \`created_at\`
       FROM ${this.t('bonds')} WHERE \`a_openid\` = ? AND \`b_openid\` = ? LIMIT 1`,
      [aOpenid, bOpenid],
    );
    const row = rows[0];
    return row ? {
      aOpenid: String(row.a_openid), aName: String(row.a_name ?? ''),
      bOpenid: String(row.b_openid), bName: String(row.b_name ?? ''), createdAt: String(row.created_at ?? ''),
    } : null;
  }

  async listBondsOf(openid: string): Promise<BondRow[]> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`a_openid\`, \`a_name\`, \`b_openid\`, \`b_name\`, DATE_FORMAT(\`created_at\`, '%Y-%m-%d %H:%i:%s') AS \`created_at\`
       FROM ${this.t('bonds')} WHERE \`a_openid\` = ? OR \`b_openid\` = ? ORDER BY \`created_at\` ASC`,
      [openid, openid],
    );
    return rows.map((row) => ({
      aOpenid: String(row.a_openid), aName: String(row.a_name ?? ''),
      bOpenid: String(row.b_openid), bName: String(row.b_name ?? ''), createdAt: String(row.created_at ?? ''),
    }));
  }

  async createBond(aOpenid: string, aName: string, bOpenid: string, bName: string): Promise<boolean> {
    const result = await this.q<ResultSetHeader>(
      `INSERT IGNORE INTO ${this.t('bonds')} (\`a_openid\`, \`b_openid\`, \`a_name\`, \`b_name\`) VALUES (?, ?, ?, ?)`,
      [aOpenid, bOpenid, aName.slice(0, 255), bName.slice(0, 255)],
    );
    return result.affectedRows > 0;
  }

  async removeBond(aOpenid: string, bOpenid: string): Promise<number> {
    const result = await this.q<ResultSetHeader>(
      `DELETE FROM ${this.t('bonds')} WHERE \`a_openid\` = ? AND \`b_openid\` = ?`, [aOpenid, bOpenid],
    );
    return result.affectedRows;
  }

  // ---- 恋爱模拟「心动物语」 ----

  private loveSaveFromRow(row: RowDataPacket): LoveSaveRow {
    return {
      openid: String(row.openid ?? ''),
      characterId: String(row.character_id ?? ''),
      chapter: Math.max(0, Number(row.chapter ?? 0)),
      affection: Number(row.affection ?? 0),
      trust: Number(row.trust ?? 0),
      heart: Number(row.heart ?? 0),
      ending: String(row.ending ?? ''),
      updatedAt: String(row.updated_at ?? ''),
    };
  }

  async getLoveSave(openid: string, characterId: string): Promise<LoveSaveRow | null> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT * FROM ${this.t('love_saves')} WHERE \`openid\` = ? AND \`character_id\` = ? LIMIT 1`,
      [openid, characterId],
    );
    const row = rows[0];
    return row ? this.loveSaveFromRow(row) : null;
  }

  async listLoveSaves(openid: string): Promise<LoveSaveRow[]> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT * FROM ${this.t('love_saves')} WHERE \`openid\` = ? ORDER BY \`updated_at\` DESC`,
      [openid],
    );
    return rows.map((row) => this.loveSaveFromRow(row));
  }

  /** 新建或更新存档（整行 upsert）。 */
  async saveLoveSave(save: LoveSaveRow): Promise<boolean> {
    const result = await this.q<ResultSetHeader>(
      `INSERT INTO ${this.t('love_saves')}
        (\`openid\`, \`character_id\`, \`chapter\`, \`affection\`, \`trust\`, \`heart\`, \`ending\`)
       VALUES (?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
        \`chapter\` = VALUES(\`chapter\`), \`affection\` = VALUES(\`affection\`),
        \`trust\` = VALUES(\`trust\`), \`heart\` = VALUES(\`heart\`), \`ending\` = VALUES(\`ending\`)`,
      [save.openid, save.characterId, save.chapter, save.affection, save.trust, save.heart, save.ending],
    );
    return result.affectedRows > 0;
  }

  async deleteLoveSave(openid: string, characterId: string): Promise<number> {
    const result = await this.q<ResultSetHeader>(
      `DELETE FROM ${this.t('love_saves')} WHERE \`openid\` = ? AND \`character_id\` = ?`, [openid, characterId],
    );
    return result.affectedRows;
  }

  // ---- 海龟汤（soup_games） ----

  private soupGameSelect(): string {
    const T = this.t('soup_games');
    return 'SELECT id, scene_key AS sceneKey, puzzle_id AS puzzleId, status,' +
      ' started_by AS startedBy, started_by_name AS startedByName,' +
      ' solved_by AS solvedBy, solved_by_name AS solvedByName,' +
      ' questions, hints, day,' +
      " DATE_FORMAT(created_at, '%Y-%m-%d %H:%i:%s') AS createdAt," +
      " DATE_FORMAT(updated_at, '%Y-%m-%d %H:%i:%s') AS updatedAt," +
      " IFNULL(DATE_FORMAT(finished_at, '%Y-%m-%d %H:%i:%s'), '') AS finishedAt" +
      ' FROM ' + T;
  }

  private normalizeSoupRow(row: RowDataPacket): SoupGameRow {
    return {
      id: Number(row.id ?? 0),
      sceneKey: String(row.sceneKey ?? ''),
      puzzleId: Number(row.puzzleId ?? 0),
      status: String(row.status ?? 'playing'),
      startedBy: String(row.startedBy ?? ''),
      startedByName: String(row.startedByName ?? ''),
      solvedBy: String(row.solvedBy ?? ''),
      solvedByName: String(row.solvedByName ?? ''),
      questions: Number(row.questions ?? 0),
      hints: Number(row.hints ?? 0),
      day: String(row.day ?? ''),
      createdAt: String(row.createdAt ?? ''),
      updatedAt: String(row.updatedAt ?? ''),
      finishedAt: String(row.finishedAt ?? ''),
    };
  }

  async getSoupGame(id: number): Promise<SoupGameRow | null> {
    const rows = await this.q<RowDataPacket[]>(this.soupGameSelect() + ' WHERE id = ? LIMIT 1', [id]);
    return rows[0] ? this.normalizeSoupRow(rows[0]) : null;
  }

  /** 当前会话进行中的那一局。 */
  async getActiveSoup(sceneKey: string): Promise<SoupGameRow | null> {
    const rows = await this.q<RowDataPacket[]>(
      this.soupGameSelect() + " WHERE scene_key = ? AND status = 'playing' ORDER BY id DESC LIMIT 1",
      [sceneKey],
    );
    return rows[0] ? this.normalizeSoupRow(rows[0]) : null;
  }

  /** 开一局，返回新行 id。 */
  async startSoupGame(input: { sceneKey: string; puzzleId: number; startedBy: string; startedByName: string; day: string }): Promise<number> {
    const result = await this.q<ResultSetHeader>(
      'INSERT INTO ' + this.t('soup_games') + ' (scene_key, puzzle_id, started_by, started_by_name, day) VALUES (?, ?, ?, ?, ?)',
      [input.sceneKey.slice(0, 255), Math.trunc(input.puzzleId), input.startedBy.slice(0, 255),
        input.startedByName.slice(0, 255), input.day.slice(0, 10)],
    );
    return Number(result.insertId ?? 0);
  }

  /** 提问 / 提示次数 +1。 */
  async bumpSoupProgress(id: number, kind: 'questions' | 'hints'): Promise<void> {
    const column = kind === 'hints' ? 'hints' : 'questions';
    await this.q(
      'UPDATE ' + this.t('soup_games') + ' SET ' + column + ' = ' + column + " + 1 WHERE id = ? AND status = 'playing'",
      [id],
    );
  }

  /** 结束一局：solved（猜中）/ revealed（揭底）/ abandoned（放弃）。 */
  async finishSoupGame(id: number, input: { status: 'solved' | 'revealed' | 'abandoned'; solvedBy?: string; solvedByName?: string }): Promise<void> {
    await this.q(
      'UPDATE ' + this.t('soup_games') + ' SET status = ?, solved_by = ?, solved_by_name = ?, finished_at = NOW(3) WHERE id = ?',
      [input.status, (input.solvedBy ?? '').slice(0, 255), (input.solvedByName ?? '').slice(0, 255), id],
    );
  }

  /** 这个会话最近玩过的题号（抽新题时避开）。 */
  async listRecentSoupIds(sceneKey: string, limit = 120): Promise<number[]> {
    const size = Math.max(1, Math.min(1000, Math.floor(limit)));
    const rows = await this.q<RowDataPacket[]>(
      'SELECT puzzle_id AS puzzleId FROM ' + this.t('soup_games') + ' WHERE scene_key = ? ORDER BY id DESC LIMIT ?',
      [sceneKey, size],
    );
    return rows.map((row) => Number(row.puzzleId) || 0);
  }

  /** 后台对局记录：按状态 / 日期筛，倒序分页。 */
  async querySoupGames(filter: { status?: string; day?: string; limit?: number; offset?: number } = {}): Promise<Paged<SoupGameRow>> {
    const limit = Math.max(1, Math.min(200, Math.floor(filter.limit ?? 30)));
    const offset = Math.max(0, Math.floor(filter.offset ?? 0));
    const where: string[] = [];
    const params: Array<string | number> = [];
    const allowed = ['playing', 'solved', 'revealed', 'abandoned'];
    if (filter.status && allowed.includes(filter.status)) {
      where.push('status = ?');
      params.push(filter.status);
    }
    if (filter.day) {
      where.push('day = ?');
      params.push(String(filter.day).slice(0, 10));
    }
    const clause = where.length ? ' WHERE ' + where.join(' AND ') : '';
    const rows = await this.q<RowDataPacket[]>(
      this.soupGameSelect() + clause + ' ORDER BY id DESC LIMIT ? OFFSET ?',
      [...params, limit, offset],
    );
    const [count] = await this.q<RowDataPacket[]>(
      'SELECT COUNT(*) AS n FROM ' + this.t('soup_games') + clause, params,
    );
    return { rows: rows.map((row) => this.normalizeSoupRow(row)), total: Number(count?.n ?? 0) };
  }

  /** 后台概览：全网 / 当日 的对局数、进行中、已解出。 */
  async soupStats(day: string): Promise<{ total: number; playing: number; solved: number; revealed: number; todayTotal: number; todaySolved: number }> {
    const rows = await this.q<RowDataPacket[]>(
      'SELECT COUNT(*) AS total,' +
      " COALESCE(SUM(status = 'playing'), 0) AS playing," +
      " COALESCE(SUM(status = 'solved'), 0) AS solved," +
      " COALESCE(SUM(status = 'revealed'), 0) AS revealed," +
      ' COALESCE(SUM(day = ?), 0) AS todayTotal,' +
      " COALESCE(SUM(day = ? AND status = 'solved'), 0) AS todaySolved" +
      ' FROM ' + this.t('soup_games'),
      [day, day],
    );
    const row = rows[0] ?? {};
    return {
      total: Number(row.total ?? 0), playing: Number(row.playing ?? 0), solved: Number(row.solved ?? 0),
      revealed: Number(row.revealed ?? 0), todayTotal: Number(row.todayTotal ?? 0), todaySolved: Number(row.todaySolved ?? 0),
    };
  }

  // ---- 趣味玩法 · 后台统计 ----

  /** 后台「趣味玩法」概览：成就 / 赛马 / 转盘 / 投票 / 宠物 / 结缘 / 炸弹的汇总数。 */
  async funOverviewStats(day: string): Promise<{
    unlocked: number; achievers: number;
    raceBetsToday: number; raceStakeToday: number; raceUnsettledToday: number; raceWonToday: number;
    wheelToday: number; wheelTotal: number;
    openVotes: number; totalVotes: number; ballots: number;
    pets: number; bonds: number; activeBombs: number;
  }> {
    const [achievements, race, wheel, votes, ballots, pets, bonds, bombs] = await Promise.all([
      this.q<RowDataPacket[]>(`SELECT COUNT(DISTINCT \`openid\`) AS \`people\`, COUNT(*) AS \`n\` FROM ${this.t('achievements')}`),
      this.q<RowDataPacket[]>(
        `SELECT COUNT(*) AS \`n\`, COALESCE(SUM(\`stake\`), 0) AS \`stake\`,
                COALESCE(SUM(CASE WHEN \`settled\` = 0 THEN 1 ELSE 0 END), 0) AS \`unsettled\`,
                COALESCE(SUM(CASE WHEN \`won\` = 1 THEN 1 ELSE 0 END), 0) AS \`won\`
         FROM ${this.t('race_bets')} WHERE \`day\` = ?`, [day],
      ),
      this.q<RowDataPacket[]>(
        `SELECT COALESCE(SUM(CASE WHEN \`day\` = ? THEN 1 ELSE 0 END), 0) AS \`today\`, COUNT(*) AS \`total\`
         FROM ${this.t('wheel_logs')}`, [day],
      ),
      this.q<RowDataPacket[]>(
        `SELECT COALESCE(SUM(CASE WHEN \`closed\` = 0 THEN 1 ELSE 0 END), 0) AS \`open\`, COUNT(*) AS \`total\` FROM ${this.t('votes')}`,
      ),
      this.q<RowDataPacket[]>(`SELECT COUNT(*) AS \`n\` FROM ${this.t('vote_ballots')}`),
      this.q<RowDataPacket[]>(`SELECT COUNT(*) AS \`n\` FROM ${this.t('pets')}`),
      this.q<RowDataPacket[]>(`SELECT COUNT(*) AS \`n\` FROM ${this.t('bonds')}`),
      this.q<RowDataPacket[]>(`SELECT COUNT(*) AS \`n\` FROM ${this.t('bombs')} WHERE \`active\` = 1`),
    ]);
    return {
      unlocked: Number(achievements[0]?.n ?? 0), achievers: Number(achievements[0]?.people ?? 0),
      raceBetsToday: Number(race[0]?.n ?? 0), raceStakeToday: Number(race[0]?.stake ?? 0),
      raceUnsettledToday: Number(race[0]?.unsettled ?? 0), raceWonToday: Number(race[0]?.won ?? 0),
      wheelToday: Number(wheel[0]?.today ?? 0), wheelTotal: Number(wheel[0]?.total ?? 0),
      openVotes: Number(votes[0]?.open ?? 0), totalVotes: Number(votes[0]?.total ?? 0),
      ballots: Number(ballots[0]?.n ?? 0), pets: Number(pets[0]?.n ?? 0),
      bonds: Number(bonds[0]?.n ?? 0), activeBombs: Number(bombs[0]?.n ?? 0),
    };
  }

  /** 成就解锁人数（按 code 聚合，后台徽章墙用）。 */
  async achievementUnlockCounts(): Promise<Array<{ code: string; count: number }>> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`code\`, COUNT(*) AS \`n\` FROM ${this.t('achievements')} GROUP BY \`code\``,
    );
    return rows.map((row) => ({ code: String(row.code ?? ''), count: Number(row.n ?? 0) }));
  }

  /** 转盘流水（倒序，后台展示用）。 */
  async listWheelLogs(limit = 50): Promise<Array<{ id: number; openid: string; name: string; prize: string; delta: number; day: string; createdAt: string }>> {
    const size = Math.max(1, Math.min(200, Math.trunc(limit)));
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`id\`, \`openid\`, \`name\`, \`prize\`, \`delta\`, \`day\`,
              DATE_FORMAT(\`created_at\`, '%Y-%m-%d %H:%i:%s') AS \`createdAt\`
       FROM ${this.t('wheel_logs')} ORDER BY \`id\` DESC LIMIT ${size}`,
    );
    return rows.map((row) => ({
      id: Number(row.id ?? 0), openid: String(row.openid ?? ''), name: String(row.name ?? ''),
      prize: String(row.prize ?? ''), delta: Number(row.delta ?? 0), day: String(row.day ?? ''),
      createdAt: String(row.createdAt ?? ''),
    }));
  }

  /** 最近的投票（含已结束），倒序。 */
  async listRecentVotes(limit = 20): Promise<VoteRow[]> {
    const size = Math.max(1, Math.min(100, Math.trunc(limit)));
    const rows = await this.q<RowDataPacket[]>(
      `SELECT *, DATE_FORMAT(\`created_at\`, '%Y-%m-%d %H:%i:%s') AS \`created_at\`
       FROM ${this.t('votes')} ORDER BY \`id\` DESC LIMIT ${size}`,
    );
    return rows.map((row) => this.normalizeVote(row));
  }

  /** 所有群宠物（后台列表用）。 */
  async listAllPets(limit = 100): Promise<PetRow[]> {
    const size = Math.max(1, Math.min(500, Math.trunc(limit)));
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`group_openid\`, \`name\`, \`exp\`, \`feeds\`, \`last_fed_by\`,
              DATE_FORMAT(\`last_fed_at\`, '%Y-%m-%d %H:%i:%s.%f') AS \`last_fed_at\`,
              DATE_FORMAT(\`created_at\`, '%Y-%m-%d %H:%i:%s') AS \`created_at\`
       FROM ${this.t('pets')} ORDER BY \`exp\` DESC LIMIT ${size}`,
    );
    return rows.map((row) => this.normalizePet(row));
  }

  /** 最近的结缘（后台列表用）。 */
  async listRecentBonds(limit = 100): Promise<BondRow[]> {
    const size = Math.max(1, Math.min(500, Math.trunc(limit)));
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`a_openid\`, \`a_name\`, \`b_openid\`, \`b_name\`, DATE_FORMAT(\`created_at\`, '%Y-%m-%d %H:%i:%s') AS \`created_at\`
       FROM ${this.t('bonds')} ORDER BY \`created_at\` DESC LIMIT ${size}`,
    );
    return rows.map((row) => ({
      aOpenid: String(row.a_openid ?? ''), aName: String(row.a_name ?? ''),
      bOpenid: String(row.b_openid ?? ''), bName: String(row.b_name ?? ''), createdAt: String(row.created_at ?? ''),
    }));
  }

  /** 进行中的数字炸弹（后台列表用）。 */
  async listActiveBombs(): Promise<BombRow[]> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`group_openid\`, \`low\`, \`high\`, \`secret\`, \`active\`, \`started_by\`, \`guess_count\`
       FROM ${this.t('bombs')} WHERE \`active\` = 1 ORDER BY \`updated_at\` DESC LIMIT 50`,
    );
    return rows.map((row) => ({
      groupOpenid: String(row.group_openid ?? ''), low: Number(row.low ?? 1), high: Number(row.high ?? 100),
      secret: Number(row.secret ?? 0), active: Number(row.active ?? 0) === 1,
      startedBy: String(row.started_by ?? ''), guessCount: Number(row.guess_count ?? 0),
    }));
  }

  /** 周报用的个人本周发言：总数 / 字数 / 每小时分布 / 每天分布 / 常用命令。 */
  async weekReportStats(openid: string, from: string, to: string): Promise<{
    total: number; chars: number;
    hours: Array<{ hour: number; count: number }>;
    days: Array<{ day: string; count: number }>;
    commands: Array<{ command: string; count: number }>;
  }> {
    const [totals, hours, days, commands] = await Promise.all([
      this.q<RowDataPacket[]>(
        `SELECT COUNT(*) AS \`n\`, COALESCE(SUM(CHAR_LENGTH(\`content\`)), 0) AS \`chars\` FROM ${this.t('messages')}
         WHERE \`user_openid\` = ? AND \`received_at\` >= ? AND \`received_at\` < ?`,
        [openid, from, to],
      ),
      this.q<RowDataPacket[]>(
        `SELECT HOUR(\`received_at\`) AS \`hour\`, COUNT(*) AS \`n\` FROM ${this.t('messages')}
         WHERE \`user_openid\` = ? AND \`received_at\` >= ? AND \`received_at\` < ? GROUP BY HOUR(\`received_at\`)`,
        [openid, from, to],
      ),
      this.q<RowDataPacket[]>(
        `SELECT DATE_FORMAT(\`received_at\`, '%Y-%m-%d') AS \`day\`, COUNT(*) AS \`n\` FROM ${this.t('messages')}
         WHERE \`user_openid\` = ? AND \`received_at\` >= ? AND \`received_at\` < ?
         GROUP BY DATE_FORMAT(\`received_at\`, '%Y-%m-%d')`,
        [openid, from, to],
      ),
      this.q<RowDataPacket[]>(
        `SELECT \`command\`, COUNT(*) AS \`n\` FROM ${this.t('command_usage')}
         WHERE \`user_openid\` = ? AND \`used_at\` >= ? AND \`used_at\` < ? GROUP BY \`command\` ORDER BY \`n\` DESC LIMIT 5`,
        [openid, from, to],
      ),
    ]);
    return {
      total: Number(totals[0]?.n ?? 0),
      chars: Number(totals[0]?.chars ?? 0),
      hours: hours.map((row) => ({ hour: Number(row.hour ?? 0), count: Number(row.n ?? 0) })),
      days: days.map((row) => ({ day: String(row.day ?? ''), count: Number(row.n ?? 0) })),
      commands: commands.map((row) => ({ command: String(row.command ?? ''), count: Number(row.n ?? 0) })),
    };
  }

  // ---- 倒计时 ----

  async getCountdowns(): Promise<CountdownRow[]> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`id\`, \`name\`, DATE_FORMAT(\`target_date\`, '%Y-%m-%d') AS \`target\`,
              \`owner_openid\` AS \`owner\`, DATE_FORMAT(\`created_at\`, '%Y-%m-%d') AS \`createdAt\`
       FROM ${this.t('countdowns')} ORDER BY \`target_date\` ASC LIMIT 200`,
    );
    return rows as unknown as CountdownRow[];
  }

  async addCountdown(id: string, name: string, target: string, owner: string, createdAt: string): Promise<void> {
    await this.q(
      `INSERT INTO ${this.t('countdowns')} (\`id\`, \`name\`, \`target_date\`, \`owner_openid\`, \`created_at\`)
       VALUES (?, ?, ?, ?, ?) ON DUPLICATE KEY UPDATE \`name\`=VALUES(\`name\`), \`target_date\`=VALUES(\`target_date\`)`,
      [id, name, target, owner, createdAt],
    );
  }

  async deleteCountdown(id: string): Promise<number> {
    const result = await this.q<ResultSetHeader>(`DELETE FROM ${this.t('countdowns')} WHERE \`id\` = ?`, [id]);
    return result.affectedRows;
  }

  async resetCountdowns(): Promise<void> {
    await this.q(`DELETE FROM ${this.t('countdowns')}`);
  }

  // ---- 日志 ----

  async insertLog(entry: LogEntry): Promise<void> {
    const time = toMysqlTime(entry.time);
    let fieldsJson: string | null = null;
    if (entry.fields) {
      try {
        fieldsJson = JSON.stringify(entry.fields);
      } catch {
        fieldsJson = null;
      }
    }
    await this.q(
      `INSERT INTO ${this.t('logs')} (\`time\`, \`level\`, \`scope\`, \`message\`, \`fields_json\`)
       VALUES (?, ?, ?, ?, ?)`,
      [time, entry.level, String(entry.scope ?? '').slice(0, 100), entry.message.slice(0, 2000), fieldsJson],
    );
  }

  /** 运行日志检索：级别 + 关键词（消息/作用域）+ 时间范围 + 分页。 */
  async queryLogs(query: LogQuery = {}): Promise<Paged<LogEntry>> {
    const limit = Math.max(1, Math.min(500, Math.floor(query.limit ?? 200)));
    const offset = Math.max(0, Math.floor(query.offset ?? 0));
    const where: string[] = [];
    const params: Array<string | number> = [];

    if (query.level) {
      where.push('`level` = ?');
      params.push(query.level);
    }
    const keyword = String(query.keyword ?? '').trim();
    if (keyword) {
      const like = `%${escapeLike(keyword)}%`;
      where.push('(`message` LIKE ? OR `scope` LIKE ? OR `fields_json` LIKE ?)');
      params.push(like, like, like);
    }
    const from = normalizeQueryTime(query.from, false);
    if (from) {
      where.push('`time` >= ?');
      params.push(from);
    }
    const to = normalizeQueryTime(query.to, true);
    if (to) {
      where.push('`time` <= ?');
      params.push(to);
    }
    const clause = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';

    const totals = await this.q<RowDataPacket[]>(
      `SELECT COUNT(*) AS \`n\` FROM ${this.t('logs')} ${clause}`,
      params,
    );
    const rows = await this.q<RowDataPacket[]>(
      `SELECT SUBSTRING(DATE_FORMAT(\`time\`, '%Y-%m-%d %H:%i:%s.%f'), 1, 23) AS \`time\`,
              \`level\`, \`scope\`, \`message\`, \`fields_json\`
       FROM ${this.t('logs')} ${clause}
       ORDER BY \`time\` DESC, \`id\` DESC LIMIT ? OFFSET ?`,
      [...params, limit, offset],
    );
    return {
      total: Number(totals[0]?.n ?? 0),
      rows: rows.map((row) => {
        let fields: Record<string, unknown> | undefined;
        if (row.fields_json) {
          try {
            fields = JSON.parse(row.fields_json as string) as Record<string, unknown>;
          } catch {
            fields = undefined;
          }
        }
        return {
          time: String(row.time ?? ''),
          level: row.level as LogEntry['level'],
          scope: String(row.scope ?? ''),
          message: String(row.message ?? ''),
          fields,
        };
      }),
    };
  }

  /** 兼容旧调用：按级别取最近 N 条，时间正序。 */
  async getLogs(level: string, limit: number): Promise<LogEntry[]> {
    const page = await this.queryLogs({ level: level || undefined, limit });
    return page.rows.reverse();
  }

  async clearLogs(): Promise<void> {
    await this.q(`DELETE FROM ${this.t('logs')}`);
  }

  // ---- 消息 / 群友 / 命令统计 ----

  async insertMessage(ctx: MessageContext): Promise<void> {
    const text = (value: unknown, max: number): string => String(value ?? '').slice(0, max);
    // 附件（图片 / 视频 / 语音 / 文件）存成 JSON：官方事件里的 attachments 字段，含 url / content_type / filename 等
    const attachments = (ctx.attachments ?? [])
      .map((item) => ({
        url: String(item.url ?? '').slice(0, 1000),
        contentType: String(item.content_type ?? '').slice(0, 100),
        filename: String(item.filename ?? '').slice(0, 255),
        size: Number(item.size ?? 0) || 0,
        width: Number(item.width ?? 0) || 0,
        height: Number(item.height ?? 0) || 0,
        voiceWav: String(item.voice_wav_url ?? '').slice(0, 1000),
        asr: String(item.asr_refer_text ?? '').slice(0, 500),
      }))
      .filter((item) => item.url || item.filename || item.voiceWav || item.asr);
    const attachmentsJson = attachments.length ? JSON.stringify(attachments).slice(0, 60000) : '';
    // 结构化卡片（小程序 / 分享卡片）：存官方 ark_data（含 fields.jump_url / preview 等）
    const arkJson = ctx.arkData ? JSON.stringify(ctx.arkData).slice(0, 60000) : '';
    // 所有字段先转字符串再截断：网关字段偶尔是数字/null，直接绑定会整条写入失败。
    await this.q(
      `INSERT INTO ${this.t('messages')}
       (\`id\`, \`scene\`, \`event_type\`, \`group_openid\`, \`user_openid\`, \`author_name\`, \`content\`, \`attachments\`, \`ark_data\`, \`event_time\`)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE \`content\`=VALUES(\`content\`), \`author_name\`=VALUES(\`author_name\`),
         \`attachments\`=VALUES(\`attachments\`), \`ark_data\`=VALUES(\`ark_data\`)`,
      [
        text(ctx.dedupeKey || `${ctx.scene}:${ctx.msgId ?? ctx.eventId ?? Date.now()}`, 255),
        text(ctx.scene, 10),
        text(ctx.payload?.t, 64),
        ctx.scene === 'group' ? text(ctx.targetOpenid, 255) : '',
        text(ctx.userOpenid, 255),
        text(ctx.authorName, 255),
        text(ctx.content, 4000),
        attachmentsJson,
        arkJson,
        text(ctx.timestamp, 64),
      ],
    );
  }

  /**
   * 服务器转发消息入库（群服互通：机器人把服务器事件/聊天转发到群里的那条）：
   * `event_type = 'SERVER_RELAY'`，消息记录里单独归成「服务器」卡片；
   * `author_name` 记服务器名，`group_openid` 记它被转发去的群。
   */
  async insertServerMessage(input: {
    serverId: string;
    serverName: string;
    groupOpenid: string;
    content: string;
  }): Promise<void> {
    const id = `SERVER_RELAY:${String(input.serverId ?? 'srv').slice(0, 40)}:${Date.now()}:${Math.random().toString(36).slice(2, 8)}`.slice(0, 255);
    await this.q(
      `INSERT INTO ${this.t('messages')}
       (\`id\`, \`scene\`, \`event_type\`, \`group_openid\`, \`user_openid\`, \`author_name\`, \`content\`)
       VALUES (?, 'group', 'SERVER_RELAY', ?, '', ?, ?)`,
      [
        id,
        String(input.groupOpenid ?? '').slice(0, 255),
        String(input.serverName || '服务器').slice(0, 255),
        String(input.content ?? '').slice(0, 4000),
      ],
    );
  }

  /** 读一条消息的 attachments JSON（消息附件本地缓存回写用）。 */
  async getMessageAttachments(messageId: string): Promise<string> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT COALESCE(\`attachments\`, '') AS \`attachments\` FROM ${this.t('messages')} WHERE \`id\` = ? LIMIT 1`,
      [String(messageId ?? '').slice(0, 255)],
    );
    return String(rows[0]?.attachments ?? '');
  }

  /** 回写 attachments JSON：附件下载到本地后，把 local 路径记回原附件里。 */
  async updateMessageAttachments(messageId: string, json: string): Promise<void> {
    await this.q(
      `UPDATE ${this.t('messages')} SET \`attachments\` = ? WHERE \`id\` = ?`,
      [String(json ?? '').slice(0, 60000), String(messageId ?? '').slice(0, 255)],
    );
  }

  async upsertMember(ctx: MessageContext): Promise<void> {
    const text = (value: unknown, max: number): string => String(value ?? '').slice(0, max);
    const openid = text(ctx.userOpenid, 255);
    const name = text(ctx.authorName, 255);
    const scene = text(ctx.scene, 10);
    const groupOpenid = scene === 'group' ? text(ctx.targetOpenid, 255) : '';
    const inGroup = scene === 'group';

    if (name) {
      // 群名片和 QQ 名字分开存：群里 authorName 是群名片，私聊是 QQ 名字。
      // 每个群的群名片也不一样：本群的上一次名片在 member_groups.group_card，按群单独比。
      let groupCard = '';
      if (inGroup && groupOpenid) {
        const cardRows = await this.q<RowDataPacket[]>(
          `SELECT COALESCE(\`group_card\`, '') AS \`groupCard\` FROM ${this.t('member_groups')}
           WHERE \`openid\` = ? AND \`group_openid\` = ? LIMIT 1`,
          [openid, groupOpenid],
        );
        groupCard = String(cardRows[0]?.groupCard ?? '');
      }
      const rows = await this.q<RowDataPacket[]>(
        `SELECT \`group_name\` AS \`groupName\`, \`c2c_name\` AS \`c2cName\`,
                \`last_group_openid\` AS \`lastGroup\`
         FROM ${this.t('members')} WHERE \`openid\` = ? LIMIT 1`,
        [openid],
      );
      const state: MemberNameState | null = rows.length === 0
        ? null
        : {
            groupName: String(rows[0]?.groupName ?? ''),
            c2cName: String(rows[0]?.c2cName ?? ''),
            lastGroupOpenid: String(rows[0]?.lastGroup ?? ''),
          };
      // 有本群旧名片就按本群名片比；老数据没回填到名片时沿用「同一个群才比」兜底
      const oldName = inGroup && groupCard
        ? (shouldRecordRename(groupCard, name, null) ? groupCard : '')
        : renameInScene(scene, groupOpenid, name, state);
      if (oldName) {
        await this.q(
          `INSERT INTO ${this.t('member_names')} (\`openid\`, \`scene\`, \`old_name\`, \`new_name\`) VALUES (?, ?, ?, ?)`,
          [openid, scene, oldName, name],
        );
      }
    }

    // 两个名字列各自只被对应场景写入，空值不覆盖；`name` 留作最近一次说话的名字
    await this.q(
      `INSERT INTO ${this.t('members')}
         (\`openid\`, \`name\`, \`scene\`, \`group_name\`, \`c2c_name\`, \`last_group_openid\`, \`message_count\`)
       VALUES (?, ?, ?, ?, ?, ?, 1)
       ON DUPLICATE KEY UPDATE
         \`name\`=IF(VALUES(\`name\`) = '', \`name\`, VALUES(\`name\`)),
         \`group_name\`=IF(VALUES(\`group_name\`) = '', \`group_name\`, VALUES(\`group_name\`)),
         \`c2c_name\`=IF(VALUES(\`c2c_name\`) = '', \`c2c_name\`, VALUES(\`c2c_name\`)),
         \`last_group_openid\`=IF(VALUES(\`last_group_openid\`) = '', \`last_group_openid\`, VALUES(\`last_group_openid\`)),
         \`message_count\`=\`message_count\` + 1`,
      [openid, name, scene, inGroup ? name : '', inGroup ? '' : name, groupOpenid],
    );

    // 「谁在哪个群」单独记一份：同一个人可以待过多个群，群友档案和选人组件都按这个分类；
    // 每个群的群名片单独存 group_card（同一个人在不同群的群名片不一样）
    if (inGroup && groupOpenid) {
      await this.q(
        `INSERT INTO ${this.t('member_groups')} (\`openid\`, \`group_openid\`, \`message_count\`, \`group_card\`)
         VALUES (?, ?, 1, ?)
         ON DUPLICATE KEY UPDATE \`message_count\` = \`message_count\` + 1, \`in_group\` = 1, \`left_at\` = NULL,
           \`group_card\` = IF(VALUES(\`group_card\`) = '', \`group_card\`, VALUES(\`group_card\`))`,
        [openid, groupOpenid, name],
      );
    }
  }

  async recordCommand(command: string, ctx: MessageContext): Promise<void> {
    await this.q(
      `INSERT INTO ${this.t('command_usage')} (\`command\`, \`user_openid\`, \`scene\`) VALUES (?, ?, ?)`,
      [String(command).slice(0, 64), String(ctx.userOpenid ?? '').slice(0, 255), String(ctx.scene ?? '').slice(0, 10)],
    );
  }

  /** 把文本里被 @ 的 OpenID 批量查成昵称（一次 IN 查询，最多 500 个）。 */
  private async mentionNameMap(texts: Array<string | null | undefined>): Promise<Map<string, string>> {
    const ids = new Set<string>();
    for (const text of texts) for (const id of mentionIds(String(text ?? ''))) ids.add(id);
    if (ids.size === 0) return new Map();
    const list = [...ids].slice(0, 500);
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`openid\`, \`name\` FROM ${this.t('members')} WHERE \`openid\` IN (${list.map(() => '?').join(',')})`,
      list,
    );
    const map = new Map<string, string>();
    for (const row of rows) map.set(String(row.openid), String(row.name ?? ''));
    return map;
  }

  /** 消息内容里的 <@OpenID> 换成昵称后再交给界面。 */
  private async decorateMessageMentions(rows: MessageRow[]): Promise<MessageRow[]> {
    if (rows.length === 0) return rows;
    const names = await this.mentionNameMap(rows.map((row) => row.content));
    if (names.size === 0) return rows;
    for (const row of rows) row.content = replaceMentions(String(row.content ?? ''), names);
    return rows;
  }

  /** 事件摘要同理。 */
  private async decorateEventMentions(rows: EventRow[]): Promise<EventRow[]> {
    if (rows.length === 0) return rows;
    const names = await this.mentionNameMap(rows.map((row) => row.summary));
    if (names.size === 0) return rows;
    for (const row of rows) row.summary = replaceMentions(String(row.summary ?? ''), names);
    return rows;
  }

  /** 消息检索：场景 / 用户 / 关键词（内容、昵称、OpenID）/ 时间范围 / 分页。 */
  async queryMessages(query: MessageQuery = {}): Promise<Paged<MessageRow>> {
    const limit = Math.max(1, Math.min(500, Math.floor(query.limit ?? 100)));
    const offset = Math.max(0, Math.floor(query.offset ?? 0));
    const where: string[] = [];
    const params: Array<string | number> = [];

    if (query.scene === 'group' || query.scene === 'c2c') {
      where.push('`scene` = ?');
      params.push(query.scene);
    }
    if (query.userOpenid) {
      where.push('`user_openid` = ?');
      params.push(String(query.userOpenid).slice(0, 255));
    }
    const keyword = String(query.keyword ?? '').trim();
    if (keyword) {
      const like = `%${escapeLike(keyword)}%`;
      where.push('(`content` LIKE ? OR `author_name` LIKE ? OR `user_openid` LIKE ? OR `id` LIKE ?)');
      params.push(like, like, like, like);
    }
    const from = normalizeQueryTime(query.from, false);
    if (from) {
      where.push('`received_at` >= ?');
      params.push(from);
    }
    const to = normalizeQueryTime(query.to, true);
    if (to) {
      where.push('`received_at` <= ?');
      params.push(to);
    }
    // 增量拉取：只要 since（含）之后的新消息；气泡轮询用，避免每次拉 20 条全量
    const since = normalizeQueryTime(query.since, false);
    if (since) {
      where.push('`received_at` >= ?');
      params.push(since);
    }
    const clause = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';

    const totals = await this.q<RowDataPacket[]>(
      `SELECT COUNT(*) AS \`n\` FROM ${this.t('messages')} ${clause}`,
      params,
    );
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`id\`, \`scene\`, \`event_type\` AS \`eventType\`, \`group_openid\` AS \`groupOpenid\`,
              \`user_openid\` AS \`userOpenid\`, \`author_name\` AS \`authorName\`, \`content\`,
              COALESCE(\`attachments\`, '') AS \`attachments\`, COALESCE(\`ark_data\`, '') AS \`arkData\`,
              \`event_time\` AS \`eventTime\`,
              SUBSTRING(DATE_FORMAT(\`received_at\`, '%Y-%m-%d %H:%i:%s.%f'), 1, 23) AS \`receivedAt\`
       FROM ${this.t('messages')} ${clause}
       ORDER BY \`received_at\` DESC, \`id\` DESC LIMIT ? OFFSET ?`,
      [...params, limit, offset],
    );
    return { total: Number(totals[0]?.n ?? 0), rows: await this.decorateMessageMentions(rows as unknown as MessageRow[]) };
  }

  async getMessages(limit: number): Promise<MessageRow[]> {
    return (await this.queryMessages({ limit })).rows;
  }

  /** 按关键词搜索入库消息（内容或发言人），返回最近 N 条。 */
  async searchMessages(keyword: string, limit = 8): Promise<MessageRow[]> {
    const like = `%${keyword}%`;
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`id\`, \`scene\`, \`event_type\` AS \`eventType\`, \`group_openid\` AS \`groupOpenid\`,
              \`user_openid\` AS \`userOpenid\`, \`author_name\` AS \`authorName\`, \`content\`,
              COALESCE(\`attachments\`, '') AS \`attachments\`, COALESCE(\`ark_data\`, '') AS \`arkData\`,
              \`event_time\` AS \`eventTime\`, \`received_at\` AS \`receivedAt\`
       FROM ${this.t('messages')}
       WHERE \`content\` LIKE ? OR \`author_name\` LIKE ?
       ORDER BY \`received_at\` DESC LIMIT ?`,
      [like, like, limit],
    );
    return rows as unknown as MessageRow[];
  }

  /** 成员列表的公共字段与联表，档案页详情也复用，保证列表与详情口径一致。 */
  private memberSelectSql(): string {
    return `SELECT m.\`openid\`, m.\`qq_uin\` AS \`qqUin\`, m.\`name\`, m.\`scene\`, m.\`message_count\` AS \`messageCount\`,
                   m.\`group_name\` AS \`groupName\`, m.\`c2c_name\` AS \`c2cName\`,
                   m.\`first_seen\` AS \`firstSeen\`, m.\`last_seen\` AS \`lastSeen\`,
                   COALESCE(c.\`points\`, 0) AS \`points\`, COALESCE(c.\`streak\`, 0) AS \`streak\`,
                   COALESCE(c.\`spent_points\`, 0) AS \`spentPoints\`,
                   COALESCE(c.\`fish_points\`, 0) AS \`fishPoints\`,
                   COALESCE(b.\`bindingCount\`, 0) AS \`bindingCount\`,
                   COALESCE(u.\`commandCount\`, 0) AS \`commandCount\`,
                   COALESCE(v.\`violationCount\`, 0) AS \`violationCount\`,
                   COALESCE(n.\`nameChanges\`, 0) AS \`nameChanges\`,
                   COALESCE(p.\`note\`, '') AS \`note\`, COALESCE(p.\`tags_json\`, '[]') AS \`tagsJson\`,
                   COALESCE(p.\`favorite\`, 0) AS \`favorite\`,
                   COALESCE(gg.\`groupCount\`, 0) AS \`groupCount\`,
                   COALESCE(gg.\`groupNames\`, '') AS \`groupNames\`,
                   COALESCE(gg.\`groupCards\`, '') AS \`groupCards\`,
                   COALESCE(gg.\`groupList\`, '') AS \`groupList\`,
                   COALESCE(gg.\`groupIds\`, '') AS \`groupIds\`,
                   COALESCE(gg.\`activeGroups\`, 0) AS \`activeGroups\`,
                   COALESCE(gg.\`leftGroups\`, 0) AS \`leftGroups\`,
                   COALESCE(gg.\`kickedGroups\`, 0) AS \`kickedGroups\`,
                   COALESCE(gg.\`lastSpeakAt\`, '') AS \`lastSpeakAt\`
            FROM ${this.t('members')} m
            LEFT JOIN ${this.t('checkins')} c ON c.\`key\` = CONCAT(m.\`scene\`, ':', m.\`openid\`)
            LEFT JOIN (SELECT \`qq_openid\`, COUNT(*) AS \`bindingCount\` FROM ${this.t('mc_bindings')} GROUP BY \`qq_openid\`) b
              ON b.\`qq_openid\` = m.\`openid\`
            LEFT JOIN (SELECT \`user_openid\`, COUNT(*) AS \`commandCount\` FROM ${this.t('command_usage')} GROUP BY \`user_openid\`) u
              ON u.\`user_openid\` = m.\`openid\`
            LEFT JOIN (SELECT \`user_openid\`, COUNT(*) AS \`violationCount\` FROM ${this.t('mod_violations')} GROUP BY \`user_openid\`) v
              ON v.\`user_openid\` = m.\`openid\`
            LEFT JOIN (SELECT \`openid\`, COUNT(*) AS \`nameChanges\` FROM ${this.t('member_names')} GROUP BY \`openid\`) n
              ON n.\`openid\` = m.\`openid\`
            LEFT JOIN ${this.t('member_profiles')} p
              ON p.\`openid\` = m.\`openid\` AND p.\`scene\` = m.\`scene\`
            LEFT JOIN (SELECT mg.\`openid\`,
                              COUNT(*) AS \`groupCount\`,
                              SUM(mg.\`in_group\` = 1) AS \`activeGroups\`,
                              SUM(mg.\`in_group\` = 0) AS \`leftGroups\`,
                              GROUP_CONCAT(COALESCE(NULLIF(g.\`name\`, ''), CONCAT('群 ', RIGHT(mg.\`group_openid\`, 6)))
                                           ORDER BY mg.\`last_seen\` DESC SEPARATOR '|') AS \`groupNames\`,
                              GROUP_CONCAT(NULLIF(mg.\`group_card\`, '') ORDER BY mg.\`last_seen\` DESC SEPARATOR '|') AS \`groupCards\`,
                              SUM(mg.\`in_group\` = 0 AND mg.\`leave_kind\` = 'kicked') AS \`kickedGroups\`,
                              COALESCE(DATE_FORMAT(COALESCE(GREATEST(MAX(mg.\`last_speak_at\`), MAX(mg.\`last_seen\`)), MAX(mg.\`last_seen\`)), '%Y-%m-%d %H:%i:%s'), '') AS \`lastSpeakAt\`,
                              GROUP_CONCAT(CONCAT(IF(mg.\`in_group\` = 1, '+', IF(mg.\`leave_kind\` = 'kicked', 'x', '-')),
                                                  COALESCE(NULLIF(g.\`name\`, ''), CONCAT('群 ', RIGHT(mg.\`group_openid\`, 6))))
                                           ORDER BY mg.\`last_seen\` DESC SEPARATOR '|') AS \`groupList\`,
                              GROUP_CONCAT(mg.\`group_openid\` ORDER BY mg.\`last_seen\` DESC SEPARATOR '|') AS \`groupIds\`
                       FROM ${this.t('member_groups')} mg
                       LEFT JOIN ${this.t('groups')} g ON g.\`group_openid\` = mg.\`group_openid\`
                       GROUP BY mg.\`openid\`) gg
              ON gg.\`openid\` = m.\`openid\``;
  }

  private normalizeMemberRow(row: RowDataPacket): MemberRow {
    const result = row as unknown as MemberRow;
    result.favorite = Number(result.favorite) === 1;
    result.qqUin = String(result.qqUin ?? '');
    result.groupName = String(result.groupName ?? '');
    result.c2cName = String(result.c2cName ?? '');
    result.nameChanges = Number(result.nameChanges ?? 0);
    result.spentPoints = Number(result.spentPoints ?? 0);
    result.fishPoints = Number(result.fishPoints ?? 0);
    result.groupCount = Number(result.groupCount ?? 0);
    result.groupNames = String(result.groupNames ?? '');
    result.groupCards = String(result.groupCards ?? '');
    result.groupList = String(result.groupList ?? '');
    result.groupIds = String(result.groupIds ?? '');
    result.activeGroups = Number(result.activeGroups ?? 0);
    result.leftGroups = Number(result.leftGroups ?? 0);
    result.kickedGroups = Number(result.kickedGroups ?? 0);
    result.lastSpeakAt = String(result.lastSpeakAt ?? '');
    result.tagsJson = typeof result.tagsJson === 'string' ? result.tagsJson : '[]';
    // 列表与档案用同一套经验口径，钓鱼积分只按 20% 计
    result.exp = memberExp({
      messageCount: Number(result.messageCount ?? 0),
      commandCount: Number(result.commandCount ?? 0),
      earnedPoints: Number(result.points ?? 0) + result.spentPoints,
      fishPoints: result.fishPoints,
    });
    return result;
  }

  /** 某位群友的改名历史（新的在前）。 */
  async getMemberNames(openid: string, limit = 30): Promise<MemberNameRow[]> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`id\`, \`scene\`, \`old_name\` AS \`oldName\`, \`new_name\` AS \`newName\`,
              DATE_FORMAT(\`changed_at\`, '%Y-%m-%d %H:%i:%s') AS \`changedAt\`
       FROM ${this.t('member_names')} WHERE \`openid\` = ?
       ORDER BY \`id\` DESC LIMIT ?`,
      [openid, Math.max(1, Math.min(200, Math.floor(limit)))],
    );
    return rows as unknown as MemberNameRow[];
  }

  /** 记一条群友资料变更（改前 → 改后）；old === new 不记。返回是否真的写入。 */
  async recordMemberChange(input: {
    openid: string;
    field: string;
    oldValue?: string;
    newValue?: string;
    source?: string;
    groupOpenid?: string;
  }): Promise<boolean> {
    const oldValue = String(input.oldValue ?? '').slice(0, 500);
    const newValue = String(input.newValue ?? '').slice(0, 500);
    if (oldValue === newValue) return false;
    await this.q(
      `INSERT INTO ${this.t('member_changes')} (\`openid\`, \`group_openid\`, \`field\`, \`old_value\`, \`new_value\`, \`source\`)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [String(input.openid ?? '').slice(0, 255), String(input.groupOpenid ?? '').slice(0, 255),
        String(input.field ?? '').slice(0, 32), oldValue, newValue, String(input.source ?? '').slice(0, 24)],
    );
    return true;
  }

  /** 批量记变更（每 100 条一条 INSERT）。返回写入条数。 */
  async recordMemberChanges(items: Array<{
    openid: string; field: string; oldValue?: string; newValue?: string; source?: string; groupOpenid?: string;
  }>): Promise<number> {
    const rows: string[][] = [];
    for (const item of items) {
      const oldValue = String(item.oldValue ?? '').slice(0, 500);
      const newValue = String(item.newValue ?? '').slice(0, 500);
      if (oldValue === newValue) continue;
      rows.push([
        String(item.openid ?? '').slice(0, 255), String(item.groupOpenid ?? '').slice(0, 255),
        String(item.field ?? '').slice(0, 32), oldValue, newValue, String(item.source ?? '').slice(0, 24),
      ]);
    }
    for (let i = 0; i < rows.length; i += 100) {
      const chunk = rows.slice(i, i + 100);
      const placeholders = chunk.map(() => '(?, ?, ?, ?, ?, ?)').join(', ');
      const params: string[] = [];
      for (const row of chunk) params.push(...row);
      await this.q(
        `INSERT INTO ${this.t('member_changes')}
           (\`openid\`, \`group_openid\`, \`field\`, \`old_value\`, \`new_value\`, \`source\`)
         VALUES ${placeholders}`,
        params,
      );
    }
    return rows.length;
  }

  /** 某位群友的资料变更历史（每个字段的改前→改后），新的在前。 */
  async getMemberChanges(openid: string, limit = 200): Promise<MemberChangeRow[]> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT c.\`id\`, c.\`openid\`, c.\`group_openid\` AS \`groupOpenid\`,
              CASE WHEN c.\`group_openid\` = '' THEN ''
                   ELSE COALESCE(NULLIF(g.\`name\`, ''), CONCAT('群 ', RIGHT(c.\`group_openid\`, 6))) END AS \`groupName\`,
              c.\`field\`, c.\`old_value\` AS \`oldValue\`, c.\`new_value\` AS \`newValue\`,
              c.\`source\`, DATE_FORMAT(c.\`changed_at\`, '%Y-%m-%d %H:%i:%s') AS \`changedAt\`
       FROM ${this.t('member_changes')} c
       LEFT JOIN ${this.t('groups')} g ON g.\`group_openid\` = c.\`group_openid\`
       WHERE c.\`openid\` = ? ORDER BY c.\`id\` DESC LIMIT ?`,
      [openid, Math.max(1, Math.min(1000, Math.floor(limit)))],
    );
    return rows.map((row) => ({
      id: Number(row.id ?? 0),
      openid: String(row.openid ?? openid),
      groupOpenid: String(row.groupOpenid ?? ''),
      groupName: String(row.groupName ?? ''),
      field: String(row.field ?? ''),
      oldValue: String(row.oldValue ?? ''),
      newValue: String(row.newValue ?? ''),
      source: String(row.source ?? ''),
      changedAt: String(row.changedAt ?? ''),
    }));
  }

  /**
   * 后台批量踢人：把 member_groups 标成「已踢出」并留下踢人记录，档案与历史发言都保留。
   * 以前没在这个群建档的也会补一条被踢记录。返回处理人数。
   */
  async markMembersKicked(groupOpenid: string, openids: string[], by = ''): Promise<number> {
    const group = String(groupOpenid ?? '').trim().slice(0, 255);
    const ids = [...new Set((openids ?? []).map((id) => String(id ?? '').trim()).filter(Boolean))].slice(0, 2000);
    if (!group || ids.length === 0) return 0;
    const byText = String(by ?? '').slice(0, 255);
    const before = new Map<string, boolean>();
    for (let i = 0; i < ids.length; i += 200) {
      const chunk = ids.slice(i, i + 200);
      const rows = await this.q<RowDataPacket[]>(
        `SELECT \`openid\`, \`in_group\` AS \`inGroup\`, COALESCE(\`leave_kind\`, '') AS \`leaveKind\`
         FROM ${this.t('member_groups')} WHERE \`group_openid\` = ? AND \`openid\` IN (${chunk.map(() => '?').join(',')})`,
        [group, ...chunk],
      );
      for (const row of rows) before.set(String(row.openid), Number(row.inGroup) === 1);
    }
    for (let i = 0; i < ids.length; i += 100) {
      const chunk = ids.slice(i, i + 100);
      // 一条语句同时处理「已有记录」与「没建过档」：都标成被踢，档案本身留着
      const values = chunk.map(() => "(?, ?, 0, 0, NOW(3), 'kicked', ?, NOW(3))").join(', ');
      const params: string[] = [];
      for (const id of chunk) params.push(id, group, byText);
      await this.q(
        `INSERT INTO ${this.t('member_groups')}
           (\`openid\`, \`group_openid\`, \`message_count\`, \`in_group\`, \`left_at\`, \`leave_kind\`, \`kicked_by\`, \`kicked_at\`)
         VALUES ${values}
         ON DUPLICATE KEY UPDATE
           \`in_group\` = 0, \`left_at\` = COALESCE(\`left_at\`, NOW(3)),
           \`leave_kind\` = 'kicked', \`kicked_by\` = VALUES(\`kicked_by\`), \`kicked_at\` = NOW(3)`,
        params,
      );
    }
    await this.recordMemberChanges(ids.map((id) => ({
      openid: id, groupOpenid: group, field: 'inGroup',
      oldValue: before.get(id) === false ? '已退出' : '在群',
      newValue: byText ? `已被踢出（${byText}）` : '已被踢出',
      source: 'kick',
    })));
    return ids.length;
  }

  /**
   * 后台「批量管理」筛人用：某群里所有人的群内档案 + 积分 + 绑定的游戏名。
   * 包含已退群 / 已被踢的人（调用方按 includeLeft 过滤）。
   */
  async listGroupMemberProfiles(groupOpenid: string): Promise<MemberGroupProfileRow[]> {
    const group = String(groupOpenid ?? '').trim().slice(0, 255);
    if (!group) return [];
    const rows = await this.q<RowDataPacket[]>(
      `SELECT mg.\`openid\`,
              COALESCE(NULLIF(mg.\`group_card\`, ''), NULLIF(m.\`group_name\`, ''), NULLIF(m.\`name\`, ''), mg.\`openid\`) AS \`name\`,
              COALESCE(NULLIF(m.\`qq_uin\`, ''), mg.\`qq_uin\`, '') AS \`qqUin\`,
              mg.\`message_count\` AS \`messageCount\`,
              mg.\`in_group\` AS \`inGroup\`,
              COALESCE(mg.\`leave_kind\`, '') AS \`leaveKind\`,
              COALESCE(DATE_FORMAT(mg.\`last_seen\`, '%Y-%m-%d %H:%i:%s'), '') AS \`lastSeen\`,
              COALESCE(DATE_FORMAT(mg.\`last_speak_at\`, '%Y-%m-%d %H:%i:%s'), '') AS \`lastSpeakAt\`,
              COALESCE(DATE_FORMAT(mg.\`join_at\`, '%Y-%m-%d %H:%i:%s'), '') AS \`joinAt\`,
              COALESCE(mg.\`qun_role\`, 0) AS \`qunRole\`,
              COALESCE(c.\`points\`, 0) AS \`points\`,
              COALESCE((SELECT GROUP_CONCAT(b.\`player_name\` ORDER BY b.\`platform\`, b.\`player_name\`)
                        FROM ${this.t('mc_bindings')} b WHERE b.\`qq_openid\` = mg.\`openid\`), '') AS \`gameNames\`
       FROM ${this.t('member_groups')} mg
       LEFT JOIN ${this.t('members')} m ON m.\`openid\` = mg.\`openid\`
       LEFT JOIN ${this.t('checkins')} c ON c.\`key\` = CONCAT('group:', mg.\`openid\`)
       WHERE mg.\`group_openid\` = ?
       ORDER BY mg.\`in_group\` DESC, mg.\`last_seen\` DESC
       LIMIT 5000`,
      [group],
    );
    return rows.map((row) => ({
      openid: String(row.openid ?? ''),
      name: String(row.name ?? ''),
      qqUin: String(row.qqUin ?? ''),
      messageCount: Number(row.messageCount ?? 0),
      inGroup: Number(row.inGroup ?? 0) === 1,
      leaveKind: String(row.leaveKind ?? ''),
      lastSeen: String(row.lastSeen ?? ''),
      lastSpeakAt: String(row.lastSpeakAt ?? ''),
      joinAt: String(row.joinAt ?? ''),
      qunRole: Number(row.qunRole ?? 0),
      points: Number(row.points ?? 0),
      gameNames: String(row.gameNames ?? ''),
    }));
  }

  /**
   * sort: messages 发言数 / points 积分 / recent 最近活跃 / commands 命令数.
   * filter.group 传群 OpenID 只看那个群的人；filter.scene 传 group / c2c 按最近场景筛；
   * filter.status 传 active（还在群）/ left（已退群）只挑对应状态的档案。
   * limit <= 0 表示不限制条数（「显示全部」/ 全量导出用）。
   */
  async getMembers(
    limit: number,
    sort = 'messages',
    filter: { scene?: string; group?: string; status?: string } = {},
  ): Promise<MemberRow[]> {
    const order = sort === 'points' ? '`points` DESC'
      : sort === 'recent' ? '`lastSeen` DESC'
        : sort === 'commands' ? '`commandCount` DESC'
          : '`messageCount` DESC';
    const where: string[] = [];
    const params: Array<string | number> = [];
    if (filter.scene === 'c2c') {
      // 「私聊」按有没有私聊过算，而不是「最近一次是私聊」——不然群里聊两句就消失了
      where.push("m.`c2c_name` <> ''");
    } else if (filter.scene === 'group') {
      where.push(`EXISTS (SELECT 1 FROM ${this.t('member_groups')} mg WHERE mg.\`openid\` = m.\`openid\`)`);
    }
    const status = filter.status === 'active' || filter.status === 'left' ? filter.status : '';
    const group = String(filter.group ?? '').trim().slice(0, 255);
    if (group) {
      // 选了具体的群：状态跟着这个群走（在这个群 / 已退出这个群）
      const inGroup = status === 'active' ? ' AND mg.`in_group` = 1' : status === 'left' ? ' AND mg.`in_group` = 0' : '';
      where.push(`EXISTS (SELECT 1 FROM ${this.t('member_groups')} mg
                          WHERE mg.\`openid\` = m.\`openid\` AND mg.\`group_openid\` = ?${inGroup})`);
      params.push(group);
    } else if (status === 'active') {
      where.push(`EXISTS (SELECT 1 FROM ${this.t('member_groups')} mg
                          WHERE mg.\`openid\` = m.\`openid\` AND mg.\`in_group\` = 1)`);
    } else if (status === 'left') {
      // 一个群都不在了才算「已退群」：退了一个群但还在另一个群的人不算
      where.push(`EXISTS (SELECT 1 FROM ${this.t('member_groups')} mg WHERE mg.\`openid\` = m.\`openid\`)
                  AND NOT EXISTS (SELECT 1 FROM ${this.t('member_groups')} mg2
                                  WHERE mg2.\`openid\` = m.\`openid\` AND mg2.\`in_group\` = 1)`);
    }
    const clause = where.length > 0 ? ` WHERE ${where.join(' AND ')}` : '';
    const limitClause = limit > 0 ? ' LIMIT ?' : '';
    const rows = await this.q<RowDataPacket[]>(
      `${this.memberSelectSql()}${clause} ORDER BY \`favorite\` DESC, ${order}${limitClause}`,
      limit > 0 ? [...params, limit] : params,
    );
    const members = rows.map((row) => this.normalizeMemberRow(row));
    if (group && members.length > 0) {
      // 选了具体的群：展示名用「本群的群名片」（每个群的群友名字不一样，单独记）
      const cards = new Map<string, string>();
      const ids = members.map((item) => item.openid);
      for (let i = 0; i < ids.length; i += 500) {
        const chunk = ids.slice(i, i + 500);
        const cardRows = await this.q<RowDataPacket[]>(
          `SELECT \`openid\`, COALESCE(\`group_card\`, '') AS \`card\` FROM ${this.t('member_groups')}
           WHERE \`group_openid\` = ? AND \`openid\` IN (${chunk.map(() => '?').join(',')})`,
          [group, ...chunk],
        );
        for (const row of cardRows) {
          const card = String(row.card ?? '');
          if (card) cards.set(String(row.openid), card);
        }
      }
      for (const item of members) {
        const card = cards.get(item.openid);
        if (card) item.groupName = card;
      }
    }
    return members;
  }

  /**
   * 后台「选群友」组件的筛选条件：群昵称 / QQ 名字 / 游戏角色 / 群名 / OpenID 都认。
   * filter.group 传群 OpenID 只搜那个群的人；filter.scene 传 'c2c' 只看私聊过的；
   * filter.status 默认 active（排除已退群的人），传 'all' 就不过滤，传 'left' 只看已退群的。
   */
  private memberPickWhere(
    query: string,
    filter: { group?: string; scene?: string; status?: string } = {},
  ): { clause: string; params: Array<string | number> } {
    const q = String(query ?? '').trim().slice(0, 64);
    const like = `%${q.replace(/[\\%_]/g, (ch) => `\\${ch}`)}%`;
    const where: string[] = [
      `(? = '' OR m.\`group_name\` LIKE ? OR m.\`c2c_name\` LIKE ? OR m.\`name\` LIKE ?
        OR b.\`playerName\` LIKE ? OR m.\`openid\` = ?
        OR EXISTS (SELECT 1 FROM ${this.t('member_groups')} mgx
                     LEFT JOIN ${this.t('groups')} gx ON gx.\`group_openid\` = mgx.\`group_openid\`
                   WHERE mgx.\`openid\` = m.\`openid\` AND (gx.\`name\` LIKE ? OR mgx.\`group_card\` LIKE ?)))`,
    ];
    const params: Array<string | number> = [q, like, like, like, like, q, like, like];
    const group = String(filter.group ?? '').trim().slice(0, 255);
    const status = filter.status === 'all' ? '' : filter.status === 'left' ? 'left' : 'active';
    if (group) {
      // 选了群：状态就按「在这个群里 / 已退出这个群」算
      const flag = status === 'left' ? ' AND mg.`in_group` = 0' : status === 'active' ? ' AND mg.`in_group` = 1' : '';
      where.push(`EXISTS (SELECT 1 FROM ${this.t('member_groups')} mg
                          WHERE mg.\`openid\` = m.\`openid\` AND mg.\`group_openid\` = ?${flag})`);
      params.push(group);
    } else if (status === 'active') {
      // 退了一个群但还在别的群的人不算退群；只有私聊过（没有群记录）的人照常能选
      where.push(`(NOT EXISTS (SELECT 1 FROM ${this.t('member_groups')} mg0
                               WHERE mg0.\`openid\` = m.\`openid\` AND mg0.\`in_group\` = 0)
                   OR EXISTS (SELECT 1 FROM ${this.t('member_groups')} mg1
                              WHERE mg1.\`openid\` = m.\`openid\` AND mg1.\`in_group\` = 1))`);
    } else if (status === 'left') {
      where.push(`EXISTS (SELECT 1 FROM ${this.t('member_groups')} mg2
                          WHERE mg2.\`openid\` = m.\`openid\` AND mg2.\`in_group\` = 0)
                  AND NOT EXISTS (SELECT 1 FROM ${this.t('member_groups')} mg3
                                  WHERE mg3.\`openid\` = m.\`openid\` AND mg3.\`in_group\` = 1)`);
    }
    if (filter.scene === 'c2c') {
      where.push("m.\`c2c_name\` <> ''");
    }
    return { clause: where.join(' AND '), params };
  }

  /** 选人组件的数据源（群友档案精简版），分页：offset 用于「加载更多」。 */
  async searchMemberPicks(
    query: string,
    limit = 20,
    filter: { group?: string; scene?: string; status?: string } = {},
    offset = 0,
  ): Promise<MemberPickRow[]> {
    const { clause, params } = this.memberPickWhere(query, filter);
    const rows = await this.q<RowDataPacket[]>(
      `SELECT m.\`openid\`, m.\`name\`, m.\`group_name\` AS \`groupName\`, m.\`c2c_name\` AS \`c2cName\`,
              m.\`message_count\` AS \`messageCount\`,
              DATE_FORMAT(m.\`last_seen\`, '%Y-%m-%d %H:%i:%s') AS \`lastSeen\`,
              COALESCE(b.\`playerName\`, '') AS \`gameName\`,
              COALESCE(gm.\`guild_id\`, 0) AS \`guildId\`,
              COALESCE(gu.\`name\`, '') AS \`guildName\`,
              COALESCE(gg.\`groupCount\`, 0) AS \`groupCount\`,
              COALESCE(gg.\`groupNames\`, '') AS \`groupNames\`,
              COALESCE(gg.\`groupList\`, '') AS \`groupList\`,
              COALESCE(gg.\`groupIds\`, '') AS \`groupIds\`,
              COALESCE(gg.\`activeGroups\`, 0) AS \`activeGroups\`,
              COALESCE(gg.\`leftGroups\`, 0) AS \`leftGroups\`
       FROM ${this.t('members')} m
       LEFT JOIN (
         SELECT \`qq_openid\`,
                SUBSTRING_INDEX(GROUP_CONCAT(\`player_name\` ORDER BY FIELD(\`platform\`, 'java', 'bedrock')), ',', 1) AS \`playerName\`
         FROM ${this.t('mc_bindings')} GROUP BY \`qq_openid\`
       ) b ON b.\`qq_openid\` = m.\`openid\`
       LEFT JOIN ${this.t('guild_members')} gm ON gm.\`user_openid\` = m.\`openid\`
       LEFT JOIN ${this.t('guilds')} gu ON gu.\`id\` = gm.\`guild_id\`
       LEFT JOIN (SELECT mg.\`openid\`,
                         COUNT(*) AS \`groupCount\`,
                         SUM(mg.\`in_group\` = 1) AS \`activeGroups\`,
                         SUM(mg.\`in_group\` = 0) AS \`leftGroups\`,
                         GROUP_CONCAT(COALESCE(NULLIF(g.\`name\`, ''), CONCAT('群 ', RIGHT(mg.\`group_openid\`, 6)))
                                      ORDER BY mg.\`last_seen\` DESC SEPARATOR '|') AS \`groupNames\`,
                         GROUP_CONCAT(CONCAT(IF(mg.\`in_group\` = 1, '+', IF(mg.\`leave_kind\` = 'kicked', 'x', '-')),
                                             COALESCE(NULLIF(g.\`name\`, ''), CONCAT('群 ', RIGHT(mg.\`group_openid\`, 6))))
                                      ORDER BY mg.\`last_seen\` DESC SEPARATOR '|') AS \`groupList\`,
                         GROUP_CONCAT(mg.\`group_openid\` ORDER BY mg.\`last_seen\` DESC SEPARATOR '|') AS \`groupIds\`
                  FROM ${this.t('member_groups')} mg
                  LEFT JOIN ${this.t('groups')} g ON g.\`group_openid\` = mg.\`group_openid\`
                  GROUP BY mg.\`openid\`) gg ON gg.\`openid\` = m.\`openid\`
       WHERE ${clause}
       ORDER BY (COALESCE(gg.\`activeGroups\`, 0) > 0) DESC, m.\`last_seen\` DESC
       LIMIT ? OFFSET ?`,
      [...params, limit, Math.max(0, Math.floor(offset))],
    );
    const out = rows.map((row) => ({
      openid: String(row.openid ?? ''),
      name: String(row.groupName || row.name || row.c2cName || ''),
      groupName: String(row.groupName ?? ''),
      gameName: String(row.gameName ?? ''),
      messageCount: Number(row.messageCount ?? 0),
      lastSeen: String(row.lastSeen ?? ''),
      guildId: Number(row.guildId ?? 0),
      guildName: String(row.guildName ?? ''),
      groupCount: Number(row.groupCount ?? 0),
      groupNames: String(row.groupNames ?? ''),
      groupList: String(row.groupList ?? ''),
      groupIds: String(row.groupIds ?? ''),
      activeGroups: Number(row.activeGroups ?? 0),
      leftGroups: Number(row.leftGroups ?? 0),
    }));
    // 选了具体的群：展示名优先用本群的群名片（每个群的名字单独记）
    const pickGroup = String(filter.group ?? '').trim().slice(0, 255);
    if (pickGroup && out.length > 0) {
      const cardRows = await this.q<RowDataPacket[]>(
        `SELECT \`openid\`, COALESCE(\`group_card\`, '') AS \`card\` FROM ${this.t('member_groups')}
         WHERE \`group_openid\` = ? AND \`openid\` IN (${out.map(() => '?').join(',')})`,
        [pickGroup, ...out.map((item) => item.openid)],
      );
      const cards = new Map<string, string>();
      for (const row of cardRows) {
        const card = String(row.card ?? '');
        if (card) cards.set(String(row.openid), card);
      }
      for (const item of out) {
        const card = cards.get(item.openid);
        if (card) { item.groupName = card; item.name = card; }
      }
    }
    return out;
  }

  /** 选人组件的总数：同样的筛选条件算个 count，给界面显示「共 112 位 / 还有 N 位」。 */
  async countMemberPicks(
    query: string,
    filter: { group?: string; scene?: string; status?: string } = {},
  ): Promise<number> {
    const { clause, params } = this.memberPickWhere(query, filter);
    const rows = await this.q<RowDataPacket[]>(
      `SELECT COUNT(*) AS \`n\` FROM ${this.t('members')} m
       LEFT JOIN (
         SELECT \`qq_openid\`,
                SUBSTRING_INDEX(GROUP_CONCAT(\`player_name\` ORDER BY FIELD(\`platform\`, 'java', 'bedrock')), ',', 1) AS \`playerName\`
         FROM ${this.t('mc_bindings')} GROUP BY \`qq_openid\`
       ) b ON b.\`qq_openid\` = m.\`openid\`
       WHERE ${clause}`,
      params,
    );
    return Number(rows[0]?.n ?? 0);
  }

  /**
   * 把官方群成员名单补进成员表：**只插新人、只补空名字**，不动消息数与活跃时间。
   * 返回新增条数。
   */
  async ensureMembers(
    list: Array<{ openid: string; name: string; role?: number; joinedAt?: string }>,
    groupOpenid = '',
  ): Promise<number> {
    const rows = list
      .map((item) => ({
        openid: String(item.openid ?? '').slice(0, 255),
        name: String(item.name ?? '').slice(0, 255),
        // 官方「群成员列表」带的群身份（0 成员 / 1 管理员 / 2 群主）与入群时间；没给就是 -1 / ''
        role: typeof item.role === 'number' && item.role >= 0 && item.role <= 2 ? Math.trunc(item.role) : -1,
        joinedAt: String(item.joinedAt ?? '').slice(0, 19),
      }))
      .filter((item) => item.openid)
      .slice(0, 3000);
    if (rows.length === 0) return 0;
    const group = String(groupOpenid ?? '').trim().slice(0, 255);

    // 先记下官方名单里这些人的旧名字 / 本群旧归属 / 旧群身份与入群时间：后面写变更历史用（每个字段一条）
    const priorNames = new Map<string, string>();
    const priorGroups = new Map<string, { inGroup: boolean; leaveKind: string; qunRole: number; joinAt: string; groupCard: string }>();
    for (let i = 0; i < rows.length; i += 200) {
      const chunk = rows.slice(i, i + 200);
      const ids = chunk.map((item) => item.openid);
      const marks = ids.map(() => '?').join(',');
      const nameRows = await this.q<RowDataPacket[]>(
        `SELECT \`openid\`, \`group_name\` AS \`groupName\` FROM ${this.t('members')} WHERE \`openid\` IN (${marks})`,
        ids,
      );
      for (const row of nameRows) priorNames.set(String(row.openid), String(row.groupName ?? ''));
      if (!group) continue;
      const groupRows = await this.q<RowDataPacket[]>(
        `SELECT \`openid\`, \`in_group\` AS \`inGroup\`, COALESCE(\`leave_kind\`, '') AS \`leaveKind\`,
                COALESCE(\`qun_role\`, 0) AS \`qunRole\`, COALESCE(\`group_card\`, '') AS \`groupCard\`,
                IFNULL(DATE_FORMAT(\`join_at\`, '%Y-%m-%d %H:%i:%s'), '') AS \`joinAt\`
         FROM ${this.t('member_groups')} WHERE \`group_openid\` = ? AND \`openid\` IN (${marks})`,
        [group, ...ids],
      );
      for (const row of groupRows) {
        priorGroups.set(String(row.openid), {
          inGroup: Number(row.inGroup ?? 0) === 1, leaveKind: String(row.leaveKind ?? ''),
          qunRole: Number(row.qunRole ?? 0), joinAt: String(row.joinAt ?? ''),
          groupCard: String(row.groupCard ?? ''),
        });
      }
    }

    let added = 0;
    for (let i = 0; i < rows.length; i += 100) {
      const chunk = rows.slice(i, i + 100);
      const placeholders = chunk.map(() => '(?, ?, ?, ?)').join(', ');
      const params: string[] = [];
      for (const item of chunk) params.push(item.openid, item.name, item.name, 'group');
      const result = await this.q<ResultSetHeader>(
        `INSERT IGNORE INTO ${this.t('members')}
           (\`openid\`, \`name\`, \`group_name\`, \`scene\`)
         VALUES ${placeholders}`,
        params,
      );
      added += Number(result.affectedRows ?? 0);
    }

    // 老成员可能是私聊先入库、群名片空着，这里补一次空名字。
    for (let i = 0; i < rows.length; i += 100) {
      const chunk = rows.slice(i, i + 100).filter((item) => item.name);
      if (chunk.length === 0) continue;
      const ids = chunk.map(() => '?').join(', ');
      const cases = chunk.map(() => 'WHEN ? THEN ?').join(' ');
      const caseParams = chunk.flatMap((item) => [item.openid, item.name]);
      const idParams = chunk.map((item) => item.openid);
      await this.q(
        `UPDATE ${this.t('members')}
         SET \`group_name\` = CASE \`openid\` ${cases} ELSE \`group_name\` END
         WHERE \`openid\` IN (${ids}) AND \`group_name\` = ''`,
        [...caseParams, ...idParams],
      );
      await this.q(
        `UPDATE ${this.t('members')}
         SET \`name\` = CASE \`openid\` ${cases} ELSE \`name\` END
         WHERE \`openid\` IN (${ids}) AND \`name\` = ''`,
        [...caseParams, ...idParams],
      );
    }

    // 官方名单里名字变了（本群群名片改了）：更新并记一条变更历史（按本群的群名片比，不拿别的群比）
    for (const item of rows) {
      if (!item.name) continue;
      const pg = priorGroups.get(item.openid);
      const prior = pg ? pg.groupCard : (priorNames.get(item.openid) ?? '');
      if (prior && prior !== item.name) {
        await this.q(
          `UPDATE ${this.t('members')} SET \`group_name\` = ?, \`name\` = ? WHERE \`openid\` = ?`,
          [item.name, item.name, item.openid],
        );
        await this.recordMemberChange({
          openid: item.openid, groupOpenid: group, field: 'groupName',
          oldValue: prior, newValue: item.name, source: 'official',
        });
      }
    }

    // 官方名单里的人未必发过言，但确实在这个群：补一条「群归属」，筛选这个群时能看到他们。
    if (group) {
      for (let i = 0; i < rows.length; i += 100) {
        const chunk = rows.slice(i, i + 100);
        const placeholders = chunk.map(() => '(?, ?, 0, ?)').join(', ');
        const params: string[] = [];
        for (const item of chunk) params.push(item.openid, group, item.name);
        await this.q(
          `INSERT INTO ${this.t('member_groups')} (\`openid\`, \`group_openid\`, \`message_count\`, \`group_card\`)
           VALUES ${placeholders}
           ON DUPLICATE KEY UPDATE \`openid\` = \`openid\`, \`in_group\` = 1, \`left_at\` = NULL,
             \`leave_kind\` = '', \`kicked_by\` = '', \`kicked_at\` = NULL,
             \`group_card\` = IF(VALUES(\`group_card\`) = '', \`group_card\`, VALUES(\`group_card\`))`,
          params,
        );
        // 以前退出 / 被踢的人又回到名单里了：记一条「回来了」
        const back = chunk.filter((item) => {
          const prev = priorGroups.get(item.openid);
          return prev !== undefined && !prev.inGroup;
        });
        for (const item of back) {
          const prev = priorGroups.get(item.openid)!;
          await this.recordMemberChange({
            openid: item.openid, groupOpenid: group, field: 'inGroup',
            oldValue: prev.leaveKind === 'kicked' ? '已被踢出' : '已退出',
            newValue: '在群', source: 'official',
          });
        }
      }

      // 官方成员列表自带的群身份 / 入群时间：有就写回，变了记一条变更历史（字段名和 Q群导入一致：qunRole / joinAt）
      const roleName = (value: number): string => (value === 2 ? '群主' : value === 1 ? '管理员' : '成员');
      for (const item of rows) {
        const prev = priorGroups.get(item.openid) ?? { inGroup: true, leaveKind: '', qunRole: 0, joinAt: '', groupCard: '' };
        const sets: string[] = [];
        const params: Array<string | number> = [];
        if (item.role >= 0 && item.role !== prev.qunRole) {
          sets.push('\`qun_role\` = ?');
          params.push(item.role);
          await this.recordMemberChange({
            openid: item.openid, groupOpenid: group, field: 'qunRole',
            oldValue: roleName(prev.qunRole), newValue: roleName(item.role), source: 'official',
          });
        }
        if (item.joinedAt && item.joinedAt !== prev.joinAt) {
          sets.push('\`join_at\` = ?');
          params.push(item.joinedAt);
          await this.recordMemberChange({
            openid: item.openid, groupOpenid: group, field: 'joinAt',
            oldValue: prev.joinAt, newValue: item.joinedAt, source: 'official',
          });
        }
        if (sets.length === 0) continue;
        await this.q(
          `UPDATE ${this.t('member_groups')} SET ${sets.join(', ')}
           WHERE \`openid\` = ? AND \`group_openid\` = ?`,
          [...params, item.openid, group],
        );
      }
      await this.q(
        `INSERT INTO ${this.t('groups')} (\`group_openid\`, \`last_seen\`) VALUES (?, NOW(3))
         ON DUPLICATE KEY UPDATE \`last_seen\` = NOW(3)`,
        [group],
      );
    }
    return added;
  }

  /** 最近一个有过消息的群 OpenID，给「同步群成员」兜底用。 */
  async getLatestGroupOpenid(): Promise<string> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`group_openid\` AS \`groupOpenid\` FROM ${this.t('messages')}
       WHERE \`group_openid\` <> '' ORDER BY \`id\` DESC LIMIT 1`,
    );
    return String(rows[0]?.groupOpenid ?? '');
  }

  /**
   * 机器人见过的群（含只有发送目标、还没有群友记录的群），
   * 带本地建档人数、累计发言与最近活跃，给筛选下拉用。
   */
  async getGroups(): Promise<GroupRow[]> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT t.\`group_openid\` AS \`groupOpenid\`,
              COALESCE(NULLIF(g.\`name\`, ''), '') AS \`name\`,
              COALESCE(g.\`group_code\`, '') AS \`groupCode\`,
              (SELECT COUNT(*) FROM ${this.t('member_groups')} mg
                WHERE mg.\`group_openid\` = t.\`group_openid\` AND mg.\`in_group\` = 1) AS \`memberCount\`,
              (SELECT COUNT(*) FROM ${this.t('member_groups')} mg
                WHERE mg.\`group_openid\` = t.\`group_openid\` AND mg.\`in_group\` = 0) AS \`leftCount\`,
              (SELECT COUNT(*) FROM ${this.t('member_groups')} mg
                WHERE mg.\`group_openid\` = t.\`group_openid\`) AS \`knownCount\`,
              COALESCE((SELECT SUM(mg.\`message_count\`) FROM ${this.t('member_groups')} mg WHERE mg.\`group_openid\` = t.\`group_openid\`), 0) AS \`messageCount\`,
              DATE_FORMAT(COALESCE(
                (SELECT MAX(mg.\`last_seen\`) FROM ${this.t('member_groups')} mg WHERE mg.\`group_openid\` = t.\`group_openid\`),
                g.\`last_seen\`
              ), '%Y-%m-%d %H:%i:%s') AS \`lastSeen\`
       FROM (
         SELECT \`group_openid\` FROM ${this.t('member_groups')}
         UNION
         SELECT \`group_openid\` FROM ${this.t('groups')}
         UNION
         SELECT \`openid\` FROM ${this.t('send_targets')} WHERE \`scene\` = 'group'
       ) t
       LEFT JOIN ${this.t('groups')} g ON g.\`group_openid\` = t.\`group_openid\`
       ORDER BY \`messageCount\` DESC, \`lastSeen\` DESC`,
    );
    return rows.map((row) => ({
      groupOpenid: String(row.groupOpenid ?? ''),
      name: String(row.name ?? ''),
      groupCode: String(row.groupCode ?? ''),
      memberCount: Number(row.memberCount ?? 0),
      leftCount: Number(row.leftCount ?? 0),
      knownCount: Number(row.knownCount ?? 0),
      messageCount: Number(row.messageCount ?? 0),
      lastSeen: String(row.lastSeen ?? ''),
    }));
  }

  /** 记下群名（官方接口刷新 / 同步成员时写），空名字不覆盖已有的。 */
  async saveGroupName(groupOpenid: string, name: string): Promise<void> {
    const id = String(groupOpenid ?? '').trim().slice(0, 255);
    if (!id) return;
    const value = String(name ?? '').trim().slice(0, 255);
    await this.q(
      `INSERT INTO ${this.t('groups')} (\`group_openid\`, \`name\`, \`last_seen\`)
       VALUES (?, ?, NOW(3))
       ON DUPLICATE KEY UPDATE
         \`name\` = IF(? = '', \`name\`, ?),
         \`last_seen\` = NOW(3)`,
      [id, value, value, value],
    );
  }

  /** 某位群友待过的群（新近活跃在前），档案页展示用；含已退群的群与退群时间。 */
  async getMemberGroups(openid: string): Promise<MemberGroupRow[]> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT mg.\`group_openid\` AS \`groupOpenid\`,
              COALESCE(NULLIF(g.\`name\`, ''), CONCAT('群 ', RIGHT(mg.\`group_openid\`, 6))) AS \`groupName\`,
              COALESCE(mg.\`group_card\`, '') AS \`card\`,
              mg.\`message_count\` AS \`messageCount\`,
              mg.\`in_group\` AS \`inGroup\`,
              CASE WHEN mg.\`left_at\` IS NULL THEN ''
                   ELSE DATE_FORMAT(mg.\`left_at\`, '%Y-%m-%d %H:%i:%s') END AS \`leftAt\`,
              COALESCE(mg.\`qq_uin\`, '') AS \`qqUin\`,
              CASE WHEN mg.\`join_at\` IS NULL THEN ''
                   ELSE DATE_FORMAT(mg.\`join_at\`, '%Y-%m-%d %H:%i:%s') END AS \`joinAt\`,
              CASE WHEN mg.\`last_speak_at\` IS NULL THEN ''
                   ELSE DATE_FORMAT(mg.\`last_speak_at\`, '%Y-%m-%d %H:%i:%s') END AS \`lastSpeakAt\`,
              COALESCE(mg.\`qun_role\`, 0) AS \`qunRole\`,
              COALESCE(mg.\`leave_kind\`, '') AS \`leaveKind\`,
              COALESCE(mg.\`kicked_by\`, '') AS \`kickedBy\`,
              COALESCE(DATE_FORMAT(mg.\`kicked_at\`, '%Y-%m-%d %H:%i:%s'), '') AS \`kickedAt\`,
              DATE_FORMAT(mg.\`first_seen\`, '%Y-%m-%d %H:%i:%s') AS \`firstSeen\`,
              DATE_FORMAT(mg.\`last_seen\`, '%Y-%m-%d %H:%i:%s') AS \`lastSeen\`
       FROM ${this.t('member_groups')} mg
       LEFT JOIN ${this.t('groups')} g ON g.\`group_openid\` = mg.\`group_openid\`
       WHERE mg.\`openid\` = ?
       ORDER BY mg.\`in_group\` DESC, mg.\`last_seen\` DESC`,
      [openid],
    );
    return rows.map((row) => ({
      groupOpenid: String(row.groupOpenid ?? ''),
      groupName: String(row.groupName ?? ''),
      card: String(row.card ?? ''),
      messageCount: Number(row.messageCount ?? 0),
      inGroup: Number(row.inGroup ?? 1) === 1,
      leftAt: String(row.leftAt ?? ''),
      qqUin: String(row.qqUin ?? ''),
      joinAt: String(row.joinAt ?? ''),
      lastSpeakAt: String(row.lastSpeakAt ?? ''),
      qunRole: Number(row.qunRole ?? 0),
      leaveKind: String(row.leaveKind ?? ''),
      kickedBy: String(row.kickedBy ?? ''),
      kickedAt: String(row.kickedAt ?? ''),
      firstSeen: String(row.firstSeen ?? ''),
      lastSeen: String(row.lastSeen ?? ''),
    }));
  }

  /** 全库群友状态统计：总数 / 还在至少一个群 / 已退群 / 只有私聊记录（与当前筛选无关）。 */
  async getMemberStatusStats(): Promise<{ total: number; active: number; left: number; kicked: number; c2cOnly: number }> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT COUNT(*) AS \`total\`,
              SUM(EXISTS (SELECT 1 FROM ${this.t('member_groups')} mg
                          WHERE mg.\`openid\` = m.\`openid\` AND mg.\`in_group\` = 1)) AS \`active\`,
              SUM(NOT EXISTS (SELECT 1 FROM ${this.t('member_groups')} mg
                              WHERE mg.\`openid\` = m.\`openid\` AND mg.\`in_group\` = 1)
                  AND EXISTS (SELECT 1 FROM ${this.t('member_groups')} mg2
                              WHERE mg2.\`openid\` = m.\`openid\`)) AS \`left\`,
              SUM(NOT EXISTS (SELECT 1 FROM ${this.t('member_groups')} mgk
                              WHERE mgk.\`openid\` = m.\`openid\` AND mgk.\`in_group\` = 1)
                  AND EXISTS (SELECT 1 FROM ${this.t('member_groups')} mgk2
                              WHERE mgk2.\`openid\` = m.\`openid\` AND mgk2.\`leave_kind\` = 'kicked')) AS \`kicked\`,
              SUM(NOT EXISTS (SELECT 1 FROM ${this.t('member_groups')} mg3
                              WHERE mg3.\`openid\` = m.\`openid\`)) AS \`c2cOnly\`
       FROM ${this.t('members')} m`,
    );
    return {
      total: Number(rows[0]?.total ?? 0),
      active: Number(rows[0]?.active ?? 0),
      left: Number(rows[0]?.left ?? 0),
      kicked: Number(rows[0]?.kicked ?? 0),
      c2cOnly: Number(rows[0]?.c2cOnly ?? 0),
    };
  }

  /**
   * 有人进群（官方成员变动事件 / 同步官方名单）：建档 + 标记在这个群。
   * 只动归属和名字，不动发言数——刚进群还没说话。
   */
  async markMemberJoined(openid: string, groupOpenid: string, name = ''): Promise<void> {
    const id = String(openid ?? '').trim().slice(0, 255);
    const group = String(groupOpenid ?? '').trim().slice(0, 255);
    const nickname = String(name ?? '').trim().slice(0, 255);
    if (!id || !group) return;
    const prior = await this.q<RowDataPacket[]>(
      `SELECT (SELECT \`in_group\` FROM ${this.t('member_groups')} WHERE \`openid\` = ? AND \`group_openid\` = ? LIMIT 1) AS \`inGroup\`,
              (SELECT COALESCE(\`leave_kind\`, '') FROM ${this.t('member_groups')} WHERE \`openid\` = ? AND \`group_openid\` = ? LIMIT 1) AS \`leaveKind\`,
              (SELECT COALESCE(\`group_card\`, '') FROM ${this.t('member_groups')} WHERE \`openid\` = ? AND \`group_openid\` = ? LIMIT 1) AS \`groupCard\`,
              (SELECT \`group_name\` FROM ${this.t('members')} WHERE \`openid\` = ? LIMIT 1) AS \`groupName\``,
      [id, group, id, group, id, group, id],
    );
    await this.q(
      `INSERT INTO ${this.t('members')} (\`openid\`, \`name\`, \`scene\`, \`group_name\`, \`last_group_openid\`, \`message_count\`)
       VALUES (?, ?, 'group', ?, ?, 0)
       ON DUPLICATE KEY UPDATE
         \`name\` = IF(VALUES(\`name\`) = '', \`name\`, VALUES(\`name\`)),
         \`group_name\` = IF(VALUES(\`group_name\`) = '', \`group_name\`, VALUES(\`group_name\`)),
         \`last_group_openid\` = VALUES(\`last_group_openid\`)`,
      [id, nickname, nickname, group],
    );
    await this.q(
      `INSERT INTO ${this.t('member_groups')} (\`openid\`, \`group_openid\`, \`message_count\`, \`in_group\`, \`left_at\`, \`leave_kind\`, \`kicked_by\`, \`kicked_at\`, \`group_card\`)
       VALUES (?, ?, 0, 1, NULL, '', '', NULL, ?)
       ON DUPLICATE KEY UPDATE \`in_group\` = 1, \`left_at\` = NULL, \`leave_kind\` = '', \`kicked_by\` = '', \`kicked_at\` = NULL,
         \`group_card\` = IF(VALUES(\`group_card\`) = '', \`group_card\`, VALUES(\`group_card\`))`,
      [id, group, nickname],
    );
    await this.q(
      `INSERT INTO ${this.t('groups')} (\`group_openid\`, \`last_seen\`) VALUES (?, NOW(3))
       ON DUPLICATE KEY UPDATE \`last_seen\` = NOW(3)`,
      [group],
    );
    // 以前退出 / 被踢的人又进来了：记一条「回来了」
    const prevIn = prior[0]?.inGroup;
    if (prevIn !== null && prevIn !== undefined && Number(prevIn) === 0) {
      await this.recordMemberChange({
        openid: id, groupOpenid: group, field: 'inGroup',
        oldValue: String(prior[0]?.leaveKind ?? '') === 'kicked' ? '已被踢出' : '已退出',
        newValue: '在群', source: 'event',
      });
    }
    const priorCard = String(prior[0]?.groupCard ?? '');
    if (nickname && priorCard && priorCard !== nickname) {
      await this.recordMemberChange({
        openid: id, groupOpenid: group, field: 'groupName',
        oldValue: priorCard, newValue: nickname, source: 'event',
      });
    }
  }

  /**
   * 有人退群：只标记、不删档——历史发言、积分、公会都还留着，档案里显示「已退群」。
   * 返回 true 表示这条归属以前是「在群」，这次真的变了（用来判重要不要记日志）。
   */
  async markMemberLeft(openid: string, groupOpenid: string): Promise<boolean> {
    const id = String(openid ?? '').trim().slice(0, 255);
    const group = String(groupOpenid ?? '').trim().slice(0, 255);
    if (!id || !group) return false;
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`in_group\` AS \`inGroup\`, COALESCE(\`leave_kind\`, '') AS \`leaveKind\`
       FROM ${this.t('member_groups')} WHERE \`openid\` = ? AND \`group_openid\` = ? LIMIT 1`,
      [id, group],
    );
    const existed = rows.length > 0;
    const result = await this.q<ResultSetHeader>(
      `UPDATE ${this.t('member_groups')}
       SET \`in_group\` = 0, \`left_at\` = COALESCE(\`left_at\`, NOW(3)),
           \`leave_kind\` = 'left', \`kicked_by\` = '', \`kicked_at\` = NULL
       WHERE \`openid\` = ? AND \`group_openid\` = ? AND \`in_group\` = 1`,
      [id, group],
    );
    if (Number(result.affectedRows ?? 0) === 0) {
      if (existed) return false; // 本来就不在群里（已退 / 已被踢），不重复记
      // 没发过言就退了：补一条「退群」记录，档案里能看出他来过
      await this.q(
        `INSERT INTO ${this.t('member_groups')} (\`openid\`, \`group_openid\`, \`message_count\`, \`in_group\`, \`left_at\`, \`leave_kind\`)
         VALUES (?, ?, 0, 0, NOW(3), 'left')
         ON DUPLICATE KEY UPDATE \`in_group\` = 0, \`left_at\` = COALESCE(\`left_at\`, NOW(3)), \`leave_kind\` = 'left'`,
        [id, group],
      );
      await this.recordMemberChange({
        openid: id, groupOpenid: group, field: 'inGroup', oldValue: '未建档', newValue: '已退出', source: 'event',
      });
      return false;
    }
    // 自己退出（事件 / 同步发现）：标「已退出」，状态变更记一条
    await this.recordMemberChange({
      openid: id, groupOpenid: group, field: 'inGroup', oldValue: '在群', newValue: '已退出', source: 'event',
    });
    return true;
  }

  /**
   * 拿官方名单和本地比对：官方不在的人标记成「已退群」。
   * 名单为空直接返回 0——接口抽风时不能把整群人都标成退群。
   */
  async markMissingMembers(groupOpenid: string, officialOpenids: string[]): Promise<number> {
    const group = String(groupOpenid ?? '').trim().slice(0, 255);
    const ids = [...new Set(officialOpenids.map((id) => String(id ?? '').trim()).filter(Boolean))].slice(0, 5000);
    if (!group || ids.length === 0) return 0;
    const placeholders = ids.map(() => '?').join(',');
    // 先拿到会被标成退群的人（用来记变更历史），再统一更新
    const missingRows = await this.q<RowDataPacket[]>(
      `SELECT \`openid\` FROM ${this.t('member_groups')}
       WHERE \`group_openid\` = ? AND \`in_group\` = 1 AND \`openid\` NOT IN (${placeholders})`,
      [group, ...ids],
    );
    const result = await this.q<ResultSetHeader>(
      `UPDATE ${this.t('member_groups')}
       SET \`in_group\` = 0, \`left_at\` = COALESCE(\`left_at\`, NOW(3)),
           \`leave_kind\` = 'left', \`kicked_by\` = '', \`kicked_at\` = NULL
       WHERE \`group_openid\` = ? AND \`in_group\` = 1
         AND \`openid\` NOT IN (${placeholders})`,
      [group, ...ids],
    );
    const missing = missingRows.map((row) => String(row.openid ?? '')).filter(Boolean);
    if (missing.length > 0) {
      await this.recordMemberChanges(missing.map((openid) => ({
        openid, groupOpenid: group, field: 'inGroup', oldValue: '在群', newValue: '已退出', source: 'sync',
      })));
    }
    return Number(result.affectedRows ?? 0);
  }

  /**
   * 把 Q 群管家（qun.qq.com）拉到的成员名单并进档案。
   *
   * 机器人手上只有 OpenID，Q 群那边只有 QQ 号，两边靠这三步对上：
   *   1. 本地已经记过这个 QQ 号 → 直接是它；
   *   2. 本地这个群里有人群名片（或 QQ 昵称）和名单里一模一样、且还没绑 QQ 号 → 认领；
   *   3. 都对不上 → 建一条 `qun:<QQ号>` 的新档案（发言数 0，等他自己说话再合并）。
   * 只补缺的字段（昵称 / 群名片 / 入群时间 / 最后发言 / 身份），不会覆盖已有发言数、积分、备注。
   *
   * `dryRun` 只算差异不写库；`markLeft` 才会把「名单里没有但仍标在群」的人标成已退群
   * （调用方要确认这次是真拉到了完整名单，不然会把整群人误标成退群）。
   */
  async importQunMembers(input: {
    groupOpenid: string;
    groupCode?: string;
    rows: QunMemberRow[];
    dryRun?: boolean;
    markLeft?: boolean;
  }): Promise<QunImportResult> {
    const group = String(input.groupOpenid ?? '').trim().slice(0, 255);
    if (!group) throw new Error('缺少 groupOpenid');
    const groupCode = String(input.groupCode ?? '').trim().slice(0, 20);
    const dryRun = !!input.dryRun;
    const result: QunImportResult = {
      groupOpenid: group, groupCode, fetched: 0, added: 0, updated: 0, claimed: 0, rejoined: 0, left: 0,
      samples: [], dryRun,
    };

    // 同一个 QQ 号在名单里出现两次时只认第一条
    const byUin = new Map<string, QunMemberRow>();
    for (const row of input.rows ?? []) {
      const uin = String(row?.uin ?? '').trim();
      if (!/^\d{4,12}$/.test(uin) || byUin.has(uin)) continue;
      byUin.set(uin, row);
    }
    const list = [...byUin.values()];
    result.fetched = list.length;
    if (!list.length) return result;
    if (!dryRun && groupCode) await this.setGroupCode(group, groupCode);

    // 1) 已有的 QQ 号档案
    const existing = new Map<string, string>();
    const uins = list.map((row) => row.uin);
    for (let i = 0; i < uins.length; i += 200) {
      const chunk = uins.slice(i, i + 200);
      const rows = await this.q<RowDataPacket[]>(
        `SELECT \`openid\`, \`qq_uin\` AS \`uin\` FROM ${this.t('members')}
         WHERE \`qq_uin\` IN (${chunk.map(() => '?').join(',')})`,
        chunk,
      );
      for (const row of rows) existing.set(String(row.uin), String(row.openid));
    }

    // 2) 本群里还没绑 QQ 号的老档案，作为「认领」候选
    const candidates = await this.q<RowDataPacket[]>(
      `SELECT mg.\`openid\`, mg.\`qq_uin\` AS \`uin\`, mg.\`in_group\` AS \`inGroup\`,
              COALESCE(m.\`group_name\`, '') AS \`card\`, COALESCE(m.\`name\`, '') AS \`name\`
       FROM ${this.t('member_groups')} mg
       LEFT JOIN ${this.t('members')} m ON m.\`openid\` = mg.\`openid\`
       WHERE mg.\`group_openid\` = ?`,
      [group],
    );
    const byCard = new Map<string, string[]>();
    const byName = new Map<string, string[]>();
    const inGroupOf = new Map<string, boolean>();
    const push = (map: Map<string, string[]>, key: string, openid: string): void => {
      if (!key) return;
      const list2 = map.get(key) ?? [];
      if (!list2.includes(openid)) list2.push(openid);
      map.set(key, list2);
    };
    for (const row of candidates) {
      const openid = String(row.openid);
      inGroupOf.set(openid, Number(row.inGroup ?? 1) === 1);
      if (String(row.uin ?? '').trim()) continue;
      push(byCard, String(row.card ?? '').trim(), openid);
      push(byName, String(row.name ?? '').trim(), openid);
    }
    // 认领是「一对一」的：一个人被认走就不再参与下一行的匹配
    const claim = (map: Map<string, string[]>, key: string): string => {
      const list2 = map.get(key);
      if (!list2 || list2.length !== 1) return '';
      const openid = list2[0]!;
      const other = map.get(key)!;
      other.length = 0;
      for (const [, ids] of byCard) { const at = ids.indexOf(openid); if (at >= 0) ids.splice(at, 1); }
      for (const [, ids] of byName) { const at = ids.indexOf(openid); if (at >= 0) ids.splice(at, 1); }
      return openid;
    };

    const touched = new Set<string>();
    // 第一遍：先解析出每行要对谁动手（新增 / 认领 / 更新），这遍不写库
    type QunPlan = { row: QunMemberRow; openid: string; action: 'added' | 'updated' | 'claimed' };
    const plans: QunPlan[] = [];
    for (const row of list) {
      let openid = existing.get(row.uin) ?? '';
      let action: 'added' | 'updated' | 'claimed' = 'updated';
      if (!openid) {
        openid = claim(byCard, row.card.trim()) || claim(byName, row.nickname.trim());
        if (openid) action = 'claimed';
      }
      if (!openid) {
        openid = `qun:${row.uin}`;
        action = 'added';
      }
      const isNew = action === 'added';
      if (isNew) result.added += 1;
      else if (action === 'claimed') result.claimed += 1;
      else result.updated += 1;
      if (inGroupOf.get(openid) === false) result.rejoined += 1;
      touched.add(openid);
      if (result.samples.length < 20) {
        result.samples.push({
          action, uin: row.uin, openid,
          label: row.card || row.nickname || row.uin,
        });
      }
      plans.push({ row, openid, action });
    }
    if (dryRun) return result;

    // 第二遍：批量取旧值（每项字段一条「资料变更历史」），再统一落库
    const priorMember = new Map<string, { qqUin: string; groupName: string; name: string }>();
    const priorGroup = new Map<string, {
      qqUin: string; inGroup: boolean; leaveKind: string; joinAt: string; lastSpeakAt: string; qunRole: number; groupCard: string;
    }>();
    const planIds = [...new Set(plans.map((item) => item.openid))];
    for (let i = 0; i < planIds.length; i += 200) {
      const chunk = planIds.slice(i, i + 200);
      const marks = chunk.map(() => '?').join(',');
      const memRows = await this.q<RowDataPacket[]>(
        `SELECT \`openid\`, COALESCE(\`qq_uin\`, '') AS \`qqUin\`, COALESCE(\`group_name\`, '') AS \`groupName\`,
                COALESCE(\`name\`, '') AS \`name\`
         FROM ${this.t('members')} WHERE \`openid\` IN (${marks})`,
        chunk,
      );
      for (const row of memRows) {
        priorMember.set(String(row.openid), {
          qqUin: String(row.qqUin ?? ''), groupName: String(row.groupName ?? ''), name: String(row.name ?? ''),
        });
      }
      const grpRows = await this.q<RowDataPacket[]>(
        `SELECT \`openid\`, COALESCE(\`qq_uin\`, '') AS \`qqUin\`, \`in_group\` AS \`inGroup\`,
                COALESCE(\`leave_kind\`, '') AS \`leaveKind\`,
                COALESCE(DATE_FORMAT(\`join_at\`, '%Y-%m-%d %H:%i:%s'), '') AS \`joinAt\`,
                COALESCE(DATE_FORMAT(\`last_speak_at\`, '%Y-%m-%d %H:%i:%s'), '') AS \`lastSpeakAt\`,
                COALESCE(\`qun_role\`, 0) AS \`qunRole\`, COALESCE(\`group_card\`, '') AS \`groupCard\`
         FROM ${this.t('member_groups')} WHERE \`group_openid\` = ? AND \`openid\` IN (${marks})`,
        [group, ...chunk],
      );
      for (const row of grpRows) {
        priorGroup.set(String(row.openid), {
          qqUin: String(row.qqUin ?? ''), inGroup: Number(row.inGroup ?? 1) === 1,
          leaveKind: String(row.leaveKind ?? ''), joinAt: String(row.joinAt ?? ''),
          lastSpeakAt: String(row.lastSpeakAt ?? ''), qunRole: Number(row.qunRole ?? 0),
          groupCard: String(row.groupCard ?? ''),
        });
      }
    }

    const roleLabel = (role: number): string => (role === 2 ? '群主' : role === 1 ? '管理员' : '成员');
    const changes: Array<{
      openid: string; groupOpenid: string; field: string; oldValue: string; newValue: string; source: string;
    }> = [];

    for (const plan of plans) {
      const { row, openid, action } = plan;
      const isNew = action === 'added';
      const pm = priorMember.get(openid);
      const pg = priorGroup.get(openid);
      const card = String(row.card ?? '').trim();
      const nickname = String(row.nickname ?? '').trim();
      const role = Number(row.role ?? 0);

      if (isNew) {
        await this.q(
          `INSERT INTO ${this.t('members')}
             (\`openid\`, \`qq_uin\`, \`name\`, \`scene\`, \`group_name\`, \`c2c_name\`, \`last_group_openid\`, \`message_count\`)
           VALUES (?, ?, ?, 'group', ?, '', ?, 0)
           ON DUPLICATE KEY UPDATE
             \`qq_uin\` = VALUES(\`qq_uin\`),
             \`name\` = IF(\`name\` = '', VALUES(\`name\`), \`name\`),
             \`group_name\` = IF(\`group_name\` = '', VALUES(\`group_name\`), \`group_name\`),
             \`last_group_openid\` = VALUES(\`last_group_openid\`)`,
          [openid, row.uin, nickname || card, card, group],
        );
      } else {
        await this.q(
          `UPDATE ${this.t('members')} SET
             \`qq_uin\` = ?,
             \`name\` = IF(\`name\` = '', ?, \`name\`),
             \`group_name\` = CASE WHEN ? = '' THEN \`group_name\` ELSE ? END
           WHERE \`openid\` = ?`,
          [row.uin, nickname || card, card, card, openid],
        );
      }

      await this.q(
        `INSERT INTO ${this.t('member_groups')}
           (\`openid\`, \`group_openid\`, \`message_count\`, \`in_group\`, \`qq_uin\`, \`join_at\`, \`last_speak_at\`, \`qun_role\`, \`qun_synced_at\`, \`group_card\`)
         VALUES (?, ?, 0, 1, ?, ?, ?, ?, NOW(3), ?)
         ON DUPLICATE KEY UPDATE
           \`qq_uin\` = VALUES(\`qq_uin\`),
           \`join_at\` = COALESCE(VALUES(\`join_at\`), \`join_at\`),
           \`last_speak_at\` = COALESCE(VALUES(\`last_speak_at\`), \`last_speak_at\`),
           \`qun_role\` = VALUES(\`qun_role\`),
           \`qun_synced_at\` = NOW(3),
           \`group_card\` = IF(VALUES(\`group_card\`) = '', \`group_card\`, VALUES(\`group_card\`)),
           \`in_group\` = 1,
           \`left_at\` = NULL,
           \`leave_kind\` = '',
           \`kicked_by\` = '',
           \`kicked_at\` = NULL`,
        [openid, group, row.uin, row.joinAt, row.lastSpeakAt, role, card],
      );

      if (pg) {
        const oldCard = pg.groupCard || pm?.groupName || pm?.name || '';
        if (!pg.inGroup) {
          changes.push({
            openid, groupOpenid: group, field: 'inGroup',
            oldValue: pg.leaveKind === 'kicked' ? '已被踢出' : '已退出', newValue: '在群', source: 'qun',
          });
        }
        if (card && oldCard && card !== oldCard) {
          changes.push({ openid, groupOpenid: group, field: 'groupName', oldValue: oldCard, newValue: card, source: 'qun' });
        }
        const oldUin = pm?.qqUin || pg.qqUin || '';
        if (row.uin && oldUin !== row.uin) {
          changes.push({ openid, groupOpenid: group, field: 'qqUin', oldValue: oldUin, newValue: row.uin, source: 'qun' });
        }
        if (row.joinAt && row.joinAt !== pg.joinAt) {
          changes.push({ openid, groupOpenid: group, field: 'joinAt', oldValue: pg.joinAt, newValue: row.joinAt, source: 'qun' });
        }
        if (row.lastSpeakAt && row.lastSpeakAt !== pg.lastSpeakAt) {
          changes.push({
            openid, groupOpenid: group, field: 'lastSpeakAt',
            oldValue: pg.lastSpeakAt, newValue: row.lastSpeakAt, source: 'qun',
          });
        }
        if (role !== pg.qunRole) {
          changes.push({
            openid, groupOpenid: group, field: 'qunRole',
            oldValue: roleLabel(pg.qunRole), newValue: roleLabel(role), source: 'qun',
          });
        }
      }
    }
    if (changes.length > 0) await this.recordMemberChanges(changes);

    // 3) 对账：名单里没有、但本地还标着在群的人 → 已退群
    if (!dryRun && input.markLeft) {
      const ids = [...touched];
      for (let i = 0; i < ids.length; i += 500) {
        const chunk = ids.slice(i, i + 500);
        const marks = chunk.map(() => '?').join(',');
        const goneRows = await this.q<RowDataPacket[]>(
          `SELECT \`openid\` FROM ${this.t('member_groups')}
           WHERE \`group_openid\` = ? AND \`in_group\` = 1 AND \`openid\` NOT IN (${marks})`,
          [group, ...chunk],
        );
        const updated = await this.q<ResultSetHeader>(
          `UPDATE ${this.t('member_groups')}
           SET \`in_group\` = 0, \`left_at\` = COALESCE(\`left_at\`, NOW(3)),
               \`leave_kind\` = 'left', \`kicked_by\` = '', \`kicked_at\` = NULL
           WHERE \`group_openid\` = ? AND \`in_group\` = 1
             AND \`openid\` NOT IN (${marks})`,
          [group, ...chunk],
        );
        result.left += Number(updated.affectedRows ?? 0);
        const gone = goneRows.map((row) => String(row.openid ?? '')).filter(Boolean);
        if (gone.length > 0) {
          await this.recordMemberChanges(gone.map((openid) => ({
            openid, groupOpenid: group, field: 'inGroup', oldValue: '在群', newValue: '已退出', source: 'qun',
          })));
        }
      }
    }

    return result;
  }

  /** 记住群号（qun.qq.com 的 gid），下次导入不用手填。 */
  async setGroupCode(groupOpenid: string, groupCode: string): Promise<void> {
    const id = String(groupOpenid ?? '').trim().slice(0, 255);
    const code = String(groupCode ?? '').trim().slice(0, 20);
    if (!id || !/^\d{5,12}$/.test(code)) return;
    await this.q(
      `INSERT INTO ${this.t('groups')} (\`group_openid\`, \`name\`, \`group_code\`, \`last_seen\`)
       VALUES (?, '', ?, NOW(3))
       ON DUPLICATE KEY UPDATE \`group_code\` = VALUES(\`group_code\`), \`last_seen\` = NOW(3)`,
      [id, code],
    );
  }

  async getMember(openid: string, scene = ''): Promise<MemberRow | null> {
    const rows = await this.q<RowDataPacket[]>(
      `${this.memberSelectSql()} WHERE m.\`openid\` = ? AND m.\`scene\` = ? LIMIT 1`,
      [openid, scene],
    );
    return rows[0] ? this.normalizeMemberRow(rows[0]!) : null;
  }

  /** 保存群友备注/标签/收藏；标签自动去重、限长，空备注不覆盖原值由调用方控制。 */
  async saveMemberProfile(
    openid: string,
    scene: string,
    input: { note?: string; tags?: string[]; favorite?: boolean },
  ): Promise<MemberProfileRow> {
    const note = String(input.note ?? '').slice(0, 500);
    const tags = [...new Set((input.tags ?? [])
      .map((tag) => String(tag).trim().slice(0, 20))
      .filter(Boolean))].slice(0, 12);
    const favorite = input.favorite ? 1 : 0;
    await this.q(
      `INSERT INTO ${this.t('member_profiles')} (\`openid\`, \`scene\`, \`note\`, \`tags_json\`, \`favorite\`)
       VALUES (?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE \`note\`=VALUES(\`note\`), \`tags_json\`=VALUES(\`tags_json\`), \`favorite\`=VALUES(\`favorite\`)`,
      [openid, scene, note, JSON.stringify(tags), favorite],
    );
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`openid\`, \`scene\`, \`note\`, \`tags_json\` AS \`tagsJson\`, \`favorite\`,
              \`updated_at\` AS \`updatedAt\`
       FROM ${this.t('member_profiles')} WHERE \`openid\` = ? AND \`scene\` = ? LIMIT 1`,
      [openid, scene],
    );
    const row = rows[0]!;
    return {
      openid,
      scene,
      note,
      tagsJson: JSON.stringify(tags),
      favorite: input.favorite === true,
      updatedAt: String(row.updatedAt ?? ''),
    };
  }

  /** 指定用户的最近发言，档案页「最近发言」用。 */
  async getMemberMessages(openid: string, limit = 10): Promise<MessageRow[]> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`id\`, \`scene\`, \`event_type\` AS \`eventType\`, \`group_openid\` AS \`groupOpenid\`,
              \`user_openid\` AS \`userOpenid\`, \`author_name\` AS \`authorName\`, \`content\`,
              \`event_time\` AS \`eventTime\`, \`received_at\` AS \`receivedAt\`
       FROM ${this.t('messages')} WHERE \`user_openid\` = ? ORDER BY \`received_at\` DESC LIMIT ?`,
      [openid, limit],
    );
    return this.decorateMessageMentions(rows as unknown as MessageRow[]);
  }

  /** 一次取齐档案页所需的全部数据。 */
  async getMemberDetail(openid: string, scene = ''): Promise<MemberDetail> {
    const member = await this.getMember(openid, scene);
    const profile: MemberProfileRow = {
      openid,
      scene,
      note: member?.note ?? '',
      tagsJson: member?.tagsJson ?? '[]',
      favorite: member?.favorite ?? false,
      updatedAt: '',
    };
    if (!member) {
      const rows = await this.q<RowDataPacket[]>(
        `SELECT \`note\`, \`tags_json\` AS \`tagsJson\`, \`favorite\`, \`updated_at\` AS \`updatedAt\`
         FROM ${this.t('member_profiles')} WHERE \`openid\` = ? AND \`scene\` = ? LIMIT 1`,
        [openid, scene],
      );
      const row = rows[0];
      if (row) {
        profile.note = String(row.note ?? '');
        profile.tagsJson = String(row.tagsJson ?? '[]');
        profile.favorite = Number(row.favorite) === 1;
        profile.updatedAt = String(row.updatedAt ?? '');
      }
    }

    const checkin = await this.getCheckin(`${scene}:${openid}`);
    const rankRows = checkin
      ? await this.q<RowDataPacket[]>(
          `SELECT COUNT(*) + 1 AS \`rank\` FROM ${this.t('checkins')} WHERE \`points\` > ?`,
          [checkin.points],
        )
      : [];
    const activityRows = await this.q<RowDataPacket[]>(
      `SELECT DATE_FORMAT(\`received_at\`, '%Y-%m-%d') AS \`date\`, COUNT(*) AS \`count\`
       FROM ${this.t('messages')}
       WHERE \`user_openid\` = ? AND \`received_at\` >= DATE_SUB(CURDATE(), INTERVAL 13 DAY)
       GROUP BY \`date\` ORDER BY \`date\``,
      [openid],
    );
    const totals = await this.q<RowDataPacket[]>(
      `SELECT SUM(CASE WHEN \`received_at\` >= DATE_SUB(NOW(), INTERVAL 7 DAY) THEN 1 ELSE 0 END) AS \`week\`,
              SUM(CASE WHEN \`received_at\` >= DATE_SUB(NOW(), INTERVAL 30 DAY) THEN 1 ELSE 0 END) AS \`month\`,
              COUNT(DISTINCT DATE(\`received_at\`)) AS \`activeDays\`
       FROM ${this.t('messages')} WHERE \`user_openid\` = ?`,
      [openid],
    );
    const commandRows = await this.q<RowDataPacket[]>(
      `SELECT \`command\`, COUNT(*) AS \`count\`, MAX(\`used_at\`) AS \`lastUsed\`
       FROM ${this.t('command_usage')} WHERE \`user_openid\` = ?
       GROUP BY \`command\` ORDER BY \`count\` DESC LIMIT 10`,
      [openid],
    );
    const bindingRows = await this.q<RowDataPacket[]>(
      `SELECT \`id\`, \`qq_openid\` AS \`qqOpenid\`, \`platform\`, \`player_name\` AS \`playerName\`,
              \`uuid\`, \`bound_by\` AS \`boundBy\`, \`bound_at\` AS \`createdAt\`
       FROM ${this.t('mc_bindings')} WHERE \`qq_openid\` = ? ORDER BY \`platform\``,
      [openid],
    );
    const violationRows = await this.q<RowDataPacket[]>(
      `SELECT \`id\`, \`group_openid\` AS \`groupOpenid\`, \`user_openid\` AS \`userOpenid\`,
              \`reason\`, \`action\`, \`created_at\` AS \`createdAt\`
       FROM ${this.t('mod_violations')} WHERE \`user_openid\` = ? ORDER BY \`id\` DESC LIMIT 10`,
      [openid],
    );
    const eventRows = await this.q<RowDataPacket[]>(
      `SELECT \`id\`, \`event_type\` AS \`eventType\`, \`scene\`, \`group_openid\` AS \`groupOpenid\`,
              \`user_openid\` AS \`userOpenid\`, \`summary\`, \`raw_json\` AS \`rawJson\`,
              \`received_at\` AS \`receivedAt\`
       FROM ${this.t('events')} WHERE \`user_openid\` = ? ORDER BY \`id\` DESC LIMIT 10`,
      [openid],
    );
    const gameRows = await this.q<RowDataPacket[]>(
      `SELECT \`data_json\` AS \`dataJson\` FROM ${this.t('game_stats')} WHERE \`user_openid\` = ? LIMIT 1`,
      [openid],
    );
    let gameStats: Record<string, unknown> = {};
    try {
      gameStats = JSON.parse(String(gameRows[0]?.dataJson ?? '{}')) as Record<string, unknown>;
    } catch {
      gameStats = {};
    }

    // 经验按「当前积分 + 已花积分」算，抽卡花掉积分不会掉级；钓鱼那部分只按 20% 折算
    const earnedPoints = (checkin?.points ?? 0) + (checkin?.spentPoints ?? 0);
    const exp = memberExp({
      messageCount: member?.messageCount ?? 0,
      commandCount: member?.commandCount ?? 0,
      earnedPoints,
      fishPoints: checkin?.fishPoints ?? 0,
    });
    const level = memberLevel(exp);
    return {
      member,
      profile,
      level: level.level,
      levelName: level.name,
      exp,
      expCurrent: level.current,
      expNext: level.next,
      activity: activityRows.map((row) => ({ date: String(row.date), count: Number(row.count) })),
      weekMessages: Number(totals[0]?.week ?? 0),
      monthMessages: Number(totals[0]?.month ?? 0),
      activeDays: Number(totals[0]?.activeDays ?? 0),
      checkin,
      checkinRank: Number(rankRows[0]?.rank ?? 0),
      commands: commandRows.map((row) => ({
        command: String(row.command),
        count: Number(row.count),
        lastUsed: String(row.lastUsed ?? ''),
      })),
      bindings: bindingRows as unknown as McBindingRow[],
      violations: violationRows as unknown as ViolationRow[],
      events: await this.decorateEventMentions(eventRows as unknown as EventRow[]),
      gameStats,
      recentMessages: await this.getMemberMessages(openid, 10),
      nameHistory: await this.getMemberNames(openid, 30),
      groups: await this.getMemberGroups(openid),
      changes: await this.getMemberChanges(openid, 200),
    };
  }

  async getCommandUsage(limit: number): Promise<CommandUsageRow[]> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT u.\`id\`, u.\`command\`, u.\`user_openid\` AS \`userOpenid\`, u.\`scene\`, u.\`used_at\` AS \`usedAt\`,
              m.\`name\` AS \`memberName\`
       FROM ${this.t('command_usage')} u
       LEFT JOIN ${this.t('members')} m ON m.\`openid\` = u.\`user_openid\`
       ORDER BY u.\`id\` DESC LIMIT ?`,
      [limit],
    );
    return rows as unknown as CommandUsageRow[];
  }

  // ---- MC 角色绑定 ----

  async getMcQuota(qqOpenid: string): Promise<McQuotaRow> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`qq_openid\` AS \`qqOpenid\`, \`java_limit\` AS \`javaLimit\`,
              \`bedrock_limit\` AS \`bedrockLimit\`, \`note\`,
              DATE_FORMAT(\`updated_at\`, '%Y-%m-%d %H:%i:%s') AS \`updatedAt\`
       FROM ${this.t('mc_quota')} WHERE \`qq_openid\` = ? LIMIT 1`,
      [qqOpenid],
    );
    const row = rows[0] as unknown as McQuotaRow | undefined;
    if (row) return row;
    return {
      qqOpenid,
      javaLimit: this.config.mc.defaultJava,
      bedrockLimit: this.config.mc.defaultBedrock,
      note: '',
      updatedAt: '',
    };
  }

  async getMcQuotas(limit = 100): Promise<McQuotaRow[]> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT q.\`qq_openid\` AS \`qqOpenid\`, q.\`java_limit\` AS \`javaLimit\`,
              q.\`bedrock_limit\` AS \`bedrockLimit\`, q.\`note\`,
              DATE_FORMAT(q.\`updated_at\`, '%Y-%m-%d %H:%i:%s') AS \`updatedAt\`,
              m.\`name\` AS \`memberName\`
       FROM ${this.t('mc_quota')} q
       LEFT JOIN ${this.t('members')} m ON m.\`openid\` = q.\`qq_openid\`
       ORDER BY q.\`updated_at\` DESC LIMIT ?`,
      [limit],
    );
    return rows as unknown as McQuotaRow[];
  }

  async setMcQuota(qqOpenid: string, javaLimit: number, bedrockLimit: number, note = ''): Promise<void> {
    await this.q(
      `INSERT INTO ${this.t('mc_quota')} (\`qq_openid\`, \`java_limit\`, \`bedrock_limit\`, \`note\`)
       VALUES (?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE \`java_limit\`=VALUES(\`java_limit\`),
         \`bedrock_limit\`=VALUES(\`bedrock_limit\`), \`note\`=VALUES(\`note\`)`,
      [qqOpenid, javaLimit, bedrockLimit, note],
    );
  }

  async getMcBindings(qqOpenid?: string, limit = 200): Promise<McBindingRow[]> {
    const where = qqOpenid ? 'WHERE b.`qq_openid` = ?' : '';
    const params: Array<string | number> = qqOpenid ? [qqOpenid, limit] : [limit];
    const rows = await this.q<RowDataPacket[]>(
      `SELECT b.\`id\`, b.\`qq_openid\` AS \`qqOpenid\`, b.\`platform\`, b.\`player_name\` AS \`playerName\`,
              b.\`uuid\`, b.\`bound_by\` AS \`boundBy\`, b.\`note\`,
              DATE_FORMAT(b.\`bound_at\`, '%Y-%m-%d %H:%i:%s') AS \`boundAt\`,
              m.\`name\` AS \`memberName\`
       FROM ${this.t('mc_bindings')} b
       LEFT JOIN ${this.t('members')} m ON m.\`openid\` = b.\`qq_openid\`
       ${where}
       ORDER BY b.\`bound_at\` DESC LIMIT ?`,
      params,
    );
    return rows as unknown as McBindingRow[];
  }

  async getMcBindingByPlayer(platform: McPlatform, playerName: string): Promise<McBindingRow | null> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`id\`, \`qq_openid\` AS \`qqOpenid\`, \`platform\`, \`player_name\` AS \`playerName\`,
              \`uuid\`, \`bound_by\` AS \`boundBy\`, \`note\`,
              DATE_FORMAT(\`bound_at\`, '%Y-%m-%d %H:%i:%s') AS \`boundAt\`
       FROM ${this.t('mc_bindings')} WHERE \`platform\` = ? AND \`player_name\` = ? LIMIT 1`,
      [platform, playerName],
    );
    return (rows[0] as unknown as McBindingRow) ?? null;
  }

  /** 按配额绑定角色；角色被占用、超出名额或重复绑定都会被拒绝。 */
  async addMcBinding(
    qqOpenid: string,
    platform: McPlatform,
    playerName: string,
    uuid: string,
    boundBy: string,
    note = '',
  ): Promise<McBindResult> {
    const name = playerName.trim();
    if (!name || name.length > 64) return { ok: false, message: '角色名不能为空且不能超过 64 字符' };

    const occupied = await this.getMcBindingByPlayer(platform, name);
    if (occupied) {
      const owner = occupied.qqOpenid === qqOpenid ? '已被你绑定' : '已被其他 QQ 绑定';
      return { ok: false, message: `角色「${name}」${owner}` };
    }

    const quota = await this.getMcQuota(qqOpenid);
    const limit = platform === 'java' ? quota.javaLimit : quota.bedrockLimit;
    const existing = await this.getMcBindings(qqOpenid);
    const used = existing.filter((item) => item.platform === platform).length;
    if (used >= limit) {
      const label = platform === 'java' ? 'Java' : '基岩';
      return { ok: false, message: `${label} 名额已满（${used}/${limit}），找管理员调整名额` };
    }

    try {
      await this.q(
        `INSERT INTO ${this.t('mc_bindings')}
         (\`qq_openid\`, \`platform\`, \`player_name\`, \`uuid\`, \`bound_by\`, \`note\`)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [qqOpenid, platform, name, uuid.trim(), boundBy, note],
      );
    } catch (error) {
      const code = (error as { code?: string }).code;
      if (code === 'ER_DUP_ENTRY') return { ok: false, message: '这个角色或绑定记录已经存在' };
      throw error;
    }

    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`id\`, \`qq_openid\` AS \`qqOpenid\`, \`platform\`, \`player_name\` AS \`playerName\`,
              \`uuid\`, \`bound_by\` AS \`boundBy\`, \`note\`,
              DATE_FORMAT(\`bound_at\`, '%Y-%m-%d %H:%i:%s') AS \`boundAt\`
       FROM ${this.t('mc_bindings')}
       WHERE \`qq_openid\` = ? AND \`platform\` = ? AND \`player_name\` = ? LIMIT 1`,
      [qqOpenid, platform, name],
    );
    const label = platform === 'java' ? 'Java' : '基岩';
    return {
      ok: true,
      message: `已绑定 ${label} 角色「${name}」（${used + 1}/${limit}）`,
      binding: rows[0] as unknown as McBindingRow,
    };
  }

  async removeMcBinding(qqOpenid: string, platform: McPlatform, playerName: string): Promise<number> {
    const result = await this.q<ResultSetHeader>(
      `DELETE FROM ${this.t('mc_bindings')}
       WHERE \`qq_openid\` = ? AND \`platform\` = ? AND \`player_name\` = ?`,
      [qqOpenid, platform, playerName.trim()],
    );
    return result.affectedRows;
  }

  async removeMcBindingById(id: number): Promise<number> {
    const result = await this.q<ResultSetHeader>(
      `DELETE FROM ${this.t('mc_bindings')} WHERE \`id\` = ?`,
      [id],
    );
    return result.affectedRows;
  }

  /** 读取群级配置；未配置时返回 null，由调用方用全局默认值。 */
  async getGroupConfig(groupOpenid: string): Promise<GroupConfigRow | null> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`group_openid\` AS \`groupOpenid\`, \`welcome_enabled\` AS \`welcomeEnabled\`,
              \`welcome_text\` AS \`welcomeText\`, \`note\`, \`chat_enabled\` AS \`chatEnabled\`,
              \`updated_at\` AS \`updatedAt\`
       FROM ${this.t('group_config')} WHERE \`group_openid\` = ?`,
      [groupOpenid],
    );
    const row = rows[0];
    if (!row) return null;
    return {
      groupOpenid: String(row.groupOpenid),
      welcomeEnabled: Boolean(row.welcomeEnabled),
      welcomeText: String(row.welcomeText ?? ''),
      note: String(row.note ?? ''),
      // NULL 表示没单独设置，跟随全局 QQBOT_CHAT_ENABLED
      chatEnabled: row.chatEnabled == null ? null : Number(row.chatEnabled) === 1,
      updatedAt: String(row.updatedAt ?? ''),
    };
  }

  /** 写入/更新群级配置（upsert）。 */
  async setGroupConfig(
    groupOpenid: string,
    patch: Partial<Pick<GroupConfigRow, 'welcomeEnabled' | 'welcomeText' | 'note' | 'chatEnabled'>>,
  ): Promise<GroupConfigRow> {
    const existing = await this.getGroupConfig(groupOpenid);
    const merged = {
      welcomeEnabled: patch.welcomeEnabled ?? existing?.welcomeEnabled ?? true,
      welcomeText: patch.welcomeText ?? existing?.welcomeText ?? '',
      note: patch.note ?? existing?.note ?? '',
      chatEnabled: patch.chatEnabled === undefined ? existing?.chatEnabled ?? null : patch.chatEnabled,
    };
    await this.q(
      `INSERT INTO ${this.t('group_config')} (\`group_openid\`, \`welcome_enabled\`, \`welcome_text\`, \`note\`, \`chat_enabled\`)
       VALUES (?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE \`welcome_enabled\` = VALUES(\`welcome_enabled\`),
         \`welcome_text\` = VALUES(\`welcome_text\`), \`note\` = VALUES(\`note\`),
         \`chat_enabled\` = VALUES(\`chat_enabled\`)`,
      [
        groupOpenid, merged.welcomeEnabled ? 1 : 0, merged.welcomeText, merged.note,
        merged.chatEnabled === null ? null : (merged.chatEnabled ? 1 : 0),
      ],
    );
    return (await this.getGroupConfig(groupOpenid)) ?? {
      groupOpenid,
      ...merged,
      updatedAt: '',
    };
  }

  /** 读取常用发送目标；不传场景则返回全部，按使用次数与最近使用排序。 */
  async getSendTargets(scene?: Scene): Promise<SendTargetRow[]> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`id\`, \`scene\`, \`openid\`, \`label\`, \`use_count\` AS \`useCount\`,
              COALESCE(DATE_FORMAT(\`last_used_at\`, '%Y-%m-%d %H:%i:%s'), '') AS \`lastUsedAt\`,
              DATE_FORMAT(\`created_at\`, '%Y-%m-%d %H:%i:%s') AS \`createdAt\`
       FROM ${this.t('send_targets')}
       ${scene ? 'WHERE `scene` = ?' : ''}
       ORDER BY \`use_count\` DESC, \`last_used_at\` DESC, \`id\` DESC
       LIMIT 100`,
      scene ? [scene] : [],
    );
    return rows as unknown as SendTargetRow[];
  }

  /** 保存常用目标（同场景同 OpenID 幂等）；备注留空时尝试用群友档案里的名字。 */
  async saveSendTarget(scene: Scene, openid: string, label = ''): Promise<SendTargetRow> {
    const target = openid.trim();
    let name = label.trim().slice(0, 100);
    if (!name) {
      const rows = await this.q<RowDataPacket[]>(
        `SELECT \`name\` FROM ${this.t('members')} WHERE \`openid\` = ? LIMIT 1`,
        [target],
      );
      name = String(rows[0]?.name ?? '').slice(0, 100);
    }
    await this.q(
      `INSERT INTO ${this.t('send_targets')} (\`scene\`, \`openid\`, \`label\`)
       VALUES (?, ?, ?)
       ON DUPLICATE KEY UPDATE \`label\` = IF(VALUES(\`label\`) = '', \`label\`, VALUES(\`label\`))`,
      [scene, target, name],
    );
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`id\`, \`scene\`, \`openid\`, \`label\`, \`use_count\` AS \`useCount\`,
              COALESCE(DATE_FORMAT(\`last_used_at\`, '%Y-%m-%d %H:%i:%s'), '') AS \`lastUsedAt\`,
              DATE_FORMAT(\`created_at\`, '%Y-%m-%d %H:%i:%s') AS \`createdAt\`
       FROM ${this.t('send_targets')} WHERE \`scene\` = ? AND \`openid\` = ? LIMIT 1`,
      [scene, target],
    );
    return rows[0] as unknown as SendTargetRow;
  }

  async deleteSendTarget(id: number): Promise<number> {
    const result = await this.q<ResultSetHeader>(
      `DELETE FROM ${this.t('send_targets')} WHERE \`id\` = ?`,
      [id],
    );
    return result.affectedRows;
  }

  /** 发送成功后累加使用次数；未保存过的目标不会被自动创建。 */
  async touchSendTarget(scene: Scene, openid: string): Promise<void> {
    await this.q(
      `UPDATE ${this.t('send_targets')}
       SET \`use_count\` = \`use_count\` + 1, \`last_used_at\` = CURRENT_TIMESTAMP(3)
       WHERE \`scene\` = ? AND \`openid\` = ?`,
      [scene, openid.trim()],
    );
  }

  /** 记录一条非消息类事件；rawJson 截断避免超大事件撑爆字段。 */
  async insertEvent(entry: Omit<EventRow, 'id' | 'receivedAt'>): Promise<void> {
    await this.q(
      `INSERT INTO ${this.t('events')}
       (\`event_type\`, \`scene\`, \`group_openid\`, \`user_openid\`, \`summary\`, \`raw_json\`)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        String(entry.eventType).slice(0, 64),
        String(entry.scene ?? '').slice(0, 10),
        String(entry.groupOpenid ?? '').slice(0, 255),
        String(entry.userOpenid ?? '').slice(0, 255),
        String(entry.summary ?? '').slice(0, 500),
        String(entry.rawJson ?? '').slice(0, 60000),
      ],
    );
  }

  /** 事件检索：类型 / 关键词（摘要、OpenID）/ 时间范围 / 分页。 */
  async queryEvents(query: EventQuery = {}): Promise<Paged<EventRow>> {
    const limit = Math.max(1, Math.min(500, Math.floor(query.limit ?? 100)));
    const offset = Math.max(0, Math.floor(query.offset ?? 0));
    const where: string[] = [];
    const params: Array<string | number> = [];

    if (query.eventType) {
      where.push('`event_type` = ?');
      params.push(String(query.eventType).slice(0, 64));
    }
    const keyword = String(query.keyword ?? '').trim();
    if (keyword) {
      const like = `%${escapeLike(keyword)}%`;
      where.push('(`summary` LIKE ? OR `user_openid` LIKE ? OR `group_openid` LIKE ? OR `raw_json` LIKE ?)');
      params.push(like, like, like, like);
    }
    const from = normalizeQueryTime(query.from, false);
    if (from) {
      where.push('`received_at` >= ?');
      params.push(from);
    }
    const to = normalizeQueryTime(query.to, true);
    if (to) {
      where.push('`received_at` <= ?');
      params.push(to);
    }
    const clause = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';

    const totals = await this.q<RowDataPacket[]>(
      `SELECT COUNT(*) AS \`n\` FROM ${this.t('events')} ${clause}`,
      params,
    );
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`id\`, \`event_type\` AS \`eventType\`, \`scene\`, \`group_openid\` AS \`groupOpenid\`,
              \`user_openid\` AS \`userOpenid\`, \`summary\`, \`raw_json\` AS \`rawJson\`,
              SUBSTRING(DATE_FORMAT(\`received_at\`, '%Y-%m-%d %H:%i:%s.%f'), 1, 23) AS \`receivedAt\`
       FROM ${this.t('events')} ${clause}
       ORDER BY \`received_at\` DESC, \`id\` DESC LIMIT ? OFFSET ?`,
      [...params, limit, offset],
    );
    return { total: Number(totals[0]?.n ?? 0), rows: await this.decorateEventMentions(rows as unknown as EventRow[]) };
  }

  async getEvents(limit: number, eventType?: string): Promise<EventRow[]> {
    return (await this.queryEvents({ eventType, limit })).rows;
  }

  // ---------- 自定义命令（网页配置，群里打 /名字 触发） ----------

  private customCommandSelect(): string {
    return `SELECT \`id\`, \`name\`, \`aliases\`, \`reply\`, \`scope\`, \`group_openid\` AS \`groupOpenid\`,
                   \`enabled\`, \`hit_count\` AS \`hitCount\`,
                   DATE_FORMAT(\`created_at\`, '%Y-%m-%d %H:%i:%s') AS \`createdAt\`
            FROM ${this.t('custom_commands')}`;
  }

  private toCustomCommand(row: RowDataPacket): CustomCommandRow {
    return { ...(row as unknown as CustomCommandRow), aliases: parseCommandAliases(row.aliases) };
  }

  /** 某场景可见的启用命令：全局 + 该群。 */
  async getCustomCommands(groupOpenid?: string): Promise<CustomCommandRow[]> {
    const rows = await this.q<RowDataPacket[]>(
      `${this.customCommandSelect()} WHERE \`enabled\` = 1 AND (\`scope\` = 'all' OR \`group_openid\` = ?)
       ORDER BY \`name\``,
      [groupOpenid ?? ''],
    );
    return rows.map((row) => this.toCustomCommand(row));
  }

  async getCustomCommandList(limit = 200): Promise<CustomCommandRow[]> {
    const rows = await this.q<RowDataPacket[]>(
      `${this.customCommandSelect()} ORDER BY \`id\` DESC LIMIT ${Math.max(1, Math.min(500, Math.floor(limit)))}`,
    );
    return rows.map((row) => this.toCustomCommand(row));
  }

  async addCustomCommand(
    name: string, reply: string, scope: 'all' | 'group', groupOpenid: string, aliases: string[] = [],
  ): Promise<CustomCommandRow> {
    const result = await this.q<ResultSetHeader>(
      `INSERT INTO ${this.t('custom_commands')} (\`name\`, \`aliases\`, \`reply\`, \`scope\`, \`group_openid\`)
       VALUES (?, ?, ?, ?, ?)`,
      [name, aliases.join(','), reply, scope, scope === 'group' ? groupOpenid : ''],
    );
    return {
      id: Number(result.insertId), name, aliases, reply, scope,
      groupOpenid: scope === 'group' ? groupOpenid : '',
      enabled: true, hitCount: 0, createdAt: '',
    };
  }

  async updateCustomCommand(
    id: number,
    patch: Partial<Pick<CustomCommandRow, 'name' | 'aliases' | 'reply' | 'scope' | 'groupOpenid' | 'enabled'>>,
  ): Promise<number> {
    const fields: string[] = [];
    const values: (string | number | boolean | null)[] = [];
    if (patch.name !== undefined) { fields.push('`name` = ?'); values.push(patch.name); }
    if (patch.aliases !== undefined) { fields.push('`aliases` = ?'); values.push(patch.aliases.join(',')); }
    if (patch.reply !== undefined) { fields.push('`reply` = ?'); values.push(patch.reply); }
    if (patch.scope !== undefined) { fields.push('`scope` = ?'); values.push(patch.scope); }
    if (patch.groupOpenid !== undefined) { fields.push('`group_openid` = ?'); values.push(patch.groupOpenid); }
    if (patch.enabled !== undefined) { fields.push('`enabled` = ?'); values.push(patch.enabled ? 1 : 0); }
    if (fields.length === 0) return 0;
    values.push(id);
    const result = await this.q<ResultSetHeader>(
      `UPDATE ${this.t('custom_commands')} SET ${fields.join(', ')} WHERE \`id\` = ?`, values,
    );
    return result.affectedRows;
  }

  async setCustomCommandEnabled(id: number, enabled: boolean): Promise<number> {
    const result = await this.q<ResultSetHeader>(
      `UPDATE ${this.t('custom_commands')} SET \`enabled\` = ? WHERE \`id\` = ?`, [enabled ? 1 : 0, id],
    );
    return result.affectedRows;
  }

  async hitCustomCommand(id: number): Promise<void> {
    await this.q(`UPDATE ${this.t('custom_commands')} SET \`hit_count\` = \`hit_count\` + 1 WHERE \`id\` = ?`, [id]);
  }

  async deleteCustomCommand(id: number): Promise<number> {
    const result = await this.q<ResultSetHeader>(`DELETE FROM ${this.t('custom_commands')} WHERE \`id\` = ?`, [id]);
    return result.affectedRows;
  }

  // ---------- AI 会话历史 ----------

  async getAiHistory(userOpenid: string): Promise<AiSessionRow | null> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`user_openid\` AS \`userOpenid\`, \`history_json\` AS \`historyJson\`,
              DATE_FORMAT(\`updated_at\`, '%Y-%m-%d %H:%i:%s') AS \`updatedAt\`
       FROM ${this.t('ai_sessions')} WHERE \`user_openid\` = ? LIMIT 1`, [userOpenid],
    );
    return (rows[0] as unknown as AiSessionRow) ?? null;
  }

  async setAiHistory(userOpenid: string, historyJson: string): Promise<void> {
    await this.q(
      `INSERT INTO ${this.t('ai_sessions')} (\`user_openid\`, \`history_json\`) VALUES (?, ?)
       ON DUPLICATE KEY UPDATE \`history_json\` = VALUES(\`history_json\`)`,
      [userOpenid, historyJson.slice(0, 200000)],
    );
  }

  async clearAiHistory(userOpenid: string): Promise<void> {
    await this.q(`DELETE FROM ${this.t('ai_sessions')} WHERE \`user_openid\` = ?`, [userOpenid]);
  }

  /** 记一条 AI 问答流水（成功/失败都记，失败时 answer 存错误理由）。 */
  async insertAiLog(entry: Omit<AiLogRow, 'id' | 'createdAt'>): Promise<number> {
    const cut = (value: unknown, max: number): string => String(value ?? '').slice(0, max);
    const rows = await this.q<ResultSetHeader>(
      `INSERT INTO ${this.t('ai_logs')}
       (\`scene\`, \`group_openid\`, \`user_openid\`, \`user_name\`, \`source\`, \`model\`,
        \`question\`, \`answer\`, \`ok\`, \`error\`, \`latency_ms\`)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        cut(entry.scene, 10), cut(entry.groupOpenid, 255), cut(entry.userOpenid, 255),
        cut(entry.userName, 255), cut(entry.source, 16), cut(entry.model, 100),
        cut(entry.question, 4000), cut(entry.answer, 8000),
        entry.ok ? 1 : 0, cut(entry.error, 255), Math.max(0, Math.min(600_000, Math.floor(entry.latencyMs))),
      ],
    );
    return Number(rows.insertId ?? 0);
  }

  async queryAiLogs(query: AiLogQuery = {}): Promise<Paged<AiLogRow>> {
    const limit = Math.max(1, Math.min(500, Math.floor(query.limit ?? 100)));
    const offset = Math.max(0, Math.floor(query.offset ?? 0));
    const where: string[] = [];
    const params: Array<string | number> = [];

    const user = String(query.user ?? '').trim();
    if (user) {
      where.push('(`user_openid` = ? OR `user_name` LIKE ?)');
      params.push(user, `%${escapeLike(user)}%`);
    }
    const keyword = String(query.keyword ?? '').trim();
    if (keyword) {
      const like = `%${escapeLike(keyword)}%`;
      where.push('(`question` LIKE ? OR `answer` LIKE ? OR `user_name` LIKE ?)');
      params.push(like, like, like);
    }
    if (query.source) {
      where.push('`source` = ?');
      params.push(query.source.slice(0, 16));
    }
    if (query.scene === 'group' || query.scene === 'c2c') {
      where.push('`scene` = ?');
      params.push(query.scene);
    }
    if (query.ok === true || query.ok === false) {
      where.push('`ok` = ?');
      params.push(query.ok ? 1 : 0);
    }
    const from = normalizeQueryTime(query.from, false);
    if (from) {
      where.push('`created_at` >= ?');
      params.push(from);
    }
    const to = normalizeQueryTime(query.to, true);
    if (to) {
      where.push('`created_at` <= ?');
      params.push(to);
    }
    const clause = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';

    const totals = await this.q<RowDataPacket[]>(
      `SELECT COUNT(*) AS \`n\` FROM ${this.t('ai_logs')} ${clause}`,
      params,
    );
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`id\`, \`scene\`, \`group_openid\` AS \`groupOpenid\`, \`user_openid\` AS \`userOpenid\`,
              \`user_name\` AS \`userName\`, \`source\`, \`model\`, \`question\`, \`answer\`,
              \`ok\`, \`error\`, \`latency_ms\` AS \`latencyMs\`,
              DATE_FORMAT(\`created_at\`, '%Y-%m-%d %H:%i:%s') AS \`createdAt\`
       FROM ${this.t('ai_logs')} ${clause}
       ORDER BY \`id\` DESC LIMIT ? OFFSET ?`,
      [...params, limit, offset],
    );
    const list = (rows as unknown as AiLogRow[]).map((row) => ({ ...row, ok: Number(row.ok) === 1 }));
    return { total: Number(totals[0]?.n ?? 0), rows: list };
  }

  async getAiLogs(limit = 100): Promise<AiLogRow[]> {
    return (await this.queryAiLogs({ limit })).rows;
  }

  /** 清空 AI 流水；给 before 时只删该时间之前的。返回删除条数。 */
  async clearAiLogs(before?: string): Promise<number> {
    const cut = normalizeQueryTime(before, true);
    const rows = cut
      ? await this.q<ResultSetHeader>(`DELETE FROM ${this.t('ai_logs')} WHERE \`created_at\` <= ?`, [cut])
      : await this.q<ResultSetHeader>(`DELETE FROM ${this.t('ai_logs')}`);
    return Number(rows.affectedRows ?? 0);
  }

  // ---------- 防刷屏 / 群管 ----------

  async getModSetting(groupOpenid: string): Promise<ModSettingRow> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`group_openid\` AS \`groupOpenid\`, \`enabled\`, \`rate_limit\` AS \`rateLimit\`,
              \`repeat_limit\` AS \`repeatLimit\`, \`action\`, \`mute_seconds\` AS \`muteSeconds\`,
              \`blacklist_json\` AS \`blacklistJson\`,
              DATE_FORMAT(\`updated_at\`, '%Y-%m-%d %H:%i:%s') AS \`updatedAt\`
       FROM ${this.t('mod_settings')} WHERE \`group_openid\` = ? LIMIT 1`, [groupOpenid],
    );
    return (rows[0] as unknown as ModSettingRow) ?? {
      groupOpenid, enabled: true, rateLimit: 20, repeatLimit: 5,
      action: 'warn', muteSeconds: 60, blacklistJson: '[]', updatedAt: '',
    };
  }

  async setModSetting(setting: ModSettingRow): Promise<void> {
    await this.q(
      `INSERT INTO ${this.t('mod_settings')}
       (\`group_openid\`, \`enabled\`, \`rate_limit\`, \`repeat_limit\`, \`action\`, \`mute_seconds\`, \`blacklist_json\`)
       VALUES (?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE \`enabled\` = VALUES(\`enabled\`), \`rate_limit\` = VALUES(\`rate_limit\`),
         \`repeat_limit\` = VALUES(\`repeat_limit\`), \`action\` = VALUES(\`action\`),
         \`mute_seconds\` = VALUES(\`mute_seconds\`), \`blacklist_json\` = VALUES(\`blacklist_json\`)`,
      [
        setting.groupOpenid, setting.enabled ? 1 : 0, setting.rateLimit, setting.repeatLimit,
        setting.action, setting.muteSeconds, setting.blacklistJson,
      ],
    );
  }

  async insertViolation(entry: Omit<ViolationRow, 'id' | 'createdAt'>): Promise<void> {
    await this.q(
      `INSERT INTO ${this.t('mod_violations')} (\`group_openid\`, \`user_openid\`, \`reason\`, \`action\`)
       VALUES (?, ?, ?, ?)`,
      [entry.groupOpenid, entry.userOpenid, entry.reason, entry.action],
    );
  }

  async getViolations(groupOpenid: string, limit = 100): Promise<ViolationRow[]> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`id\`, \`group_openid\` AS \`groupOpenid\`, \`user_openid\` AS \`userOpenid\`,
              \`reason\`, \`action\`,
              DATE_FORMAT(\`created_at\`, '%Y-%m-%d %H:%i:%s') AS \`createdAt\`
       FROM ${this.t('mod_violations')} WHERE \`group_openid\` = ?
       ORDER BY \`id\` DESC LIMIT ${Math.max(1, Math.min(500, Math.floor(limit)))}`, [groupOpenid],
    );
    return rows as unknown as ViolationRow[];
  }

  // ---------- 禁言 ----------

  /** 写一条禁言/解禁记录；expireAt 用 'YYYY-MM-DD HH:mm:ss' 本地时间。 */
  async insertMute(entry: {
    groupOpenid: string;
    memberOpenid: string;
    memberName?: string;
    action: 'mute' | 'unmute';
    seconds?: number;
    reason?: string;
    operatorOpenid?: string;
    operatorName?: string;
    expireAt?: string;
  }): Promise<void> {
    await this.q(
      `INSERT INTO ${this.t('mutes')}
       (\`group_openid\`, \`member_openid\`, \`member_name\`, \`action\`, \`seconds\`, \`reason\`,
        \`operator_openid\`, \`operator_name\`, \`expire_at\`)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        String(entry.groupOpenid).slice(0, 255),
        String(entry.memberOpenid).slice(0, 255),
        String(entry.memberName ?? '').slice(0, 100),
        entry.action,
        Math.max(0, Math.floor(entry.seconds ?? 0)),
        String(entry.reason ?? '').slice(0, 255),
        String(entry.operatorOpenid ?? '').slice(0, 255),
        String(entry.operatorName ?? '').slice(0, 100),
        entry.expireAt ? entry.expireAt : null,
      ],
    );
  }

  /** 当前仍在禁言中的成员（按到期时间升序）；groupOpenid 为空时统计所有群。 */
  async getActiveMutes(now: string, groupOpenid = '', limit = 100): Promise<MuteRow[]> {
    const size = Math.max(1, Math.min(500, Math.floor(limit)));
    const rows = await this.q<RowDataPacket[]>(
      `SELECT m.\`id\`, m.\`group_openid\` AS \`groupOpenid\`, m.\`member_openid\` AS \`memberOpenid\`,
              m.\`member_name\` AS \`memberName\`, m.\`action\`, m.\`seconds\`, m.\`reason\`,
              m.\`operator_openid\` AS \`operatorOpenid\`, m.\`operator_name\` AS \`operatorName\`,
              COALESCE(DATE_FORMAT(m.\`expire_at\`, '%Y-%m-%d %H:%i:%s'), '') AS \`expireAt\`,
              m.\`revoked\`, DATE_FORMAT(m.\`created_at\`, '%Y-%m-%d %H:%i:%s') AS \`createdAt\`
       FROM ${this.t('mutes')} m
       JOIN (
         SELECT \`member_openid\`, MAX(\`id\`) AS \`mid\` FROM ${this.t('mutes')}
         WHERE \`action\` = 'mute'${groupOpenid ? ' AND `group_openid` = ?' : ''}
         GROUP BY \`member_openid\`
       ) t ON t.\`mid\` = m.\`id\`
       WHERE m.\`revoked\` = 0 AND m.\`expire_at\` IS NOT NULL AND m.\`expire_at\` > ?
         ${groupOpenid ? 'AND m.`group_openid` = ?' : ''}
       ORDER BY m.\`expire_at\` ASC LIMIT ?`,
      groupOpenid ? [groupOpenid, now, groupOpenid, size] : [now, size],
    );
    return (rows as unknown as MuteRow[]).map((row) => ({ ...row, revoked: Number(row.revoked) === 1 }));
  }

  /** 某位成员当前是否还在禁言中（跨群取最新一条）。 */
  async getActiveMuteOf(memberOpenid: string, now: string): Promise<MuteRow | null> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`id\`, \`group_openid\` AS \`groupOpenid\`, \`member_openid\` AS \`memberOpenid\`,
              \`member_name\` AS \`memberName\`, \`action\`, \`seconds\`, \`reason\`,
              \`operator_openid\` AS \`operatorOpenid\`, \`operator_name\` AS \`operatorName\`,
              COALESCE(DATE_FORMAT(\`expire_at\`, '%Y-%m-%d %H:%i:%s'), '') AS \`expireAt\`,
              \`revoked\`, DATE_FORMAT(\`created_at\`, '%Y-%m-%d %H:%i:%s') AS \`createdAt\`
       FROM ${this.t('mutes')}
       WHERE \`member_openid\` = ? AND \`action\` = 'mute' AND \`revoked\` = 0 AND \`expire_at\` > ?
       ORDER BY \`id\` DESC LIMIT 1`,
      [memberOpenid, now],
    );
    const row = rows[0] as unknown as MuteRow | undefined;
    return row ? { ...row, revoked: Number(row.revoked) === 1 } : null;
  }

  /** 把某成员未撤销的禁言全部标记为已撤销，返回影响行数。 */
  async revokeMutes(groupOpenid: string, memberOpenid: string): Promise<number> {
    const result = await this.q<ResultSetHeader>(
      `UPDATE ${this.t('mutes')} SET \`revoked\` = 1
       WHERE \`group_openid\` = ? AND \`member_openid\` = ? AND \`action\` = 'mute' AND \`revoked\` = 0`,
      [groupOpenid, memberOpenid],
    );
    return result.affectedRows ?? 0;
  }

  /** 禁言审计记录（新的在前）；groupOpenid 为空时取所有群。 */
  async getMuteHistory(groupOpenid = '', limit = 50): Promise<MuteRow[]> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`id\`, \`group_openid\` AS \`groupOpenid\`, \`member_openid\` AS \`memberOpenid\`,
              \`member_name\` AS \`memberName\`, \`action\`, \`seconds\`, \`reason\`,
              \`operator_openid\` AS \`operatorOpenid\`, \`operator_name\` AS \`operatorName\`,
              COALESCE(DATE_FORMAT(\`expire_at\`, '%Y-%m-%d %H:%i:%s'), '') AS \`expireAt\`,
              \`revoked\`, DATE_FORMAT(\`created_at\`, '%Y-%m-%d %H:%i:%s') AS \`createdAt\`
       FROM ${this.t('mutes')}
       ${groupOpenid ? 'WHERE `group_openid` = ?' : ''}
       ORDER BY \`id\` DESC LIMIT ?`,
      groupOpenid
        ? [groupOpenid, Math.max(1, Math.min(500, Math.floor(limit)))]
        : [Math.max(1, Math.min(500, Math.floor(limit)))],
    );
    return (rows as unknown as MuteRow[]).map((row) => ({ ...row, revoked: Number(row.revoked) === 1 }));
  }

  /** 群友最近一次发言所在的群，网页上点「禁言」时用来定位群。 */
  async getMemberGroup(openid: string): Promise<string> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`group_openid\` AS \`groupOpenid\` FROM ${this.t('messages')}
       WHERE \`user_openid\` = ? AND \`group_openid\` <> ''
       ORDER BY \`id\` DESC LIMIT 1`,
      [openid],
    );
    return String(rows[0]?.groupOpenid ?? '');
  }

  /**
   * 按名字找群友（先精确后模糊），用于 /禁言 昵称。
   * 群名片和 QQ 名字都认，返回时优先给群名片（群里的操作看着更顺眼）。
   */
  async findMembersByName(name: string, limit = 5): Promise<Array<{ openid: string; name: string; scene: string }>> {
    const keyword = name.trim();
    if (!keyword) return [];
    const size = Math.max(1, Math.min(20, Math.floor(limit)));
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`openid\`,
              COALESCE(NULLIF(\`group_name\`, ''), NULLIF(\`name\`, ''), \`c2c_name\`) AS \`name\`,
              \`scene\`
       FROM ${this.t('members')}
       WHERE \`name\` = ? OR \`group_name\` = ? OR \`c2c_name\` = ?
       ORDER BY \`last_seen\` DESC LIMIT ?`,
      [keyword, keyword, keyword, size],
    );
    if (rows.length > 0) {
      return rows as unknown as Array<{ openid: string; name: string; scene: string }>;
    }
    const fuzzy = await this.q<RowDataPacket[]>(
      `SELECT \`openid\`,
              COALESCE(NULLIF(\`group_name\`, ''), NULLIF(\`name\`, ''), \`c2c_name\`) AS \`name\`,
              \`scene\`
       FROM ${this.t('members')}
       WHERE \`name\` LIKE ? OR \`group_name\` LIKE ? OR \`c2c_name\` LIKE ?
       ORDER BY \`last_seen\` DESC LIMIT ?`,
      [`%${keyword}%`, `%${keyword}%`, `%${keyword}%`, size],
    );
    return fuzzy as unknown as Array<{ openid: string; name: string; scene: string }>;
  }

  // ---------- 定时任务 / 小游戏 / RSS ----------

  private mapSchedule(row: RowDataPacket): ScheduleRow {
    return row as unknown as ScheduleRow;
  }

  async getSchedules(limit = 100): Promise<ScheduleRow[]> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`id\`, \`scene\`, \`openid\`, \`kind\`, \`spec\`, \`content\`, \`enabled\`,
              COALESCE(DATE_FORMAT(\`next_run\`, '%Y-%m-%d %H:%i:%s'), '') AS \`nextRun\`,
              COALESCE(DATE_FORMAT(\`last_run\`, '%Y-%m-%d %H:%i:%s'), '') AS \`lastRun\`,
              \`created_by\` AS \`createdBy\`,
              DATE_FORMAT(\`created_at\`, '%Y-%m-%d %H:%i:%s') AS \`createdAt\`
       FROM ${this.t('schedules')} ORDER BY \`id\` DESC LIMIT ${Math.max(1, Math.min(500, Math.floor(limit)))}`,
    );
    return rows.map((row) => this.mapSchedule(row));
  }

  async getDueSchedules(): Promise<ScheduleRow[]> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`id\`, \`scene\`, \`openid\`, \`kind\`, \`spec\`, \`content\`, \`enabled\`,
              COALESCE(DATE_FORMAT(\`next_run\`, '%Y-%m-%d %H:%i:%s'), '') AS \`nextRun\`,
              COALESCE(DATE_FORMAT(\`last_run\`, '%Y-%m-%d %H:%i:%s'), '') AS \`lastRun\`,
              \`created_by\` AS \`createdBy\`,
              DATE_FORMAT(\`created_at\`, '%Y-%m-%d %H:%i:%s') AS \`createdAt\`
       FROM ${this.t('schedules')} WHERE \`enabled\` = 1 AND \`next_run\` IS NOT NULL AND \`next_run\` <= NOW()
       ORDER BY \`next_run\` ASC LIMIT 50`,
    );
    return rows.map((row) => this.mapSchedule(row));
  }

  async addSchedule(input: Omit<ScheduleRow, 'id' | 'lastRun' | 'createdAt'>): Promise<ScheduleRow> {
    // enabled 必须走参数：后台能建「先存着别发」的停用草稿，写死 1 会静默变成启用。
    const enabled = input.enabled === false ? 0 : 1;
    const result = await this.q<ResultSetHeader>(
      `INSERT INTO ${this.t('schedules')}
       (\`scene\`, \`openid\`, \`kind\`, \`spec\`, \`content\`, \`enabled\`, \`next_run\`, \`created_by\`)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [input.scene, input.openid, input.kind, input.spec, input.content, enabled, input.nextRun || null, input.createdBy],
    );
    return { ...input, enabled: enabled === 1, id: Number(result.insertId), lastRun: '', createdAt: '' };
  }

  async updateScheduleRun(id: number, nextRun: string | null, enabled = true): Promise<void> {
    await this.q(
      `UPDATE ${this.t('schedules')} SET \`last_run\` = NOW(), \`next_run\` = ?, \`enabled\` = ? WHERE \`id\` = ?`,
      [nextRun || null, enabled ? 1 : 0, id],
    );
  }

  /** 更新定时任务内容（早安配图等，不用删了重建）。 */
  async updateScheduleContent(id: number, content: string): Promise<number> {
    const result = await this.q<ResultSetHeader>(
      `UPDATE ${this.t('schedules')} SET \`content\` = ? WHERE \`id\` = ?`, [content, id],
    );
    return result.affectedRows;
  }

  async setScheduleEnabled(id: number, enabled: boolean): Promise<number> {
    const result = await this.q<ResultSetHeader>(
      `UPDATE ${this.t('schedules')} SET \`enabled\` = ? WHERE \`id\` = ?`, [enabled ? 1 : 0, id],
    );
    return result.affectedRows;
  }

  async deleteSchedule(id: number): Promise<number> {
    const result = await this.q<ResultSetHeader>(`DELETE FROM ${this.t('schedules')} WHERE \`id\` = ?`, [id]);
    return result.affectedRows;
  }

  /** 后台筛选用：拼 WHERE，值全部参数化。 */
  private scheduleWhere(filter: ScheduleFilter = {}): { sql: string; params: Array<string | number> } {
    const clauses: string[] = [];
    const params: Array<string | number> = [];
    if (filter.scene) { clauses.push('`scene` = ?'); params.push(filter.scene); }
    if (filter.kind) { clauses.push('`kind` = ?'); params.push(filter.kind); }
    if (filter.enabled === true) clauses.push('`enabled` = 1');
    else if (filter.enabled === false) clauses.push('`enabled` = 0');
    // 内容分类走 content 前缀：内置指令串都固定开头，用 LIKE 'xxx%' 走得到索引
    const contentType = String(filter.contentType ?? '');
    if (contentType === 'activity') clauses.push("`content` LIKE 'activity:%'");
    else if (contentType === 'morning') clauses.push("`content` LIKE 'morning:%'");
    else if (contentType === 'night') clauses.push("`content` LIKE 'night:%'");
    else if (contentType === 'text') {
      clauses.push("`content` NOT LIKE 'activity:%' AND `content` NOT LIKE 'morning:%' AND `content` NOT LIKE 'night:%'");
    }
    if (filter.activityId && Number.isFinite(Number(filter.activityId))) {
      clauses.push('`content` LIKE ?');
      params.push(`activity:${Math.trunc(Number(filter.activityId))}:%`);
    }
    const keyword = String(filter.keyword ?? '').trim();
    if (keyword) {
      clauses.push('(`content` LIKE ? OR `openid` LIKE ? OR `spec` LIKE ?)');
      const like = `%${keyword}%`;
      params.push(like, like, like);
    }
    return { sql: clauses.length ? `WHERE ${clauses.join(' AND ')}` : '', params };
  }

  private scheduleCols(): string {
    return `\`id\`, \`scene\`, \`openid\`, \`kind\`, \`spec\`, \`content\`, \`enabled\`,
            COALESCE(DATE_FORMAT(\`next_run\`, '%Y-%m-%d %H:%i:%s'), '') AS \`nextRun\`,
            COALESCE(DATE_FORMAT(\`last_run\`, '%Y-%m-%d %H:%i:%s'), '') AS \`lastRun\`,
            \`created_by\` AS \`createdBy\`,
            COALESCE(DATE_FORMAT(\`created_at\`, '%Y-%m-%d %H:%i:%s'), '') AS \`createdAt\``;
  }

  /** 后台列表：启用的排前面，再看谁先到点。 */
  async listSchedules(filter: ScheduleFilter = {}, limit = 50, offset = 0): Promise<ScheduleRow[]> {
    const where = this.scheduleWhere(filter);
    const size = Math.max(1, Math.min(500, Math.floor(limit)));
    const start = Math.max(0, Math.floor(offset));
    const rows = await this.q<RowDataPacket[]>(
      `SELECT ${this.scheduleCols()} FROM ${this.t('schedules')} ${where.sql}
       ORDER BY (\`enabled\` = 0) ASC, (\`next_run\` IS NULL) ASC, \`next_run\` ASC, \`id\` DESC
       LIMIT ${size} OFFSET ${start}`,
      where.params,
    );
    return rows.map((row) => this.mapSchedule(row));
  }

  async countSchedules(filter: ScheduleFilter = {}): Promise<number> {
    const where = this.scheduleWhere(filter);
    const rows = await this.q<RowDataPacket[]>(
      `SELECT COUNT(*) AS \`total\` FROM ${this.t('schedules')} ${where.sql}`, where.params,
    );
    return Number(rows[0]?.total ?? 0);
  }

  async getSchedule(id: number): Promise<ScheduleRow | null> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT ${this.scheduleCols()} FROM ${this.t('schedules')} WHERE \`id\` = ? LIMIT 1`, [Math.trunc(id)],
    );
    return rows[0] ? this.mapSchedule(rows[0]) : null;
  }

  /** 后台改任务：只动传进来的字段。 */
  async updateSchedule(id: number, patch: {
    kind?: 'at' | 'daily' | 'every';
    spec?: string;
    content?: string;
    enabled?: boolean;
    nextRun?: string | null;
  }): Promise<number> {
    const sets: string[] = [];
    const params: Array<string | number | null> = [];
    if (patch.kind !== undefined) { sets.push('`kind` = ?'); params.push(patch.kind); }
    if (patch.spec !== undefined) { sets.push('`spec` = ?'); params.push(patch.spec); }
    if (patch.content !== undefined) { sets.push('`content` = ?'); params.push(patch.content); }
    if (patch.enabled !== undefined) { sets.push('`enabled` = ?'); params.push(patch.enabled ? 1 : 0); }
    if (patch.nextRun !== undefined) { sets.push('`next_run` = ?'); params.push(patch.nextRun || null); }
    if (sets.length === 0) return 0;
    params.push(Math.trunc(id));
    const result = await this.q<ResultSetHeader>(
      `UPDATE ${this.t('schedules')} SET ${sets.join(', ')} WHERE \`id\` = ?`, params,
    );
    return result.affectedRows;
  }

  async scheduleOverview(): Promise<ScheduleOverview> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT COUNT(*) AS \`total\`,
              SUM(\`enabled\` = 1) AS \`enabled\`,
              SUM(\`kind\` = 'at') AS \`atCount\`,
              SUM(\`kind\` = 'daily') AS \`dailyCount\`,
              SUM(\`kind\` = 'every') AS \`everyCount\`,
              SUM(\`enabled\` = 1 AND \`next_run\` IS NOT NULL
                  AND \`next_run\` BETWEEN NOW() AND DATE_ADD(NOW(), INTERVAL 1 DAY)) AS \`soon\`,
              DATE_FORMAT(MIN(CASE WHEN \`enabled\` = 1 AND \`next_run\` > NOW() THEN \`next_run\` END),
                          '%Y-%m-%d %H:%i:%s') AS \`nextAt\`
       FROM ${this.t('schedules')}`,
    );
    const row = rows[0] ?? {};
    const total = Number(row.total ?? 0);
    const enabled = Number(row.enabled ?? 0);
    return {
      total,
      enabled,
      disabled: total - enabled,
      atCount: Number(row.atCount ?? 0),
      dailyCount: Number(row.dailyCount ?? 0),
      everyCount: Number(row.everyCount ?? 0),
      soon: Number(row.soon ?? 0),
      nextAt: String(row.nextAt ?? ''),
    };
  }

  // ---------- 群活动 ----------

  private activityCols(): string {
    return `\`id\`, \`group_openid\` AS \`groupOpenid\`, \`title\`, \`description\`,
            DATE_FORMAT(\`start_at\`, '%Y-%m-%d %H:%i:%s') AS \`startAt\`,
            COALESCE(DATE_FORMAT(\`end_at\`, '%Y-%m-%d %H:%i:%s'), '') AS \`endAt\`,
            COALESCE(DATE_FORMAT(\`signup_until\`, '%Y-%m-%d %H:%i:%s'), '') AS \`signupUntil\`,
            \`capacity\`, \`status\`, \`remind_before\` AS \`remindBefore\`,
            \`mention_all\` AS \`mentionAll\`,
            \`created_by\` AS \`createdBy\`, \`notify_count\` AS \`notifyCount\`,
            DATE_FORMAT(\`created_at\`, '%Y-%m-%d %H:%i:%s') AS \`createdAt\``;
  }

  async createActivity(input: {
    groupOpenid: string;
    title: string;
    description: string;
    startAt: string;
    endAt?: string;
    signupUntil?: string;
    capacity: number;
    remindBefore: string;
    mentionAll?: number;
    createdBy: string;
  }): Promise<ActivityRow> {
    const result = await this.q<ResultSetHeader>(
      `INSERT INTO ${this.t('activities')}
       (\`group_openid\`, \`title\`, \`description\`, \`start_at\`, \`end_at\`, \`signup_until\`,
        \`capacity\`, \`status\`, \`remind_before\`, \`mention_all\`, \`created_by\`)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'open', ?, ?, ?)`,
      [
        input.groupOpenid, input.title.slice(0, 120), input.description.slice(0, 1000),
        input.startAt, input.endAt || null, input.signupUntil || null,
        Math.max(0, Math.trunc(input.capacity)), input.remindBefore,
        input.mentionAll ? 1 : 0, input.createdBy,
      ],
    );
    const row = await this.getActivity(Number(result.insertId));
    if (!row) throw new Error('活动创建后读取失败');
    return row;
  }

  async getActivity(id: number): Promise<ActivityRow | null> {
    if (!Number.isFinite(id) || id <= 0) return null;
    const rows = await this.q<RowDataPacket[]>(
      `SELECT ${this.activityCols()} FROM ${this.t('activities')} WHERE \`id\` = ? LIMIT 1`,
      [Math.trunc(id)],
    );
    return rows[0] ? (rows[0] as unknown as ActivityRow) : null;
  }

  /** 取群里的活动；带 groupOpenid 时顺便校验归属，防止跨群操作。 */
  async getGroupActivity(id: number, groupOpenid: string): Promise<ActivityRow | null> {
    const row = await this.getActivity(id);
    if (!row) return null;
    return groupOpenid && row.groupOpenid !== groupOpenid ? null : row;
  }

  async listActivities(groupOpenid: string, statuses: ActivityStatus[] = [], limit = 10): Promise<ActivityRow[]> {
    const params: Array<string | number> = [groupOpenid];
    let where = '`group_openid` = ?';
    if (statuses.length > 0) {
      where += ` AND \`status\` IN (${statuses.map(() => '?').join(', ')})`;
      params.push(...statuses);
    }
    const rows = await this.q<RowDataPacket[]>(
      `SELECT ${this.activityCols()} FROM ${this.t('activities')} WHERE ${where}
       ORDER BY CASE \`status\`
         WHEN 'ongoing' THEN 0 WHEN 'open' THEN 1 WHEN 'closed' THEN 2 WHEN 'finished' THEN 3 ELSE 4 END,
         \`start_at\` ASC
       LIMIT ${Math.max(1, Math.min(100, Math.floor(limit)))}`,
      params,
    );
    return rows as unknown as ActivityRow[];
  }

  /** 不带编号时用哪个活动：进行中优先，其次报名中/待开始里最接近的。 */
  async getLatestActivity(groupOpenid: string): Promise<ActivityRow | null> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT ${this.activityCols()} FROM ${this.t('activities')}
       WHERE \`group_openid\` = ? AND \`status\` IN ('ongoing', 'open', 'closed')
       ORDER BY CASE \`status\` WHEN 'ongoing' THEN 0 WHEN 'open' THEN 1 ELSE 2 END, \`start_at\` ASC
       LIMIT 1`,
      [groupOpenid],
    );
    return rows[0] ? (rows[0] as unknown as ActivityRow) : null;
  }

  async updateActivity(id: number, patch: {
    title?: string;
    description?: string;
    startAt?: string;
    endAt?: string | null;
    signupUntil?: string | null;
    capacity?: number;
    remindBefore?: string;
    mentionAll?: number;
    status?: ActivityStatus;
  }): Promise<number> {
    const sets: string[] = [];
    const params: Array<string | number | null> = [];
    const put = (column: string, value: string | number | null): void => {
      sets.push(`\`${column}\` = ?`);
      params.push(value);
    };
    if (patch.title !== undefined) put('title', patch.title.slice(0, 120));
    if (patch.description !== undefined) put('description', patch.description.slice(0, 1000));
    if (patch.startAt !== undefined) put('start_at', patch.startAt);
    if (patch.endAt !== undefined) put('end_at', patch.endAt || null);
    if (patch.signupUntil !== undefined) put('signup_until', patch.signupUntil || null);
    if (patch.capacity !== undefined) put('capacity', Math.max(0, Math.trunc(patch.capacity)));
    if (patch.remindBefore !== undefined) put('remind_before', patch.remindBefore.slice(0, 64));
    if (patch.mentionAll !== undefined) put('mention_all', patch.mentionAll ? 1 : 0);
    if (patch.status !== undefined) put('status', patch.status);
    if (sets.length === 0) return 0;
    params.push(Math.trunc(id));
    const result = await this.q<ResultSetHeader>(
      `UPDATE ${this.t('activities')} SET ${sets.join(', ')} WHERE \`id\` = ?`,
      params,
    );
    return result.affectedRows;
  }

  async bumpActivityNotify(id: number): Promise<void> {
    await this.q(
      `UPDATE ${this.t('activities')} SET \`notify_count\` = \`notify_count\` + 1 WHERE \`id\` = ?`,
      [Math.trunc(id)],
    );
  }

  /** 删活动连带报名；返回删掉的报名条数。 */
  async deleteActivity(id: number): Promise<number> {
    const result = await this.q<ResultSetHeader>(
      `DELETE FROM ${this.t('activity_signups')} WHERE \`activity_id\` = ?`, [Math.trunc(id)],
    );
    await this.q(`DELETE FROM ${this.t('activities')} WHERE \`id\` = ?`, [Math.trunc(id)]);
    return result.affectedRows;
  }

  /** 后台用：跨群列活动（不传 groupOpenid 就是全库），按状态排序 + 分页。 */
  async listAllActivities(
    statuses: ActivityStatus[] = [],
    limit = 100,
    offset = 0,
    groupOpenid = '',
  ): Promise<ActivityRow[]> {
    const params: Array<string | number> = [];
    const where: string[] = [];
    if (groupOpenid) { where.push('`group_openid` = ?'); params.push(groupOpenid); }
    if (statuses.length > 0) {
      where.push(`\`status\` IN (${statuses.map(() => '?').join(', ')})`);
      params.push(...statuses);
    }
    const clause = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';
    const rows = await this.q<RowDataPacket[]>(
      `SELECT ${this.activityCols()} FROM ${this.t('activities')} ${clause}
       ORDER BY CASE \`status\`
         WHEN 'ongoing' THEN 0 WHEN 'open' THEN 1 WHEN 'closed' THEN 2 WHEN 'finished' THEN 3 ELSE 4 END,
         \`start_at\` DESC
       LIMIT ${Math.max(1, Math.min(200, Math.floor(limit)))} OFFSET ${Math.max(0, Math.floor(offset))}`,
      params,
    );
    return rows as unknown as ActivityRow[];
  }

  async countAllActivities(statuses: ActivityStatus[] = [], groupOpenid = ''): Promise<number> {
    const params: Array<string | number> = [];
    const where: string[] = [];
    if (groupOpenid) { where.push('`group_openid` = ?'); params.push(groupOpenid); }
    if (statuses.length > 0) {
      where.push(`\`status\` IN (${statuses.map(() => '?').join(', ')})`);
      params.push(...statuses);
    }
    const clause = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';
    const rows = await this.q<RowDataPacket[]>(
      `SELECT COUNT(*) AS \`n\` FROM ${this.t('activities')} ${clause}`, params,
    );
    return Number(rows[0]?.n ?? 0);
  }

  /** 后台概览：各状态场次 + 报名 / 到场总数（可按群过滤）。 */
  async activityOverview(groupOpenid = ''): Promise<{
    open: number; closed: number; ongoing: number; finished: number; canceled: number;
    signups: number; present: number; rate: number;
  }> {
    const params: Array<string | number> = [];
    const where = groupOpenid ? 'WHERE `group_openid` = ?' : '';
    if (groupOpenid) params.push(groupOpenid);
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`status\`, COUNT(*) AS \`n\` FROM ${this.t('activities')} ${where} GROUP BY \`status\``,
      params,
    );
    const out = { open: 0, closed: 0, ongoing: 0, finished: 0, canceled: 0, signups: 0, present: 0, rate: 0 };
    for (const row of rows) {
      const status = String(row.status) as ActivityStatus;
      if (status in out) (out as Record<string, number>)[status] = Number(row.n);
    }
    const signupWhere = groupOpenid
      ? 'WHERE `status` IN (\'signed\', \'present\', \'absent\') AND `activity_id` IN '
        + `(SELECT \`id\` FROM ${this.t('activities')} WHERE \`group_openid\` = ?)`
      : 'WHERE `status` IN (\'signed\', \'present\', \'absent\')';
    const signupRows = await this.q<RowDataPacket[]>(
      `SELECT COUNT(*) AS \`signed\`, SUM(\`status\` = 'present') AS \`present\`
       FROM ${this.t('activity_signups')} ${signupWhere}`,
      groupOpenid ? [groupOpenid] : [],
    );
    out.signups = Number(signupRows[0]?.signed ?? 0);
    out.present = Number(signupRows[0]?.present ?? 0);
    out.rate = out.signups > 0 ? out.present / out.signups : 0;
    return out;
  }

  // ---------- 活动模板 ----------

  private templateCols(): string {
    return `\`id\`, \`group_openid\` AS \`groupOpenid\`, \`name\`, \`title\`, \`description\`,
            \`duration_min\` AS \`durationMin\`, \`capacity\`, \`remind_before\` AS \`remindBefore\`,
            \`mention_all\` AS \`mentionAll\`, \`created_by\` AS \`createdBy\`, \`use_count\` AS \`useCount\`,
            DATE_FORMAT(\`created_at\`, '%Y-%m-%d %H:%i:%s') AS \`createdAt\``;
  }

  /** 存模板：同群同名直接覆盖（用来改配置），不新增重复条目。 */
  async saveActivityTemplate(input: {
    groupOpenid: string;
    name: string;
    title: string;
    description: string;
    durationMin: number;
    capacity: number;
    remindBefore: string;
    mentionAll: number;
    createdBy: string;
  }): Promise<ActivityTemplateRow> {
    await this.q(
      `INSERT INTO ${this.t('activity_templates')}
       (\`group_openid\`, \`name\`, \`title\`, \`description\`, \`duration_min\`, \`capacity\`,
        \`remind_before\`, \`mention_all\`, \`created_by\`)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         \`title\` = VALUES(\`title\`), \`description\` = VALUES(\`description\`),
         \`duration_min\` = VALUES(\`duration_min\`), \`capacity\` = VALUES(\`capacity\`),
         \`remind_before\` = VALUES(\`remind_before\`), \`mention_all\` = VALUES(\`mention_all\`)`,
      [
        input.groupOpenid, input.name.slice(0, 60), input.title.slice(0, 120),
        input.description.slice(0, 1000), Math.max(1, Math.trunc(input.durationMin)),
        Math.max(0, Math.trunc(input.capacity)), input.remindBefore,
        input.mentionAll ? 1 : 0, input.createdBy,
      ],
    );
    const row = await this.getActivityTemplate(input.groupOpenid, input.name);
    if (!row) throw new Error('模板保存后读取失败');
    return row;
  }

  async listActivityTemplates(groupOpenid: string, limit = 50): Promise<ActivityTemplateRow[]> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT ${this.templateCols()} FROM ${this.t('activity_templates')}
       WHERE \`group_openid\` = ?
       ORDER BY \`use_count\` DESC, \`id\` ASC
       LIMIT ${Math.max(1, Math.min(100, Math.floor(limit)))}`,
      [groupOpenid],
    );
    return rows as unknown as ActivityTemplateRow[];
  }

  /** 取模板：key 是数字按 id，否则按名字（大小写不敏感）。 */
  async getActivityTemplate(groupOpenid: string, key: number | string): Promise<ActivityTemplateRow | null> {
    const id = Number(key);
    const rows = Number.isInteger(id) && id > 0
      ? await this.q<RowDataPacket[]>(
        `SELECT ${this.templateCols()} FROM ${this.t('activity_templates')}
         WHERE \`group_openid\` = ? AND \`id\` = ? LIMIT 1`, [groupOpenid, id],
      )
      : await this.q<RowDataPacket[]>(
        `SELECT ${this.templateCols()} FROM ${this.t('activity_templates')}
         WHERE \`group_openid\` = ? AND LOWER(\`name\`) = LOWER(?) LIMIT 1`, [groupOpenid, String(key).slice(0, 60)],
      );
    return rows[0] ? (rows[0] as unknown as ActivityTemplateRow) : null;
  }

  async deleteActivityTemplate(id: number, groupOpenid: string): Promise<number> {
    const result = await this.q<ResultSetHeader>(
      `DELETE FROM ${this.t('activity_templates')} WHERE \`id\` = ? AND \`group_openid\` = ?`,
      [Math.trunc(id), groupOpenid],
    );
    return result.affectedRows;
  }

  async bumpActivityTemplateUse(id: number): Promise<void> {
    await this.q(
      `UPDATE ${this.t('activity_templates')} SET \`use_count\` = \`use_count\` + 1 WHERE \`id\` = ?`,
      [Math.trunc(id)],
    );
  }

  /** 每 30 秒推一次状态：报名截止 → 进行中 → 已结束。手动改的状态不会被覆盖。 */
  async tickActivities(): Promise<{ closed: number; started: number; finished: number }> {
    const closed = await this.q<ResultSetHeader>(
      `UPDATE ${this.t('activities')} SET \`status\` = 'closed'
       WHERE \`status\` = 'open' AND \`signup_until\` IS NOT NULL AND \`signup_until\` <= NOW()`,
    );
    const started = await this.q<ResultSetHeader>(
      `UPDATE ${this.t('activities')} SET \`status\` = 'ongoing'
       WHERE \`status\` IN ('open', 'closed') AND \`start_at\` <= NOW()`,
    );
    const finished = await this.q<ResultSetHeader>(
      `UPDATE ${this.t('activities')} SET \`status\` = 'finished'
       WHERE \`status\` = 'ongoing'
         AND COALESCE(\`end_at\`, DATE_ADD(\`start_at\`, INTERVAL 2 HOUR)) <= NOW()`,
    );
    return {
      closed: closed.affectedRows,
      started: started.affectedRows,
      finished: finished.affectedRows,
    };
  }

  async getActivitySignup(activityId: number, openid: string): Promise<ActivitySignupRow | null> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`id\`, \`activity_id\` AS \`activityId\`, \`openid\`, \`name\`, \`note\`, \`status\`,
              DATE_FORMAT(\`signed_at\`, '%Y-%m-%d %H:%i:%s') AS \`signedAt\`
       FROM ${this.t('activity_signups')} WHERE \`activity_id\` = ? AND \`openid\` = ? LIMIT 1`,
      [Math.trunc(activityId), openid],
    );
    return rows[0] ? (rows[0] as unknown as ActivitySignupRow) : null;
  }

  async listActivitySignups(
    activityId: number,
    statuses: ActivitySignupStatus[] = [],
    limit = 200,
  ): Promise<ActivitySignupRow[]> {
    const params: Array<string | number> = [Math.trunc(activityId)];
    let where = '`activity_id` = ?';
    if (statuses.length > 0) {
      where += ` AND \`status\` IN (${statuses.map(() => '?').join(', ')})`;
      params.push(...statuses);
    }
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`id\`, \`activity_id\` AS \`activityId\`, \`openid\`, \`name\`, \`note\`, \`status\`,
              DATE_FORMAT(\`signed_at\`, '%Y-%m-%d %H:%i:%s') AS \`signedAt\`
       FROM ${this.t('activity_signups')} WHERE ${where}
       ORDER BY FIELD(\`status\`, 'present', 'signed', 'waitlist', 'absent', 'canceled'), \`signed_at\` ASC
       LIMIT ${Math.max(1, Math.min(1000, Math.floor(limit)))}`,
      params,
    );
    return rows as unknown as ActivitySignupRow[];
  }

  async countActivitySignups(activityId: number): Promise<Record<ActivitySignupStatus, number>> {
    const counts: Record<ActivitySignupStatus, number> = {
      signed: 0, waitlist: 0, present: 0, absent: 0, canceled: 0,
    };
    if (!Number.isFinite(activityId) || activityId <= 0) return counts;
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`status\`, COUNT(*) AS \`n\` FROM ${this.t('activity_signups')}
       WHERE \`activity_id\` = ? GROUP BY \`status\``,
      [Math.trunc(activityId)],
    );
    for (const row of rows) {
      const status = String(row.status) as ActivitySignupStatus;
      if (status in counts) counts[status] = Number(row.n ?? 0);
    }
    return counts;
  }

  /**
   * 报名：一个人一条，重复报名直接覆盖备注。
   * 名额满了进候补，退报名时按先来后到自动补位。
   */
  async signupActivity(input: {
    activityId: number;
    groupOpenid: string;
    openid: string;
    name: string;
    note: string;
  }): Promise<{
    ok: boolean;
    message: string;
    status?: ActivitySignupStatus;
    waitlist?: boolean;
    position?: number;
  }> {
    const activity = await this.getGroupActivity(input.activityId, input.groupOpenid);
    if (!activity) return { ok: false, message: '没找到这个活动' };
    if (activity.status === 'canceled') return { ok: false, message: '活动已经取消了' };
    if (activity.status === 'finished') return { ok: false, message: '活动已经结束了，下次早点来' };

    const existing = await this.getActivitySignup(activity.id, input.openid);
    if (existing && existing.status !== 'canceled') {
      const label = existing.status === 'waitlist'
        ? '你已经在候补名单里了'
        : existing.status === 'present'
          ? '你已经签到到场了'
          : '你已经报名过了';
      return { ok: true, message: `${label}（${activity.title}）`, status: existing.status, waitlist: existing.status === 'waitlist' };
    }
    if (activity.status === 'open' && activity.signupUntil) {
      const until = new Date(activity.signupUntil.replace(' ', 'T')).getTime();
      if (Number.isFinite(until) && until <= Date.now()) return { ok: false, message: '报名已经截止了' };
    }

    const counts = await this.countActivitySignups(activity.id);
    const active = counts.signed + counts.present + counts.absent;
    const full = activity.capacity > 0 && active >= activity.capacity;
    const status: ActivitySignupStatus = full ? 'waitlist' : 'signed';
    const position = full ? counts.waitlist + 1 : active + 1;

    await this.q(
      `INSERT INTO ${this.t('activity_signups')} (\`activity_id\`, \`openid\`, \`name\`, \`note\`, \`status\`)
       VALUES (?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         \`name\` = VALUES(\`name\`), \`note\` = VALUES(\`note\`),
         \`status\` = VALUES(\`status\`), \`signed_at\` = CURRENT_TIMESTAMP(3)`,
      [
        activity.id, input.openid, input.name.slice(0, 255), input.note.slice(0, 500), status,
      ],
    );

    if (full) {
      return {
        ok: true,
        message: `名额已满（${activity.capacity} 人），你排候补第 ${position} 位，有人退出会自动补上`,
        status,
        waitlist: true,
        position,
      };
    }
    return {
      ok: true,
      message: `报名成功，第 ${position} 位${activity.capacity > 0 ? ` / 共 ${activity.capacity} 个名额` : ''}`,
      status,
      position,
    };
  }

  /** 退报名；如果有候补，按先来后到补一个进正选。 */
  async cancelActivitySignup(
    activityId: number,
    openid: string,
  ): Promise<{ ok: boolean; promoted?: { openid: string; name: string } }> {
    const existing = await this.getActivitySignup(activityId, openid);
    if (!existing || existing.status === 'canceled') return { ok: false };
    await this.q(
      `UPDATE ${this.t('activity_signups')} SET \`status\` = 'canceled'
       WHERE \`activity_id\` = ? AND \`openid\` = ?`,
      [Math.trunc(activityId), openid],
    );
    if (existing.status !== 'signed' && existing.status !== 'present') return { ok: true };
    const bench = await this.q<RowDataPacket[]>(
      `SELECT \`id\`, \`openid\`, \`name\` FROM ${this.t('activity_signups')}
       WHERE \`activity_id\` = ? AND \`status\` = 'waitlist'
       ORDER BY \`signed_at\` ASC, \`id\` ASC LIMIT 1`,
      [Math.trunc(activityId)],
    );
    const next = bench[0];
    if (!next) return { ok: true };
    await this.q(
      `UPDATE ${this.t('activity_signups')} SET \`status\` = 'signed' WHERE \`id\` = ?`,
      [Number(next.id)],
    );
    return { ok: true, promoted: { openid: String(next.openid), name: String(next.name ?? '') } };
  }

  /** 改报名状态：签到 present / 标记缺席 absent / 恢复 signed。 */
  async setActivitySignupStatus(
    activityId: number,
    openid: string,
    status: ActivitySignupStatus,
  ): Promise<number> {
    const result = await this.q<ResultSetHeader>(
      `UPDATE ${this.t('activity_signups')} SET \`status\` = ?
       WHERE \`activity_id\` = ? AND \`openid\` = ?`,
      [status, Math.trunc(activityId), openid],
    );
    return result.affectedRows;
  }

  /** 活动详情 + 出勤统计，一次算齐。 */
  async activityStats(activity: ActivityRow): Promise<ActivityStats> {
    const counts = await this.countActivitySignups(activity.id);
    const signed = counts.signed + counts.present + counts.absent;
    const present = counts.present;
    return {
      activity,
      signed,
      waitlist: counts.waitlist,
      present,
      absent: counts.absent,
      canceled: counts.canceled,
      rate: signed > 0 ? present / signed : 0,
    };
  }

  /** 历史概览：最近 N 场活动连同报名/到场数。 */
  async listActivityStats(groupOpenid: string, limit = 10): Promise<ActivityStats[]> {
    const rows = await this.listActivities(groupOpenid, [], limit);
    const out: ActivityStats[] = [];
    for (const row of rows) out.push(await this.activityStats(row));
    return out;
  }

  async getGameData(userOpenid: string): Promise<GameStatsRow | null> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`user_openid\` AS \`userOpenid\`, \`data_json\` AS \`dataJson\`,
              DATE_FORMAT(\`updated_at\`, '%Y-%m-%d %H:%i:%s') AS \`updatedAt\`
       FROM ${this.t('game_stats')} WHERE \`user_openid\` = ? LIMIT 1`, [userOpenid],
    );
    return (rows[0] as unknown as GameStatsRow) ?? null;
  }

  async setGameData(userOpenid: string, dataJson: string): Promise<void> {
    await this.q(
      `INSERT INTO ${this.t('game_stats')} (\`user_openid\`, \`data_json\`) VALUES (?, ?)
       ON DUPLICATE KEY UPDATE \`data_json\` = VALUES(\`data_json\`)`,
      [userOpenid, dataJson.slice(0, 100000)],
    );
  }

  /** 写入一条抽卡流水。 */
  async insertGachaLog(input: Omit<GachaLogRow, 'id' | 'createdAt'>): Promise<void> {
    await this.q(
      `INSERT INTO ${this.t('gacha_logs')}
       (\`user_openid\`, \`name\`, \`scene\`, \`group_openid\`, \`card_id\`, \`card_name\`, \`rarity\`)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [input.userOpenid, input.name.slice(0, 100), input.scene, input.groupOpenid,
        input.cardId, input.cardName.slice(0, 100), input.rarity.slice(0, 4)],
    );
  }

  /** 抽卡流水，可按用户与稀有度筛选，按时间倒序。 */
  async getGachaLogs(filter: { userOpenid?: string; rarity?: string; limit?: number; offset?: number } = {}): Promise<GachaLogRow[]> {
    const where: string[] = [];
    const params: Array<string | number> = [];
    if (filter.userOpenid) {
      where.push('(`user_openid` = ? OR `name` LIKE ?)');
      params.push(filter.userOpenid, `%${filter.userOpenid}%`);
    }
    if (filter.rarity) { where.push('`rarity` = ?'); params.push(filter.rarity.slice(0, 4)); }
    const clause = where.length ? ` WHERE ${where.join(' AND ')}` : '';
    const limit = Math.max(1, Math.min(200, Math.floor(filter.limit ?? 50)));
    const offset = Math.max(0, Math.floor(filter.offset ?? 0));
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`id\`, \`user_openid\` AS \`userOpenid\`, \`name\`, \`scene\`,
              \`group_openid\` AS \`groupOpenid\`, \`card_id\` AS \`cardId\`,
              \`card_name\` AS \`cardName\`, \`rarity\`,
              DATE_FORMAT(\`created_at\`, '%Y-%m-%d %H:%i:%s') AS \`createdAt\`
       FROM ${this.t('gacha_logs')}${clause}
       ORDER BY \`id\` DESC LIMIT ${limit} OFFSET ${offset}`,
      params,
    );
    return rows as unknown as GachaLogRow[];
  }

  /** 抽卡总览：总量、参与人数、稀有度分布、卡牌拥有情况、欧皇榜。 */
  async getGachaStats(): Promise<GachaStats> {
    const [overall, rarityRows, cardRows, topRows] = await Promise.all([
      this.q<RowDataPacket[]>(`SELECT COUNT(*) AS \`total\`, COUNT(DISTINCT \`user_openid\`) AS \`users\` FROM ${this.t('gacha_logs')}`),
      this.q<RowDataPacket[]>(`SELECT \`rarity\`, COUNT(*) AS \`n\` FROM ${this.t('gacha_logs')} GROUP BY \`rarity\``),
      this.q<RowDataPacket[]>(`SELECT \`card_id\` AS \`cardId\`, \`card_name\` AS \`cardName\`, \`rarity\`, COUNT(*) AS \`n\` FROM ${this.t('gacha_logs')} GROUP BY \`card_id\`, \`card_name\`, \`rarity\` ORDER BY \`n\` DESC`),
      this.q<RowDataPacket[]>(`SELECT \`user_openid\` AS \`userOpenid\`, \`name\`, COUNT(*) AS \`n\`, SUM(\`rarity\` = 'SSR') AS \`ssr\` FROM ${this.t('gacha_logs')} GROUP BY \`user_openid\`, \`name\` ORDER BY \`ssr\` DESC, \`n\` DESC LIMIT 10`),
    ]);
    const byRarity: Record<string, number> = {};
    for (const row of rarityRows) byRarity[String(row.rarity)] = Number(row.n);
    return {
      total: Number(overall[0]?.total ?? 0),
      users: Number(overall[0]?.users ?? 0),
      byRarity,
      byCard: cardRows.map((row) => ({
        cardId: String(row.cardId), cardName: String(row.cardName), rarity: String(row.rarity), count: Number(row.n),
      })),
      top: topRows.map((row) => ({
        userOpenid: String(row.userOpenid), name: String(row.name), count: Number(row.n), ssr: Number(row.ssr),
      })),
    };
  }

  /**
   * 单个群友的图鉴统计：openid 精确匹配或昵称模糊匹配。
   * 后台「按群友检索图鉴」用它算出该群友自己拥有哪些卡。
   */
  async getGachaMemberStats(user: string): Promise<GachaMemberStats> {
    const where = '(`user_openid` = ? OR `name` LIKE ?)';
    const params = [user, `%${user}%`];
    const [overall, rarityRows, cardRows] = await Promise.all([
      this.q<RowDataPacket[]>(`SELECT COUNT(*) AS \`n\` FROM ${this.t('gacha_logs')} WHERE ${where}`, params),
      this.q<RowDataPacket[]>(`SELECT \`rarity\`, COUNT(*) AS \`n\` FROM ${this.t('gacha_logs')} WHERE ${where} GROUP BY \`rarity\``, params),
      this.q<RowDataPacket[]>(
        `SELECT \`card_id\` AS \`cardId\`, \`card_name\` AS \`cardName\`, \`rarity\`, COUNT(*) AS \`n\`
         FROM ${this.t('gacha_logs')} WHERE ${where}
         GROUP BY \`card_id\`, \`card_name\`, \`rarity\` ORDER BY \`n\` DESC`,
        params,
      ),
    ]);
    const byRarity: Record<string, number> = {};
    for (const row of rarityRows) byRarity[String(row.rarity)] = Number(row.n);
    return {
      total: Number(overall[0]?.n ?? 0),
      byRarity,
      byCard: cardRows.map((row) => ({
        cardId: String(row.cardId), cardName: String(row.cardName), rarity: String(row.rarity), count: Number(row.n),
      })),
    };
  }

  async getFeeds(limit = 100): Promise<FeedRow[]> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`id\`, \`scene\`, \`openid\`, \`url\`, \`keyword\`, \`last_guid\` AS \`lastGuid\`, \`enabled\`,
              DATE_FORMAT(\`created_at\`, '%Y-%m-%d %H:%i:%s') AS \`createdAt\`
       FROM ${this.t('feeds')} WHERE \`enabled\` = 1 ORDER BY \`id\` LIMIT ${Math.max(1, Math.min(500, Math.floor(limit)))}`,
    );
    return rows as unknown as FeedRow[];
  }

  async addFeed(scene: Scene, openid: string, url: string, keyword: string): Promise<FeedRow> {
    const result = await this.q<ResultSetHeader>(
      `INSERT INTO ${this.t('feeds')} (\`scene\`, \`openid\`, \`url\`, \`keyword\`) VALUES (?, ?, ?, ?)`,
      [scene, openid, url, keyword],
    );
    return { id: Number(result.insertId), scene, openid, url, keyword, lastGuid: '', enabled: true, createdAt: '' };
  }

  async updateFeedGuid(id: number, lastGuid: string): Promise<void> {
    await this.q(`UPDATE ${this.t('feeds')} SET \`last_guid\` = ? WHERE \`id\` = ?`, [lastGuid, id]);
  }

  async deleteFeed(id: number): Promise<number> {
    const result = await this.q<ResultSetHeader>(`DELETE FROM ${this.t('feeds')} WHERE \`id\` = ?`, [id]);
    return result.affectedRows;
  }

  /** 读一条网页可调参数（`bot_settings`，值是 JSON 字符串）。 */
  async getSetting(key: string): Promise<{ value: string; updatedAt: string } | null> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`v\` AS \`value\`, \`updated_at\` AS \`updatedAt\` FROM ${this.t('settings')} WHERE \`k\` = ?`,
      [key],
    );
    const row = rows[0];
    if (!row) return null;
    return { value: String(row.value ?? ''), updatedAt: String(row.updatedAt ?? '') };
  }

  /** 覆盖写一条参数，返回数据库里的更新时间（便于前端显示「最后修改」）。 */
  async saveSetting(key: string, value: string): Promise<string> {
    await this.q(
      `INSERT INTO ${this.t('settings')} (\`k\`, \`v\`) VALUES (?, ?)
       ON DUPLICATE KEY UPDATE \`v\` = ?`,
      [key, value, value],
    );
    return (await this.getSetting(key))?.updatedAt ?? '';
  }

  // ---- 图库（早安 / 晚安配图） ----

  private greetingColumns(): string {
    return [
      '`id`, `kind`, `path`,',
      "COALESCE(NULLIF(`media_type`, ''), 'image') AS `mediaType`,",
      "COALESCE(`name`, '') AS `name`,",
      "IFNULL(DATE_FORMAT(`expires_at`, '%Y-%m-%d %H:%i:%s'), '') AS `expiresAt`,",
      '`width`, `height`, `bytes`, `enabled`,',
      '`use_count` AS `useCount`,',
      "IFNULL(DATE_FORMAT(`last_used_at`, '%Y-%m-%d %H:%i:%s'), '') AS `lastUsedAt`,",
      '`created_by` AS `createdBy`,',
      "DATE_FORMAT(`created_at`, '%Y-%m-%d %H:%i:%s') AS `createdAt`",
    ].join(' ');
  }

  /** 加一张图；同一个 path 不重复入库（返回已有那行）。 */
  async addGreetingImage(input: {
    kind: GreetingKind;
    path: string;
    width?: number;
    height?: number;
    bytes?: number;
    createdBy?: string;
    /** image / video / audio / file，默认 image */
    mediaType?: string;
    /** 原始文件名 / 链接标题 */
    name?: string;
    /** 链接型条目的预计过期时间（'YYYY-MM-DD HH:mm:ss'） */
    expiresAt?: string;
  }): Promise<GreetingImageRow> {
    const path = input.path.slice(0, 500);
    const exists = await this.q<RowDataPacket[]>(
      `SELECT ${this.greetingColumns()} FROM ${this.t('greeting_images')} WHERE \`path\` = ? LIMIT 1`,
      [path],
    );
    if (exists[0]) return exists[0] as unknown as GreetingImageRow;

    await this.q<ResultSetHeader>(
      `INSERT INTO ${this.t('greeting_images')}
       (\`kind\`, \`path\`, \`width\`, \`height\`, \`bytes\`, \`enabled\`, \`created_by\`, \`media_type\`, \`name\`, \`expires_at\`)
       VALUES (?, ?, ?, ?, ?, 1, ?, ?, ?, ?)`,
      [
        input.kind, path,
        Math.max(0, Math.trunc(input.width ?? 0)),
        Math.max(0, Math.trunc(input.height ?? 0)),
        Math.max(0, Math.trunc(input.bytes ?? 0)),
        (input.createdBy ?? '').slice(0, 255),
        String(input.mediaType ?? 'image').slice(0, 16),
        String(input.name ?? '').slice(0, 255),
        String(input.expiresAt ?? '').trim() || null,
      ],
    );
    const rows = await this.q<RowDataPacket[]>(
      `SELECT ${this.greetingColumns()} FROM ${this.t('greeting_images')} WHERE \`path\` = ? LIMIT 1`,
      [path],
    );
    return rows[0] as unknown as GreetingImageRow;
  }

  /** 按 path 找一行：压缩后文件名变了，得先看新名字有没有撞车。 */
  async getGreetingImageByPath(path: string): Promise<GreetingImageRow | null> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT ${this.greetingColumns()} FROM ${this.t('greeting_images')} WHERE \`path\` = ? LIMIT 1`,
      [String(path ?? '').slice(0, 500)],
    );
    return (rows[0] as unknown as GreetingImageRow) ?? null;
  }

  /** 按 id 取一张图库图片：发消息时「从图库选择」用。 */
  async getGreetingImageById(id: number): Promise<GreetingImageRow | null> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT ${this.greetingColumns()} FROM ${this.t('greeting_images')} WHERE \`id\` = ? LIMIT 1`,
      [Math.trunc(id)],
    );
    return (rows[0] as unknown as GreetingImageRow) ?? null;
  }

  /**
   * 消息记录里出现过的附件（图库「历史资源」用）—— 不只是图片：
   * 图片 / 视频 / 语音 / 文件都收，从 `bot_messages.attachments` 里扒，按 url 去重，时间新的在前。
   */
  async listHistoryImageAttachments(limit = 200): Promise<HistoryImageAttachment[]> {
    const max = Math.max(1, Math.min(1000, Math.trunc(limit)));
    const rows = await this.q<RowDataPacket[]>(
      `SELECT m.\`id\` AS \`messageId\`, m.\`scene\`, m.\`group_openid\` AS \`groupOpenid\`,
              COALESCE(g.\`name\`, '') AS \`groupName\`, m.\`author_name\` AS \`authorName\`,
              m.\`attachments\`,
              SUBSTRING(DATE_FORMAT(m.\`received_at\`, '%Y-%m-%d %H:%i:%s'), 1, 19) AS \`receivedAt\`
       FROM ${this.t('messages')} m
       LEFT JOIN ${this.t('groups')} g ON g.\`group_openid\` = m.\`group_openid\`
       WHERE m.\`attachments\` LIKE '%"url":"http%'
       ORDER BY m.\`received_at\` DESC LIMIT ?`,
      [Math.min(1000, max * 3)],
    );
    const seen = new Set<string>();
    const out: HistoryImageAttachment[] = [];
    for (const row of rows) {
      let list: unknown;
      try { list = JSON.parse(String(row.attachments ?? '[]')); } catch { continue; }
      if (!Array.isArray(list)) continue;
      for (const raw of list) {
        const item = raw as Record<string, unknown>;
        const url = String(item.url ?? '');
        const contentType = String(item.contentType ?? '').toLowerCase();
        const filename = String(item.filename ?? '');
        if (!url || seen.has(url)) continue;
        seen.add(url);
        out.push({
          url,
          local: String(item.local ?? ''),
          mediaType: historyMediaType(contentType, filename || url),
          filename,
          contentType,
          width: Number(item.width ?? 0) || 0,
          height: Number(item.height ?? 0) || 0,
          size: Number(item.size ?? 0) || 0,
          messageId: String(row.messageId ?? ''),
          scene: String(row.scene ?? ''),
          groupOpenid: String(row.groupOpenid ?? ''),
          groupName: String(row.groupName ?? ''),
          authorName: String(row.authorName ?? ''),
          receivedAt: String(row.receivedAt ?? ''),
        });
        if (out.length >= max) return out;
      }
    }
    return out;
  }

  /** 压完图换个文件：只动 path / 宽高 / 字节数，用途、用量、启用状态都保留。 */
  async updateGreetingImageFile(id: number, patch: {
    path?: string;
    width?: number;
    height?: number;
    bytes?: number;
  }): Promise<number> {
    const sets: string[] = [];
    const params: Array<string | number | null> = [];
    if (patch.path !== undefined) {
      sets.push('`path` = ?');
      params.push(String(patch.path).slice(0, 500));
    }
    if (patch.width !== undefined) {
      sets.push('`width` = ?');
      params.push(Math.max(0, Math.trunc(patch.width)));
    }
    if (patch.height !== undefined) {
      sets.push('`height` = ?');
      params.push(Math.max(0, Math.trunc(patch.height)));
    }
    if (patch.bytes !== undefined) {
      sets.push('`bytes` = ?');
      params.push(Math.max(0, Math.trunc(patch.bytes)));
    }
    if (!sets.length) return 0;
    params.push(Math.trunc(id));
    const result = await this.q<ResultSetHeader>(
      `UPDATE ${this.t('greeting_images')} SET ${sets.join(', ')} WHERE \`id\` = ?`,
      params,
    );
    return result.affectedRows;
  }

  async listGreetingImages(kind: GreetingKind | '' = '', limit = 500): Promise<GreetingImageRow[]> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT ${this.greetingColumns()} FROM ${this.t('greeting_images')}
       ${kind === 'media' ? "WHERE `kind` = 'media'" : (kind ? 'WHERE `kind` IN (?, \'both\')' : '')}
       ORDER BY \`kind\`, \`id\` DESC LIMIT ?`,
      kind && kind !== 'media' ? [kind, Math.max(1, Math.min(2000, Math.trunc(limit)))] : [Math.max(1, Math.min(2000, Math.trunc(limit)))],
    );
    return rows as unknown as GreetingImageRow[];
  }

  async deleteGreetingImage(id: number): Promise<GreetingImageRow | null> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT ${this.greetingColumns()} FROM ${this.t('greeting_images')} WHERE \`id\` = ? LIMIT 1`,
      [Math.trunc(id)],
    );
    const row = rows[0] as unknown as GreetingImageRow | undefined;
    if (!row) return null;
    await this.q(`DELETE FROM ${this.t('greeting_images')} WHERE \`id\` = ?`, [Math.trunc(id)]);
    return row;
  }

  async setGreetingImageEnabled(id: number, enabled: boolean): Promise<number> {
    const result = await this.q<ResultSetHeader>(
      `UPDATE ${this.t('greeting_images')} SET \`enabled\` = ? WHERE \`id\` = ?`,
      [enabled ? 1 : 0, Math.trunc(id)],
    );
    return result.affectedRows;
  }

  async setGreetingImageKind(id: number, kind: GreetingKind): Promise<number> {
    const result = await this.q<ResultSetHeader>(
      `UPDATE ${this.t('greeting_images')} SET \`kind\` = ? WHERE \`id\` = ?`,
      [kind, Math.trunc(id)],
    );
    return result.affectedRows;
  }

  /** 用量清零 → 明天从第一张开始轮。 */
  async resetGreetingUsage(): Promise<number> {
    const result = await this.q<ResultSetHeader>(
      `UPDATE ${this.t('greeting_images')} SET \`use_count\` = 0, \`last_used_at\` = NULL`,
    );
    return result.affectedRows;
  }

  /**
   * 取下一张图：最少用过的先上，没用过的优先，同分按 id。
   * 取完立刻记账，所以是「真循环」，重启也不会反复发同一张。
   */
  async pickGreetingImage(kind: Exclude<GreetingKind, 'both' | 'media'>): Promise<GreetingImageRow | null> {
    // 早安 / 晚安配图只从「图片」里挑：图库现在也存视频 / 语音 / 文件，不能拿去当 markdown 插图
    const rows = await this.q<RowDataPacket[]>(
      `SELECT ${this.greetingColumns()} FROM ${this.t('greeting_images')}
       WHERE \`enabled\` = 1 AND \`kind\` IN (?, 'both')
         AND COALESCE(NULLIF(\`media_type\`, ''), 'image') = 'image'
       ORDER BY (\`last_used_at\` IS NULL) DESC, \`last_used_at\` ASC, \`id\` ASC
       LIMIT 1`,
      [kind],
    );
    const row = rows[0] as unknown as GreetingImageRow | undefined;
    if (!row) return null;
    await this.q(
      `UPDATE ${this.t('greeting_images')}
       SET \`use_count\` = \`use_count\` + 1, \`last_used_at\` = NOW(3) WHERE \`id\` = ?`,
      [row.id],
    );
    return { ...row, useCount: row.useCount + 1 };
  }

  async greetingImageStats(): Promise<{
    total: number; enabled: number; morning: number; night: number; both: number; used: number;
  }> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT
         COUNT(*) AS \`total\`,
         SUM(\`enabled\` = 1) AS \`enabled\`,
         SUM(\`kind\` = 'morning') AS \`morning\`,
         SUM(\`kind\` = 'night') AS \`night\`,
         SUM(\`kind\` = 'both') AS \`both\`,
         SUM(\`use_count\` > 0) AS \`used\`
       FROM ${this.t('greeting_images')}`,
    );
    const row = (rows[0] ?? {}) as Record<string, unknown>;
    const num = (value: unknown): number => Number(value ?? 0) || 0;
    return {
      total: num(row.total), enabled: num(row.enabled),
      morning: num(row.morning), night: num(row.night), both: num(row.both), used: num(row.used),
    };
  }

  // ---- 公会 ----

  /** 公会行 + 成员数 / 总贡献两个聚合值，单条查询也走这套列。 */
  private guildColumns(): string {
    const members = this.t('guild_members');
    return [
      'g.`id`, g.`name`, g.`notice`, g.`description`, g.`owner_openid` AS `ownerOpenid`,',
      "g.`join_mode` AS `joinMode`, DATE_FORMAT(g.`created_at`, '%Y-%m-%d %H:%i:%s') AS `createdAt`,",
      `(SELECT COUNT(*) FROM ${members} gm WHERE gm.\`guild_id\` = g.\`id\`) AS \`memberCount\`,`,
      `(SELECT COALESCE(SUM(gm.\`contribution\`), 0) FROM ${members} gm WHERE gm.\`guild_id\` = g.\`id\`) AS \`contribution\``,
    ].join(' ');
  }

  private normalizeGuild(row: RowDataPacket): GuildRow {
    return {
      id: Number(row.id),
      name: String(row.name ?? ''),
      notice: String(row.notice ?? ''),
      description: String(row.description ?? ''),
      ownerOpenid: String(row.ownerOpenid ?? ''),
      joinMode: String(row.joinMode) === 'approve' ? 'approve' : 'open',
      createdAt: String(row.createdAt ?? ''),
      memberCount: Number(row.memberCount ?? 0),
      contribution: Number(row.contribution ?? 0),
    };
  }

  private normalizeGuildMember(row: RowDataPacket): GuildMemberRow {
    const role = String(row.role);
    return {
      guildId: Number(row.guildId),
      openid: String(row.openid ?? ''),
      displayName: String(row.displayName ?? ''),
      role: role === 'leader' || role === 'vice' ? role : 'member',
      contribution: Number(row.contribution ?? 0),
      chatPoints: Number(row.chatPoints ?? 0),
      donatedPoints: Number(row.donatedPoints ?? 0),
      joinedAt: String(row.joinedAt ?? ''),
      lastActive: String(row.lastActive ?? ''),
    };
  }

  async getGuildByName(name: string): Promise<GuildRow | null> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT ${this.guildColumns()} FROM ${this.t('guilds')} g WHERE g.\`name\` = ? LIMIT 1`,
      [name.trim()],
    );
    return rows[0] ? this.normalizeGuild(rows[0]) : null;
  }

  async getGuildById(id: number): Promise<GuildRow | null> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT ${this.guildColumns()} FROM ${this.t('guilds')} g WHERE g.\`id\` = ? LIMIT 1`,
      [id],
    );
    return rows[0] ? this.normalizeGuild(rows[0]) : null;
  }

  /** 某人所在的公会（一个人最多在一个公会里）。 */
  async getGuildOfMember(openid: string): Promise<{ guild: GuildRow; member: GuildMemberRow } | null> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT m.\`guild_id\` AS \`guildId\`, m.\`role\`, m.\`display_name\` AS \`displayName\`,
              m.\`contribution\`, m.\`chat_points\` AS \`chatPoints\`, m.\`donated_points\` AS \`donatedPoints\`,
              DATE_FORMAT(m.\`joined_at\`, '%Y-%m-%d %H:%i:%s') AS \`joinedAt\`,
              DATE_FORMAT(m.\`last_active\`, '%Y-%m-%d %H:%i:%s') AS \`lastActive\`
       FROM ${this.t('guild_members')} m WHERE m.\`user_openid\` = ? LIMIT 1`,
      [openid],
    );
    const row = rows[0];
    if (!row) return null;
    const guild = await this.getGuildById(Number(row.guildId));
    if (!guild) return null;
    return { guild, member: this.normalizeGuildMember({ ...row, openid } as RowDataPacket) };
  }

  async getGuildMember(guildId: number, openid: string): Promise<GuildMemberRow | null> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`guild_id\` AS \`guildId\`, \`user_openid\` AS \`openid\`, \`role\`, \`display_name\` AS \`displayName\`,
              \`contribution\`, \`chat_points\` AS \`chatPoints\`, \`donated_points\` AS \`donatedPoints\`,
              DATE_FORMAT(\`joined_at\`, '%Y-%m-%d %H:%i:%s') AS \`joinedAt\`,
              DATE_FORMAT(\`last_active\`, '%Y-%m-%d %H:%i:%s') AS \`lastActive\`
       FROM ${this.t('guild_members')} WHERE \`guild_id\` = ? AND \`user_openid\` = ? LIMIT 1`,
      [guildId, openid],
    );
    return rows[0] ? this.normalizeGuildMember(rows[0]) : null;
  }

  /** 建公会：名字唯一，创建者直接成为会长；一人只能有一个公会。 */
  async createGuild(
    name: string,
    ownerOpenid: string,
    displayName: string,
  ): Promise<{ ok: boolean; message: string; guild?: GuildRow }> {
    const trimmed = name.trim();
    if (trimmed.length < 2 || trimmed.length > 16) {
      return { ok: false, message: '公会名要 2~16 个字' };
    }
    const mine = await this.getGuildOfMember(ownerOpenid);
    if (mine) return { ok: false, message: `你已经在「${mine.guild.name}」了，先 /公会 退出 再说` };
    if (await this.getGuildByName(trimmed)) {
      return { ok: false, message: `「${trimmed}」这个名字已经被占了，换一个` };
    }

    let guildId = 0;
    try {
      const result = await this.q<ResultSetHeader>(
        `INSERT INTO ${this.t('guilds')} (\`name\`, \`owner_openid\`, \`join_mode\`) VALUES (?, ?, 'approve')`,
        [trimmed, ownerOpenid],
      );
      guildId = Number(result.insertId);
    } catch (error) {
      if ((error as { code?: string }).code === 'ER_DUP_ENTRY') {
        return { ok: false, message: `「${trimmed}」这个名字已经被占了，换一个` };
      }
      throw error;
    }

    await this.q(
      `INSERT INTO ${this.t('guild_members')}
       (\`guild_id\`, \`user_openid\`, \`role\`, \`display_name\`, \`last_active\`)
       VALUES (?, ?, 'leader', ?, NOW(3))`,
      [guildId, ownerOpenid, displayName.slice(0, 255)],
    );
    // 建会时顺手清掉自己之前的申请记录
    await this.q(
      `DELETE FROM ${this.t('guild_requests')} WHERE \`user_openid\` = ?`,
      [ownerOpenid],
    );
    const guild = await this.getGuildById(guildId);
    return { ok: true, message: `公会「${trimmed}」建好了，你是会长；默认需审批，/公会 模式 自由 可改成直接进`, guild: guild ?? undefined };
  }

  async addGuildMember(
    guildId: number,
    openid: string,
    role: GuildRole,
    displayName: string,
  ): Promise<{ ok: boolean; message: string }> {
    const mine = await this.getGuildOfMember(openid);
    if (mine) {
      return {
        ok: false,
        message: mine.guild.id === guildId ? 'TA 已经在公会里了' : `TA 已经在「${mine.guild.name}」了`,
      };
    }
    try {
      await this.q(
        `INSERT INTO ${this.t('guild_members')}
         (\`guild_id\`, \`user_openid\`, \`role\`, \`display_name\`, \`last_active\`)
         VALUES (?, ?, ?, ?, NOW(3))`,
        [guildId, openid, role, displayName.slice(0, 255)],
      );
    } catch (error) {
      if ((error as { code?: string }).code === 'ER_DUP_ENTRY') {
        return { ok: false, message: 'TA 已经在公会里了' };
      }
      throw error;
    }
    await this.q(
      `DELETE FROM ${this.t('guild_requests')} WHERE \`guild_id\` = ? AND \`user_openid\` = ?`,
      [guildId, openid],
    );
    return { ok: true, message: '已加入' };
  }

  async removeGuildMember(guildId: number, openid: string): Promise<number> {
    const result = await this.q<ResultSetHeader>(
      `DELETE FROM ${this.t('guild_members')} WHERE \`guild_id\` = ? AND \`user_openid\` = ?`,
      [guildId, openid],
    );
    return result.affectedRows;
  }

  async listGuildMembers(guildId: number, limit = 20): Promise<GuildMemberRow[]> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`guild_id\` AS \`guildId\`, \`user_openid\` AS \`openid\`, \`role\`, \`display_name\` AS \`displayName\`,
              \`contribution\`, \`chat_points\` AS \`chatPoints\`, \`donated_points\` AS \`donatedPoints\`,
              DATE_FORMAT(\`joined_at\`, '%Y-%m-%d %H:%i:%s') AS \`joinedAt\`,
              DATE_FORMAT(\`last_active\`, '%Y-%m-%d %H:%i:%s') AS \`lastActive\`
       FROM ${this.t('guild_members')}
       WHERE \`guild_id\` = ?
       ORDER BY FIELD(\`role\`, 'leader', 'vice', 'member'), \`contribution\` DESC, \`joined_at\` ASC
       LIMIT ${Math.max(1, Math.trunc(limit))}`,
      [guildId],
    );
    return rows.map((row) => this.normalizeGuildMember(row));
  }

  async listGuilds(limit = 10, offset = 0, sort: 'members' | 'contribution' = 'members'): Promise<GuildRow[]> {
    const order = sort === 'contribution'
      ? '`contribution` DESC, `memberCount` DESC'
      : '`memberCount` DESC, `contribution` DESC';
    const rows = await this.q<RowDataPacket[]>(
      `SELECT ${this.guildColumns()} FROM ${this.t('guilds')} g
       ORDER BY ${order}, g.\`created_at\` ASC
       LIMIT ${Math.max(1, Math.trunc(limit))} OFFSET ${Math.max(0, Math.trunc(offset))}`,
    );
    return rows.map((row) => this.normalizeGuild(row));
  }

  async countGuilds(): Promise<number> {
    const rows = await this.q<RowDataPacket[]>(`SELECT COUNT(*) AS \`n\` FROM ${this.t('guilds')}`);
    return Number(rows[0]?.n ?? 0);
  }

  async updateGuildSettings(
    guildId: number,
    patch: { notice?: string; description?: string; joinMode?: GuildJoinMode },
  ): Promise<void> {
    const sets: string[] = [];
    const params: Array<string | number> = [];
    if (patch.notice !== undefined) {
      sets.push('`notice` = ?');
      params.push(patch.notice.slice(0, 500));
    }
    if (patch.description !== undefined) {
      sets.push('`description` = ?');
      params.push(patch.description.slice(0, 500));
    }
    if (patch.joinMode !== undefined) {
      sets.push('`join_mode` = ?');
      params.push(patch.joinMode);
    }
    if (sets.length === 0) return;
    params.push(guildId);
    await this.q(`UPDATE ${this.t('guilds')} SET ${sets.join(', ')} WHERE \`id\` = ?`, params);
  }

  /** 改名。唯一性调用方先查一遍，这里再兜住并发撞唯一键。 */
  async renameGuild(guildId: number, name: string): Promise<{ ok: boolean; message: string }> {
    const trimmed = name.trim();
    if (trimmed.length < 2 || trimmed.length > 16) {
      return { ok: false, message: '公会名要 2~16 个字' };
    }
    try {
      await this.q(`UPDATE ${this.t('guilds')} SET \`name\` = ? WHERE \`id\` = ?`, [trimmed, guildId]);
    } catch (error) {
      if ((error as { code?: string }).code === 'ER_DUP_ENTRY') {
        return { ok: false, message: `「${trimmed}」这个名字已经被占了，换一个` };
      }
      throw error;
    }
    return { ok: true, message: '名字改好了' };
  }

  /** 转让会长：原会长降为普通成员，新会长升为 leader。 */
  async transferGuild(guildId: number, toOpenid: string): Promise<void> {
    await this.q(`UPDATE ${this.t('guilds')} SET \`owner_openid\` = ? WHERE \`id\` = ?`, [toOpenid, guildId]);
    await this.q(
      `UPDATE ${this.t('guild_members')} SET \`role\` = 'member'
       WHERE \`guild_id\` = ? AND \`role\` = 'leader'`,
      [guildId],
    );
    await this.q(
      `UPDATE ${this.t('guild_members')} SET \`role\` = 'leader'
       WHERE \`guild_id\` = ? AND \`user_openid\` = ?`,
      [guildId, toOpenid],
    );
  }

  async setGuildRole(guildId: number, openid: string, role: GuildRole): Promise<number> {
    const result = await this.q<ResultSetHeader>(
      `UPDATE ${this.t('guild_members')} SET \`role\` = ?
       WHERE \`guild_id\` = ? AND \`user_openid\` = ?`,
      [role, guildId, openid],
    );
    return result.affectedRows;
  }

  async countGuildVices(guildId: number): Promise<number> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT COUNT(*) AS \`n\` FROM ${this.t('guild_members')}
       WHERE \`guild_id\` = ? AND \`role\` = 'vice'`,
      [guildId],
    );
    return Number(rows[0]?.n ?? 0);
  }

  async deleteGuild(guildId: number): Promise<void> {
    // 公会战的数据一起清掉，避免历史里留下查不到名字的空壳战事
    const wars = await this.q<RowDataPacket[]>(
      `SELECT \`id\` FROM ${this.t('guild_wars')} WHERE \`guild_a\` = ? OR \`guild_b\` = ?`,
      [guildId, guildId],
    );
    for (const row of wars) {
      const warId = Number(row.id);
      await this.q(`DELETE FROM ${this.t('guild_war_players')} WHERE \`war_id\` = ?`, [warId]);
      await this.q(`DELETE FROM ${this.t('guild_war_flags')} WHERE \`war_id\` = ?`, [warId]);
      await this.q(`DELETE FROM ${this.t('guild_war_events')} WHERE \`war_id\` = ?`, [warId]);
      await this.q(`DELETE FROM ${this.t('guild_wars')} WHERE \`id\` = ?`, [warId]);
    }
    await this.q(`DELETE FROM ${this.t('guild_war_stats')} WHERE \`guild_id\` = ?`, [guildId]);
    await this.q(`DELETE FROM ${this.t('guild_members')} WHERE \`guild_id\` = ?`, [guildId]);
    await this.q(`DELETE FROM ${this.t('guild_requests')} WHERE \`guild_id\` = ?`, [guildId]);
    await this.q(`DELETE FROM ${this.t('guild_announcements')} WHERE \`guild_id\` = ?`, [guildId]);
    await this.q(`DELETE FROM ${this.t('guilds')} WHERE \`id\` = ?`, [guildId]);
  }

  /** 发布公告留底，返回记录 id（历史里按这个倒序）。 */
  async addGuildAnnouncement(
    guildId: number,
    authorOpenid: string,
    authorName: string,
    content: string,
    atAll: boolean,
  ): Promise<number> {
    const result = await this.q<ResultSetHeader>(
      `INSERT INTO ${this.t('guild_announcements')}
       (\`guild_id\`, \`author_openid\`, \`author_name\`, \`content\`, \`at_all\`)
       VALUES (?, ?, ?, ?, ?)`,
      [guildId, authorOpenid, authorName.slice(0, 255), content.slice(0, 500), atAll ? 1 : 0],
    );
    return Number(result.insertId);
  }

  /** 历史公告：最新在前，分页给命令用。 */
  async listGuildAnnouncements(guildId: number, limit = 5, offset = 0): Promise<GuildAnnouncementRow[]> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`id\`, \`guild_id\` AS \`guildId\`, \`author_openid\` AS \`authorOpenid\`,
              \`author_name\` AS \`authorName\`, \`content\`, \`at_all\` AS \`atAll\`,
              DATE_FORMAT(\`created_at\`, '%Y-%m-%d %H:%i') AS \`createdAt\`
       FROM ${this.t('guild_announcements')} WHERE \`guild_id\` = ?
       ORDER BY \`id\` DESC
       LIMIT ${Math.max(1, Math.trunc(limit))} OFFSET ${Math.max(0, Math.trunc(offset))}`,
      [guildId],
    );
    return rows.map((row) => ({
      id: Number(row.id),
      guildId: Number(row.guildId),
      authorOpenid: String(row.authorOpenid ?? ''),
      authorName: String(row.authorName ?? ''),
      content: String(row.content ?? ''),
      atAll: Number(row.atAll ?? 0) === 1,
      createdAt: String(row.createdAt ?? ''),
    }));
  }

  async countGuildAnnouncements(guildId: number): Promise<number> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT COUNT(*) AS \`n\` FROM ${this.t('guild_announcements')} WHERE \`guild_id\` = ?`,
      [guildId],
    );
    return Number(rows[0]?.n ?? 0);
  }

  // ---- 公会战 ----

  private warColumns(): string {
    return [
      'w.`id`, w.`season_id` AS `seasonId`, w.`round`, w.`status`,',
      'w.`guild_a` AS `guildA`, w.`guild_b` AS `guildB`,',
      'w.`a_score` AS `aScore`, w.`b_score` AS `bScore`, w.`a_flags` AS `aFlags`, w.`b_flags` AS `bFlags`,',
      'w.`a_power` AS `aPower`, w.`b_power` AS `bPower`,',
      "DATE_FORMAT(w.`signup_until`, '%Y-%m-%d %H:%i:%s') AS `signupUntil`,",
      "DATE_FORMAT(w.`starts_at`, '%Y-%m-%d %H:%i:%s') AS `startsAt`,",
      "DATE_FORMAT(w.`ends_at`, '%Y-%m-%d %H:%i:%s') AS `endsAt`,",
      'w.`winner_id` AS `winnerId`, w.`mvp_openid` AS `mvpOpenid`, w.`mvp_name` AS `mvpName`, w.`note`,',
      "DATE_FORMAT(w.`created_at`, '%Y-%m-%d %H:%i:%s') AS `createdAt`,",
      "DATE_FORMAT(w.`settled_at`, '%Y-%m-%d %H:%i:%s') AS `settledAt`,",
      "COALESCE(a.`name`, '') AS `aName`, COALESCE(b.`name`, '') AS `bName`",
    ].join(' ');
  }

  private warFrom(): string {
    return `${this.t('guild_wars')} w
      LEFT JOIN ${this.t('guilds')} a ON a.\`id\` = w.\`guild_a\`
      LEFT JOIN ${this.t('guilds')} b ON b.\`id\` = w.\`guild_b\``;
  }

  private normalizeGuildWar(row: RowDataPacket): GuildWarRow {
    const status = String(row.status);
    const allowed: GuildWarStatus[] = ['signup', 'ready', 'live', 'settled', 'canceled', 'merged'];
    return {
      id: Number(row.id),
      seasonId: Number(row.seasonId),
      round: Number(row.round ?? 1),
      status: allowed.includes(status as GuildWarStatus) ? status as GuildWarStatus : 'canceled',
      guildA: Number(row.guildA),
      guildB: row.guildB === null || row.guildB === undefined ? null : Number(row.guildB),
      aScore: Number(row.aScore ?? 0),
      bScore: Number(row.bScore ?? 0),
      aFlags: Number(row.aFlags ?? 0),
      bFlags: Number(row.bFlags ?? 0),
      aPower: Number(row.aPower ?? 0),
      bPower: Number(row.bPower ?? 0),
      signupUntil: String(row.signupUntil ?? ''),
      startsAt: String(row.startsAt ?? ''),
      endsAt: String(row.endsAt ?? ''),
      winnerId: row.winnerId === null || row.winnerId === undefined ? null : Number(row.winnerId),
      mvpOpenid: String(row.mvpOpenid ?? ''),
      mvpName: String(row.mvpName ?? ''),
      note: String(row.note ?? ''),
      createdAt: String(row.createdAt ?? ''),
      settledAt: String(row.settledAt ?? ''),
      aName: String(row.aName ?? ''),
      bName: String(row.bName ?? ''),
    };
  }

  private normalizeSeason(row: RowDataPacket): GuildSeasonRow {
    return {
      id: Number(row.id),
      seq: Number(row.seq ?? 1),
      name: String(row.name ?? ''),
      status: String(row.status) === 'ended' ? 'ended' : 'active',
      startsAt: String(row.startsAt ?? ''),
      endsAt: String(row.endsAt ?? ''),
      createdAt: String(row.createdAt ?? ''),
    };
  }

  async getActiveGuildSeason(): Promise<GuildSeasonRow | null> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`id\`, \`seq\`, \`name\`, \`status\`,
              DATE_FORMAT(\`starts_at\`, '%Y-%m-%d %H:%i:%s') AS \`startsAt\`,
              DATE_FORMAT(\`ends_at\`, '%Y-%m-%d %H:%i:%s') AS \`endsAt\`,
              DATE_FORMAT(\`created_at\`, '%Y-%m-%d %H:%i:%s') AS \`createdAt\`
       FROM ${this.t('guild_seasons')} WHERE \`status\` = 'active' ORDER BY \`id\` DESC LIMIT 1`,
    );
    return rows[0] ? this.normalizeSeason(rows[0]) : null;
  }

  /** 赛季到期自动换新；没有任何赛季时补一个。 */
  async ensureGuildSeason(): Promise<GuildSeasonRow> {
    const active = await this.getActiveGuildSeason();
    if (active && new Date(active.endsAt.replace(' ', 'T')).getTime() > Date.now()) return active;
    return this.startGuildSeason();
  }

  /** 结束当前赛季、开下一赛季（管理后台可手动提前换季）。 */
  async startGuildSeason(name = ''): Promise<GuildSeasonRow> {
    const active = await this.getActiveGuildSeason();
    if (active) {
      await this.q(`UPDATE ${this.t('guild_seasons')} SET \`status\` = 'ended' WHERE \`id\` = ?`, [active.id]);
    }
    const seqRows = await this.q<RowDataPacket[]>(
      `SELECT COALESCE(MAX(\`seq\`), 0) + 1 AS \`next\` FROM ${this.t('guild_seasons')}`,
    );
    const seq = Math.max(1, Number(seqRows[0]?.next ?? 1));
    const title = name.trim().slice(0, 40) || `第${seq}赛季`;
    await this.q(
      `INSERT INTO ${this.t('guild_seasons')} (\`seq\`, \`name\`, \`status\`, \`starts_at\`, \`ends_at\`)
       VALUES (?, ?, 'active', NOW(3), DATE_ADD(NOW(3), INTERVAL ? DAY))`,
      [seq, title, SEASON_DAYS],
    );
    const created = await this.getActiveGuildSeason();
    if (!created) throw new Error('赛季创建失败');
    return created;
  }

  async listGuildSeasons(limit = 10): Promise<GuildSeasonRow[]> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`id\`, \`seq\`, \`name\`, \`status\`,
              DATE_FORMAT(\`starts_at\`, '%Y-%m-%d %H:%i:%s') AS \`startsAt\`,
              DATE_FORMAT(\`ends_at\`, '%Y-%m-%d %H:%i:%s') AS \`endsAt\`,
              DATE_FORMAT(\`created_at\`, '%Y-%m-%d %H:%i:%s') AS \`createdAt\`
       FROM ${this.t('guild_seasons')} ORDER BY \`id\` DESC LIMIT ${Math.max(1, Math.min(50, Math.trunc(limit)))}`,
    );
    return rows.map((row) => this.normalizeSeason(row));
  }

  async getGuildWar(id: number): Promise<GuildWarRow | null> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT ${this.warColumns()} FROM ${this.warFrom()} WHERE w.\`id\` = ? LIMIT 1`,
      [id],
    );
    return rows[0] ? this.normalizeGuildWar(rows[0]) : null;
  }

  /** 某个公会当前还在进行（报名 / 等待 / 开打）的战事。 */
  async getActiveGuildWar(guildId: number): Promise<GuildWarRow | null> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT ${this.warColumns()} FROM ${this.warFrom()}
       WHERE w.\`status\` IN ('signup', 'ready', 'live')
         AND (w.\`guild_a\` = ? OR w.\`guild_b\` = ?)
       ORDER BY w.\`id\` DESC LIMIT 1`,
      [guildId, guildId],
    );
    return rows[0] ? this.normalizeGuildWar(rows[0]) : null;
  }

  /** 发起战事：默认 24 小时报名；opponentId 有值就是约战（对方也要报名）。 */
  async openGuildWar(
    guildId: number,
    hours = SIGNUP_HOURS,
    opponentId = 0,
    note = '',
  ): Promise<{ ok: boolean; message: string; war?: GuildWarRow }> {
    const season = await this.ensureGuildSeason();
    const active = await this.getActiveGuildWar(guildId);
    if (active) {
      const target = active.guildA === guildId ? active.bName : active.aName;
      return {
        ok: false,
        message: target
          ? `「${active.aName || '本会'}」正在和「${target}」交战（${active.status === 'live' ? '进行中' : '报名中'}），打完再开`
          : '本会已经有一场战事在报名 / 等待匹配了',
      };
    }
    if (opponentId) {
      if (opponentId === guildId) return { ok: false, message: '不能约战自己' };
      const opponent = await this.getActiveGuildWar(opponentId);
      if (opponent) return { ok: false, message: `「${opponent.aName || '对方'}」正在别的战事里，换一个目标` };
    }
    const safeHours = Math.max(1, Math.min(168, Math.trunc(hours) || SIGNUP_HOURS));
    const seasonStart = new Date(season.startsAt.replace(' ', 'T')).getTime();
    const round = Math.max(1, Math.floor((Date.now() - seasonStart) / (7 * 24 * 3600_000)) + 1);
    const result = await this.q<ResultSetHeader>(
      `INSERT INTO ${this.t('guild_wars')}
       (\`season_id\`, \`round\`, \`status\`, \`guild_a\`, \`guild_b\`, \`signup_until\`, \`note\`)
       VALUES (?, ?, 'signup', ?, ?, DATE_ADD(NOW(3), INTERVAL ? HOUR), ?)`,
      [season.id, round, guildId, opponentId || null, safeHours, note.slice(0, 255)],
    );
    const warId = Number(result.insertId);
    await this.addGuildWarEvent(warId, guildId, '', 'start', 0, note || (opponentId ? '约战' : '发起战事'));
    return {
      ok: true,
      message: opponentId
        ? `约战已发出，双方 ${safeHours} 小时内都能报名，两边都有人就开打`
        : `战事已开启，${safeHours} 小时内报名，截止后自动匹配对手`,
      war: (await this.getGuildWar(warId)) ?? undefined,
    };
  }

  async addGuildWarEvent(
    warId: number,
    guildId: number,
    openid: string,
    kind: GuildWarEventRow['kind'],
    points = 0,
    note = '',
  ): Promise<void> {
    await this.q(
      `INSERT INTO ${this.t('guild_war_events')}
       (\`war_id\`, \`guild_id\`, \`user_openid\`, \`kind\`, \`points\`, \`note\`)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [warId, guildId, openid, kind, Math.trunc(points), note.slice(0, 255)],
    );
  }

  async signupGuildWar(
    warId: number,
    guildId: number,
    openid: string,
    displayName: string,
    lane: GuildWarLane = 'center',
  ): Promise<{ ok: boolean; message: string; starter?: boolean; lane?: GuildWarLane }> {
    const war = await this.getGuildWar(warId);
    if (!war || (war.guildA !== guildId && war.guildB !== guildId)) {
      return { ok: false, message: '这场战事跟本会无关' };
    }
    if (war.status !== 'signup') return { ok: false, message: '报名已经截止了' };
    if (new Date(war.signupUntil.replace(' ', 'T')).getTime() <= Date.now()) {
      return { ok: false, message: '报名已经截止了' };
    }
    const member = await this.getGuildMember(guildId, openid);
    if (!member) return { ok: false, message: '你不在这个公会里' };

    const exists = await this.q<RowDataPacket[]>(
      `SELECT \`is_starter\` AS \`starter\` FROM ${this.t('guild_war_players')}
       WHERE \`war_id\` = ? AND \`user_openid\` = ? LIMIT 1`,
      [warId, openid],
    );
    if (exists[0]) {
      await this.q(
        `UPDATE ${this.t('guild_war_players')}
         SET \`lane\` = ?, \`display_name\` = COALESCE(NULLIF(?, ''), \`display_name\`)
         WHERE \`war_id\` = ? AND \`user_openid\` = ?`,
        [lane, displayName.slice(0, 255), warId, openid],
      );
      return {
        ok: true,
        message: `你已在出战名单里（${laneLabel(lane)}），随时可以用 /公会战 换路 调整`,
        starter: Number(exists[0].starter) === 1,
        lane,
      };
    }

    const counts = await this.q<RowDataPacket[]>(
      `SELECT COUNT(*) AS \`total\`, COALESCE(SUM(\`is_starter\` = 1), 0) AS \`starters\`
       FROM ${this.t('guild_war_players')} WHERE \`war_id\` = ? AND \`guild_id\` = ?`,
      [warId, guildId],
    );
    const total = Number(counts[0]?.total ?? 0);
    const starters = Number(counts[0]?.starters ?? 0);
    if (total >= WAR_SIGNUPS) return { ok: false, message: `报名最多 ${WAR_SIGNUPS} 人，先让替补退一个` };
    const starter = starters < WAR_STARTERS;

    await this.q(
      `INSERT INTO ${this.t('guild_war_players')}
       (\`war_id\`, \`guild_id\`, \`user_openid\`, \`display_name\`, \`lane\`, \`power\`, \`is_starter\`)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [warId, guildId, openid, displayName.slice(0, 255), lane, Math.max(0, member.contribution), starter ? 1 : 0],
    );
    await this.addGuildWarEvent(warId, guildId, openid, 'signup', 0, `报名 · ${laneLabel(lane)}`);
    await this.refreshGuildWarPower(warId);
    return {
      ok: true,
      message: starter
        ? `报名成功，进首发（${laneLabel(lane)}）`
        : `报名成功，首发 ${WAR_STARTERS} 人已满，你先在替补席，有人退出会自动补上`,
      starter,
      lane,
    };
  }

  async cancelGuildWarSignup(warId: number, guildId: number, openid: string): Promise<boolean> {
    const result = await this.q<ResultSetHeader>(
      `DELETE FROM ${this.t('guild_war_players')}
       WHERE \`war_id\` = ? AND \`guild_id\` = ? AND \`user_openid\` = ?`,
      [warId, guildId, openid],
    );
    if (!result.affectedRows) return false;
    // 空出首发名额，按报名先后自动补一个替补
    const bench = await this.q<RowDataPacket[]>(
      `SELECT \`user_openid\` AS \`openid\` FROM ${this.t('guild_war_players')}
       WHERE \`war_id\` = ? AND \`guild_id\` = ? AND \`is_starter\` = 0
       ORDER BY \`signed_at\` ASC, \`user_openid\` ASC LIMIT 1`,
      [warId, guildId],
    );
    if (bench[0]) {
      await this.q(
        `UPDATE ${this.t('guild_war_players')} SET \`is_starter\` = 1
         WHERE \`war_id\` = ? AND \`user_openid\` = ?`,
        [warId, String(bench[0].openid)],
      );
      await this.addGuildWarEvent(warId, guildId, String(bench[0].openid), 'signup', 0, '替补补位');
    }
    await this.addGuildWarEvent(warId, guildId, openid, 'signup', 0, '取消报名');
    await this.refreshGuildWarPower(warId);
    return true;
  }

  async setGuildWarLane(
    warId: number,
    guildId: number,
    openid: string,
    lane: GuildWarLane,
  ): Promise<boolean> {
    const war = await this.getGuildWar(warId);
    if (!war || (war.status !== 'signup' && war.status !== 'live')) return false;
    const result = await this.q<ResultSetHeader>(
      `UPDATE ${this.t('guild_war_players')} SET \`lane\` = ?
       WHERE \`war_id\` = ? AND \`guild_id\` = ? AND \`user_openid\` = ?`,
      [lane, warId, guildId, openid],
    );
    if (!result.affectedRows) return false;
    await this.addGuildWarEvent(warId, guildId, openid, 'lane', 0, `换到 ${laneLabel(lane)}`);
    return true;
  }

  async getGuildWarPlayer(warId: number, openid: string): Promise<GuildWarPlayerRow | null> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`war_id\` AS \`warId\`, \`guild_id\` AS \`guildId\`, \`user_openid\` AS \`openid\`,
              \`display_name\` AS \`displayName\`, \`lane\`, \`power\`, \`score\`, \`is_starter\` AS \`isStarter\`,
              DATE_FORMAT(\`signed_at\`, '%Y-%m-%d %H:%i:%s') AS \`signedAt\`,
              DATE_FORMAT(\`updated_at\`, '%Y-%m-%d %H:%i:%s') AS \`updatedAt\`
       FROM ${this.t('guild_war_players')} WHERE \`war_id\` = ? AND \`user_openid\` = ? LIMIT 1`,
      [warId, openid],
    );
    return rows[0] ? this.normalizeWarPlayer(rows[0]) : null;
  }

  async listGuildWarPlayers(warId: number, guildId?: number): Promise<GuildWarPlayerRow[]> {
    const where = guildId ? ' AND `guild_id` = ?' : '';
    const params: Array<string | number> = guildId ? [warId, guildId] : [warId];
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`war_id\` AS \`warId\`, \`guild_id\` AS \`guildId\`, \`user_openid\` AS \`openid\`,
              \`display_name\` AS \`displayName\`, \`lane\`, \`power\`, \`score\`, \`is_starter\` AS \`isStarter\`,
              DATE_FORMAT(\`signed_at\`, '%Y-%m-%d %H:%i:%s') AS \`signedAt\`,
              DATE_FORMAT(\`updated_at\`, '%Y-%m-%d %H:%i:%s') AS \`updatedAt\`
       FROM ${this.t('guild_war_players')} WHERE \`war_id\` = ?${where}
       ORDER BY \`is_starter\` DESC, \`score\` DESC, \`signed_at\` ASC`,
      params,
    );
    return rows.map((row) => this.normalizeWarPlayer(row));
  }

  private normalizeWarPlayer(row: RowDataPacket): GuildWarPlayerRow {
    const lane = String(row.lane);
    return {
      warId: Number(row.warId),
      guildId: Number(row.guildId),
      openid: String(row.openid ?? ''),
      displayName: String(row.displayName ?? ''),
      lane: lane === 'vanguard' || lane === 'throne' ? lane : 'center',
      power: Number(row.power ?? 0),
      score: Number(row.score ?? 0),
      isStarter: Number(row.isStarter ?? 0) === 1,
      signedAt: String(row.signedAt ?? ''),
      updatedAt: String(row.updatedAt ?? ''),
    };
  }

  async getGuildWarLaneScores(warId: number): Promise<Array<{ guildId: number; lane: GuildWarLane; score: number }>> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`guild_id\` AS \`guildId\`, \`lane\`, COALESCE(SUM(\`score\`), 0) AS \`score\`
       FROM ${this.t('guild_war_players')}
       WHERE \`war_id\` = ? AND \`is_starter\` = 1
       GROUP BY \`guild_id\`, \`lane\``,
      [warId],
    );
    return rows.map((row) => {
      const lane = String(row.lane);
      return {
        guildId: Number(row.guildId),
        lane: (lane === 'vanguard' || lane === 'throne' ? lane : 'center') as GuildWarLane,
        score: Number(row.score ?? 0),
      };
    });
  }

  async getGuildWarFlags(warId: number): Promise<GuildWarFlagRow[]> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`war_id\` AS \`warId\`, \`lane\`, \`guild_id\` AS \`guildId\`,
              DATE_FORMAT(\`captured_at\`, '%Y-%m-%d %H:%i:%s') AS \`capturedAt\`
       FROM ${this.t('guild_war_flags')} WHERE \`war_id\` = ?`,
      [warId],
    );
    return rows.map((row) => {
      const lane = String(row.lane);
      return {
        warId: Number(row.warId),
        lane: (lane === 'vanguard' || lane === 'throne' ? lane : 'center') as GuildWarLane,
        guildId: Number(row.guildId),
        capturedAt: String(row.capturedAt ?? ''),
      };
    });
  }

  /** 这场战事一共多少条战报：战报按真实条数分页。 */
  async countGuildWarEvents(warId: number): Promise<number> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT COUNT(*) AS \`count\` FROM ${this.t('guild_war_events')} WHERE \`war_id\` = ?`, [warId],
    );
    return Number(rows[0]?.count ?? 0);
  }

  async listGuildWarEvents(warId: number, limit = 20, offset = 0): Promise<GuildWarEventRow[]> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT e.\`id\`, e.\`war_id\` AS \`warId\`, e.\`guild_id\` AS \`guildId\`,
              e.\`user_openid\` AS \`openid\`, COALESCE(p.\`display_name\`, '') AS \`name\`,
              e.\`kind\`, e.\`points\`, e.\`note\`,
              DATE_FORMAT(e.\`created_at\`, '%Y-%m-%d %H:%i') AS \`createdAt\`
       FROM ${this.t('guild_war_events')} e
       LEFT JOIN ${this.t('guild_war_players')} p
         ON p.\`war_id\` = e.\`war_id\` AND p.\`user_openid\` = e.\`user_openid\`
       WHERE e.\`war_id\` = ?
       ORDER BY e.\`id\` DESC
       LIMIT ${Math.max(1, Math.min(200, Math.trunc(limit)))} OFFSET ${Math.max(0, Math.trunc(offset))}`,
      [warId],
    );
    return rows.map((row) => ({
      id: Number(row.id),
      warId: Number(row.warId),
      guildId: Number(row.guildId),
      openid: String(row.openid ?? ''),
      name: String(row.name ?? ''),
      kind: String(row.kind) as GuildWarEventRow['kind'],
      points: Number(row.points ?? 0),
      note: String(row.note ?? ''),
      createdAt: String(row.createdAt ?? ''),
    }));
  }

  async listGuildWarHistory(guildId: number, limit = 10, offset = 0): Promise<GuildWarRow[]> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT ${this.warColumns()} FROM ${this.warFrom()}
       WHERE w.\`status\` IN ('settled', 'canceled')
         AND (w.\`guild_a\` = ? OR w.\`guild_b\` = ?)
       ORDER BY w.\`id\` DESC
       LIMIT ${Math.max(1, Math.min(50, Math.trunc(limit)))} OFFSET ${Math.max(0, Math.trunc(offset))}`,
      [guildId, guildId],
    );
    return rows.map((row) => this.normalizeGuildWar(row));
  }

  async getGuildWarStats(guildId: number, seasonId: number): Promise<GuildWarStatsRow> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT s.\`guild_id\` AS \`guildId\`, s.\`season_id\` AS \`seasonId\`, COALESCE(g.\`name\`, '') AS \`guildName\`,
              s.\`played\`, s.\`wins\`, s.\`losses\`, s.\`draws\`, s.\`points\`, s.\`streak\`, s.\`best_streak\` AS \`bestStreak\`,
              s.\`flags_for\` AS \`flagsFor\`, s.\`flags_against\` AS \`flagsAgainst\`,
              s.\`score_for\` AS \`scoreFor\`, s.\`score_against\` AS \`scoreAgainst\`, s.\`mvp_count\` AS \`mvpCount\`,
              DATE_FORMAT(s.\`updated_at\`, '%Y-%m-%d %H:%i:%s') AS \`updatedAt\`
       FROM ${this.t('guild_war_stats')} s
       LEFT JOIN ${this.t('guilds')} g ON g.\`id\` = s.\`guild_id\`
       WHERE s.\`guild_id\` = ? AND s.\`season_id\` = ? LIMIT 1`,
      [guildId, seasonId],
    );
    const row = rows[0];
    if (!row) {
      return {
        guildId, seasonId, guildName: '', played: 0, wins: 0, losses: 0, draws: 0, points: 0,
        streak: 0, bestStreak: 0, flagsFor: 0, flagsAgainst: 0, scoreFor: 0, scoreAgainst: 0,
        mvpCount: 0, updatedAt: '',
      };
    }
    return {
      guildId: Number(row.guildId),
      seasonId: Number(row.seasonId),
      guildName: String(row.guildName ?? ''),
      played: Number(row.played ?? 0),
      wins: Number(row.wins ?? 0),
      losses: Number(row.losses ?? 0),
      draws: Number(row.draws ?? 0),
      points: Number(row.points ?? 0),
      streak: Number(row.streak ?? 0),
      bestStreak: Number(row.bestStreak ?? 0),
      flagsFor: Number(row.flagsFor ?? 0),
      flagsAgainst: Number(row.flagsAgainst ?? 0),
      scoreFor: Number(row.scoreFor ?? 0),
      scoreAgainst: Number(row.scoreAgainst ?? 0),
      mvpCount: Number(row.mvpCount ?? 0),
      updatedAt: String(row.updatedAt ?? ''),
    };
  }

  async listGuildWarStats(seasonId: number, limit = 20): Promise<GuildWarStatsRow[]> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT s.\`guild_id\` AS \`guildId\`, s.\`season_id\` AS \`seasonId\`, g.\`name\` AS \`guildName\`,
              s.\`played\`, s.\`wins\`, s.\`losses\`, s.\`draws\`, s.\`points\`, s.\`streak\`, s.\`best_streak\` AS \`bestStreak\`,
              s.\`flags_for\` AS \`flagsFor\`, s.\`flags_against\` AS \`flagsAgainst\`,
              s.\`score_for\` AS \`scoreFor\`, s.\`score_against\` AS \`scoreAgainst\`, s.\`mvp_count\` AS \`mvpCount\`,
              DATE_FORMAT(s.\`updated_at\`, '%Y-%m-%d %H:%i:%s') AS \`updatedAt\`
       FROM ${this.t('guild_war_stats')} s
       JOIN ${this.t('guilds')} g ON g.\`id\` = s.\`guild_id\`
       WHERE s.\`season_id\` = ?
       ORDER BY s.\`points\` DESC, s.\`wins\` DESC, s.\`score_for\` DESC
       LIMIT ${Math.max(1, Math.min(5000, Math.trunc(limit)))}`,
      [seasonId],
    );
    return rows.map((row) => ({
      guildId: Number(row.guildId),
      seasonId: Number(row.seasonId),
      guildName: String(row.guildName ?? ''),
      played: Number(row.played ?? 0),
      wins: Number(row.wins ?? 0),
      losses: Number(row.losses ?? 0),
      draws: Number(row.draws ?? 0),
      points: Number(row.points ?? 0),
      streak: Number(row.streak ?? 0),
      bestStreak: Number(row.bestStreak ?? 0),
      flagsFor: Number(row.flagsFor ?? 0),
      flagsAgainst: Number(row.flagsAgainst ?? 0),
      scoreFor: Number(row.scoreFor ?? 0),
      scoreAgainst: Number(row.scoreAgainst ?? 0),
      mvpCount: Number(row.mvpCount ?? 0),
      updatedAt: String(row.updatedAt ?? ''),
    }));
  }

  async getGuildWarRank(guildId: number, seasonId: number): Promise<number> {
    const mine = await this.getGuildWarStats(guildId, seasonId);
    const rows = await this.q<RowDataPacket[]>(
      `SELECT COUNT(*) AS \`n\` FROM ${this.t('guild_war_stats')}
       WHERE \`season_id\` = ? AND (\`points\` > ? OR (\`points\` = ? AND \`wins\` > ?))`,
      [seasonId, mine.points, mine.points, mine.wins],
    );
    return Number(rows[0]?.n ?? 0) + 1;
  }

  async countGuildWars(): Promise<number> {
    const rows = await this.q<RowDataPacket[]>(`SELECT COUNT(*) AS \`n\` FROM ${this.t('guild_wars')}`);
    return Number(rows[0]?.n ?? 0);
  }

  async countLiveGuildWars(): Promise<number> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT COUNT(*) AS \`n\` FROM ${this.t('guild_wars')} WHERE \`status\` = 'live'`,
    );
    return Number(rows[0]?.n ?? 0);
  }

  private async refreshGuildWarPower(warId: number): Promise<void> {
    await this.q(
      `UPDATE ${this.t('guild_wars')} w SET
         w.\`a_power\` = (SELECT COALESCE(SUM(p.\`power\`), 0) FROM ${this.t('guild_war_players')} p
                          WHERE p.\`war_id\` = w.\`id\` AND p.\`guild_id\` = w.\`guild_a\` AND p.\`is_starter\` = 1),
         w.\`b_power\` = (SELECT COALESCE(SUM(p.\`power\`), 0) FROM ${this.t('guild_war_players')} p
                          WHERE p.\`war_id\` = w.\`id\` AND p.\`guild_id\` = w.\`guild_b\` AND p.\`is_starter\` = 1)
       WHERE w.\`id\` = ?`,
      [warId],
    );
  }

  /**
   * 战功入账（发言 / 捐献 / 军令 / 后台补录共用）。
   * 只算首发；入账后立刻检查三路有没有到 1000 分夺旗，三旗到手提前结算。
   */
  async addGuildWarScore(
    warId: number,
    openid: string,
    points: number,
    kind: 'chat' | 'donate' | 'mission' | 'manual',
    note = '',
  ): Promise<{ ok: boolean; message: string; points: number; lane: GuildWarLane; flagged: GuildWarLane[]; ended: boolean }> {
    const war = await this.getGuildWar(warId);
    if (!war || war.status !== 'live') {
      return { ok: false, message: '战事不在进行中', points: 0, lane: 'center', flagged: [], ended: false };
    }
    const player = await this.getGuildWarPlayer(warId, openid);
    if (!player) return { ok: false, message: 'TA 不在出战名单里', points: 0, lane: 'center', flagged: [], ended: false };
    if (!player.isStarter) return { ok: false, message: 'TA 在替补席，暂时不计战功', points: 0, lane: player.lane, flagged: [], ended: false };

    let amount = Math.max(0, Math.trunc(points));
    if (amount <= 0) return { ok: false, message: '战功必须是正数', points: 0, lane: player.lane, flagged: [], ended: false };

    if (kind === 'donate') {
      const rows = await this.q<RowDataPacket[]>(
        `SELECT COALESCE(SUM(\`points\`), 0) AS \`n\` FROM ${this.t('guild_war_events')}
         WHERE \`war_id\` = ? AND \`user_openid\` = ? AND \`kind\` = 'donate'`,
        [warId, openid],
      );
      const used = Number(rows[0]?.n ?? 0);
      amount = Math.min(amount, Math.max(0, WAR_DONATE_CAP - used));
      if (amount <= 0) {
        return { ok: false, message: `本场捐献战功已经到上限（${WAR_DONATE_CAP}）`, points: 0, lane: player.lane, flagged: [], ended: false };
      }
    }

    await this.q(
      `UPDATE ${this.t('guild_war_players')} SET \`score\` = \`score\` + ?
       WHERE \`war_id\` = ? AND \`user_openid\` = ?`,
      [amount, warId, openid],
    );
    await this.addGuildWarEvent(warId, player.guildId, openid, kind, amount, note);
    await this.refreshGuildWarScore(warId);
    const captured = await this.captureGuildWarFlags(warId);
    return {
      ok: true,
      message: '已入账',
      points: amount,
      lane: player.lane,
      flagged: captured.captured,
      ended: captured.ended,
    };
  }

  /** 把两边的总战功从选手表重算一遍，避免并发 / 补录后对不上。 */
  private async refreshGuildWarScore(warId: number): Promise<void> {
    await this.q(
      `UPDATE ${this.t('guild_wars')} w SET
         w.\`a_score\` = (SELECT COALESCE(SUM(p.\`score\`), 0) FROM ${this.t('guild_war_players')} p
                          WHERE p.\`war_id\` = w.\`id\` AND p.\`guild_id\` = w.\`guild_a\` AND p.\`is_starter\` = 1),
         w.\`b_score\` = (SELECT COALESCE(SUM(p.\`score\`), 0) FROM ${this.t('guild_war_players')} p
                          WHERE p.\`war_id\` = w.\`id\` AND p.\`guild_id\` = w.\`guild_b\` AND p.\`is_starter\` = 1)
       WHERE w.\`id\` = ?`,
      [warId],
    );
  }

  /** 检查三路据点：任一路先到 1000 且高于对手，立即夺旗；三旗到手提前结算。 */
  private async captureGuildWarFlags(warId: number): Promise<{ captured: GuildWarLane[]; ended: boolean }> {
    const war = await this.getGuildWar(warId);
    if (!war || war.status !== 'live' || !war.guildB) return { captured: [], ended: false };
    const [scores, flags] = await Promise.all([
      this.getGuildWarLaneScores(warId),
      this.getGuildWarFlags(warId),
    ]);
    const taken = new Set(flags.map((row) => row.lane));
    const captured: GuildWarLane[] = [];

    for (const def of LANES) {
      if (taken.has(def.key)) continue;
      const a = scores.find((row) => row.lane === def.key && row.guildId === war.guildA)?.score ?? 0;
      const b = scores.find((row) => row.lane === def.key && row.guildId === war.guildB)?.score ?? 0;
      let winner = 0;
      if (a >= LANE_TARGET && a > b) winner = war.guildA;
      else if (b >= LANE_TARGET && b > a) winner = war.guildB;
      if (!winner) continue;
      await this.q(
        `INSERT INTO ${this.t('guild_war_flags')} (\`war_id\`, \`lane\`, \`guild_id\`)
         VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE \`guild_id\` = \`guild_id\``,
        [warId, def.key, winner],
      );
      const guildName = winner === war.guildA ? war.aName : war.bName;
      await this.addGuildWarEvent(warId, winner, '', 'flag', 0,
        `${guildName || '公会'}夺下${def.name}（${a}:${b}）`);
      captured.push(def.key);
    }

    if (captured.length === 0) return { captured, ended: false };
    await this.refreshGuildWarFlagCounts(warId);
    const fresh = await this.getGuildWar(warId);
    if (fresh && fresh.aFlags + fresh.bFlags >= LANES.length) {
      await this.settleGuildWar(warId);
      return { captured, ended: true };
    }
    return { captured, ended: false };
  }

  private async refreshGuildWarFlagCounts(warId: number): Promise<void> {
    await this.q(
      `UPDATE ${this.t('guild_wars')} w SET
         w.\`a_flags\` = (SELECT COUNT(*) FROM ${this.t('guild_war_flags')} f
                         WHERE f.\`war_id\` = w.\`id\` AND f.\`guild_id\` = w.\`guild_a\`),
         w.\`b_flags\` = (SELECT COUNT(*) FROM ${this.t('guild_war_flags')} f
                         WHERE f.\`war_id\` = w.\`id\` AND f.\`guild_id\` = w.\`guild_b\`)
       WHERE w.\`id\` = ?`,
      [warId],
    );
  }

  /**
   * 结算：已夺的旗保留，没夺的按结束时战功高者补旗；旗多者胜，平旗比总战功。
   * bye=true 表示轮空（报名了没对手），按小胜发赛季积分，不发参与奖励。
   */
  async settleGuildWar(warId: number, bye = false): Promise<GuildWarRow | null> {
    const war = await this.getGuildWar(warId);
    if (!war) return null;
    if (war.status === 'settled' || war.status === 'canceled' || war.status === 'merged') return war;
    if (!bye && war.status !== 'live') return war;

    if (!bye && war.guildB) {
      const [scores, flags] = await Promise.all([
        this.getGuildWarLaneScores(warId),
        this.getGuildWarFlags(warId),
      ]);
      const taken = new Set(flags.map((row) => row.lane));
      for (const def of LANES) {
        if (taken.has(def.key)) continue;
        const a = scores.find((row) => row.lane === def.key && row.guildId === war.guildA)?.score ?? 0;
        const b = scores.find((row) => row.lane === def.key && row.guildId === war.guildB)?.score ?? 0;
        if (a === b) continue;
        const winner = a > b ? war.guildA : war.guildB;
        await this.q(
          `INSERT INTO ${this.t('guild_war_flags')} (\`war_id\`, \`lane\`, \`guild_id\`)
           VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE \`guild_id\` = \`guild_id\``,
          [warId, def.key, winner],
        );
        await this.addGuildWarEvent(warId, winner, '', 'flag', 0,
          `时间到，${winner === war.guildA ? war.aName : war.bName || '公会'}以 ${Math.max(a, b)}:${Math.min(a, b)} 拿下${def.name}`);
      }
      await this.refreshGuildWarFlagCounts(warId);
      await this.refreshGuildWarScore(warId);
    }

    const fresh = await this.getGuildWar(warId);
    if (!fresh) return null;
    const scoreA = fresh.aScore;
    const scoreB = fresh.bScore;
    let winner: number | null = 0;
    if (bye) winner = fresh.guildA;
    else if (!fresh.guildB) winner = fresh.guildA;
    else if (fresh.aFlags > fresh.bFlags) winner = fresh.guildA;
    else if (fresh.bFlags > fresh.aFlags) winner = fresh.guildB;
    else if (scoreA > scoreB) winner = fresh.guildA;
    else if (scoreB > scoreA) winner = fresh.guildB;
    else winner = 0;

    const mvpRows = fresh.guildB
      ? await this.q<RowDataPacket[]>(
        `SELECT \`user_openid\` AS \`openid\`, \`guild_id\` AS \`guildId\`, \`display_name\` AS \`name\`, \`score\`
         FROM ${this.t('guild_war_players')}
         WHERE \`war_id\` = ? AND \`is_starter\` = 1 AND \`score\` > 0
         ORDER BY \`score\` DESC, \`signed_at\` ASC LIMIT 1`,
        [warId],
      )
      : [];
    const mvpOpenid = String(mvpRows[0]?.openid ?? '');
    const mvpName = String(mvpRows[0]?.name ?? '');
    const mvpGuild = Number(mvpRows[0]?.guildId ?? 0);

    const resultText = bye
      ? '轮空（本站没有匹配到对手）'
      : winner === 0
        ? `平局 ${scoreA}:${scoreB}`
        : `${winner === fresh.guildA ? fresh.aName : fresh.bName || '对手'}胜 · 战旗 ${fresh.aFlags}:${fresh.bFlags} · 战功 ${scoreA}:${scoreB}`;

    await this.q(
      `UPDATE ${this.t('guild_wars')} SET
         \`status\` = 'settled', \`winner_id\` = ?, \`mvp_openid\` = ?, \`mvp_name\` = ?,
         \`a_score\` = ?, \`b_score\` = ?, \`settled_at\` = NOW(3),
         \`note\` = COALESCE(NULLIF(?, ''), \`note\`)
       WHERE \`id\` = ?`,
      [winner, mvpOpenid, mvpName, scoreA, scoreB, bye ? '轮空' : '', warId],
    );
    await this.addGuildWarEvent(warId, 0, '', 'settle', 0, resultText);
    if (mvpOpenid) {
      await this.addGuildWarEvent(warId, mvpGuild, mvpOpenid, 'mvp', 0,
        `MVP · ${mvpName || '某位群友'}（${Number(mvpRows[0]?.score ?? 0)} 战功）`);
    }

    if (fresh.guildB) {
      const resultA = bye ? 'bye' : winner === 0 ? 'draw' : winner === fresh.guildA ? 'win' : 'loss';
      const resultB = bye ? 'loss' : winner === 0 ? 'draw' : winner === fresh.guildB ? 'win' : 'loss';
      await this.applyGuildWarStats(fresh.guildA, fresh.seasonId, resultA,
        fresh.aFlags, fresh.bFlags, scoreA, scoreB, mvpGuild === fresh.guildA);
      await this.applyGuildWarStats(fresh.guildB, fresh.seasonId, resultB,
        fresh.bFlags, fresh.aFlags, scoreB, scoreA, mvpGuild === fresh.guildB);
    } else {
      await this.applyGuildWarStats(fresh.guildA, fresh.seasonId, bye ? 'bye' : 'win',
        fresh.aFlags, 0, scoreA, 0, false);
    }

    if (!bye) await this.rewardGuildWar(fresh, winner, mvpOpenid);
    return this.getGuildWar(warId);
  }

  /** 赛季战绩累加：胜场 + 积分（含连胜加成），负 / 平清零连胜。 */
  private async applyGuildWarStats(
    guildId: number,
    seasonId: number,
    result: 'win' | 'draw' | 'loss' | 'bye',
    flagsFor: number,
    flagsAgainst: number,
    scoreFor: number,
    scoreAgainst: number,
    mvp: boolean,
  ): Promise<void> {
    const prev = await this.getGuildWarStats(guildId, seasonId);
    const win = result === 'win' || result === 'bye';
    const draw = result === 'draw';
    const points = seasonPointsFor(result, prev.streak);
    const streak = win ? prev.streak + 1 : 0;
    const best = Math.max(prev.bestStreak, streak);
    await this.q(
      `INSERT INTO ${this.t('guild_war_stats')}
       (\`guild_id\`, \`season_id\`, \`played\`, \`wins\`, \`losses\`, \`draws\`, \`points\`,
        \`streak\`, \`best_streak\`, \`flags_for\`, \`flags_against\`, \`score_for\`, \`score_against\`, \`mvp_count\`)
       VALUES (?, ?, 1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         \`played\` = \`played\` + 1,
         \`wins\` = \`wins\` + VALUES(\`wins\`),
         \`losses\` = \`losses\` + VALUES(\`losses\`),
         \`draws\` = \`draws\` + VALUES(\`draws\`),
         \`points\` = \`points\` + VALUES(\`points\`),
         \`streak\` = VALUES(\`streak\`),
         \`best_streak\` = GREATEST(\`best_streak\`, VALUES(\`best_streak\`)),
         \`flags_for\` = \`flags_for\` + VALUES(\`flags_for\`),
         \`flags_against\` = \`flags_against\` + VALUES(\`flags_against\`),
         \`score_for\` = \`score_for\` + VALUES(\`score_for\`),
         \`score_against\` = \`score_against\` + VALUES(\`score_against\`),
         \`mvp_count\` = \`mvp_count\` + VALUES(\`mvp_count\`)`,
      [guildId, seasonId, win ? 1 : 0, result === 'loss' ? 1 : 0, draw ? 1 : 0,
        points, streak, best, flagsFor, flagsAgainst, scoreFor, scoreAgainst, mvp ? 1 : 0],
    );
  }

  /** 结算奖励：胜 120 / 平 80 / 负 50 签到积分，MVP 再 +100。 */
  private async rewardGuildWar(war: GuildWarRow, winner: number | null, mvpOpenid: string): Promise<void> {
    const players = await this.q<RowDataPacket[]>(
      `SELECT \`user_openid\` AS \`openid\`, \`guild_id\` AS \`guildId\`, \`display_name\` AS \`name\`
       FROM ${this.t('guild_war_players')} WHERE \`war_id\` = ? AND \`is_starter\` = 1`,
      [war.id],
    );
    let paid = 0;
    for (const row of players) {
      const openid = String(row.openid);
      if (!openid) continue;
      const guildId = Number(row.guildId);
      const result = winner === 0 ? 'draw' : winner === guildId ? 'win' : 'loss';
      const base = rewardFor(result);
      const extra = openid === mvpOpenid ? WAR_REWARD.mvp : 0;
      await this.addCheckinPoints(`group:${openid}`, String(row.name ?? ''), base + extra);
      paid += 1;
    }
    if (paid > 0) {
      await this.addGuildWarEvent(war.id, 0, '', 'reward', 0,
        `已给 ${paid} 位出战成员发放结算奖励${mvpOpenid ? '，MVP 额外 +100' : ''}`);
    }
  }

  /**
   * 推进所有战事：报名截止锁阵容 → 自动匹配 → 到期结算。
   * 由 /api 与面板调用时懒执行，另有 5 分钟一次的插件兜底，不依赖定时任务精度。
   */
  async tickGuildWars(): Promise<{ locked: number; matched: number; settled: number; canceled: number }> {
    await this.ensureGuildSeason();
    let locked = 0;
    let matched = 0;
    let settled = 0;
    let canceled = 0;

    const expired = await this.q<RowDataPacket[]>(
      `SELECT \`id\` FROM ${this.t('guild_wars')}
       WHERE \`status\` = 'signup' AND \`signup_until\` IS NOT NULL AND \`signup_until\` <= NOW(3)`,
    );
    for (const row of expired) {
      const war = await this.getGuildWar(Number(row.id));
      if (!war) continue;
      const aCount = await this.countWarStarters(war.id, war.guildA);
      const bCount = war.guildB ? await this.countWarStarters(war.id, war.guildB) : 0;

      if (war.guildB) {
        // 约战：双方都得出人，否则取消
        if (aCount > 0 && bCount > 0) {
          await this.startGuildWarLive(war.id);
          matched += 1;
        } else {
          await this.cancelGuildWar(war.id, aCount > 0 || bCount > 0 ? '约战有一方没人报名，取消' : '约战双方都没报名，取消');
          canceled += 1;
        }
        continue;
      }
      if (aCount === 0) {
        await this.cancelGuildWar(war.id, '报名截止时没人报名，自动取消');
        canceled += 1;
        continue;
      }
      await this.refreshGuildWarPower(war.id);
      await this.q(
        `UPDATE ${this.t('guild_wars')} SET \`status\` = 'ready', \`starts_at\` = NOW(3) WHERE \`id\` = ?`,
        [war.id],
      );
      await this.addGuildWarEvent(war.id, war.guildA, '', 'match', 0, '报名截止，等待匹配对手');
      locked += 1;
    }

    // 等待匹配的战事：战力接近的两两配对；落单超过宽限期算轮空
    const readyRows = await this.q<RowDataPacket[]>(
      `SELECT ${this.warColumns()} FROM ${this.warFrom()}
       WHERE w.\`status\` = 'ready' AND w.\`guild_b\` IS NULL
       ORDER BY w.\`a_power\` ASC, w.\`id\` ASC`,
    );
    const ready = readyRows.map((row) => this.normalizeGuildWar(row));
    const used = new Set<number>();
    for (let i = 0; i < ready.length; i += 1) {
      const a = ready[i]!;
      if (used.has(a.id)) continue;
      let best: GuildWarRow | null = null;
      let bestGap = Number.POSITIVE_INFINITY;
      for (let j = 0; j < ready.length; j += 1) {
        const b = ready[j]!;
        if (i === j || used.has(b.id) || b.guildA === a.guildA) continue;
        const gap = Math.abs(a.aPower - b.aPower);
        if (gap < bestGap) { best = b; bestGap = gap; }
      }
      if (best) {
        await this.startGuildWarMatch(a, best);
        used.add(a.id);
        used.add(best.id);
        matched += 1;
        continue;
      }
      const lockedAt = new Date(a.startsAt.replace(' ', 'T')).getTime();
      if (lockedAt && Date.now() - lockedAt >= READY_TIMEOUT_HOURS * 3600_000) {
        await this.settleGuildWar(a.id, true);
        settled += 1;
      }
    }

    const dueRows = await this.q<RowDataPacket[]>(
      `SELECT \`id\` FROM ${this.t('guild_wars')} WHERE \`status\` = 'live' AND \`ends_at\` <= NOW(3)`,
    );
    for (const row of dueRows) {
      const result = await this.settleGuildWar(Number(row.id));
      if (result?.status === 'settled') settled += 1;
    }
    return { locked, matched, settled, canceled };
  }

  private async countWarStarters(warId: number, guildId: number): Promise<number> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT COUNT(*) AS \`n\` FROM ${this.t('guild_war_players')}
       WHERE \`war_id\` = ? AND \`guild_id\` = ? AND \`is_starter\` = 1`,
      [warId, guildId],
    );
    return Number(rows[0]?.n ?? 0);
  }

  private async startGuildWarLive(warId: number): Promise<void> {
    await this.refreshGuildWarPower(warId);
    await this.q(
      `UPDATE ${this.t('guild_wars')} SET \`status\` = 'live', \`starts_at\` = NOW(3),
         \`ends_at\` = DATE_ADD(NOW(3), INTERVAL ? HOUR), \`signup_until\` = NULL
       WHERE \`id\` = ?`,
      [LIVE_HOURS, warId],
    );
    const war = await this.getGuildWar(warId);
    await this.addGuildWarEvent(warId, 0, '', 'match', 0,
      `对战开始：${war?.aName || '?'} vs ${war?.bName || '?'}，${LIVE_HOURS} 小时内分胜负`);
  }

  /** 把 B 的报名表并进 A，A 变成正式对战，B 标记已并入。 */
  private async startGuildWarMatch(a: GuildWarRow, b: GuildWarRow): Promise<void> {
    const players = this.t('guild_war_players');
    await this.q(
      `INSERT INTO ${players}
       (\`war_id\`, \`guild_id\`, \`user_openid\`, \`display_name\`, \`lane\`, \`power\`, \`score\`, \`is_starter\`, \`signed_at\`)
       SELECT ?, \`guild_id\`, \`user_openid\`, \`display_name\`, \`lane\`, \`power\`, \`score\`, \`is_starter\`, \`signed_at\`
       FROM ${players} WHERE \`war_id\` = ?
       ON DUPLICATE KEY UPDATE \`display_name\` = VALUES(\`display_name\`), \`score\` = VALUES(\`score\`)`,
      [a.id, b.id],
    );
    await this.q(
      `UPDATE ${this.t('guild_wars')} SET
         \`guild_b\` = ?, \`status\` = 'live', \`b_power\` = ?,
         \`starts_at\` = NOW(3), \`ends_at\` = DATE_ADD(NOW(3), INTERVAL ? HOUR), \`signup_until\` = NULL
       WHERE \`id\` = ?`,
      [b.guildA, b.aPower, LIVE_HOURS, a.id],
    );
    await this.q(
      `UPDATE ${this.t('guild_wars')} SET \`status\` = 'merged',
         \`note\` = CONCAT('并入 #', ?), \`settled_at\` = NOW(3) WHERE \`id\` = ?`,
      [a.id, b.id],
    );
    await this.refreshGuildWarPower(a.id);
    await this.addGuildWarEvent(a.id, 0, '', 'match', 0,
      `配对成功：${a.aName || '公会 A'} vs ${b.aName || '公会 B'}，战力 ${a.aPower}:${b.aPower}`);
    await this.addGuildWarEvent(b.id, b.guildA, '', 'cancel', 0, `已并入 #${a.id}`);
  }

  private async cancelGuildWar(warId: number, note: string): Promise<void> {
    await this.q(
      `UPDATE ${this.t('guild_wars')} SET \`status\` = 'canceled', \`note\` = ?, \`settled_at\` = NOW(3)
       WHERE \`id\` = ?`,
      [note.slice(0, 255), warId],
    );
    await this.addGuildWarEvent(warId, 0, '', 'cancel', 0, note);
  }

  /** 立即把报名中的战事推进到匹配（后台按钮 / 测试用）。 */
  async forceMatchGuildWars(): Promise<{ locked: number; matched: number; settled: number; canceled: number }> {
    await this.q(
      `UPDATE ${this.t('guild_wars')} SET \`signup_until\` = NOW(3)
       WHERE \`status\` = 'signup' AND (\`guild_b\` IS NULL)`,
    );
    return this.tickGuildWars();
  }

  async challengeGuildWar(
    guildId: number,
    targetName: string,
  ): Promise<{ ok: boolean; message: string; war?: GuildWarRow }> {
    const target = await this.getGuildByName(targetName);
    if (!target) return { ok: false, message: `没有叫「${targetName}」的公会` };
    if (target.id === guildId) return { ok: false, message: '不能约战自己' };
    return this.openGuildWar(guildId, CHALLENGE_SIGNUP_HOURS, target.id, '约战');
  }

  async rejectGuildWarChallenge(guildId: number): Promise<boolean> {
    const active = await this.getActiveGuildWar(guildId);
    if (!active || active.status !== 'signup' || active.guildB !== guildId) return false;
    await this.cancelGuildWar(active.id, `「${active.bName || '对方'}」拒绝了约战`);
    return true;
  }

  /** 公会群发言顺带记战功：只对正在进行、且本人在首发名单里的战事生效。 */
  async addGuildWarChatScores(
    entries: Array<{ openid: string; points: number; name?: string }>,
  ): Promise<number> {
    let touched = 0;
    for (const entry of entries) {
      const points = Math.max(0, Math.trunc(entry.points));
      if (!points) continue;
      const rows = await this.q<RowDataPacket[]>(
        `SELECT w.\`id\` AS \`warId\`, p.\`lane\`, p.\`is_starter\` AS \`starter\`
         FROM ${this.t('guild_war_players')} p
         JOIN ${this.t('guild_wars')} w ON w.\`id\` = p.\`war_id\`
         WHERE p.\`user_openid\` = ? AND w.\`status\` = 'live'
           AND p.\`guild_id\` IN (w.\`guild_a\`, w.\`guild_b\`)
         ORDER BY w.\`id\` DESC LIMIT 1`,
        [entry.openid],
      );
      if (!rows[0] || Number(rows[0].starter) !== 1) continue;
      if (entry.name) {
        await this.q(
          `UPDATE ${this.t('guild_war_players')} SET \`display_name\` = ?
           WHERE \`war_id\` = ? AND \`user_openid\` = ?`,
          [entry.name.slice(0, 255), Number(rows[0].warId), entry.openid],
        );
      }
      const result = await this.addGuildWarScore(
        Number(rows[0].warId), entry.openid, points * WAR_CHAT_POINTS, 'chat', '群发言',
      );
      if (result.ok) touched += result.points;
    }
    return touched;
  }

  /** /公会 捐献 时同步转战功（1 积分 = 2 战功，单场每人上限 1000）。 */
  async addGuildWarDonation(
    guildId: number,
    openid: string,
    donated: number,
  ): Promise<{ points: number; lane: GuildWarLane; ended: boolean }> {
    const war = await this.getActiveGuildWar(guildId);
    if (!war || war.status !== 'live') return { points: 0, lane: 'center', ended: false };
    const result = await this.addGuildWarScore(
      war.id, openid, Math.max(0, Math.trunc(donated)) * WAR_DONATE_RATE, 'donate', `捐献 ${donated}`,
    );
    return { points: result.points, lane: result.lane, ended: result.ended };
  }

  /** 今日军令进度：签到 / 发言 / 捐献三条，领取状态同一天只算一次。 */
  async getGuildWarDaily(
    warId: number,
    openid: string,
    checkinDone: boolean,
  ): Promise<{ starter: boolean; tasks: GuildWarMission[] }> {
    const player = await this.getGuildWarPlayer(warId, openid);
    const [chatRows, donateRows, missionRows] = await Promise.all([
      this.q<RowDataPacket[]>(
        `SELECT COALESCE(SUM(\`points\`), 0) AS \`n\` FROM ${this.t('guild_war_events')}
         WHERE \`war_id\` = ? AND \`user_openid\` = ? AND \`kind\` = 'chat' AND DATE(\`created_at\`) = CURDATE()`,
        [warId, openid],
      ),
      this.q<RowDataPacket[]>(
        `SELECT COALESCE(SUM(\`points\`), 0) AS \`n\` FROM ${this.t('guild_war_events')}
         WHERE \`war_id\` = ? AND \`user_openid\` = ? AND \`kind\` = 'donate' AND DATE(\`created_at\`) = CURDATE()`,
        [warId, openid],
      ),
      this.q<RowDataPacket[]>(
        `SELECT \`note\` FROM ${this.t('guild_war_events')}
         WHERE \`war_id\` = ? AND \`user_openid\` = ? AND \`kind\` = 'mission' AND DATE(\`created_at\`) = CURDATE()`,
        [warId, openid],
      ),
    ]);
    const chat = Number(chatRows[0]?.n ?? 0);
    const donate = Math.floor(Number(donateRows[0]?.n ?? 0) / WAR_DONATE_RATE);
    const claimed = new Set(missionRows.map((row) => String(row.note)));
    const tasks: GuildWarMission[] = GUILD_WAR_MISSIONS.map((def) => {
      const progress = def.code === 'checkin' ? (checkinDone ? 1 : 0)
        : def.code === 'chat' ? chat : donate;
      return {
        code: def.code,
        name: def.name,
        desc: def.desc,
        progress: Math.min(progress, def.target),
        target: def.target,
        reward: def.reward,
        done: progress >= def.target,
        claimed: claimed.has(def.code),
      };
    });
    return { starter: Boolean(player?.isStarter), tasks };
  }

  /** 领取军令战功：达成才给，领过不再给。 */
  async claimGuildWarMission(
    warId: number,
    openid: string,
    code: string,
    checkinDone: boolean,
  ): Promise<{ ok: boolean; message: string; reward: number }> {
    const daily = await this.getGuildWarDaily(warId, openid, checkinDone);
    const task = daily.tasks.find((item) => item.code === code);
    if (!task) return { ok: false, message: '没有这条军令', reward: 0 };
    if (task.claimed) return { ok: false, message: '今天这条军令已经领过了', reward: 0 };
    if (!task.done) {
      return { ok: false, message: `还没完成：${task.progress}/${task.target}`, reward: 0 };
    }
    const result = await this.addGuildWarScore(warId, openid, task.reward, 'mission', code);
    if (!result.ok) return { ok: false, message: result.message, reward: 0 };
    return {
      ok: true,
      message: `军令「${task.name}」完成，战功 +${task.reward}${result.ended ? '，三路战旗已定，战事提前结束' : ''}`,
      reward: task.reward,
    };
  }

  async addGuildRequest(
    guildId: number,
    openid: string,
    displayName: string,
  ): Promise<{ ok: boolean; message: string }> {
    try {
      await this.q(
        `INSERT INTO ${this.t('guild_requests')} (\`guild_id\`, \`user_openid\`, \`display_name\`)
         VALUES (?, ?, ?)`,
        [guildId, openid, displayName.slice(0, 255)],
      );
    } catch (error) {
      if ((error as { code?: string }).code === 'ER_DUP_ENTRY') {
        return { ok: false, message: '你已经申请过了，等会长或副会长审批' };
      }
      throw error;
    }
    return { ok: true, message: '申请已提交，等会长或副会长审批' };
  }

  async listGuildRequests(guildId: number, limit = 15): Promise<GuildRequestRow[]> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`guild_id\` AS \`guildId\`, \`user_openid\` AS \`openid\`, \`display_name\` AS \`displayName\`,
              DATE_FORMAT(\`created_at\`, '%Y-%m-%d %H:%i:%s') AS \`createdAt\`
       FROM ${this.t('guild_requests')} WHERE \`guild_id\` = ?
       ORDER BY \`id\` ASC LIMIT ${Math.max(1, Math.trunc(limit))}`,
      [guildId],
    );
    return rows.map((row) => ({
      guildId: Number(row.guildId),
      openid: String(row.openid ?? ''),
      displayName: String(row.displayName ?? ''),
      createdAt: String(row.createdAt ?? ''),
    }));
  }

  async countGuildRequests(guildId: number): Promise<number> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT COUNT(*) AS \`n\` FROM ${this.t('guild_requests')} WHERE \`guild_id\` = ?`,
      [guildId],
    );
    return Number(rows[0]?.n ?? 0);
  }

  async removeGuildRequest(guildId: number, openid: string): Promise<number> {
    const result = await this.q<ResultSetHeader>(
      `DELETE FROM ${this.t('guild_requests')} WHERE \`guild_id\` = ? AND \`user_openid\` = ?`,
      [guildId, openid],
    );
    return result.affectedRows;
  }

  /** 捐献积分：贡献 = 发言 + 捐献，两边一起加。 */
  async addGuildDonation(guildId: number, openid: string, points: number): Promise<number> {
    await this.q(
      `UPDATE ${this.t('guild_members')}
       SET \`donated_points\` = \`donated_points\` + ?, \`contribution\` = \`contribution\` + ?,
           \`last_active\` = NOW(3)
       WHERE \`guild_id\` = ? AND \`user_openid\` = ?`,
      [points, points, guildId, openid],
    );
    const member = await this.getGuildMember(guildId, openid);
    return member?.contribution ?? 0;
  }

  /**
   * 群发言累计贡献：插件把一段时间内的发言攒成一批再写，避免每条消息一次 UPDATE。
   * 顺便刷新群名片，成员列表里能显示最新昵称。
   */
  async addGuildChatPoints(entries: Array<{ openid: string; points: number; name?: string }>): Promise<number> {
    let touched = 0;
    for (const entry of entries) {
      const points = Math.max(0, Math.trunc(entry.points));
      if (points === 0) continue;
      const name = (entry.name ?? '').slice(0, 255);
      const result = await this.q<ResultSetHeader>(
        `UPDATE ${this.t('guild_members')}
         SET \`chat_points\` = \`chat_points\` + ?, \`contribution\` = \`contribution\` + ?,
             \`last_active\` = NOW(3), \`display_name\` = COALESCE(NULLIF(?, ''), \`display_name\`)
         WHERE \`user_openid\` = ?`,
        [points, points, name, entry.openid],
      );
      touched += result.affectedRows;
    }
    return touched;
  }

  /** 公会成员绑定的游戏 ID（Java 优先），成员列表显示用。 */
  async getGuildPlayerNames(openids: string[]): Promise<Map<string, string>> {
    const map = new Map<string, string>();
    if (openids.length === 0) return map;
    const placeholders = openids.map(() => '?').join(', ');
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`qq_openid\` AS \`openid\`, \`platform\`, \`player_name\` AS \`playerName\`
       FROM ${this.t('mc_bindings')}
       WHERE \`qq_openid\` IN (${placeholders})
       ORDER BY FIELD(\`platform\`, 'java', 'bedrock')`,
      openids,
    );
    for (const row of rows) {
      const openid = String(row.openid);
      if (!map.has(openid)) map.set(openid, String(row.playerName));
    }
    return map;
  }

  async counts(): Promise<Record<string, number>> {
    const names = ['checkins', 'countdowns', 'logs', 'messages', 'members', 'member_names', 'member_groups', 'groups', 'command_usage', 'mc_bindings', 'mc_quota', 'group_config', 'send_targets', 'events', 'custom_commands', 'ai_sessions', 'ai_logs', 'mod_settings', 'mod_violations', 'mutes', 'schedules', 'activities', 'activity_signups', 'activity_templates', 'greeting_images', 'game_stats', 'feeds', 'member_profiles', 'gacha_logs', 'guilds', 'guild_members', 'guild_requests', 'guild_announcements', 'guild_wars', 'settings', 'meta', 'favor_bot', 'favor_pairs', 'favor_logs', 'achievements', 'race_bets', 'wheel_logs', 'bombs', 'votes', 'vote_ballots', 'pets', 'bonds', 'love_saves', 'soup_games'];
    const output: Record<string, number> = {};
    for (const name of names) {
      const rows = await this.q<RowDataPacket[]>(`SELECT COUNT(*) AS \`n\` FROM ${this.t(name)}`);
      output[name] = Number(rows[0]?.n ?? 0);
    }
    return output;
  }

  async close(): Promise<void> {
    await this.pool.end();
  }
}

/** 数据库未启用时的空实现，保证调用方无需判空。 */
export class NullDatabase {
  readonly persistent = false;
  async init(): Promise<number> { return 0; }
  async getCheckin(): Promise<CheckinRow | null> { return null; }
  async getCheckins(): Promise<CheckinRow[]> { return []; }
  async countCheckins(): Promise<number> { return 0; }
  async spendCheckinPoints(): Promise<boolean> { return false; }
  async addCheckinPoints(): Promise<number> { return 0; }
  async checkin(): Promise<string> { return '数据库未启用'; }
  async resetCheckins(): Promise<void> {}
  async getBotFavor(): Promise<FavorBotRow | null> { return null; }
  async addBotFavor(): Promise<{ added: number; score: number; todayScore: number }> {
    return { added: 0, score: 0, todayScore: 0 };
  }
  async getBotFavorLimit(): Promise<{ hourTotal: number; sinceReasonSec: number | null }> {
    return { hourTotal: 0, sinceReasonSec: null };
  }
  async getLastFavorGiftAgo(): Promise<number | null> { return null; }
  async listBotFavors(): Promise<FavorBotRow[]> { return []; }
  async countBotFavors(): Promise<number> { return 0; }
  async getFavorPair(): Promise<FavorPairRow | null> { return null; }
  async addFavorPair(): Promise<{ added: number; score: number; totalGiven: number; lastDate: string }> {
    return { added: 0, score: 0, totalGiven: 0, lastDate: '' };
  }
  async countUserFavorGifts(): Promise<number> { return 0; }
  async insertFavorLog(): Promise<void> {}
  async queryFavorLogs(): Promise<Paged<FavorLogRow>> { return { rows: [], total: 0 }; }
  async listFavorPairs(): Promise<FavorPairRow[]> { return []; }
  async countFavorPairs(): Promise<number> { return 0; }
  async listFavorReceived(): Promise<FavorReceivedRow[]> { return []; }
  async countFavorReceived(): Promise<number> { return 0; }
  async getFavorReceivedOf(): Promise<{ received: number; givers: number }> { return { received: 0, givers: 0 }; }
  async favorStats(): Promise<{
    botUsers: number; botScore: number; pairCount: number; pairScore: number; todayCount: number; totalLogs: number;
  }> {
    return { botUsers: 0, botScore: 0, pairCount: 0, pairScore: 0, todayCount: 0, totalLogs: 0 };
  }
  async listAchievements(): Promise<AchievementRow[]> { return []; }
  async unlockAchievement(): Promise<boolean> { return false; }
  async countRaceWins(): Promise<number> { return 0; }
  async countWheelSpins(): Promise<number> { return 0; }
  async countWheelToday(): Promise<number> { return 0; }
  async insertWheelLog(): Promise<void> {}
  async getRaceBetOf(): Promise<RaceBetRow | null> { return null; }
  async addRaceBet(): Promise<number> { return 0; }
  async listRaceBets(): Promise<RaceBetRow[]> { return []; }
  async listUnsettledRaceBets(): Promise<RaceBetRow[]> { return []; }
  async settleRaceBet(): Promise<void> {}
  async getBomb(): Promise<BombRow | null> { return null; }
  async saveBomb(): Promise<void> {}
  async updateBombRange(): Promise<void> {}
  async closeBomb(): Promise<void> {}
  async createVote(): Promise<number> { return 0; }
  async getVote(): Promise<VoteRow | null> { return null; }
  async listVotes(): Promise<VoteRow[]> { return []; }
  async castVote(): Promise<void> {}
  async listBallots(): Promise<VoteBallotRow[]> { return []; }
  async closeVote(): Promise<void> {}
  async getPet(): Promise<PetRow | null> { return null; }
  async ensurePet(): Promise<PetRow> {
    return { groupOpenid: '', name: '', exp: 0, feeds: 0, lastFedBy: '', lastFedAt: null, createdAt: '' };
  }
  async feedPet(): Promise<PetRow> {
    return { groupOpenid: '', name: '', exp: 0, feeds: 0, lastFedBy: '', lastFedAt: null, createdAt: '' };
  }
  async renamePet(): Promise<void> {}
  async getPetFeedAgo(): Promise<number | null> { return null; }
  async getBondBetween(): Promise<BondRow | null> { return null; }
  async listBondsOf(): Promise<BondRow[]> { return []; }
  async getLoveSave(): Promise<LoveSaveRow | null> { return null; }
  async listLoveSaves(): Promise<LoveSaveRow[]> { return []; }
  async saveLoveSave(): Promise<boolean> { return false; }
  async deleteLoveSave(): Promise<number> { return 0; }
  async getSoupGame(): Promise<SoupGameRow | null> { return null; }
  async getActiveSoup(): Promise<SoupGameRow | null> { return null; }
  async startSoupGame(): Promise<number> { return 0; }
  async bumpSoupProgress(): Promise<void> {}
  async finishSoupGame(): Promise<void> {}
  async listRecentSoupIds(): Promise<number[]> { return []; }
  async querySoupGames(): Promise<Paged<SoupGameRow>> { return { rows: [], total: 0 }; }
  async soupStats(): Promise<{ total: number; playing: number; solved: number; revealed: number; todayTotal: number; todaySolved: number }> {
    return { total: 0, playing: 0, solved: 0, revealed: 0, todayTotal: 0, todaySolved: 0 };
  }
  async funOverviewStats(): Promise<{
    unlocked: number; achievers: number; raceBetsToday: number; raceStakeToday: number; raceUnsettledToday: number;
    raceWonToday: number; wheelToday: number; wheelTotal: number; openVotes: number; totalVotes: number;
    ballots: number; pets: number; bonds: number; activeBombs: number;
  }> {
    return {
      unlocked: 0, achievers: 0, raceBetsToday: 0, raceStakeToday: 0, raceUnsettledToday: 0, raceWonToday: 0,
      wheelToday: 0, wheelTotal: 0, openVotes: 0, totalVotes: 0, ballots: 0, pets: 0, bonds: 0, activeBombs: 0,
    };
  }
  async achievementUnlockCounts(): Promise<Array<{ code: string; count: number }>> { return []; }
  async listWheelLogs(): Promise<Array<{ id: number; openid: string; name: string; prize: string; delta: number; day: string; createdAt: string }>> { return []; }
  async listRecentVotes(): Promise<VoteRow[]> { return []; }
  async listAllPets(): Promise<PetRow[]> { return []; }
  async listRecentBonds(): Promise<BondRow[]> { return []; }
  async listActiveBombs(): Promise<BombRow[]> { return []; }
  async createBond(): Promise<boolean> { return false; }
  async removeBond(): Promise<number> { return 0; }
  async weekReportStats(): Promise<{
    total: number; chars: number;
    hours: Array<{ hour: number; count: number }>;
    days: Array<{ day: string; count: number }>;
    commands: Array<{ command: string; count: number }>;
  }> {
    return { total: 0, chars: 0, hours: [], days: [], commands: [] };
  }
  async getCountdowns(): Promise<CountdownRow[]> { return []; }
  async addCountdown(): Promise<void> {}
  async deleteCountdown(): Promise<number> { return 0; }
  async resetCountdowns(): Promise<void> {}
  async insertLog(): Promise<void> {}
  async getLogs(): Promise<LogEntry[]> { return []; }
  async queryLogs(): Promise<Paged<LogEntry>> { return { rows: [], total: 0 }; }
  async clearLogs(): Promise<void> {}
  async insertMessage(): Promise<void> {}
  async insertServerMessage(): Promise<void> {}
  async getMessageAttachments(): Promise<string> { return ''; }
  async updateMessageAttachments(): Promise<void> {}
  async upsertMember(): Promise<void> {}
  async recordCommand(): Promise<void> {}
  async getMessages(): Promise<MessageRow[]> { return []; }
  async queryMessages(): Promise<Paged<MessageRow>> { return { rows: [], total: 0 }; }
  async searchMessages(): Promise<MessageRow[]> { return []; }
  async getMembers(): Promise<MemberRow[]> { return []; }
  async searchMemberPicks(): Promise<MemberPickRow[]> { return []; }
  async countMemberPicks(): Promise<number> { return 0; }
  async ensureMembers(): Promise<number> { return 0; }
  async getLatestGroupOpenid(): Promise<string> { return ''; }
  async getGroups(): Promise<GroupRow[]> { return []; }
  async saveGroupName(): Promise<void> {}
  async getMemberGroups(): Promise<MemberGroupRow[]> { return []; }
  async getMemberStatusStats(): Promise<{ total: number; active: number; left: number; kicked: number; c2cOnly: number }> {
    return { total: 0, active: 0, left: 0, kicked: 0, c2cOnly: 0 };
  }
  async markMemberJoined(): Promise<void> {}
  async markMemberLeft(): Promise<boolean> { return false; }
  async markMissingMembers(): Promise<number> { return 0; }
  async markMembersKicked(): Promise<number> { return 0; }
  async recordMemberChange(): Promise<boolean> { return false; }
  async recordMemberChanges(): Promise<number> { return 0; }
  async getMemberChanges(): Promise<MemberChangeRow[]> { return []; }
  async listGroupMemberProfiles(): Promise<MemberGroupProfileRow[]> { return []; }
  async importQunMembers(input: {
    groupOpenid: string;
    groupCode?: string;
    rows: QunMemberRow[];
    dryRun?: boolean;
    markLeft?: boolean;
  }): Promise<QunImportResult> {
    return {
      groupOpenid: input.groupOpenid,
      groupCode: input.groupCode ?? '',
      fetched: (input.rows ?? []).length,
      added: 0, updated: 0, claimed: 0, rejoined: 0, left: 0,
      samples: [], dryRun: !!input.dryRun,
    };
  }
  async setGroupCode(): Promise<void> {}
  async getMember(): Promise<MemberRow | null> { return null; }
  async saveMemberProfile(openid: string, scene: string): Promise<MemberProfileRow> {
    return { openid, scene, note: '', tagsJson: '[]', favorite: false, updatedAt: '' };
  }
  async getMemberMessages(): Promise<MessageRow[]> { return []; }
  async getMemberNames(): Promise<MemberNameRow[]> { return []; }
  async getMemberDetail(openid: string, scene = ''): Promise<MemberDetail> {
    return {
      member: null,
      profile: { openid, scene, note: '', tagsJson: '[]', favorite: false, updatedAt: '' },
      level: 1, levelName: '潜水', exp: 0, expCurrent: 0, expNext: 10,
      activity: [], weekMessages: 0, monthMessages: 0, activeDays: 0,
      checkin: null, checkinRank: 0, commands: [], bindings: [], violations: [], events: [],
      gameStats: {}, recentMessages: [], nameHistory: [], groups: [], changes: [],
    };
  }
  async getCommandUsage(): Promise<CommandUsageRow[]> { return []; }
  async getMcQuota(qqOpenid: string): Promise<McQuotaRow> {
    return { qqOpenid, javaLimit: 1, bedrockLimit: 1, note: '', updatedAt: '' };
  }
  async getMcQuotas(): Promise<McQuotaRow[]> { return []; }
  async setMcQuota(): Promise<void> {}
  async getMcBindings(): Promise<McBindingRow[]> { return []; }
  async getMcBindingByPlayer(): Promise<McBindingRow | null> { return null; }
  async addMcBinding(): Promise<McBindResult> { return { ok: false, message: '数据库未启用' }; }
  async removeMcBinding(): Promise<number> { return 0; }
  async removeMcBindingById(): Promise<number> { return 0; }
  async getGroupConfig(): Promise<GroupConfigRow | null> { return null; }
  async setGroupConfig(): Promise<GroupConfigRow> {
    return {
      groupOpenid: '', welcomeEnabled: true, welcomeText: '', note: '',
      chatEnabled: null, updatedAt: '',
    };
  }
  async getSendTargets(): Promise<SendTargetRow[]> { return []; }
  async saveSendTarget(scene: Scene, openid: string, label = ''): Promise<SendTargetRow> {
    return { id: 0, scene, openid, label, useCount: 0, lastUsedAt: '', createdAt: '' };
  }
  async deleteSendTarget(): Promise<number> { return 0; }
  async touchSendTarget(): Promise<void> {}
  async insertEvent(): Promise<void> {}
  async getEvents(): Promise<EventRow[]> { return []; }
  async queryEvents(): Promise<Paged<EventRow>> { return { rows: [], total: 0 }; }
  async getCustomCommands(): Promise<CustomCommandRow[]> { return []; }
  async getCustomCommandList(): Promise<CustomCommandRow[]> { return []; }
  async addCustomCommand(
    name: string, reply: string, scope: 'all' | 'group', groupOpenid: string, aliases: string[] = [],
  ): Promise<CustomCommandRow> {
    return { id: 0, name, aliases, reply, scope, groupOpenid, enabled: true, hitCount: 0, createdAt: '' };
  }
  async updateCustomCommand(): Promise<number> { return 0; }
  async setCustomCommandEnabled(): Promise<number> { return 0; }
  async hitCustomCommand(): Promise<void> {}
  async deleteCustomCommand(): Promise<number> { return 0; }
  async getAiHistory(): Promise<AiSessionRow | null> { return null; }
  async setAiHistory(): Promise<void> {}
  async clearAiHistory(): Promise<void> {}
  async insertAiLog(): Promise<number> { return 0; }
  async queryAiLogs(): Promise<Paged<AiLogRow>> { return { total: 0, rows: [] }; }
  async getAiLogs(): Promise<AiLogRow[]> { return []; }
  async clearAiLogs(): Promise<number> { return 0; }
  async getModSetting(groupOpenid: string): Promise<ModSettingRow> {
    return {
      groupOpenid, enabled: true, rateLimit: 20, repeatLimit: 5,
      action: 'warn', muteSeconds: 60, blacklistJson: '[]', updatedAt: '',
    };
  }
  async setModSetting(): Promise<void> {}
  async insertViolation(): Promise<void> {}
  async getViolations(): Promise<ViolationRow[]> { return []; }
  async insertMute(): Promise<void> {}
  async getActiveMutes(): Promise<MuteRow[]> { return []; }
  async getActiveMuteOf(): Promise<MuteRow | null> { return null; }
  async revokeMutes(): Promise<number> { return 0; }
  async getMuteHistory(): Promise<MuteRow[]> { return []; }
  async getMemberGroup(): Promise<string> { return ''; }
  async findMembersByName(): Promise<Array<{ openid: string; name: string; scene: string }>> { return []; }
  async getSchedules(): Promise<ScheduleRow[]> { return []; }
  async getDueSchedules(): Promise<ScheduleRow[]> { return []; }
  async addSchedule(input: Omit<ScheduleRow, 'id' | 'lastRun' | 'createdAt'>): Promise<ScheduleRow> {
    return { ...input, id: 0, lastRun: '', createdAt: '' };
  }
  async updateScheduleRun(): Promise<void> {}
  async updateScheduleContent(): Promise<number> { return 0; }
  async setScheduleEnabled(): Promise<number> { return 0; }
  async deleteSchedule(): Promise<number> { return 0; }
  async listSchedules(): Promise<ScheduleRow[]> { return []; }
  async countSchedules(): Promise<number> { return 0; }
  async getSchedule(): Promise<ScheduleRow | null> { return null; }
  async updateSchedule(): Promise<number> { return 0; }
  async scheduleOverview(): Promise<ScheduleOverview> {
    return {
      total: 0, enabled: 0, disabled: 0, atCount: 0, dailyCount: 0, everyCount: 0, soon: 0, nextAt: '',
    };
  }
  async createActivity(): Promise<ActivityRow> {
    throw new Error('数据库没启用，活动功能用不了');
  }
  async getActivity(): Promise<ActivityRow | null> { return null; }
  async getGroupActivity(): Promise<ActivityRow | null> { return null; }
  async listActivities(): Promise<ActivityRow[]> { return []; }
  async getLatestActivity(): Promise<ActivityRow | null> { return null; }
  async updateActivity(): Promise<number> { return 0; }
  async bumpActivityNotify(): Promise<void> {}
  async deleteActivity(): Promise<number> { return 0; }
  async tickActivities(): Promise<{ closed: number; started: number; finished: number }> {
    return { closed: 0, started: 0, finished: 0 };
  }
  async getActivitySignup(): Promise<ActivitySignupRow | null> { return null; }
  async listActivitySignups(): Promise<ActivitySignupRow[]> { return []; }
  async countActivitySignups(): Promise<Record<ActivitySignupStatus, number>> {
    return { signed: 0, waitlist: 0, present: 0, absent: 0, canceled: 0 };
  }
  async signupActivity(): Promise<{ ok: boolean; message: string }> {
    return { ok: false, message: '数据库没启用，活动功能用不了' };
  }
  async cancelActivitySignup(): Promise<{ ok: boolean; promoted?: { openid: string; name: string } }> {
    return { ok: false };
  }
  async setActivitySignupStatus(): Promise<number> { return 0; }
  async activityStats(activity: ActivityRow): Promise<ActivityStats> {
    return { activity, signed: 0, waitlist: 0, present: 0, absent: 0, canceled: 0, rate: 0 };
  }
  async listActivityStats(): Promise<ActivityStats[]> { return []; }
  async listAllActivities(): Promise<ActivityRow[]> { return []; }
  async countAllActivities(): Promise<number> { return 0; }
  async activityOverview(): Promise<{
    open: number; closed: number; ongoing: number; finished: number; canceled: number;
    signups: number; present: number; rate: number;
  }> {
    return { open: 0, closed: 0, ongoing: 0, finished: 0, canceled: 0, signups: 0, present: 0, rate: 0 };
  }
  async saveActivityTemplate(): Promise<ActivityTemplateRow> {
    throw new Error('数据库没启用，活动模板用不了');
  }
  async listActivityTemplates(): Promise<ActivityTemplateRow[]> { return []; }
  async getActivityTemplate(): Promise<ActivityTemplateRow | null> { return null; }
  async deleteActivityTemplate(): Promise<number> { return 0; }
  async bumpActivityTemplateUse(): Promise<void> {}
  async getGameData(): Promise<GameStatsRow | null> { return null; }
  async setGameData(): Promise<void> {}
  async insertGachaLog(): Promise<void> {}
  async getGachaLogs(): Promise<GachaLogRow[]> { return []; }
  async getGachaStats(): Promise<GachaStats> {
    return { total: 0, users: 0, byRarity: {}, byCard: [], top: [] };
  }
  async getGachaMemberStats(): Promise<GachaMemberStats> {
    return { total: 0, byRarity: {}, byCard: [] };
  }
  async getFeeds(): Promise<FeedRow[]> { return []; }
  async addFeed(scene: Scene, openid: string, url: string, keyword: string): Promise<FeedRow> {
    return { id: 0, scene, openid, url, keyword, lastGuid: '', enabled: true, createdAt: '' };
  }
  async updateFeedGuid(): Promise<void> {}
  async deleteFeed(): Promise<number> { return 0; }
  async getSetting(): Promise<{ value: string; updatedAt: string } | null> { return null; }
  async getGuildByName(): Promise<GuildRow | null> { return null; }
  async getGuildById(): Promise<GuildRow | null> { return null; }
  async getGuildOfMember(): Promise<{ guild: GuildRow; member: GuildMemberRow } | null> { return null; }
  async getGuildMember(): Promise<GuildMemberRow | null> { return null; }
  async createGuild(): Promise<{ ok: boolean; message: string; guild?: GuildRow }> {
    return { ok: false, message: '数据库没启用，公会系统用不了' };
  }
  async addGuildMember(): Promise<{ ok: boolean; message: string }> { return { ok: false, message: '数据库没启用' }; }
  async removeGuildMember(): Promise<number> { return 0; }
  async listGuildMembers(): Promise<GuildMemberRow[]> { return []; }
  async listGuilds(): Promise<GuildRow[]> { return []; }
  async countGuilds(): Promise<number> { return 0; }
  async updateGuildSettings(): Promise<void> {}
  async renameGuild(): Promise<{ ok: boolean; message: string }> {
    return { ok: false, message: '数据库没启用' };
  }
  async transferGuild(): Promise<void> {}
  async setGuildRole(): Promise<number> { return 0; }
  async countGuildVices(): Promise<number> { return 0; }
  async deleteGuild(): Promise<void> {}
  async addGuildAnnouncement(): Promise<number> { return 0; }
  async listGuildAnnouncements(): Promise<GuildAnnouncementRow[]> { return []; }
  async countGuildAnnouncements(): Promise<number> { return 0; }
  async addGuildRequest(): Promise<{ ok: boolean; message: string }> { return { ok: false, message: '数据库没启用' }; }
  async listGuildRequests(): Promise<GuildRequestRow[]> { return []; }
  async countGuildRequests(): Promise<number> { return 0; }
  async removeGuildRequest(): Promise<number> { return 0; }
  async addGuildDonation(): Promise<number> { return 0; }
  async addGuildChatPoints(): Promise<number> { return 0; }
  async getGuildPlayerNames(): Promise<Map<string, string>> { return new Map(); }
  async getActiveGuildSeason(): Promise<GuildSeasonRow | null> { return null; }
  async ensureGuildSeason(): Promise<GuildSeasonRow> {
    return { id: 0, seq: 0, name: '', status: 'ended', startsAt: '', endsAt: '', createdAt: '' };
  }
  async startGuildSeason(): Promise<GuildSeasonRow> {
    return { id: 0, seq: 0, name: '', status: 'ended', startsAt: '', endsAt: '', createdAt: '' };
  }
  async listGuildSeasons(): Promise<GuildSeasonRow[]> { return []; }
  async getGuildWar(): Promise<GuildWarRow | null> { return null; }
  async getActiveGuildWar(): Promise<GuildWarRow | null> { return null; }
  async openGuildWar(): Promise<{ ok: boolean; message: string; war?: GuildWarRow }> {
    return { ok: false, message: '数据库没启用，公会战用不了' };
  }
  async addGuildWarEvent(): Promise<void> {}
  async signupGuildWar(): Promise<{ ok: boolean; message: string; starter?: boolean; lane?: GuildWarLane }> {
    return { ok: false, message: '数据库没启用' };
  }
  async cancelGuildWarSignup(): Promise<boolean> { return false; }
  async setGuildWarLane(): Promise<boolean> { return false; }
  async getGuildWarPlayer(): Promise<GuildWarPlayerRow | null> { return null; }
  async listGuildWarPlayers(): Promise<GuildWarPlayerRow[]> { return []; }
  async getGuildWarLaneScores(): Promise<Array<{ guildId: number; lane: GuildWarLane; score: number }>> { return []; }
  async getGuildWarFlags(): Promise<GuildWarFlagRow[]> { return []; }
  async countGuildWarEvents(): Promise<number> { return 0; }
  async listGuildWarEvents(): Promise<GuildWarEventRow[]> { return []; }
  async listGuildWarHistory(): Promise<GuildWarRow[]> { return []; }
  async getGuildWarStats(guildId = 0, seasonId = 0): Promise<GuildWarStatsRow> {
    return {
      guildId, seasonId, guildName: '', played: 0, wins: 0, losses: 0, draws: 0, points: 0,
      streak: 0, bestStreak: 0, flagsFor: 0, flagsAgainst: 0, scoreFor: 0, scoreAgainst: 0,
      mvpCount: 0, updatedAt: '',
    };
  }
  async listGuildWarStats(): Promise<GuildWarStatsRow[]> { return []; }
  async getGuildWarRank(): Promise<number> { return 1; }
  async countGuildWars(): Promise<number> { return 0; }
  async countLiveGuildWars(): Promise<number> { return 0; }
  async addGuildWarScore(): Promise<{
    ok: boolean; message: string; points: number; lane: GuildWarLane; flagged: GuildWarLane[]; ended: boolean;
  }> {
    return { ok: false, message: '数据库没启用', points: 0, lane: 'center', flagged: [], ended: false };
  }
  async settleGuildWar(): Promise<GuildWarRow | null> { return null; }
  async tickGuildWars(): Promise<{ locked: number; matched: number; settled: number; canceled: number }> {
    return { locked: 0, matched: 0, settled: 0, canceled: 0 };
  }
  async forceMatchGuildWars(): Promise<{ locked: number; matched: number; settled: number; canceled: number }> {
    return { locked: 0, matched: 0, settled: 0, canceled: 0 };
  }
  async challengeGuildWar(): Promise<{ ok: boolean; message: string; war?: GuildWarRow }> {
    return { ok: false, message: '数据库没启用' };
  }
  async rejectGuildWarChallenge(): Promise<boolean> { return false; }
  async addGuildWarChatScores(): Promise<number> { return 0; }
  async addGuildWarDonation(): Promise<{ points: number; lane: GuildWarLane; ended: boolean }> {
    return { points: 0, lane: 'center', ended: false };
  }
  async getGuildWarDaily(): Promise<{ starter: boolean; tasks: GuildWarMission[] }> {
    return { starter: false, tasks: [] };
  }
  async claimGuildWarMission(): Promise<{ ok: boolean; message: string; reward: number }> {
    return { ok: false, message: '数据库没启用', reward: 0 };
  }
  async saveSetting(): Promise<string> { return ''; }

  async addGreetingImage(): Promise<GreetingImageRow> {
    return {
      id: 0, kind: 'both', path: '', mediaType: 'image', name: '', expiresAt: '', width: 0, height: 0, bytes: 0,
      enabled: 1, useCount: 0, lastUsedAt: '', createdBy: '', createdAt: '',
    };
  }
  async getGreetingImageByPath(): Promise<GreetingImageRow | null> { return null; }
  async getGreetingImageById(): Promise<GreetingImageRow | null> { return null; }
  async listHistoryImageAttachments(): Promise<HistoryImageAttachment[]> { return []; }
  async updateGreetingImageFile(): Promise<number> { return 0; }
  async listGreetingImages(): Promise<GreetingImageRow[]> { return []; }
  async deleteGreetingImage(): Promise<GreetingImageRow | null> { return null; }
  async setGreetingImageEnabled(): Promise<number> { return 0; }
  async setGreetingImageKind(): Promise<number> { return 0; }
  async resetGreetingUsage(): Promise<number> { return 0; }
  async pickGreetingImage(): Promise<GreetingImageRow | null> { return null; }
  async greetingImageStats(): Promise<{
    total: number; enabled: number; morning: number; night: number; both: number; used: number;
  }> {
    return { total: 0, enabled: 0, morning: 0, night: 0, both: 0, used: 0 };
  }
  async counts(): Promise<Record<string, number>> { return {}; }
  async close(): Promise<void> {}
}

export type BotDatabase = Database | NullDatabase;
