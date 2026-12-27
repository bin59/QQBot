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

// ---------- 群活动 ----------
export function activityCols(this: Database): string {
    return `\`id\`, \`group_openid\` AS \`groupOpenid\`, \`title\`, \`description\`,
            DATE_FORMAT(\`start_at\`, '%Y-%m-%d %H:%i:%s') AS \`startAt\`,
            COALESCE(DATE_FORMAT(\`end_at\`, '%Y-%m-%d %H:%i:%s'), '') AS \`endAt\`,
            COALESCE(DATE_FORMAT(\`signup_until\`, '%Y-%m-%d %H:%i:%s'), '') AS \`signupUntil\`,
            \`capacity\`, \`status\`, \`remind_before\` AS \`remindBefore\`,
            \`mention_all\` AS \`mentionAll\`, \`show_detail\` AS \`showDetail\`,
            \`created_by\` AS \`createdBy\`, \`notify_count\` AS \`notifyCount\`,
            DATE_FORMAT(\`created_at\`, '%Y-%m-%d %H:%i:%s') AS \`createdAt\``;
  }

export async function createActivity(this: Database, input: {
    groupOpenid: string;
    title: string;
    description: string;
    startAt: string;
    endAt?: string;
    signupUntil?: string;
    capacity: number;
    remindBefore: string;
    mentionAll?: number;
    showDetail?: string;
    createdBy: string;
  }): Promise<ActivityRow> {
    const result = await this.q<ResultSetHeader>(
      `INSERT INTO ${this.t('activities')}
       (\`group_openid\`, \`title\`, \`description\`, \`start_at\`, \`end_at\`, \`signup_until\`,
        \`capacity\`, \`status\`, \`remind_before\`, \`mention_all\`, \`show_detail\`, \`created_by\`)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'open', ?, ?, ?, ?)`,
      [
        input.groupOpenid, input.title.slice(0, 120), input.description.slice(0, 1000),
        input.startAt, input.endAt || null, input.signupUntil || null,
        Math.max(0, Math.trunc(input.capacity)), input.remindBefore,
        input.mentionAll ? 1 : 0, String(input.showDetail ?? '111').slice(0, 16), input.createdBy,
      ],
    );
    const row = await this.getActivity(Number(result.insertId));
    if (!row) throw new Error('活动创建后读取失败');
    return row;
  }

export async function getActivity(this: Database, id: number): Promise<ActivityRow | null> {
    if (!Number.isFinite(id) || id <= 0) return null;
    const rows = await this.q<RowDataPacket[]>(
      `SELECT ${this.activityCols()} FROM ${this.t('activities')} WHERE \`id\` = ? LIMIT 1`,
      [Math.trunc(id)],
    );
    return rows[0] ? (rows[0] as unknown as ActivityRow) : null;
  }

/** 取群里的活动；带 groupOpenid 时顺便校验归属，防止跨群操作。 */
export async function getGroupActivity(this: Database, id: number, groupOpenid: string): Promise<ActivityRow | null> {
    const row = await this.getActivity(id);
    if (!row) return null;
    return groupOpenid && row.groupOpenid !== groupOpenid ? null : row;
  }

export async function listActivities(this: Database, groupOpenid: string, statuses: ActivityStatus[] = [], limit = 10): Promise<ActivityRow[]> {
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
export async function getLatestActivity(this: Database, groupOpenid: string): Promise<ActivityRow | null> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT ${this.activityCols()} FROM ${this.t('activities')}
       WHERE \`group_openid\` = ? AND \`status\` IN ('ongoing', 'open', 'closed')
       ORDER BY CASE \`status\` WHEN 'ongoing' THEN 0 WHEN 'open' THEN 1 ELSE 2 END, \`start_at\` ASC
       LIMIT 1`,
      [groupOpenid],
    );
    return rows[0] ? (rows[0] as unknown as ActivityRow) : null;
  }

export async function updateActivity(this: Database, id: number, patch: {
    title?: string;
    description?: string;
    startAt?: string;
    endAt?: string | null;
    signupUntil?: string | null;
    capacity?: number;
    remindBefore?: string;
    mentionAll?: number;
    showDetail?: string;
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
    if (patch.showDetail !== undefined) put('show_detail', String(patch.showDetail).slice(0, 16));
    if (patch.status !== undefined) put('status', patch.status);
    if (sets.length === 0) return 0;
    params.push(Math.trunc(id));
    const result = await this.q<ResultSetHeader>(
      `UPDATE ${this.t('activities')} SET ${sets.join(', ')} WHERE \`id\` = ?`,
      params,
    );
    return result.affectedRows;
  }

export async function bumpActivityNotify(this: Database, id: number): Promise<void> {
    await this.q(
      `UPDATE ${this.t('activities')} SET \`notify_count\` = \`notify_count\` + 1 WHERE \`id\` = ?`,
      [Math.trunc(id)],
    );
  }

/** 删活动连带报名；返回删掉的报名条数。 */
export async function deleteActivity(this: Database, id: number): Promise<number> {
    const result = await this.q<ResultSetHeader>(
      `DELETE FROM ${this.t('activity_signups')} WHERE \`activity_id\` = ?`, [Math.trunc(id)],
    );
    await this.q(`DELETE FROM ${this.t('activities')} WHERE \`id\` = ?`, [Math.trunc(id)]);
    return result.affectedRows;
  }

/** 后台用：跨群列活动（不传 groupOpenid 就是全库），按状态排序 + 分页。 */
export async function listAllActivities(this: Database, 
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

export async function countAllActivities(this: Database, statuses: ActivityStatus[] = [], groupOpenid = ''): Promise<number> {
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
export async function activityOverview(this: Database, groupOpenid = ''): Promise<{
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
export function templateCols(this: Database): string {
    return `\`id\`, \`group_openid\` AS \`groupOpenid\`, \`name\`, \`title\`, \`description\`,
            \`duration_min\` AS \`durationMin\`, \`capacity\`, \`remind_before\` AS \`remindBefore\`,
            \`mention_all\` AS \`mentionAll\`, \`created_by\` AS \`createdBy\`, \`use_count\` AS \`useCount\`,
            DATE_FORMAT(\`created_at\`, '%Y-%m-%d %H:%i:%s') AS \`createdAt\``;
  }

/** 存模板：同群同名直接覆盖（用来改配置），不新增重复条目。 */
export async function saveActivityTemplate(this: Database, input: {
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

export async function listActivityTemplates(this: Database, groupOpenid: string, limit = 50): Promise<ActivityTemplateRow[]> {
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
export async function getActivityTemplate(this: Database, groupOpenid: string, key: number | string): Promise<ActivityTemplateRow | null> {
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

export async function deleteActivityTemplate(this: Database, id: number, groupOpenid: string): Promise<number> {
    const result = await this.q<ResultSetHeader>(
      `DELETE FROM ${this.t('activity_templates')} WHERE \`id\` = ? AND \`group_openid\` = ?`,
      [Math.trunc(id), groupOpenid],
    );
    return result.affectedRows;
  }

export async function bumpActivityTemplateUse(this: Database, id: number): Promise<void> {
    await this.q(
      `UPDATE ${this.t('activity_templates')} SET \`use_count\` = \`use_count\` + 1 WHERE \`id\` = ?`,
      [Math.trunc(id)],
    );
  }

/** 每 30 秒推一次状态：报名截止 → 进行中 → 已结束。手动改的状态不会被覆盖。 */
export async function tickActivities(this: Database): Promise<{ closed: number; started: number; finished: number }> {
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

export async function getActivitySignup(this: Database, activityId: number, openid: string): Promise<ActivitySignupRow | null> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`id\`, \`activity_id\` AS \`activityId\`, \`openid\`, \`name\`, \`note\`, \`status\`,
              DATE_FORMAT(\`signed_at\`, '%Y-%m-%d %H:%i:%s') AS \`signedAt\`
       FROM ${this.t('activity_signups')} WHERE \`activity_id\` = ? AND \`openid\` = ? LIMIT 1`,
      [Math.trunc(activityId), openid],
    );
    return rows[0] ? (rows[0] as unknown as ActivitySignupRow) : null;
  }

export async function listActivitySignups(this: Database, 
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

export async function countActivitySignups(this: Database, activityId: number): Promise<Record<ActivitySignupStatus, number>> {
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
export async function signupActivity(this: Database, input: {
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
export async function cancelActivitySignup(this: Database, 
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
export async function setActivitySignupStatus(this: Database, 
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
export async function activityStats(this: Database, activity: ActivityRow): Promise<ActivityStats> {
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
export async function listActivityStats(this: Database, groupOpenid: string, limit = 10): Promise<ActivityStats[]> {
    const rows = await this.listActivities(groupOpenid, [], limit);
    const out: ActivityStats[] = [];
    for (const row of rows) out.push(await this.activityStats(row));
    return out;
  }

export async function getGameData(this: Database, userOpenid: string): Promise<GameStatsRow | null> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`user_openid\` AS \`userOpenid\`, \`data_json\` AS \`dataJson\`,
              DATE_FORMAT(\`updated_at\`, '%Y-%m-%d %H:%i:%s') AS \`updatedAt\`
       FROM ${this.t('game_stats')} WHERE \`user_openid\` = ? LIMIT 1`, [userOpenid],
    );
    return (rows[0] as unknown as GameStatsRow) ?? null;
  }

export async function setGameData(this: Database, userOpenid: string, dataJson: string): Promise<void> {
    await this.q(
      `INSERT INTO ${this.t('game_stats')} (\`user_openid\`, \`data_json\`) VALUES (?, ?)
       ON DUPLICATE KEY UPDATE \`data_json\` = VALUES(\`data_json\`)`,
      [userOpenid, dataJson.slice(0, 100000)],
    );
  }

/** 写入一条抽卡流水。 */
export async function insertGachaLog(this: Database, input: Omit<GachaLogRow, 'id' | 'createdAt'>): Promise<void> {
    await this.q(
      `INSERT INTO ${this.t('gacha_logs')}
       (\`user_openid\`, \`name\`, \`scene\`, \`group_openid\`, \`card_id\`, \`card_name\`, \`rarity\`)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [input.userOpenid, input.name.slice(0, 100), input.scene, input.groupOpenid,
        input.cardId, input.cardName.slice(0, 100), input.rarity.slice(0, 4)],
    );
  }

/** 抽卡流水，可按用户与稀有度筛选，按时间倒序。 */
export async function getGachaLogs(this: Database, filter: { userOpenid?: string; rarity?: string; limit?: number; offset?: number } = {}): Promise<GachaLogRow[]> {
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
export async function getGachaStats(this: Database): Promise<GachaStats> {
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
export async function getGachaMemberStats(this: Database, user: string): Promise<GachaMemberStats> {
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

export async function getFeeds(this: Database, limit = 100): Promise<FeedRow[]> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`id\`, \`scene\`, \`openid\`, \`url\`, \`keyword\`, \`last_guid\` AS \`lastGuid\`, \`enabled\`,
              DATE_FORMAT(\`created_at\`, '%Y-%m-%d %H:%i:%s') AS \`createdAt\`
       FROM ${this.t('feeds')} WHERE \`enabled\` = 1 ORDER BY \`id\` LIMIT ${Math.max(1, Math.min(500, Math.floor(limit)))}`,
    );
    return rows as unknown as FeedRow[];
  }

export async function addFeed(this: Database, scene: Scene, openid: string, url: string, keyword: string): Promise<FeedRow> {
    const result = await this.q<ResultSetHeader>(
      `INSERT INTO ${this.t('feeds')} (\`scene\`, \`openid\`, \`url\`, \`keyword\`) VALUES (?, ?, ?, ?)`,
      [scene, openid, url, keyword],
    );
    return { id: Number(result.insertId), scene, openid, url, keyword, lastGuid: '', enabled: true, createdAt: '' };
  }

export async function updateFeedGuid(this: Database, id: number, lastGuid: string): Promise<void> {
    await this.q(`UPDATE ${this.t('feeds')} SET \`last_guid\` = ? WHERE \`id\` = ?`, [lastGuid, id]);
  }

export async function deleteFeed(this: Database, id: number): Promise<number> {
    const result = await this.q<ResultSetHeader>(`DELETE FROM ${this.t('feeds')} WHERE \`id\` = ?`, [id]);
    return result.affectedRows;
  }
