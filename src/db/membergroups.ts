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
    const existed = rows.length > 0;
    const result = await this.q<ResultSetHeader>(
      `UPDATE ${this.t('member_groups')}
       SET \`in_group\` = 0, \`left_at\` = COALESCE(\`left_at\`, NOW(3)),
           \`leave_kind\` = 'left', \`kicked_by\` = '', \`kicked_at\` = NULL
       WHERE \`openid\` = ? AND \`group_openid\` = ? AND \`in_group\` = 1`,
      [id, group],
    );
    if (Number(result.affectedRows ?? 0) === 0) {
      if (existed) return false; // 本来就不在群里（已退 / 已被踢），不重复记
      // 没发过言就退了：补一条「退群」记录，档案里能看出他来过
      await this.q(
        `INSERT INTO ${this.t('member_groups')} (\`openid\`, \`group_openid\`, \`message_count\`, \`in_group\`, \`left_at\`, \`leave_kind\`)
         VALUES (?, ?, 0, 0, NOW(3), 'left')
         ON DUPLICATE KEY UPDATE \`in_group\` = 0, \`left_at\` = COALESCE(\`left_at\`, NOW(3)), \`leave_kind\` = 'left'`,
        [id, group],
      );
      await this.recordMemberChange({
        openid: id, groupOpenid: group, field: 'inGroup', oldValue: '未建档', newValue: '已退出', source: 'event',
      });
      return false;
    }
    // 自己退出（事件 / 同步发现）：标「已退出」，状态变更记一条
    await this.recordMemberChange({
      openid: id, groupOpenid: group, field: 'inGroup', oldValue: '在群', newValue: '已退出', source: 'event',
    });
    return true;
  }

/**
   * 拿官方名单和本地比对：官方不在的人标记成「已退群」。
   * 名单为空直接返回 0——接口抽风时不能把整群人都标成退群。
   */
export async function markMissingMembers(this: Database, groupOpenid: string, officialOpenids: string[]): Promise<number> {
    const group = String(groupOpenid ?? '').trim().slice(0, 255);
    const ids = [...new Set(officialOpenids.map((id) => String(id ?? '').trim()).filter(Boolean))].slice(0, 5000);
    if (!group || ids.length === 0) return 0;
    const placeholders = ids.map(() => '?').join(',');
    // 先拿到会被标成退群的人（用来记变更历史），再统一更新
    const missingRows = await this.q<RowDataPacket[]>(
      `SELECT \`openid\` FROM ${this.t('member_groups')}
       WHERE \`group_openid\` = ? AND \`in_group\` = 1 AND \`openid\` NOT IN (${placeholders})`,
      [group, ...ids],
    );
    const result = await this.q<ResultSetHeader>(
      `UPDATE ${this.t('member_groups')}
       SET \`in_group\` = 0, \`left_at\` = COALESCE(\`left_at\`, NOW(3)),
           \`leave_kind\` = 'left', \`kicked_by\` = '', \`kicked_at\` = NULL
       WHERE \`group_openid\` = ? AND \`in_group\` = 1
         AND \`openid\` NOT IN (${placeholders})`,
      [group, ...ids],
    );
    const missing = missingRows.map((row) => String(row.openid ?? '')).filter(Boolean);
    if (missing.length > 0) {
      await this.recordMemberChanges(missing.map((openid) => ({
        openid, groupOpenid: group, field: 'inGroup', oldValue: '在群', newValue: '已退出', source: 'sync',
      })));
    }
    return Number(result.affectedRows ?? 0);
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
export async function importQunMembers(this: Database, input: {
    groupOpenid: string;
    groupCode?: string;
    rows: QunMemberRow[];
    dryRun?: boolean;
    markLeft?: boolean;
  }): Promise<QunImportResult> {
    const group = String(input.groupOpenid ?? '').trim().slice(0, 255);
    if (!group) throw new Error('缺少 groupOpenid');
    const groupCode = String(input.groupCode ?? '').trim().slice(0, 20);
    const dryRun = !!input.dryRun;
    const result: QunImportResult = {
      groupOpenid: group, groupCode, fetched: 0, added: 0, updated: 0, claimed: 0, rejoined: 0, left: 0,
      samples: [], dryRun,
    };

    // 同一个 QQ 号在名单里出现两次时只认第一条
    const byUin = new Map<string, QunMemberRow>();
    for (const row of input.rows ?? []) {
      const uin = String(row?.uin ?? '').trim();
      if (!/^\d{4,12}$/.test(uin) || byUin.has(uin)) continue;
      byUin.set(uin, row);
    }
    const list = [...byUin.values()];
    result.fetched = list.length;
    if (!list.length) return result;
    if (!dryRun && groupCode) await this.setGroupCode(group, groupCode);

    // 1) 已有的 QQ 号档案
    const existing = new Map<string, string>();
    const uins = list.map((row) => row.uin);
    for (let i = 0; i < uins.length; i += 200) {
      const chunk = uins.slice(i, i + 200);
      const rows = await this.q<RowDataPacket[]>(
        `SELECT \`openid\`, \`qq_uin\` AS \`uin\` FROM ${this.t('members')}
         WHERE \`qq_uin\` IN (${chunk.map(() => '?').join(',')})`,
        chunk,
      );
      for (const row of rows) existing.set(String(row.uin), String(row.openid));
    }

    // 2) 本群里还没绑 QQ 号的老档案，作为「认领」候选
    const candidates = await this.q<RowDataPacket[]>(
      `SELECT mg.\`openid\`, mg.\`qq_uin\` AS \`uin\`, mg.\`in_group\` AS \`inGroup\`,
              COALESCE(m.\`group_name\`, '') AS \`card\`, COALESCE(m.\`name\`, '') AS \`name\`
       FROM ${this.t('member_groups')} mg
       LEFT JOIN ${this.t('members')} m ON m.\`openid\` = mg.\`openid\`
       WHERE mg.\`group_openid\` = ?`,
      [group],
    );
    const byCard = new Map<string, string[]>();
    const byName = new Map<string, string[]>();
    const inGroupOf = new Map<string, boolean>();
    const push = (map: Map<string, string[]>, key: string, openid: string): void => {
      if (!key) return;
      const list2 = map.get(key) ?? [];
      if (!list2.includes(openid)) list2.push(openid);
      map.set(key, list2);
    };
    for (const row of candidates) {
      const openid = String(row.openid);
      inGroupOf.set(openid, Number(row.inGroup ?? 1) === 1);
      if (String(row.uin ?? '').trim()) continue;
      push(byCard, String(row.card ?? '').trim(), openid);
      push(byName, String(row.name ?? '').trim(), openid);
    }
    // 认领是「一对一」的：一个人被认走就不再参与下一行的匹配
    const claim = (map: Map<string, string[]>, key: string): string => {
      const list2 = map.get(key);
      if (!list2 || list2.length !== 1) return '';
      const openid = list2[0]!;
      const other = map.get(key)!;
      other.length = 0;
      for (const [, ids] of byCard) { const at = ids.indexOf(openid); if (at >= 0) ids.splice(at, 1); }
      for (const [, ids] of byName) { const at = ids.indexOf(openid); if (at >= 0) ids.splice(at, 1); }
      return openid;
    };

    const touched = new Set<string>();
    // 第一遍：先解析出每行要对谁动手（新增 / 认领 / 更新），这遍不写库
    type QunPlan = { row: QunMemberRow; openid: string; action: 'added' | 'updated' | 'claimed' };
    const plans: QunPlan[] = [];
    for (const row of list) {
      let openid = existing.get(row.uin) ?? '';
      let action: 'added' | 'updated' | 'claimed' = 'updated';
      if (!openid) {
        openid = claim(byCard, row.card.trim()) || claim(byName, row.nickname.trim());
        if (openid) action = 'claimed';
      }
      if (!openid) {
        openid = `qun:${row.uin}`;
        action = 'added';
      }
      const isNew = action === 'added';
      if (isNew) result.added += 1;
      else if (action === 'claimed') result.claimed += 1;
      else result.updated += 1;
      if (inGroupOf.get(openid) === false) result.rejoined += 1;
      touched.add(openid);
      if (result.samples.length < 20) {
        result.samples.push({
          action, uin: row.uin, openid,
          label: row.card || row.nickname || row.uin,
        });
      }
      plans.push({ row, openid, action });
    }
    if (dryRun) return result;

    // 第二遍：批量取旧值（每项字段一条「资料变更历史」），再统一落库
    const priorMember = new Map<string, { qqUin: string; groupName: string; name: string }>();
    const priorGroup = new Map<string, {
      qqUin: string; inGroup: boolean; leaveKind: string; joinAt: string; lastSpeakAt: string; qunRole: number; groupCard: string;
    }>();
    const planIds = [...new Set(plans.map((item) => item.openid))];
    for (let i = 0; i < planIds.length; i += 200) {
      const chunk = planIds.slice(i, i + 200);
      const marks = chunk.map(() => '?').join(',');
      const memRows = await this.q<RowDataPacket[]>(
        `SELECT \`openid\`, COALESCE(\`qq_uin\`, '') AS \`qqUin\`, COALESCE(\`group_name\`, '') AS \`groupName\`,
                COALESCE(\`name\`, '') AS \`name\`
         FROM ${this.t('members')} WHERE \`openid\` IN (${marks})`,
        chunk,
      );
      for (const row of memRows) {
        priorMember.set(String(row.openid), {
          qqUin: String(row.qqUin ?? ''), groupName: String(row.groupName ?? ''), name: String(row.name ?? ''),
        });
      }
      const grpRows = await this.q<RowDataPacket[]>(
        `SELECT \`openid\`, COALESCE(\`qq_uin\`, '') AS \`qqUin\`, \`in_group\` AS \`inGroup\`,
                COALESCE(\`leave_kind\`, '') AS \`leaveKind\`,
                COALESCE(DATE_FORMAT(\`join_at\`, '%Y-%m-%d %H:%i:%s'), '') AS \`joinAt\`,
                COALESCE(DATE_FORMAT(\`last_speak_at\`, '%Y-%m-%d %H:%i:%s'), '') AS \`lastSpeakAt\`,
                COALESCE(\`qun_role\`, 0) AS \`qunRole\`, COALESCE(\`group_card\`, '') AS \`groupCard\`
         FROM ${this.t('member_groups')} WHERE \`group_openid\` = ? AND \`openid\` IN (${marks})`,
        [group, ...chunk],
      );
      for (const row of grpRows) {
        priorGroup.set(String(row.openid), {
          qqUin: String(row.qqUin ?? ''), inGroup: Number(row.inGroup ?? 1) === 1,
          leaveKind: String(row.leaveKind ?? ''), joinAt: String(row.joinAt ?? ''),
          lastSpeakAt: String(row.lastSpeakAt ?? ''), qunRole: Number(row.qunRole ?? 0),
          groupCard: String(row.groupCard ?? ''),
        });
      }
    }

    const roleLabel = (role: number): string => (role === 2 ? '群主' : role === 1 ? '管理员' : '成员');
    const changes: Array<{
      openid: string; groupOpenid: string; field: string; oldValue: string; newValue: string; source: string;
    }> = [];

    for (const plan of plans) {
      const { row, openid, action } = plan;
      const isNew = action === 'added';
      const pm = priorMember.get(openid);
      const pg = priorGroup.get(openid);
      const card = String(row.card ?? '').trim();
      const nickname = String(row.nickname ?? '').trim();
      const role = Number(row.role ?? 0);

      if (isNew) {
        await this.q(
          `INSERT INTO ${this.t('members')}
             (\`openid\`, \`qq_uin\`, \`name\`, \`scene\`, \`group_name\`, \`c2c_name\`, \`last_group_openid\`, \`message_count\`)
           VALUES (?, ?, ?, 'group', ?, '', ?, 0)
           ON DUPLICATE KEY UPDATE
             \`qq_uin\` = VALUES(\`qq_uin\`),
             \`name\` = IF(\`name\` = '', VALUES(\`name\`), \`name\`),
             \`group_name\` = IF(\`group_name\` = '', VALUES(\`group_name\`), \`group_name\`),
             \`last_group_openid\` = VALUES(\`last_group_openid\`)`,
          [openid, row.uin, nickname || card, card, group],
        );
      } else {
        await this.q(
          `UPDATE ${this.t('members')} SET
             \`qq_uin\` = ?,
             \`name\` = IF(\`name\` = '', ?, \`name\`),
             \`group_name\` = CASE WHEN ? = '' THEN \`group_name\` ELSE ? END
           WHERE \`openid\` = ?`,
          [row.uin, nickname || card, card, card, openid],
        );
      }

      await this.q(
        `INSERT INTO ${this.t('member_groups')}
           (\`openid\`, \`group_openid\`, \`message_count\`, \`in_group\`, \`qq_uin\`, \`join_at\`, \`last_speak_at\`, \`qun_role\`, \`qun_synced_at\`, \`group_card\`)
         VALUES (?, ?, 0, 1, ?, ?, ?, ?, NOW(3), ?)
         ON DUPLICATE KEY UPDATE
           \`qq_uin\` = VALUES(\`qq_uin\`),
           \`join_at\` = COALESCE(VALUES(\`join_at\`), \`join_at\`),
           \`last_speak_at\` = COALESCE(VALUES(\`last_speak_at\`), \`last_speak_at\`),
           \`qun_role\` = VALUES(\`qun_role\`),
           \`qun_synced_at\` = NOW(3),
           \`group_card\` = IF(VALUES(\`group_card\`) = '', \`group_card\`, VALUES(\`group_card\`)),
           \`in_group\` = 1,
           \`left_at\` = NULL,
           \`leave_kind\` = '',
           \`kicked_by\` = '',
           \`kicked_at\` = NULL`,
        [openid, group, row.uin, row.joinAt, row.lastSpeakAt, role, card],
      );

      if (pg) {
        const oldCard = pg.groupCard || pm?.groupName || pm?.name || '';
        if (!pg.inGroup) {
          changes.push({
            openid, groupOpenid: group, field: 'inGroup',
            oldValue: pg.leaveKind === 'kicked' ? '已被踢出' : '已退出', newValue: '在群', source: 'qun',
          });
        }
        if (card && oldCard && card !== oldCard) {
          changes.push({ openid, groupOpenid: group, field: 'groupName', oldValue: oldCard, newValue: card, source: 'qun' });
        }
        const oldUin = pm?.qqUin || pg.qqUin || '';
        if (row.uin && oldUin !== row.uin) {
          changes.push({ openid, groupOpenid: group, field: 'qqUin', oldValue: oldUin, newValue: row.uin, source: 'qun' });
        }
        if (row.joinAt && row.joinAt !== pg.joinAt) {
          changes.push({ openid, groupOpenid: group, field: 'joinAt', oldValue: pg.joinAt, newValue: row.joinAt, source: 'qun' });
        }
        if (row.lastSpeakAt && row.lastSpeakAt !== pg.lastSpeakAt) {
          changes.push({
            openid, groupOpenid: group, field: 'lastSpeakAt',
            oldValue: pg.lastSpeakAt, newValue: row.lastSpeakAt, source: 'qun',
          });
        }
        if (role !== pg.qunRole) {
          changes.push({
            openid, groupOpenid: group, field: 'qunRole',
            oldValue: roleLabel(pg.qunRole), newValue: roleLabel(role), source: 'qun',
          });
        }
      }
    }
    if (changes.length > 0) await this.recordMemberChanges(changes);

    // 3) 对账：名单里没有、但本地还标着在群的人 → 已退群
    if (!dryRun && input.markLeft) {
      const ids = [...touched];
      for (let i = 0; i < ids.length; i += 500) {
        const chunk = ids.slice(i, i + 500);
        const marks = chunk.map(() => '?').join(',');
        const goneRows = await this.q<RowDataPacket[]>(
          `SELECT \`openid\` FROM ${this.t('member_groups')}
           WHERE \`group_openid\` = ? AND \`in_group\` = 1 AND \`openid\` NOT IN (${marks})`,
          [group, ...chunk],
        );
        const updated = await this.q<ResultSetHeader>(
          `UPDATE ${this.t('member_groups')}
           SET \`in_group\` = 0, \`left_at\` = COALESCE(\`left_at\`, NOW(3)),
               \`leave_kind\` = 'left', \`kicked_by\` = '', \`kicked_at\` = NULL
           WHERE \`group_openid\` = ? AND \`in_group\` = 1
             AND \`openid\` NOT IN (${marks})`,
          [group, ...chunk],
        );
        result.left += Number(updated.affectedRows ?? 0);
        const gone = goneRows.map((row) => String(row.openid ?? '')).filter(Boolean);
        if (gone.length > 0) {
          await this.recordMemberChanges(gone.map((openid) => ({
            openid, groupOpenid: group, field: 'inGroup', oldValue: '在群', newValue: '已退出', source: 'qun',
          })));
        }
      }
    }

    return result;
  }

/** 记住群号（qun.qq.com 的 gid），下次导入不用手填。 */
export async function setGroupCode(this: Database, groupOpenid: string, groupCode: string): Promise<void> {
    const id = String(groupOpenid ?? '').trim().slice(0, 255);
    const code = String(groupCode ?? '').trim().slice(0, 20);
    if (!id || !/^\d{5,12}$/.test(code)) return;
    await this.q(
      `INSERT INTO ${this.t('groups')} (\`group_openid\`, \`name\`, \`group_code\`, \`last_seen\`)
       VALUES (?, '', ?, NOW(3))
       ON DUPLICATE KEY UPDATE \`group_code\` = VALUES(\`group_code\`), \`last_seen\` = NOW(3)`,
      [id, code],
    );
  }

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

    const checkin = await this.getCheckin(`${scene}:${openid}`);
    const rankRows = checkin
      ? await this.q<RowDataPacket[]>(
          `SELECT COUNT(*) + 1 AS \`rank\` FROM ${this.t('checkins')} WHERE \`points\` > ?`,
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
