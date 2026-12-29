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


export async function markMembersKicked(this: Database, groupOpenid: string, openids: string[], by = ''): Promise<number> {
    const group = String(groupOpenid ?? '').trim().slice(0, 255);
    const ids = [...new Set((openids ?? []).map((id) => String(id ?? '').trim()).filter(Boolean))].slice(0, 2000);
    if (!group || ids.length === 0) return 0;
    const byText = String(by ?? '').slice(0, 255);
    const before = new Map<string, boolean>();
    for (let i = 0; i < ids.length; i += 200) {
      const chunk = ids.slice(i, i + 200);
      const rows = await this.q<RowDataPacket[]>(
        `SELECT \`openid\`, \`in_group\` AS \`inGroup\`, COALESCE(\`leave_kind\`, '') AS \`leaveKind\`
         FROM ${this.t('member_groups')} WHERE \`group_openid\` = ? AND \`openid\` IN (${chunk.map(() => '?').join(',')})`,
        [group, ...chunk],
      );
      for (const row of rows) before.set(String(row.openid), Number(row.inGroup) === 1);
    }
    for (let i = 0; i < ids.length; i += 100) {
      const chunk = ids.slice(i, i + 100);
      // 一条语句同时处理「已有记录」与「没建过档」：都标成被踢，档案本身留着
      const values = chunk.map(() => "(?, ?, 0, 0, NOW(3), 'kicked', ?, NOW(3))").join(', ');
      const params: string[] = [];
      for (const id of chunk) params.push(id, group, byText);
      await this.q(
        `INSERT INTO ${this.t('member_groups')}
           (\`openid\`, \`group_openid\`, \`message_count\`, \`in_group\`, \`left_at\`, \`leave_kind\`, \`kicked_by\`, \`kicked_at\`)
         VALUES ${values}
         ON DUPLICATE KEY UPDATE
           \`in_group\` = 0, \`left_at\` = COALESCE(\`left_at\`, NOW(3)),
           \`leave_kind\` = 'kicked', \`kicked_by\` = VALUES(\`kicked_by\`), \`kicked_at\` = NOW(3)`,
        params,
      );
    }
    await this.recordMemberChanges(ids.map((id) => ({
      openid: id, groupOpenid: group, field: 'inGroup',
      oldValue: before.get(id) === false ? '已退出' : '在群',
      newValue: byText ? `已被踢出（${byText}）` : '已被踢出',
      source: 'kick',
    })));
    return ids.length;
  }

/**
   * 后台「批量管理」筛人用：某群里所有人的群内档案 + 积分 + 绑定的游戏名。
   * 包含已退群 / 已被踢的人（调用方按 includeLeft 过滤）。
   */
export async function listGroupMemberProfiles(this: Database, groupOpenid: string): Promise<MemberGroupProfileRow[]> {
    const group = String(groupOpenid ?? '').trim().slice(0, 255);
    if (!group) return [];
    const rows = await this.q<RowDataPacket[]>(
      `SELECT mg.\`openid\`,
              COALESCE(NULLIF(mg.\`group_card\`, ''), NULLIF(m.\`group_name\`, ''), NULLIF(m.\`name\`, ''), mg.\`openid\`) AS \`name\`,
              COALESCE(NULLIF(m.\`qq_uin\`, ''), mg.\`qq_uin\`, '') AS \`qqUin\`,
              mg.\`message_count\` AS \`messageCount\`,
              mg.\`in_group\` AS \`inGroup\`,
              COALESCE(mg.\`leave_kind\`, '') AS \`leaveKind\`,
              COALESCE(DATE_FORMAT(mg.\`last_seen\`, '%Y-%m-%d %H:%i:%s'), '') AS \`lastSeen\`,
              COALESCE(DATE_FORMAT(mg.\`last_speak_at\`, '%Y-%m-%d %H:%i:%s'), '') AS \`lastSpeakAt\`,
              COALESCE(DATE_FORMAT(mg.\`join_at\`, '%Y-%m-%d %H:%i:%s'), '') AS \`joinAt\`,
              COALESCE(mg.\`qun_role\`, 0) AS \`qunRole\`,
              COALESCE(m.\`avatar\`, '') AS \`avatar\`,
              COALESCE(c.\`points\`, 0) AS \`points\`,
              COALESCE((SELECT GROUP_CONCAT(b.\`player_name\` ORDER BY b.\`platform\`, b.\`player_name\`)
                        FROM ${this.t('mc_bindings')} b WHERE b.\`qq_openid\` = mg.\`openid\`), '') AS \`gameNames\`
       FROM ${this.t('member_groups')} mg
       LEFT JOIN ${this.t('members')} m ON m.\`openid\` = mg.\`openid\`
       LEFT JOIN (${this.unifiedCheckinSql()}) c ON c.\`openid\` = mg.\`openid\`
       WHERE mg.\`group_openid\` = ?
       ORDER BY mg.\`in_group\` DESC, mg.\`last_seen\` DESC
       LIMIT 5000`,
      [group],
    );
    return rows.map((row) => ({
      openid: String(row.openid ?? ''),
      name: String(row.name ?? ''),
      qqUin: String(row.qqUin ?? ''),
      messageCount: Number(row.messageCount ?? 0),
      inGroup: Number(row.inGroup ?? 0) === 1,
      leaveKind: String(row.leaveKind ?? ''),
      lastSeen: String(row.lastSeen ?? ''),
      lastSpeakAt: String(row.lastSpeakAt ?? ''),
      joinAt: String(row.joinAt ?? ''),
      qunRole: Number(row.qunRole ?? 0),
      points: Number(row.points ?? 0),
      avatar: String(row.avatar ?? ''),
      gameNames: String(row.gameNames ?? ''),
    }));
  }

/**
   * sort: messages 发言数 / points 积分 / recent 最近活跃 / commands 命令数.
   * filter.group 传群 OpenID 只看那个群的人；filter.scene 传 group / c2c 按最近场景筛；
   * filter.status 传 active（还在群）/ left（已退群）只挑对应状态的档案。
   * limit <= 0 表示不限制条数（「显示全部」/ 全量导出用）。
   */
export async function getMembers(this: Database, 
    limit: number,
    sort = 'messages',
    filter: { scene?: string; group?: string; status?: string } = {},
  ): Promise<MemberRow[]> {
    const order = sort === 'points' ? '`points` DESC'
      : sort === 'recent' ? '`lastSeen` DESC'
        : sort === 'commands' ? '`commandCount` DESC'
          : '`messageCount` DESC';
    const where: string[] = [];
    const params: Array<string | number> = [];
    if (filter.scene === 'c2c') {
      // 「私聊」按有没有私聊过算，而不是「最近一次是私聊」——不然群里聊两句就消失了
      where.push("m.`c2c_name` <> ''");
    } else if (filter.scene === 'group') {
      where.push(`EXISTS (SELECT 1 FROM ${this.t('member_groups')} mg WHERE mg.\`openid\` = m.\`openid\`)`);
    }
    const status = filter.status === 'active' || filter.status === 'left' ? filter.status : '';
    const group = String(filter.group ?? '').trim().slice(0, 255);
    if (group) {
      // 选了具体的群：状态跟着这个群走（在这个群 / 已退出这个群）
      const inGroup = status === 'active' ? ' AND mg.`in_group` = 1' : status === 'left' ? ' AND mg.`in_group` = 0' : '';
      where.push(`EXISTS (SELECT 1 FROM ${this.t('member_groups')} mg
                          WHERE mg.\`openid\` = m.\`openid\` AND mg.\`group_openid\` = ?${inGroup})`);
      params.push(group);
    } else if (status === 'active') {
      where.push(`EXISTS (SELECT 1 FROM ${this.t('member_groups')} mg
                          WHERE mg.\`openid\` = m.\`openid\` AND mg.\`in_group\` = 1)`);
    } else if (status === 'left') {
      // 一个群都不在了才算「已退群」：退了一个群但还在另一个群的人不算
      where.push(`EXISTS (SELECT 1 FROM ${this.t('member_groups')} mg WHERE mg.\`openid\` = m.\`openid\`)
                  AND NOT EXISTS (SELECT 1 FROM ${this.t('member_groups')} mg2
                                  WHERE mg2.\`openid\` = m.\`openid\` AND mg2.\`in_group\` = 1)`);
    }
    const clause = where.length > 0 ? ` WHERE ${where.join(' AND ')}` : '';
    const limitClause = limit > 0 ? ' LIMIT ?' : '';
    const rows = await this.q<RowDataPacket[]>(
      `${this.memberSelectSql()}${clause} ORDER BY \`favorite\` DESC, ${order}${limitClause}`,
      limit > 0 ? [...params, limit] : params,
    );
    const members = rows.map((row) => this.normalizeMemberRow(row));
    if (group && members.length > 0) {
      // 选了具体的群：展示名用「本群的群名片」（每个群的群友名字不一样，单独记）
      const cards = new Map<string, string>();
      const ids = members.map((item) => item.openid);
      for (let i = 0; i < ids.length; i += 500) {
        const chunk = ids.slice(i, i + 500);
        const cardRows = await this.q<RowDataPacket[]>(
          `SELECT \`openid\`, COALESCE(\`group_card\`, '') AS \`card\` FROM ${this.t('member_groups')}
           WHERE \`group_openid\` = ? AND \`openid\` IN (${chunk.map(() => '?').join(',')})`,
          [group, ...chunk],
        );
        for (const row of cardRows) {
          const card = String(row.card ?? '');
          if (card) cards.set(String(row.openid), card);
        }
      }
      for (const item of members) {
        const card = cards.get(item.openid);
        if (card) item.groupName = card;
      }
    }
    return members;
  }

/**
   * 后台「选群友」组件的筛选条件：群昵称 / QQ 名字 / 游戏角色 / 群名 / OpenID 都认。
   * filter.group 传群 OpenID 只搜那个群的人；filter.scene 传 'c2c' 只看私聊过的；
   * filter.status 默认 active（排除已退群的人），传 'all' 就不过滤，传 'left' 只看已退群的。
   */
