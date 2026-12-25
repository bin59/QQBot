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

// ---------- 防刷屏 / 群管 ----------
export async function getModSetting(this: Database, groupOpenid: string): Promise<ModSettingRow> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`group_openid\` AS \`groupOpenid\`, \`enabled\`, \`rate_limit\` AS \`rateLimit\`,
              \`repeat_limit\` AS \`repeatLimit\`, \`action\`, \`mute_seconds\` AS \`muteSeconds\`,
              \`blacklist_json\` AS \`blacklistJson\`,
              DATE_FORMAT(\`updated_at\`, '%Y-%m-%d %H:%i:%s') AS \`updatedAt\`
       FROM ${this.t('mod_settings')} WHERE \`group_openid\` = ? LIMIT 1`, [groupOpenid],
    );
    return (rows[0] as unknown as ModSettingRow) ?? {
      groupOpenid, enabled: true, rateLimit: 20, repeatLimit: 5,
      action: 'warn', muteSeconds: 60, blacklistJson: '[]', updatedAt: '',
    };
  }

export async function setModSetting(this: Database, setting: ModSettingRow): Promise<void> {
    await this.q(
      `INSERT INTO ${this.t('mod_settings')}
       (\`group_openid\`, \`enabled\`, \`rate_limit\`, \`repeat_limit\`, \`action\`, \`mute_seconds\`, \`blacklist_json\`)
       VALUES (?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE \`enabled\` = VALUES(\`enabled\`), \`rate_limit\` = VALUES(\`rate_limit\`),
         \`repeat_limit\` = VALUES(\`repeat_limit\`), \`action\` = VALUES(\`action\`),
         \`mute_seconds\` = VALUES(\`mute_seconds\`), \`blacklist_json\` = VALUES(\`blacklist_json\`)`,
      [
        setting.groupOpenid, setting.enabled ? 1 : 0, setting.rateLimit, setting.repeatLimit,
        setting.action, setting.muteSeconds, setting.blacklistJson,
      ],
    );
  }

export async function insertViolation(this: Database, entry: Omit<ViolationRow, 'id' | 'createdAt'>): Promise<void> {
    await this.q(
      `INSERT INTO ${this.t('mod_violations')} (\`group_openid\`, \`user_openid\`, \`reason\`, \`action\`)
       VALUES (?, ?, ?, ?)`,
      [entry.groupOpenid, entry.userOpenid, entry.reason, entry.action],
    );
  }

export async function getViolations(this: Database, groupOpenid: string, limit = 100): Promise<ViolationRow[]> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`id\`, \`group_openid\` AS \`groupOpenid\`, \`user_openid\` AS \`userOpenid\`,
              \`reason\`, \`action\`,
              DATE_FORMAT(\`created_at\`, '%Y-%m-%d %H:%i:%s') AS \`createdAt\`
       FROM ${this.t('mod_violations')} WHERE \`group_openid\` = ?
       ORDER BY \`id\` DESC LIMIT ${Math.max(1, Math.min(500, Math.floor(limit)))}`, [groupOpenid],
    );
    return rows as unknown as ViolationRow[];
  }

// ---------- 禁言 ----------
/** 写一条禁言/解禁记录；expireAt 用 'YYYY-MM-DD HH:mm:ss' 本地时间。 */
export async function insertMute(this: Database, entry: {
    groupOpenid: string;
    memberOpenid: string;
    memberName?: string;
    action: 'mute' | 'unmute';
    seconds?: number;
    reason?: string;
    operatorOpenid?: string;
    operatorName?: string;
    expireAt?: string;
  }): Promise<void> {
    await this.q(
      `INSERT INTO ${this.t('mutes')}
       (\`group_openid\`, \`member_openid\`, \`member_name\`, \`action\`, \`seconds\`, \`reason\`,
        \`operator_openid\`, \`operator_name\`, \`expire_at\`)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        String(entry.groupOpenid).slice(0, 255),
        String(entry.memberOpenid).slice(0, 255),
        String(entry.memberName ?? '').slice(0, 100),
        entry.action,
        Math.max(0, Math.floor(entry.seconds ?? 0)),
        String(entry.reason ?? '').slice(0, 255),
        String(entry.operatorOpenid ?? '').slice(0, 255),
        String(entry.operatorName ?? '').slice(0, 100),
        entry.expireAt ? entry.expireAt : null,
      ],
    );
  }

/** 当前仍在禁言中的成员（按到期时间升序）；groupOpenid 为空时统计所有群。 */
export async function getActiveMutes(this: Database, now: string, groupOpenid = '', limit = 100): Promise<MuteRow[]> {
    const size = Math.max(1, Math.min(500, Math.floor(limit)));
    const rows = await this.q<RowDataPacket[]>(
      `SELECT m.\`id\`, m.\`group_openid\` AS \`groupOpenid\`, m.\`member_openid\` AS \`memberOpenid\`,
              m.\`member_name\` AS \`memberName\`, m.\`action\`, m.\`seconds\`, m.\`reason\`,
              m.\`operator_openid\` AS \`operatorOpenid\`, m.\`operator_name\` AS \`operatorName\`,
              COALESCE(DATE_FORMAT(m.\`expire_at\`, '%Y-%m-%d %H:%i:%s'), '') AS \`expireAt\`,
              m.\`revoked\`, DATE_FORMAT(m.\`created_at\`, '%Y-%m-%d %H:%i:%s') AS \`createdAt\`
       FROM ${this.t('mutes')} m
       JOIN (
         SELECT \`member_openid\`, MAX(\`id\`) AS \`mid\` FROM ${this.t('mutes')}
         WHERE \`action\` = 'mute'${groupOpenid ? ' AND `group_openid` = ?' : ''}
         GROUP BY \`member_openid\`
       ) t ON t.\`mid\` = m.\`id\`
       WHERE m.\`revoked\` = 0 AND m.\`expire_at\` IS NOT NULL AND m.\`expire_at\` > ?
         ${groupOpenid ? 'AND m.`group_openid` = ?' : ''}
       ORDER BY m.\`expire_at\` ASC LIMIT ?`,
      groupOpenid ? [groupOpenid, now, groupOpenid, size] : [now, size],
    );
    return (rows as unknown as MuteRow[]).map((row) => ({ ...row, revoked: Number(row.revoked) === 1 }));
  }

/** 某位成员当前是否还在禁言中（跨群取最新一条）。 */
export async function getActiveMuteOf(this: Database, memberOpenid: string, now: string): Promise<MuteRow | null> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`id\`, \`group_openid\` AS \`groupOpenid\`, \`member_openid\` AS \`memberOpenid\`,
              \`member_name\` AS \`memberName\`, \`action\`, \`seconds\`, \`reason\`,
              \`operator_openid\` AS \`operatorOpenid\`, \`operator_name\` AS \`operatorName\`,
              COALESCE(DATE_FORMAT(\`expire_at\`, '%Y-%m-%d %H:%i:%s'), '') AS \`expireAt\`,
              \`revoked\`, DATE_FORMAT(\`created_at\`, '%Y-%m-%d %H:%i:%s') AS \`createdAt\`
       FROM ${this.t('mutes')}
       WHERE \`member_openid\` = ? AND \`action\` = 'mute' AND \`revoked\` = 0 AND \`expire_at\` > ?
       ORDER BY \`id\` DESC LIMIT 1`,
      [memberOpenid, now],
    );
    const row = rows[0] as unknown as MuteRow | undefined;
    return row ? { ...row, revoked: Number(row.revoked) === 1 } : null;
  }

/** 把某成员未撤销的禁言全部标记为已撤销，返回影响行数。 */
export async function revokeMutes(this: Database, groupOpenid: string, memberOpenid: string): Promise<number> {
    const result = await this.q<ResultSetHeader>(
      `UPDATE ${this.t('mutes')} SET \`revoked\` = 1
       WHERE \`group_openid\` = ? AND \`member_openid\` = ? AND \`action\` = 'mute' AND \`revoked\` = 0`,
      [groupOpenid, memberOpenid],
    );
    return result.affectedRows ?? 0;
  }

/** 禁言审计记录（新的在前）；groupOpenid 为空时取所有群。 */
export async function getMuteHistory(this: Database, groupOpenid = '', limit = 50): Promise<MuteRow[]> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`id\`, \`group_openid\` AS \`groupOpenid\`, \`member_openid\` AS \`memberOpenid\`,
              \`member_name\` AS \`memberName\`, \`action\`, \`seconds\`, \`reason\`,
              \`operator_openid\` AS \`operatorOpenid\`, \`operator_name\` AS \`operatorName\`,
              COALESCE(DATE_FORMAT(\`expire_at\`, '%Y-%m-%d %H:%i:%s'), '') AS \`expireAt\`,
              \`revoked\`, DATE_FORMAT(\`created_at\`, '%Y-%m-%d %H:%i:%s') AS \`createdAt\`
       FROM ${this.t('mutes')}
       ${groupOpenid ? 'WHERE `group_openid` = ?' : ''}
       ORDER BY \`id\` DESC LIMIT ?`,
      groupOpenid
        ? [groupOpenid, Math.max(1, Math.min(500, Math.floor(limit)))]
        : [Math.max(1, Math.min(500, Math.floor(limit)))],
    );
    return (rows as unknown as MuteRow[]).map((row) => ({ ...row, revoked: Number(row.revoked) === 1 }));
  }

/** 群友最近一次发言所在的群，网页上点「禁言」时用来定位群。 */
export async function getMemberGroup(this: Database, openid: string): Promise<string> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`group_openid\` AS \`groupOpenid\` FROM ${this.t('messages')}
       WHERE \`user_openid\` = ? AND \`group_openid\` <> ''
       ORDER BY \`id\` DESC LIMIT 1`,
      [openid],
    );
    return String(rows[0]?.groupOpenid ?? '');
  }

/**
   * 按名字找群友（先精确后模糊），用于 /禁言 昵称。
   * 群名片和 QQ 名字都认，返回时优先给群名片（群里的操作看着更顺眼）。
   */
export async function findMembersByName(this: Database, name: string, limit = 5): Promise<Array<{ openid: string; name: string; scene: string }>> {
    const keyword = name.trim();
    if (!keyword) return [];
    const size = Math.max(1, Math.min(20, Math.floor(limit)));
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`openid\`,
              COALESCE(NULLIF(\`group_name\`, ''), NULLIF(\`name\`, ''), \`c2c_name\`) AS \`name\`,
              \`scene\`
       FROM ${this.t('members')}
       WHERE \`name\` = ? OR \`group_name\` = ? OR \`c2c_name\` = ?
       ORDER BY \`last_seen\` DESC LIMIT ?`,
      [keyword, keyword, keyword, size],
    );
    if (rows.length > 0) {
      return rows as unknown as Array<{ openid: string; name: string; scene: string }>;
    }
    const fuzzy = await this.q<RowDataPacket[]>(
      `SELECT \`openid\`,
              COALESCE(NULLIF(\`group_name\`, ''), NULLIF(\`name\`, ''), \`c2c_name\`) AS \`name\`,
              \`scene\`
       FROM ${this.t('members')}
       WHERE \`name\` LIKE ? OR \`group_name\` LIKE ? OR \`c2c_name\` LIKE ?
       ORDER BY \`last_seen\` DESC LIMIT ?`,
      [`%${keyword}%`, `%${keyword}%`, `%${keyword}%`, size],
    );
    return fuzzy as unknown as Array<{ openid: string; name: string; scene: string }>;
  }
