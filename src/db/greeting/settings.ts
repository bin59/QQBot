import type { RowDataPacket } from 'mysql2/promise';

import type { Database } from '../../db';

/** 读一条网页可调参数（`bot_settings`，值是 JSON 字符串）。 */
export async function getSetting(this: Database, key: string): Promise<{ value: string; updatedAt: string } | null> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`v\` AS \`value\`, \`updated_at\` AS \`updatedAt\` FROM ${this.t('settings')} WHERE \`k\` = ?`,
      [key],
    );
    const row = rows[0];
    if (!row) return null;
    return { value: String(row.value ?? ''), updatedAt: String(row.updatedAt ?? '') };
  }

/** 覆盖写一条参数，返回数据库里的更新时间（便于前端显示「最后修改」）。 */
export async function saveSetting(this: Database, key: string, value: string): Promise<string> {
    await this.q(
      `INSERT INTO ${this.t('settings')} (\`k\`, \`v\`) VALUES (?, ?)
       ON DUPLICATE KEY UPDATE \`v\` = ?`,
      [key, value, value],
    );
    return (await this.getSetting(key))?.updatedAt ?? '';
  }



