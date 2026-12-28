import type { RowDataPacket } from 'mysql2/promise';

import { FavorBotRow } from '../types';
import type { Database } from '../../db';

// 由 src/db.ts 按域拆出；通过 Object.assign 挂到 Database.prototype，方法名与签名完全不变。

// ---- 好感度 ----
/** 群友对机器人的好感档案（跨群合并，一人一行）。 */
export async function getBotFavor(this: Database, openid: string): Promise<FavorBotRow | null> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`openid\`, \`name\`, \`score\`, \`today_score\` AS \`todayScore\`,
              DATE_FORMAT(\`today_date\`, '%Y-%m-%d') AS \`todayDate\`,
              DATE_FORMAT(\`last_gain_at\`, '%Y-%m-%d %H:%i:%s') AS \`lastGainAt\`
       FROM ${this.t('favor_bot')} WHERE \`openid\` = ? LIMIT 1`,
      [openid],
    );
    const row = rows[0];
    if (!row) return null;
    return {
      openid: String(row.openid ?? openid),
      name: String(row.name ?? ''),
      score: Number(row.score ?? 0),
      todayScore: Number(row.todayScore ?? 0),
      todayDate: row.todayDate ? String(row.todayDate) : null,
      lastGainAt: row.lastGainAt ? String(row.lastGainAt) : null,
    };
  }

/**
   * 加机器人好感：同一天最多加到 `dailyCap`，多出来的丢弃。
   * 返回实际加了多少和最新总分，调用方据此决定要不要写流水 / 提示「今天已满」。
   */
export async function addBotFavor(this: Database, input: {
    openid: string; name: string; delta: number; today: string; dailyCap: number;
  }): Promise<{ added: number; score: number; todayScore: number }> {
    const row = await this.getBotFavor(input.openid);
    const currentScore = row?.score ?? 0;
    const currentToday = row?.todayDate === input.today ? (row?.todayScore ?? 0) : 0;
    const want = Math.max(0, Math.trunc(Number(input.delta) || 0));
    const room = Math.max(0, Math.max(0, Math.trunc(input.dailyCap)) - currentToday);
    const added = Math.min(want, room);
    if (added <= 0) return { added: 0, score: currentScore, todayScore: currentToday };
    const score = currentScore + added;
    const todayScore = currentToday + added;
    await this.q(
      `INSERT INTO ${this.t('favor_bot')}
       (\`openid\`, \`name\`, \`score\`, \`today_score\`, \`today_date\`, \`last_gain_at\`)
       VALUES (?, ?, ?, ?, ?, NOW(3))
       ON DUPLICATE KEY UPDATE \`name\` = VALUES(\`name\`), \`score\` = VALUES(\`score\`),
         \`today_score\` = VALUES(\`today_score\`), \`today_date\` = VALUES(\`today_date\`),
         \`last_gain_at\` = NOW(3)`,
      [input.openid, input.name.slice(0, 255), score, todayScore, input.today],
    );
    return { added, score, todayScore };
  }

/**
   * 防刷分用：某人对机器人的滚动 1 小时已得分，以及该来源最近一次加分距今多少秒（没记过为 null）。
   * 用流水表算（流水只在真正加到分时写入），重启不丢；索引走 (from_openid, kind) 前缀。
   */
export async function getBotFavorLimit(this: Database, openid: string, reason: string): Promise<{ hourTotal: number; sinceReasonSec: number | null }> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT COALESCE(SUM(CASE WHEN \`created_at\` >= DATE_SUB(NOW(3), INTERVAL 1 HOUR) THEN \`delta\` ELSE 0 END), 0) AS \`hourTotal\`,
              TIMESTAMPDIFF(SECOND, MAX(CASE WHEN \`reason\` = ? THEN \`created_at\` END), NOW(3)) AS \`sinceReasonSec\`
       FROM ${this.t('favor_logs')}
       WHERE \`kind\` = 'bot' AND \`from_openid\` = ?`,
      [reason, openid],
    );
    const row = rows[0] ?? {};
    const since = row.sinceReasonSec;
    return {
      hourTotal: Math.max(0, Number(row.hourTotal ?? 0)),
      sinceReasonSec: since === null || since === undefined ? null : Math.max(0, Number(since)),
    };
  }

/** 送好感冷却：距上一次送成功多少秒（没有记录返回 null）。 */
export async function getLastFavorGiftAgo(this: Database, fromOpenid: string): Promise<number | null> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT TIMESTAMPDIFF(SECOND, MAX(\`created_at\`), NOW(3)) AS \`sinceSec\`
       FROM ${this.t('favor_logs')} WHERE \`kind\` = 'pair' AND \`from_openid\` = ?`,
      [fromOpenid],
    );
    const value = rows[0]?.sinceSec;
    return value === null || value === undefined ? null : Math.max(0, Number(value));
  }

/** 机器人好感榜（只列有分的）；默认按分数倒序，可按列排序。 */
export async function listBotFavors(this: Database, limit = 10, offset = 0, sort = '', order = ''): Promise<FavorBotRow[]> {
    const size = Math.max(1, Math.min(1000, Math.trunc(limit)));
    const skip = Math.max(0, Math.trunc(offset));
    const columns: Record<string, string> = {
      name: '`name`', score: '`score`', level: '`score`',
      todayScore: '`today_score`', lastGainAt: '`last_gain_at`',
    };
    const col = columns[String(sort || '')];
    const dir = order === 'asc' ? 'ASC' : 'DESC';
    const orderBy = col
      ? `${col} ${dir}, \`score\` DESC, \`today_score\` DESC, \`updated_at\` ASC`
      : '`score` DESC, `today_score` DESC, `updated_at` ASC';
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`openid\`, \`name\`, \`score\`, \`today_score\` AS \`todayScore\`,
              DATE_FORMAT(\`today_date\`, '%Y-%m-%d') AS \`todayDate\`,
              DATE_FORMAT(\`last_gain_at\`, '%Y-%m-%d %H:%i:%s') AS \`lastGainAt\`
       FROM ${this.t('favor_bot')} WHERE \`score\` > 0
       ORDER BY ${orderBy} LIMIT ${size} OFFSET ${skip}`,
    );
    return rows.map((row) => ({
      openid: String(row.openid ?? ''),
      name: String(row.name ?? ''),
      score: Number(row.score ?? 0),
      todayScore: Number(row.todayScore ?? 0),
      todayDate: row.todayDate ? String(row.todayDate) : null,
      lastGainAt: row.lastGainAt ? String(row.lastGainAt) : null,
    }));
  }

export async function countBotFavors(this: Database): Promise<number> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT COUNT(*) AS \`n\` FROM ${this.t('favor_bot')} WHERE \`score\` > 0`,
    );
    return Number(rows[0]?.n ?? 0);
  }



