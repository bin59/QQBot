import type { RowDataPacket, ResultSetHeader } from 'mysql2/promise';

import { ActivityStatus, ActivityRow } from '../types';
import type { Database } from '../../db';

// 由 src/db.ts 按域拆出；通过 Object.assign 挂到 Database.prototype，方法名与签名完全不变。

// ---------- 群活动 ----------
export function activityCols(this: Database): string {
    return `\`id\`, \`group_openid\` AS \`groupOpenid\`, \`title\`, \`description\`,
            DATE_FORMAT(\`start_at\`, '%Y-%m-%d %H:%i:%s') AS \`startAt\`,
            COALESCE(DATE_FORMAT(\`end_at\`, '%Y-%m-%d %H:%i:%s'), '') AS \`endAt\`,
            COALESCE(DATE_FORMAT(\`signup_until\`, '%Y-%m-%d %H:%i:%s'), '') AS \`signupUntil\`,
            \`capacity\`, \`status\`, \`remind_before\` AS \`remindBefore\`,
            \`mention_all\` AS \`mentionAll\`, \`show_detail\` AS \`showDetail\`, COALESCE(\`signup_options\`, '') AS \`signupOptions\`,
            \`created_by\` AS \`createdBy\`, \`notify_count\` AS \`notifyCount\`,
            DATE_FORMAT(\`created_at\`, '%Y-%m-%d %H:%i:%s') AS \`createdAt\``;
  }

export async function createActivity(this: Database, input: {
    groupOpenid: string;
    title: string;
    description: string;
    startAt: string;
    endAt?: string;
    signupUntil?: string;
    capacity: number;
    remindBefore: string;
    mentionAll?: number;
    showDetail?: string;
    signupOptions?: string;
    createdBy: string;
  }): Promise<ActivityRow> {
    const result = await this.q<ResultSetHeader>(
      `INSERT INTO ${this.t('activities')}
       (\`group_openid\`, \`title\`, \`description\`, \`start_at\`, \`end_at\`, \`signup_until\`,
        \`capacity\`, \`status\`, \`remind_before\`, \`mention_all\`, \`show_detail\`, \`signup_options\`, \`created_by\`)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'open', ?, ?, ?, ?, ?)`,
      [
        input.groupOpenid, input.title.slice(0, 120), input.description.slice(0, 1000),
        input.startAt, input.endAt || null, input.signupUntil || null,
        Math.max(0, Math.trunc(input.capacity)), input.remindBefore,
        input.mentionAll ? 1 : 0, String(input.showDetail ?? '111').slice(0, 16), input.signupOptions ?? '', input.createdBy,
      ],
    );
    const row = await this.getActivity(Number(result.insertId));
    if (!row) throw new Error('活动创建后读取失败');
    return row;
  }

export async function getActivity(this: Database, id: number): Promise<ActivityRow | null> {
    if (!Number.isFinite(id) || id <= 0) return null;
    const rows = await this.q<RowDataPacket[]>(
      `SELECT ${this.activityCols()} FROM ${this.t('activities')} WHERE \`id\` = ? LIMIT 1`,
      [Math.trunc(id)],
    );
    return rows[0] ? (rows[0] as unknown as ActivityRow) : null;
  }

/** 取群里的活动；带 groupOpenid 时顺便校验归属，防止跨群操作。 */
export async function getGroupActivity(this: Database, id: number, groupOpenid: string): Promise<ActivityRow | null> {
    const row = await this.getActivity(id);
    if (!row) return null;
    return groupOpenid && row.groupOpenid !== groupOpenid ? null : row;
  }

export async function listActivities(this: Database, groupOpenid: string, statuses: ActivityStatus[] = [], limit = 10): Promise<ActivityRow[]> {
    const params: Array<string | number> = [groupOpenid];
    let where = '`group_openid` = ?';
    if (statuses.length > 0) {
      where += ` AND \`status\` IN (${statuses.map(() => '?').join(', ')})`;
      params.push(...statuses);
    }
    const rows = await this.q<RowDataPacket[]>(
      `SELECT ${this.activityCols()} FROM ${this.t('activities')} WHERE ${where}
       ORDER BY CASE \`status\`
         WHEN 'ongoing' THEN 0 WHEN 'open' THEN 1 WHEN 'closed' THEN 2 WHEN 'finished' THEN 3 ELSE 4 END,
         \`start_at\` ASC
       LIMIT ${Math.max(1, Math.min(100, Math.floor(limit)))}`,
      params,
    );
    return rows as unknown as ActivityRow[];
  }

/** 不带编号时用哪个活动：进行中优先，其次报名中/待开始里最接近的。 */
export async function getLatestActivity(this: Database, groupOpenid: string): Promise<ActivityRow | null> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT ${this.activityCols()} FROM ${this.t('activities')}
       WHERE \`group_openid\` = ? AND \`status\` IN ('ongoing', 'open', 'closed')
       ORDER BY CASE \`status\` WHEN 'ongoing' THEN 0 WHEN 'open' THEN 1 ELSE 2 END, \`start_at\` ASC
       LIMIT 1`,
      [groupOpenid],
    );
    return rows[0] ? (rows[0] as unknown as ActivityRow) : null;
  }

export async function updateActivity(this: Database, id: number, patch: {
    title?: string;
    description?: string;
    startAt?: string;
    endAt?: string | null;
    signupUntil?: string | null;
    capacity?: number;
    remindBefore?: string;
    mentionAll?: number;
    showDetail?: string;
    signupOptions?: string;
    status?: ActivityStatus;
  }): Promise<number> {
    const sets: string[] = [];
    const params: Array<string | number | null> = [];
    const put = (column: string, value: string | number | null): void => {
      sets.push(`\`${column}\` = ?`);
      params.push(value);
    };
    if (patch.title !== undefined) put('title', patch.title.slice(0, 120));
    if (patch.description !== undefined) put('description', patch.description.slice(0, 1000));
    if (patch.startAt !== undefined) put('start_at', patch.startAt);
    if (patch.endAt !== undefined) put('end_at', patch.endAt || null);
    if (patch.signupUntil !== undefined) put('signup_until', patch.signupUntil || null);
    if (patch.capacity !== undefined) put('capacity', Math.max(0, Math.trunc(patch.capacity)));
    if (patch.remindBefore !== undefined) put('remind_before', patch.remindBefore.slice(0, 64));
    if (patch.mentionAll !== undefined) put('mention_all', patch.mentionAll ? 1 : 0);
    if (patch.showDetail !== undefined) put('show_detail', String(patch.showDetail).slice(0, 16));
    if (patch.signupOptions !== undefined) put('signup_options', patch.signupOptions);
    if (patch.status !== undefined) put('status', patch.status);
    if (sets.length === 0) return 0;
    params.push(Math.trunc(id));
    const result = await this.q<ResultSetHeader>(
      `UPDATE ${this.t('activities')} SET ${sets.join(', ')} WHERE \`id\` = ?`,
      params,
    );
    return result.affectedRows;
  }

export async function bumpActivityNotify(this: Database, id: number): Promise<void> {
    await this.q(
      `UPDATE ${this.t('activities')} SET \`notify_count\` = \`notify_count\` + 1 WHERE \`id\` = ?`,
      [Math.trunc(id)],
    );
  }

/** 删活动连带报名；返回删掉的报名条数。 */
export async function deleteActivity(this: Database, id: number): Promise<number> {
    const result = await this.q<ResultSetHeader>(
      `DELETE FROM ${this.t('activity_signups')} WHERE \`activity_id\` = ?`, [Math.trunc(id)],
    );
    await this.q(`DELETE FROM ${this.t('activities')} WHERE \`id\` = ?`, [Math.trunc(id)]);
    return result.affectedRows;
  }

/** 后台用：跨群列活动（不传 groupOpenid 就是全库），按状态排序 + 分页。 */
/** 支持单个群或逗号分隔的多个群（后台多选群筛选）。 */
export function groupFilterSql(groupOpenid: string, column = '`group_openid`'): { clause: string; params: string[] } {
  const list = [...new Set(String(groupOpenid ?? '').split(',').map((s) => s.trim()).filter(Boolean))];
  if (!list.length) return { clause: '', params: [] };
  if (list.length === 1) return { clause: `${column} = ?`, params: list };
  return { clause: `${column} IN (${list.map(() => '?').join(', ')})`, params: list };
}

export async function listAllActivities(this: Database, 
    statuses: ActivityStatus[] = [],
    limit = 100,
    offset = 0,
    groupOpenid = '',
  ): Promise<ActivityRow[]> {
    const params: Array<string | number> = [];
    const where: string[] = [];
    const gf = groupFilterSql(groupOpenid);
    if (gf.clause) { where.push(gf.clause); params.push(...gf.params); }
    if (statuses.length > 0) {
      where.push(`\`status\` IN (${statuses.map(() => '?').join(', ')})`);
      params.push(...statuses);
    }
    const clause = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';
    const rows = await this.q<RowDataPacket[]>(
      `SELECT ${this.activityCols()} FROM ${this.t('activities')} ${clause}
       ORDER BY CASE \`status\`
         WHEN 'ongoing' THEN 0 WHEN 'open' THEN 1 WHEN 'closed' THEN 2 WHEN 'finished' THEN 3 ELSE 4 END,
         \`start_at\` DESC
       LIMIT ${Math.max(1, Math.min(200, Math.floor(limit)))} OFFSET ${Math.max(0, Math.floor(offset))}`,
      params,
    );
    return rows as unknown as ActivityRow[];
  }

export async function countAllActivities(this: Database, statuses: ActivityStatus[] = [], groupOpenid = ''): Promise<number> {
    const params: Array<string | number> = [];
    const where: string[] = [];
    const gf = groupFilterSql(groupOpenid);
    if (gf.clause) { where.push(gf.clause); params.push(...gf.params); }
    if (statuses.length > 0) {
      where.push(`\`status\` IN (${statuses.map(() => '?').join(', ')})`);
      params.push(...statuses);
    }
    const clause = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';
    const rows = await this.q<RowDataPacket[]>(
      `SELECT COUNT(*) AS \`n\` FROM ${this.t('activities')} ${clause}`, params,
    );
    return Number(rows[0]?.n ?? 0);
  }

/** 后台概览：各状态场次 + 报名 / 到场总数（可按群过滤）。 */
export async function activityOverview(this: Database, groupOpenid = ''): Promise<{
    open: number; closed: number; ongoing: number; finished: number; canceled: number;
    signups: number; present: number; rate: number;
  }> {
    const params: Array<string | number> = [];
    const gf = groupFilterSql(groupOpenid);
    const where = gf.clause ? `WHERE ${gf.clause}` : '';
    params.push(...gf.params);
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`status\`, COUNT(*) AS \`n\` FROM ${this.t('activities')} ${where} GROUP BY \`status\``,
      params,
    );
    const out = { open: 0, closed: 0, ongoing: 0, finished: 0, canceled: 0, signups: 0, present: 0, rate: 0 };
    for (const row of rows) {
      const status = String(row.status) as ActivityStatus;
      if (status in out) (out as Record<string, number>)[status] = Number(row.n);
    }
    const signupWhere = gf.clause
      ? 'WHERE `status` IN (\'signed\', \'present\', \'absent\') AND `activity_id` IN '
        + `(SELECT \`id\` FROM ${this.t('activities')} WHERE ${gf.clause})`
      : 'WHERE `status` IN (\'signed\', \'present\', \'absent\')';
    const signupRows = await this.q<RowDataPacket[]>(
      `SELECT COUNT(*) AS \`signed\`, SUM(\`status\` = 'present') AS \`present\`
       FROM ${this.t('activity_signups')} ${signupWhere}`,
      gf.params,
    );
    out.signups = Number(signupRows[0]?.signed ?? 0);
    out.present = Number(signupRows[0]?.present ?? 0);
    out.rate = out.signups > 0 ? out.present / out.signups : 0;
    return out;
  }



