import type { Router, RichCommandResult } from '../router';
import type {
  BotDatabase, ActivityRow, ActivityStatus, ActivitySignupStatus, ActivityStats, ScheduleRow,
} from '../db';
import type { QQBot } from '../bot';
import type { ButtonSpec } from '../messages';
import type { MessageContext, OutgoingMessage, Scene } from '../types';
import { withKeyboard } from '../messages';
import { resolveSceneTarget } from '../target';
import { DAY_MS, formatLocal, humanTime, localParts, parseLocal, parseRemindMinutes, relativeTime, toMysqlDate, zoned } from '../timeutil';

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

// ---------- 时间解析 ----------

/**
 * 解析活动时间，支持：
 *   2026-12-12 20:00 / 12-12 20:00 / 今天 20:00 / 明晚 8:00 / 20:00 / +90
 * 单写日期不写时间默认 20:00；只写时分则今天该点，过了就明天。
 */
export function parseActivityTime(text: string, from = Date.now()): number | null {
  const raw = String(text ?? '').trim().replace(/：/g, ':').replace(/\s+/g, ' ');
  if (!raw) return null;

  // 相对现在：+30 / +90m / +2h
  const rel = /^\+\s*(\d{1,5})\s*(m|分|分钟|min|h|时|小时|hour)?$/i.exec(raw);
  if (rel) {
    const amount = Number(rel[1]);
    const unit = (rel[2] ?? 'm').toLowerCase();
    const ms = ['h', '时', '小时', 'hour'].includes(unit) ? amount * 3_600_000 : amount * 60_000;
    return from + ms;
  }

  let year = 0;
  let month = 0;
  let day = 0;
  let rest = raw;
  let hasYear = false;
  const base = localParts(from);

  const full = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?:\s*(.*))?$/.exec(raw);
  const short = full ? null : /^(\d{1,2})[-/.](\d{1,2})(?:\s*(.*))?$/.exec(raw);
  const word = full || short ? null : /^(今天|今晚|明天|明晚|后天)(?:\s*(.*))?$/.exec(raw);

  if (full) {
    year = Number(full[1]);
    month = Number(full[2]);
    day = Number(full[3]);
    rest = (full[4] ?? '').trim();
    hasYear = true;
  } else if (short) {
    year = base.year;
    month = Number(short[1]);
    day = Number(short[2]);
    rest = (short[3] ?? '').trim();
    // 只写月日时，日期已过去一天以上就当作明年
    if (zoned(year, month, day, 23, 59) < from - DAY_MS) year += 1;
  } else if (word) {
    const offset = word[1]!.startsWith('今') ? 0 : word[1]!.startsWith('明') ? 1 : 2;
    const target = new Date(from + 8 * 3600_000 + offset * DAY_MS);
    year = target.getUTCFullYear();
    month = target.getUTCMonth() + 1;
    day = target.getUTCDate();
    rest = (word[2] ?? '').trim();
  } else {
    // 只写了时分
    const only = /^(\d{1,2}):(\d{2})$/.exec(raw);
    if (!only) return null;
    if (Number(only[1]) > 23 || Number(only[2]) > 59) return null;
    const at = zoned(base.year, base.month, base.day, Number(only[1]), Number(only[2]));
    return at <= from ? at + DAY_MS : at;
  }

  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const clock = /(\d{1,2}):(\d{2})/.exec(rest);
  const hour = clock ? Number(clock[1]) : 20;
  const minute = clock ? Number(clock[2]) : 0;
  if (hour > 23 || minute > 59) return null;

  const at = zoned(year, month, day, hour, minute);
  // 没写年份且时间已过去：当作明年的同一天
  return !hasYear && at < from - 3_600_000 ? zoned(year + 1, month, day, hour, minute) : at;
}

/** 解析「开始 ~ 结束」；结束只写时分时按同一天/次日推算。 */
export function parseActivityRange(text: string, from = Date.now()): { start: number; end: number } | null {
  const [startText = '', endText = ''] = String(text ?? '').split(/[~～至到]/).map((item) => item.trim());
  const start = parseActivityTime(startText, from);
  if (!start) return null;
  if (!endText) return { start, end: start + DEFAULT_DURATION };

  const only = /^(\d{1,2}):(\d{2})$/.exec(endText);
  if (only) {
    const parts = localParts(start);
    const end = zoned(parts.year, parts.month, parts.day, Number(only[1]), Number(only[2]));
    return { start, end: end > start ? end : end + DAY_MS };
  }
  const end = parseActivityTime(endText, start);
  return { start, end: end && end > start ? end : start + DEFAULT_DURATION };
}

export interface ActivityDraft {
  title: string;
  startAt: number;
  endAt: number;
  signupUntil: number;
  capacity: number;
  description: string;
  remindBefore: number[];
  /** 通知里带 @全体成员 */
  mentionAll: boolean;
}

export type DraftResult = { ok: true; draft: ActivityDraft } | { ok: false; message: string };

/** QQ 群 markdown 的 @全体成员 标签；纯文本降级发不出去，只能靠 Markdown。 */
export const AT_EVERYONE_TAG = '<qqbot-at-everyone />';

/** 把正文里的 `@全体` / `@全体成员` 抠掉，返回是否要求 @全体。 */
export function extractMentionAll(raw: string): { text: string; mentionAll: boolean } {
  let mentionAll = false;
  const text = String(raw ?? '').replace(/[@＠]\s*全体(?:成员)?|全体成员/g, () => {
    mentionAll = true;
    return ' ';
  });
  return { text, mentionAll };
}

const TIME_SPAN_RE = new RegExp(
  '(?:(?:\\d{4}[-/.]\\d{1,2}[-/.]\\d{1,2}|\\d{1,2}[-/.]\\d{1,2}|今天|今晚|明天|明晚|后天)\\s*)?'
  + '\\d{1,2}[:：]\\d{2}(?:\\s*[~～至到]\\s*(?:\\d{1,2}[:：]\\d{2}|(?:\\d{4}[-/.])?\\d{1,2}[-/.]\\d{1,2}\\s*\\d{1,2}[:：]\\d{2}))?'
  + '|\\+\\s*\\d{1,5}\\s*(?:m|分|分钟|min|h|时|小时|hour)?',
  'i',
);

/**
 * 发起活动的参数：
 *   `标题 | 12-12 20:00~22:00 | 20 | 说明 | 提醒:60,10`
 * 不写竖线也行：`标题 12-12 20:00 20 说明`（时间后面第一个纯数字当名额）。
 */
export function parseActivityDraft(raw: string, from = Date.now()): DraftResult {
  const { text: source, mentionAll } = extractMentionAll(raw);
  let parts = source
    .split(/[|\n｜]/)
    .map((item) => item.trim())
    .filter(Boolean);
  if (parts.length === 0) return { ok: false, message: '格式：/活动发起 标题 | 时间 | 名额 | 说明' };

  let remind = DEFAULT_REMIND;
  parts = parts.filter((part) => {
    const hit = /^(?:提醒|提前)[:：]\s*(.+)$/.exec(part);
    if (!hit) return true;
    const values = parseRemindMinutes(hit[1]!);
    if (values.length > 0) remind = values;
    return false;
  });

  let title = '';
  let timeText = '';
  let capacityText = '';
  let description = '';

  if (parts.length >= 2 && (TIME_SPAN_RE.test(parts[1]!) || /^\d{1,2}[:：]\d{2}/.test(parts[1]!))) {
    title = parts[0]!;
    timeText = parts[1]!;
    const third = parts[2] ?? '';
    if (/^(?:\d{1,4}|不限|无)$/.test(third)) {
      capacityText = third;
      description = parts.slice(3).join(' ');
    } else {
      description = parts.slice(2).join(' ');
    }
  } else {
    // 没有竖线：在原文里找时间片段，前面是标题，后面第一个纯数字是名额
    const single = parts.join(' ');
    const match = TIME_SPAN_RE.exec(single);
    if (!match) {
      return { ok: false, message: '没识别出时间。格式：/活动发起 标题 | 12-12 20:00 | 20 | 说明' };
    }
    title = single.slice(0, match.index).trim();
    timeText = match[0].trim();
    const after = single.slice(match.index + match[0].length).trim().split(/\s+/).filter(Boolean);
    if (after[0] && /^(?:\d{1,4}|不限|无)$/.test(after[0])) {
      capacityText = after[0];
      description = after.slice(1).join(' ');
    } else {
      description = after.join(' ');
    }
  }

  if (!title) return { ok: false, message: '活动得有个标题，例如：/活动发起 周六副本团 | 12-12 20:00' };
  if (title.length > 30) title = title.slice(0, 30);

  const range = parseActivityRange(timeText, from);
  if (!range) return { ok: false, message: `时间「${timeText}」看不懂，试试 12-12 20:00 或 明天 20:00` };

  const capacity = /^\d{1,4}$/.test(capacityText)
    ? Math.min(10_000, Number(capacityText))
    : 0;

  return {
    ok: true,
    draft: {
      title,
      startAt: range.start,
      endAt: range.end,
      signupUntil: range.start,
      capacity,
      description: description.slice(0, 500),
      remindBefore: remind.length > 0 ? remind : [...DEFAULT_REMIND],
      mentionAll,
    },
  };
}

// ---------- 文案 ----------

export const ACTIVITY_STATUS_LABEL: Record<ActivityStatus, string> = {
  open: '报名中',
  closed: '报名截止',
  ongoing: '进行中',
  finished: '已结束',
  canceled: '已取消',
};

const STATUS_ICON: Record<ActivityStatus, string> = {
  open: '🟢',
  closed: '🟡',
  ongoing: '🎬',
  finished: '🏁',
  canceled: '⚪',
};

const SIGNUP_LABEL: Record<ActivitySignupStatus, string> = {
  signed: '已报名',
  waitlist: '候补',
  present: '已签到',
  absent: '缺席',
  canceled: '已取消',
};

function startOf(activity: ActivityRow): number {
  return parseLocal(activity.startAt) ?? Date.now();
}

function endOf(activity: ActivityRow): number {
  return parseLocal(activity.endAt) || startOf(activity) + DEFAULT_DURATION;
}

function capacityText(activity: ActivityRow, signed: number): string {
  return activity.capacity > 0 ? `${signed}/${activity.capacity}` : `${signed} 人`;
}

/** 活动正文：标题 / 状态 / 时间 / 名额 / 提醒 / 说明，markdown 与纯文本各一份。 */
export interface ActivityMessage {
  markdown: string;
  plain: string;
  title: string;
}

export interface ActivityMessageOptions {
  /** 提醒阶段：signup / before:N / start / end，决定标题图标 */
  stage?: string;
  /** 额外公告内容（/活动通知） */
  notice?: string;
  /** 是否 @全体成员；不给就按活动配置（只在发起通知和「开始」提醒时 @） */
  mentionAll?: boolean;
}

/** 通知卡片时间行显隐：3 位依次对应 🕗 开始 / 🏁 结束 / ⏳ 截止，缺省 '111' 全显示。 */
export function normalizeShowDetail(value: unknown): string {
  const text = String(value ?? '').trim();
  return /^[01]{3}$/.test(text) ? text : '111';
}

/** 把后台/群内配置解析成 3 位显隐码；无法识别时返回 null。 */
export function parseShowDetail(value: unknown): string | null {
  if (value == null) return null;
  if (typeof value === 'object' && !Array.isArray(value)) {
    const obj = value as Record<string, unknown>;
    if ('showStart' in obj || 'showEnd' in obj || 'showSignup' in obj) {
      return [obj.showStart, obj.showEnd, obj.showSignup].map((flag) => (flag ? '1' : '0')).join('');
    }
    return null;
  }
  const text = Array.isArray(value) ? value.map(String).join(',') : String(value).trim();
  if (/^[01]{3}$/.test(text)) return text;
  if (/^(全部|全显|all)$/i.test(text)) return '111';
  if (/^(无|隐藏|none)$/i.test(text)) return '000';
  if (!/开始|结束|截止|start|end|signup/i.test(text)) return null;
  return [/开始|start/i, /结束|end/i, /截止|signup/i].map((re) => (re.test(text) ? '1' : '0')).join('');
}

export function activityMessage(
  activity: ActivityRow,
  stats: ActivityStats | null,
  options: ActivityMessageOptions = {},
): ActivityMessage {
  const { stage, notice } = options;
  const atAll = options.mentionAll !== undefined
    ? options.mentionAll
    : Boolean(activity.mentionAll) && (!stage || stage === 'start');
  const start = startOf(activity);
  const end = endOf(activity);
  const signup = parseLocal(activity.signupUntil) || start;
  const remind = parseRemindMinutes(activity.remindBefore);
  const signed = stats?.signed ?? 0;
  const waitlist = stats?.waitlist ?? 0;

  const icon = stage === 'start'
    ? '🎬'
    : stage === 'end'
      ? '🏁'
      : stage === 'signup' || stage?.startsWith('before:')
        ? '⏰'
        : '🎉';

  const headline = stage === 'start'
    ? '活动开始啦'
    : stage === 'end'
      ? '活动已结束'
      : stage === 'signup'
        ? '报名即将截止'
        : stage?.startsWith('before:')
          ? `还有 ${stage.slice(7)} 分钟开始`
          : '';

  const statusLine = [
    `${STATUS_ICON[activity.status]} ${ACTIVITY_STATUS_LABEL[activity.status]}`,
    `已报名 ${capacityText(activity, signed)}`,
    waitlist > 0 ? `候补 ${waitlist}` : '',
    activity.status === 'ongoing' ? `已到场 ${stats?.present ?? 0}` : '',
    activity.mentionAll ? '📣 通知会 @全体' : '',
  ].filter(Boolean).join(' · ');

  const show = normalizeShowDetail(activity.showDetail);
  const detail: string[] = [];
  if (show[0] === '1') detail.push(`**🕗 开始**　${humanTime(start)}`);
  if (show[1] === '1') detail.push(`**🏁 结束**　${humanTime(end)}`);
  if (show[2] === '1' && activity.status !== 'ongoing') detail.push(`**⏳ 截止**　${humanTime(signup)}`);
  if (remind.length > 0) detail.push(`**🔔 提醒**　开始前 ${remind.join(' / ')} 分钟`);

  const md: string[] = [];
  // @全体成员 只能写在 markdown 里，纯文本降级时不会真的 at
  if (atAll) md.push(AT_EVERYONE_TAG);
  md.push(`# ${icon} ${activity.title}`);
  if (headline) md.push('', `**${headline}**`);
  md.push('', `> ${statusLine}`);
  if (notice) md.push('', notice);
  if (activity.description) md.push('', activity.description);
  md.push('', ...detail, '', '---', '', '> 点下面的按钮报名 / 看名单，到场记得签到 ✅');

  const plain: string[] = [`${icon} ${activity.title}`];
  if (headline) plain.push(headline);
  plain.push(statusLine);
  if (notice) plain.push(notice);
  if (activity.description) plain.push(activity.description);
  plain.push(
    show[0] === '1' ? `开始：${humanTime(start)}` : '',
    show[1] === '1' ? `结束：${humanTime(end)}` : '',
    show[2] === '1' ? `截止：${humanTime(signup)}` : '',
    remind.length > 0 ? `提醒：开始前 ${remind.join(' / ')} 分钟` : '',
    '',
    '点按钮报名 / 看名单，到场记得签到',
  );

  return {
    markdown: md.filter((line, i) => !(line === '' && md[i - 1] === '')).join('\n'),
    plain: plain.filter(Boolean).join('\n'),
    title: activity.title,
  };
}

/** 网页式按钮：报名 / 退报名 / 签到 / 名单 + 管理员四件套。 */
export function activityButtons(activity: ActivityRow): ButtonSpec[][] {
  const id = activity.id;
  const spec = (key: string, label: string, command: string, style: 0 | 1 | 3 | 4): ButtonSpec => ({
    id: `${key}_${id}`,
    label,
    actionType: 2,
    data: `/${command} ${id}`,
    enter: true,
    reply: true,
    style,
  });
  return [
    [
      spec('join', '🎟报名', '报名', 1),
      spec('quit', '🚪退报', '退报名', 4),
      spec('check', '✅签到', '活动签到', 1),
      spec('list', '📋名单', '名单', 4),
    ],
    [
      spec('notice', '📣通知', '活动通知', 4),
      spec('remind', '⏰提醒', '活动提醒', 4),
      spec('finish', '🏁结束', '活动结束', 4),
      spec('cancel', '🚫取消', '活动取消', 4),
    ],
  ];
}

export function activityResult(
  activity: ActivityRow,
  stats: ActivityStats | null,
  options: ActivityMessageOptions = {},
): RichCommandResult {
  const message = activityMessage(activity, stats, options);
  return { markdown: message.markdown, plain: message.plain, buttons: activityButtons(activity) };
}

// ---------- 模板 ----------

/** 内置模板：不落库，任何群拿来就能用。 */
export interface ActivityTemplatePreset {
  key: string;
  icon: string;
  name: string;
  title: string;
  description: string;
  durationMin: number;
  capacity: number;
  remindBefore: number[];
  mentionAll: boolean;
}

export const BUILTIN_TEMPLATES: ActivityTemplatePreset[] = [
  {
    key: 'dungeon', icon: '⚔️', name: '副本团', title: '副本团',
    description: '带上装备和药水，集合点在群里说一声，别空手来。',
    durationMin: 120, capacity: 20, remindBefore: [60, 15, 5], mentionAll: false,
  },
  {
    key: 'pvp', icon: '🏆', name: '周末比赛', title: '周末 PVP 比赛',
    description: '单败淘汰，冠军拿积分，报名了别鸽。',
    durationMin: 150, capacity: 32, remindBefore: [120, 30, 5], mentionAll: true,
  },
  {
    key: 'movie', icon: '🎬', name: '观影会', title: '群观影会',
    description: '晚八点开播，片单群里投票定，来就带点零食。',
    durationMin: 150, capacity: 0, remindBefore: [60, 10], mentionAll: false,
  },
  {
    key: 'voice', icon: '🎙', name: '语音开黑', title: '语音开黑',
    description: '语音房集合，随便打两把，缺人就在群里喊。',
    durationMin: 120, capacity: 0, remindBefore: [30, 5], mentionAll: false,
  },
  {
    key: 'build', icon: '🏗', name: '建筑活动', title: '集体建筑活动',
    description: '统一风格，先对齐方案再动手，别乱拆别人房子。',
    durationMin: 180, capacity: 0, remindBefore: [60, 15], mentionAll: false,
  },
  {
    key: 'meeting', icon: '📢', name: '群务会', title: '群务讨论会',
    description: '议题提前发群里，会上逐条过，有意见现在提。',
    durationMin: 60, capacity: 0, remindBefore: [60, 10], mentionAll: true,
  },
];

/** 模板默认时间：今天 20:00；过了或者不足 30 分钟准备，就顺到明天 20:00。 */
export function defaultTemplateStart(from = Date.now()): number {
  const parts = localParts(from);
  const today = zoned(parts.year, parts.month, parts.day, 20, 0);
  return today >= from + 30 * 60_000 ? today : today + DAY_MS;
}

/** 按名字（或 key）找内置模板，大小写不敏感。 */
export function findBuiltinTemplate(key: string): ActivityTemplatePreset | null {
  const text = String(key ?? '').trim().toLowerCase();
  if (!text) return null;
  return BUILTIN_TEMPLATES.find((item) => item.name.toLowerCase() === text || item.key === text) ?? null;
}

/** 模板列表里的一行摘要。 */
export function templateSummary(
  item: Pick<ActivityTemplatePreset, 'durationMin' | 'capacity' | 'remindBefore' | 'mentionAll'>,
): string {
  const remind = item.remindBefore.length > 0 ? `提前 ${item.remindBefore.join('/')} 分` : '不提前提醒';
  return [
    `${item.durationMin} 分钟`,
    item.capacity > 0 ? `${item.capacity} 人` : '不限人数',
    remind,
    item.mentionAll ? '@全体' : '',
  ].filter(Boolean).join(' · ');
}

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

// ---------- 命令 ----------

async function pickActivity(
  db: BotDatabase,
  ctx: MessageContext,
  token?: string,
): Promise<{ activity?: ActivityRow; error?: string }> {
  const id = Number(String(token ?? '').replace(/^#/, '').trim());
  if (Number.isInteger(id) && id > 0) {
    const row = await db.getGroupActivity(id, ctx.targetOpenid);
    return row ? { activity: row } : { error: `没找到活动 #${id}（只认本群的）` };
  }
  const latest = await db.getLatestActivity(ctx.targetOpenid);
  return latest ? { activity: latest } : { error: '本群还没有报名中/进行中的活动，先用 /活动发起 开一场' };
}

function usage(): string {
  return [
    '活动用法：',
    '/活动                          看本群活动',
    '/活动发起 标题 | 12-12 20:00 | 20 | 说明',
    '/报名 [编号] [备注]            报名（编号可省，自动认最新活动）',
    '/退报名 [编号]                 退出报名，候补自动补位',
    '/名单 [编号] [页码]            报名 / 签到名单',
    '/活动签到 [编号] [@人]         到场签到（管理员可代签）',
    '/活动统计 [编号]               出勤统计（不带编号看历史）',
    '/活动模板                      内置模板 + 本群模板，点按钮一键开',
    '/活动模板用 副本团 [时间]      用模板发起（默认今天/明天 20:00）',
    '/活动模板存 名字 [编号]        把这场活动存成模板',
    '管理员：/活动通知 /活动提醒 /活动改（含 显示 开始,结束,截止）/活动结束 /活动取消 /活动模板删',
    '',
    '时间写法：12-12 20:00、今天 20:00、明晚 8:00、+90（分钟后）',
    '提醒：/活动发起 标题 | 时间 | 名额 | 说明 | 提醒:60,10',
    '@全体成员：任意位置写 @全体，发起和「开始」提醒会 at 所有人',
  ].join('\n');
}

function alreadyDone(activity: ActivityRow): string | null {
  if (activity.status === 'canceled') return '这个活动已经取消了';
  if (activity.status === 'finished') return '这个活动已经结束了';
  return null;
}

export function registerActivityCommands(router: Router, db: BotDatabase): void {
  router.register({
    name: '活动',
    aliases: ['活动列表', 'events'],
    description: '看本群活动列表：/活动',
    cooldownMs: 800,
    handler: async ({ ctx }) => {
      const rows = await db.listActivities(ctx.targetOpenid, [], 12);
      if (rows.length === 0) {
        return '本群还没有活动。\n用 /活动发起 标题 | 时间 | 名额 | 说明 开一场，例如：\n/活动发起 周六副本团 | 12-12 20:00 | 20 | 带钻石剑';
      }
      const counts = new Map<ActivityStatus, number>();
      const lines: string[] = [];
      for (const row of rows) {
        const stats = await db.activityStats(row);
        counts.set(row.status, (counts.get(row.status) ?? 0) + 1);
        const when = humanTime(startOf(row));
        const flag = row.status === 'canceled' ? '~' : '';
        lines.push(
          `${flag}${STATUS_ICON[row.status]} #${row.id} **${row.title}** \`${when}\` `
          + `\`报名 ${capacityText(row, stats.signed)}${stats.waitlist ? ` +${stats.waitlist} 候补` : ''}\``,
        );
      }
      const summary = (['open', 'closed', 'ongoing', 'finished'] as ActivityStatus[])
        .filter((status) => counts.has(status))
        .map((status) => `${ACTIVITY_STATUS_LABEL[status]} ${counts.get(status)}`)
        .join(' · ');
      const latest = rows.find((row) => row.status === 'open' || row.status === 'ongoing' || row.status === 'closed');
      const buttons: ButtonSpec[][] = [];
      if (latest) {
        buttons.push([
          { id: 'list_join', label: '🎟报名', actionType: 2, data: `/报名 ${latest.id}`, enter: true, reply: true, style: 1 },
          { id: 'list_detail', label: '📋名单', actionType: 2, data: `/名单 ${latest.id}`, enter: true, reply: true, style: 4 },
          { id: 'list_stat', label: '📊统计', actionType: 2, data: `/活动统计 ${latest.id}`, enter: true, reply: true, style: 4 },
        ]);
      }
      buttons.push([
        { id: 'list_new', label: '➕发起', actionType: 2, data: '/活动发起 ', enter: true, reply: true, style: 1 },
      ]);
      return {
        markdown: ['# 📅 本群活动', '', `> ${summary || '暂无'}`, '', ...lines, '', '---', '', '> 点按钮报名 / 看名单 / 发起新活动 👇'].join('\n'),
        plain: ['本群活动', summary, ...lines.map((line) => line.replace(/[*`#]/g, '')), '', '点按钮报名 / 看名单 / 发起新活动'].join('\n'),
        buttons,
      };
    },
  });

  router.register({
    name: '活动发起',
    aliases: ['发起活动', 'events-new'],
    description: '发起活动：/活动发起 标题 | 12-12 20:00 | 20 | 说明（管理员，自动群发通知并排提醒）',
    adminOnly: true,
    cooldownMs: 1500,
    handler: async ({ ctx, rawArgs }) => {
      if (ctx.scene !== 'group') return '活动只能在群里发起';
      const parsed = parseActivityDraft(rawArgs);
      if (!parsed.ok) return `${parsed.message}\n\n${usage()}`;
      const { draft } = parsed;
      if (draft.startAt <= Date.now() + 60_000) return '开始时间至少要比现在晚 1 分钟，改一下时间再来';

      const activity = await db.createActivity({
        groupOpenid: ctx.targetOpenid,
        title: draft.title,
        description: draft.description,
        startAt: toMysqlDate(draft.startAt),
        endAt: toMysqlDate(draft.endAt),
        signupUntil: toMysqlDate(draft.signupUntil),
        capacity: draft.capacity,
        remindBefore: draft.remindBefore.join(','),
        mentionAll: draft.mentionAll ? 1 : 0,
        createdBy: ctx.userOpenid,
      });
      await scheduleActivityReminders(db, activity);
      await db.bumpActivityNotify(activity.id);
      const stats = await db.activityStats(activity);
      const plan = planActivityReminders(activity);
      const next = plan[0];
      return {
        ...activityResult(activity, stats, {
          notice: `> 由 ${ctx.authorName || '管理员'} 发起 · 活动 #${activity.id}`
            + (draft.mentionAll ? ' · 已 @全体成员' : '')
            + (next ? ` · 最近一次提醒 ${humanTime(next.at)}（${next.label}）` : ''),
        }),
      };
    },
  });

  router.register({
    name: '报名',
    aliases: ['join'],
    description: '报名活动：/报名 [编号] [备注]（编号可省，自动认最新活动）',
    cooldownMs: 800,
    handler: async ({ ctx, args }) => {
      if (ctx.scene !== 'group') return '活动报名在群里用，私聊报名管理员看不到';
      const token = args[0] && /^#?\d+$/.test(args[0]) ? args[0] : '';
      const note = (token ? args.slice(1) : args).join(' ').slice(0, 100);
      const { activity, error } = await pickActivity(db, ctx, token);
      if (!activity) return error!;
      const done = alreadyDone(activity);
      if (done) return done;

      const result = await db.signupActivity({
        activityId: activity.id,
        groupOpenid: activity.groupOpenid,
        openid: ctx.userOpenid,
        name: ctx.authorName || ctx.userOpenid.slice(0, 8),
        note,
      });
      const stats = await db.activityStats(activity);
      return [
        result.ok ? `✅ ${result.message}` : `❌ ${result.message}`,
        `活动 #${activity.id}「${activity.title}」· ${humanTime(startOf(activity))} 开始 · 已报名 ${capacityText(activity, stats.signed)}`,
        '',
        '到场记得发 /活动签到，名单用 /名单 看。',
      ].join('\n');
    },
  });

  router.register({
    name: '退报名',
    aliases: ['quit', '取消报名'],
    description: '退出活动报名：/退报名 [编号]（候补会自动补位）',
    cooldownMs: 800,
    handler: async ({ ctx, rawArgs }) => {
      const { activity, error } = await pickActivity(db, ctx, rawArgs.trim());
      if (!activity) return error!;
      const result = await db.cancelActivitySignup(activity.id, ctx.userOpenid);
      if (!result.ok) return '你还没报名这个活动（或者已经退过了）';
      const stats = await db.activityStats(activity);
      const lines = [
        `已退出「${activity.title}」的报名，当前已报名 ${capacityText(activity, stats.signed)}${stats.waitlist ? `，候补 ${stats.waitlist}` : ''}`,
      ];
      if (result.promoted) {
        lines.push('', `🔼 候补「${result.promoted.name || result.promoted.openid.slice(0, 8)}」自动补进正选。`);
      }
      return lines.join('\n');
    },
  });

  router.register({
    name: '名单',
    aliases: ['报名名单'],
    description: '活动名单：/名单 [编号] [页码]（报名 / 候补 / 签到）',
    cooldownMs: 800,
    handler: async ({ ctx, args }) => {
      const token = args[0] && /^#?\d+$/.test(args[0]) ? args[0] : '';
      const pageArg = token ? args[1] : args[0];
      const page = Math.max(1, Number(pageArg ?? 1) || 1);
      const { activity, error } = await pickActivity(db, ctx, token);
      if (!activity) return error!;

      const rows = await db.listActivitySignups(activity.id, [], 1000);
      const active = rows.filter((row) => row.status !== 'canceled');
      const signed = active.filter((row) => row.status === 'signed' || row.status === 'present' || row.status === 'absent');
      const waitlist = active.filter((row) => row.status === 'waitlist');
      const present = active.filter((row) => row.status === 'present');

      const size = 20;
      const pages = Math.max(1, Math.ceil(active.length / size));
      const current = Math.min(page, pages);
      const slice = active.slice((current - 1) * size, current * size);

      const lines = slice.map((row, index) => {
        const no = (current - 1) * size + index + 1;
        const badge = row.status === 'present' ? '✅' : row.status === 'waitlist' ? '⏳' : row.status === 'absent' ? '❌' : '🎟';
        const note = row.note ? ` · ${row.note}` : '';
        return `${badge} ${no}. **${row.name || row.openid.slice(0, 8)}**${note}`;
      });
      const meta = [
        `已报名 ${capacityText(activity, signed.length)}`,
        `签到 ${present.length}`,
        waitlist.length ? `候补 ${waitlist.length}` : '',
        active.length > size ? `第 ${current}/${pages} 页` : '',
      ].filter(Boolean).join(' · ');
      const buttons: ButtonSpec[][] = [];
      if (pages > 1) {
        const nav: ButtonSpec[] = [];
        if (current > 1) nav.push({ id: 'list_prev', label: '‹上页', actionType: 2, data: `/名单 ${activity.id} ${current - 1}`, enter: true, reply: true, style: 3 });
        nav.push({ id: 'list_page', label: `${current}/${pages}`, actionType: 2, data: `/名单 ${activity.id} ${current}`, enter: true, reply: true, style: 0 });
        if (current < pages) nav.push({ id: 'list_next', label: '下页›', actionType: 2, data: `/名单 ${activity.id} ${current + 1}`, enter: true, reply: true, style: 3 });
        buttons.push(nav);
      }
      buttons.push([
        { id: 'list_join2', label: '🎟报名', actionType: 2, data: `/报名 ${activity.id}`, enter: true, reply: true, style: 1 },
        { id: 'list_check2', label: '✅签到', actionType: 2, data: `/活动签到 ${activity.id}`, enter: true, reply: true, style: 1 },
        { id: 'list_stat2', label: '📊统计', actionType: 2, data: `/活动统计 ${activity.id}`, enter: true, reply: true, style: 4 },
      ]);

      if (active.length === 0) {
        return `「${activity.title}」还没有人报名，点下面按钮抢第一个 🎟`;
      }
      return {
        markdown: [`# 📋 ${activity.title} · 名单`, '', `> ${meta}`, '', ...lines, '', '---', '', '> ✅ 已签到 · 🎟 已报名 · ⏳ 候补'].join('\n'),
        plain: [`${activity.title} · 名单`, meta, ...lines.map((line) => line.replace(/[*`#]/g, '')), '✅ 已签到 · 🎟 已报名 · ⏳ 候补'].join('\n'),
        buttons,
      };
    },
  });

  router.register({
    name: '活动签到',
    aliases: ['现场签到'],
    description: '到场签到：/活动签到 [编号] [@某人]（管理员可代签）',
    cooldownMs: 800,
    handler: async ({ ctx, bot, args }) => {
      const token = args[0] && /^#?\d+$/.test(args[0]) ? args[0] : '';
      const targetToken = token ? args.slice(1).join(' ') : args.join(' ');
      const { activity, error } = await pickActivity(db, ctx, token);
      if (!activity) return error!;
      if (activity.status === 'canceled') return '这个活动已经取消了';

      let openid = ctx.userOpenid;
      let label = ctx.authorName || '你';
      if (targetToken.trim()) {
        if (!bot.isAdmin(ctx)) return '只有管理员能帮别人签到';
        const target = await resolveSceneTarget(ctx, db, 'c2c', targetToken.trim());
        if (target.error || !target.openid) return target.error ?? '没找到要代签的人';
        openid = target.openid;
        label = target.label;
      }

      const existing = await db.getActivitySignup(activity.id, openid);
      if (!existing || existing.status === 'canceled') {
        return `${openid === ctx.userOpenid ? '你' : label}还没报名这个活动，先 /报名 ${activity.id} 再来签到`;
      }
      if (existing.status === 'present') return `${label}已经签到过了 ✅`;
      await db.setActivitySignupStatus(activity.id, openid, 'present');
      const stats = await db.activityStats(activity);
      const lines = [
        `✅ ${label} 签到成功`,
        `「${activity.title}」已到场 ${stats.present}/${stats.signed} 人`,
      ];
      if (existing.status === 'waitlist') lines.push('（你原本在候补，签到后直接转正）');
      return lines.join('\n');
    },
  });

  router.register({
    name: '活动统计',
    aliases: ['统计活动'],
    description: '活动出勤统计：/活动统计 [编号]（不带编号看最近历史）',
    cooldownMs: 1000,
    handler: async ({ ctx, rawArgs }) => {
      const token = rawArgs.trim();
      if (token) {
        const { activity, error } = await pickActivity(db, ctx, token);
        if (!activity) return error!;
        const stats = await db.activityStats(activity);
        const rows = await db.listActivitySignups(activity.id, [], 1000);
        const present = rows.filter((row) => row.status === 'present');
        const absent = rows.filter((row) => row.status === 'absent' || (row.status === 'signed' && activity.status === 'finished'));
        const waitlist = rows.filter((row) => row.status === 'waitlist');
        const lines = [
          `# 📊 ${activity.title}`,
          '',
          `> ${ACTIVITY_STATUS_LABEL[activity.status]} · ${humanTime(startOf(activity))}`,
          '',
          `**报名** ${stats.signed} 人${waitlist.length ? `（候补 ${waitlist.length}）` : ''}`,
          `**到场** ${stats.present} 人`,
          `**未到** ${absent.length} 人`,
          `**出勤率** ${(stats.rate * 100).toFixed(0)}%`,
          '',
          '---',
          '',
          `✅ 到场：${present.length ? present.map((row) => row.name || row.openid.slice(0, 8)).join('、') : '暂无'}`,
          absent.length ? `❌ 未到：${absent.map((row) => row.name || row.openid.slice(0, 8)).join('、')}` : '',
          waitlist.length ? `⏳ 候补：${waitlist.map((row) => row.name || row.openid.slice(0, 8)).join('、')}` : '',
        ].filter(Boolean);
        return {
          markdown: lines.join('\n'),
          plain: lines.map((line) => line.replace(/[*`#]/g, '')).join('\n'),
          buttons: [[
            { id: 'stat_one_list', label: '📋名单', actionType: 2, data: `/名单 ${activity.id}`, enter: true, reply: true, style: 1 },
            { id: 'stat_one_all', label: '📅活动', actionType: 2, data: '/活动', enter: true, reply: true, style: 4 },
          ]],
        };
      }

      const list = await db.listActivityStats(ctx.targetOpenid, 10);
      if (list.length === 0) return '本群还没有活动记录，用 /活动发起 开一场';
      const lines = list.map((item) => {
        const icon = STATUS_ICON[item.activity.status];
        const rate = item.signed > 0 ? `${(item.rate * 100).toFixed(0)}%` : '—';
        return `${icon} #${item.activity.id} **${item.activity.title}** \`${humanTime(startOf(item.activity)).slice(0, 11)}\` `
          + `\`报名 ${item.signed} · 到场 ${item.present} · ${rate}\``;
      });
      const totalSigned = list.reduce((sum, item) => sum + item.signed, 0);
      const totalPresent = list.reduce((sum, item) => sum + item.present, 0);
      const allRate = totalSigned > 0 ? `${((totalPresent / totalSigned) * 100).toFixed(0)}%` : '—';
      return {
        markdown: [
          '# 📊 活动统计 · 最近 10 场', '',
          `> 合计报名 ${totalSigned} · 到场 ${totalPresent} · 平均出勤率 ${allRate}`, '',
          ...lines, '', '---', '', '> /活动统计 编号 看单场明细',
        ].join('\n'),
        plain: [
          '活动统计 · 最近 10 场',
          `合计报名 ${totalSigned} · 到场 ${totalPresent} · 平均出勤率 ${allRate}`,
          ...lines.map((line) => line.replace(/[*`#]/g, '')),
        ].join('\n'),
        buttons: [[
          { id: 'stat_new', label: '➕发起', actionType: 2, data: '/活动发起 ', enter: true, reply: true, style: 1 },
          { id: 'stat_list', label: '📅活动', actionType: 2, data: '/活动', enter: true, reply: true, style: 4 },
        ]],
      };
    },
  });

  router.register({
    name: '活动通知',
    aliases: ['通知活动'],
    description: '手动群发活动通知：/活动通知 [编号] [公告内容]（管理员）',
    adminOnly: true,
    cooldownMs: 1500,
    handler: async ({ ctx, rawArgs }) => {
      const token = rawArgs.trim().split(/\s+/)[0] ?? '';
      const useToken = /^#?\d+$/.test(token) ? token : '';
      const rawNotice = (useToken ? rawArgs.trim().slice(token.length) : rawArgs).trim();
      // 公告里写 @全体 只对这一次生效，不改活动本身的配置
      const { text: notice, mentionAll: forceAt } = extractMentionAll(rawNotice);
      const { activity, error } = await pickActivity(db, ctx, useToken);
      if (!activity) return error!;
      const done = alreadyDone(activity);
      if (done) return done;
      const stats = await db.activityStats(activity);
      await db.bumpActivityNotify(activity.id);
      const body = notice.trim();
      return activityResult(activity, stats, {
        notice: body ? `**📣 公告**：${body}` : `> 由 ${ctx.authorName || '管理员'} 再通知一次`,
        mentionAll: forceAt ? true : undefined,
      });
    },
  });

  router.register({
    name: '活动提醒',
    aliases: ['提醒活动'],
    description: '设置提前提醒：/活动提醒 [编号] 60,30,10（分钟，0 表示只在开始时提醒）',
    adminOnly: true,
    cooldownMs: 1000,
    handler: async ({ ctx, args }) => {
      const token = args[0] && /^#?\d+$/.test(args[0]) ? args[0] : '';
      const spec = token ? args.slice(1).join(' ') : args.join(' ');
      const { activity, error } = await pickActivity(db, ctx, token);
      if (!activity) return error!;
      const done = alreadyDone(activity);
      if (done) return done;
      if (!spec.trim()) {
        const current = parseRemindMinutes(activity.remindBefore);
        return `当前提醒：开始前 ${current.join(' / ')} 分钟\n改法：/活动提醒 ${activity.id} 60,30,10`;
      }
      const minutes = parseRemindMinutes(spec);
      if (minutes.length === 0) return '提醒分钟数要写成数字，例如 /活动提醒 3 60,30,10';
      await db.updateActivity(activity.id, { remindBefore: minutes.join(',') });
      const fresh = await db.getActivity(activity.id);
      if (!fresh) return '活动读取失败';
      const count = await scheduleActivityReminders(db, fresh);
      const plan = planActivityReminders(fresh);
      return [
        `已设置提醒：开始前 ${minutes.join(' / ')} 分钟（共排了 ${count} 个提醒）`,
        plan.length ? `接下来：${plan.map((item) => `${humanTime(item.at)} ${item.label}`).join('；')}` : '当前没有未来可排的提醒',
      ].join('\n');
    },
  });

  router.register({
    name: '活动改',
    aliases: ['改活动'],
    description: '改活动：/活动改 [编号] 标题|时间|名额|说明|截止|显示 新值（管理员）',
    adminOnly: true,
    cooldownMs: 1000,
    handler: async ({ ctx, args }) => {
      const token = args[0] && /^#?\d+$/.test(args[0]) ? args[0] : '';
      const rest = (token ? args.slice(1) : args).join(' ');
      const { activity, error } = await pickActivity(db, ctx, token);
      if (!activity) return error!;
      const done = alreadyDone(activity);
      if (done) return done;
      const match = /^(标题|时间|名额|说明|截止|显示)\s*[:：]?\s*([\s\S]+)$/.exec(rest);
      if (!match) {
        return [
          '用法：/活动改 ' + activity.id + ' 时间 12-12 21:00',
          '可改：标题 / 时间 / 名额 / 说明 / 截止 / 显示（开始,结束,截止；全部 / 无 / 101）',
        ].join('\n');
      }
      const field = match[1]!;
      const value = match[2]!.trim();
      const patch: Parameters<BotDatabase['updateActivity']>[1] = {};
      let rebuilt = false;

      if (field === '标题') patch.title = value;
      else if (field === '说明') patch.description = value;
      else if (field === '名额') {
        if (!/^\d{1,4}$/.test(value)) return '名额写数字，0 表示不限';
        patch.capacity = Number(value);
      } else if (field === '时间') {
        const range = parseActivityRange(value);
        if (!range) return `时间「${value}」看不懂，试试 12-12 21:00 或 明天 20:00`;
        patch.startAt = toMysqlDate(range.start);
        patch.endAt = toMysqlDate(range.end);
        patch.signupUntil = toMysqlDate(range.start);
        rebuilt = true;
      } else if (field === '截止') {
        const at = value === '不限' ? 0 : parseActivityTime(value);
        if (at === null) return `截止时间「${value}」看不懂`;
        patch.signupUntil = at ? toMysqlDate(at) : '';
        rebuilt = true;
      } else if (field === '显示') {
        const flags = parseShowDetail(value);
        if (!flags) return '用法：/活动改 ' + activity.id + ' 显示 开始,结束,截止（也支持 全部 / 无 / 101）';
        patch.showDetail = flags;
      }

      await db.updateActivity(activity.id, patch);
      const fresh = await db.getActivity(activity.id);
      if (!fresh) return '改完读取失败，去后台看看吧';
      if (rebuilt) await scheduleActivityReminders(db, fresh);
      const stats = await db.activityStats(fresh);
      return activityResult(fresh, stats, { notice: `> 已更新${field}${rebuilt ? '，提醒时间也跟着重排了' : ''}` });
    },
  });

  router.register({
    name: '活动结束',
    aliases: ['结束活动'],
    description: '提前结束活动并出统计：/活动结束 [编号]（管理员）',
    adminOnly: true,
    cooldownMs: 1000,
    handler: async ({ ctx, rawArgs }) => {
      const { activity, error } = await pickActivity(db, ctx, rawArgs.trim());
      if (!activity) return error!;
      if (activity.status === 'finished') return '这个活动已经结束了';
      if (activity.status === 'canceled') return '这个活动已经取消了';
      await db.updateActivity(activity.id, { status: 'finished' });
      await clearActivitySchedules(db, activity.id);
      const fresh = await db.getActivity(activity.id);
      if (!fresh) return '结束失败，活动读取不到了';
      const stats = await db.activityStats(fresh);
      const rows = await db.listActivitySignups(fresh.id, ['signed', 'waitlist'], 1000);
      const lines = [
        `# 🏁 ${fresh.title} · 已结束`, '',
        `> 报名 ${stats.signed} · 到场 ${stats.present} · 出勤率 ${(stats.rate * 100).toFixed(0)}%`, '',
        rows.length
          ? `还没签到：${rows.map((row) => row.name || row.openid.slice(0, 8)).join('、')}\n（要记缺席用 /活动统计 ${fresh.id} 看明细）`
          : '所有人都签到啦，收工 🎉',
        '', '---', '', '> /活动统计 ' + fresh.id + ' 看完整名单',
      ];
      return {
        markdown: lines.join('\n'),
        plain: lines.map((line) => line.replace(/[*`#]/g, '')).join('\n'),
        buttons: [[
          { id: 'fin_stat', label: '📊统计', actionType: 2, data: `/活动统计 ${fresh.id}`, enter: true, reply: true, style: 1 },
          { id: 'fin_list', label: '📅活动', actionType: 2, data: '/活动', enter: true, reply: true, style: 4 },
        ]],
      };
    },
  });

  router.register({
    name: '活动取消',
    aliases: ['取消活动'],
    description: '取消活动：/活动取消 [编号] [原因]（管理员，通知已报名的人）',
    adminOnly: true,
    cooldownMs: 1000,
    handler: async ({ ctx, bot, args }) => {
      const token = args[0] && /^#?\d+$/.test(args[0]) ? args[0] : '';
      const reason = (token ? args.slice(1) : args).join(' ').trim();
      const { activity, error } = await pickActivity(db, ctx, token);
      if (!activity) return error!;
      if (activity.status === 'canceled') return '这个活动已经取消了';
      await db.updateActivity(activity.id, { status: 'canceled' });
      await clearActivitySchedules(db, activity.id);

      // 报名的人尽量私聊通知一声；拉不到就只在群里说
      const rows = await db.listActivitySignups(activity.id, ['signed', 'waitlist', 'present'], 200);
      let notified = 0;
      for (const row of rows) {
        try {
          await bot.sendTo('c2c', row.openid, {
            msg_type: 0,
            content: `活动「${activity.title}」（${humanTime(startOf(activity))}）已取消${reason ? `：${reason}` : ''}`,
          });
          notified += 1;
        } catch {
          // 私聊需要主动消息权限，发不出去就算了
        }
      }
      return [
        `🚫 活动 #${activity.id}「${activity.title}」已取消`,
        reason ? `原因：${reason}` : '',
        `已报名 ${rows.length} 人${notified ? `，其中 ${notified} 人已私聊通知` : '（私聊通知没发出去，建议群里再说一句）'}`,
      ].filter(Boolean).join('\n');
    },
  });

  router.register({
    name: '活动模板',
    aliases: ['活动预设', '模板列表'],
    description: '活动模板：/活动模板（内置 6 个 + 本群自存，点按钮一键复用）',
    cooldownMs: 800,
    handler: async ({ ctx }) => {
      const customs = await db.listActivityTemplates(ctx.targetOpenid, 30);
      const lines: string[] = [
        '# 🧩 活动模板',
        '',
        `> 内置 ${BUILTIN_TEMPLATES.length} 个 · 本群自存 ${customs.length} 个 · 点按钮直接开`,
        '',
        '**内置模板**',
      ];
      for (const item of BUILTIN_TEMPLATES) {
        lines.push(`${item.icon} **${item.name}**　${templateSummary(item)}`);
      }
      if (customs.length > 0) {
        lines.push('', '**本群自存**');
        for (const row of customs) {
          const summary = templateSummary({
            durationMin: row.durationMin,
            capacity: row.capacity,
            remindBefore: parseRemindMinutes(row.remindBefore),
            mentionAll: row.mentionAll === 1,
          });
          lines.push(`⭐ **${row.name}**　${row.title} · ${summary} · 用过 ${row.useCount} 次`);
        }
      } else {
        lines.push('', '> 想固定常用配置：/活动模板存 名字 [活动编号]（管理员）');
      }
      lines.push(
        '',
        '---',
        '',
        '> 一键开：点下面按钮，或用 /活动模板用 副本团 明天20:00',
        '> 不写时间默认今天 20:00（已过就明天 20:00）',
      );

      const flat = [
        ...BUILTIN_TEMPLATES.map((item) => ({ label: `${item.icon}${item.name}`, data: `/活动模板用 ${item.name}` })),
        ...customs.map((row) => ({ label: `⭐${row.name}`, data: `/活动模板用 ${row.name}` })),
      ].slice(0, 9);
      const buttons: ButtonSpec[][] = [];
      for (let i = 0; i < flat.length; i += 3) {
        buttons.push(flat.slice(i, i + 3).map((item, index) => ({
          id: `tpl_${i + index}`,
          label: item.label,
          actionType: 2 as const,
          data: item.data,
          enter: true,
          reply: true,
          style: ((i + index) % 2 === 0 ? 1 : 4) as 1 | 4,
        })));
      }
      return {
        markdown: lines.join('\n'),
        plain: lines.map((line) => line.replace(/[*`#]/g, '')).join('\n'),
        buttons,
      };
    },
  });

  router.register({
    name: '活动模板用',
    aliases: ['用模板', '一键活动'],
    description: '用模板一键发起：/活动模板用 <模板名|编号> [时间]（管理员，默认今天/明天 20:00）',
    adminOnly: true,
    cooldownMs: 1500,
    handler: async ({ ctx, args }) => {
      if (ctx.scene !== 'group') return '活动只能在群里发起';
      const key = (args[0] ?? '').trim();
      if (!key) return '用法：/活动模板用 副本团 [时间]\n先 /活动模板 看有哪些模板';
      const timeText = args.slice(1).join(' ').trim();

      const custom = await db.getActivityTemplate(ctx.targetOpenid, key);
      const preset = custom ? null : findBuiltinTemplate(key);
      if (!custom && !preset) return `没找到模板「${key}」，先 /活动模板 看看有哪些`;

      const start = timeText ? parseActivityTime(timeText) : defaultTemplateStart();
      if (!start) return `时间「${timeText}」看不懂，试试 明天 20:00 或 +90`;
      if (start <= Date.now() + 60_000) return '开始时间至少要比现在晚 1 分钟，改一下时间再来';

      const warnAt = (custom ? parseRemindMinutes(custom.remindBefore) : preset!.remindBefore.slice());
      const remind = warnAt.length > 0 ? warnAt : [...DEFAULT_REMIND];
      const durationMin = custom ? custom.durationMin : preset!.durationMin;
      const mentionAll = custom ? custom.mentionAll === 1 : preset!.mentionAll;
      const name = custom ? custom.name : preset!.name;
      const end = start + Math.max(15, durationMin) * 60_000;

      const activity = await db.createActivity({
        groupOpenid: ctx.targetOpenid,
        title: custom ? custom.title : preset!.title,
        description: custom ? custom.description : preset!.description,
        startAt: toMysqlDate(start),
        endAt: toMysqlDate(end),
        signupUntil: toMysqlDate(start),
        capacity: custom ? custom.capacity : preset!.capacity,
        remindBefore: remind.join(','),
        mentionAll: mentionAll ? 1 : 0,
        createdBy: ctx.userOpenid,
      });
      await scheduleActivityReminders(db, activity);
      await db.bumpActivityNotify(activity.id);
      if (custom) await db.bumpActivityTemplateUse(custom.id);

      const stats = await db.activityStats(activity);
      const next = planActivityReminders(activity)[0];
      return activityResult(activity, stats, {
        notice: `> 模板「${name}」一键发起 · 活动 #${activity.id}`
          + (mentionAll ? ' · 已 @全体成员' : '')
          + (next ? ` · 最近提醒 ${humanTime(next.at)}（${next.label}）` : ''),
      });
    },
  });

  router.register({
    name: '活动模板存',
    aliases: ['存模板'],
    description: '把活动存成模板：/活动模板存 <模板名> [活动编号]（管理员，不写编号用最近活动）',
    adminOnly: true,
    cooldownMs: 1000,
    handler: async ({ ctx, args }) => {
      const name = (args[0] ?? '').trim().replace(/\s+/g, '');
      if (!name) return '用法：/活动模板存 副本团 [活动编号]\n不写编号就拿最近那场活动存';
      if (name.length > 10) return '模板名短一点，10 个字以内';
      const token = args[1] && /^#?\d+$/.test(args[1]) ? args[1] : '';
      const { activity, error } = await pickActivity(db, ctx, token);
      if (!activity) return error!;

      const start = parseLocal(activity.startAt) ?? Date.now();
      const end = parseLocal(activity.endAt) || start + DEFAULT_DURATION;
      const durationMin = Math.max(15, Math.round((end - start) / 60_000));
      const row = await db.saveActivityTemplate({
        groupOpenid: ctx.targetOpenid,
        name,
        title: activity.title,
        description: activity.description,
        durationMin,
        capacity: activity.capacity,
        remindBefore: activity.remindBefore,
        mentionAll: activity.mentionAll ? 1 : 0,
        createdBy: ctx.userOpenid,
      });
      return [
        `✅ 已存为模板「${row.name}」（#${row.id}）`,
        `${row.title} · ${templateSummary({
          durationMin: row.durationMin,
          capacity: row.capacity,
          remindBefore: parseRemindMinutes(row.remindBefore),
          mentionAll: row.mentionAll === 1,
        })}`,
        `下次直接 /活动模板用 ${row.name}，时间默认今天/明天 20:00`,
      ].join('\n');
    },
  });

  router.register({
    name: '活动模板删',
    aliases: ['删模板'],
    description: '删本群的活动模板：/活动模板删 <模板名|编号>（管理员，内置模板删不掉）',
    adminOnly: true,
    cooldownMs: 1000,
    handler: async ({ ctx, args }) => {
      const key = (args[0] ?? '').trim();
      if (!key) return '用法：/活动模板删 副本团';
      const row = await db.getActivityTemplate(ctx.targetOpenid, key);
      if (!row) {
        return findBuiltinTemplate(key)
          ? '内置模板删不掉，只能删本群自己存的'
          : `本群没有叫「${key}」的模板，发 /活动模板 看看`;
      }
      const removed = await db.deleteActivityTemplate(row.id, ctx.targetOpenid);
      return removed > 0 ? `🗑 已删除模板「${row.name}」` : '删除失败，再试一次';
    },
  });
}
