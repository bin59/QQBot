import type { Scene } from '../../types';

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


export interface StoreFile {
  checkins: Record<string, { name: string; last: string; streak: number; total: number; points: number }>;
  countdowns: Array<{ id: string; name: string; target: string; owner: string; createdAt: string }>;
}
