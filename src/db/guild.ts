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

// ---- 公会 ----
/** 公会行 + 成员数 / 总贡献两个聚合值，单条查询也走这套列。 */
export function guildColumns(this: Database): string {
    const members = this.t('guild_members');
    return [
      'g.`id`, g.`name`, g.`notice`, g.`description`, g.`owner_openid` AS `ownerOpenid`,',
      "g.`join_mode` AS `joinMode`, DATE_FORMAT(g.`created_at`, '%Y-%m-%d %H:%i:%s') AS `createdAt`,",
      `(SELECT COUNT(*) FROM ${members} gm WHERE gm.\`guild_id\` = g.\`id\`) AS \`memberCount\`,`,
      `(SELECT COALESCE(SUM(gm.\`contribution\`), 0) FROM ${members} gm WHERE gm.\`guild_id\` = g.\`id\`) AS \`contribution\``,
    ].join(' ');
  }

export function normalizeGuild(this: Database, row: RowDataPacket): GuildRow {
    return {
      id: Number(row.id),
      name: String(row.name ?? ''),
      notice: String(row.notice ?? ''),
      description: String(row.description ?? ''),
      ownerOpenid: String(row.ownerOpenid ?? ''),
      joinMode: String(row.joinMode) === 'approve' ? 'approve' : 'open',
      createdAt: String(row.createdAt ?? ''),
      memberCount: Number(row.memberCount ?? 0),
      contribution: Number(row.contribution ?? 0),
    };
  }

export function normalizeGuildMember(this: Database, row: RowDataPacket): GuildMemberRow {
    const role = String(row.role);
    return {
      guildId: Number(row.guildId),
      openid: String(row.openid ?? ''),
      displayName: String(row.displayName ?? ''),
      role: role === 'leader' || role === 'vice' ? role : 'member',
      contribution: Number(row.contribution ?? 0),
      chatPoints: Number(row.chatPoints ?? 0),
      donatedPoints: Number(row.donatedPoints ?? 0),
      joinedAt: String(row.joinedAt ?? ''),
      lastActive: String(row.lastActive ?? ''),
    };
  }

export async function getGuildByName(this: Database, name: string): Promise<GuildRow | null> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT ${this.guildColumns()} FROM ${this.t('guilds')} g WHERE g.\`name\` = ? LIMIT 1`,
      [name.trim()],
    );
    return rows[0] ? this.normalizeGuild(rows[0]) : null;
  }

export async function getGuildById(this: Database, id: number): Promise<GuildRow | null> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT ${this.guildColumns()} FROM ${this.t('guilds')} g WHERE g.\`id\` = ? LIMIT 1`,
      [id],
    );
    return rows[0] ? this.normalizeGuild(rows[0]) : null;
  }

/** 某人所在的公会（一个人最多在一个公会里）。 */
export async function getGuildOfMember(this: Database, openid: string): Promise<{ guild: GuildRow; member: GuildMemberRow } | null> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT m.\`guild_id\` AS \`guildId\`, m.\`role\`, m.\`display_name\` AS \`displayName\`,
              m.\`contribution\`, m.\`chat_points\` AS \`chatPoints\`, m.\`donated_points\` AS \`donatedPoints\`,
              DATE_FORMAT(m.\`joined_at\`, '%Y-%m-%d %H:%i:%s') AS \`joinedAt\`,
              DATE_FORMAT(m.\`last_active\`, '%Y-%m-%d %H:%i:%s') AS \`lastActive\`
       FROM ${this.t('guild_members')} m WHERE m.\`user_openid\` = ? LIMIT 1`,
      [openid],
    );
    const row = rows[0];
    if (!row) return null;
    const guild = await this.getGuildById(Number(row.guildId));
    if (!guild) return null;
    return { guild, member: this.normalizeGuildMember({ ...row, openid } as RowDataPacket) };
  }

export async function getGuildMember(this: Database, guildId: number, openid: string): Promise<GuildMemberRow | null> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`guild_id\` AS \`guildId\`, \`user_openid\` AS \`openid\`, \`role\`, \`display_name\` AS \`displayName\`,
              \`contribution\`, \`chat_points\` AS \`chatPoints\`, \`donated_points\` AS \`donatedPoints\`,
              DATE_FORMAT(\`joined_at\`, '%Y-%m-%d %H:%i:%s') AS \`joinedAt\`,
              DATE_FORMAT(\`last_active\`, '%Y-%m-%d %H:%i:%s') AS \`lastActive\`
       FROM ${this.t('guild_members')} WHERE \`guild_id\` = ? AND \`user_openid\` = ? LIMIT 1`,
      [guildId, openid],
    );
    return rows[0] ? this.normalizeGuildMember(rows[0]) : null;
  }

/** 建公会：名字唯一，创建者直接成为会长；一人只能有一个公会。 */
export async function createGuild(this: Database, 
    name: string,
    ownerOpenid: string,
    displayName: string,
  ): Promise<{ ok: boolean; message: string; guild?: GuildRow }> {
    const trimmed = name.trim();
    if (trimmed.length < 2 || trimmed.length > 16) {
      return { ok: false, message: '公会名要 2~16 个字' };
    }
    const mine = await this.getGuildOfMember(ownerOpenid);
    if (mine) return { ok: false, message: `你已经在「${mine.guild.name}」了，先 /公会 退出 再说` };
    if (await this.getGuildByName(trimmed)) {
      return { ok: false, message: `「${trimmed}」这个名字已经被占了，换一个` };
    }

    let guildId = 0;
    try {
      const result = await this.q<ResultSetHeader>(
        `INSERT INTO ${this.t('guilds')} (\`name\`, \`owner_openid\`, \`join_mode\`) VALUES (?, ?, 'approve')`,
        [trimmed, ownerOpenid],
      );
      guildId = Number(result.insertId);
    } catch (error) {
      if ((error as { code?: string }).code === 'ER_DUP_ENTRY') {
        return { ok: false, message: `「${trimmed}」这个名字已经被占了，换一个` };
      }
      throw error;
    }

    await this.q(
      `INSERT INTO ${this.t('guild_members')}
       (\`guild_id\`, \`user_openid\`, \`role\`, \`display_name\`, \`last_active\`)
       VALUES (?, ?, 'leader', ?, NOW(3))`,
      [guildId, ownerOpenid, displayName.slice(0, 255)],
    );
    // 建会时顺手清掉自己之前的申请记录
    await this.q(
      `DELETE FROM ${this.t('guild_requests')} WHERE \`user_openid\` = ?`,
      [ownerOpenid],
    );
    const guild = await this.getGuildById(guildId);
    return { ok: true, message: `公会「${trimmed}」建好了，你是会长；默认需审批，/公会 模式 自由 可改成直接进`, guild: guild ?? undefined };
  }

export async function addGuildMember(this: Database, 
    guildId: number,
    openid: string,
    role: GuildRole,
    displayName: string,
  ): Promise<{ ok: boolean; message: string }> {
    const mine = await this.getGuildOfMember(openid);
    if (mine) {
      return {
        ok: false,
        message: mine.guild.id === guildId ? 'TA 已经在公会里了' : `TA 已经在「${mine.guild.name}」了`,
      };
    }
    try {
      await this.q(
        `INSERT INTO ${this.t('guild_members')}
         (\`guild_id\`, \`user_openid\`, \`role\`, \`display_name\`, \`last_active\`)
         VALUES (?, ?, ?, ?, NOW(3))`,
        [guildId, openid, role, displayName.slice(0, 255)],
      );
    } catch (error) {
      if ((error as { code?: string }).code === 'ER_DUP_ENTRY') {
        return { ok: false, message: 'TA 已经在公会里了' };
      }
      throw error;
    }
    await this.q(
      `DELETE FROM ${this.t('guild_requests')} WHERE \`guild_id\` = ? AND \`user_openid\` = ?`,
      [guildId, openid],
    );
    return { ok: true, message: '已加入' };
  }

export async function removeGuildMember(this: Database, guildId: number, openid: string): Promise<number> {
    const result = await this.q<ResultSetHeader>(
      `DELETE FROM ${this.t('guild_members')} WHERE \`guild_id\` = ? AND \`user_openid\` = ?`,
      [guildId, openid],
    );
    return result.affectedRows;
  }

export async function listGuildMembers(this: Database, guildId: number, limit = 20): Promise<GuildMemberRow[]> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`guild_id\` AS \`guildId\`, \`user_openid\` AS \`openid\`, \`role\`, \`display_name\` AS \`displayName\`,
              \`contribution\`, \`chat_points\` AS \`chatPoints\`, \`donated_points\` AS \`donatedPoints\`,
              DATE_FORMAT(\`joined_at\`, '%Y-%m-%d %H:%i:%s') AS \`joinedAt\`,
              DATE_FORMAT(\`last_active\`, '%Y-%m-%d %H:%i:%s') AS \`lastActive\`
       FROM ${this.t('guild_members')}
       WHERE \`guild_id\` = ?
       ORDER BY FIELD(\`role\`, 'leader', 'vice', 'member'), \`contribution\` DESC, \`joined_at\` ASC
       LIMIT ${Math.max(1, Math.trunc(limit))}`,
      [guildId],
    );
    return rows.map((row) => this.normalizeGuildMember(row));
  }

export async function listGuilds(this: Database, limit = 10, offset = 0, sort: 'members' | 'contribution' = 'members'): Promise<GuildRow[]> {
    const order = sort === 'contribution'
      ? '`contribution` DESC, `memberCount` DESC'
      : '`memberCount` DESC, `contribution` DESC';
    const rows = await this.q<RowDataPacket[]>(
      `SELECT ${this.guildColumns()} FROM ${this.t('guilds')} g
       ORDER BY ${order}, g.\`created_at\` ASC
       LIMIT ${Math.max(1, Math.trunc(limit))} OFFSET ${Math.max(0, Math.trunc(offset))}`,
    );
    return rows.map((row) => this.normalizeGuild(row));
  }

export async function countGuilds(this: Database): Promise<number> {
    const rows = await this.q<RowDataPacket[]>(`SELECT COUNT(*) AS \`n\` FROM ${this.t('guilds')}`);
    return Number(rows[0]?.n ?? 0);
  }

export async function updateGuildSettings(this: Database, 
    guildId: number,
    patch: { notice?: string; description?: string; joinMode?: GuildJoinMode },
  ): Promise<void> {
    const sets: string[] = [];
    const params: Array<string | number> = [];
    if (patch.notice !== undefined) {
      sets.push('`notice` = ?');
      params.push(patch.notice.slice(0, 500));
    }
    if (patch.description !== undefined) {
      sets.push('`description` = ?');
      params.push(patch.description.slice(0, 500));
    }
    if (patch.joinMode !== undefined) {
      sets.push('`join_mode` = ?');
      params.push(patch.joinMode);
    }
    if (sets.length === 0) return;
    params.push(guildId);
    await this.q(`UPDATE ${this.t('guilds')} SET ${sets.join(', ')} WHERE \`id\` = ?`, params);
  }

/** 改名。唯一性调用方先查一遍，这里再兜住并发撞唯一键。 */
export async function renameGuild(this: Database, guildId: number, name: string): Promise<{ ok: boolean; message: string }> {
    const trimmed = name.trim();
    if (trimmed.length < 2 || trimmed.length > 16) {
      return { ok: false, message: '公会名要 2~16 个字' };
    }
    try {
      await this.q(`UPDATE ${this.t('guilds')} SET \`name\` = ? WHERE \`id\` = ?`, [trimmed, guildId]);
    } catch (error) {
      if ((error as { code?: string }).code === 'ER_DUP_ENTRY') {
        return { ok: false, message: `「${trimmed}」这个名字已经被占了，换一个` };
      }
      throw error;
    }
    return { ok: true, message: '名字改好了' };
  }

/** 转让会长：原会长降为普通成员，新会长升为 leader。 */
export async function transferGuild(this: Database, guildId: number, toOpenid: string): Promise<void> {
    await this.q(`UPDATE ${this.t('guilds')} SET \`owner_openid\` = ? WHERE \`id\` = ?`, [toOpenid, guildId]);
    await this.q(
      `UPDATE ${this.t('guild_members')} SET \`role\` = 'member'
       WHERE \`guild_id\` = ? AND \`role\` = 'leader'`,
      [guildId],
    );
    await this.q(
      `UPDATE ${this.t('guild_members')} SET \`role\` = 'leader'
       WHERE \`guild_id\` = ? AND \`user_openid\` = ?`,
      [guildId, toOpenid],
    );
  }

export async function setGuildRole(this: Database, guildId: number, openid: string, role: GuildRole): Promise<number> {
    const result = await this.q<ResultSetHeader>(
      `UPDATE ${this.t('guild_members')} SET \`role\` = ?
       WHERE \`guild_id\` = ? AND \`user_openid\` = ?`,
      [role, guildId, openid],
    );
    return result.affectedRows;
  }

export async function countGuildVices(this: Database, guildId: number): Promise<number> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT COUNT(*) AS \`n\` FROM ${this.t('guild_members')}
       WHERE \`guild_id\` = ? AND \`role\` = 'vice'`,
      [guildId],
    );
    return Number(rows[0]?.n ?? 0);
  }

export async function deleteGuild(this: Database, guildId: number): Promise<void> {
    // 公会战的数据一起清掉，避免历史里留下查不到名字的空壳战事
    const wars = await this.q<RowDataPacket[]>(
      `SELECT \`id\` FROM ${this.t('guild_wars')} WHERE \`guild_a\` = ? OR \`guild_b\` = ?`,
      [guildId, guildId],
    );
    for (const row of wars) {
      const warId = Number(row.id);
      await this.q(`DELETE FROM ${this.t('guild_war_players')} WHERE \`war_id\` = ?`, [warId]);
      await this.q(`DELETE FROM ${this.t('guild_war_flags')} WHERE \`war_id\` = ?`, [warId]);
      await this.q(`DELETE FROM ${this.t('guild_war_events')} WHERE \`war_id\` = ?`, [warId]);
      await this.q(`DELETE FROM ${this.t('guild_wars')} WHERE \`id\` = ?`, [warId]);
    }
    await this.q(`DELETE FROM ${this.t('guild_war_stats')} WHERE \`guild_id\` = ?`, [guildId]);
    await this.q(`DELETE FROM ${this.t('guild_members')} WHERE \`guild_id\` = ?`, [guildId]);
    await this.q(`DELETE FROM ${this.t('guild_requests')} WHERE \`guild_id\` = ?`, [guildId]);
    await this.q(`DELETE FROM ${this.t('guild_announcements')} WHERE \`guild_id\` = ?`, [guildId]);
    await this.q(`DELETE FROM ${this.t('guilds')} WHERE \`id\` = ?`, [guildId]);
  }

/** 发布公告留底，返回记录 id（历史里按这个倒序）。 */
export async function addGuildAnnouncement(this: Database, 
    guildId: number,
    authorOpenid: string,
    authorName: string,
    content: string,
    atAll: boolean,
  ): Promise<number> {
    const result = await this.q<ResultSetHeader>(
      `INSERT INTO ${this.t('guild_announcements')}
       (\`guild_id\`, \`author_openid\`, \`author_name\`, \`content\`, \`at_all\`)
       VALUES (?, ?, ?, ?, ?)`,
      [guildId, authorOpenid, authorName.slice(0, 255), content.slice(0, 500), atAll ? 1 : 0],
    );
    return Number(result.insertId);
  }

/** 历史公告：最新在前，分页给命令用。 */
export async function listGuildAnnouncements(this: Database, guildId: number, limit = 5, offset = 0): Promise<GuildAnnouncementRow[]> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`id\`, \`guild_id\` AS \`guildId\`, \`author_openid\` AS \`authorOpenid\`,
              \`author_name\` AS \`authorName\`, \`content\`, \`at_all\` AS \`atAll\`,
              DATE_FORMAT(\`created_at\`, '%Y-%m-%d %H:%i') AS \`createdAt\`
       FROM ${this.t('guild_announcements')} WHERE \`guild_id\` = ?
       ORDER BY \`id\` DESC
       LIMIT ${Math.max(1, Math.trunc(limit))} OFFSET ${Math.max(0, Math.trunc(offset))}`,
      [guildId],
    );
    return rows.map((row) => ({
      id: Number(row.id),
      guildId: Number(row.guildId),
      authorOpenid: String(row.authorOpenid ?? ''),
      authorName: String(row.authorName ?? ''),
      content: String(row.content ?? ''),
      atAll: Number(row.atAll ?? 0) === 1,
      createdAt: String(row.createdAt ?? ''),
    }));
  }

export async function countGuildAnnouncements(this: Database, guildId: number): Promise<number> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT COUNT(*) AS \`n\` FROM ${this.t('guild_announcements')} WHERE \`guild_id\` = ?`,
      [guildId],
    );
    return Number(rows[0]?.n ?? 0);
  }

/** 公会列表批量取会长显示名（群名片优先，其次昵称）：一次 IN 查询替代逐行 getMember。 */
export async function getGuildOwnerNames(this: Database, openids: string[]): Promise<Map<string, string>> {
    const ids = [...new Set(openids.map((id) => String(id ?? '').trim()).filter(Boolean))];
    const map = new Map<string, string>();
    if (ids.length === 0) return map;
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`openid\`, COALESCE(NULLIF(\`group_name\`, ''), NULLIF(\`name\`, ''), '') AS \`title\`
       FROM ${this.t('members')} WHERE \`openid\` IN (${ids.map(() => '?').join(',')})`,
      ids,
    );
    for (const row of rows) map.set(String(row.openid), String(row.title ?? ''));
    return map;
}

/** 公会列表批量取各公会公告数：一次 GROUP BY 查询替代逐行 COUNT。 */
export async function countGuildAnnouncementsByGuild(this: Database, guildIds: number[]): Promise<Map<number, number>> {
    const ids = [...new Set(guildIds.map((id) => Number(id)).filter((id) => Number.isInteger(id) && id > 0))];
    const map = new Map<number, number>();
    if (ids.length === 0) return map;
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`guild_id\` AS \`id\`, COUNT(*) AS \`n\` FROM ${this.t('guild_announcements')}
       WHERE \`guild_id\` IN (${ids.map(() => '?').join(',')}) GROUP BY \`guild_id\``,
      ids,
    );
    for (const row of rows) map.set(Number(row.id), Number(row.n ?? 0));
    return map;
}

// ---- 公会战 ----
export function warColumns(this: Database): string {
    return [
      'w.`id`, w.`season_id` AS `seasonId`, w.`round`, w.`status`,',
      'w.`guild_a` AS `guildA`, w.`guild_b` AS `guildB`,',
      'w.`a_score` AS `aScore`, w.`b_score` AS `bScore`, w.`a_flags` AS `aFlags`, w.`b_flags` AS `bFlags`,',
      'w.`a_power` AS `aPower`, w.`b_power` AS `bPower`,',
      "DATE_FORMAT(w.`signup_until`, '%Y-%m-%d %H:%i:%s') AS `signupUntil`,",
      "DATE_FORMAT(w.`starts_at`, '%Y-%m-%d %H:%i:%s') AS `startsAt`,",
      "DATE_FORMAT(w.`ends_at`, '%Y-%m-%d %H:%i:%s') AS `endsAt`,",
      'w.`winner_id` AS `winnerId`, w.`mvp_openid` AS `mvpOpenid`, w.`mvp_name` AS `mvpName`, w.`note`,',
      "DATE_FORMAT(w.`created_at`, '%Y-%m-%d %H:%i:%s') AS `createdAt`,",
      "DATE_FORMAT(w.`settled_at`, '%Y-%m-%d %H:%i:%s') AS `settledAt`,",
      "COALESCE(a.`name`, '') AS `aName`, COALESCE(b.`name`, '') AS `bName`",
    ].join(' ');
  }
