import type { RowDataPacket, ResultSetHeader } from 'mysql2/promise';

import { SEASON_DAYS, SIGNUP_HOURS, WAR_SIGNUPS, WAR_STARTERS, laneLabel, type GuildWarLane, type GuildWarStatus } from '../../guildwar';
import { GuildSeasonRow, GuildWarRow, GuildWarPlayerRow, GuildWarFlagRow, GuildWarEventRow } from '../types';
import type { Database } from '../../db';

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



