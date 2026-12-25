import type { RowDataPacket, ResultSetHeader } from 'mysql2/promise';
import type { Config } from '../config';
import type { Logger, LogEntry } from '../logger';
import type { MessageContext, Scene } from '../types';
import {
  CHALLENGE_SIGNUP_HOURS, GUILD_WAR_MISSIONS, LANE_TARGET, LANES, LIVE_HOURS, READY_TIMEOUT_HOURS,
  SEASON_DAYS, SIGNUP_HOURS, WAR_CHAT_POINTS, WAR_DONATE_CAP, WAR_DONATE_RATE, WAR_REWARD,
  WAR_SIGNUPS, WAR_STARTERS, laneLabel, rewardFor, seasonPointsFor,
  type GuildWarLane, type GuildWarStatus,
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

export function warFrom(this: Database): string {
    return `${this.t('guild_wars')} w
      LEFT JOIN ${this.t('guilds')} a ON a.\`id\` = w.\`guild_a\`
      LEFT JOIN ${this.t('guilds')} b ON b.\`id\` = w.\`guild_b\``;
  }

export function normalizeGuildWar(this: Database, row: RowDataPacket): GuildWarRow {
    const status = String(row.status);
    const allowed: GuildWarStatus[] = ['signup', 'ready', 'live', 'settled', 'canceled', 'merged'];
    return {
      id: Number(row.id),
      seasonId: Number(row.seasonId),
      round: Number(row.round ?? 1),
      status: allowed.includes(status as GuildWarStatus) ? status as GuildWarStatus : 'canceled',
      guildA: Number(row.guildA),
      guildB: row.guildB === null || row.guildB === undefined ? null : Number(row.guildB),
      aScore: Number(row.aScore ?? 0),
      bScore: Number(row.bScore ?? 0),
      aFlags: Number(row.aFlags ?? 0),
      bFlags: Number(row.bFlags ?? 0),
      aPower: Number(row.aPower ?? 0),
      bPower: Number(row.bPower ?? 0),
      signupUntil: String(row.signupUntil ?? ''),
      startsAt: String(row.startsAt ?? ''),
      endsAt: String(row.endsAt ?? ''),
      winnerId: row.winnerId === null || row.winnerId === undefined ? null : Number(row.winnerId),
      mvpOpenid: String(row.mvpOpenid ?? ''),
      mvpName: String(row.mvpName ?? ''),
      note: String(row.note ?? ''),
      createdAt: String(row.createdAt ?? ''),
      settledAt: String(row.settledAt ?? ''),
      aName: String(row.aName ?? ''),
      bName: String(row.bName ?? ''),
    };
  }

export function normalizeSeason(this: Database, row: RowDataPacket): GuildSeasonRow {
    return {
      id: Number(row.id),
      seq: Number(row.seq ?? 1),
      name: String(row.name ?? ''),
      status: String(row.status) === 'ended' ? 'ended' : 'active',
      startsAt: String(row.startsAt ?? ''),
      endsAt: String(row.endsAt ?? ''),
      createdAt: String(row.createdAt ?? ''),
    };
  }

export async function getActiveGuildSeason(this: Database): Promise<GuildSeasonRow | null> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`id\`, \`seq\`, \`name\`, \`status\`,
              DATE_FORMAT(\`starts_at\`, '%Y-%m-%d %H:%i:%s') AS \`startsAt\`,
              DATE_FORMAT(\`ends_at\`, '%Y-%m-%d %H:%i:%s') AS \`endsAt\`,
              DATE_FORMAT(\`created_at\`, '%Y-%m-%d %H:%i:%s') AS \`createdAt\`
       FROM ${this.t('guild_seasons')} WHERE \`status\` = 'active' ORDER BY \`id\` DESC LIMIT 1`,
    );
    return rows[0] ? this.normalizeSeason(rows[0]) : null;
  }

/** 赛季到期自动换新；没有任何赛季时补一个。 */
export async function ensureGuildSeason(this: Database): Promise<GuildSeasonRow> {
    const active = await this.getActiveGuildSeason();
    if (active && new Date(active.endsAt.replace(' ', 'T')).getTime() > Date.now()) return active;
    return this.startGuildSeason();
  }

/** 结束当前赛季、开下一赛季（管理后台可手动提前换季）。 */
export async function startGuildSeason(this: Database, name = ''): Promise<GuildSeasonRow> {
    const active = await this.getActiveGuildSeason();
    if (active) {
      await this.q(`UPDATE ${this.t('guild_seasons')} SET \`status\` = 'ended' WHERE \`id\` = ?`, [active.id]);
    }
    const seqRows = await this.q<RowDataPacket[]>(
      `SELECT COALESCE(MAX(\`seq\`), 0) + 1 AS \`next\` FROM ${this.t('guild_seasons')}`,
    );
    const seq = Math.max(1, Number(seqRows[0]?.next ?? 1));
    const title = name.trim().slice(0, 40) || `第${seq}赛季`;
    await this.q(
      `INSERT INTO ${this.t('guild_seasons')} (\`seq\`, \`name\`, \`status\`, \`starts_at\`, \`ends_at\`)
       VALUES (?, ?, 'active', NOW(3), DATE_ADD(NOW(3), INTERVAL ? DAY))`,
      [seq, title, SEASON_DAYS],
    );
    const created = await this.getActiveGuildSeason();
    if (!created) throw new Error('赛季创建失败');
    return created;
  }

export async function listGuildSeasons(this: Database, limit = 10): Promise<GuildSeasonRow[]> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`id\`, \`seq\`, \`name\`, \`status\`,
              DATE_FORMAT(\`starts_at\`, '%Y-%m-%d %H:%i:%s') AS \`startsAt\`,
              DATE_FORMAT(\`ends_at\`, '%Y-%m-%d %H:%i:%s') AS \`endsAt\`,
              DATE_FORMAT(\`created_at\`, '%Y-%m-%d %H:%i:%s') AS \`createdAt\`
       FROM ${this.t('guild_seasons')} ORDER BY \`id\` DESC LIMIT ${Math.max(1, Math.min(50, Math.trunc(limit)))}`,
    );
    return rows.map((row) => this.normalizeSeason(row));
  }

export async function getGuildWar(this: Database, id: number): Promise<GuildWarRow | null> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT ${this.warColumns()} FROM ${this.warFrom()} WHERE w.\`id\` = ? LIMIT 1`,
      [id],
    );
    return rows[0] ? this.normalizeGuildWar(rows[0]) : null;
  }

/** 某个公会当前还在进行（报名 / 等待 / 开打）的战事。 */
export async function getActiveGuildWar(this: Database, guildId: number): Promise<GuildWarRow | null> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT ${this.warColumns()} FROM ${this.warFrom()}
       WHERE w.\`status\` IN ('signup', 'ready', 'live')
         AND (w.\`guild_a\` = ? OR w.\`guild_b\` = ?)
       ORDER BY w.\`id\` DESC LIMIT 1`,
      [guildId, guildId],
    );
    return rows[0] ? this.normalizeGuildWar(rows[0]) : null;
  }

/** 发起战事：默认 24 小时报名；opponentId 有值就是约战（对方也要报名）。 */
export async function openGuildWar(this: Database, 
    guildId: number,
    hours = SIGNUP_HOURS,
    opponentId = 0,
    note = '',
  ): Promise<{ ok: boolean; message: string; war?: GuildWarRow }> {
    const season = await this.ensureGuildSeason();
    const active = await this.getActiveGuildWar(guildId);
    if (active) {
      const target = active.guildA === guildId ? active.bName : active.aName;
      return {
        ok: false,
        message: target
          ? `「${active.aName || '本会'}」正在和「${target}」交战（${active.status === 'live' ? '进行中' : '报名中'}），打完再开`
          : '本会已经有一场战事在报名 / 等待匹配了',
      };
    }
    if (opponentId) {
      if (opponentId === guildId) return { ok: false, message: '不能约战自己' };
      const opponent = await this.getActiveGuildWar(opponentId);
      if (opponent) return { ok: false, message: `「${opponent.aName || '对方'}」正在别的战事里，换一个目标` };
    }
    const safeHours = Math.max(1, Math.min(168, Math.trunc(hours) || SIGNUP_HOURS));
    const seasonStart = new Date(season.startsAt.replace(' ', 'T')).getTime();
    const round = Math.max(1, Math.floor((Date.now() - seasonStart) / (7 * 24 * 3600_000)) + 1);
    const result = await this.q<ResultSetHeader>(
      `INSERT INTO ${this.t('guild_wars')}
       (\`season_id\`, \`round\`, \`status\`, \`guild_a\`, \`guild_b\`, \`signup_until\`, \`note\`)
       VALUES (?, ?, 'signup', ?, ?, DATE_ADD(NOW(3), INTERVAL ? HOUR), ?)`,
      [season.id, round, guildId, opponentId || null, safeHours, note.slice(0, 255)],
    );
    const warId = Number(result.insertId);
    await this.addGuildWarEvent(warId, guildId, '', 'start', 0, note || (opponentId ? '约战' : '发起战事'));
    return {
      ok: true,
      message: opponentId
        ? `约战已发出，双方 ${safeHours} 小时内都能报名，两边都有人就开打`
        : `战事已开启，${safeHours} 小时内报名，截止后自动匹配对手`,
      war: (await this.getGuildWar(warId)) ?? undefined,
    };
  }

export async function addGuildWarEvent(this: Database, 
    warId: number,
    guildId: number,
    openid: string,
    kind: GuildWarEventRow['kind'],
    points = 0,
    note = '',
  ): Promise<void> {
    await this.q(
      `INSERT INTO ${this.t('guild_war_events')}
       (\`war_id\`, \`guild_id\`, \`user_openid\`, \`kind\`, \`points\`, \`note\`)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [warId, guildId, openid, kind, Math.trunc(points), note.slice(0, 255)],
    );
  }

export async function signupGuildWar(this: Database, 
    warId: number,
    guildId: number,
    openid: string,
    displayName: string,
    lane: GuildWarLane = 'center',
  ): Promise<{ ok: boolean; message: string; starter?: boolean; lane?: GuildWarLane }> {
    const war = await this.getGuildWar(warId);
    if (!war || (war.guildA !== guildId && war.guildB !== guildId)) {
      return { ok: false, message: '这场战事跟本会无关' };
    }
    if (war.status !== 'signup') return { ok: false, message: '报名已经截止了' };
    if (new Date(war.signupUntil.replace(' ', 'T')).getTime() <= Date.now()) {
      return { ok: false, message: '报名已经截止了' };
    }
    const member = await this.getGuildMember(guildId, openid);
    if (!member) return { ok: false, message: '你不在这个公会里' };

    const exists = await this.q<RowDataPacket[]>(
      `SELECT \`is_starter\` AS \`starter\` FROM ${this.t('guild_war_players')}
       WHERE \`war_id\` = ? AND \`user_openid\` = ? LIMIT 1`,
      [warId, openid],
    );
    if (exists[0]) {
      await this.q(
        `UPDATE ${this.t('guild_war_players')}
         SET \`lane\` = ?, \`display_name\` = COALESCE(NULLIF(?, ''), \`display_name\`)
         WHERE \`war_id\` = ? AND \`user_openid\` = ?`,
        [lane, displayName.slice(0, 255), warId, openid],
      );
      return {
        ok: true,
        message: `你已在出战名单里（${laneLabel(lane)}），随时可以用 /公会战 换路 调整`,
        starter: Number(exists[0].starter) === 1,
        lane,
      };
    }

    const counts = await this.q<RowDataPacket[]>(
      `SELECT COUNT(*) AS \`total\`, COALESCE(SUM(\`is_starter\` = 1), 0) AS \`starters\`
       FROM ${this.t('guild_war_players')} WHERE \`war_id\` = ? AND \`guild_id\` = ?`,
      [warId, guildId],
    );
    const total = Number(counts[0]?.total ?? 0);
    const starters = Number(counts[0]?.starters ?? 0);
    if (total >= WAR_SIGNUPS) return { ok: false, message: `报名最多 ${WAR_SIGNUPS} 人，先让替补退一个` };
    const starter = starters < WAR_STARTERS;

    await this.q(
      `INSERT INTO ${this.t('guild_war_players')}
       (\`war_id\`, \`guild_id\`, \`user_openid\`, \`display_name\`, \`lane\`, \`power\`, \`is_starter\`)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [warId, guildId, openid, displayName.slice(0, 255), lane, Math.max(0, member.contribution), starter ? 1 : 0],
    );
    await this.addGuildWarEvent(warId, guildId, openid, 'signup', 0, `报名 · ${laneLabel(lane)}`);
    await this.refreshGuildWarPower(warId);
    return {
      ok: true,
      message: starter
        ? `报名成功，进首发（${laneLabel(lane)}）`
        : `报名成功，首发 ${WAR_STARTERS} 人已满，你先在替补席，有人退出会自动补上`,
      starter,
      lane,
    };
  }

export async function cancelGuildWarSignup(this: Database, warId: number, guildId: number, openid: string): Promise<boolean> {
    const result = await this.q<ResultSetHeader>(
      `DELETE FROM ${this.t('guild_war_players')}
       WHERE \`war_id\` = ? AND \`guild_id\` = ? AND \`user_openid\` = ?`,
      [warId, guildId, openid],
    );
    if (!result.affectedRows) return false;
    // 空出首发名额，按报名先后自动补一个替补
    const bench = await this.q<RowDataPacket[]>(
      `SELECT \`user_openid\` AS \`openid\` FROM ${this.t('guild_war_players')}
       WHERE \`war_id\` = ? AND \`guild_id\` = ? AND \`is_starter\` = 0
       ORDER BY \`signed_at\` ASC, \`user_openid\` ASC LIMIT 1`,
      [warId, guildId],
    );
    if (bench[0]) {
      await this.q(
        `UPDATE ${this.t('guild_war_players')} SET \`is_starter\` = 1
         WHERE \`war_id\` = ? AND \`user_openid\` = ?`,
        [warId, String(bench[0].openid)],
      );
      await this.addGuildWarEvent(warId, guildId, String(bench[0].openid), 'signup', 0, '替补补位');
    }
    await this.addGuildWarEvent(warId, guildId, openid, 'signup', 0, '取消报名');
    await this.refreshGuildWarPower(warId);
    return true;
  }

export async function setGuildWarLane(this: Database, 
    warId: number,
    guildId: number,
    openid: string,
    lane: GuildWarLane,
  ): Promise<boolean> {
    const war = await this.getGuildWar(warId);
    if (!war || (war.status !== 'signup' && war.status !== 'live')) return false;
    const result = await this.q<ResultSetHeader>(
      `UPDATE ${this.t('guild_war_players')} SET \`lane\` = ?
       WHERE \`war_id\` = ? AND \`guild_id\` = ? AND \`user_openid\` = ?`,
      [lane, warId, guildId, openid],
    );
    if (!result.affectedRows) return false;
    await this.addGuildWarEvent(warId, guildId, openid, 'lane', 0, `换到 ${laneLabel(lane)}`);
    return true;
  }

export async function getGuildWarPlayer(this: Database, warId: number, openid: string): Promise<GuildWarPlayerRow | null> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`war_id\` AS \`warId\`, \`guild_id\` AS \`guildId\`, \`user_openid\` AS \`openid\`,
              \`display_name\` AS \`displayName\`, \`lane\`, \`power\`, \`score\`, \`is_starter\` AS \`isStarter\`,
              DATE_FORMAT(\`signed_at\`, '%Y-%m-%d %H:%i:%s') AS \`signedAt\`,
              DATE_FORMAT(\`updated_at\`, '%Y-%m-%d %H:%i:%s') AS \`updatedAt\`
       FROM ${this.t('guild_war_players')} WHERE \`war_id\` = ? AND \`user_openid\` = ? LIMIT 1`,
      [warId, openid],
    );
    return rows[0] ? this.normalizeWarPlayer(rows[0]) : null;
  }

export async function listGuildWarPlayers(this: Database, warId: number, guildId?: number): Promise<GuildWarPlayerRow[]> {
    const where = guildId ? ' AND `guild_id` = ?' : '';
    const params: Array<string | number> = guildId ? [warId, guildId] : [warId];
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`war_id\` AS \`warId\`, \`guild_id\` AS \`guildId\`, \`user_openid\` AS \`openid\`,
              \`display_name\` AS \`displayName\`, \`lane\`, \`power\`, \`score\`, \`is_starter\` AS \`isStarter\`,
              DATE_FORMAT(\`signed_at\`, '%Y-%m-%d %H:%i:%s') AS \`signedAt\`,
              DATE_FORMAT(\`updated_at\`, '%Y-%m-%d %H:%i:%s') AS \`updatedAt\`
       FROM ${this.t('guild_war_players')} WHERE \`war_id\` = ?${where}
       ORDER BY \`is_starter\` DESC, \`score\` DESC, \`signed_at\` ASC`,
      params,
    );
    return rows.map((row) => this.normalizeWarPlayer(row));
  }

export function normalizeWarPlayer(this: Database, row: RowDataPacket): GuildWarPlayerRow {
    const lane = String(row.lane);
    return {
      warId: Number(row.warId),
      guildId: Number(row.guildId),
      openid: String(row.openid ?? ''),
      displayName: String(row.displayName ?? ''),
      lane: lane === 'vanguard' || lane === 'throne' ? lane : 'center',
      power: Number(row.power ?? 0),
      score: Number(row.score ?? 0),
      isStarter: Number(row.isStarter ?? 0) === 1,
      signedAt: String(row.signedAt ?? ''),
      updatedAt: String(row.updatedAt ?? ''),
    };
  }

export async function getGuildWarLaneScores(this: Database, warId: number): Promise<Array<{ guildId: number; lane: GuildWarLane; score: number }>> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`guild_id\` AS \`guildId\`, \`lane\`, COALESCE(SUM(\`score\`), 0) AS \`score\`
       FROM ${this.t('guild_war_players')}
       WHERE \`war_id\` = ? AND \`is_starter\` = 1
       GROUP BY \`guild_id\`, \`lane\``,
      [warId],
    );
    return rows.map((row) => {
      const lane = String(row.lane);
      return {
        guildId: Number(row.guildId),
        lane: (lane === 'vanguard' || lane === 'throne' ? lane : 'center') as GuildWarLane,
        score: Number(row.score ?? 0),
      };
    });
  }

export async function getGuildWarFlags(this: Database, warId: number): Promise<GuildWarFlagRow[]> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`war_id\` AS \`warId\`, \`lane\`, \`guild_id\` AS \`guildId\`,
              DATE_FORMAT(\`captured_at\`, '%Y-%m-%d %H:%i:%s') AS \`capturedAt\`
       FROM ${this.t('guild_war_flags')} WHERE \`war_id\` = ?`,
      [warId],
    );
    return rows.map((row) => {
      const lane = String(row.lane);
      return {
        warId: Number(row.warId),
        lane: (lane === 'vanguard' || lane === 'throne' ? lane : 'center') as GuildWarLane,
        guildId: Number(row.guildId),
        capturedAt: String(row.capturedAt ?? ''),
      };
    });
  }

/** 这场战事一共多少条战报：战报按真实条数分页。 */
export async function countGuildWarEvents(this: Database, warId: number): Promise<number> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT COUNT(*) AS \`count\` FROM ${this.t('guild_war_events')} WHERE \`war_id\` = ?`, [warId],
    );
    return Number(rows[0]?.count ?? 0);
  }

export async function listGuildWarEvents(this: Database, warId: number, limit = 20, offset = 0): Promise<GuildWarEventRow[]> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT e.\`id\`, e.\`war_id\` AS \`warId\`, e.\`guild_id\` AS \`guildId\`,
              e.\`user_openid\` AS \`openid\`, COALESCE(p.\`display_name\`, '') AS \`name\`,
              e.\`kind\`, e.\`points\`, e.\`note\`,
              DATE_FORMAT(e.\`created_at\`, '%Y-%m-%d %H:%i') AS \`createdAt\`
       FROM ${this.t('guild_war_events')} e
       LEFT JOIN ${this.t('guild_war_players')} p
         ON p.\`war_id\` = e.\`war_id\` AND p.\`user_openid\` = e.\`user_openid\`
       WHERE e.\`war_id\` = ?
       ORDER BY e.\`id\` DESC
       LIMIT ${Math.max(1, Math.min(200, Math.trunc(limit)))} OFFSET ${Math.max(0, Math.trunc(offset))}`,
      [warId],
    );
    return rows.map((row) => ({
      id: Number(row.id),
      warId: Number(row.warId),
      guildId: Number(row.guildId),
      openid: String(row.openid ?? ''),
      name: String(row.name ?? ''),
      kind: String(row.kind) as GuildWarEventRow['kind'],
      points: Number(row.points ?? 0),
      note: String(row.note ?? ''),
      createdAt: String(row.createdAt ?? ''),
    }));
  }

export async function listGuildWarHistory(this: Database, guildId: number, limit = 10, offset = 0): Promise<GuildWarRow[]> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT ${this.warColumns()} FROM ${this.warFrom()}
       WHERE w.\`status\` IN ('settled', 'canceled')
         AND (w.\`guild_a\` = ? OR w.\`guild_b\` = ?)
       ORDER BY w.\`id\` DESC
       LIMIT ${Math.max(1, Math.min(50, Math.trunc(limit)))} OFFSET ${Math.max(0, Math.trunc(offset))}`,
      [guildId, guildId],
    );
    return rows.map((row) => this.normalizeGuildWar(row));
  }

export async function getGuildWarStats(this: Database, guildId: number, seasonId: number): Promise<GuildWarStatsRow> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT s.\`guild_id\` AS \`guildId\`, s.\`season_id\` AS \`seasonId\`, COALESCE(g.\`name\`, '') AS \`guildName\`,
              s.\`played\`, s.\`wins\`, s.\`losses\`, s.\`draws\`, s.\`points\`, s.\`streak\`, s.\`best_streak\` AS \`bestStreak\`,
              s.\`flags_for\` AS \`flagsFor\`, s.\`flags_against\` AS \`flagsAgainst\`,
              s.\`score_for\` AS \`scoreFor\`, s.\`score_against\` AS \`scoreAgainst\`, s.\`mvp_count\` AS \`mvpCount\`,
              DATE_FORMAT(s.\`updated_at\`, '%Y-%m-%d %H:%i:%s') AS \`updatedAt\`
       FROM ${this.t('guild_war_stats')} s
       LEFT JOIN ${this.t('guilds')} g ON g.\`id\` = s.\`guild_id\`
       WHERE s.\`guild_id\` = ? AND s.\`season_id\` = ? LIMIT 1`,
      [guildId, seasonId],
    );
    const row = rows[0];
    if (!row) {
      return {
        guildId, seasonId, guildName: '', played: 0, wins: 0, losses: 0, draws: 0, points: 0,
        streak: 0, bestStreak: 0, flagsFor: 0, flagsAgainst: 0, scoreFor: 0, scoreAgainst: 0,
        mvpCount: 0, updatedAt: '',
      };
    }
    return {
      guildId: Number(row.guildId),
      seasonId: Number(row.seasonId),
      guildName: String(row.guildName ?? ''),
      played: Number(row.played ?? 0),
      wins: Number(row.wins ?? 0),
      losses: Number(row.losses ?? 0),
      draws: Number(row.draws ?? 0),
      points: Number(row.points ?? 0),
      streak: Number(row.streak ?? 0),
      bestStreak: Number(row.bestStreak ?? 0),
      flagsFor: Number(row.flagsFor ?? 0),
      flagsAgainst: Number(row.flagsAgainst ?? 0),
      scoreFor: Number(row.scoreFor ?? 0),
      scoreAgainst: Number(row.scoreAgainst ?? 0),
      mvpCount: Number(row.mvpCount ?? 0),
      updatedAt: String(row.updatedAt ?? ''),
    };
  }

export async function listGuildWarStats(this: Database, seasonId: number, limit = 20): Promise<GuildWarStatsRow[]> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT s.\`guild_id\` AS \`guildId\`, s.\`season_id\` AS \`seasonId\`, g.\`name\` AS \`guildName\`,
              s.\`played\`, s.\`wins\`, s.\`losses\`, s.\`draws\`, s.\`points\`, s.\`streak\`, s.\`best_streak\` AS \`bestStreak\`,
              s.\`flags_for\` AS \`flagsFor\`, s.\`flags_against\` AS \`flagsAgainst\`,
              s.\`score_for\` AS \`scoreFor\`, s.\`score_against\` AS \`scoreAgainst\`, s.\`mvp_count\` AS \`mvpCount\`,
              DATE_FORMAT(s.\`updated_at\`, '%Y-%m-%d %H:%i:%s') AS \`updatedAt\`
       FROM ${this.t('guild_war_stats')} s
       JOIN ${this.t('guilds')} g ON g.\`id\` = s.\`guild_id\`
       WHERE s.\`season_id\` = ?
       ORDER BY s.\`points\` DESC, s.\`wins\` DESC, s.\`score_for\` DESC
       LIMIT ${Math.max(1, Math.min(5000, Math.trunc(limit)))}`,
      [seasonId],
    );
    return rows.map((row) => ({
      guildId: Number(row.guildId),
      seasonId: Number(row.seasonId),
      guildName: String(row.guildName ?? ''),
      played: Number(row.played ?? 0),
      wins: Number(row.wins ?? 0),
      losses: Number(row.losses ?? 0),
      draws: Number(row.draws ?? 0),
      points: Number(row.points ?? 0),
      streak: Number(row.streak ?? 0),
      bestStreak: Number(row.bestStreak ?? 0),
      flagsFor: Number(row.flagsFor ?? 0),
      flagsAgainst: Number(row.flagsAgainst ?? 0),
      scoreFor: Number(row.scoreFor ?? 0),
      scoreAgainst: Number(row.scoreAgainst ?? 0),
      mvpCount: Number(row.mvpCount ?? 0),
      updatedAt: String(row.updatedAt ?? ''),
    }));
  }

export async function getGuildWarRank(this: Database, guildId: number, seasonId: number): Promise<number> {
    const mine = await this.getGuildWarStats(guildId, seasonId);
    const rows = await this.q<RowDataPacket[]>(
      `SELECT COUNT(*) AS \`n\` FROM ${this.t('guild_war_stats')}
       WHERE \`season_id\` = ? AND (\`points\` > ? OR (\`points\` = ? AND \`wins\` > ?))`,
      [seasonId, mine.points, mine.points, mine.wins],
    );
    return Number(rows[0]?.n ?? 0) + 1;
  }

export async function countGuildWars(this: Database): Promise<number> {
    const rows = await this.q<RowDataPacket[]>(`SELECT COUNT(*) AS \`n\` FROM ${this.t('guild_wars')}`);
    return Number(rows[0]?.n ?? 0);
  }

export async function countLiveGuildWars(this: Database): Promise<number> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT COUNT(*) AS \`n\` FROM ${this.t('guild_wars')} WHERE \`status\` = 'live'`,
    );
    return Number(rows[0]?.n ?? 0);
  }

export async function refreshGuildWarPower(this: Database, warId: number): Promise<void> {
    await this.q(
      `UPDATE ${this.t('guild_wars')} w SET
         w.\`a_power\` = (SELECT COALESCE(SUM(p.\`power\`), 0) FROM ${this.t('guild_war_players')} p
                          WHERE p.\`war_id\` = w.\`id\` AND p.\`guild_id\` = w.\`guild_a\` AND p.\`is_starter\` = 1),
         w.\`b_power\` = (SELECT COALESCE(SUM(p.\`power\`), 0) FROM ${this.t('guild_war_players')} p
                          WHERE p.\`war_id\` = w.\`id\` AND p.\`guild_id\` = w.\`guild_b\` AND p.\`is_starter\` = 1)
       WHERE w.\`id\` = ?`,
      [warId],
    );
  }

/**
   * 战功入账（发言 / 捐献 / 军令 / 后台补录共用）。
   * 只算首发；入账后立刻检查三路有没有到 1000 分夺旗，三旗到手提前结算。
   */
export async function addGuildWarScore(this: Database, 
    warId: number,
    openid: string,
    points: number,
    kind: 'chat' | 'donate' | 'mission' | 'manual',
    note = '',
  ): Promise<{ ok: boolean; message: string; points: number; lane: GuildWarLane; flagged: GuildWarLane[]; ended: boolean }> {
    const war = await this.getGuildWar(warId);
    if (!war || war.status !== 'live') {
      return { ok: false, message: '战事不在进行中', points: 0, lane: 'center', flagged: [], ended: false };
    }
    const player = await this.getGuildWarPlayer(warId, openid);
    if (!player) return { ok: false, message: 'TA 不在出战名单里', points: 0, lane: 'center', flagged: [], ended: false };
    if (!player.isStarter) return { ok: false, message: 'TA 在替补席，暂时不计战功', points: 0, lane: player.lane, flagged: [], ended: false };

    let amount = Math.max(0, Math.trunc(points));
    if (amount <= 0) return { ok: false, message: '战功必须是正数', points: 0, lane: player.lane, flagged: [], ended: false };

    if (kind === 'donate') {
      const rows = await this.q<RowDataPacket[]>(
        `SELECT COALESCE(SUM(\`points\`), 0) AS \`n\` FROM ${this.t('guild_war_events')}
         WHERE \`war_id\` = ? AND \`user_openid\` = ? AND \`kind\` = 'donate'`,
        [warId, openid],
      );
      const used = Number(rows[0]?.n ?? 0);
      amount = Math.min(amount, Math.max(0, WAR_DONATE_CAP - used));
      if (amount <= 0) {
        return { ok: false, message: `本场捐献战功已经到上限（${WAR_DONATE_CAP}）`, points: 0, lane: player.lane, flagged: [], ended: false };
      }
    }

    await this.q(
      `UPDATE ${this.t('guild_war_players')} SET \`score\` = \`score\` + ?
       WHERE \`war_id\` = ? AND \`user_openid\` = ?`,
      [amount, warId, openid],
    );
    await this.addGuildWarEvent(warId, player.guildId, openid, kind, amount, note);
    await this.refreshGuildWarScore(warId);
    const captured = await this.captureGuildWarFlags(warId);
    return {
      ok: true,
      message: '已入账',
      points: amount,
      lane: player.lane,
      flagged: captured.captured,
      ended: captured.ended,
    };
  }

/** 把两边的总战功从选手表重算一遍，避免并发 / 补录后对不上。 */
export async function refreshGuildWarScore(this: Database, warId: number): Promise<void> {
    await this.q(
      `UPDATE ${this.t('guild_wars')} w SET
         w.\`a_score\` = (SELECT COALESCE(SUM(p.\`score\`), 0) FROM ${this.t('guild_war_players')} p
                          WHERE p.\`war_id\` = w.\`id\` AND p.\`guild_id\` = w.\`guild_a\` AND p.\`is_starter\` = 1),
         w.\`b_score\` = (SELECT COALESCE(SUM(p.\`score\`), 0) FROM ${this.t('guild_war_players')} p
                          WHERE p.\`war_id\` = w.\`id\` AND p.\`guild_id\` = w.\`guild_b\` AND p.\`is_starter\` = 1)
       WHERE w.\`id\` = ?`,
      [warId],
    );
  }

/** 检查三路据点：任一路先到 1000 且高于对手，立即夺旗；三旗到手提前结算。 */
export async function captureGuildWarFlags(this: Database, warId: number): Promise<{ captured: GuildWarLane[]; ended: boolean }> {
    const war = await this.getGuildWar(warId);
    if (!war || war.status !== 'live' || !war.guildB) return { captured: [], ended: false };
    const [scores, flags] = await Promise.all([
      this.getGuildWarLaneScores(warId),
      this.getGuildWarFlags(warId),
    ]);
    const taken = new Set(flags.map((row) => row.lane));
    const captured: GuildWarLane[] = [];

    for (const def of LANES) {
      if (taken.has(def.key)) continue;
      const a = scores.find((row) => row.lane === def.key && row.guildId === war.guildA)?.score ?? 0;
      const b = scores.find((row) => row.lane === def.key && row.guildId === war.guildB)?.score ?? 0;
      let winner = 0;
      if (a >= LANE_TARGET && a > b) winner = war.guildA;
      else if (b >= LANE_TARGET && b > a) winner = war.guildB;
      if (!winner) continue;
      await this.q(
        `INSERT INTO ${this.t('guild_war_flags')} (\`war_id\`, \`lane\`, \`guild_id\`)
         VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE \`guild_id\` = \`guild_id\``,
        [warId, def.key, winner],
      );
      const guildName = winner === war.guildA ? war.aName : war.bName;
      await this.addGuildWarEvent(warId, winner, '', 'flag', 0,
        `${guildName || '公会'}夺下${def.name}（${a}:${b}）`);
      captured.push(def.key);
    }

    if (captured.length === 0) return { captured, ended: false };
    await this.refreshGuildWarFlagCounts(warId);
    const fresh = await this.getGuildWar(warId);
    if (fresh && fresh.aFlags + fresh.bFlags >= LANES.length) {
      await this.settleGuildWar(warId);
      return { captured, ended: true };
    }
    return { captured, ended: false };
  }

export async function refreshGuildWarFlagCounts(this: Database, warId: number): Promise<void> {
    await this.q(
      `UPDATE ${this.t('guild_wars')} w SET
         w.\`a_flags\` = (SELECT COUNT(*) FROM ${this.t('guild_war_flags')} f
                         WHERE f.\`war_id\` = w.\`id\` AND f.\`guild_id\` = w.\`guild_a\`),
         w.\`b_flags\` = (SELECT COUNT(*) FROM ${this.t('guild_war_flags')} f
                         WHERE f.\`war_id\` = w.\`id\` AND f.\`guild_id\` = w.\`guild_b\`)
       WHERE w.\`id\` = ?`,
      [warId],
    );
  }

/**
   * 结算：已夺的旗保留，没夺的按结束时战功高者补旗；旗多者胜，平旗比总战功。
   * bye=true 表示轮空（报名了没对手），按小胜发赛季积分，不发参与奖励。
   */
export async function settleGuildWar(this: Database, warId: number, bye = false): Promise<GuildWarRow | null> {
    const war = await this.getGuildWar(warId);
    if (!war) return null;
    if (war.status === 'settled' || war.status === 'canceled' || war.status === 'merged') return war;
    if (!bye && war.status !== 'live') return war;

    if (!bye && war.guildB) {
      const [scores, flags] = await Promise.all([
        this.getGuildWarLaneScores(warId),
        this.getGuildWarFlags(warId),
      ]);
      const taken = new Set(flags.map((row) => row.lane));
      for (const def of LANES) {
        if (taken.has(def.key)) continue;
        const a = scores.find((row) => row.lane === def.key && row.guildId === war.guildA)?.score ?? 0;
        const b = scores.find((row) => row.lane === def.key && row.guildId === war.guildB)?.score ?? 0;
        if (a === b) continue;
        const winner = a > b ? war.guildA : war.guildB;
        await this.q(
          `INSERT INTO ${this.t('guild_war_flags')} (\`war_id\`, \`lane\`, \`guild_id\`)
           VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE \`guild_id\` = \`guild_id\``,
          [warId, def.key, winner],
        );
        await this.addGuildWarEvent(warId, winner, '', 'flag', 0,
          `时间到，${winner === war.guildA ? war.aName : war.bName || '公会'}以 ${Math.max(a, b)}:${Math.min(a, b)} 拿下${def.name}`);
      }
      await this.refreshGuildWarFlagCounts(warId);
      await this.refreshGuildWarScore(warId);
    }

    const fresh = await this.getGuildWar(warId);
    if (!fresh) return null;
    const scoreA = fresh.aScore;
    const scoreB = fresh.bScore;
    let winner: number | null = 0;
    if (bye) winner = fresh.guildA;
    else if (!fresh.guildB) winner = fresh.guildA;
    else if (fresh.aFlags > fresh.bFlags) winner = fresh.guildA;
    else if (fresh.bFlags > fresh.aFlags) winner = fresh.guildB;
    else if (scoreA > scoreB) winner = fresh.guildA;
    else if (scoreB > scoreA) winner = fresh.guildB;
    else winner = 0;

    const mvpRows = fresh.guildB
      ? await this.q<RowDataPacket[]>(
        `SELECT \`user_openid\` AS \`openid\`, \`guild_id\` AS \`guildId\`, \`display_name\` AS \`name\`, \`score\`
         FROM ${this.t('guild_war_players')}
         WHERE \`war_id\` = ? AND \`is_starter\` = 1 AND \`score\` > 0
         ORDER BY \`score\` DESC, \`signed_at\` ASC LIMIT 1`,
        [warId],
      )
      : [];
    const mvpOpenid = String(mvpRows[0]?.openid ?? '');
    const mvpName = String(mvpRows[0]?.name ?? '');
    const mvpGuild = Number(mvpRows[0]?.guildId ?? 0);

    const resultText = bye
      ? '轮空（本站没有匹配到对手）'
      : winner === 0
        ? `平局 ${scoreA}:${scoreB}`
        : `${winner === fresh.guildA ? fresh.aName : fresh.bName || '对手'}胜 · 战旗 ${fresh.aFlags}:${fresh.bFlags} · 战功 ${scoreA}:${scoreB}`;

    await this.q(
      `UPDATE ${this.t('guild_wars')} SET
         \`status\` = 'settled', \`winner_id\` = ?, \`mvp_openid\` = ?, \`mvp_name\` = ?,
         \`a_score\` = ?, \`b_score\` = ?, \`settled_at\` = NOW(3),
         \`note\` = COALESCE(NULLIF(?, ''), \`note\`)
       WHERE \`id\` = ?`,
      [winner, mvpOpenid, mvpName, scoreA, scoreB, bye ? '轮空' : '', warId],
    );
    await this.addGuildWarEvent(warId, 0, '', 'settle', 0, resultText);
    if (mvpOpenid) {
      await this.addGuildWarEvent(warId, mvpGuild, mvpOpenid, 'mvp', 0,
        `MVP · ${mvpName || '某位群友'}（${Number(mvpRows[0]?.score ?? 0)} 战功）`);
    }

    if (fresh.guildB) {
      const resultA = bye ? 'bye' : winner === 0 ? 'draw' : winner === fresh.guildA ? 'win' : 'loss';
      const resultB = bye ? 'loss' : winner === 0 ? 'draw' : winner === fresh.guildB ? 'win' : 'loss';
      await this.applyGuildWarStats(fresh.guildA, fresh.seasonId, resultA,
        fresh.aFlags, fresh.bFlags, scoreA, scoreB, mvpGuild === fresh.guildA);
      await this.applyGuildWarStats(fresh.guildB, fresh.seasonId, resultB,
        fresh.bFlags, fresh.aFlags, scoreB, scoreA, mvpGuild === fresh.guildB);
    } else {
      await this.applyGuildWarStats(fresh.guildA, fresh.seasonId, bye ? 'bye' : 'win',
        fresh.aFlags, 0, scoreA, 0, false);
    }

    if (!bye) await this.rewardGuildWar(fresh, winner, mvpOpenid);
    return this.getGuildWar(warId);
  }

/** 赛季战绩累加：胜场 + 积分（含连胜加成），负 / 平清零连胜。 */
export async function applyGuildWarStats(this: Database, 
    guildId: number,
    seasonId: number,
    result: 'win' | 'draw' | 'loss' | 'bye',
    flagsFor: number,
    flagsAgainst: number,
    scoreFor: number,
    scoreAgainst: number,
    mvp: boolean,
  ): Promise<void> {
    const prev = await this.getGuildWarStats(guildId, seasonId);
    const win = result === 'win' || result === 'bye';
    const draw = result === 'draw';
    const points = seasonPointsFor(result, prev.streak);
    const streak = win ? prev.streak + 1 : 0;
    const best = Math.max(prev.bestStreak, streak);
    await this.q(
      `INSERT INTO ${this.t('guild_war_stats')}
       (\`guild_id\`, \`season_id\`, \`played\`, \`wins\`, \`losses\`, \`draws\`, \`points\`,
        \`streak\`, \`best_streak\`, \`flags_for\`, \`flags_against\`, \`score_for\`, \`score_against\`, \`mvp_count\`)
       VALUES (?, ?, 1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         \`played\` = \`played\` + 1,
         \`wins\` = \`wins\` + VALUES(\`wins\`),
         \`losses\` = \`losses\` + VALUES(\`losses\`),
         \`draws\` = \`draws\` + VALUES(\`draws\`),
         \`points\` = \`points\` + VALUES(\`points\`),
         \`streak\` = VALUES(\`streak\`),
         \`best_streak\` = GREATEST(\`best_streak\`, VALUES(\`best_streak\`)),
         \`flags_for\` = \`flags_for\` + VALUES(\`flags_for\`),
         \`flags_against\` = \`flags_against\` + VALUES(\`flags_against\`),
         \`score_for\` = \`score_for\` + VALUES(\`score_for\`),
         \`score_against\` = \`score_against\` + VALUES(\`score_against\`),
         \`mvp_count\` = \`mvp_count\` + VALUES(\`mvp_count\`)`,
      [guildId, seasonId, win ? 1 : 0, result === 'loss' ? 1 : 0, draw ? 1 : 0,
        points, streak, best, flagsFor, flagsAgainst, scoreFor, scoreAgainst, mvp ? 1 : 0],
    );
  }

/** 结算奖励：胜 120 / 平 80 / 负 50 签到积分，MVP 再 +100。 */
export async function rewardGuildWar(this: Database, war: GuildWarRow, winner: number | null, mvpOpenid: string): Promise<void> {
    const players = await this.q<RowDataPacket[]>(
      `SELECT \`user_openid\` AS \`openid\`, \`guild_id\` AS \`guildId\`, \`display_name\` AS \`name\`
       FROM ${this.t('guild_war_players')} WHERE \`war_id\` = ? AND \`is_starter\` = 1`,
      [war.id],
    );
    let paid = 0;
    for (const row of players) {
      const openid = String(row.openid);
      if (!openid) continue;
      const guildId = Number(row.guildId);
      const result = winner === 0 ? 'draw' : winner === guildId ? 'win' : 'loss';
      const base = rewardFor(result);
      const extra = openid === mvpOpenid ? WAR_REWARD.mvp : 0;
      await this.addCheckinPoints(`group:${openid}`, String(row.name ?? ''), base + extra);
      paid += 1;
    }
    if (paid > 0) {
      await this.addGuildWarEvent(war.id, 0, '', 'reward', 0,
        `已给 ${paid} 位出战成员发放结算奖励${mvpOpenid ? '，MVP 额外 +100' : ''}`);
    }
  }

/**
   * 推进所有战事：报名截止锁阵容 → 自动匹配 → 到期结算。
   * 由 /api 与面板调用时懒执行，另有 5 分钟一次的插件兜底，不依赖定时任务精度。
   */
export async function tickGuildWars(this: Database): Promise<{ locked: number; matched: number; settled: number; canceled: number }> {
    await this.ensureGuildSeason();
    let locked = 0;
    let matched = 0;
    let settled = 0;
    let canceled = 0;

    const expired = await this.q<RowDataPacket[]>(
      `SELECT \`id\` FROM ${this.t('guild_wars')}
       WHERE \`status\` = 'signup' AND \`signup_until\` IS NOT NULL AND \`signup_until\` <= NOW(3)`,
    );
    for (const row of expired) {
      const war = await this.getGuildWar(Number(row.id));
      if (!war) continue;
      const aCount = await this.countWarStarters(war.id, war.guildA);
      const bCount = war.guildB ? await this.countWarStarters(war.id, war.guildB) : 0;

      if (war.guildB) {
        // 约战：双方都得出人，否则取消
        if (aCount > 0 && bCount > 0) {
          await this.startGuildWarLive(war.id);
          matched += 1;
        } else {
          await this.cancelGuildWar(war.id, aCount > 0 || bCount > 0 ? '约战有一方没人报名，取消' : '约战双方都没报名，取消');
          canceled += 1;
        }
        continue;
      }
      if (aCount === 0) {
        await this.cancelGuildWar(war.id, '报名截止时没人报名，自动取消');
        canceled += 1;
        continue;
      }
      await this.refreshGuildWarPower(war.id);
      await this.q(
        `UPDATE ${this.t('guild_wars')} SET \`status\` = 'ready', \`starts_at\` = NOW(3) WHERE \`id\` = ?`,
        [war.id],
      );
      await this.addGuildWarEvent(war.id, war.guildA, '', 'match', 0, '报名截止，等待匹配对手');
      locked += 1;
    }

    // 等待匹配的战事：战力接近的两两配对；落单超过宽限期算轮空
    const readyRows = await this.q<RowDataPacket[]>(
      `SELECT ${this.warColumns()} FROM ${this.warFrom()}
       WHERE w.\`status\` = 'ready' AND w.\`guild_b\` IS NULL
       ORDER BY w.\`a_power\` ASC, w.\`id\` ASC`,
    );
    const ready = readyRows.map((row) => this.normalizeGuildWar(row));
    const used = new Set<number>();
    for (let i = 0; i < ready.length; i += 1) {
      const a = ready[i]!;
      if (used.has(a.id)) continue;
      let best: GuildWarRow | null = null;
      let bestGap = Number.POSITIVE_INFINITY;
      for (let j = 0; j < ready.length; j += 1) {
        const b = ready[j]!;
        if (i === j || used.has(b.id) || b.guildA === a.guildA) continue;
        const gap = Math.abs(a.aPower - b.aPower);
        if (gap < bestGap) { best = b; bestGap = gap; }
      }
      if (best) {
        await this.startGuildWarMatch(a, best);
        used.add(a.id);
        used.add(best.id);
        matched += 1;
        continue;
      }
      const lockedAt = new Date(a.startsAt.replace(' ', 'T')).getTime();
      if (lockedAt && Date.now() - lockedAt >= READY_TIMEOUT_HOURS * 3600_000) {
        await this.settleGuildWar(a.id, true);
        settled += 1;
      }
    }

    const dueRows = await this.q<RowDataPacket[]>(
      `SELECT \`id\` FROM ${this.t('guild_wars')} WHERE \`status\` = 'live' AND \`ends_at\` <= NOW(3)`,
    );
    for (const row of dueRows) {
      const result = await this.settleGuildWar(Number(row.id));
      if (result?.status === 'settled') settled += 1;
    }
    return { locked, matched, settled, canceled };
  }

export async function countWarStarters(this: Database, warId: number, guildId: number): Promise<number> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT COUNT(*) AS \`n\` FROM ${this.t('guild_war_players')}
       WHERE \`war_id\` = ? AND \`guild_id\` = ? AND \`is_starter\` = 1`,
      [warId, guildId],
    );
    return Number(rows[0]?.n ?? 0);
  }

export async function startGuildWarLive(this: Database, warId: number): Promise<void> {
    await this.refreshGuildWarPower(warId);
    await this.q(
      `UPDATE ${this.t('guild_wars')} SET \`status\` = 'live', \`starts_at\` = NOW(3),
         \`ends_at\` = DATE_ADD(NOW(3), INTERVAL ? HOUR), \`signup_until\` = NULL
       WHERE \`id\` = ?`,
      [LIVE_HOURS, warId],
    );
    const war = await this.getGuildWar(warId);
    await this.addGuildWarEvent(warId, 0, '', 'match', 0,
      `对战开始：${war?.aName || '?'} vs ${war?.bName || '?'}，${LIVE_HOURS} 小时内分胜负`);
  }

/** 把 B 的报名表并进 A，A 变成正式对战，B 标记已并入。 */
export async function startGuildWarMatch(this: Database, a: GuildWarRow, b: GuildWarRow): Promise<void> {
    const players = this.t('guild_war_players');
    await this.q(
      `INSERT INTO ${players}
       (\`war_id\`, \`guild_id\`, \`user_openid\`, \`display_name\`, \`lane\`, \`power\`, \`score\`, \`is_starter\`, \`signed_at\`)
       SELECT ?, \`guild_id\`, \`user_openid\`, \`display_name\`, \`lane\`, \`power\`, \`score\`, \`is_starter\`, \`signed_at\`
       FROM ${players} WHERE \`war_id\` = ?
       ON DUPLICATE KEY UPDATE \`display_name\` = VALUES(\`display_name\`), \`score\` = VALUES(\`score\`)`,
      [a.id, b.id],
    );
    await this.q(
      `UPDATE ${this.t('guild_wars')} SET
         \`guild_b\` = ?, \`status\` = 'live', \`b_power\` = ?,
         \`starts_at\` = NOW(3), \`ends_at\` = DATE_ADD(NOW(3), INTERVAL ? HOUR), \`signup_until\` = NULL
       WHERE \`id\` = ?`,
      [b.guildA, b.aPower, LIVE_HOURS, a.id],
    );
    await this.q(
      `UPDATE ${this.t('guild_wars')} SET \`status\` = 'merged',
         \`note\` = CONCAT('并入 #', ?), \`settled_at\` = NOW(3) WHERE \`id\` = ?`,
      [a.id, b.id],
    );
    await this.refreshGuildWarPower(a.id);
    await this.addGuildWarEvent(a.id, 0, '', 'match', 0,
      `配对成功：${a.aName || '公会 A'} vs ${b.aName || '公会 B'}，战力 ${a.aPower}:${b.aPower}`);
    await this.addGuildWarEvent(b.id, b.guildA, '', 'cancel', 0, `已并入 #${a.id}`);
  }

export async function cancelGuildWar(this: Database, warId: number, note: string): Promise<void> {
    await this.q(
      `UPDATE ${this.t('guild_wars')} SET \`status\` = 'canceled', \`note\` = ?, \`settled_at\` = NOW(3)
       WHERE \`id\` = ?`,
      [note.slice(0, 255), warId],
    );
    await this.addGuildWarEvent(warId, 0, '', 'cancel', 0, note);
  }

/** 立即把报名中的战事推进到匹配（后台按钮 / 测试用）。 */
export async function forceMatchGuildWars(this: Database): Promise<{ locked: number; matched: number; settled: number; canceled: number }> {
    await this.q(
      `UPDATE ${this.t('guild_wars')} SET \`signup_until\` = NOW(3)
       WHERE \`status\` = 'signup' AND (\`guild_b\` IS NULL)`,
    );
    return this.tickGuildWars();
  }

export async function challengeGuildWar(this: Database, 
    guildId: number,
    targetName: string,
  ): Promise<{ ok: boolean; message: string; war?: GuildWarRow }> {
    const target = await this.getGuildByName(targetName);
    if (!target) return { ok: false, message: `没有叫「${targetName}」的公会` };
    if (target.id === guildId) return { ok: false, message: '不能约战自己' };
    return this.openGuildWar(guildId, CHALLENGE_SIGNUP_HOURS, target.id, '约战');
  }

export async function rejectGuildWarChallenge(this: Database, guildId: number): Promise<boolean> {
    const active = await this.getActiveGuildWar(guildId);
    if (!active || active.status !== 'signup' || active.guildB !== guildId) return false;
    await this.cancelGuildWar(active.id, `「${active.bName || '对方'}」拒绝了约战`);
    return true;
  }

/** 公会群发言顺带记战功：只对正在进行、且本人在首发名单里的战事生效。 */
export async function addGuildWarChatScores(this: Database, 
    entries: Array<{ openid: string; points: number; name?: string }>,
  ): Promise<number> {
    let touched = 0;
    for (const entry of entries) {
      const points = Math.max(0, Math.trunc(entry.points));
      if (!points) continue;
      const rows = await this.q<RowDataPacket[]>(
        `SELECT w.\`id\` AS \`warId\`, p.\`lane\`, p.\`is_starter\` AS \`starter\`
         FROM ${this.t('guild_war_players')} p
         JOIN ${this.t('guild_wars')} w ON w.\`id\` = p.\`war_id\`
         WHERE p.\`user_openid\` = ? AND w.\`status\` = 'live'
           AND p.\`guild_id\` IN (w.\`guild_a\`, w.\`guild_b\`)
         ORDER BY w.\`id\` DESC LIMIT 1`,
        [entry.openid],
      );
      if (!rows[0] || Number(rows[0].starter) !== 1) continue;
      if (entry.name) {
        await this.q(
          `UPDATE ${this.t('guild_war_players')} SET \`display_name\` = ?
           WHERE \`war_id\` = ? AND \`user_openid\` = ?`,
          [entry.name.slice(0, 255), Number(rows[0].warId), entry.openid],
        );
      }
      const result = await this.addGuildWarScore(
        Number(rows[0].warId), entry.openid, points * WAR_CHAT_POINTS, 'chat', '群发言',
      );
      if (result.ok) touched += result.points;
    }
    return touched;
  }

/** /公会 捐献 时同步转战功（1 积分 = 2 战功，单场每人上限 1000）。 */
export async function addGuildWarDonation(this: Database, 
    guildId: number,
    openid: string,
    donated: number,
  ): Promise<{ points: number; lane: GuildWarLane; ended: boolean }> {
    const war = await this.getActiveGuildWar(guildId);
    if (!war || war.status !== 'live') return { points: 0, lane: 'center', ended: false };
    const result = await this.addGuildWarScore(
      war.id, openid, Math.max(0, Math.trunc(donated)) * WAR_DONATE_RATE, 'donate', `捐献 ${donated}`,
    );
    return { points: result.points, lane: result.lane, ended: result.ended };
  }

/** 今日军令进度：签到 / 发言 / 捐献三条，领取状态同一天只算一次。 */
export async function getGuildWarDaily(this: Database, 
    warId: number,
    openid: string,
    checkinDone: boolean,
  ): Promise<{ starter: boolean; tasks: GuildWarMission[] }> {
    const player = await this.getGuildWarPlayer(warId, openid);
    const [chatRows, donateRows, missionRows] = await Promise.all([
      this.q<RowDataPacket[]>(
        `SELECT COALESCE(SUM(\`points\`), 0) AS \`n\` FROM ${this.t('guild_war_events')}
         WHERE \`war_id\` = ? AND \`user_openid\` = ? AND \`kind\` = 'chat' AND DATE(\`created_at\`) = CURDATE()`,
        [warId, openid],
      ),
      this.q<RowDataPacket[]>(
        `SELECT COALESCE(SUM(\`points\`), 0) AS \`n\` FROM ${this.t('guild_war_events')}
         WHERE \`war_id\` = ? AND \`user_openid\` = ? AND \`kind\` = 'donate' AND DATE(\`created_at\`) = CURDATE()`,
        [warId, openid],
      ),
      this.q<RowDataPacket[]>(
        `SELECT \`note\` FROM ${this.t('guild_war_events')}
         WHERE \`war_id\` = ? AND \`user_openid\` = ? AND \`kind\` = 'mission' AND DATE(\`created_at\`) = CURDATE()`,
        [warId, openid],
      ),
    ]);
    const chat = Number(chatRows[0]?.n ?? 0);
    const donate = Math.floor(Number(donateRows[0]?.n ?? 0) / WAR_DONATE_RATE);
    const claimed = new Set(missionRows.map((row) => String(row.note)));
    const tasks: GuildWarMission[] = GUILD_WAR_MISSIONS.map((def) => {
      const progress = def.code === 'checkin' ? (checkinDone ? 1 : 0)
        : def.code === 'chat' ? chat : donate;
      return {
        code: def.code,
        name: def.name,
        desc: def.desc,
        progress: Math.min(progress, def.target),
        target: def.target,
        reward: def.reward,
        done: progress >= def.target,
        claimed: claimed.has(def.code),
      };
    });
    return { starter: Boolean(player?.isStarter), tasks };
  }

/** 领取军令战功：达成才给，领过不再给。 */
export async function claimGuildWarMission(this: Database, 
    warId: number,
    openid: string,
    code: string,
    checkinDone: boolean,
  ): Promise<{ ok: boolean; message: string; reward: number }> {
    const daily = await this.getGuildWarDaily(warId, openid, checkinDone);
    const task = daily.tasks.find((item) => item.code === code);
    if (!task) return { ok: false, message: '没有这条军令', reward: 0 };
    if (task.claimed) return { ok: false, message: '今天这条军令已经领过了', reward: 0 };
    if (!task.done) {
      return { ok: false, message: `还没完成：${task.progress}/${task.target}`, reward: 0 };
    }
    const result = await this.addGuildWarScore(warId, openid, task.reward, 'mission', code);
    if (!result.ok) return { ok: false, message: result.message, reward: 0 };
    return {
      ok: true,
      message: `军令「${task.name}」完成，战功 +${task.reward}${result.ended ? '，三路战旗已定，战事提前结束' : ''}`,
      reward: task.reward,
    };
  }
