import type { RowDataPacket } from 'mysql2/promise';

import { GuildWarRow, GuildWarEventRow, GuildWarStatsRow } from '../types';
import type { Database } from '../../db';

// 由 src/db.ts 按域拆出；通过 Object.assign 挂到 Database.prototype，方法名与签名完全不变。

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



