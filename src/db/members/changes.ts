import type { RowDataPacket, ResultSetHeader } from 'mysql2/promise';
import type { Config } from '../../config';
import type { Logger, LogEntry } from '../../logger';
import type { MessageContext, Scene } from '../../types';
import {
  CHALLENGE_SIGNUP_HOURS, GUILD_WAR_MISSIONS, LANE_TARGET, LANES, LIVE_HOURS, READY_TIMEOUT_HOURS,
  SEASON_DAYS, SIGNUP_HOURS, WAR_CHAT_POINTS, WAR_DONATE_CAP, WAR_DONATE_RATE, WAR_REWARD,
  WAR_SIGNUPS, WAR_STARTERS, laneLabel, rewardFor, seasonPointsFor,
} from '../../guildwar';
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
} from '../types';
import type { Database } from '../../db';

// 由 src/db.ts 按域拆出；通过 Object.assign 挂到 Database.prototype，方法名与签名完全不变。


/** 某位群友的改名历史（新的在前）。 */
export async function getMemberNames(this: Database, openid: string, limit = 30): Promise<MemberNameRow[]> {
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
export async function recordMemberChange(this: Database, input: {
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
export async function recordMemberChanges(this: Database, items: Array<{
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
export async function getMemberChanges(this: Database, openid: string, limit = 200): Promise<MemberChangeRow[]> {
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
