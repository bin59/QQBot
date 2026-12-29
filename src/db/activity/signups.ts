import type { RowDataPacket, ResultSetHeader } from 'mysql2/promise';

import { ActivitySignupStatus, ActivityRow, ActivitySignupRow, ActivityStats } from '../types';
import type { Database } from '../../db';
import { normalizeSignupOptions, selectedCountsCapacity, signupOptionLabelsOf } from '../../activityOptions';

// 由 src/db.ts 按域拆出；通过 Object.assign 挂到 Database.prototype，方法名与签名完全不变。

/** 每 30 秒推一次状态：报名截止 → 进行中 → 已结束。手动改的状态不会被覆盖。 */
export async function tickActivities(this: Database): Promise<{ closed: number; started: number; finished: number }> {
    const closed = await this.q<ResultSetHeader>(
      `UPDATE ${this.t('activities')} SET \`status\` = 'closed'
       WHERE \`status\` = 'open' AND \`signup_until\` IS NOT NULL AND \`signup_until\` <= NOW()`,
    );
    const started = await this.q<ResultSetHeader>(
      `UPDATE ${this.t('activities')} SET \`status\` = 'ongoing'
       WHERE \`status\` IN ('open', 'closed') AND \`start_at\` <= NOW()`,
    );
    const finished = await this.q<ResultSetHeader>(
      `UPDATE ${this.t('activities')} SET \`status\` = 'finished'
       WHERE \`status\` = 'ongoing'
         AND COALESCE(\`end_at\`, DATE_ADD(\`start_at\`, INTERVAL 2 HOUR)) <= NOW()`,
    );
    return {
      closed: closed.affectedRows,
      started: started.affectedRows,
      finished: finished.affectedRows,
    };
  }

export async function getActivitySignup(this: Database, activityId: number, openid: string): Promise<ActivitySignupRow | null> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`id\`, \`activity_id\` AS \`activityId\`, \`openid\`, \`name\`, \`note\`, COALESCE(\`options\`, '') AS \`options\`, \`status\`,
              DATE_FORMAT(\`signed_at\`, '%Y-%m-%d %H:%i:%s') AS \`signedAt\`
       FROM ${this.t('activity_signups')} WHERE \`activity_id\` = ? AND \`openid\` = ? LIMIT 1`,
      [Math.trunc(activityId), openid],
    );
    return rows[0] ? (rows[0] as unknown as ActivitySignupRow) : null;
  }

export async function listActivitySignups(this: Database, 
    activityId: number,
    statuses: ActivitySignupStatus[] = [],
    limit = 200,
  ): Promise<ActivitySignupRow[]> {
    const params: Array<string | number> = [Math.trunc(activityId)];
    let where = '`activity_id` = ?';
    if (statuses.length > 0) {
      where += ` AND \`status\` IN (${statuses.map(() => '?').join(', ')})`;
      params.push(...statuses);
    }
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`id\`, \`activity_id\` AS \`activityId\`, \`openid\`, \`name\`, \`note\`, COALESCE(\`options\`, '') AS \`options\`, \`status\`,
              DATE_FORMAT(\`signed_at\`, '%Y-%m-%d %H:%i:%s') AS \`signedAt\`
       FROM ${this.t('activity_signups')} WHERE ${where}
       ORDER BY FIELD(\`status\`, 'present', 'signed', 'waitlist', 'absent', 'canceled'), \`signed_at\` ASC
       LIMIT ${Math.max(1, Math.min(1000, Math.floor(limit)))}`,
      params,
    );
    return rows as unknown as ActivitySignupRow[];
  }

export async function countActivitySignups(this: Database, activityId: number): Promise<Record<ActivitySignupStatus, number>> {
    const counts: Record<ActivitySignupStatus, number> = {
      signed: 0, waitlist: 0, present: 0, absent: 0, canceled: 0,
    };
    if (!Number.isFinite(activityId) || activityId <= 0) return counts;
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`status\`, COUNT(*) AS \`n\` FROM ${this.t('activity_signups')}
       WHERE \`activity_id\` = ? GROUP BY \`status\``,
      [Math.trunc(activityId)],
    );
    for (const row of rows) {
      const status = String(row.status) as ActivitySignupStatus;
      if (status in counts) counts[status] = Number(row.n ?? 0);
    }
    return counts;
  }

/**
   * 报名：一个人一条，重复报名直接覆盖备注。
   * 名额满了进候补，退报名时按先来后到自动补位。
   */
export async function signupActivity(this: Database, input: {
    activityId: number;
    groupOpenid: string;
    openid: string;
    name: string;
    note: string;
    options?: string[];
  }): Promise<{
    ok: boolean;
    message: string;
    status?: ActivitySignupStatus;
    waitlist?: boolean;
    position?: number;
  }> {
    const activity = await this.getGroupActivity(input.activityId, input.groupOpenid);
    if (!activity) return { ok: false, message: '没找到这个活动' };
    if (activity.status === 'canceled') return { ok: false, message: '活动已经取消了' };
    if (activity.status === 'finished') return { ok: false, message: '活动已经结束了，下次早点来' };

    const configured = normalizeSignupOptions(activity.signupOptions?.trim() || '').options;
    const selected = input.options && input.options.length
      ? input.options.filter((label) => configured.some((o) => o.enabled && o.label === label))
      : signupOptionLabelsOf('', configured);
    const optionText = selected.length ? `（${selected.join(' / ')}）` : '';
    const existing = await this.getActivitySignup(activity.id, input.openid);
    if (existing && existing.status !== 'canceled') {
      // 多选模式下重复报名 = 更新自己的报名选项（不重复占名额、不改动签到状态）
      const nextOptions = input.options && input.options.length ? selected : signupOptionLabelsOf(existing.options ?? '', configured);
      await this.q(
        `UPDATE ${this.t('activity_signups')} SET \`options\` = ? WHERE \`id\` = ?`,
        [nextOptions.join(','), Number(existing.id)],
      );
      const label = existing.status === 'waitlist'
        ? '你已经在候补名单里了'
        : existing.status === 'present'
          ? '你已经签到到场了'
          : '你已经报名过了';
      return { ok: true, message: `${label}${optionText}（${activity.title}）`, status: existing.status, waitlist: existing.status === 'waitlist' };
    }
    if (activity.status === 'open' && activity.signupUntil) {
      const until = new Date(activity.signupUntil.replace(' ', 'T')).getTime();
      if (Number.isFinite(until) && until <= Date.now()) return { ok: false, message: '报名已经截止了' };
    }

    const counts = await this.countActivitySignups(activity.id);
    const active = counts.signed + counts.present + counts.absent;
    const full = selectedCountsCapacity(selected, configured) && activity.capacity > 0 && active >= activity.capacity;
    const status: ActivitySignupStatus = full ? 'waitlist' : 'signed';
    const position = full ? counts.waitlist + 1 : active + 1;

    await this.q(
      `INSERT INTO ${this.t('activity_signups')} (\`activity_id\`, \`openid\`, \`name\`, \`note\`, \`options\`, \`status\`)
       VALUES (?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         \`name\` = VALUES(\`name\`), \`note\` = VALUES(\`note\`),
         \`options\` = VALUES(\`options\`),
         \`status\` = VALUES(\`status\`), \`signed_at\` = CURRENT_TIMESTAMP(3)`,
      [
        activity.id, input.openid, input.name.slice(0, 255), input.note.slice(0, 500), selected.join(','), status,
      ],
    );

    if (full) {
      return {
        ok: true,
        message: `名额已满（${activity.capacity} 人），你排候补第 ${position} 位，有人退出会自动补上`,
        status,
        waitlist: true,
        position,
      };
    }
    return {
      ok: true,
      message: `报名成功，第 ${position} 位${activity.capacity > 0 ? ` / 共 ${activity.capacity} 个名额` : ''}`,
      status,
      position,
    };
  }

/** 退报名；如果有候补，按先来后到补一个进正选。 */
export async function cancelActivitySignup(this: Database, 
    activityId: number,
    openid: string,
  ): Promise<{ ok: boolean; promoted?: { openid: string; name: string } }> {
    const existing = await this.getActivitySignup(activityId, openid);
    if (!existing || existing.status === 'canceled') return { ok: false };
    await this.q(
      `UPDATE ${this.t('activity_signups')} SET \`status\` = 'canceled'
       WHERE \`activity_id\` = ? AND \`openid\` = ?`,
      [Math.trunc(activityId), openid],
    );
    if (existing.status !== 'signed' && existing.status !== 'present') return { ok: true };
    const bench = await this.q<RowDataPacket[]>(
      `SELECT \`id\`, \`openid\`, \`name\` FROM ${this.t('activity_signups')}
       WHERE \`activity_id\` = ? AND \`status\` = 'waitlist'
       ORDER BY \`signed_at\` ASC, \`id\` ASC LIMIT 1`,
      [Math.trunc(activityId)],
    );
    const next = bench[0];
    if (!next) return { ok: true };
    await this.q(
      `UPDATE ${this.t('activity_signups')} SET \`status\` = 'signed' WHERE \`id\` = ?`,
      [Number(next.id)],
    );
    return { ok: true, promoted: { openid: String(next.openid), name: String(next.name ?? '') } };
  }

/** 改报名状态：签到 present / 标记缺席 absent / 恢复 signed。 */
export async function setActivitySignupStatus(this: Database, 
    activityId: number,
    openid: string,
    status: ActivitySignupStatus,
  ): Promise<number> {
    const result = await this.q<ResultSetHeader>(
      `UPDATE ${this.t('activity_signups')} SET \`status\` = ?
       WHERE \`activity_id\` = ? AND \`openid\` = ?`,
      [status, Math.trunc(activityId), openid],
    );
    return result.affectedRows;
  }

/** 管理员修改某人已报名时的多选选项。 */
export async function setActivitySignupOptions(this: Database,
    activityId: number,
    openid: string,
    options: string[],
  ): Promise<number> {
    const result = await this.q<ResultSetHeader>(
      `UPDATE ${this.t('activity_signups')} SET \`options\` = ?
       WHERE \`activity_id\` = ? AND \`openid\` = ?`,
      [options.join(',').slice(0, 500), Math.trunc(activityId), openid],
    );
    return result.affectedRows;
  }

/** 活动详情 + 出勤统计，一次算齐。 */
export async function activityStats(this: Database, activity: ActivityRow): Promise<ActivityStats> {
    const counts = await this.countActivitySignups(activity.id);
    const signed = counts.signed + counts.present + counts.absent;
    const present = counts.present;
    return {
      activity,
      signed,
      waitlist: counts.waitlist,
      present,
      absent: counts.absent,
      canceled: counts.canceled,
      rate: signed > 0 ? present / signed : 0,
    };
  }

/** 历史概览：最近 N 场活动连同报名/到场数。 */
export async function listActivityStats(this: Database, groupOpenid: string, limit = 10): Promise<ActivityStats[]> {
    const rows = await this.listActivities(groupOpenid, [], limit);
    const out: ActivityStats[] = [];
    for (const row of rows) out.push(await this.activityStats(row));
    return out;
  }



