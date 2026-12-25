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

/** 成员列表的公共字段与联表，档案页详情也复用，保证列表与详情口径一致。 */
export function memberSelectSql(this: Database): string {
    return `SELECT m.\`openid\`, m.\`qq_uin\` AS \`qqUin\`, m.\`name\`, m.\`scene\`, m.\`message_count\` AS \`messageCount\`,
                   m.\`group_name\` AS \`groupName\`, m.\`c2c_name\` AS \`c2cName\`,
                   m.\`first_seen\` AS \`firstSeen\`, m.\`last_seen\` AS \`lastSeen\`,
                   COALESCE(c.\`points\`, 0) AS \`points\`, COALESCE(c.\`streak\`, 0) AS \`streak\`,
                   COALESCE(c.\`spent_points\`, 0) AS \`spentPoints\`,
                   COALESCE(c.\`fish_points\`, 0) AS \`fishPoints\`,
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
            LEFT JOIN ${this.t('checkins')} c ON c.\`key\` = CONCAT(m.\`scene\`, ':', m.\`openid\`)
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
              COALESCE(c.\`points\`, 0) AS \`points\`,
              COALESCE((SELECT GROUP_CONCAT(b.\`player_name\` ORDER BY b.\`platform\`, b.\`player_name\`)
                        FROM ${this.t('mc_bindings')} b WHERE b.\`qq_openid\` = mg.\`openid\`), '') AS \`gameNames\`
       FROM ${this.t('member_groups')} mg
       LEFT JOIN ${this.t('members')} m ON m.\`openid\` = mg.\`openid\`
       LEFT JOIN ${this.t('checkins')} c ON c.\`key\` = CONCAT('group:', mg.\`openid\`)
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
export async function ensureMembers(this: Database, 
    list: Array<{ openid: string; name: string; role?: number; joinedAt?: string }>,
    groupOpenid = '',
  ): Promise<number> {
    const rows = list
      .map((item) => ({
        openid: String(item.openid ?? '').slice(0, 255),
        name: String(item.name ?? '').slice(0, 255),
        // 官方「群成员列表」带的群身份（0 成员 / 1 管理员 / 2 群主）与入群时间；没给就是 -1 / ''
        role: typeof item.role === 'number' && item.role >= 0 && item.role <= 2 ? Math.trunc(item.role) : -1,
        joinedAt: String(item.joinedAt ?? '').slice(0, 19),
      }))
      .filter((item) => item.openid)
      .slice(0, 3000);
    if (rows.length === 0) return 0;
    const group = String(groupOpenid ?? '').trim().slice(0, 255);

    // 先记下官方名单里这些人的旧名字 / 本群旧归属 / 旧群身份与入群时间：后面写变更历史用（每个字段一条）
    const priorNames = new Map<string, string>();
    const priorGroups = new Map<string, { inGroup: boolean; leaveKind: string; qunRole: number; joinAt: string; groupCard: string }>();
    for (let i = 0; i < rows.length; i += 200) {
      const chunk = rows.slice(i, i + 200);
      const ids = chunk.map((item) => item.openid);
      const marks = ids.map(() => '?').join(',');
      const nameRows = await this.q<RowDataPacket[]>(
        `SELECT \`openid\`, \`group_name\` AS \`groupName\` FROM ${this.t('members')} WHERE \`openid\` IN (${marks})`,
        ids,
      );
      for (const row of nameRows) priorNames.set(String(row.openid), String(row.groupName ?? ''));
      if (!group) continue;
      const groupRows = await this.q<RowDataPacket[]>(
        `SELECT \`openid\`, \`in_group\` AS \`inGroup\`, COALESCE(\`leave_kind\`, '') AS \`leaveKind\`,
                COALESCE(\`qun_role\`, 0) AS \`qunRole\`, COALESCE(\`group_card\`, '') AS \`groupCard\`,
                IFNULL(DATE_FORMAT(\`join_at\`, '%Y-%m-%d %H:%i:%s'), '') AS \`joinAt\`
         FROM ${this.t('member_groups')} WHERE \`group_openid\` = ? AND \`openid\` IN (${marks})`,
        [group, ...ids],
      );
      for (const row of groupRows) {
        priorGroups.set(String(row.openid), {
          inGroup: Number(row.inGroup ?? 0) === 1, leaveKind: String(row.leaveKind ?? ''),
          qunRole: Number(row.qunRole ?? 0), joinAt: String(row.joinAt ?? ''),
          groupCard: String(row.groupCard ?? ''),
        });
      }
    }

    let added = 0;
    for (let i = 0; i < rows.length; i += 100) {
      const chunk = rows.slice(i, i + 100);
      const placeholders = chunk.map(() => '(?, ?, ?, ?)').join(', ');
      const params: string[] = [];
      for (const item of chunk) params.push(item.openid, item.name, item.name, 'group');
      const result = await this.q<ResultSetHeader>(
        `INSERT IGNORE INTO ${this.t('members')}
           (\`openid\`, \`name\`, \`group_name\`, \`scene\`)
         VALUES ${placeholders}`,
        params,
      );
      added += Number(result.affectedRows ?? 0);
    }

    // 老成员可能是私聊先入库、群名片空着，这里补一次空名字。
    for (let i = 0; i < rows.length; i += 100) {
      const chunk = rows.slice(i, i + 100).filter((item) => item.name);
      if (chunk.length === 0) continue;
      const ids = chunk.map(() => '?').join(', ');
      const cases = chunk.map(() => 'WHEN ? THEN ?').join(' ');
      const caseParams = chunk.flatMap((item) => [item.openid, item.name]);
      const idParams = chunk.map((item) => item.openid);
      await this.q(
        `UPDATE ${this.t('members')}
         SET \`group_name\` = CASE \`openid\` ${cases} ELSE \`group_name\` END
         WHERE \`openid\` IN (${ids}) AND \`group_name\` = ''`,
        [...caseParams, ...idParams],
      );
      await this.q(
        `UPDATE ${this.t('members')}
         SET \`name\` = CASE \`openid\` ${cases} ELSE \`name\` END
         WHERE \`openid\` IN (${ids}) AND \`name\` = ''`,
        [...caseParams, ...idParams],
      );
    }

    // 官方名单里名字变了（本群群名片改了）：更新并记一条变更历史（按本群的群名片比，不拿别的群比）
    for (const item of rows) {
      if (!item.name) continue;
      const pg = priorGroups.get(item.openid);
      const prior = pg ? pg.groupCard : (priorNames.get(item.openid) ?? '');
      if (prior && prior !== item.name) {
        await this.q(
          `UPDATE ${this.t('members')} SET \`group_name\` = ?, \`name\` = ? WHERE \`openid\` = ?`,
          [item.name, item.name, item.openid],
        );
        await this.recordMemberChange({
          openid: item.openid, groupOpenid: group, field: 'groupName',
          oldValue: prior, newValue: item.name, source: 'official',
        });
      }
    }

    // 官方名单里的人未必发过言，但确实在这个群：补一条「群归属」，筛选这个群时能看到他们。
    if (group) {
      for (let i = 0; i < rows.length; i += 100) {
        const chunk = rows.slice(i, i + 100);
        const placeholders = chunk.map(() => '(?, ?, 0, ?)').join(', ');
        const params: string[] = [];
        for (const item of chunk) params.push(item.openid, group, item.name);
        await this.q(
          `INSERT INTO ${this.t('member_groups')} (\`openid\`, \`group_openid\`, \`message_count\`, \`group_card\`)
           VALUES ${placeholders}
           ON DUPLICATE KEY UPDATE \`openid\` = \`openid\`, \`in_group\` = 1, \`left_at\` = NULL,
             \`leave_kind\` = '', \`kicked_by\` = '', \`kicked_at\` = NULL,
             \`group_card\` = IF(VALUES(\`group_card\`) = '', \`group_card\`, VALUES(\`group_card\`))`,
          params,
        );
        // 以前退出 / 被踢的人又回到名单里了：记一条「回来了」
        const back = chunk.filter((item) => {
          const prev = priorGroups.get(item.openid);
          return prev !== undefined && !prev.inGroup;
        });
        for (const item of back) {
          const prev = priorGroups.get(item.openid)!;
          await this.recordMemberChange({
            openid: item.openid, groupOpenid: group, field: 'inGroup',
            oldValue: prev.leaveKind === 'kicked' ? '已被踢出' : '已退出',
            newValue: '在群', source: 'official',
          });
        }
      }

      // 官方成员列表自带的群身份 / 入群时间：有就写回，变了记一条变更历史（字段名和 Q群导入一致：qunRole / joinAt）
      const roleName = (value: number): string => (value === 2 ? '群主' : value === 1 ? '管理员' : '成员');
      for (const item of rows) {
        const prev = priorGroups.get(item.openid) ?? { inGroup: true, leaveKind: '', qunRole: 0, joinAt: '', groupCard: '' };
        const sets: string[] = [];
        const params: Array<string | number> = [];
        if (item.role >= 0 && item.role !== prev.qunRole) {
          sets.push('\`qun_role\` = ?');
          params.push(item.role);
          await this.recordMemberChange({
            openid: item.openid, groupOpenid: group, field: 'qunRole',
            oldValue: roleName(prev.qunRole), newValue: roleName(item.role), source: 'official',
          });
        }
        if (item.joinedAt && item.joinedAt !== prev.joinAt) {
          sets.push('\`join_at\` = ?');
          params.push(item.joinedAt);
          await this.recordMemberChange({
            openid: item.openid, groupOpenid: group, field: 'joinAt',
            oldValue: prev.joinAt, newValue: item.joinedAt, source: 'official',
          });
        }
        if (sets.length === 0) continue;
        await this.q(
          `UPDATE ${this.t('member_groups')} SET ${sets.join(', ')}
           WHERE \`openid\` = ? AND \`group_openid\` = ?`,
          [...params, item.openid, group],
        );
      }
      await this.q(
        `INSERT INTO ${this.t('groups')} (\`group_openid\`, \`last_seen\`) VALUES (?, NOW(3))
         ON DUPLICATE KEY UPDATE \`last_seen\` = NOW(3)`,
        [group],
      );
    }
    return added;
  }
