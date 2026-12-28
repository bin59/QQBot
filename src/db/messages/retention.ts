import type { RowDataPacket, ResultSetHeader } from 'mysql2/promise';

import { MessageRow } from '../types';
import type { Database } from '../../db';

export const MESSAGE_RETENTION_SETTING = 'message.attachment_retention_days';
export const DEFAULT_MESSAGE_RETENTION_DAYS = 7;

export async function getMessageRetentionDays(this: Database): Promise<number> {
    const row = await this.getSetting(MESSAGE_RETENTION_SETTING);
    const value = Number(row?.value);
    if (!Number.isFinite(value)) return DEFAULT_MESSAGE_RETENTION_DAYS;
    return Math.min(365, Math.max(0, Math.trunc(value)));
  }

export async function saveMessageRetentionDays(this: Database, days: number): Promise<number> {
    const next = Math.min(365, Math.max(0, Math.trunc(Number(days) || 0)));
    await this.saveSetting(MESSAGE_RETENTION_SETTING, String(next));
    return next;
  }

/**
   * 可选保留策略：把超过 N 天的消息里的长 JSON（attachments / ark_data）清空，只留正文。
   * 按 received_at 升序分批 UPDATE，走 idx_messages_received；0 天表示不清理。
   */
export async function pruneMessageAttachments(this: Database, opts: {
    olderThanDays?: number;
    batch?: number;
  } = {}): Promise<{ scanned: number; cleared: number; retentionDays: number }> {
    const retentionDays = opts.olderThanDays === undefined
      ? await this.getMessageRetentionDays()
      : Math.min(365, Math.max(0, Math.trunc(Number(opts.olderThanDays) || 0)));
    if (retentionDays <= 0) return { scanned: 0, cleared: 0, retentionDays };
    const batch = Math.min(5000, Math.max(1, Math.trunc(Number(opts.batch) || 1000)));
    let scanned = 0;
    let cleared = 0;
    for (let round = 0; round < 10; round += 1) {
      const rows = await this.q<RowDataPacket[]>(
        `SELECT \`id\` FROM ${this.t('messages')}
         WHERE \`received_at\` < DATE_SUB(NOW(), INTERVAL ? DAY)
           AND ((\`attachments\` IS NOT NULL AND \`attachments\` <> '')
             OR (\`ark_data\` IS NOT NULL AND \`ark_data\` <> ''))
         ORDER BY \`received_at\` ASC LIMIT ?`,
        [retentionDays, batch],
      );
      if (rows.length === 0) break;
      const ids = rows.map((row) => String(row.id ?? '')).filter(Boolean);
      if (ids.length === 0) break;
      const result = await this.q<ResultSetHeader>(
        `UPDATE ${this.t('messages')} SET \`attachments\` = NULL, \`ark_data\` = NULL
         WHERE \`id\` IN (${ids.map(() => '?').join(',')})`,
        ids,
      );
      scanned += rows.length;
      cleared += result.affectedRows;
      if (rows.length < batch) break;
    }
    return { scanned, cleared, retentionDays };
  }

/** 按关键词搜索入库消息（内容或发言人），返回最近 N 条。 */
export async function searchMessages(this: Database, keyword: string, limit = 8): Promise<MessageRow[]> {
    const like = `%${keyword}%`;
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`id\`, \`scene\`, \`event_type\` AS \`eventType\`, \`group_openid\` AS \`groupOpenid\`,
              \`user_openid\` AS \`userOpenid\`, \`author_name\` AS \`authorName\`, \`content\`,
              COALESCE(\`attachments\`, '') AS \`attachments\`, COALESCE(\`ark_data\`, '') AS \`arkData\`,
              \`event_time\` AS \`eventTime\`, \`received_at\` AS \`receivedAt\`
       FROM ${this.t('messages')}
       WHERE \`content\` LIKE ? OR \`author_name\` LIKE ?
       ORDER BY \`received_at\` DESC LIMIT ?`,
      [like, like, limit],
    );
    return rows as unknown as MessageRow[];
  }


