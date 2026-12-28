import type { RowDataPacket } from 'mysql2/promise';

import { BombRow, VoteRow, PetRow, BondRow } from '../types';
import type { Database } from '../../db';

// 由 src/db.ts 按域拆出；通过 Object.assign 挂到 Database.prototype，方法名与签名完全不变。

// ---- 趣味玩法 · 后台统计 ----
/** 后台「趣味玩法」概览：成就 / 赛马 / 转盘 / 投票 / 宠物 / 结缘 / 炸弹的汇总数。 */
export async function funOverviewStats(this: Database, day: string): Promise<{
    unlocked: number; achievers: number;
    raceBetsToday: number; raceStakeToday: number; raceUnsettledToday: number; raceWonToday: number;
    wheelToday: number; wheelTotal: number;
    openVotes: number; totalVotes: number; ballots: number;
    pets: number; bonds: number; activeBombs: number;
  }> {
    const [achievements, race, wheel, votes, ballots, pets, bonds, bombs] = await Promise.all([
      this.q<RowDataPacket[]>(`SELECT COUNT(DISTINCT \`openid\`) AS \`people\`, COUNT(*) AS \`n\` FROM ${this.t('achievements')}`),
      this.q<RowDataPacket[]>(
        `SELECT COUNT(*) AS \`n\`, COALESCE(SUM(\`stake\`), 0) AS \`stake\`,
                COALESCE(SUM(CASE WHEN \`settled\` = 0 THEN 1 ELSE 0 END), 0) AS \`unsettled\`,
                COALESCE(SUM(CASE WHEN \`won\` = 1 THEN 1 ELSE 0 END), 0) AS \`won\`
         FROM ${this.t('race_bets')} WHERE \`day\` = ?`, [day],
      ),
      this.q<RowDataPacket[]>(
        `SELECT COALESCE(SUM(CASE WHEN \`day\` = ? THEN 1 ELSE 0 END), 0) AS \`today\`, COUNT(*) AS \`total\`
         FROM ${this.t('wheel_logs')}`, [day],
      ),
      this.q<RowDataPacket[]>(
        `SELECT COALESCE(SUM(CASE WHEN \`closed\` = 0 THEN 1 ELSE 0 END), 0) AS \`open\`, COUNT(*) AS \`total\` FROM ${this.t('votes')}`,
      ),
      this.q<RowDataPacket[]>(`SELECT COUNT(*) AS \`n\` FROM ${this.t('vote_ballots')}`),
      this.q<RowDataPacket[]>(`SELECT COUNT(*) AS \`n\` FROM ${this.t('pets')}`),
      this.q<RowDataPacket[]>(`SELECT COUNT(*) AS \`n\` FROM ${this.t('bonds')}`),
      this.q<RowDataPacket[]>(`SELECT COUNT(*) AS \`n\` FROM ${this.t('bombs')} WHERE \`active\` = 1`),
    ]);
    return {
      unlocked: Number(achievements[0]?.n ?? 0), achievers: Number(achievements[0]?.people ?? 0),
      raceBetsToday: Number(race[0]?.n ?? 0), raceStakeToday: Number(race[0]?.stake ?? 0),
      raceUnsettledToday: Number(race[0]?.unsettled ?? 0), raceWonToday: Number(race[0]?.won ?? 0),
      wheelToday: Number(wheel[0]?.today ?? 0), wheelTotal: Number(wheel[0]?.total ?? 0),
      openVotes: Number(votes[0]?.open ?? 0), totalVotes: Number(votes[0]?.total ?? 0),
      ballots: Number(ballots[0]?.n ?? 0), pets: Number(pets[0]?.n ?? 0),
      bonds: Number(bonds[0]?.n ?? 0), activeBombs: Number(bombs[0]?.n ?? 0),
    };
  }

/** 成就解锁人数（按 code 聚合，后台徽章墙用）。 */
export async function achievementUnlockCounts(this: Database): Promise<Array<{ code: string; count: number }>> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`code\`, COUNT(*) AS \`n\` FROM ${this.t('achievements')} GROUP BY \`code\``,
    );
    return rows.map((row) => ({ code: String(row.code ?? ''), count: Number(row.n ?? 0) }));
  }

/** 转盘流水（倒序，后台展示用）。 */
export async function listWheelLogs(this: Database, limit = 50): Promise<Array<{ id: number; openid: string; name: string; prize: string; delta: number; day: string; createdAt: string }>> {
    const size = Math.max(1, Math.min(200, Math.trunc(limit)));
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`id\`, \`openid\`, \`name\`, \`prize\`, \`delta\`, \`day\`,
              DATE_FORMAT(\`created_at\`, '%Y-%m-%d %H:%i:%s') AS \`createdAt\`
       FROM ${this.t('wheel_logs')} ORDER BY \`id\` DESC LIMIT ${size}`,
    );
    return rows.map((row) => ({
      id: Number(row.id ?? 0), openid: String(row.openid ?? ''), name: String(row.name ?? ''),
      prize: String(row.prize ?? ''), delta: Number(row.delta ?? 0), day: String(row.day ?? ''),
      createdAt: String(row.createdAt ?? ''),
    }));
  }

/** 最近的投票（含已结束），倒序。 */
export async function listRecentVotes(this: Database, limit = 20): Promise<VoteRow[]> {
    const size = Math.max(1, Math.min(100, Math.trunc(limit)));
    const rows = await this.q<RowDataPacket[]>(
      `SELECT *, DATE_FORMAT(\`created_at\`, '%Y-%m-%d %H:%i:%s') AS \`created_at\`
       FROM ${this.t('votes')} ORDER BY \`id\` DESC LIMIT ${size}`,
    );
    return rows.map((row) => this.normalizeVote(row));
  }

/** 所有群宠物（后台列表用）。 */
export async function listAllPets(this: Database, limit = 100): Promise<PetRow[]> {
    const size = Math.max(1, Math.min(500, Math.trunc(limit)));
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`group_openid\`, \`name\`, \`exp\`, \`feeds\`, \`last_fed_by\`,
              DATE_FORMAT(\`last_fed_at\`, '%Y-%m-%d %H:%i:%s.%f') AS \`last_fed_at\`,
              DATE_FORMAT(\`created_at\`, '%Y-%m-%d %H:%i:%s') AS \`created_at\`
       FROM ${this.t('pets')} ORDER BY \`exp\` DESC LIMIT ${size}`,
    );
    return rows.map((row) => this.normalizePet(row));
  }

/** 最近的结缘（后台列表用）。 */
export async function listRecentBonds(this: Database, limit = 100): Promise<BondRow[]> {
    const size = Math.max(1, Math.min(500, Math.trunc(limit)));
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`a_openid\`, \`a_name\`, \`b_openid\`, \`b_name\`, DATE_FORMAT(\`created_at\`, '%Y-%m-%d %H:%i:%s') AS \`created_at\`
       FROM ${this.t('bonds')} ORDER BY \`created_at\` DESC LIMIT ${size}`,
    );
    return rows.map((row) => ({
      aOpenid: String(row.a_openid ?? ''), aName: String(row.a_name ?? ''),
      bOpenid: String(row.b_openid ?? ''), bName: String(row.b_name ?? ''), createdAt: String(row.created_at ?? ''),
    }));
  }

/** 进行中的数字炸弹（后台列表用）。 */
export async function listActiveBombs(this: Database): Promise<BombRow[]> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`group_openid\`, \`low\`, \`high\`, \`secret\`, \`active\`, \`started_by\`, \`guess_count\`
       FROM ${this.t('bombs')} WHERE \`active\` = 1 ORDER BY \`updated_at\` DESC LIMIT 50`,
    );
    return rows.map((row) => ({
      groupOpenid: String(row.group_openid ?? ''), low: Number(row.low ?? 1), high: Number(row.high ?? 100),
      secret: Number(row.secret ?? 0), active: Number(row.active ?? 0) === 1,
      startedBy: String(row.started_by ?? ''), guessCount: Number(row.guess_count ?? 0),
    }));
  }

/** 周报用的个人本周发言：总数 / 字数 / 每小时分布 / 每天分布 / 常用命令。 */
export async function weekReportStats(this: Database, openid: string, from: string, to: string): Promise<{
    total: number; chars: number;
    hours: Array<{ hour: number; count: number }>;
    days: Array<{ day: string; count: number }>;
    commands: Array<{ command: string; count: number }>;
  }> {
    const [totals, hours, days, commands] = await Promise.all([
      this.q<RowDataPacket[]>(
        `SELECT COUNT(*) AS \`n\`, COALESCE(SUM(CHAR_LENGTH(\`content\`)), 0) AS \`chars\` FROM ${this.t('messages')}
         WHERE \`user_openid\` = ? AND \`received_at\` >= ? AND \`received_at\` < ?`,
        [openid, from, to],
      ),
      this.q<RowDataPacket[]>(
        `SELECT HOUR(\`received_at\`) AS \`hour\`, COUNT(*) AS \`n\` FROM ${this.t('messages')}
         WHERE \`user_openid\` = ? AND \`received_at\` >= ? AND \`received_at\` < ? GROUP BY HOUR(\`received_at\`)`,
        [openid, from, to],
      ),
      this.q<RowDataPacket[]>(
        `SELECT DATE_FORMAT(\`received_at\`, '%Y-%m-%d') AS \`day\`, COUNT(*) AS \`n\` FROM ${this.t('messages')}
         WHERE \`user_openid\` = ? AND \`received_at\` >= ? AND \`received_at\` < ?
         GROUP BY DATE_FORMAT(\`received_at\`, '%Y-%m-%d')`,
        [openid, from, to],
      ),
      this.q<RowDataPacket[]>(
        `SELECT \`command\`, COUNT(*) AS \`n\` FROM ${this.t('command_usage')}
         WHERE \`user_openid\` = ? AND \`used_at\` >= ? AND \`used_at\` < ? GROUP BY \`command\` ORDER BY \`n\` DESC LIMIT 5`,
        [openid, from, to],
      ),
    ]);
    return {
      total: Number(totals[0]?.n ?? 0),
      chars: Number(totals[0]?.chars ?? 0),
      hours: hours.map((row) => ({ hour: Number(row.hour ?? 0), count: Number(row.n ?? 0) })),
      days: days.map((row) => ({ day: String(row.day ?? ''), count: Number(row.n ?? 0) })),
      commands: commands.map((row) => ({ command: String(row.command ?? ''), count: Number(row.n ?? 0) })),
    };
  }


