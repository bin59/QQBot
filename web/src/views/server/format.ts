/** 服务器子页共享的格式化小工具（替代旧 server.ts 里的 svNum / svDuration / svWhen / guildNum）。 */

/** 数值显示：空值显示 —，默认取整。 */
export function svNum(value: number | string | null | undefined, digits?: number): string {
  return value === null || value === undefined || value === ''
    ? '—'
    : Number(value).toFixed(digits === undefined ? 0 : digits);
}

/** 秒数 → 「N 天 N 小时 / N 小时 N 分 / N 分」。 */
export function svDuration(seconds: number | null | undefined): string {
  let s = Math.max(0, Math.floor(Number(seconds) || 0));
  const d = Math.floor(s / 86400); s -= d * 86400;
  const h = Math.floor(s / 3600); s -= h * 3600;
  const m = Math.floor(s / 60);
  return d ? (d + ' 天 ' + h + ' 小时') : (h ? (h + ' 小时 ' + m + ' 分') : (m + ' 分'));
}

/** 毫秒时间戳 → 「MM-DD HH:mm」，无记录返回「无记录」。 */
export function svWhen(ms: number | string | null | undefined): string {
  if (!ms) return '无记录';
  try {
    return new Date(Number(ms)).toLocaleString('zh-CN', { hour12: false }).slice(0, 16);
  } catch {
    return '无记录';
  }
}

/** 数字千分位。 */
export function guildNum(value: number | string | null | undefined): string {
  return String(Math.max(0, Math.trunc(Number(value) || 0))).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

/** 金钱两位小数千分位。 */
export function svFmtMoney(v: number | string | null | undefined): string {
  const n = Number(v || 0);
  return (Math.round(n * 100) / 100).toLocaleString('zh-CN');
}
