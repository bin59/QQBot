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


/** 最近一个有过消息的群 OpenID，给「同步群成员」兜底用。 */
export async function getLatestGroupOpenid(this: Database): Promise<string> {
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
export async function getGroups(this: Database): Promise<GroupRow[]> {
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
export async function saveGroupName(this: Database, groupOpenid: string, name: string): Promise<void> {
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

