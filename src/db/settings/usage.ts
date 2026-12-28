import type { RowDataPacket } from 'mysql2/promise';

import { CommandUsageRow } from '../types';
import type { Database } from '../../db';

// 由 src/db.ts 按域拆出；通过 Object.assign 挂到 Database.prototype，方法名与签名完全不变。

export async function getCommandUsage(this: Database, limit: number): Promise<CommandUsageRow[]> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT u.\`id\`, u.\`command\`, u.\`user_openid\` AS \`userOpenid\`, u.\`scene\`, u.\`used_at\` AS \`usedAt\`,
              m.\`name\` AS \`memberName\`
       FROM ${this.t('command_usage')} u
       LEFT JOIN ${this.t('members')} m ON m.\`openid\` = u.\`user_openid\`
       ORDER BY u.\`id\` DESC LIMIT ?`,
      [limit],
    );
    return rows as unknown as CommandUsageRow[];
  }



