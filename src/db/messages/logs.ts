import type { RowDataPacket } from 'mysql2/promise';

import type { LogEntry } from '../../logger';
import { toMysqlTime, normalizeQueryTime, escapeLike, LogQuery, Paged } from '../types';
import type { Database } from '../../db';

// ---- 日志 ----
export async function insertLog(this: Database, entry: LogEntry): Promise<void> {
    const time = toMysqlTime(entry.time);
    let fieldsJson: string | null = null;
    if (entry.fields) {
      try {
        fieldsJson = JSON.stringify(entry.fields);
      } catch {
        fieldsJson = null;
      }
    }
    await this.q(
      `INSERT INTO ${this.t('logs')} (\`time\`, \`level\`, \`scope\`, \`message\`, \`fields_json\`)
       VALUES (?, ?, ?, ?, ?)`,
      [time, entry.level, String(entry.scope ?? '').slice(0, 100), entry.message.slice(0, 2000), fieldsJson],
    );
  }

/** 运行日志检索：级别 + 关键词（消息/作用域）+ 时间范围 + 分页。 */
export async function queryLogs(this: Database, query: LogQuery = {}): Promise<Paged<LogEntry>> {
    const limit = Math.max(1, Math.min(500, Math.floor(query.limit ?? 200)));
    const offset = Math.max(0, Math.floor(query.offset ?? 0));
    const where: string[] = [];
    const params: Array<string | number> = [];

    if (query.level) {
      where.push('`level` = ?');
      params.push(query.level);
    }
    const keyword = String(query.keyword ?? '').trim();
    if (keyword) {
      const like = `%${escapeLike(keyword)}%`;
      where.push('(`message` LIKE ? OR `scope` LIKE ? OR `fields_json` LIKE ?)');
      params.push(like, like, like);
    }
    const from = normalizeQueryTime(query.from, false);
    if (from) {
      where.push('`time` >= ?');
      params.push(from);
    }
    const to = normalizeQueryTime(query.to, true);
    if (to) {
      where.push('`time` <= ?');
      params.push(to);
    }
    const clause = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';

    const totals = await this.q<RowDataPacket[]>(
      `SELECT COUNT(*) AS \`n\` FROM ${this.t('logs')} ${clause}`,
      params,
    );
    const rows = await this.q<RowDataPacket[]>(
      `SELECT SUBSTRING(DATE_FORMAT(\`time\`, '%Y-%m-%d %H:%i:%s.%f'), 1, 23) AS \`time\`,
              \`level\`, \`scope\`, \`message\`, \`fields_json\`
       FROM ${this.t('logs')} ${clause}
       ORDER BY \`time\` DESC, \`id\` DESC LIMIT ? OFFSET ?`,
      [...params, limit, offset],
    );
    return {
      total: Number(totals[0]?.n ?? 0),
      rows: rows.map((row) => {
        let fields: Record<string, unknown> | undefined;
        if (row.fields_json) {
          try {
            fields = JSON.parse(row.fields_json as string) as Record<string, unknown>;
          } catch {
            fields = undefined;
          }
        }
        return {
          time: String(row.time ?? ''),
          level: row.level as LogEntry['level'],
          scope: String(row.scope ?? ''),
          message: String(row.message ?? ''),
          fields,
        };
      }),
    };
  }

/** 兼容旧调用：按级别取最近 N 条，时间正序。 */
export async function getLogs(this: Database, level: string, limit: number): Promise<LogEntry[]> {
    const page = await this.queryLogs({ level: level || undefined, limit });
    return page.rows.reverse();
  }

export async function clearLogs(this: Database): Promise<void> {
    await this.q(`DELETE FROM ${this.t('logs')}`);
  }



