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


export async function getMember(this: Database, openid: string, scene = ''): Promise<MemberRow | null> {
    const rows = await this.q<RowDataPacket[]>(
      `${this.memberSelectSql()} WHERE m.\`openid\` = ? AND m.\`scene\` = ? LIMIT 1`,
      [openid, scene],
    );
    return rows[0] ? this.normalizeMemberRow(rows[0]!) : null;
  }

/** 保存群友备注/标签/收藏；标签自动去重、限长，空备注不覆盖原值由调用方控制。 */
export async function saveMemberProfile(this: Database, 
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
export async function getMemberMessages(this: Database, openid: string, limit = 10): Promise<MessageRow[]> {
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
export async function getMemberDetail(this: Database, openid: string, scene = ''): Promise<MemberDetail> {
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

    const checkin = await this.getUnifiedCheckin(openid);
    const rankRows = checkin
      ? await this.q<RowDataPacket[]>(
          `SELECT COUNT(*) + 1 AS \`rank\` FROM (${this.unifiedCheckinSql()}) u WHERE u.\`points\` > ?`,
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
      groups: await this.getMemberGroups(openid),
      changes: await this.getMemberChanges(openid, 200),
    };
  }
