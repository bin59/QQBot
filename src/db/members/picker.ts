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


export function memberPickWhere(this: Database, 
    query: string,
    filter: { group?: string; scene?: string; status?: string } = {},
  ): { clause: string; params: Array<string | number> } {
    const q = String(query ?? '').trim().slice(0, 64);
    const like = `%${q.replace(/[\\%_]/g, (ch) => `\\${ch}`)}%`;
    const where: string[] = [
      `(? = '' OR m.\`group_name\` LIKE ? OR m.\`c2c_name\` LIKE ? OR m.\`name\` LIKE ?
        OR b.\`playerName\` LIKE ? OR m.\`openid\` = ?
        OR EXISTS (SELECT 1 FROM ${this.t('member_groups')} mgx
                     LEFT JOIN ${this.t('groups')} gx ON gx.\`group_openid\` = mgx.\`group_openid\`
                   WHERE mgx.\`openid\` = m.\`openid\` AND (gx.\`name\` LIKE ? OR mgx.\`group_card\` LIKE ?)))`,
    ];
    const params: Array<string | number> = [q, like, like, like, like, q, like, like];
    const group = String(filter.group ?? '').trim().slice(0, 255);
    const status = filter.status === 'all' ? '' : filter.status === 'left' ? 'left' : 'active';
    if (group) {
      // 选了群：状态就按「在这个群里 / 已退出这个群」算
      const flag = status === 'left' ? ' AND mg.`in_group` = 0' : status === 'active' ? ' AND mg.`in_group` = 1' : '';
      where.push(`EXISTS (SELECT 1 FROM ${this.t('member_groups')} mg
                          WHERE mg.\`openid\` = m.\`openid\` AND mg.\`group_openid\` = ?${flag})`);
      params.push(group);
    } else if (status === 'active') {
      // 退了一个群但还在别的群的人不算退群；只有私聊过（没有群记录）的人照常能选
      where.push(`(NOT EXISTS (SELECT 1 FROM ${this.t('member_groups')} mg0
                               WHERE mg0.\`openid\` = m.\`openid\` AND mg0.\`in_group\` = 0)
                   OR EXISTS (SELECT 1 FROM ${this.t('member_groups')} mg1
                              WHERE mg1.\`openid\` = m.\`openid\` AND mg1.\`in_group\` = 1))`);
    } else if (status === 'left') {
      where.push(`EXISTS (SELECT 1 FROM ${this.t('member_groups')} mg2
                          WHERE mg2.\`openid\` = m.\`openid\` AND mg2.\`in_group\` = 0)
                  AND NOT EXISTS (SELECT 1 FROM ${this.t('member_groups')} mg3
                                  WHERE mg3.\`openid\` = m.\`openid\` AND mg3.\`in_group\` = 1)`);
    }
    if (filter.scene === 'c2c') {
      where.push("m.\`c2c_name\` <> ''");
    }
    return { clause: where.join(' AND '), params };
  }

/** 选人组件的数据源（群友档案精简版），分页：offset 用于「加载更多」。 */
export async function searchMemberPicks(this: Database, 
    query: string,
    limit = 20,
    filter: { group?: string; scene?: string; status?: string } = {},
    offset = 0,
  ): Promise<MemberPickRow[]> {
    const { clause, params } = this.memberPickWhere(query, filter);
    const rows = await this.q<RowDataPacket[]>(
      `SELECT m.\`openid\`, m.\`name\`, m.\`group_name\` AS \`groupName\`, m.\`c2c_name\` AS \`c2cName\`,
              m.\`message_count\` AS \`messageCount\`,
              DATE_FORMAT(m.\`last_seen\`, '%Y-%m-%d %H:%i:%s') AS \`lastSeen\`,
              COALESCE(b.\`playerName\`, '') AS \`gameName\`,
              COALESCE(gm.\`guild_id\`, 0) AS \`guildId\`,
              COALESCE(gu.\`name\`, '') AS \`guildName\`,
              COALESCE(gg.\`groupCount\`, 0) AS \`groupCount\`,
              COALESCE(gg.\`groupNames\`, '') AS \`groupNames\`,
              COALESCE(gg.\`groupList\`, '') AS \`groupList\`,
              COALESCE(gg.\`groupIds\`, '') AS \`groupIds\`,
              COALESCE(gg.\`activeGroups\`, 0) AS \`activeGroups\`,
              COALESCE(gg.\`leftGroups\`, 0) AS \`leftGroups\`
       FROM ${this.t('members')} m
       LEFT JOIN (
         SELECT \`qq_openid\`,
                SUBSTRING_INDEX(GROUP_CONCAT(\`player_name\` ORDER BY FIELD(\`platform\`, 'java', 'bedrock')), ',', 1) AS \`playerName\`
         FROM ${this.t('mc_bindings')} GROUP BY \`qq_openid\`
       ) b ON b.\`qq_openid\` = m.\`openid\`
       LEFT JOIN ${this.t('guild_members')} gm ON gm.\`user_openid\` = m.\`openid\`
       LEFT JOIN ${this.t('guilds')} gu ON gu.\`id\` = gm.\`guild_id\`
       LEFT JOIN (SELECT mg.\`openid\`,
                         COUNT(*) AS \`groupCount\`,
                         SUM(mg.\`in_group\` = 1) AS \`activeGroups\`,
                         SUM(mg.\`in_group\` = 0) AS \`leftGroups\`,
                         GROUP_CONCAT(COALESCE(NULLIF(g.\`name\`, ''), CONCAT('群 ', RIGHT(mg.\`group_openid\`, 6)))
                                      ORDER BY mg.\`last_seen\` DESC SEPARATOR '|') AS \`groupNames\`,
                         GROUP_CONCAT(CONCAT(IF(mg.\`in_group\` = 1, '+', IF(mg.\`leave_kind\` = 'kicked', 'x', '-')),
                                             COALESCE(NULLIF(g.\`name\`, ''), CONCAT('群 ', RIGHT(mg.\`group_openid\`, 6))))
                                      ORDER BY mg.\`last_seen\` DESC SEPARATOR '|') AS \`groupList\`,
                         GROUP_CONCAT(mg.\`group_openid\` ORDER BY mg.\`last_seen\` DESC SEPARATOR '|') AS \`groupIds\`
                  FROM ${this.t('member_groups')} mg
                  LEFT JOIN ${this.t('groups')} g ON g.\`group_openid\` = mg.\`group_openid\`
                  GROUP BY mg.\`openid\`) gg ON gg.\`openid\` = m.\`openid\`
       WHERE ${clause}
       ORDER BY (COALESCE(gg.\`activeGroups\`, 0) > 0) DESC, m.\`last_seen\` DESC
       LIMIT ? OFFSET ?`,
      [...params, limit, Math.max(0, Math.floor(offset))],
    );
    const out = rows.map((row) => ({
      openid: String(row.openid ?? ''),
      name: String(row.groupName || row.name || row.c2cName || ''),
      groupName: String(row.groupName ?? ''),
      gameName: String(row.gameName ?? ''),
      messageCount: Number(row.messageCount ?? 0),
      lastSeen: String(row.lastSeen ?? ''),
      guildId: Number(row.guildId ?? 0),
      guildName: String(row.guildName ?? ''),
      groupCount: Number(row.groupCount ?? 0),
      groupNames: String(row.groupNames ?? ''),
      groupList: String(row.groupList ?? ''),
      groupIds: String(row.groupIds ?? ''),
      activeGroups: Number(row.activeGroups ?? 0),
      leftGroups: Number(row.leftGroups ?? 0),
    }));
    // 选了具体的群：展示名优先用本群的群名片（每个群的名字单独记）
    const pickGroup = String(filter.group ?? '').trim().slice(0, 255);
    if (pickGroup && out.length > 0) {
      const cardRows = await this.q<RowDataPacket[]>(
        `SELECT \`openid\`, COALESCE(\`group_card\`, '') AS \`card\` FROM ${this.t('member_groups')}
         WHERE \`group_openid\` = ? AND \`openid\` IN (${out.map(() => '?').join(',')})`,
        [pickGroup, ...out.map((item) => item.openid)],
      );
      const cards = new Map<string, string>();
      for (const row of cardRows) {
        const card = String(row.card ?? '');
        if (card) cards.set(String(row.openid), card);
      }
      for (const item of out) {
        const card = cards.get(item.openid);
        if (card) { item.groupName = card; item.name = card; }
      }
    }
    return out;
  }

/** 选人组件的总数：同样的筛选条件算个 count，给界面显示「共 112 位 / 还有 N 位」。 */
export async function countMemberPicks(this: Database, 
    query: string,
    filter: { group?: string; scene?: string; status?: string } = {},
  ): Promise<number> {
    const { clause, params } = this.memberPickWhere(query, filter);
    const rows = await this.q<RowDataPacket[]>(
      `SELECT COUNT(*) AS \`n\` FROM ${this.t('members')} m
       LEFT JOIN (
         SELECT \`qq_openid\`,
                SUBSTRING_INDEX(GROUP_CONCAT(\`player_name\` ORDER BY FIELD(\`platform\`, 'java', 'bedrock')), ',', 1) AS \`playerName\`
         FROM ${this.t('mc_bindings')} GROUP BY \`qq_openid\`
       ) b ON b.\`qq_openid\` = m.\`openid\`
       WHERE ${clause}`,
      params,
    );
    return Number(rows[0]?.n ?? 0);
  }

/**
   * 把官方群成员名单补进成员表：**只插新人、只补空名字**，不动消息数与活跃时间。
   * 返回新增条数。
   */
