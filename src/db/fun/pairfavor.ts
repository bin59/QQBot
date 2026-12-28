import type { RowDataPacket } from 'mysql2/promise';

import { escapeLike, Paged, FavorPairRow, FavorReceivedRow, FavorLogRow } from '../types';
import type { Database } from '../../db';

// 由 src/db.ts 按域拆出；通过 Object.assign 挂到 Database.prototype，方法名与签名完全不变。

/** 有向好感：A 对 B 的那一条。 */
export async function getFavorPair(this: Database, fromOpenid: string, toOpenid: string): Promise<FavorPairRow | null> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`from_openid\` AS \`fromOpenid\`, \`from_name\` AS \`fromName\`,
              \`to_openid\` AS \`toOpenid\`, \`to_name\` AS \`toName\`,
              \`score\`, \`total_given\` AS \`totalGiven\`,
              DATE_FORMAT(\`last_date\`, '%Y-%m-%d') AS \`lastDate\`,
              DATE_FORMAT(\`updated_at\`, '%Y-%m-%d %H:%i:%s') AS \`updatedAt\`
       FROM ${this.t('favor_pairs')} WHERE \`from_openid\` = ? AND \`to_openid\` = ? LIMIT 1`,
      [fromOpenid, toOpenid],
    );
    const row = rows[0];
    return row ? {
      fromOpenid: String(row.fromOpenid ?? fromOpenid),
      fromName: String(row.fromName ?? ''),
      toOpenid: String(row.toOpenid ?? toOpenid),
      toName: String(row.toName ?? ''),
      score: Number(row.score ?? 0),
      totalGiven: Number(row.totalGiven ?? 0),
      lastDate: row.lastDate ? String(row.lastDate) : null,
      updatedAt: String(row.updatedAt ?? ''),
    } : null;
  }

/** 送一次好感：A → B 加 `delta` 分，`total_given` 记送过几次（不是分数）。 */
export async function addFavorPair(this: Database, input: {
    fromOpenid: string; fromName: string; toOpenid: string; toName: string; delta: number; today: string;
  }): Promise<{ added: number; score: number; totalGiven: number; lastDate: string }> {
    const row = await this.getFavorPair(input.fromOpenid, input.toOpenid);
    const added = Math.max(0, Math.trunc(Number(input.delta) || 0));
    const score = (row?.score ?? 0) + added;
    const totalGiven = (row?.totalGiven ?? 0) + (added > 0 ? 1 : 0);
    await this.q(
      `INSERT INTO ${this.t('favor_pairs')}
       (\`from_openid\`, \`to_openid\`, \`from_name\`, \`to_name\`, \`score\`, \`total_given\`, \`last_date\`)
       VALUES (?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE \`from_name\` = VALUES(\`from_name\`), \`to_name\` = VALUES(\`to_name\`),
         \`score\` = VALUES(\`score\`), \`total_given\` = VALUES(\`total_given\`),
         \`last_date\` = VALUES(\`last_date\`)`,
      [input.fromOpenid, input.toOpenid, input.fromName.slice(0, 255), input.toName.slice(0, 255),
        score, totalGiven, input.today],
    );
    return { added, score, totalGiven, lastDate: input.today };
  }

/** 今天已经送出去几次好感（用于每天限次）。 */
export async function countUserFavorGifts(this: Database, fromOpenid: string, today: string): Promise<number> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT COUNT(*) AS \`n\` FROM ${this.t('favor_logs')}
       WHERE \`kind\` = 'pair' AND \`from_openid\` = ? AND \`day\` = ?`,
      [fromOpenid, today],
    );
    return Number(rows[0]?.n ?? 0);
  }

/** 写一条好感流水。 */
export async function insertFavorLog(this: Database, input: {
    kind: 'bot' | 'pair'; fromOpenid: string; fromName: string; toOpenid: string; toName: string;
    delta: number; reason: string; message?: string; scene?: string; groupOpenid?: string; day: string;
  }): Promise<void> {
    await this.q(
      `INSERT INTO ${this.t('favor_logs')}
       (\`kind\`, \`from_openid\`, \`from_name\`, \`to_openid\`, \`to_name\`, \`delta\`, \`reason\`,
        \`message\`, \`scene\`, \`group_openid\`, \`day\`)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [input.kind, input.fromOpenid, input.fromName.slice(0, 255), input.toOpenid, input.toName.slice(0, 255),
        Math.trunc(input.delta), input.reason.slice(0, 32), String(input.message ?? '').slice(0, 255),
        input.scene ?? '', input.groupOpenid ?? '', input.day],
    );
  }

/** 好感流水检索：按类型、涉及的人、关键词（名字/来源/留言）筛选，倒序分页。 */
export async function queryFavorLogs(this: Database, query: {
    kind?: string; openid?: string; keyword?: string; limit?: number; offset?: number;
    sort?: string; order?: string;
  } = {}): Promise<Paged<FavorLogRow>> {
    const where: string[] = [];
    const params: Array<string | number> = [];
    if (query.kind === 'bot' || query.kind === 'pair') {
      where.push('`kind` = ?');
      params.push(query.kind);
    }
    if (query.openid) {
      where.push('(`from_openid` = ? OR `to_openid` = ? OR `from_name` LIKE ? OR `to_name` LIKE ?)');
      const like = `%${escapeLike(query.openid)}%`;
      params.push(query.openid, query.openid, like, like);
    }
    if (query.keyword) {
      const like = `%${escapeLike(query.keyword)}%`;
      where.push('(`from_name` LIKE ? OR `to_name` LIKE ? OR `reason` LIKE ? OR `message` LIKE ?)');
      params.push(like, like, like, like);
    }
    const clause = where.length ? ` WHERE ${where.join(' AND ')}` : '';
    const limit = Math.max(1, Math.min(1000, Math.trunc(query.limit ?? 50)));
    const offset = Math.max(0, Math.trunc(query.offset ?? 0));
    const columns: Record<string, string> = {
      kind: '`kind`', fromName: '`from_name`', from: '`from_name`', toName: '`to_name`',
      delta: '`delta`', reason: '`reason`', message: '`message`',
      createdAt: '`created_at`', time: '`created_at`',
    };
    const col = columns[String(query.sort || '')];
    const dir = query.order === 'asc' ? 'ASC' : 'DESC';
    const orderBy = col ? `${col} ${dir}, \`id\` DESC` : '`id` DESC';
    const [countRows, rows] = await Promise.all([
      this.q<RowDataPacket[]>(`SELECT COUNT(*) AS \`n\` FROM ${this.t('favor_logs')}${clause}`, params),
      this.q<RowDataPacket[]>(
        `SELECT \`id\`, \`kind\`, \`from_openid\` AS \`fromOpenid\`, \`from_name\` AS \`fromName\`,
                \`to_openid\` AS \`toOpenid\`, \`to_name\` AS \`toName\`, \`delta\`, \`reason\`, \`message\`,
                \`scene\`, \`group_openid\` AS \`groupOpenid\`, \`day\`,
                DATE_FORMAT(\`created_at\`, '%Y-%m-%d %H:%i:%s') AS \`createdAt\`
         FROM ${this.t('favor_logs')}${clause}
         ORDER BY ${orderBy} LIMIT ${limit} OFFSET ${offset}`,
        params,
      ),
    ]);
    return {
      total: Number(countRows[0]?.n ?? 0),
      rows: rows.map((row) => ({
        id: Number(row.id ?? 0),
        kind: String(row.kind ?? ''),
        fromOpenid: String(row.fromOpenid ?? ''),
        fromName: String(row.fromName ?? ''),
        toOpenid: String(row.toOpenid ?? ''),
        toName: String(row.toName ?? ''),
        delta: Number(row.delta ?? 0),
        reason: String(row.reason ?? ''),
        message: String(row.message ?? ''),
        scene: String(row.scene ?? ''),
        groupOpenid: String(row.groupOpenid ?? ''),
        day: String(row.day ?? ''),
        createdAt: String(row.createdAt ?? ''),
      })),
    };
  }

/** 群友之间的好感对（CP 榜）：双向两条各自一行，默认按单条分数倒序，可按列排序。 */
export async function listFavorPairs(this: Database, limit = 10, offset = 0, sort = '', order = ''): Promise<FavorPairRow[]> {
    const size = Math.max(1, Math.min(1000, Math.trunc(limit)));
    const skip = Math.max(0, Math.trunc(offset));
    const columns: Record<string, string> = {
      pair: '`from_name`', fromName: '`from_name`', toName: '`to_name`',
      score: '`score`', level: '`score`', totalGiven: '`total_given`', lastDate: '`last_date`',
    };
    const col = columns[String(sort || '')];
    const dir = order === 'asc' ? 'ASC' : 'DESC';
    const orderBy = col
      ? `${col} ${dir}, \`score\` DESC, \`total_given\` DESC, \`updated_at\` ASC`
      : '`score` DESC, `total_given` DESC, `updated_at` ASC';
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`from_openid\` AS \`fromOpenid\`, \`from_name\` AS \`fromName\`,
              \`to_openid\` AS \`toOpenid\`, \`to_name\` AS \`toName\`,
              \`score\`, \`total_given\` AS \`totalGiven\`,
              DATE_FORMAT(\`last_date\`, '%Y-%m-%d') AS \`lastDate\`,
              DATE_FORMAT(\`updated_at\`, '%Y-%m-%d %H:%i:%s') AS \`updatedAt\`
       FROM ${this.t('favor_pairs')} WHERE \`score\` > 0
       ORDER BY ${orderBy} LIMIT ${size} OFFSET ${skip}`,
    );
    return rows.map((row) => ({
      fromOpenid: String(row.fromOpenid ?? ''),
      fromName: String(row.fromName ?? ''),
      toOpenid: String(row.toOpenid ?? ''),
      toName: String(row.toName ?? ''),
      score: Number(row.score ?? 0),
      totalGiven: Number(row.totalGiven ?? 0),
      lastDate: row.lastDate ? String(row.lastDate) : null,
      updatedAt: String(row.updatedAt ?? ''),
    }));
  }

export async function countFavorPairs(this: Database): Promise<number> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT COUNT(*) AS \`n\` FROM ${this.t('favor_pairs')} WHERE \`score\` > 0`,
    );
    return Number(rows[0]?.n ?? 0);
  }

/** 群友人气榜：按收到的好感总分聚合，谁收的、来自几个人；默认总分倒序，可按列排序。 */
export async function listFavorReceived(this: Database, limit = 10, offset = 0, sort = '', order = ''): Promise<FavorReceivedRow[]> {
    const size = Math.max(1, Math.min(1000, Math.trunc(limit)));
    const skip = Math.max(0, Math.trunc(offset));
    const columns: Record<string, string> = {
      name: '`name`', received: '`received`', givers: '`givers`',
    };
    const col = columns[String(sort || '')];
    const dir = order === 'asc' ? 'ASC' : 'DESC';
    const orderBy = col
      ? `${col} ${dir}, \`received\` DESC, \`givers\` DESC`
      : '`received` DESC, `givers` DESC';
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`to_openid\` AS \`openid\`, MAX(\`to_name\`) AS \`name\`,
              SUM(\`score\`) AS \`received\`, COUNT(*) AS \`givers\`
       FROM ${this.t('favor_pairs')} WHERE \`score\` > 0
       GROUP BY \`to_openid\`
       ORDER BY ${orderBy} LIMIT ${size} OFFSET ${skip}`,
    );
    return rows.map((row) => ({
      openid: String(row.openid ?? ''), name: String(row.name ?? ''),
      received: Number(row.received ?? 0), givers: Number(row.givers ?? 0),
    }));
  }

export async function countFavorReceived(this: Database): Promise<number> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT COUNT(DISTINCT \`to_openid\`) AS \`n\` FROM ${this.t('favor_pairs')} WHERE \`score\` > 0`,
    );
    return Number(rows[0]?.n ?? 0);
  }

/** 某个人一共收到了多少群友好感、来自几个人。 */
export async function getFavorReceivedOf(this: Database, openid: string): Promise<{ received: number; givers: number }> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT COALESCE(SUM(\`score\`), 0) AS \`received\`, COUNT(*) AS \`givers\`
       FROM ${this.t('favor_pairs')} WHERE \`to_openid\` = ? AND \`score\` > 0`,
      [openid],
    );
    return { received: Number(rows[0]?.received ?? 0), givers: Number(rows[0]?.givers ?? 0) };
  }

/** 后台好感度概览卡用：参与人数、总好感、关系对、今日与累计记录数。 */
export async function favorStats(this: Database, today: string): Promise<{
    botUsers: number; botScore: number; pairCount: number; pairScore: number; todayCount: number; totalLogs: number;
  }> {
    const [botRows, pairRows, logRows, todayRows] = await Promise.all([
      this.q<RowDataPacket[]>(`SELECT COUNT(*) AS \`n\`, COALESCE(SUM(\`score\`), 0) AS \`total\` FROM ${this.t('favor_bot')} WHERE \`score\` > 0`),
      this.q<RowDataPacket[]>(`SELECT COUNT(*) AS \`n\`, COALESCE(SUM(\`score\`), 0) AS \`total\` FROM ${this.t('favor_pairs')} WHERE \`score\` > 0`),
      this.q<RowDataPacket[]>(`SELECT COUNT(*) AS \`n\` FROM ${this.t('favor_logs')}`),
      this.q<RowDataPacket[]>(`SELECT COUNT(*) AS \`n\` FROM ${this.t('favor_logs')} WHERE \`day\` = ?`, [today]),
    ]);
    return {
      botUsers: Number(botRows[0]?.n ?? 0),
      botScore: Number(botRows[0]?.total ?? 0),
      pairCount: Number(pairRows[0]?.n ?? 0),
      pairScore: Number(pairRows[0]?.total ?? 0),
      todayCount: Number(todayRows[0]?.n ?? 0),
      totalLogs: Number(logRows[0]?.n ?? 0),
    };
  }



