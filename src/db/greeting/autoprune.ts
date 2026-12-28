import type { RowDataPacket, ResultSetHeader } from 'mysql2/promise';

import { GreetingImageRow, GreetingKind } from '../types';
import type { Database } from '../../db';

export const GALLERY_AUTO_PRUNE_SETTING = 'gallery.auto_prune';
export const DEFAULT_GALLERY_AUTO_PRUNE = { enabled: true, intervalMin: 30, lastAt: '', lastDeleted: 0 };

export interface GalleryAutoPrune {
  enabled: boolean;
  intervalMin: number;
  /** 上次自动清除的时间（本地时间 'YYYY-MM-DD HH:mm:ss'），没跑过为空串 */
  lastAt: string;
  /** 上次自动清除删掉的链接条数 */
  lastDeleted: number;
}

export async function getGalleryAutoPrune(this: Database): Promise<GalleryAutoPrune> {
    const row = await this.getSetting(GALLERY_AUTO_PRUNE_SETTING);
    let parsed: Record<string, unknown> = {};
    if (row?.value) {
      try {
        const value: unknown = JSON.parse(row.value);
        if (value && typeof value === 'object') parsed = value as Record<string, unknown>;
      } catch { /* 坏 JSON 用默认值 */ }
    }
    const interval = Number(parsed.intervalMin);
    return {
      enabled: parsed.enabled !== false,
      intervalMin: Number.isFinite(interval)
        ? Math.min(1440, Math.max(5, Math.trunc(interval)))
        : DEFAULT_GALLERY_AUTO_PRUNE.intervalMin,
      lastAt: String(parsed.lastAt ?? '').slice(0, 19),
      lastDeleted: Math.max(0, Math.trunc(Number(parsed.lastDeleted) || 0)),
    };
  }

export async function saveGalleryAutoPrune(this: Database, input: {
    enabled?: boolean;
    intervalMin?: number;
    lastAt?: string;
    lastDeleted?: number;
  }): Promise<GalleryAutoPrune> {
    const current = await this.getGalleryAutoPrune();
    const rawInterval = Number(input.intervalMin);
    const next: GalleryAutoPrune = {
      enabled: input.enabled === undefined ? current.enabled : input.enabled === true,
      intervalMin: input.intervalMin === undefined || !Number.isFinite(rawInterval)
        ? current.intervalMin
        : Math.min(1440, Math.max(5, Math.trunc(rawInterval))),
      lastAt: input.lastAt === undefined ? current.lastAt : String(input.lastAt).slice(0, 19),
      lastDeleted: input.lastDeleted === undefined
        ? current.lastDeleted
        : Math.max(0, Math.trunc(Number(input.lastDeleted) || 0)),
    };
    await this.saveSetting(GALLERY_AUTO_PRUNE_SETTING, JSON.stringify(next));
    return next;
  }

/** 按文件名找图库条目：链接缓存到磁盘后 path 变了但 name 还保留，用来判断「这张已经在图库了」。 */
export async function getGreetingImageByName(this: Database, name: string): Promise<GreetingImageRow | null> {
    const key = String(name ?? '').trim().slice(0, 255);
    if (!key) return null;
    const rows = await this.q<RowDataPacket[]>(
      `SELECT ${this.greetingColumns()} FROM ${this.t('greeting_images')} WHERE \`name\` = ? LIMIT 1`,
      [key],
    );
    return (rows[0] as unknown as GreetingImageRow) ?? null;
  }

export async function deleteGreetingImage(this: Database, id: number): Promise<GreetingImageRow | null> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT ${this.greetingColumns()} FROM ${this.t('greeting_images')} WHERE \`id\` = ? LIMIT 1`,
      [Math.trunc(id)],
    );
    const row = rows[0] as unknown as GreetingImageRow | undefined;
    if (!row) return null;
    await this.q(`DELETE FROM ${this.t('greeting_images')} WHERE \`id\` = ?`, [Math.trunc(id)]);
    return row;
  }

export async function setGreetingImageEnabled(this: Database, id: number, enabled: boolean): Promise<number> {
    const result = await this.q<ResultSetHeader>(
      `UPDATE ${this.t('greeting_images')} SET \`enabled\` = ? WHERE \`id\` = ?`,
      [enabled ? 1 : 0, Math.trunc(id)],
    );
    return result.affectedRows;
  }

export async function setGreetingImageKind(this: Database, id: number, kind: GreetingKind): Promise<number> {
    const result = await this.q<ResultSetHeader>(
      `UPDATE ${this.t('greeting_images')} SET \`kind\` = ? WHERE \`id\` = ?`,
      [kind, Math.trunc(id)],
    );
    return result.affectedRows;
  }

/** 用量清零 → 明天从第一张开始轮。 */
export async function resetGreetingUsage(this: Database): Promise<number> {
    const result = await this.q<ResultSetHeader>(
      `UPDATE ${this.t('greeting_images')} SET \`use_count\` = 0, \`last_used_at\` = NULL`,
    );
    return result.affectedRows;
  }

/**
   * 取下一张图：最少用过的先上，没用过的优先，同分按 id。
   * 取完立刻记账，所以是「真循环」，重启也不会反复发同一张。
   */
export async function pickGreetingImage(this: Database, kind: Exclude<GreetingKind, 'both' | 'media'>): Promise<GreetingImageRow | null> {
    // 早安 / 晚安配图只从「图片」里挑：图库现在也存视频 / 语音 / 文件，不能拿去当 markdown 插图
    const rows = await this.q<RowDataPacket[]>(
      `SELECT ${this.greetingColumns()} FROM ${this.t('greeting_images')}
       WHERE \`enabled\` = 1 AND \`kind\` IN (?, 'both')
         AND COALESCE(NULLIF(\`media_type\`, ''), 'image') = 'image'
       ORDER BY (\`last_used_at\` IS NULL) DESC, \`last_used_at\` ASC, \`id\` ASC
       LIMIT 1`,
      [kind],
    );
    const row = rows[0] as unknown as GreetingImageRow | undefined;
    if (!row) return null;
    await this.q(
      `UPDATE ${this.t('greeting_images')}
       SET \`use_count\` = \`use_count\` + 1, \`last_used_at\` = NOW(3) WHERE \`id\` = ?`,
      [row.id],
    );
    return { ...row, useCount: row.useCount + 1 };
  }

export async function greetingImageStats(this: Database): Promise<{
    total: number; enabled: number; morning: number; night: number; both: number; used: number;
  }> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT
         COUNT(*) AS \`total\`,
         SUM(\`enabled\` = 1) AS \`enabled\`,
         SUM(\`kind\` = 'morning') AS \`morning\`,
         SUM(\`kind\` = 'night') AS \`night\`,
         SUM(\`kind\` = 'both') AS \`both\`,
         SUM(\`use_count\` > 0) AS \`used\`
       FROM ${this.t('greeting_images')}`,
    );
    const row = (rows[0] ?? {}) as Record<string, unknown>;
    const num = (value: unknown): number => Number(value ?? 0) || 0;
    return {
      total: num(row.total), enabled: num(row.enabled),
      morning: num(row.morning), night: num(row.night), both: num(row.both), used: num(row.used),
    };
  }


