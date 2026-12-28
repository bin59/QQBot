import type { RowDataPacket, ResultSetHeader } from 'mysql2/promise';

import { Paged, LoveSaveRow, SoupGameRow } from '../types';
import type { Database } from '../../db';

// 由 src/db.ts 按域拆出；通过 Object.assign 挂到 Database.prototype，方法名与签名完全不变。

// ---- 恋爱模拟「心动物语」 ----
export function loveSaveFromRow(this: Database, row: RowDataPacket): LoveSaveRow {
    return {
      openid: String(row.openid ?? ''),
      characterId: String(row.character_id ?? ''),
      chapter: Math.max(0, Number(row.chapter ?? 0)),
      affection: Number(row.affection ?? 0),
      trust: Number(row.trust ?? 0),
      heart: Number(row.heart ?? 0),
      ending: String(row.ending ?? ''),
      updatedAt: String(row.updated_at ?? ''),
    };
  }

export async function getLoveSave(this: Database, openid: string, characterId: string): Promise<LoveSaveRow | null> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT * FROM ${this.t('love_saves')} WHERE \`openid\` = ? AND \`character_id\` = ? LIMIT 1`,
      [openid, characterId],
    );
    const row = rows[0];
    return row ? this.loveSaveFromRow(row) : null;
  }

export async function listLoveSaves(this: Database, openid: string): Promise<LoveSaveRow[]> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT * FROM ${this.t('love_saves')} WHERE \`openid\` = ? ORDER BY \`updated_at\` DESC`,
      [openid],
    );
    return rows.map((row) => this.loveSaveFromRow(row));
  }

/** 新建或更新存档（整行 upsert）。 */
export async function saveLoveSave(this: Database, save: LoveSaveRow): Promise<boolean> {
    const result = await this.q<ResultSetHeader>(
      `INSERT INTO ${this.t('love_saves')}
        (\`openid\`, \`character_id\`, \`chapter\`, \`affection\`, \`trust\`, \`heart\`, \`ending\`)
       VALUES (?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
        \`chapter\` = VALUES(\`chapter\`), \`affection\` = VALUES(\`affection\`),
        \`trust\` = VALUES(\`trust\`), \`heart\` = VALUES(\`heart\`), \`ending\` = VALUES(\`ending\`)`,
      [save.openid, save.characterId, save.chapter, save.affection, save.trust, save.heart, save.ending],
    );
    return result.affectedRows > 0;
  }

export async function deleteLoveSave(this: Database, openid: string, characterId: string): Promise<number> {
    const result = await this.q<ResultSetHeader>(
      `DELETE FROM ${this.t('love_saves')} WHERE \`openid\` = ? AND \`character_id\` = ?`, [openid, characterId],
    );
    return result.affectedRows;
  }

// ---- 海龟汤（soup_games） ----
export function soupGameSelect(this: Database): string {
    const T = this.t('soup_games');
    return 'SELECT id, scene_key AS sceneKey, puzzle_id AS puzzleId, status,' +
      ' started_by AS startedBy, started_by_name AS startedByName,' +
      ' solved_by AS solvedBy, solved_by_name AS solvedByName,' +
      ' questions, hints, day,' +
      " DATE_FORMAT(created_at, '%Y-%m-%d %H:%i:%s') AS createdAt," +
      " DATE_FORMAT(updated_at, '%Y-%m-%d %H:%i:%s') AS updatedAt," +
      " IFNULL(DATE_FORMAT(finished_at, '%Y-%m-%d %H:%i:%s'), '') AS finishedAt" +
      ' FROM ' + T;
  }

export function normalizeSoupRow(this: Database, row: RowDataPacket): SoupGameRow {
    return {
      id: Number(row.id ?? 0),
      sceneKey: String(row.sceneKey ?? ''),
      puzzleId: Number(row.puzzleId ?? 0),
      status: String(row.status ?? 'playing'),
      startedBy: String(row.startedBy ?? ''),
      startedByName: String(row.startedByName ?? ''),
      solvedBy: String(row.solvedBy ?? ''),
      solvedByName: String(row.solvedByName ?? ''),
      questions: Number(row.questions ?? 0),
      hints: Number(row.hints ?? 0),
      day: String(row.day ?? ''),
      createdAt: String(row.createdAt ?? ''),
      updatedAt: String(row.updatedAt ?? ''),
      finishedAt: String(row.finishedAt ?? ''),
    };
  }

export async function getSoupGame(this: Database, id: number): Promise<SoupGameRow | null> {
    const rows = await this.q<RowDataPacket[]>(this.soupGameSelect() + ' WHERE id = ? LIMIT 1', [id]);
    return rows[0] ? this.normalizeSoupRow(rows[0]) : null;
  }

/** 当前会话进行中的那一局。 */
export async function getActiveSoup(this: Database, sceneKey: string): Promise<SoupGameRow | null> {
    const rows = await this.q<RowDataPacket[]>(
      this.soupGameSelect() + " WHERE scene_key = ? AND status = 'playing' ORDER BY id DESC LIMIT 1",
      [sceneKey],
    );
    return rows[0] ? this.normalizeSoupRow(rows[0]) : null;
  }

/** 开一局，返回新行 id。 */
export async function startSoupGame(this: Database, input: { sceneKey: string; puzzleId: number; startedBy: string; startedByName: string; day: string }): Promise<number> {
    const result = await this.q<ResultSetHeader>(
      'INSERT INTO ' + this.t('soup_games') + ' (scene_key, puzzle_id, started_by, started_by_name, day) VALUES (?, ?, ?, ?, ?)',
      [input.sceneKey.slice(0, 255), Math.trunc(input.puzzleId), input.startedBy.slice(0, 255),
        input.startedByName.slice(0, 255), input.day.slice(0, 10)],
    );
    return Number(result.insertId ?? 0);
  }

/** 提问 / 提示次数 +1。 */
export async function bumpSoupProgress(this: Database, id: number, kind: 'questions' | 'hints'): Promise<void> {
    const column = kind === 'hints' ? 'hints' : 'questions';
    await this.q(
      'UPDATE ' + this.t('soup_games') + ' SET ' + column + ' = ' + column + " + 1 WHERE id = ? AND status = 'playing'",
      [id],
    );
  }

/** 结束一局：solved（猜中）/ revealed（揭底）/ abandoned（放弃）。 */
export async function finishSoupGame(this: Database, id: number, input: { status: 'solved' | 'revealed' | 'abandoned'; solvedBy?: string; solvedByName?: string }): Promise<void> {
    await this.q(
      'UPDATE ' + this.t('soup_games') + ' SET status = ?, solved_by = ?, solved_by_name = ?, finished_at = NOW(3) WHERE id = ?',
      [input.status, (input.solvedBy ?? '').slice(0, 255), (input.solvedByName ?? '').slice(0, 255), id],
    );
  }

/** 这个会话最近玩过的题号（抽新题时避开）。 */
export async function listRecentSoupIds(this: Database, sceneKey: string, limit = 120): Promise<number[]> {
    const size = Math.max(1, Math.min(1000, Math.floor(limit)));
    const rows = await this.q<RowDataPacket[]>(
      'SELECT puzzle_id AS puzzleId FROM ' + this.t('soup_games') + ' WHERE scene_key = ? ORDER BY id DESC LIMIT ?',
      [sceneKey, size],
    );
    return rows.map((row) => Number(row.puzzleId) || 0);
  }

/** 后台对局记录：按状态 / 日期筛，倒序分页。 */
export async function querySoupGames(this: Database, filter: { status?: string; day?: string; limit?: number; offset?: number } = {}): Promise<Paged<SoupGameRow>> {
    const limit = Math.max(1, Math.min(200, Math.floor(filter.limit ?? 30)));
    const offset = Math.max(0, Math.floor(filter.offset ?? 0));
    const where: string[] = [];
    const params: Array<string | number> = [];
    const allowed = ['playing', 'solved', 'revealed', 'abandoned'];
    if (filter.status && allowed.includes(filter.status)) {
      where.push('status = ?');
      params.push(filter.status);
    }
    if (filter.day) {
      where.push('day = ?');
      params.push(String(filter.day).slice(0, 10));
    }
    const clause = where.length ? ' WHERE ' + where.join(' AND ') : '';
    const rows = await this.q<RowDataPacket[]>(
      this.soupGameSelect() + clause + ' ORDER BY id DESC LIMIT ? OFFSET ?',
      [...params, limit, offset],
    );
    const [count] = await this.q<RowDataPacket[]>(
      'SELECT COUNT(*) AS n FROM ' + this.t('soup_games') + clause, params,
    );
    return { rows: rows.map((row) => this.normalizeSoupRow(row)), total: Number(count?.n ?? 0) };
  }

/** 后台概览：全网 / 当日 的对局数、进行中、已解出。 */
export async function soupStats(this: Database, day: string): Promise<{ total: number; playing: number; solved: number; revealed: number; todayTotal: number; todaySolved: number }> {
    const rows = await this.q<RowDataPacket[]>(
      'SELECT COUNT(*) AS total,' +
      " COALESCE(SUM(status = 'playing'), 0) AS playing," +
      " COALESCE(SUM(status = 'solved'), 0) AS solved," +
      " COALESCE(SUM(status = 'revealed'), 0) AS revealed," +
      ' COALESCE(SUM(day = ?), 0) AS todayTotal,' +
      " COALESCE(SUM(day = ? AND status = 'solved'), 0) AS todaySolved" +
      ' FROM ' + this.t('soup_games'),
      [day, day],
    );
    const row = rows[0] ?? {};
    return {
      total: Number(row.total ?? 0), playing: Number(row.playing ?? 0), solved: Number(row.solved ?? 0),
      revealed: Number(row.revealed ?? 0), todayTotal: Number(row.todayTotal ?? 0), todaySolved: Number(row.todaySolved ?? 0),
    };
  }



