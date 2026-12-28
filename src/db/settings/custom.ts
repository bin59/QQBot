import type { RowDataPacket, ResultSetHeader } from 'mysql2/promise';

import { parseCommandAliases, CustomCommandRow } from '../types';
import type { Database } from '../../db';

// ---------- 自定义命令（网页配置，群里打 /名字 触发） ----------
export function customCommandSelect(this: Database): string {
    return `SELECT \`id\`, \`name\`, \`aliases\`, \`reply\`, \`scope\`, \`group_openid\` AS \`groupOpenid\`,
                   \`enabled\`, \`hit_count\` AS \`hitCount\`,
                   DATE_FORMAT(\`created_at\`, '%Y-%m-%d %H:%i:%s') AS \`createdAt\`
            FROM ${this.t('custom_commands')}`;
  }

export function toCustomCommand(this: Database, row: RowDataPacket): CustomCommandRow {
    return { ...(row as unknown as CustomCommandRow), aliases: parseCommandAliases(row.aliases) };
  }

/** 某场景可见的启用命令：全局 + 该群。 */
export async function getCustomCommands(this: Database, groupOpenid?: string): Promise<CustomCommandRow[]> {
    const rows = await this.q<RowDataPacket[]>(
      `${this.customCommandSelect()} WHERE \`enabled\` = 1 AND (\`scope\` = 'all' OR \`group_openid\` = ?)
       ORDER BY \`name\``,
      [groupOpenid ?? ''],
    );
    return rows.map((row) => this.toCustomCommand(row));
  }

export async function getCustomCommandList(this: Database, limit = 200): Promise<CustomCommandRow[]> {
    const rows = await this.q<RowDataPacket[]>(
      `${this.customCommandSelect()} ORDER BY \`id\` DESC LIMIT ${Math.max(1, Math.min(500, Math.floor(limit)))}`,
    );
    return rows.map((row) => this.toCustomCommand(row));
  }

export async function addCustomCommand(this: Database, 
    name: string, reply: string, scope: 'all' | 'group', groupOpenid: string, aliases: string[] = [],
  ): Promise<CustomCommandRow> {
    const result = await this.q<ResultSetHeader>(
      `INSERT INTO ${this.t('custom_commands')} (\`name\`, \`aliases\`, \`reply\`, \`scope\`, \`group_openid\`)
       VALUES (?, ?, ?, ?, ?)`,
      [name, aliases.join(','), reply, scope, scope === 'group' ? groupOpenid : ''],
    );
    return {
      id: Number(result.insertId), name, aliases, reply, scope,
      groupOpenid: scope === 'group' ? groupOpenid : '',
      enabled: true, hitCount: 0, createdAt: '',
    };
  }

export async function updateCustomCommand(this: Database, 
    id: number,
    patch: Partial<Pick<CustomCommandRow, 'name' | 'aliases' | 'reply' | 'scope' | 'groupOpenid' | 'enabled'>>,
  ): Promise<number> {
    const fields: string[] = [];
    const values: (string | number | boolean | null)[] = [];
    if (patch.name !== undefined) { fields.push('`name` = ?'); values.push(patch.name); }
    if (patch.aliases !== undefined) { fields.push('`aliases` = ?'); values.push(patch.aliases.join(',')); }
    if (patch.reply !== undefined) { fields.push('`reply` = ?'); values.push(patch.reply); }
    if (patch.scope !== undefined) { fields.push('`scope` = ?'); values.push(patch.scope); }
    if (patch.groupOpenid !== undefined) { fields.push('`group_openid` = ?'); values.push(patch.groupOpenid); }
    if (patch.enabled !== undefined) { fields.push('`enabled` = ?'); values.push(patch.enabled ? 1 : 0); }
    if (fields.length === 0) return 0;
    values.push(id);
    const result = await this.q<ResultSetHeader>(
      `UPDATE ${this.t('custom_commands')} SET ${fields.join(', ')} WHERE \`id\` = ?`, values,
    );
    return result.affectedRows;
  }

export async function setCustomCommandEnabled(this: Database, id: number, enabled: boolean): Promise<number> {
    const result = await this.q<ResultSetHeader>(
      `UPDATE ${this.t('custom_commands')} SET \`enabled\` = ? WHERE \`id\` = ?`, [enabled ? 1 : 0, id],
    );
    return result.affectedRows;
  }

export async function hitCustomCommand(this: Database, id: number): Promise<void> {
    await this.q(`UPDATE ${this.t('custom_commands')} SET \`hit_count\` = \`hit_count\` + 1 WHERE \`id\` = ?`, [id]);
  }

export async function deleteCustomCommand(this: Database, id: number): Promise<number> {
    const result = await this.q<ResultSetHeader>(`DELETE FROM ${this.t('custom_commands')} WHERE \`id\` = ?`, [id]);
    return result.affectedRows;
  }



