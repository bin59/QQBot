import type { RowDataPacket, ResultSetHeader } from 'mysql2/promise';

import type { Database } from '../../db';

export const MEDIA_RETENTION_SETTING = 'gallery.media_retention';
export const DEFAULT_MEDIA_RETENTION = { maxRows: 5000, maxDays: 7 } as const;

export async function getMediaRetention(this: Database): Promise<{ maxRows: number; maxDays: number }> {
    const row = await this.getSetting(MEDIA_RETENTION_SETTING);
    let parsed: Record<string, unknown> = {};
    if (row?.value) {
      try {
        const value: unknown = JSON.parse(row.value);
        if (value && typeof value === 'object') parsed = value as Record<string, unknown>;
      } catch { /* 坏 JSON 用默认值 */ }
    }
    const clamp = (raw: unknown, fallback: number, min: number, max: number): number => {
      const n = Number(raw);
      if (!Number.isFinite(n)) return fallback;
      return Math.min(max, Math.max(min, Math.trunc(n)));
    };
    return {
      maxRows: clamp(parsed.maxRows, DEFAULT_MEDIA_RETENTION.maxRows, 100, 50000),
      maxDays: clamp(parsed.maxDays, DEFAULT_MEDIA_RETENTION.maxDays, 0, 365),
    };
  }

export async function saveMediaRetention(this: Database, input: { maxRows?: number; maxDays?: number }): Promise<{ maxRows: number; maxDays: number }> {
    const current = await this.getMediaRetention();
    const next = {
      maxRows: input.maxRows === undefined
        ? current.maxRows
        : Math.min(50000, Math.max(100, Math.trunc(Number(input.maxRows) || current.maxRows))),
      maxDays: input.maxDays === undefined
        ? current.maxDays
        : Math.min(365, Math.max(0, Math.trunc(Number(input.maxDays) || 0))),
    };
    await this.saveSetting(MEDIA_RETENTION_SETTING, JSON.stringify(next));
    return next;
  }

/** 进程本地时间的 'YYYY-MM-DD HH:mm:ss'（和 msgmedia.formatLocalTime 写 expires_at 用的同一格式 / 同一时钟）。 */
function localNowText(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

/**
 * 清理自动登记的媒体链接（kind='media' 且尚未缓存到本地）：
 * 1) 链接本身已过期的（expires_at 过了，QQ 附件链接 rkey 约 2 小时失效，打不开了）—— 不管新不新直接清；
 * 2) 按天数（created_at 超过 maxDays 天）删过期登记；
 * 3) 再按条数上限（maxRows）删最旧的。
 * 只删外链记录，绝不删 /greetings/ 本地文件。
 */
export async function pruneMediaLinks(this: Database, opts: {
    maxRows?: number;
    maxDays?: number;
    batch?: number;
    /** 「现在」（'YYYY-MM-DD HH:mm:ss' 本地时间）；测试 / 补跑时可传，默认取当前时间 */
    now?: string;
  } = {}): Promise<{ deleted: number; expired: number; remaining: number; maxRows: number; maxDays: number }> {
    const config = await this.getMediaRetention();
    const maxRows = opts.maxRows === undefined
      ? config.maxRows
      : Math.min(50000, Math.max(100, Math.trunc(Number(opts.maxRows) || config.maxRows)));
    const maxDays = opts.maxDays === undefined
      ? config.maxDays
      : Math.min(365, Math.max(0, Math.trunc(Number(opts.maxDays) || 0)));
    const batch = Math.min(2000, Math.max(1, Math.trunc(Number(opts.batch) || 500)));
    const where = "`kind` = 'media' AND `path` NOT LIKE '/greetings/%'";
    let deleted = 0;
    let expired = 0;

    // 1) 链接已过期的记录（expires_at 是预计过期时间）：已经打不开了，直接清掉。
    //    expires_at 是 JS 按进程本地时间写进去的（同 msgmedia.formatLocalTime），这里也用同样格式的「现在」比，
    //    不依赖 MySQL NOW() 的时区（云服务器进程 / MySQL 时区不一致时不会误删）。
    const nowText = opts.now || localNowText();
    for (let round = 0; round < 20; round += 1) {
      const gone = await this.q<RowDataPacket[]>(
        `SELECT \`id\` FROM ${this.t('greeting_images')}
         WHERE ${where} AND \`expires_at\` IS NOT NULL AND \`expires_at\` < ?
         ORDER BY \`id\` ASC LIMIT ?`,
        [nowText, batch],
      );
      if (gone.length === 0) break;
      const ids = gone.map((row) => Number(row.id)).filter((id) => Number.isFinite(id));
      if (ids.length === 0) break;
      const result = await this.q<ResultSetHeader>(
        `DELETE FROM ${this.t('greeting_images')} WHERE \`id\` IN (${ids.map(() => '?').join(',')})`,
        ids,
      );
      deleted += result.affectedRows;
      expired += result.affectedRows;
      if (gone.length < batch) break;
    }

    if (maxDays > 0) {
      for (let round = 0; round < 20; round += 1) {
        const old = await this.q<RowDataPacket[]>(
          `SELECT \`id\` FROM ${this.t('greeting_images')}
           WHERE ${where} AND \`created_at\` < DATE_SUB(NOW(), INTERVAL ? DAY)
           ORDER BY \`id\` ASC LIMIT ?`,
          [maxDays, batch],
        );
        if (old.length === 0) break;
        const ids = old.map((row) => Number(row.id)).filter((id) => Number.isFinite(id));
        if (ids.length === 0) break;
        const result = await this.q<ResultSetHeader>(
          `DELETE FROM ${this.t('greeting_images')} WHERE \`id\` IN (${ids.map(() => '?').join(',')})`,
          ids,
        );
        deleted += result.affectedRows;
        if (old.length < batch) break;
      }
    }

    for (let round = 0; round < 20; round += 1) {
      const over = await this.q<RowDataPacket[]>(
        `SELECT \`id\` FROM ${this.t('greeting_images')} WHERE ${where}
         ORDER BY \`id\` DESC LIMIT ? OFFSET ?`,
        [batch, maxRows],
      );
      if (over.length === 0) break;
      const ids = over.map((row) => Number(row.id)).filter((id) => Number.isFinite(id));
      if (ids.length === 0) break;
      const result = await this.q<ResultSetHeader>(
        `DELETE FROM ${this.t('greeting_images')} WHERE \`id\` IN (${ids.map(() => '?').join(',')})`,
        ids,
      );
      deleted += result.affectedRows;
      if (over.length < batch) break;
    }

    const totals = await this.q<RowDataPacket[]>(
      `SELECT COUNT(*) AS \`n\` FROM ${this.t('greeting_images')} WHERE ${where}`,
    );
    return { deleted, expired, remaining: Number(totals[0]?.n ?? 0), maxRows, maxDays };
  }

/**
 * 图库过期链接自动清除设置：开关 / 检查间隔（分钟）/ 上次运行时间与清掉条数。
 * 存 bot_settings（gallery.auto_prune），重启不丢；保留条数 / 天数仍走 gallery.media_retention。
 */


