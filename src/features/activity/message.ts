import type { RichCommandResult } from '../../router';
import type { ActivityRow, ActivityStatus, ActivitySignupStatus, ActivityStats } from '../../db';

import type { ButtonSpec } from '../../messages';

import { humanTime, parseLocal, parseRemindMinutes } from '../../timeutil';
import { DEFAULT_DURATION } from './constants';
import { AT_EVERYONE_TAG } from './parse';
import { enabledOptions, normalizeSignupOptions } from '../../activityOptions';

// ---------- 文案 ----------

export const ACTIVITY_STATUS_LABEL: Record<ActivityStatus, string> = {
  open: '报名中',
  closed: '报名截止',
  ongoing: '进行中',
  finished: '已结束',
  canceled: '已取消',
};

export const STATUS_ICON: Record<ActivityStatus, string> = {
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

export function startOf(activity: ActivityRow): number {
  return parseLocal(activity.startAt) ?? Date.now();
}

export function endOf(activity: ActivityRow): number {
  return parseLocal(activity.endAt) || startOf(activity) + DEFAULT_DURATION;
}

export function capacityText(activity: ActivityRow, signed: number): string {
  return activity.capacity > 0 ? `${signed}/${activity.capacity}` : `${signed} 人`;
}

/** 活动可用报名选项一行文案。 */
export function signupOptionsText(activity: ActivityRow): string {
  const enabled = enabledOptions(normalizeSignupOptions(activity.signupOptions?.trim() || '').options);
  return enabled.length ? enabled.map((o) => o.label).join(' / ') : '参赛';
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
  const optionLine = `**🎭 可报选项**　${signupOptionsText(activity)}（可多选，如 /报名 ${activity.id} 参赛 评委）`;
  const detail: string[] = [];
  if (show[0] === '1') detail.push(`**🕗 开始**　${humanTime(start)}`);
  if (show[1] === '1') detail.push(`**🏁 结束**　${humanTime(end)}`);
  if (show[2] === '1' && activity.status !== 'ongoing') detail.push(`**⏳ 截止**　${humanTime(signup)}`);
  if (remind.length > 0) detail.push(`**🔔 提醒**　开始前 ${remind.join(' / ')} 分钟`);
  if (enabledOptions(normalizeSignupOptions(activity.signupOptions?.trim() || '').options).length > 1) detail.push(optionLine);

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
    enabledOptions(normalizeSignupOptions(activity.signupOptions?.trim() || '').options).length > 1
      ? `可报选项：${signupOptionsText(activity)}（可多选，如 /报名 ${activity.id} 参赛 评委）` : '',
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
  const rows: ButtonSpec[][] = [
    [
      spec('join', '🎟报名', '报名', 1),
      spec('quit', '🚪退报', '退报名', 4),
      spec('check', '✅签到', '活动签到', 1),
      spec('list', '📋名单', '名单', 4),
    ],
  ];
  const options = enabledOptions(normalizeSignupOptions(activity.signupOptions?.trim() || '').options);
  if (options.length > 1) {
    const icons: Record<string, string> = { player: '🎟', spectator: '👀', judge: '⚖️' };
    rows.push(options.slice(0, 5).map((opt, i) => ({
      id: `opt_${opt.id}_${id}`,
      label: `${icons[opt.id] ?? '▫️'}${opt.label}`,
      actionType: 2,
      data: `/报名 ${id} ${opt.label}`,
      enter: true,
      reply: true,
      style: i === 0 ? 1 : 0,
    })));
  }
  rows.push([
    spec('notice', '📣通知', '活动通知', 4),
    spec('remind', '⏰提醒', '活动提醒', 4),
    spec('finish', '🏁结束', '活动结束', 4),
    spec('cancel', '🚫取消', '活动取消', 4),
  ]);
  return rows;
}

export function activityResult(
  activity: ActivityRow,
  stats: ActivityStats | null,
  options: ActivityMessageOptions = {},
): RichCommandResult {
  const message = activityMessage(activity, stats, options);
  return { markdown: message.markdown, plain: message.plain, buttons: activityButtons(activity) };
}

