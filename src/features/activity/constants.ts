/**
 * 群活动：发起 → 群发通知 → 定时/提前提醒 → 报名（含候补）→ 现场签到 → 出勤统计。
 *
 * 定时提醒复用 bot_schedules：content 写成 `activity:<id>:<stage>`，
 * Scheduler 每 30 秒扫到就交给这里发，发完即停用（kind=at）。
 */

export const ACTIVITY_PREFIX = 'activity';
export const DEFAULT_REMIND = [30, 5];
/** 活动没填结束时间时，按开始后 2 小时估算。 */
export const DEFAULT_DURATION = 2 * 3600_000;

export function isActivitySchedule(content: string): boolean {
  return String(content ?? '').startsWith(`${ACTIVITY_PREFIX}:`);
}
