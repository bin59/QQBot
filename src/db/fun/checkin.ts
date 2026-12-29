import type { RowDataPacket, ResultSetHeader } from 'mysql2/promise';

import { CheckinRow, PointEntry } from '../types';
import type { Database } from '../../db';

// 由 src/db.ts 按域拆出；通过 Object.assign 挂到 Database.prototype，方法名与签名完全不变。

/** 同一 openid 在群聊 / 私聊 / 旧账户下的所有积分合计（总积分）。 */
export interface UnifiedPoints {
  points: number;
  /** 其中来自钓鱼的累计积分（仅作来源展示，已包含在 points 内） */
  fishPoints: number;
  entries: PointEntry[];
}

// ---- 签到 ----
export async function getCheckin(this: Database, key: string): Promise<CheckinRow | null> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`key\`, \`name\`, DATE_FORMAT(\`last_date\`, '%Y-%m-%d') AS \`last\`, \`streak\`, \`total\`,
              \`points\`, COALESCE(\`spent_points\`, 0) AS \`spentPoints\`,
              COALESCE(\`fish_points\`, 0) AS \`fishPoints\`
       FROM ${this.t('checkins')} WHERE \`key\` = ? LIMIT 1`,
      [key],
    );
    return (rows[0] as unknown as CheckinRow) ?? null;
  }

export async function getCheckins(this: Database, limit = 100, offset = 0): Promise<CheckinRow[]> {
    const size = Math.max(1, Math.min(100_000, Math.trunc(limit)));
    const skip = Math.max(0, Math.trunc(offset));
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`key\`, \`name\`, DATE_FORMAT(\`last_date\`, '%Y-%m-%d') AS \`last\`, \`streak\`, \`total\`,
              \`points\`, COALESCE(\`spent_points\`, 0) AS \`spentPoints\`,
              COALESCE(\`fish_points\`, 0) AS \`fishPoints\`
       FROM ${this.t('checkins')} ORDER BY \`points\` DESC, \`total\` DESC LIMIT ${size} OFFSET ${skip}`,
    );
    return rows as unknown as CheckinRow[];
  }

/** 签到总人数：积分榜按真实总数分页，不再截断。 */
export async function countCheckins(this: Database): Promise<number> {
    const rows = await this.q<RowDataPacket[]>(`SELECT COUNT(*) AS \`count\` FROM ${this.t('checkins')}`);
    return Number(rows[0]?.count ?? 0);
  }

/**
   * 积分统一账户加减分：签到与钓鱼共用 `bot_checkins.points`。
   * 第一次给小游戏加分时自动建行（`last_date` 留空，不影响后续签到）。
   * `source = 'fish'` 时同时累计 `fish_points`，供经验按 20% 折算时区分来源。
   */
export async function addCheckinPoints(this: Database, 
    key: string,
    name: string,
    amount: number,
    source: 'checkin' | 'fish' = 'checkin',
  ): Promise<number> {
    if (!Number.isFinite(amount) || amount === 0) return (await this.getCheckin(key))?.points ?? 0;
    const value = Math.trunc(amount);
    if (source === 'fish' && value > 0) {
      await this.q(
        `INSERT INTO ${this.t('checkins')} (\`key\`, \`name\`, \`points\`, \`fish_points\`)
         VALUES (?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE \`name\` = VALUES(\`name\`), \`points\` = \`points\` + VALUES(\`points\`),
           \`fish_points\` = COALESCE(\`fish_points\`, 0) + VALUES(\`fish_points\`)`,
        [key, name.slice(0, 255), value, value],
      );
      return (await this.getCheckin(key))?.points ?? 0;
    }
    await this.q(
      `INSERT INTO ${this.t('checkins')} (\`key\`, \`name\`, \`points\`)
       VALUES (?, ?, ?)
       ON DUPLICATE KEY UPDATE \`name\` = VALUES(\`name\`), \`points\` = \`points\` + VALUES(\`points\`)`,
      [key, name.slice(0, 255), value],
    );
    return (await this.getCheckin(key))?.points ?? 0;
  }

/**
   * 原子扣签到积分：只有余额足够才扣，借 `WHERE points >= ?` 防并发扣成负数。
   * 扣掉的部分累加到 `spent_points`，等级/经验统计不会因为消费而回退。
   */
export async function spendCheckinPoints(this: Database, key: string, amount: number): Promise<boolean> {
    if (amount <= 0) return true;
    const result = await this.q<ResultSetHeader>(
      `UPDATE ${this.t('checkins')}
       SET \`points\` = \`points\` - ?, \`spent_points\` = COALESCE(\`spent_points\`, 0) + ?
       WHERE \`key\` = ? AND \`points\` >= ?`,
      [amount, amount, key, amount],
    );
    return result.affectedRows > 0;
  }

/**
 * `bot_checkins.key` 归一为 openid 的表达式：只剥离 `group:` / `c2c:` 两种场景前缀，
 * 其余 key（旧裸 key、`qun:` / `guild:` 等未知前缀）原样保留。
 * 与 `getUnifiedPoints` 的 `key IN (openid, 'group:'+openid, 'c2c:'+openid)` 精确等价，
 * 避免旧写法 `SUBSTRING(key, LOCATE(':', key)+1)` 把任意带冒号前缀的账户误并入某个 openid。
 */
export const CHECKIN_OPENID_SQL = `CASE WHEN \`key\` LIKE 'group:%' THEN SUBSTRING(\`key\`, 7) WHEN \`key\` LIKE 'c2c:%' THEN SUBSTRING(\`key\`, 5) ELSE \`key\` END`;

/**
 * 按 openid 汇总所有积分账户的子查询（签到 / 钓鱼 / 游戏 / 活动、群聊 / 私聊全部累加）。
 * 供群友档案、积分榜、排名等列表直接 JOIN，避免只取某一账户而漏掉钓鱼积分。
 */
export function unifiedCheckinSql(this: Database): string {
    return `SELECT ${CHECKIN_OPENID_SQL} AS \`openid\`,
                   SUBSTRING_INDEX(GROUP_CONCAT(NULLIF(\`name\`, '') ORDER BY \`updated_at\` DESC SEPARATOR '|'), '|', 1) AS \`name\`,
                   MAX(DATE_FORMAT(\`last_date\`, '%Y-%m-%d')) AS \`last\`,
                   MAX(\`streak\`) AS \`streak\`,
                   SUM(\`total\`) AS \`total\`,
                   SUM(\`points\`) AS \`points\`,
                   SUM(COALESCE(\`spent_points\`, 0)) AS \`spentPoints\`,
                   SUM(COALESCE(\`fish_points\`, 0)) AS \`fishPoints\`,
                   SUM(\`points\`) + SUM(COALESCE(\`spent_points\`, 0)) AS \`earnedPoints\`
            FROM ${this.t('checkins')}
            GROUP BY ${CHECKIN_OPENID_SQL}`;
  }

export interface UnifiedPointAccountRow {
  openid: string;
  name: string;
  /** 该 openid 名下所有账户的积分之和（与 unifiedCheckinSql.points 同源） */
  points: number;
  /** 其中来自钓鱼的累计积分（仅作来源展示，已包含在 points 内） */
  fishPoints: number;
  /** 所有 points > 0 的账户明细，供原子扣分使用 */
  entries: PointEntry[];
}

/**
 * 与 `unifiedCheckinSql()` 同源的全表总积分明细（不设行数截断）：
 * 按 openid 汇总 `bot_checkins` 所有账户（群聊 / 私聊 / 旧裸 key）的 points 与 fish_points，
 * 同时保留每个账户 key 的余额，供兑换南瓜币等场景原子扣分。
 * 后台总积分榜、群友档案与本函数使用同一份口径，避免截断导致「只显示签到积分」。
 */
export async function listUnifiedPointAccounts(this: Database): Promise<UnifiedPointAccountRow[]> {
  const rows = await this.q<RowDataPacket[]>(
    `SELECT ${CHECKIN_OPENID_SQL} AS \`openid\`,
            \`key\`, \`name\`, \`points\`, COALESCE(\`fish_points\`, 0) AS \`fishPoints\`
     FROM ${this.t('checkins')}
     ORDER BY \`points\` DESC, \`total\` DESC`,
  );
  const byOpenid = new Map<string, UnifiedPointAccountRow>();
  for (const row of rows) {
    const openid = String(row.openid ?? '').trim();
    const key = String(row.key ?? '').trim();
    if (!openid || !key) continue;
    const points = Math.max(0, Math.trunc(Number(row.points) || 0));
    const name = String(row.name ?? '').trim();
    let item = byOpenid.get(openid);
    if (!item) {
      item = { openid, name, points: 0, fishPoints: 0, entries: [] };
      byOpenid.set(openid, item);
    }
    if (!item.name && name) item.name = name;
    item.points += points;
    item.fishPoints += Math.max(0, Math.trunc(Number(row.fishPoints) || 0));
    if (points > 0) item.entries.push({ key, points });
  }
  const accounts = Array.from(byOpenid.values());
  for (const item of accounts) {
    item.entries.sort((a, b) =>
      Number(b.key.startsWith('group:')) - Number(a.key.startsWith('group:')) || a.key.localeCompare(b.key));
  }
  return accounts.sort((a, b) => b.points - a.points || a.name.localeCompare(b.name, 'zh-Hans-CN'));
}

/** 取某人所有积分账户（群聊 / 私聊 / 旧裸 key）的总积分与明细。 */
export async function getUnifiedPoints(this: Database, openid: string): Promise<UnifiedPoints> {
    const id = String(openid ?? '').trim();
    if (!id) return { points: 0, fishPoints: 0, entries: [] };
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`key\`, \`points\`, COALESCE(\`fish_points\`, 0) AS \`fishPoints\` FROM ${this.t('checkins')}
       WHERE \`key\` IN (?, ?, ?) AND \`points\` > 0 ORDER BY \`key\``,
      [id, `group:${id}`, `c2c:${id}`],
    );
    const entries = rows.map((row) => ({
      key: String(row.key ?? ''),
      points: Math.max(0, Math.trunc(Number(row.points) || 0)),
    })).filter((entry) => entry.key && entry.points > 0);
    const fishPoints = rows.reduce((sum, row) => sum + Math.max(0, Math.trunc(Number(row.fishPoints) || 0)), 0);
    return { points: entries.reduce((sum, entry) => sum + entry.points, 0), fishPoints, entries };
  }

/** 取某人的总积分档案（CheckinRow 形态，points / spentPoints / fishPoints / streak / total 均为汇总口径）。 */
export async function getUnifiedCheckin(this: Database, openid: string): Promise<CheckinRow | null> {
    const id = String(openid ?? '').trim();
    if (!id) return null;
    const rows = await this.q<RowDataPacket[]>(
      `SELECT * FROM (${this.unifiedCheckinSql()}) u WHERE u.\`openid\` = ? LIMIT 1`,
      [id],
    );
    const row = rows[0];
    if (!row) return null;
    return {
      key: `group:${id}`,
      name: String(row.name ?? ''),
      last: row.last ? String(row.last) : null,
      streak: Number(row.streak ?? 0),
      total: Number(row.total ?? 0),
      points: Number(row.points ?? 0),
      spentPoints: Number(row.spentPoints ?? 0),
      fishPoints: Number(row.fishPoints ?? 0),
      earnedPoints: Number(row.earnedPoints ?? 0),
    };
  }

/** 按总积分排序的全站积分榜（按 openid 汇总，分页）。 */
export async function listUnifiedCheckins(this: Database, limit = 100, offset = 0): Promise<CheckinRow[]> {
    const size = Math.max(1, Math.min(100_000, Math.trunc(limit)));
    const skip = Math.max(0, Math.trunc(offset));
    const rows = await this.q<RowDataPacket[]>(
      `SELECT u.\`openid\`, u.\`name\`, u.\`last\`, u.\`streak\`, u.\`total\`,
              u.\`points\`, u.\`spentPoints\`, u.\`fishPoints\`
       FROM (${this.unifiedCheckinSql()}) u
       ORDER BY u.\`points\` DESC, u.\`total\` DESC LIMIT ${size} OFFSET ${skip}`,
    );
    return rows.map((row) => ({
      key: String(row.openid ?? ''),
      name: String(row.name ?? ''),
      last: row.last ? String(row.last) : null,
      streak: Number(row.streak ?? 0),
      total: Number(row.total ?? 0),
      points: Number(row.points ?? 0),
      spentPoints: Number(row.spentPoints ?? 0),
      fishPoints: Number(row.fishPoints ?? 0),
      earnedPoints: Number(row.earnedPoints ?? 0),
    }));
  }

/** 总积分榜人数（按 openid 去重后的账户数）。 */
export async function countUnifiedCheckins(this: Database): Promise<number> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT COUNT(*) AS \`count\` FROM (${this.unifiedCheckinSql()}) u`,
    );
    return Number(rows[0]?.count ?? 0);
  }

/** 按总积分原子扣除指定分数：自动分摊到该 openid 名下各账户，余额不足返回 false。 */
export async function spendTotalPoints(this: Database, openid: string, amount: number): Promise<boolean> {
    const value = Math.trunc(Number(amount) || 0);
    if (value <= 0) return true;
    const unified = await this.getUnifiedPoints(openid);
    if (unified.points < value) return false;
    let remain = value;
    const plan: PointEntry[] = [];
    for (const entry of unified.entries) {
      const take = Math.min(entry.points, remain);
      if (take > 0) {
        plan.push({ key: entry.key, points: take });
        remain -= take;
      }
      if (remain <= 0) break;
    }
    return remain === 0 ? this.spendUnifiedPoints(plan) : false;
  }

/**
   * 原子扣除多个积分账户（总积分兑换用）：同一事务中 `FOR UPDATE` 锁住所有账户，
   * 只要有任一账户余额不足就整体回滚，不会扣一半。成功返回 true。
   */
export async function spendUnifiedPoints(this: Database, entries: PointEntry[]): Promise<boolean> {
    const clean = (entries ?? [])
      .map((entry) => ({ key: String(entry?.key ?? '').trim(), points: Math.trunc(Number(entry?.points) || 0) }))
      .filter((entry) => entry.key && entry.points > 0);
    if (!clean.length) return true;
    const conn = await this.pool.getConnection();
    try {
      await conn.beginTransaction();
      const keys = clean.map((entry) => entry.key);
      const marks = keys.map(() => '?').join(', ');
      const [rows] = await conn.query<RowDataPacket[]>(
        `SELECT \`key\`, \`points\` FROM ${this.t('checkins')} WHERE \`key\` IN (${marks}) FOR UPDATE`,
        keys,
      );
      const current = new Map<string, number>();
      for (const row of rows) current.set(String(row.key), Math.max(0, Math.trunc(Number(row.points) || 0)));
      if (clean.some((entry) => (current.get(entry.key) ?? 0) < entry.points)) {
        await conn.rollback();
        return false;
      }
      for (const entry of clean) {
        await conn.query(
          `UPDATE ${this.t('checkins')}
           SET \`points\` = \`points\` - ?, \`spent_points\` = COALESCE(\`spent_points\`, 0) + ?
           WHERE \`key\` = ?`,
          [entry.points, entry.points, entry.key],
        );
      }
      await conn.commit();
      return true;
    } catch (error) {
      await conn.rollback().catch(() => undefined);
      throw error;
    } finally {
      conn.release();
    }
  }

/** 原子签到：同一天重复签到只返回提示，不重复加分。 */
export async function checkin(this: Database, key: string, name: string, today: string, previous: string): Promise<string> {
    const openid = key.includes(':') ? key.slice(key.indexOf(':') + 1) : key;
    const existing = await this.getCheckin(key);
    if (existing?.last === today) {
      const unified = await this.getUnifiedPoints(openid);
      return `今天已经签过啦，连续 ${existing.streak} 天，总积分 ${unified.points} 分`;
    }
    const streak = existing?.last === previous ? (existing?.streak ?? 0) + 1 : 1;
    const total = (existing?.total ?? 0) + 1;
    const gained = 10 + Math.min(streak, 7) * 2;
    const points = (existing?.points ?? 0) + gained;
    await this.q(
      `INSERT INTO ${this.t('checkins')} (\`key\`, \`name\`, \`last_date\`, \`streak\`, \`total\`, \`points\`)
       VALUES (?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE \`name\`=VALUES(\`name\`), \`last_date\`=VALUES(\`last_date\`),
         \`streak\`=VALUES(\`streak\`), \`total\`=VALUES(\`total\`), \`points\`=VALUES(\`points\`)`,
      [key, name, today, streak, total, points],
    );
    const unified = await this.getUnifiedPoints(openid);
    return `签到成功！连续 ${streak} 天，获得 +${gained} 分，总积分 ${unified.points} 分`;
  }

export async function resetCheckins(this: Database): Promise<void> {
    await this.q(`DELETE FROM ${this.t('checkins')}`);
  }

/** 积分账户漏算明细：fish_points 是钓鱼累计收入，应已包含在 points + spent_points 内。 */
export interface CheckinGapRow {
  key: string;
  name: string;
  points: number;
  spentPoints: number;
  fishPoints: number;
  /** 漏算差额 = fishPoints - points - spentPoints（> 0 表示有积分没落进账户） */
  gap: number;
}

export interface CheckinAuditResult {
  rows: CheckinGapRow[];
  totalGap: number;
  totals: { points: number; spentPoints: number; fishPoints: number; earnedPoints: number };
}

/** 全库自检：找出所有 fish_points 大于「当前积分 + 已花积分」的账户，保证所有积分都计入总积分。 */
export async function auditCheckinGaps(this: Database): Promise<CheckinAuditResult> {
  const [rows, totals] = await Promise.all([
    this.q<RowDataPacket[]>(
      `SELECT \`key\`, \`name\`, \`points\`,
              COALESCE(\`spent_points\`, 0) AS \`spentPoints\`,
              COALESCE(\`fish_points\`, 0) AS \`fishPoints\`
       FROM ${this.t('checkins')}
       WHERE COALESCE(\`fish_points\`, 0) > (\`points\` + COALESCE(\`spent_points\`, 0))
       ORDER BY (COALESCE(\`fish_points\`, 0) - \`points\` - COALESCE(\`spent_points\`, 0)) DESC`,
    ),
    this.q<RowDataPacket[]>(
      `SELECT SUM(\`points\`) AS \`points\`,
              SUM(COALESCE(\`spent_points\`, 0)) AS \`spentPoints\`,
              SUM(COALESCE(\`fish_points\`, 0)) AS \`fishPoints\`
       FROM ${this.t('checkins')}`,
    ),
  ]);
  const gapRows = rows.map((row) => {
    const points = Math.max(0, Math.trunc(Number(row.points) || 0));
    const spentPoints = Math.max(0, Math.trunc(Number(row.spentPoints) || 0));
    const fishPoints = Math.max(0, Math.trunc(Number(row.fishPoints) || 0));
    return {
      key: String(row.key ?? ''),
      name: String(row.name ?? ''),
      points,
      spentPoints,
      fishPoints,
      gap: fishPoints - points - spentPoints,
    };
  });
  const points = Math.max(0, Math.trunc(Number(totals[0]?.points) || 0));
  const spentPoints = Math.max(0, Math.trunc(Number(totals[0]?.spentPoints) || 0));
  const fishPoints = Math.max(0, Math.trunc(Number(totals[0]?.fishPoints) || 0));
  return {
    rows: gapRows,
    totalGap: gapRows.reduce((sum, row) => sum + row.gap, 0),
    totals: { points, spentPoints, fishPoints, earnedPoints: points + spentPoints },
  };
}

/** 原子补回所有漏算积分：把差额加回 points，事务内一次完成，返回补回明细。 */
export async function repairCheckinGaps(this: Database): Promise<{ repaired: CheckinGapRow[]; totalGap: number }> {
  const audit = await this.auditCheckinGaps();
  if (!audit.rows.length) return { repaired: [], totalGap: 0 };
  const conn = await this.pool.getConnection();
  try {
    await conn.beginTransaction();
    for (const row of audit.rows) {
      await conn.query(
        `UPDATE ${this.t('checkins')} SET \`points\` = \`points\` + ? WHERE \`key\` = ?`,
        [row.gap, row.key],
      );
    }
    await conn.commit();
  } catch (error) {
    await conn.rollback().catch(() => undefined);
    throw error;
  } finally {
    conn.release();
  }
  return { repaired: audit.rows, totalGap: audit.totalGap };
}



