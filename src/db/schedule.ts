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

// ---------- 定时任务 / 小游戏 / RSS ----------
export function mapSchedule(this: Database, row: RowDataPacket): ScheduleRow {
    return row as unknown as ScheduleRow;
  }

export async function getSchedules(this: Database, limit = 100): Promise<ScheduleRow[]> {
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

export async function getDueSchedules(this: Database): Promise<ScheduleRow[]> {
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

export async function addSchedule(this: Database, input: Omit<ScheduleRow, 'id' | 'lastRun' | 'createdAt'>): Promise<ScheduleRow> {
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

export async function updateScheduleRun(this: Database, id: number, nextRun: string | null, enabled = true): Promise<void> {
    await this.q(
      `UPDATE ${this.t('schedules')} SET \`last_run\` = NOW(), \`next_run\` = ?, \`enabled\` = ? WHERE \`id\` = ?`,
      [nextRun || null, enabled ? 1 : 0, id],
    );
  }

/** 更新定时任务内容（早安配图等，不用删了重建）。 */
export async function updateScheduleContent(this: Database, id: number, content: string): Promise<number> {
    const result = await this.q<ResultSetHeader>(
      `UPDATE ${this.t('schedules')} SET \`content\` = ? WHERE \`id\` = ?`, [content, id],
    );
    return result.affectedRows;
  }

export async function setScheduleEnabled(this: Database, id: number, enabled: boolean): Promise<number> {
    const result = await this.q<ResultSetHeader>(
      `UPDATE ${this.t('schedules')} SET \`enabled\` = ? WHERE \`id\` = ?`, [enabled ? 1 : 0, id],
    );
    return result.affectedRows;
  }

export async function deleteSchedule(this: Database, id: number): Promise<number> {
    const result = await this.q<ResultSetHeader>(`DELETE FROM ${this.t('schedules')} WHERE \`id\` = ?`, [id]);
    return result.affectedRows;
  }

/** 后台筛选用：拼 WHERE，值全部参数化。 */
export function scheduleWhere(this: Database, filter: ScheduleFilter = {}): { sql: string; params: Array<string | number> } {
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

export function scheduleCols(this: Database): string {
    return `\`id\`, \`scene\`, \`openid\`, \`kind\`, \`spec\`, \`content\`, \`enabled\`,
            COALESCE(DATE_FORMAT(\`next_run\`, '%Y-%m-%d %H:%i:%s'), '') AS \`nextRun\`,
            COALESCE(DATE_FORMAT(\`last_run\`, '%Y-%m-%d %H:%i:%s'), '') AS \`lastRun\`,
            \`created_by\` AS \`createdBy\`,
            COALESCE(DATE_FORMAT(\`created_at\`, '%Y-%m-%d %H:%i:%s'), '') AS \`createdAt\``;
  }

/** 后台列表：启用的排前面，再看谁先到点。 */
export async function listSchedules(this: Database, filter: ScheduleFilter = {}, limit = 50, offset = 0): Promise<ScheduleRow[]> {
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

export async function countSchedules(this: Database, filter: ScheduleFilter = {}): Promise<number> {
    const where = this.scheduleWhere(filter);
    const rows = await this.q<RowDataPacket[]>(
      `SELECT COUNT(*) AS \`total\` FROM ${this.t('schedules')} ${where.sql}`, where.params,
    );
    return Number(rows[0]?.total ?? 0);
  }

export async function getSchedule(this: Database, id: number): Promise<ScheduleRow | null> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT ${this.scheduleCols()} FROM ${this.t('schedules')} WHERE \`id\` = ? LIMIT 1`, [Math.trunc(id)],
    );
    return rows[0] ? this.mapSchedule(rows[0]) : null;
  }

/** 后台改任务：只动传进来的字段。 */
export async function updateSchedule(this: Database, id: number, patch: {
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

export async function scheduleOverview(this: Database): Promise<ScheduleOverview> {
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
