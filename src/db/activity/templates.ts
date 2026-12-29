import type { RowDataPacket, ResultSetHeader } from 'mysql2/promise';

import { ActivityTemplateRow } from '../types';
import type { Database } from '../../db';

// 由 src/db.ts 按域拆出；通过 Object.assign 挂到 Database.prototype，方法名与签名完全不变。

// ---------- 活动模板 ----------
export function templateCols(this: Database): string {
    return `\`id\`, \`group_openid\` AS \`groupOpenid\`, \`name\`, \`title\`, \`description\`,
            \`duration_min\` AS \`durationMin\`, \`capacity\`, \`remind_before\` AS \`remindBefore\`,
            \`mention_all\` AS \`mentionAll\`, COALESCE(\`signup_options\`, '') AS \`signupOptions\`, \`created_by\` AS \`createdBy\`, \`use_count\` AS \`useCount\`,
            DATE_FORMAT(\`created_at\`, '%Y-%m-%d %H:%i:%s') AS \`createdAt\``;
  }

/** 存模板：同群同名直接覆盖（用来改配置），不新增重复条目。 */
export async function saveActivityTemplate(this: Database, input: {
    groupOpenid: string;
    name: string;
    title: string;
    description: string;
    durationMin: number;
    capacity: number;
    remindBefore: string;
    mentionAll: number;
    signupOptions?: string;
    createdBy: string;
  }): Promise<ActivityTemplateRow> {
    await this.q(
      `INSERT INTO ${this.t('activity_templates')}
       (\`group_openid\`, \`name\`, \`title\`, \`description\`, \`duration_min\`, \`capacity\`,
        \`remind_before\`, \`mention_all\`, \`signup_options\`, \`created_by\`)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         \`title\` = VALUES(\`title\`), \`description\` = VALUES(\`description\`),
         \`duration_min\` = VALUES(\`duration_min\`), \`capacity\` = VALUES(\`capacity\`),
         \`remind_before\` = VALUES(\`remind_before\`), \`mention_all\` = VALUES(\`mention_all\`), \`signup_options\` = VALUES(\`signup_options\`)`,
      [
        input.groupOpenid, input.name.slice(0, 60), input.title.slice(0, 120),
        input.description.slice(0, 1000), Math.max(1, Math.trunc(input.durationMin)),
        Math.max(0, Math.trunc(input.capacity)), input.remindBefore,
        input.mentionAll ? 1 : 0, input.signupOptions ?? '', input.createdBy,
      ],
    );
    const row = await this.getActivityTemplate(input.groupOpenid, input.name);
    if (!row) throw new Error('模板保存后读取失败');
    return row;
  }

export async function listActivityTemplates(this: Database, groupOpenid: string, limit = 50): Promise<ActivityTemplateRow[]> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT ${this.templateCols()} FROM ${this.t('activity_templates')}
       WHERE \`group_openid\` = ?
       ORDER BY \`use_count\` DESC, \`id\` ASC
       LIMIT ${Math.max(1, Math.min(100, Math.floor(limit)))}`,
      [groupOpenid],
    );
    return rows as unknown as ActivityTemplateRow[];
  }

/** 取模板：key 是数字按 id，否则按名字（大小写不敏感）。 */
export async function getActivityTemplate(this: Database, groupOpenid: string, key: number | string): Promise<ActivityTemplateRow | null> {
    const id = Number(key);
    const rows = Number.isInteger(id) && id > 0
      ? await this.q<RowDataPacket[]>(
        `SELECT ${this.templateCols()} FROM ${this.t('activity_templates')}
         WHERE \`group_openid\` = ? AND \`id\` = ? LIMIT 1`, [groupOpenid, id],
      )
      : await this.q<RowDataPacket[]>(
        `SELECT ${this.templateCols()} FROM ${this.t('activity_templates')}
         WHERE \`group_openid\` = ? AND LOWER(\`name\`) = LOWER(?) LIMIT 1`, [groupOpenid, String(key).slice(0, 60)],
      );
    return rows[0] ? (rows[0] as unknown as ActivityTemplateRow) : null;
  }

export async function deleteActivityTemplate(this: Database, id: number, groupOpenid: string): Promise<number> {
    const result = await this.q<ResultSetHeader>(
      `DELETE FROM ${this.t('activity_templates')} WHERE \`id\` = ? AND \`group_openid\` = ?`,
      [Math.trunc(id), groupOpenid],
    );
    return result.affectedRows;
  }

export async function bumpActivityTemplateUse(this: Database, id: number): Promise<void> {
    await this.q(
      `UPDATE ${this.t('activity_templates')} SET \`use_count\` = \`use_count\` + 1 WHERE \`id\` = ?`,
      [Math.trunc(id)],
    );
  }



