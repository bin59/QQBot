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

export async function addGuildRequest(this: Database, 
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

export async function listGuildRequests(this: Database, guildId: number, limit = 15): Promise<GuildRequestRow[]> {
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

export async function countGuildRequests(this: Database, guildId: number): Promise<number> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT COUNT(*) AS \`n\` FROM ${this.t('guild_requests')} WHERE \`guild_id\` = ?`,
      [guildId],
    );
    return Number(rows[0]?.n ?? 0);
  }

/** 公会列表批量取各公会待审申请数：一次 GROUP BY 替代逐行 COUNT。 */
export async function countGuildRequestsByGuild(this: Database, guildIds: number[]): Promise<Map<number, number>> {
    const ids = [...new Set(guildIds.map((id) => Number(id)).filter((id) => Number.isInteger(id) && id > 0))];
    const map = new Map<number, number>();
    if (ids.length === 0) return map;
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`guild_id\` AS \`id\`, COUNT(*) AS \`n\` FROM ${this.t('guild_requests')}
       WHERE \`guild_id\` IN (${ids.map(() => '?').join(',')}) GROUP BY \`guild_id\``,
      ids,
    );
    for (const row of rows) map.set(Number(row.id), Number(row.n ?? 0));
    return map;
}

export async function removeGuildRequest(this: Database, guildId: number, openid: string): Promise<number> {
    const result = await this.q<ResultSetHeader>(
      `DELETE FROM ${this.t('guild_requests')} WHERE \`guild_id\` = ? AND \`user_openid\` = ?`,
      [guildId, openid],
    );
    return result.affectedRows;
  }

/** 捐献积分：贡献 = 发言 + 捐献，两边一起加。 */
export async function addGuildDonation(this: Database, guildId: number, openid: string, points: number): Promise<number> {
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
export async function addGuildChatPoints(this: Database, entries: Array<{ openid: string; points: number; name?: string }>): Promise<number> {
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
export async function getGuildPlayerNames(this: Database, openids: string[]): Promise<Map<string, string>> {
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
