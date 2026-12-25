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

/** 加一张图；同一个 path 不重复入库（返回已有那行）。 */
export async function addGreetingImage(this: Database, input: {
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

export async function listGreetingImages(this: Database, kind: GreetingKind | '' = '', limit = 500): Promise<GreetingImageRow[]> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT ${this.greetingColumns()} FROM ${this.t('greeting_images')}
       ${kind === 'media' ? "WHERE `kind` = 'media'" : (kind ? 'WHERE `kind` IN (?, \'both\')' : '')}
       ORDER BY \`kind\`, \`id\` DESC LIMIT ?`,
      kind && kind !== 'media' ? [kind, Math.max(1, Math.min(2000, Math.trunc(limit)))] : [Math.max(1, Math.min(2000, Math.trunc(limit)))],
    );
    return rows as unknown as GreetingImageRow[];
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
