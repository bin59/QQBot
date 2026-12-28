import type { RowDataPacket, ResultSetHeader } from 'mysql2/promise';

import { AchievementRow, RaceBetRow } from '../types';
import type { Database } from '../../db';

// 由 src/db.ts 按域拆出；通过 Object.assign 挂到 Database.prototype，方法名与签名完全不变。

// ---- 趣味玩法（成就 / 赛马 / 转盘 / 炸弹 / 投票 / 宠物 / 结缘 / 周报） ----
export async function listAchievements(this: Database, openid: string): Promise<AchievementRow[]> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`openid\`, \`code\`, DATE_FORMAT(\`unlocked_at\`, '%Y-%m-%d %H:%i:%s') AS \`unlockedAt\`
       FROM ${this.t('achievements')} WHERE \`openid\` = ? ORDER BY \`unlocked_at\` ASC`,
      [openid],
    );
    return rows.map((row) => ({
      openid: String(row.openid ?? openid), code: String(row.code ?? ''), unlockedAt: String(row.unlockedAt ?? ''),
    }));
  }

/** 解锁成就：已经解过返回 false（INSERT IGNORE 看 affectedRows）。 */
export async function unlockAchievement(this: Database, openid: string, code: string): Promise<boolean> {
    const result = await this.q<ResultSetHeader>(
      `INSERT IGNORE INTO ${this.t('achievements')} (\`openid\`, \`code\`) VALUES (?, ?)`,
      [openid, String(code).slice(0, 64)],
    );
    return result.affectedRows > 0;
  }

export async function countRaceWins(this: Database, openid: string): Promise<number> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT COUNT(*) AS \`n\` FROM ${this.t('race_bets')} WHERE \`openid\` = ? AND \`won\` = 1`, [openid],
    );
    return Number(rows[0]?.n ?? 0);
  }

export async function countWheelSpins(this: Database, openid: string): Promise<number> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT COUNT(*) AS \`n\` FROM ${this.t('wheel_logs')} WHERE \`openid\` = ?`, [openid],
    );
    return Number(rows[0]?.n ?? 0);
  }

export async function countWheelToday(this: Database, openid: string, day: string): Promise<number> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT COUNT(*) AS \`n\` FROM ${this.t('wheel_logs')} WHERE \`openid\` = ? AND \`day\` = ?`, [openid, day],
    );
    return Number(rows[0]?.n ?? 0);
  }

/** 写一条转盘流水（抽完才写，用于每日限次与成就计数）。 */
export async function insertWheelLog(this: Database, input: { openid: string; name: string; prize: string; delta: number; day: string }): Promise<void> {
    await this.q(
      `INSERT INTO ${this.t('wheel_logs')} (\`openid\`, \`name\`, \`prize\`, \`delta\`, \`day\`) VALUES (?, ?, ?, ?, ?)`,
      [input.openid, input.name.slice(0, 255), input.prize.slice(0, 64), Math.trunc(input.delta), input.day],
    );
  }

export async function getRaceBetOf(this: Database, day: string, openid: string): Promise<RaceBetRow | null> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT * FROM ${this.t('race_bets')} WHERE \`day\` = ? AND \`openid\` = ? ORDER BY \`id\` DESC LIMIT 1`,
      [day, openid],
    );
    return rows[0] ? this.normalizeRaceBet(rows[0]!) : null;
  }

export function normalizeRaceBet(this: Database, row: RowDataPacket): RaceBetRow {
    return {
      id: Number(row.id ?? 0), day: String(row.day ?? ''), openid: String(row.openid ?? ''),
      name: String(row.name ?? ''), horse: Number(row.horse ?? 0), stake: Number(row.stake ?? 0),
      odds: Number(row.odds ?? 0), checkinKey: String(row.checkin_key ?? ''),
      settled: Number(row.settled ?? 0) === 1, won: Number(row.won ?? 0) === 1,
      payout: Number(row.payout ?? 0), createdAt: String(row.created_at ?? ''),
    };
  }

export async function addRaceBet(this: Database, input: {
    day: string; openid: string; name: string; horse: number; stake: number; odds: number; checkinKey: string;
  }): Promise<number> {
    const result = await this.q<ResultSetHeader>(
      `INSERT INTO ${this.t('race_bets')}
       (\`day\`, \`openid\`, \`name\`, \`horse\`, \`stake\`, \`odds\`, \`checkin_key\`)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [input.day, input.openid, input.name.slice(0, 255), input.horse, Math.trunc(input.stake),
        Math.round(input.odds * 100) / 100, input.checkinKey],
    );
    return Number(result.insertId ?? 0);
  }

export async function listRaceBets(this: Database, day: string): Promise<RaceBetRow[]> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT * FROM ${this.t('race_bets')} WHERE \`day\` = ? ORDER BY \`id\` ASC`, [day],
    );
    return rows.map((row) => this.normalizeRaceBet(row));
  }

export async function listUnsettledRaceBets(this: Database, day: string): Promise<RaceBetRow[]> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT * FROM ${this.t('race_bets')} WHERE \`day\` = ? AND \`settled\` = 0`, [day],
    );
    return rows.map((row) => this.normalizeRaceBet(row));
  }

export async function settleRaceBet(this: Database, id: number, won: boolean, payout: number): Promise<void> {
    await this.q(
      `UPDATE ${this.t('race_bets')} SET \`settled\` = 1, \`won\` = ?, \`payout\` = ? WHERE \`id\` = ?`,
      [won ? 1 : 0, Math.trunc(payout), id],
    );
  }



