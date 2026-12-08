import fs from 'node:fs';
import path from 'node:path';
import { createPool, type Pool, type PoolConnection, type ResultSetHeader, type RowDataPacket } from 'mysql2/promise';
import type { Config } from './config';
import type { Logger, LogEntry } from './logger';
import type { MessageContext, Scene } from './types';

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

export interface CountdownRow {
  id: string;
  name: string;
  target: string;
  owner: string;
  createdAt: string;
}

export interface MessageRow {
  id: string;
  scene: string;
  eventType: string;
  groupOpenid: string;
  userOpenid: string;
  authorName: string;
  content: string;
  eventTime: string;
  receivedAt: string;
}

export interface MemberRow {
  openid: string;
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

export type KeywordMatch = 'exact' | 'contains' | 'prefix' | 'regex';

/** 关键词自动回复词条。scope=all 全局生效，group 只对指定群生效。 */
export interface KeywordRow {
  id: number;
  scope: 'all' | 'group';
  groupOpenid: string;
  matchType: KeywordMatch;
  keyword: string;
  reply: string;
  enabled: boolean;
  hitCount: number;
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
          \`event_time\` VARCHAR(64) NOT NULL DEFAULT '',
          \`received_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
          PRIMARY KEY (\`id\`),
          KEY \`idx_messages_received\` (\`received_at\`),
          KEY \`idx_messages_user\` (\`user_openid\`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

        `CREATE TABLE IF NOT EXISTS ${this.t('members')} (
          \`openid\` VARCHAR(255) NOT NULL,
          \`name\` VARCHAR(255) NOT NULL DEFAULT '',
          \`scene\` VARCHAR(10) NOT NULL DEFAULT '',
          \`group_name\` VARCHAR(255) NOT NULL DEFAULT '',
          \`c2c_name\` VARCHAR(255) NOT NULL DEFAULT '',
          \`last_group_openid\` VARCHAR(255) NOT NULL DEFAULT '',
          \`message_count\` INT NOT NULL DEFAULT 0,
          \`first_seen\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
          \`last_seen\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
          PRIMARY KEY (\`openid\`)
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

        `CREATE TABLE IF NOT EXISTS ${this.t('keywords')} (
          \`id\` BIGINT NOT NULL AUTO_INCREMENT,
          \`scope\` VARCHAR(10) NOT NULL DEFAULT 'all',
          \`group_openid\` VARCHAR(255) NOT NULL DEFAULT '',
          \`match_type\` VARCHAR(16) NOT NULL DEFAULT 'contains',
          \`keyword\` VARCHAR(255) NOT NULL,
          \`reply\` TEXT NOT NULL,
          \`enabled\` TINYINT(1) NOT NULL DEFAULT 1,
          \`hit_count\` INT NOT NULL DEFAULT 0,
          \`created_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
          PRIMARY KEY (\`id\`),
          KEY \`idx_kw_scope\` (\`scope\`, \`group_openid\`, \`enabled\`)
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
      ];
      for (const statement of ddl) await conn.query(statement);
      this.log.info('数据库表已就绪', { database: this.dbName, prefix: this.prefix, tables: ddl.length });
      await this.migrateCheckinColumns(conn);
      await this.migrateGroupConfigColumns(conn);
      await this.migrateMemberNameColumns(conn);
      await this.ensureColumn(conn, 'custom_commands', 'aliases', "`aliases` VARCHAR(1000) NOT NULL DEFAULT ''");
      await this.ensureColumn(conn, 'guilds', 'description', "`description` VARCHAR(1000) NOT NULL DEFAULT ''");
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
   * 幂等补列：MySQL 8 没有 ADD COLUMN IF NOT EXISTS，先用 information_schema 判断。
   * 失败只 warn 不阻断启动（老库没权限改表时，机器人仍能跑起来）。
   */
  private async ensureColumn(
    conn: PoolConnection,
    table: 'checkins' | 'group_config' | 'members' | 'custom_commands' | 'guilds',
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

  async getCheckins(): Promise<CheckinRow[]> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`key\`, \`name\`, DATE_FORMAT(\`last_date\`, '%Y-%m-%d') AS \`last\`, \`streak\`, \`total\`,
              \`points\`, COALESCE(\`spent_points\`, 0) AS \`spentPoints\`,
              COALESCE(\`fish_points\`, 0) AS \`fishPoints\`
       FROM ${this.t('checkins')} ORDER BY \`points\` DESC, \`total\` DESC LIMIT 100`,
    );
    return rows as unknown as CheckinRow[];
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
    // 所有字段先转字符串再截断：网关字段偶尔是数字/null，直接绑定会整条写入失败。
    await this.q(
      `INSERT INTO ${this.t('messages')}
       (\`id\`, \`scene\`, \`event_type\`, \`group_openid\`, \`user_openid\`, \`author_name\`, \`content\`, \`event_time\`)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE \`content\`=VALUES(\`content\`), \`author_name\`=VALUES(\`author_name\`)`,
      [
        text(ctx.dedupeKey || `${ctx.scene}:${ctx.msgId ?? ctx.eventId ?? Date.now()}`, 255),
        text(ctx.scene, 10),
        text(ctx.payload?.t, 64),
        ctx.scene === 'group' ? text(ctx.targetOpenid, 255) : '',
        text(ctx.userOpenid, 255),
        text(ctx.authorName, 255),
        text(ctx.content, 4000),
        text(ctx.timestamp, 64),
      ],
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
      // 改名前只跟「同一个场景、同一个群」的上一次名字比，避免把两种名字的切换当成改名。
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
      const oldName = renameInScene(scene, groupOpenid, name, state);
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
    const clause = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';

    const totals = await this.q<RowDataPacket[]>(
      `SELECT COUNT(*) AS \`n\` FROM ${this.t('messages')} ${clause}`,
      params,
    );
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`id\`, \`scene\`, \`event_type\` AS \`eventType\`, \`group_openid\` AS \`groupOpenid\`,
              \`user_openid\` AS \`userOpenid\`, \`author_name\` AS \`authorName\`, \`content\`,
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
    return `SELECT m.\`openid\`, m.\`name\`, m.\`scene\`, m.\`message_count\` AS \`messageCount\`,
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
                   COALESCE(p.\`favorite\`, 0) AS \`favorite\`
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
              ON p.\`openid\` = m.\`openid\` AND p.\`scene\` = m.\`scene\``;
  }

  private normalizeMemberRow(row: RowDataPacket): MemberRow {
    const result = row as unknown as MemberRow;
    result.favorite = Number(result.favorite) === 1;
    result.groupName = String(result.groupName ?? '');
    result.c2cName = String(result.c2cName ?? '');
    result.nameChanges = Number(result.nameChanges ?? 0);
    result.spentPoints = Number(result.spentPoints ?? 0);
    result.fishPoints = Number(result.fishPoints ?? 0);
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

  /** sort: messages 发言数 / points 积分 / recent 最近活跃 / commands 命令数。 */
  async getMembers(limit: number, sort = 'messages'): Promise<MemberRow[]> {
    const order = sort === 'points' ? '`points` DESC'
      : sort === 'recent' ? '`lastSeen` DESC'
        : sort === 'commands' ? '`commandCount` DESC'
          : '`messageCount` DESC';
    const rows = await this.q<RowDataPacket[]>(
      `${this.memberSelectSql()} ORDER BY \`favorite\` DESC, ${order} LIMIT ?`,
      [limit],
    );
    return rows.map((row) => this.normalizeMemberRow(row));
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

  // ---------- 关键词词库 ----------

  /** 取某场景可见的启用词条：全局 + 该群。 */
  async getKeywords(groupOpenid?: string): Promise<KeywordRow[]> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`id\`, \`scope\`, \`group_openid\` AS \`groupOpenid\`, \`match_type\` AS \`matchType\`,
              \`keyword\`, \`reply\`, \`enabled\`, \`hit_count\` AS \`hitCount\`,
              DATE_FORMAT(\`created_at\`, '%Y-%m-%d %H:%i:%s') AS \`createdAt\`
       FROM ${this.t('keywords')} WHERE \`enabled\` = 1 AND (\`scope\` = 'all' OR \`group_openid\` = ?)
       ORDER BY \`id\``,
      [groupOpenid ?? ''],
    );
    return rows as unknown as KeywordRow[];
  }

  async getKeywordList(limit = 200): Promise<KeywordRow[]> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`id\`, \`scope\`, \`group_openid\` AS \`groupOpenid\`, \`match_type\` AS \`matchType\`,
              \`keyword\`, \`reply\`, \`enabled\`, \`hit_count\` AS \`hitCount\`,
              DATE_FORMAT(\`created_at\`, '%Y-%m-%d %H:%i:%s') AS \`createdAt\`
       FROM ${this.t('keywords')} ORDER BY \`id\` DESC LIMIT ${Math.max(1, Math.min(500, Math.floor(limit)))}`,
    );
    return rows as unknown as KeywordRow[];
  }

  async addKeyword(
    scope: 'all' | 'group',
    groupOpenid: string,
    matchType: KeywordMatch,
    keyword: string,
    reply: string,
  ): Promise<KeywordRow> {
    const result = await this.q<ResultSetHeader>(
      `INSERT INTO ${this.t('keywords')} (\`scope\`, \`group_openid\`, \`match_type\`, \`keyword\`, \`reply\`)
       VALUES (?, ?, ?, ?, ?)`,
      [scope, scope === 'group' ? groupOpenid : '', matchType, keyword, reply],
    );
    return {
      id: Number(result.insertId), scope, groupOpenid: scope === 'group' ? groupOpenid : '',
      matchType, keyword, reply, enabled: true, hitCount: 0, createdAt: '',
    };
  }

  async hitKeyword(id: number): Promise<void> {
    await this.q(`UPDATE ${this.t('keywords')} SET \`hit_count\` = \`hit_count\` + 1 WHERE \`id\` = ?`, [id]);
  }

  async setKeywordEnabled(id: number, enabled: boolean): Promise<number> {
    const result = await this.q<ResultSetHeader>(
      `UPDATE ${this.t('keywords')} SET \`enabled\` = ? WHERE \`id\` = ?`, [enabled ? 1 : 0, id],
    );
    return result.affectedRows;
  }

  /** 网页后台改词条：只更新传进来的字段，返回受影响行数。 */
  async updateKeyword(
    id: number,
    patch: Partial<Pick<KeywordRow, 'scope' | 'groupOpenid' | 'matchType' | 'keyword' | 'reply' | 'enabled'>>,
  ): Promise<number> {
    const fields: string[] = [];
    const values: (string | number | boolean | null)[] = [];
    if (patch.scope !== undefined) { fields.push('`scope` = ?'); values.push(patch.scope); }
    if (patch.groupOpenid !== undefined) { fields.push('`group_openid` = ?'); values.push(patch.groupOpenid); }
    if (patch.matchType !== undefined) { fields.push('`match_type` = ?'); values.push(patch.matchType); }
    if (patch.keyword !== undefined) { fields.push('`keyword` = ?'); values.push(patch.keyword); }
    if (patch.reply !== undefined) { fields.push('`reply` = ?'); values.push(patch.reply); }
    if (patch.enabled !== undefined) { fields.push('`enabled` = ?'); values.push(patch.enabled ? 1 : 0); }
    if (fields.length === 0) return 0;
    values.push(id);
    const result = await this.q<ResultSetHeader>(
      `UPDATE ${this.t('keywords')} SET ${fields.join(', ')} WHERE \`id\` = ?`, values,
    );
    return result.affectedRows;
  }

  async deleteKeyword(id: number): Promise<number> {
    const result = await this.q<ResultSetHeader>(`DELETE FROM ${this.t('keywords')} WHERE \`id\` = ?`, [id]);
    return result.affectedRows;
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
    const result = await this.q<ResultSetHeader>(
      `INSERT INTO ${this.t('schedules')}
       (\`scene\`, \`openid\`, \`kind\`, \`spec\`, \`content\`, \`enabled\`, \`next_run\`, \`created_by\`)
       VALUES (?, ?, ?, ?, ?, 1, ?, ?)`,
      [input.scene, input.openid, input.kind, input.spec, input.content, input.nextRun || null, input.createdBy],
    );
    return { ...input, id: Number(result.insertId), lastRun: '', createdAt: '' };
  }

  async updateScheduleRun(id: number, nextRun: string | null, enabled = true): Promise<void> {
    await this.q(
      `UPDATE ${this.t('schedules')} SET \`last_run\` = NOW(), \`next_run\` = ?, \`enabled\` = ? WHERE \`id\` = ?`,
      [nextRun || null, enabled ? 1 : 0, id],
    );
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
    const names = ['checkins', 'countdowns', 'logs', 'messages', 'members', 'member_names', 'command_usage', 'mc_bindings', 'mc_quota', 'group_config', 'send_targets', 'events', 'keywords', 'custom_commands', 'ai_sessions', 'ai_logs', 'mod_settings', 'mod_violations', 'mutes', 'schedules', 'game_stats', 'feeds', 'member_profiles', 'gacha_logs', 'guilds', 'guild_members', 'guild_requests', 'guild_announcements', 'settings', 'meta'];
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
  async spendCheckinPoints(): Promise<boolean> { return false; }
  async addCheckinPoints(): Promise<number> { return 0; }
  async checkin(): Promise<string> { return '数据库未启用'; }
  async resetCheckins(): Promise<void> {}
  async getCountdowns(): Promise<CountdownRow[]> { return []; }
  async addCountdown(): Promise<void> {}
  async deleteCountdown(): Promise<number> { return 0; }
  async resetCountdowns(): Promise<void> {}
  async insertLog(): Promise<void> {}
  async getLogs(): Promise<LogEntry[]> { return []; }
  async queryLogs(): Promise<Paged<LogEntry>> { return { rows: [], total: 0 }; }
  async clearLogs(): Promise<void> {}
  async insertMessage(): Promise<void> {}
  async upsertMember(): Promise<void> {}
  async recordCommand(): Promise<void> {}
  async getMessages(): Promise<MessageRow[]> { return []; }
  async queryMessages(): Promise<Paged<MessageRow>> { return { rows: [], total: 0 }; }
  async searchMessages(): Promise<MessageRow[]> { return []; }
  async getMembers(): Promise<MemberRow[]> { return []; }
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
      gameStats: {}, recentMessages: [], nameHistory: [],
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
  async getKeywords(): Promise<KeywordRow[]> { return []; }
  async getKeywordList(): Promise<KeywordRow[]> { return []; }
  async addKeyword(
    scope: 'all' | 'group',
    groupOpenid: string,
    matchType: KeywordMatch,
    keyword: string,
    reply: string,
  ): Promise<KeywordRow> {
    return { id: 0, scope, groupOpenid, matchType, keyword, reply, enabled: true, hitCount: 0, createdAt: '' };
  }
  async hitKeyword(): Promise<void> {}
  async setKeywordEnabled(): Promise<number> { return 0; }
  async updateKeyword(): Promise<number> { return 0; }
  async deleteKeyword(): Promise<number> { return 0; }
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
  async setScheduleEnabled(): Promise<number> { return 0; }
  async deleteSchedule(): Promise<number> { return 0; }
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
  async saveSetting(): Promise<string> { return ''; }
  async counts(): Promise<Record<string, number>> { return {}; }
  async close(): Promise<void> {}
}

export type BotDatabase = Database | NullDatabase;
