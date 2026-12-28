import { DAY_MS, localParts, parseRemindMinutes, zoned } from '../../timeutil';
import { DEFAULT_DURATION, DEFAULT_REMIND } from './constants';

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
