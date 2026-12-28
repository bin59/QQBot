import type { RowDataPacket, ResultSetHeader } from 'mysql2/promise';

import { CountdownRow } from '../types';
import type { Database } from '../../db';

// ---- 倒计时 ----
export async function getCountdowns(this: Database): Promise<CountdownRow[]> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`id\`, \`name\`, DATE_FORMAT(\`target_date\`, '%Y-%m-%d') AS \`target\`,
              \`owner_openid\` AS \`owner\`, DATE_FORMAT(\`created_at\`, '%Y-%m-%d') AS \`createdAt\`
       FROM ${this.t('countdowns')} ORDER BY \`target_date\` ASC LIMIT 200`,
    );
    return rows as unknown as CountdownRow[];
  }

export async function addCountdown(this: Database, id: string, name: string, target: string, owner: string, createdAt: string): Promise<void> {
    await this.q(
      `INSERT INTO ${this.t('countdowns')} (\`id\`, \`name\`, \`target_date\`, \`owner_openid\`, \`created_at\`)
       VALUES (?, ?, ?, ?, ?) ON DUPLICATE KEY UPDATE \`name\`=VALUES(\`name\`), \`target_date\`=VALUES(\`target_date\`)`,
      [id, name, target, owner, createdAt],
    );
  }

export async function deleteCountdown(this: Database, id: string): Promise<number> {
    const result = await this.q<ResultSetHeader>(`DELETE FROM ${this.t('countdowns')} WHERE \`id\` = ?`, [id]);
    return result.affectedRows;
  }

export async function resetCountdowns(this: Database): Promise<void> {
    await this.q(`DELETE FROM ${this.t('countdowns')}`);
  }



