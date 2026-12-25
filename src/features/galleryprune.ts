/**
 * 图库过期链接自动清除：由 Scheduler 的 30 秒 tick 驱动，不用手动点「🧹 清理过期链接」。
 *
 * - 清理范围 / 规则沿用保留策略（gallery.media_retention：最多 maxRows 条、保留 maxDays 天），
 *   只删 kind='media' 且还没缓存到磁盘的外链登记，绝不碰 /greetings/ 本地文件。
 * - 开关与检查间隔在 gallery.auto_prune（enabled / intervalMin），上次运行时间与清掉条数也记在同一个设置里：
 *   重启不丢、间隔没到不重复跑；网页保存后下一轮 tick 生效。
 */
import type { BotDatabase } from '../db';
import type { Logger } from '../logger';
import { formatLocalTime } from './msgmedia';

export interface GalleryPruneTickResult {
  /** 这一轮是否真的执行了清理 */
  ran: boolean;
  deleted: number;
  remaining: number;
  /** 没执行的原因：disabled 开关关着 / not-due 间隔没到 / unsupported 数据库不支持 */
  reason?: 'disabled' | 'not-due' | 'unsupported';
}

/** 把 'YYYY-MM-DD HH:mm:ss' 本地时间解析成毫秒（解析不了返回 0）。 */
export function parseLocalTimeMs(text: string): number {
  const ms = Date.parse(String(text ?? '').trim().replace(' ', 'T'));
  return Number.isFinite(ms) ? ms : 0;
}

export async function runGalleryPruneTick(
  db: BotDatabase,
  log: Logger,
  nowMs: number = Date.now(),
): Promise<GalleryPruneTickResult> {
  if (typeof db.pruneMediaLinks !== 'function' || typeof db.getGalleryAutoPrune !== 'function') {
    return { ran: false, deleted: 0, remaining: 0, reason: 'unsupported' };
  }
  const config = await db.getGalleryAutoPrune();
  if (!config.enabled) return { ran: false, deleted: 0, remaining: 0, reason: 'disabled' };
  const lastMs = parseLocalTimeMs(config.lastAt);
  if (lastMs > 0 && nowMs - lastMs < config.intervalMin * 60_000) {
    return { ran: false, deleted: 0, remaining: 0, reason: 'not-due' };
  }
  const result = await db.pruneMediaLinks();
  if (typeof db.saveGalleryAutoPrune === 'function') {
    await db.saveGalleryAutoPrune({
      lastAt: formatLocalTime(new Date(nowMs)),
      lastDeleted: result.deleted,
    });
  }
  if (result.deleted > 0) {
    log.info('图库过期链接已自动清除', {
      deleted: result.deleted,
      /** 其中链接本身已过期（rkey 失效打不开）清掉的条数 */
      expired: result.expired ?? 0,
      remaining: result.remaining,
      maxRows: result.maxRows,
      maxDays: result.maxDays,
    });
  }
  return { ran: true, deleted: result.deleted, remaining: result.remaining };
}