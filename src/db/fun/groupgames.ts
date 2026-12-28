import type { RowDataPacket, ResultSetHeader } from 'mysql2/promise';

import { BombRow, VoteRow, VoteBallotRow, PetRow, BondRow } from '../types';
import type { Database } from '../../db';

// 由 src/db.ts 按域拆出；通过 Object.assign 挂到 Database.prototype，方法名与签名完全不变。

// ---- 数字炸弹 ----
export async function getBomb(this: Database, groupOpenid: string): Promise<BombRow | null> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`group_openid\`, \`low\`, \`high\`, \`secret\`, \`active\`, \`started_by\`, \`guess_count\`
       FROM ${this.t('bombs')} WHERE \`group_openid\` = ? LIMIT 1`, [groupOpenid],
    );
    const row = rows[0];
    return row ? {
      groupOpenid: String(row.group_openid), low: Number(row.low ?? 1), high: Number(row.high ?? 100),
      secret: Number(row.secret ?? 0), active: Number(row.active ?? 0) === 1,
      startedBy: String(row.started_by ?? ''), guessCount: Number(row.guess_count ?? 0),
    } : null;
  }

export async function saveBomb(this: Database, input: { groupOpenid: string; low: number; high: number; secret: number; startedBy: string }): Promise<void> {
    await this.q(
      `INSERT INTO ${this.t('bombs')} (\`group_openid\`, \`low\`, \`high\`, \`secret\`, \`active\`, \`started_by\`, \`guess_count\`)
       VALUES (?, ?, ?, ?, 1, ?, 0)
       ON DUPLICATE KEY UPDATE \`low\` = VALUES(\`low\`), \`high\` = VALUES(\`high\`), \`secret\` = VALUES(\`secret\`),
         \`active\` = 1, \`started_by\` = VALUES(\`started_by\`), \`guess_count\` = 0`,
      [input.groupOpenid, Math.trunc(input.low), Math.trunc(input.high), Math.trunc(input.secret), input.startedBy],
    );
  }

export async function updateBombRange(this: Database, groupOpenid: string, low: number, high: number): Promise<void> {
    await this.q(
      `UPDATE ${this.t('bombs')} SET \`low\` = ?, \`high\` = ?, \`guess_count\` = \`guess_count\` + 1 WHERE \`group_openid\` = ?`,
      [Math.trunc(low), Math.trunc(high), groupOpenid],
    );
  }

export async function closeBomb(this: Database, groupOpenid: string): Promise<void> {
    await this.q(`UPDATE ${this.t('bombs')} SET \`active\` = 0 WHERE \`group_openid\` = ?`, [groupOpenid]);
  }

// ---- 群投票 ----
export async function createVote(this: Database, input: {
    groupOpenid: string; title: string; options: string[]; createdBy: string; createdByName: string;
  }): Promise<number> {
    const result = await this.q<ResultSetHeader>(
      `INSERT INTO ${this.t('votes')} (\`group_openid\`, \`title\`, \`options_json\`, \`created_by\`, \`created_by_name\`)
       VALUES (?, ?, ?, ?, ?)`,
      [input.groupOpenid, input.title.slice(0, 200), JSON.stringify(input.options), input.createdBy,
        input.createdByName.slice(0, 255)],
    );
    return Number(result.insertId ?? 0);
  }

export function normalizeVote(this: Database, row: RowDataPacket): VoteRow {
    return {
      id: Number(row.id ?? 0), groupOpenid: String(row.group_openid ?? ''), title: String(row.title ?? ''),
      optionsJson: String(row.options_json ?? '[]'), createdBy: String(row.created_by ?? ''),
      createdByName: String(row.created_by_name ?? ''), closed: Number(row.closed ?? 0) === 1,
      createdAt: String(row.created_at ?? ''),
    };
  }

export async function getVote(this: Database, id: number): Promise<VoteRow | null> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT *, DATE_FORMAT(\`created_at\`, '%Y-%m-%d %H:%i:%s') AS \`created_at\` FROM ${this.t('votes')} WHERE \`id\` = ? LIMIT 1`,
      [id],
    );
    return rows[0] ? this.normalizeVote(rows[0]!) : null;
  }

export async function listVotes(this: Database, groupOpenid: string, onlyOpen = true, limit = 10): Promise<VoteRow[]> {
    const size = Math.max(1, Math.min(50, Math.trunc(limit)));
    const where = onlyOpen ? 'AND \`closed\` = 0' : '';
    const rows = await this.q<RowDataPacket[]>(
      `SELECT *, DATE_FORMAT(\`created_at\`, '%Y-%m-%d %H:%i:%s') AS \`created_at\` FROM ${this.t('votes')}
       WHERE \`group_openid\` = ? ${where} ORDER BY \`id\` DESC LIMIT ${size}`,
      [groupOpenid],
    );
    return rows.map((row) => this.normalizeVote(row));
  }

export async function castVote(this: Database, voteId: number, openid: string, name: string, optionIndex: number): Promise<void> {
    await this.q(
      `INSERT INTO ${this.t('vote_ballots')} (\`vote_id\`, \`user_openid\`, \`name\`, \`option_index\`)
       VALUES (?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE \`name\` = VALUES(\`name\`), \`option_index\` = VALUES(\`option_index\`)`,
      [voteId, openid, name.slice(0, 255), Math.trunc(optionIndex)],
    );
  }

export async function listBallots(this: Database, voteId: number): Promise<VoteBallotRow[]> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`vote_id\`, \`user_openid\`, \`name\`, \`option_index\` FROM ${this.t('vote_ballots')} WHERE \`vote_id\` = ?`,
      [voteId],
    );
    return rows.map((row) => ({
      voteId: Number(row.vote_id ?? 0), userOpenid: String(row.user_openid ?? ''),
      name: String(row.name ?? ''), optionIndex: Number(row.option_index ?? 0),
    }));
  }

export async function closeVote(this: Database, voteId: number): Promise<void> {
    await this.q(`UPDATE ${this.t('votes')} SET \`closed\` = 1 WHERE \`id\` = ?`, [voteId]);
  }

// ---- 群宠物 ----
export function normalizePet(this: Database, row: RowDataPacket): PetRow {
    return {
      groupOpenid: String(row.group_openid ?? ''), name: String(row.name ?? ''), exp: Number(row.exp ?? 0),
      feeds: Number(row.feeds ?? 0), lastFedBy: String(row.last_fed_by ?? ''),
      lastFedAt: row.last_fed_at ? String(row.last_fed_at) : null, createdAt: String(row.created_at ?? ''),
    };
  }

export async function getPet(this: Database, groupOpenid: string): Promise<PetRow | null> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`group_openid\`, \`name\`, \`exp\`, \`feeds\`, \`last_fed_by\`,
              DATE_FORMAT(\`last_fed_at\`, '%Y-%m-%d %H:%i:%s.%f') AS \`last_fed_at\`,
              DATE_FORMAT(\`created_at\`, '%Y-%m-%d %H:%i:%s') AS \`created_at\`
       FROM ${this.t('pets')} WHERE \`group_openid\` = ? LIMIT 1`, [groupOpenid],
    );
    return rows[0] ? this.normalizePet(rows[0]!) : null;
  }

export async function ensurePet(this: Database, groupOpenid: string, name: string): Promise<PetRow> {
    await this.q(
      `INSERT IGNORE INTO ${this.t('pets')} (\`group_openid\`, \`name\`) VALUES (?, ?)`,
      [groupOpenid, name.slice(0, 64)],
    );
    return (await this.getPet(groupOpenid))!;
  }

export async function feedPet(this: Database, groupOpenid: string, expDelta: number, fedBy: string): Promise<PetRow> {
    await this.q(
      `UPDATE ${this.t('pets')} SET \`exp\` = \`exp\` + ?, \`feeds\` = \`feeds\` + 1,
         \`last_fed_by\` = ?, \`last_fed_at\` = NOW(3) WHERE \`group_openid\` = ?`,
      [Math.trunc(expDelta), fedBy.slice(0, 64), groupOpenid],
    );
    return (await this.getPet(groupOpenid))!;
  }

export async function renamePet(this: Database, groupOpenid: string, name: string): Promise<void> {
    await this.q(`UPDATE ${this.t('pets')} SET \`name\` = ? WHERE \`group_openid\` = ?`, [name.slice(0, 64), groupOpenid]);
  }

/** 距该宠物上次被喂多少秒（无记录 / 没喂过返回 null）。 */
export async function getPetFeedAgo(this: Database, groupOpenid: string): Promise<number | null> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`last_fed_at\`, TIMESTAMPDIFF(SECOND, \`last_fed_at\`, NOW(3)) AS \`ago\` FROM ${this.t('pets')} WHERE \`group_openid\` = ?`,
      [groupOpenid],
    );
    const value = rows[0]?.ago;
    return value === null || value === undefined ? null : Math.max(0, Number(value));
  }

// ---- 结缘 ----
export async function getBondBetween(this: Database, aOpenid: string, bOpenid: string): Promise<BondRow | null> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`a_openid\`, \`a_name\`, \`b_openid\`, \`b_name\`, DATE_FORMAT(\`created_at\`, '%Y-%m-%d %H:%i:%s') AS \`created_at\`
       FROM ${this.t('bonds')} WHERE \`a_openid\` = ? AND \`b_openid\` = ? LIMIT 1`,
      [aOpenid, bOpenid],
    );
    const row = rows[0];
    return row ? {
      aOpenid: String(row.a_openid), aName: String(row.a_name ?? ''),
      bOpenid: String(row.b_openid), bName: String(row.b_name ?? ''), createdAt: String(row.created_at ?? ''),
    } : null;
  }

export async function listBondsOf(this: Database, openid: string): Promise<BondRow[]> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`a_openid\`, \`a_name\`, \`b_openid\`, \`b_name\`, DATE_FORMAT(\`created_at\`, '%Y-%m-%d %H:%i:%s') AS \`created_at\`
       FROM ${this.t('bonds')} WHERE \`a_openid\` = ? OR \`b_openid\` = ? ORDER BY \`created_at\` ASC`,
      [openid, openid],
    );
    return rows.map((row) => ({
      aOpenid: String(row.a_openid), aName: String(row.a_name ?? ''),
      bOpenid: String(row.b_openid), bName: String(row.b_name ?? ''), createdAt: String(row.created_at ?? ''),
    }));
  }

export async function createBond(this: Database, aOpenid: string, aName: string, bOpenid: string, bName: string): Promise<boolean> {
    const result = await this.q<ResultSetHeader>(
      `INSERT IGNORE INTO ${this.t('bonds')} (\`a_openid\`, \`b_openid\`, \`a_name\`, \`b_name\`) VALUES (?, ?, ?, ?)`,
      [aOpenid, bOpenid, aName.slice(0, 255), bName.slice(0, 255)],
    );
    return result.affectedRows > 0;
  }

export async function removeBond(this: Database, aOpenid: string, bOpenid: string): Promise<number> {
    const result = await this.q<ResultSetHeader>(
      `DELETE FROM ${this.t('bonds')} WHERE \`a_openid\` = ? AND \`b_openid\` = ?`, [aOpenid, bOpenid],
    );
    return result.affectedRows;
  }



