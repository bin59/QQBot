import type { RowDataPacket, ResultSetHeader } from 'mysql2/promise';

import { normalizeQueryTime, escapeLike, Paged, AiSessionRow, AiLogRow, AiLogQuery } from '../types';
import type { Database } from '../../db';

// ---------- AI 会话历史 ----------
export async function getAiHistory(this: Database, userOpenid: string): Promise<AiSessionRow | null> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`user_openid\` AS \`userOpenid\`, \`history_json\` AS \`historyJson\`,
              DATE_FORMAT(\`updated_at\`, '%Y-%m-%d %H:%i:%s') AS \`updatedAt\`
       FROM ${this.t('ai_sessions')} WHERE \`user_openid\` = ? LIMIT 1`, [userOpenid],
    );
    return (rows[0] as unknown as AiSessionRow) ?? null;
  }

export async function setAiHistory(this: Database, userOpenid: string, historyJson: string): Promise<void> {
    await this.q(
      `INSERT INTO ${this.t('ai_sessions')} (\`user_openid\`, \`history_json\`) VALUES (?, ?)
       ON DUPLICATE KEY UPDATE \`history_json\` = VALUES(\`history_json\`)`,
      [userOpenid, historyJson.slice(0, 200000)],
    );
  }

export async function clearAiHistory(this: Database, userOpenid: string): Promise<void> {
    await this.q(`DELETE FROM ${this.t('ai_sessions')} WHERE \`user_openid\` = ?`, [userOpenid]);
  }

/** 记一条 AI 问答流水（成功/失败都记，失败时 answer 存错误理由）。 */
export async function insertAiLog(this: Database, entry: Omit<AiLogRow, 'id' | 'createdAt'>): Promise<number> {
    const cut = (value: unknown, max: number): string => String(value ?? '').slice(0, max);
    const rows = await this.q<ResultSetHeader>(
      `INSERT INTO ${this.t('ai_logs')}
       (\`scene\`, \`group_openid\`, \`user_openid\`, \`user_name\`, \`source\`, \`model\`,
        \`question\`, \`answer\`, \`ok\`, \`error\`, \`latency_ms\`)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        cut(entry.scene, 10), cut(entry.groupOpenid, 255), cut(entry.userOpenid, 255),
        cut(entry.userName, 255), cut(entry.source, 16), cut(entry.model, 100),
        cut(entry.question, 4000), cut(entry.answer, 8000),
        entry.ok ? 1 : 0, cut(entry.error, 255), Math.max(0, Math.min(600_000, Math.floor(entry.latencyMs))),
      ],
    );
    return Number(rows.insertId ?? 0);
  }

export async function queryAiLogs(this: Database, query: AiLogQuery = {}): Promise<Paged<AiLogRow>> {
    const limit = Math.max(1, Math.min(500, Math.floor(query.limit ?? 100)));
    const offset = Math.max(0, Math.floor(query.offset ?? 0));
    const where: string[] = [];
    const params: Array<string | number> = [];

    const user = String(query.user ?? '').trim();
    if (user) {
      where.push('(`user_openid` = ? OR `user_name` LIKE ?)');
      params.push(user, `%${escapeLike(user)}%`);
    }
    const keyword = String(query.keyword ?? '').trim();
    if (keyword) {
      const like = `%${escapeLike(keyword)}%`;
      where.push('(`question` LIKE ? OR `answer` LIKE ? OR `user_name` LIKE ?)');
      params.push(like, like, like);
    }
    if (query.source) {
      where.push('`source` = ?');
      params.push(query.source.slice(0, 16));
    }
    if (query.scene === 'group' || query.scene === 'c2c') {
      where.push('`scene` = ?');
      params.push(query.scene);
    }
    if (query.ok === true || query.ok === false) {
      where.push('`ok` = ?');
      params.push(query.ok ? 1 : 0);
    }
    const from = normalizeQueryTime(query.from, false);
    if (from) {
      where.push('`created_at` >= ?');
      params.push(from);
    }
    const to = normalizeQueryTime(query.to, true);
    if (to) {
      where.push('`created_at` <= ?');
      params.push(to);
    }
    const clause = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';

    const totals = await this.q<RowDataPacket[]>(
      `SELECT COUNT(*) AS \`n\` FROM ${this.t('ai_logs')} ${clause}`,
      params,
    );
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`id\`, \`scene\`, \`group_openid\` AS \`groupOpenid\`, \`user_openid\` AS \`userOpenid\`,
              \`user_name\` AS \`userName\`, \`source\`, \`model\`, \`question\`, \`answer\`,
              \`ok\`, \`error\`, \`latency_ms\` AS \`latencyMs\`,
              DATE_FORMAT(\`created_at\`, '%Y-%m-%d %H:%i:%s') AS \`createdAt\`
       FROM ${this.t('ai_logs')} ${clause}
       ORDER BY \`id\` DESC LIMIT ? OFFSET ?`,
      [...params, limit, offset],
    );
    const list = (rows as unknown as AiLogRow[]).map((row) => ({ ...row, ok: Number(row.ok) === 1 }));
    return { total: Number(totals[0]?.n ?? 0), rows: list };
  }

export async function getAiLogs(this: Database, limit = 100): Promise<AiLogRow[]> {
    return (await this.queryAiLogs({ limit })).rows;
  }

/** 清空 AI 流水；给 before 时只删该时间之前的。返回删除条数。 */
export async function clearAiLogs(this: Database, before?: string): Promise<number> {
    const cut = normalizeQueryTime(before, true);
    const rows = cut
      ? await this.q<ResultSetHeader>(`DELETE FROM ${this.t('ai_logs')} WHERE \`created_at\` <= ?`, [cut])
      : await this.q<ResultSetHeader>(`DELETE FROM ${this.t('ai_logs')}`);
    return Number(rows.affectedRows ?? 0);
  }


