/**
 * 时间工具：全项目只认东八区墙上时间。
 *
 * 数据库用的都是「本地时间字符串」，不存 UTC；这里统一格式化与解析，
 * 避免各处自己拼 Date 导致差 8 小时。
 */

export const TZ_OFFSET = 8 * 3600 * 1000;
export const DAY_MS = 86_400_000;

/** 毫秒 → MySQL DATETIME 字符串（东八区墙上时间）。 */
export function toMysqlDate(ms: number): string {
  return new Date(ms + TZ_OFFSET).toISOString().slice(0, 19).replace('T', ' ');
}

/** 毫秒 → 'YYYY-MM-DD HH:mm'（展示用）。 */
export function formatLocal(ms: number, withSeconds = false): string {
  const text = new Date(ms + TZ_OFFSET).toISOString().slice(0, 19).replace('T', ' ');
  return withSeconds ? text : text.slice(0, 16);
}

/** 东八区年月日时分 → UTC 毫秒。 */
export function zoned(year: number, month: number, day: number, hour = 0, minute = 0): number {
  return Date.UTC(year, month - 1, day, hour - 8, minute, 0);
}

/** 毫秒 → 东八区的年月日时分。 */
export function localParts(ms: number): {
  year: number; month: number; day: number; hour: number; minute: number; weekday: number;
} {
  const date = new Date(ms + TZ_OFFSET);
  return {
    year: date.getUTCFullYear(),
    month: date.getUTCMonth() + 1,
    day: date.getUTCDate(),
    hour: date.getUTCHours(),
    minute: date.getUTCMinutes(),
    weekday: date.getUTCDay(),
  };
}

/**
 * 解析库里存的本地时间字符串（'YYYY-MM-DD HH:mm:ss' / 'YYYY-MM-DDTHH:mm'）。
 * 注意不要直接 new Date('2026-12-12 20:00')：V8 会按本地时区猜，服务器时区一变就错。
 */
export function parseLocal(value: string): number | null {
  const match = /^(\d{4})-(\d{1,2})-(\d{1,2})[T ](\d{1,2}):(\d{2})(?::(\d{2}))?/.exec(String(value ?? '').trim());
  if (!match) return null;
  const ms = zoned(Number(match[1]), Number(match[2]), Number(match[3]), Number(match[4]), Number(match[5]));
  return Number.isFinite(ms) ? ms + Number(match[6] ?? 0) * 1000 : null;
}

const WEEKDAYS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];

/** '12-12 20:00（周六）'：群聊里看时间比纯数字直观。 */
export function humanTime(ms: number): string {
  const parts = localParts(ms);
  const mm = String(parts.month).padStart(2, '0');
  const dd = String(parts.day).padStart(2, '0');
  const hh = String(parts.hour).padStart(2, '0');
  const mi = String(parts.minute).padStart(2, '0');
  return `${mm}-${dd} ${hh}:${mi}（${WEEKDAYS[parts.weekday] ?? ''}）`;
}

/** 相对时间：'3 小时后' / '12 分钟后' / '已开始'。 */
export function relativeTime(ms: number, from = Date.now()): string {
  const diff = ms - from;
  if (diff <= 0) return '已开始';
  if (diff < 60_000) return '不到 1 分钟';
  if (diff < 3_600_000) return `${Math.round(diff / 60_000)} 分钟后`;
  if (diff < DAY_MS) return `${Math.round(diff / 3_600_000)} 小时后`;
  return `${Math.round(diff / DAY_MS)} 天后`;
}

/** '30,5' / '30 5 10' / '30，5' → [30,5,10]，去重、限幅、倒序。 */
export function parseRemindMinutes(text: string): number[] {
  const values = String(text ?? '')
    .split(/[,，、\s]+/)
    .map((item) => Number(item.trim()))
    .filter((value) => Number.isFinite(value) && value >= 1 && value <= 20_160)
    .map((value) => Math.trunc(value));
  return [...new Set(values)].sort((a, b) => b - a);
}
