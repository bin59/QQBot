import type { RowDataPacket } from 'mysql2/promise';

import { normalizeQueryTime, escapeLike, EventQuery, Paged, EventRow } from '../types';
import type { Database } from '../../db';

export async function insertEvent(this: Database, entry: Omit<EventRow, 'id' | 'receivedAt'>): Promise<void> {
    await this.q(
      `INSERT INTO ${this.t('events')}
       (\`event_type\`, \`scene\`, \`group_openid\`, \`user_openid\`, \`summary\`, \`raw_json\`)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        String(entry.eventType).slice(0, 64),
        String(entry.scene ?? '').slice(0, 10),
        String(entry.groupOpenid ?? '').slice(0, 255),
        String(entry.userOpenid ?? '').slice(0, 255),
        String(entry.summary ?? '').slice(0, 500),
        String(entry.rawJson ?? '').slice(0, 60000),
      ],
    );
  }

/** 事件检索：类型 / 关键词（摘要、OpenID）/ 时间范围 / 分页。 */
export async function queryEvents(this: Database, query: EventQuery = {}): Promise<Paged<EventRow>> {
    const limit = Math.max(1, Math.min(500, Math.floor(query.limit ?? 100)));
    const offset = Math.max(0, Math.floor(query.offset ?? 0));
    const where: string[] = [];
    const params: Array<string | number> = [];

    if (query.eventType) {
      where.push('`event_type` = ?');
      params.push(String(query.eventType).slice(0, 64));
    }
    const keyword = String(query.keyword ?? '').trim();
    if (keyword) {
      const like = `%${escapeLike(keyword)}%`;
      where.push('(`summary` LIKE ? OR `user_openid` LIKE ? OR `group_openid` LIKE ? OR `raw_json` LIKE ?)');
      params.push(like, like, like, like);
    }
    const from = normalizeQueryTime(query.from, false);
    if (from) {
      where.push('`received_at` >= ?');
      params.push(from);
    }
    const to = normalizeQueryTime(query.to, true);
    if (to) {
      where.push('`received_at` <= ?');
      params.push(to);
    }
    const clause = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';

    const totals = await this.q<RowDataPacket[]>(
      `SELECT COUNT(*) AS \`n\` FROM ${this.t('events')} ${clause}`,
      params,
    );
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`id\`, \`event_type\` AS \`eventType\`, \`scene\`, \`group_openid\` AS \`groupOpenid\`,
              \`user_openid\` AS \`userOpenid\`, \`summary\`, \`raw_json\` AS \`rawJson\`,
              SUBSTRING(DATE_FORMAT(\`received_at\`, '%Y-%m-%d %H:%i:%s.%f'), 1, 23) AS \`receivedAt\`
       FROM ${this.t('events')} ${clause}
       ORDER BY \`received_at\` DESC, \`id\` DESC LIMIT ? OFFSET ?`,
      [...params, limit, offset],
    );
    return { total: Number(totals[0]?.n ?? 0), rows: await this.decorateEventMentions(rows as unknown as EventRow[]) };
  }

export async function getEvents(this: Database, limit: number, eventType?: string): Promise<EventRow[]> {
    return (await this.queryEvents({ eventType, limit })).rows;
  }



