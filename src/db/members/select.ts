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


/** 成员列表的公共字段与联表，档案页详情也复用，保证列表与详情口径一致。 */
export function memberSelectSql(this: Database): string {
    return `SELECT m.\`openid\`, m.\`qq_uin\` AS \`qqUin\`, m.\`name\`, COALESCE(m.\`avatar\`, '') AS \`avatar\`, m.\`scene\`, m.\`message_count\` AS \`messageCount\`,
                   m.\`group_name\` AS \`groupName\`, m.\`c2c_name\` AS \`c2cName\`,
                   m.\`first_seen\` AS \`firstSeen\`, m.\`last_seen\` AS \`lastSeen\`,
                   COALESCE(c.\`points\`, 0) AS \`points\`, COALESCE(c.\`streak\`, 0) AS \`streak\`,
                   COALESCE(c.\`spentPoints\`, 0) AS \`spentPoints\`,
                   COALESCE(c.\`fishPoints\`, 0) AS \`fishPoints\`,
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
            LEFT JOIN (${this.unifiedCheckinSql()}) c ON c.\`openid\` = m.\`openid\`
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

export function normalizeMemberRow(this: Database, row: RowDataPacket): MemberRow {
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

