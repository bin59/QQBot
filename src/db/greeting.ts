import type { RowDataPacket, ResultSetHeader } from 'mysql2/promise';
import type { Config } from '../config';
import type { Logger, LogEntry } from '../logger';
import type { MessageContext, Scene } from '../types';
import {
  CHALLENGE_SIGNUP_HOURS, GUILD_WAR_MISSIONS, LANE_TARGET, LANES, LIVE_HOURS, READY_TIMEOUT_HOURS,
  SEASON_DAYS, SIGNUP_HOURS, WAR_CHAT_POINTS, WAR_DONATE_CAP, WAR_DONATE_RATE, WAR_REWARD,
  WAR_SIGNUPS, WAR_STARTERS, laneLabel, rewardFor, seasonPointsFor,
} from '../guildwar';
import {
  toMysqlTime,
  normalizeQueryTime,
  escapeLike,
  RecordQuery,
  MessageQuery,
  EventQuery,
  LogQuery,
  Paged,
  CheckinRow,
  FavorBotRow,
  FavorPairRow,
  FavorReceivedRow,
  FavorLogRow,
  CountdownRow,
  AchievementRow,
  RaceBetRow,
  WheelLogRow,
  BombRow,
  VoteRow,
  VoteBallotRow,
  PetRow,
  BondRow,
  LoveSaveRow,
  SoupGameRow,
  MessageRow,
  MemberRow,
  GroupRow,
  QunMemberRow,
  QunImportResult,
  MemberGroupRow,
  MemberChangeRow,
  MemberGroupProfileRow,
  MemberPickRow,
  MemberNameRow,
  shouldRecordRename,
  MemberNameState,
  renameInScene,
  mentionIds,
  replaceMentions,
  MemberProfileRow,
  MemberActivity,
  MemberCommandStat,
  MemberDetail,
  FISH_EXP_RATE,
  memberExp,
  memberLevel,
  CommandUsageRow,
  McPlatform,
  McBindingRow,
  McQuotaRow,
  McBindResult,
  GuildRole,
  GuildJoinMode,
  GuildRow,
  GuildMemberRow,
  GuildRequestRow,
  GuildAnnouncementRow,
  GuildSeasonRow,
  GuildWarRow,
  GuildWarPlayerRow,
  GuildWarFlagRow,
  GuildWarEventRow,
  GuildWarStatsRow,
  GuildWarLaneScore,
  GuildWarMission,
  GroupConfigRow,
  ScheduleRow,
  ScheduleFilter,
  ScheduleOverview,
  ActivityStatus,
  ActivitySignupStatus,
  ActivityRow,
  ActivityTemplateRow,
  GreetingImageRow,
  GreetingKind,
  historyMediaType,
  HistoryImageAttachment,
  ActivitySignupRow,
  ActivityStats,
  GameStatsRow,
  GachaLogRow,
  GachaStats,
  GachaMemberStats,
  FeedRow,
  normalizeCommandName,
  parseCommandAliases,
  CustomCommandRow,
  AiSessionRow,
  AiLogRow,
  AiLogQuery,
  ModSettingRow,
  ViolationRow,
  MuteRow,
  EventRow,
  SendTargetRow,
  normalizeMcPlatform,
  normalizeMcUuid
} from './types';
import type { Database } from '../db';

// 由 src/db.ts 按域拆出；通过 Object.assign 挂到 Database.prototype，方法名与签名完全不变。

/** 读一条网页可调参数（`bot_settings`，值是 JSON 字符串）。 */
export async function getSetting(this: Database, key: string): Promise<{ value: string; updatedAt: string } | null> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`v\` AS \`value\`, \`updated_at\` AS \`updatedAt\` FROM ${this.t('settings')} WHERE \`k\` = ?`,
      [key],
    );
    const row = rows[0];
    if (!row) return null;
    return { value: String(row.value ?? ''), updatedAt: String(row.updatedAt ?? '') };
  }

/** 覆盖写一条参数，返回数据库里的更新时间（便于前端显示「最后修改」）。 */
export async function saveSetting(this: Database, key: string, value: string): Promise<string> {
    await this.q(
      `INSERT INTO ${this.t('settings')} (\`k\`, \`v\`) VALUES (?, ?)
       ON DUPLICATE KEY UPDATE \`v\` = ?`,
      [key, value, value],
    );
    return (await this.getSetting(key))?.updatedAt ?? '';
  }

// ---- 图库（早安 / 晚安配图） ----
export function greetingColumns(this: Database): string {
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

export interface GreetingImageInput {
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
}

/** 入库前统一截断/规范化，单条与批量登记走同一套规则。 */
function normalizeGreetingImageInput(input: GreetingImageInput) {
  return {
    kind: String(input.kind ?? 'both').slice(0, 16),
    path: String(input.path ?? '').slice(0, 500),
    width: Math.max(0, Math.trunc(input.width ?? 0)),
    height: Math.max(0, Math.trunc(input.height ?? 0)),
    bytes: Math.max(0, Math.trunc(input.bytes ?? 0)),
    createdBy: String(input.createdBy ?? '').slice(0, 255),
    mediaType: String(input.mediaType ?? 'image').slice(0, 16),
    name: String(input.name ?? '').slice(0, 255),
    expiresAt: String(input.expiresAt ?? '').trim() || null,
  };
}

/** 加一张图；同一个 path 不重复入库（返回已有那行）。 */
export async function addGreetingImage(this: Database, input: GreetingImageInput): Promise<GreetingImageRow> {
    const path = input.path.slice(0, 500);
    const exists = await this.q<RowDataPacket[]>(
      `SELECT ${this.greetingColumns()} FROM ${this.t('greeting_images')} WHERE \`path\` = ? LIMIT 1`,
      [path],
    );
    if (exists[0]) return exists[0] as unknown as GreetingImageRow;

    const row = normalizeGreetingImageInput(input);
    await this.q<ResultSetHeader>(
      `INSERT INTO ${this.t('greeting_images')}
       (\`kind\`, \`path\`, \`width\`, \`height\`, \`bytes\`, \`enabled\`, \`created_by\`, \`media_type\`, \`name\`, \`expires_at\`)
       VALUES (?, ?, ?, ?, ?, 1, ?, ?, ?, ?)`,
      [row.kind, row.path, row.width, row.height, row.bytes, row.createdBy, row.mediaType, row.name, row.expiresAt],
    );
    const rows = await this.q<RowDataPacket[]>(
      `SELECT ${this.greetingColumns()} FROM ${this.t('greeting_images')} WHERE \`path\` = ? LIMIT 1`,
      [row.path],
    );
    return rows[0] as unknown as GreetingImageRow;
  }

/**
 * 批量登记（消息附件自动入图库走这里）：同一个 path 不重复入库；
 * 同名媒体（`name` 非空且相同）也算已经在图库 —— 链接被「缓存到磁盘」后 path 变成 `/greetings/…`，
 * 再收到同一张图（链接带了新签名）不该又记一条链接。
 * 原来每条附件 3 次 SQL（SELECT 存在 / INSERT / SELECT 回读），带 3 个附件的消息就是 9 次；
 * 这里合成 2 次：一次 SELECT 查这批 path / name 里已在库的，再一条多行 INSERT 写入新增的。
 * 返回真正新插入的行数。
 */
export async function addGreetingImages(this: Database, items: GreetingImageInput[]): Promise<number> {
    const rows = (items ?? [])
      .map((input) => normalizeGreetingImageInput(input))
      .filter((row) => row.path.length > 0);
    if (rows.length === 0) return 0;
    // 同一条消息里重复的链接只入库一次
    const seen = new Set<string>();
    const unique = rows.filter((row) => {
      if (seen.has(row.path)) return false;
      seen.add(row.path);
      return true;
    });
    const paths = unique.map((row) => row.path);
    const names = [...new Set(unique.map((row) => row.name).filter((name) => name.length > 0))];
    const nameCond = names.length > 0
      ? ` OR (\`name\` <> '' AND \`name\` IN (${names.map(() => '?').join(', ')}))`
      : '';
    const found = await this.q<RowDataPacket[]>(
      `SELECT \`path\`, \`name\` FROM ${this.t('greeting_images')}
       WHERE \`path\` IN (${paths.map(() => '?').join(', ')})${nameCond}`,
      [...paths, ...names],
    );
    const existingPaths = new Set(found.map((row) => String(row.path ?? '')));
    const existingNames = new Set(found.map((row) => String(row.name ?? '')).filter((name) => name.length > 0));
    // 已经在图库的都不再登记：同链接，或同名媒体（已缓存到磁盘的那条 name 还在）
    const fresh = unique.filter((row) => !existingPaths.has(row.path)
      && !(row.name.length > 0 && existingNames.has(row.name)));
    if (fresh.length === 0) return 0;
    const placeholders = fresh.map(() => '(?, ?, ?, ?, ?, 1, ?, ?, ?, ?)').join(', ');
    const params: Array<string | number | null> = [];
    for (const row of fresh) {
      params.push(row.kind, row.path, row.width, row.height, row.bytes, row.createdBy, row.mediaType, row.name, row.expiresAt);
    }
    const result = await this.q<ResultSetHeader>(
      `INSERT INTO ${this.t('greeting_images')}
       (\`kind\`, \`path\`, \`width\`, \`height\`, \`bytes\`, \`enabled\`, \`created_by\`, \`media_type\`, \`name\`, \`expires_at\`)
       VALUES ${placeholders}`,
      params,
    );
    return Number(result?.affectedRows ?? 0);
  }

/** 按 path 找一行：压缩后文件名变了，得先看新名字有没有撞车。 */
export async function getGreetingImageByPath(this: Database, path: string): Promise<GreetingImageRow | null> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT ${this.greetingColumns()} FROM ${this.t('greeting_images')} WHERE \`path\` = ? LIMIT 1`,
      [String(path ?? '').slice(0, 500)],
    );
    return (rows[0] as unknown as GreetingImageRow) ?? null;
  }

/** 按 id 取一张图库图片：发消息时「从图库选择」用。 */
export async function getGreetingImageById(this: Database, id: number): Promise<GreetingImageRow | null> {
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
export async function listHistoryImageAttachments(this: Database, limit = 200): Promise<HistoryImageAttachment[]> {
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
export async function updateGreetingImageFile(this: Database, id: number, patch: {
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

/** 图库列表：支持 offset 分页（按 kind, id DESC 稳定排序）。 */
export async function listGreetingImages(this: Database, kind: GreetingKind | '' = '', limit = 500, offset = 0): Promise<GreetingImageRow[]> {
    const lim = Math.max(1, Math.min(2000, Math.trunc(limit)));
    const off = Math.max(0, Math.trunc(offset));
    const where = kind === 'media' ? "`kind` = 'media'" : (kind ? '`kind` IN (?, \'both\')' : '');
    const params: Array<string | number> = kind && kind !== 'media' ? [kind] : [];
    const rows = await this.q<RowDataPacket[]>(
      `SELECT ${this.greetingColumns()} FROM ${this.t('greeting_images')}
       ${where ? `WHERE ${where}` : ''}
       ORDER BY \`kind\`, \`id\` DESC LIMIT ? OFFSET ?`,
      [...params, lim, off],
    );
    return rows as unknown as GreetingImageRow[];
  }

/** 与 listGreetingImages 同筛选条件的总数（给前端「加载更多」判断）。 */
export async function countGreetingImages(this: Database, kind: GreetingKind | '' = ''): Promise<number> {
    const where = kind === 'media' ? "`kind` = 'media'" : (kind ? '`kind` IN (?, \'both\')' : '');
    const params: Array<string | number> = kind && kind !== 'media' ? [kind] : [];
    const rows = await this.q<RowDataPacket[]>(
      `SELECT COUNT(*) AS \`n\` FROM ${this.t('greeting_images')} ${where ? `WHERE ${where}` : ''}`,
      params,
    );
    return Number(rows[0]?.n ?? 0);
  }

/** 全量按媒体类型汇总（统计卡与分页无关）：类型分布、总字节、超限张数。 */
export async function greetingMediaSummary(this: Database, kind: GreetingKind | '' = '', oversizedLimit = 512000): Promise<{
    mediaCounts: Record<string, number>;
    totalBytes: number;
    oversizedCount: number;
  }> {
    const where = kind === 'media' ? "`kind` = 'media'" : (kind ? '`kind` IN (?, \'both\')' : '');
    const whereParams: Array<string | number> = kind && kind !== 'media' ? [kind] : [];
    const rows = await this.q<RowDataPacket[]>(
      `SELECT COALESCE(NULLIF(\`media_type\`, ''), 'image') AS \`mediaType\`,
              COUNT(*) AS \`n\`, SUM(\`bytes\`) AS \`bytes\`, SUM(\`bytes\` > ?) AS \`oversized\`
       FROM ${this.t('greeting_images')} ${where ? `WHERE ${where}` : ''}
       GROUP BY \`mediaType\``,
      [oversizedLimit, ...whereParams],
    );
    const mediaCounts: Record<string, number> = { image: 0, video: 0, audio: 0, file: 0 };
    let totalBytes = 0;
    let oversizedCount = 0;
    for (const row of rows) {
      const key = String(row.mediaType || 'image');
      mediaCounts[key] = Number(row.n ?? 0);
      totalBytes += Number(row.bytes ?? 0);
      oversizedCount += Number(row.oversized ?? 0);
    }
    return { mediaCounts, totalBytes, oversizedCount };
  }

/** 媒体库链接保留策略设置键与默认值（只管 kind=media 的外链登记，不动本地文件）。 */
export const MEDIA_RETENTION_SETTING = 'gallery.media_retention';
export const DEFAULT_MEDIA_RETENTION = { maxRows: 5000, maxDays: 7 } as const;

export async function getMediaRetention(this: Database): Promise<{ maxRows: number; maxDays: number }> {
    const row = await this.getSetting(MEDIA_RETENTION_SETTING);
    let parsed: Record<string, unknown> = {};
    if (row?.value) {
      try {
        const value: unknown = JSON.parse(row.value);
        if (value && typeof value === 'object') parsed = value as Record<string, unknown>;
      } catch { /* 坏 JSON 用默认值 */ }
    }
    const clamp = (raw: unknown, fallback: number, min: number, max: number): number => {
      const n = Number(raw);
      if (!Number.isFinite(n)) return fallback;
      return Math.min(max, Math.max(min, Math.trunc(n)));
    };
    return {
      maxRows: clamp(parsed.maxRows, DEFAULT_MEDIA_RETENTION.maxRows, 100, 50000),
      maxDays: clamp(parsed.maxDays, DEFAULT_MEDIA_RETENTION.maxDays, 0, 365),
    };
  }

export async function saveMediaRetention(this: Database, input: { maxRows?: number; maxDays?: number }): Promise<{ maxRows: number; maxDays: number }> {
    const current = await this.getMediaRetention();
    const next = {
      maxRows: input.maxRows === undefined
        ? current.maxRows
        : Math.min(50000, Math.max(100, Math.trunc(Number(input.maxRows) || current.maxRows))),
      maxDays: input.maxDays === undefined
        ? current.maxDays
        : Math.min(365, Math.max(0, Math.trunc(Number(input.maxDays) || 0))),
    };
    await this.saveSetting(MEDIA_RETENTION_SETTING, JSON.stringify(next));
    return next;
  }

/** 进程本地时间的 'YYYY-MM-DD HH:mm:ss'（和 msgmedia.formatLocalTime 写 expires_at 用的同一格式 / 同一时钟）。 */
function localNowText(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

/**
 * 清理自动登记的媒体链接（kind='media' 且尚未缓存到本地）：
 * 1) 链接本身已过期的（expires_at 过了，QQ 附件链接 rkey 约 2 小时失效，打不开了）—— 不管新不新直接清；
 * 2) 按天数（created_at 超过 maxDays 天）删过期登记；
 * 3) 再按条数上限（maxRows）删最旧的。
 * 只删外链记录，绝不删 /greetings/ 本地文件。
 */
export async function pruneMediaLinks(this: Database, opts: {
    maxRows?: number;
    maxDays?: number;
    batch?: number;
    /** 「现在」（'YYYY-MM-DD HH:mm:ss' 本地时间）；测试 / 补跑时可传，默认取当前时间 */
    now?: string;
  } = {}): Promise<{ deleted: number; expired: number; remaining: number; maxRows: number; maxDays: number }> {
    const config = await this.getMediaRetention();
    const maxRows = opts.maxRows === undefined
      ? config.maxRows
      : Math.min(50000, Math.max(100, Math.trunc(Number(opts.maxRows) || config.maxRows)));
    const maxDays = opts.maxDays === undefined
      ? config.maxDays
      : Math.min(365, Math.max(0, Math.trunc(Number(opts.maxDays) || 0)));
    const batch = Math.min(2000, Math.max(1, Math.trunc(Number(opts.batch) || 500)));
    const where = "`kind` = 'media' AND `path` NOT LIKE '/greetings/%'";
    let deleted = 0;
    let expired = 0;

    // 1) 链接已过期的记录（expires_at 是预计过期时间）：已经打不开了，直接清掉。
    //    expires_at 是 JS 按进程本地时间写进去的（同 msgmedia.formatLocalTime），这里也用同样格式的「现在」比，
    //    不依赖 MySQL NOW() 的时区（云服务器进程 / MySQL 时区不一致时不会误删）。
    const nowText = opts.now || localNowText();
    for (let round = 0; round < 20; round += 1) {
      const gone = await this.q<RowDataPacket[]>(
        `SELECT \`id\` FROM ${this.t('greeting_images')}
         WHERE ${where} AND \`expires_at\` IS NOT NULL AND \`expires_at\` < ?
         ORDER BY \`id\` ASC LIMIT ?`,
        [nowText, batch],
      );
      if (gone.length === 0) break;
      const ids = gone.map((row) => Number(row.id)).filter((id) => Number.isFinite(id));
      if (ids.length === 0) break;
      const result = await this.q<ResultSetHeader>(
        `DELETE FROM ${this.t('greeting_images')} WHERE \`id\` IN (${ids.map(() => '?').join(',')})`,
        ids,
      );
      deleted += result.affectedRows;
      expired += result.affectedRows;
      if (gone.length < batch) break;
    }

    if (maxDays > 0) {
      for (let round = 0; round < 20; round += 1) {
        const old = await this.q<RowDataPacket[]>(
          `SELECT \`id\` FROM ${this.t('greeting_images')}
           WHERE ${where} AND \`created_at\` < DATE_SUB(NOW(), INTERVAL ? DAY)
           ORDER BY \`id\` ASC LIMIT ?`,
          [maxDays, batch],
        );
        if (old.length === 0) break;
        const ids = old.map((row) => Number(row.id)).filter((id) => Number.isFinite(id));
        if (ids.length === 0) break;
        const result = await this.q<ResultSetHeader>(
          `DELETE FROM ${this.t('greeting_images')} WHERE \`id\` IN (${ids.map(() => '?').join(',')})`,
          ids,
        );
        deleted += result.affectedRows;
        if (old.length < batch) break;
      }
    }

    for (let round = 0; round < 20; round += 1) {
      const over = await this.q<RowDataPacket[]>(
        `SELECT \`id\` FROM ${this.t('greeting_images')} WHERE ${where}
         ORDER BY \`id\` DESC LIMIT ? OFFSET ?`,
        [batch, maxRows],
      );
      if (over.length === 0) break;
      const ids = over.map((row) => Number(row.id)).filter((id) => Number.isFinite(id));
      if (ids.length === 0) break;
      const result = await this.q<ResultSetHeader>(
        `DELETE FROM ${this.t('greeting_images')} WHERE \`id\` IN (${ids.map(() => '?').join(',')})`,
        ids,
      );
      deleted += result.affectedRows;
      if (over.length < batch) break;
    }

    const totals = await this.q<RowDataPacket[]>(
      `SELECT COUNT(*) AS \`n\` FROM ${this.t('greeting_images')} WHERE ${where}`,
    );
    return { deleted, expired, remaining: Number(totals[0]?.n ?? 0), maxRows, maxDays };
  }

/**
 * 图库过期链接自动清除设置：开关 / 检查间隔（分钟）/ 上次运行时间与清掉条数。
 * 存 bot_settings（gallery.auto_prune），重启不丢；保留条数 / 天数仍走 gallery.media_retention。
 */
export const GALLERY_AUTO_PRUNE_SETTING = 'gallery.auto_prune';
export const DEFAULT_GALLERY_AUTO_PRUNE = { enabled: true, intervalMin: 30, lastAt: '', lastDeleted: 0 };

export interface GalleryAutoPrune {
  enabled: boolean;
  intervalMin: number;
  /** 上次自动清除的时间（本地时间 'YYYY-MM-DD HH:mm:ss'），没跑过为空串 */
  lastAt: string;
  /** 上次自动清除删掉的链接条数 */
  lastDeleted: number;
}

export async function getGalleryAutoPrune(this: Database): Promise<GalleryAutoPrune> {
    const row = await this.getSetting(GALLERY_AUTO_PRUNE_SETTING);
    let parsed: Record<string, unknown> = {};
    if (row?.value) {
      try {
        const value: unknown = JSON.parse(row.value);
        if (value && typeof value === 'object') parsed = value as Record<string, unknown>;
      } catch { /* 坏 JSON 用默认值 */ }
    }
    const interval = Number(parsed.intervalMin);
    return {
      enabled: parsed.enabled !== false,
      intervalMin: Number.isFinite(interval)
        ? Math.min(1440, Math.max(5, Math.trunc(interval)))
        : DEFAULT_GALLERY_AUTO_PRUNE.intervalMin,
      lastAt: String(parsed.lastAt ?? '').slice(0, 19),
      lastDeleted: Math.max(0, Math.trunc(Number(parsed.lastDeleted) || 0)),
    };
  }

export async function saveGalleryAutoPrune(this: Database, input: {
    enabled?: boolean;
    intervalMin?: number;
    lastAt?: string;
    lastDeleted?: number;
  }): Promise<GalleryAutoPrune> {
    const current = await this.getGalleryAutoPrune();
    const rawInterval = Number(input.intervalMin);
    const next: GalleryAutoPrune = {
      enabled: input.enabled === undefined ? current.enabled : input.enabled === true,
      intervalMin: input.intervalMin === undefined || !Number.isFinite(rawInterval)
        ? current.intervalMin
        : Math.min(1440, Math.max(5, Math.trunc(rawInterval))),
      lastAt: input.lastAt === undefined ? current.lastAt : String(input.lastAt).slice(0, 19),
      lastDeleted: input.lastDeleted === undefined
        ? current.lastDeleted
        : Math.max(0, Math.trunc(Number(input.lastDeleted) || 0)),
    };
    await this.saveSetting(GALLERY_AUTO_PRUNE_SETTING, JSON.stringify(next));
    return next;
  }

/** 按文件名找图库条目：链接缓存到磁盘后 path 变了但 name 还保留，用来判断「这张已经在图库了」。 */
export async function getGreetingImageByName(this: Database, name: string): Promise<GreetingImageRow | null> {
    const key = String(name ?? '').trim().slice(0, 255);
    if (!key) return null;
    const rows = await this.q<RowDataPacket[]>(
      `SELECT ${this.greetingColumns()} FROM ${this.t('greeting_images')} WHERE \`name\` = ? LIMIT 1`,
      [key],
    );
    return (rows[0] as unknown as GreetingImageRow) ?? null;
  }

export async function deleteGreetingImage(this: Database, id: number): Promise<GreetingImageRow | null> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT ${this.greetingColumns()} FROM ${this.t('greeting_images')} WHERE \`id\` = ? LIMIT 1`,
      [Math.trunc(id)],
    );
    const row = rows[0] as unknown as GreetingImageRow | undefined;
    if (!row) return null;
    await this.q(`DELETE FROM ${this.t('greeting_images')} WHERE \`id\` = ?`, [Math.trunc(id)]);
    return row;
  }

export async function setGreetingImageEnabled(this: Database, id: number, enabled: boolean): Promise<number> {
    const result = await this.q<ResultSetHeader>(
      `UPDATE ${this.t('greeting_images')} SET \`enabled\` = ? WHERE \`id\` = ?`,
      [enabled ? 1 : 0, Math.trunc(id)],
    );
    return result.affectedRows;
  }

export async function setGreetingImageKind(this: Database, id: number, kind: GreetingKind): Promise<number> {
    const result = await this.q<ResultSetHeader>(
      `UPDATE ${this.t('greeting_images')} SET \`kind\` = ? WHERE \`id\` = ?`,
      [kind, Math.trunc(id)],
    );
    return result.affectedRows;
  }

/** 用量清零 → 明天从第一张开始轮。 */
export async function resetGreetingUsage(this: Database): Promise<number> {
    const result = await this.q<ResultSetHeader>(
      `UPDATE ${this.t('greeting_images')} SET \`use_count\` = 0, \`last_used_at\` = NULL`,
    );
    return result.affectedRows;
  }

/**
   * 取下一张图：最少用过的先上，没用过的优先，同分按 id。
   * 取完立刻记账，所以是「真循环」，重启也不会反复发同一张。
   */
export async function pickGreetingImage(this: Database, kind: Exclude<GreetingKind, 'both' | 'media'>): Promise<GreetingImageRow | null> {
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

export async function greetingImageStats(this: Database): Promise<{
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
