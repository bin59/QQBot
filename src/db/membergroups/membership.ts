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


/** 某位群友待过的群（新近活跃在前），档案页展示用；含已退群的群与退群时间。 */
export async function getMemberGroups(this: Database, openid: string): Promise<MemberGroupRow[]> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT mg.\`group_openid\` AS \`groupOpenid\`,
              COALESCE(NULLIF(g.\`name\`, ''), CONCAT('群 ', RIGHT(mg.\`group_openid\`, 6))) AS \`groupName\`,
              COALESCE(mg.\`group_card\`, '') AS \`card\`,
              mg.\`message_count\` AS \`messageCount\`,
              mg.\`in_group\` AS \`inGroup\`,
              CASE WHEN mg.\`left_at\` IS NULL THEN ''
                   ELSE DATE_FORMAT(mg.\`left_at\`, '%Y-%m-%d %H:%i:%s') END AS \`leftAt\`,
              COALESCE(mg.\`qq_uin\`, '') AS \`qqUin\`,
              CASE WHEN mg.\`join_at\` IS NULL THEN ''
                   ELSE DATE_FORMAT(mg.\`join_at\`, '%Y-%m-%d %H:%i:%s') END AS \`joinAt\`,
              CASE WHEN mg.\`last_speak_at\` IS NULL THEN ''
                   ELSE DATE_FORMAT(mg.\`last_speak_at\`, '%Y-%m-%d %H:%i:%s') END AS \`lastSpeakAt\`,
              COALESCE(mg.\`qun_role\`, 0) AS \`qunRole\`,
              COALESCE(mg.\`leave_kind\`, '') AS \`leaveKind\`,
              COALESCE(mg.\`kicked_by\`, '') AS \`kickedBy\`,
              COALESCE(DATE_FORMAT(mg.\`kicked_at\`, '%Y-%m-%d %H:%i:%s'), '') AS \`kickedAt\`,
              DATE_FORMAT(mg.\`first_seen\`, '%Y-%m-%d %H:%i:%s') AS \`firstSeen\`,
              DATE_FORMAT(mg.\`last_seen\`, '%Y-%m-%d %H:%i:%s') AS \`lastSeen\`
       FROM ${this.t('member_groups')} mg
       LEFT JOIN ${this.t('groups')} g ON g.\`group_openid\` = mg.\`group_openid\`
       WHERE mg.\`openid\` = ?
       ORDER BY mg.\`in_group\` DESC, mg.\`last_seen\` DESC`,
      [openid],
    );
    return rows.map((row) => ({
      groupOpenid: String(row.groupOpenid ?? ''),
      groupName: String(row.groupName ?? ''),
      card: String(row.card ?? ''),
      messageCount: Number(row.messageCount ?? 0),
      inGroup: Number(row.inGroup ?? 1) === 1,
      leftAt: String(row.leftAt ?? ''),
      qqUin: String(row.qqUin ?? ''),
      joinAt: String(row.joinAt ?? ''),
      lastSpeakAt: String(row.lastSpeakAt ?? ''),
      qunRole: Number(row.qunRole ?? 0),
      leaveKind: String(row.leaveKind ?? ''),
      kickedBy: String(row.kickedBy ?? ''),
      kickedAt: String(row.kickedAt ?? ''),
      firstSeen: String(row.firstSeen ?? ''),
      lastSeen: String(row.lastSeen ?? ''),
    }));
  }

/** 全库群友状态统计：总数 / 还在至少一个群 / 已退群 / 只有私聊记录（与当前筛选无关）。 */
export async function getMemberStatusStats(this: Database): Promise<{ total: number; active: number; left: number; kicked: number; c2cOnly: number }> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT COUNT(*) AS \`total\`,
              SUM(EXISTS (SELECT 1 FROM ${this.t('member_groups')} mg
                          WHERE mg.\`openid\` = m.\`openid\` AND mg.\`in_group\` = 1)) AS \`active\`,
              SUM(NOT EXISTS (SELECT 1 FROM ${this.t('member_groups')} mg
                              WHERE mg.\`openid\` = m.\`openid\` AND mg.\`in_group\` = 1)
                  AND EXISTS (SELECT 1 FROM ${this.t('member_groups')} mg2
                              WHERE mg2.\`openid\` = m.\`openid\`)) AS \`left\`,
              SUM(NOT EXISTS (SELECT 1 FROM ${this.t('member_groups')} mgk
                              WHERE mgk.\`openid\` = m.\`openid\` AND mgk.\`in_group\` = 1)
                  AND EXISTS (SELECT 1 FROM ${this.t('member_groups')} mgk2
                              WHERE mgk2.\`openid\` = m.\`openid\` AND mgk2.\`leave_kind\` = 'kicked')) AS \`kicked\`,
              SUM(NOT EXISTS (SELECT 1 FROM ${this.t('member_groups')} mg3
                              WHERE mg3.\`openid\` = m.\`openid\`)) AS \`c2cOnly\`
       FROM ${this.t('members')} m`,
    );
    return {
      total: Number(rows[0]?.total ?? 0),
      active: Number(rows[0]?.active ?? 0),
      left: Number(rows[0]?.left ?? 0),
      kicked: Number(rows[0]?.kicked ?? 0),
      c2cOnly: Number(rows[0]?.c2cOnly ?? 0),
    };
  }

/**
   * 有人进群（官方成员变动事件 / 同步官方名单）：建档 + 标记在这个群。
   * 只动归属和名字，不动发言数——刚进群还没说话。
   */
export async function markMemberJoined(this: Database, openid: string, groupOpenid: string, name = ''): Promise<void> {
    const id = String(openid ?? '').trim().slice(0, 255);
    const group = String(groupOpenid ?? '').trim().slice(0, 255);
    const nickname = String(name ?? '').trim().slice(0, 255);
    if (!id || !group) return;
    const prior = await this.q<RowDataPacket[]>(
      `SELECT (SELECT \`in_group\` FROM ${this.t('member_groups')} WHERE \`openid\` = ? AND \`group_openid\` = ? LIMIT 1) AS \`inGroup\`,
              (SELECT COALESCE(\`leave_kind\`, '') FROM ${this.t('member_groups')} WHERE \`openid\` = ? AND \`group_openid\` = ? LIMIT 1) AS \`leaveKind\`,
              (SELECT COALESCE(\`group_card\`, '') FROM ${this.t('member_groups')} WHERE \`openid\` = ? AND \`group_openid\` = ? LIMIT 1) AS \`groupCard\`,
              (SELECT \`group_name\` FROM ${this.t('members')} WHERE \`openid\` = ? LIMIT 1) AS \`groupName\``,
      [id, group, id, group, id, group, id],
    );
    await this.q(
      `INSERT INTO ${this.t('members')} (\`openid\`, \`name\`, \`scene\`, \`group_name\`, \`last_group_openid\`, \`message_count\`)
       VALUES (?, ?, 'group', ?, ?, 0)
       ON DUPLICATE KEY UPDATE
         \`name\` = IF(VALUES(\`name\`) = '', \`name\`, VALUES(\`name\`)),
         \`group_name\` = IF(VALUES(\`group_name\`) = '', \`group_name\`, VALUES(\`group_name\`)),
         \`last_group_openid\` = VALUES(\`last_group_openid\`)`,
      [id, nickname, nickname, group],
    );
    await this.q(
      `INSERT INTO ${this.t('member_groups')} (\`openid\`, \`group_openid\`, \`message_count\`, \`in_group\`, \`left_at\`, \`leave_kind\`, \`kicked_by\`, \`kicked_at\`, \`group_card\`)
       VALUES (?, ?, 0, 1, NULL, '', '', NULL, ?)
       ON DUPLICATE KEY UPDATE \`in_group\` = 1, \`left_at\` = NULL, \`leave_kind\` = '', \`kicked_by\` = '', \`kicked_at\` = NULL,
         \`group_card\` = IF(VALUES(\`group_card\`) = '', \`group_card\`, VALUES(\`group_card\`))`,
      [id, group, nickname],
    );
    await this.q(
      `INSERT INTO ${this.t('groups')} (\`group_openid\`, \`last_seen\`) VALUES (?, NOW(3))
       ON DUPLICATE KEY UPDATE \`last_seen\` = NOW(3)`,
      [group],
    );
    // 以前退出 / 被踢的人又进来了：记一条「回来了」
    const prevIn = prior[0]?.inGroup;
    if (prevIn !== null && prevIn !== undefined && Number(prevIn) === 0) {
      await this.recordMemberChange({
        openid: id, groupOpenid: group, field: 'inGroup',
        oldValue: String(prior[0]?.leaveKind ?? '') === 'kicked' ? '已被踢出' : '已退出',
        newValue: '在群', source: 'event',
      });
    }
    const priorCard = String(prior[0]?.groupCard ?? '');
    if (nickname && priorCard && priorCard !== nickname) {
      await this.recordMemberChange({
        openid: id, groupOpenid: group, field: 'groupName',
        oldValue: priorCard, newValue: nickname, source: 'event',
      });
    }
  }

/**
   * 有人退群：只标记、不删档——历史发言、积分、公会都还留着，档案里显示「已退群」。
   * 返回 true 表示这条归属以前是「在群」，这次真的变了（用来判重要不要记日志）。
   */
export async function markMemberLeft(this: Database, openid: string, groupOpenid: string): Promise<boolean> {
    const id = String(openid ?? '').trim().slice(0, 255);
    const group = String(groupOpenid ?? '').trim().slice(0, 255);
    if (!id || !group) return false;
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`in_group\` AS \`inGroup\`, COALESCE(\`leave_kind\`, '') AS \`leaveKind\`
       FROM ${this.t('member_groups')} WHERE \`openid\` = ? AND \`group_openid\` = ? LIMIT 1`,
      [id, group],
    );
    const result = await this.q<ResultSetHeader>(
      `UPDATE ${this.t('member_groups')}
       SET \`in_group\` = 0, \`left_at\` = COALESCE(\`left_at\`, NOW(3)),
           \`leave_kind\` = 'left', \`kicked_by\` = '', \`kicked_at\` = NULL
       WHERE \`openid\` = ? AND \`group_openid\` = ? AND \`in_group\` = 1`,
      [id, group],
    );
    if (Number(result.affectedRows ?? 0) === 0) {
      // 本来就不在群里（已退 / 已被踢），或事件里的 openid 从没在本群建档：不凭空造「已退出」行，
      // 避免事件 openid 口径与群成员档案不一致时误把在群的人标成已退出。
      return false;
    }
    // 自己退出（事件 / 同步发现）：标「已退出」，状态变更记一条
    await this.recordMemberChange({
      openid: id, groupOpenid: group, field: 'inGroup', oldValue: '在群', newValue: '已退出', source: 'event',
    });
    return true;
  }

  /**
   * 拿官方完整名单和本地比对：名单里有的标「在群」，名单里没有的标「已退群」。
   * 名单为空 / 明显不完整时直接返回 0，防止接口抽风把整群人误标成退群。
   * 先按完整名单一次算出缺席者，再按缺席者 IN 更新（不按分批 NOT IN，避免互相覆盖）。
   */
export async function markMissingMembers(this: Database, groupOpenid: string, officialOpenids: string[]): Promise<number> {
    const group = String(groupOpenid ?? '').trim().slice(0, 255);
    const ids = [...new Set(officialOpenids.map((id) => String(id ?? '').trim()).filter(Boolean))].slice(0, 5000);
    if (!group || ids.length < 10) return 0;
    const keep = new Set(ids);
    const activeRows = await this.q<RowDataPacket[]>(
      `SELECT \`openid\`, COALESCE(\`message_count\`, 0) AS \`messageCount\`,
              COALESCE(DATE_FORMAT(\`last_speak_at\`, '%Y-%m-%d %H:%i:%s'), '') AS \`lastSpeakAt\`,
              COALESCE(DATE_FORMAT(\`last_seen\`, '%Y-%m-%d %H:%i:%s'), '') AS \`lastSeen\`
       FROM ${this.t('member_groups')} WHERE \`group_openid\` = ? AND \`in_group\` = 1`,
      [group],
    );
    const recentCutoff = Date.now() - 30 * 86_400_000;
    const missing = activeRows
      .map((row) => ({
        openid: String(row.openid ?? ''),
        messageCount: Number(row.messageCount ?? 0),
        lastActive: Date.parse(String(row.lastSpeakAt || row.lastSeen || '').replace(' ', 'T') + '+08:00') || 0,
      }))
      // 有发言记录 / 近 30 天活跃的人不算缺席（名单不全时绝不误标退群）
      .filter((row) => row.openid && !keep.has(row.openid) && row.messageCount === 0 && row.lastActive < recentCutoff)
      .map((row) => row.openid);
    let marked = 0;
    for (let i = 0; i < missing.length; i += 500) {
      const chunk = missing.slice(i, i + 500);
      const marks = chunk.map(() => '?').join(',');
      const result = await this.q<ResultSetHeader>(
        `UPDATE ${this.t('member_groups')}
         SET \`in_group\` = 0, \`left_at\` = COALESCE(\`left_at\`, NOW(3)),
             \`leave_kind\` = 'left', \`kicked_by\` = '', \`kicked_at\` = NULL
         WHERE \`group_openid\` = ? AND \`in_group\` = 1 AND \`openid\` IN (${marks})`,
        [group, ...chunk],
      );
      marked += Number(result.affectedRows ?? 0);
      await this.recordMemberChanges(chunk.map((openid) => ({
        openid, groupOpenid: group, field: 'inGroup', oldValue: '在群', newValue: '已退出', source: 'sync',
      })));
    }
    return marked;
  }

/**
   * 把 Q 群管家（qun.qq.com）拉到的成员名单并进档案。
   *
   * 机器人手上只有 OpenID，Q 群那边只有 QQ 号，两边靠这三步对上：
   *   1. 本地已经记过这个 QQ 号 → 直接是它；
   *   2. 本地这个群里有人群名片（或 QQ 昵称）和名单里一模一样、且还没绑 QQ 号 → 认领；
   *   3. 都对不上 → 建一条 `qun:<QQ号>` 的新档案（发言数 0，等他自己说话再合并）。
   * 只补缺的字段（昵称 / 群名片 / 入群时间 / 最后发言 / 身份），不会覆盖已有发言数、积分、备注。
   *
   * `dryRun` 只算差异不写库；`markLeft` 才会把「名单里没有但仍标在群」的人标成已退群
   * （调用方要确认这次是真拉到了完整名单，不然会把整群人误标成退群）。
   */
