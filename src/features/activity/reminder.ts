import type { BotDatabase, ActivityRow, ScheduleRow } from '../../db';
import type { QQBot } from '../../bot';
import type { ButtonSpec } from '../../messages';
import type { OutgoingMessage, Scene } from '../../types';
import { withKeyboard } from '../../messages';

import { DAY_MS, formatLocal, parseLocal, parseRemindMinutes, toMysqlDate } from '../../timeutil';
import { ACTIVITY_PREFIX, DEFAULT_DURATION } from './constants';
import { ActivityMessage, activityMessage, activityButtons, startOf, endOf } from './message';

// ---------- 定时提醒 ----------

export interface ActivityReminder {
  stage: string;
  at: number;
  label: string;
}

/**
 * 提醒计划：
 *   - 报名截止前 1 小时（有截止且还没到）
 *   - 开始前 N 分钟（remindBefore，默认 30 / 5）
 *   - 开始时刻
 *   - 结束时刻
 */
export function planActivityReminders(
  activity: Pick<ActivityRow, 'startAt' | 'endAt' | 'signupUntil' | 'remindBefore'>,
  from = Date.now(),
): ActivityReminder[] {
  const start = parseLocal(activity.startAt);
  if (!start) return [];
  const end = parseLocal(activity.endAt) || start + DEFAULT_DURATION;
  const signup = parseLocal(activity.signupUntil) || start;
  const plan: ActivityReminder[] = [];
  const seen = new Set<string>();

  const push = (stage: string, at: number, label: string): void => {
    if (seen.has(stage) || at <= from + 30_000) return;
    seen.add(stage);
    plan.push({ stage, at, label });
  };

  // 报名截止前 1 小时；截止时间本身晚于开始（活动开始还能报名）就不排，免得和「开始」撞车。
  const signupRemind = signup - 3_600_000;
  if (signupRemind < start - 60_000) push('signup', signupRemind, '报名截止前 1 小时');

  for (const minutes of parseRemindMinutes(activity.remindBefore)) {
    push(`before:${minutes}`, start - minutes * 60_000, `开始前 ${minutes} 分钟`);
  }
  push('start', start, '活动开始');
  push('end', end, '活动结束');
  return plan.sort((a, b) => a.at - b.at);
}

export async function clearActivitySchedules(db: BotDatabase, activityId: number): Promise<number> {
  const prefix = `${ACTIVITY_PREFIX}:${activityId}:`;
  const rows = await db.getSchedules(500);
  let removed = 0;
  for (const row of rows) {
    if (!row.content.startsWith(prefix)) continue;
    if (await db.deleteSchedule(row.id)) removed += 1;
  }
  return removed;
}

export async function scheduleActivityReminders(db: BotDatabase, activity: ActivityRow): Promise<number> {
  await clearActivitySchedules(db, activity.id);
  const plan = planActivityReminders(activity);
  for (const item of plan) {
    await db.addSchedule({
      scene: 'group',
      openid: activity.groupOpenid,
      kind: 'at',
      spec: formatLocal(item.at),
      content: `${ACTIVITY_PREFIX}:${activity.id}:${item.stage}`,
      enabled: true,
      nextRun: toMysqlDate(item.at),
      createdBy: activity.createdBy,
    });
  }
  return plan.length;
}

/** 主动发送：markdown + 按钮，失败退纯文本 + 按钮。 */
async function sendRich(
  bot: QQBot,
  scene: Scene,
  openid: string,
  message: ActivityMessage,
  buttons: ButtonSpec[][],
): Promise<'markdown' | 'plain'> {
  const rich: OutgoingMessage = withKeyboard(message.markdown, buttons, { markdown: true });
  try {
    await bot.sendTo(scene, openid, rich);
    return 'markdown';
  } catch {
    await bot.sendTo(scene, openid, withKeyboard(message.plain, buttons, { markdown: false }));
    return 'plain';
  }
}

/**
 * 定时提醒入口（Scheduler 调用）。
 * 活动已结束/取消、或者提醒迟到太久（服务刚重启）就跳过，免得半夜补发一堆。
 */
export async function sendActivityReminder(
  bot: QQBot,
  db: BotDatabase,
  row: ScheduleRow,
): Promise<'sent' | 'skip'> {
  const [, idText = '', ...rest] = row.content.split(':');
  const id = Number(idText);
  const stage = rest.join(':');
  const activity = await db.getActivity(id);
  if (!activity) return 'skip';
  if (activity.status === 'canceled' || activity.status === 'finished') return 'skip';

  const now = Date.now();
  const start = startOf(activity);
  const end = endOf(activity);
  if (stage === 'signup' && now > start) return 'skip';
  if (stage.startsWith('before:') && now > start + 5 * 60_000) return 'skip';
  if (stage === 'end' && now > end + DAY_MS) return 'skip';

  const stats = await db.activityStats(activity);
  const message = activityMessage(activity, stats, { stage });
  await sendRich(bot, row.scene, row.openid, message, activityButtons(activity));
  return 'sent';
}
