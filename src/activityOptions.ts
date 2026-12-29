/**
 * 活动报名选项（纯规则层，不碰数据库 / 不联网）：
 *   - 内置「参赛 / 旁观 / 评委」，可自由增删自定义选项；
 *   - 每个选项可单独启用/停用、是否占用名额（旁观/评委默认不占名额）；
 *   - 一个人报名时可同时勾选多个启用的选项（多选）。
 *
 * 存储：`bot_activities.signup_options` / `bot_activity_templates.signup_options`
 * 存 JSON 数组；`bot_activity_signups.options` 存逗号分隔的选项标签（空串 = 老数据，按「参赛」处理）。
 */
export interface SignupOption {
  id: string;
  label: string;
  enabled: boolean;
  /** 是否占用活动名额；false 的选项（旁观 / 评委等）不挤占正选名额 */
  countsCapacity: boolean;
}

/** 内置选项：稳定 id，方便老数据与模板兼容。 */
export const DEFAULT_SIGNUP_OPTIONS: SignupOption[] = [
  { id: 'player', label: '参赛', enabled: true, countsCapacity: true },
  { id: 'spectator', label: '旁观', enabled: false, countsCapacity: false },
  { id: 'judge', label: '评委', enabled: false, countsCapacity: false },
];

export const MAX_SIGNUP_OPTIONS = 12;
export const MAX_OPTION_LABEL_LENGTH = 12;

/** 部分常用别名，方便群内 /报名 时少打字。 */
const OPTION_ALIASES: Record<string, string> = {
  '参加': '参赛', '选手': '参赛', '打比赛': '参赛', 'player': '参赛',
  '观众': '旁观', '围观': '旁观', '看戏': '旁观', 'spectator': '旁观',
  '裁判': '评委', '评审': '评委', 'judge': '评委',
};

function cleanLabel(raw: unknown): string {
  return String(raw ?? '').trim().replace(/[，,、;；|/\\]/g, '').slice(0, MAX_OPTION_LABEL_LENGTH);
}

function enabledFrom(raw: unknown, fallback = true): boolean {
  if (raw === undefined) return fallback;
  if (typeof raw === 'boolean') return raw;
  if (typeof raw === 'number') return raw !== 0;
  return !/^(0|false|no|off|关|否)$/i.test(String(raw).trim());
}

/** 把任意输入（JSON 字符串 / 数组 / 逗号分隔标签）规范化成选项列表 + 可落库 JSON。 */
export function normalizeSignupOptions(raw: unknown): { options: SignupOption[]; json: string } {
  let input: unknown = raw;
  if (typeof raw === 'string') {
    const text = raw.trim();
    if (!text) return { options: DEFAULT_SIGNUP_OPTIONS.map((o) => ({ ...o })), json: JSON.stringify(DEFAULT_SIGNUP_OPTIONS) };
    if (text.startsWith('[')) {
      try { input = JSON.parse(text); } catch { input = text.split(/[,，、;；]/); }
    } else {
      input = text.split(/[,，、;；]/);
    }
  }
  const list: unknown[] = Array.isArray(input) ? input : [];

  const out: SignupOption[] = [];
  const seen = new Set<string>();
  for (let i = 0; i < list.length && out.length < MAX_SIGNUP_OPTIONS; i += 1) {
    const item = list[i];
    const obj: Record<string, unknown> = item && typeof item === 'object' && !Array.isArray(item)
      ? item as Record<string, unknown> : { label: item };
    const label = cleanLabel(obj.label ?? obj.name ?? obj.id);
    if (!label || seen.has(label)) continue;
    seen.add(label);
    const builtin = DEFAULT_SIGNUP_OPTIONS.find((o) => o.label === label || o.id === obj.id);
    const id = builtin ? builtin.id : (typeof obj.id === 'string' && /^[a-zA-Z0-9_-]{1,24}$/.test(obj.id) ? obj.id : `custom_${out.length + 1}`);
    out.push({
      id,
      label,
      enabled: enabledFrom(obj.enabled, builtin ? builtin.enabled : true),
      countsCapacity: obj.countsCapacity === undefined
        ? (builtin ? builtin.countsCapacity : true)
        : enabledFrom(obj.countsCapacity, true),
    });
  }
  // 老活动 / 没配置时给默认三项
  if (!out.length) return { options: DEFAULT_SIGNUP_OPTIONS.map((o) => ({ ...o })), json: JSON.stringify(DEFAULT_SIGNUP_OPTIONS) };
  // 至少保留一个启用项，避免活动无法报名
  if (!out.some((o) => o.enabled)) out[0]!.enabled = true;
  return { options: out, json: JSON.stringify(out) };
}

export function enabledOptions(options: SignupOption[]): SignupOption[] {
  return options.filter((o) => o.enabled);
}

export function optionLabelList(options: SignupOption[]): string[] {
  return enabledOptions(options).map((o) => o.label);
}

/** 解析群内 /报名 或后台传入的多选选项文本；返回 null 表示没匹配上任何启用选项。 */
export function parseSignupOptionText(
  text: string,
  options: SignupOption[],
): { labels: string[]; unknown: string[] } {
  const allowed = enabledOptions(options);
  const tokens = String(text ?? '').trim()
    .split(/[,，、;；|+\/\s]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  const labels: string[] = [];
  const unknown: string[] = [];
  for (const token of tokens) {
    const normalized = OPTION_ALIASES[token.toLowerCase()] ?? token;
    const matched = allowed.find((o) => o.label === normalized || o.label.toLowerCase() === token.toLowerCase() || o.id === token);
    if (!matched) unknown.push(token);
    else if (!labels.includes(matched.label)) labels.push(matched.label);
  }
  return { labels, unknown };
}

/** 老数据 options 为空 → 视为「参赛」（若启用），否则取第一个启用项。 */
export function signupOptionLabelsOf(options: string, activityOptions: SignupOption[]): string[] {
  const raw = String(options ?? '').trim();
  const allowed = enabledOptions(activityOptions);
  const valid = new Set(allowed.map((o) => o.label));
  if (!raw) {
    const first = allowed.find((o) => o.id === 'player') ?? allowed[0];
    return first ? [first.label] : [];
  }
  const parsed = raw.split(/[,，、;；|]+/).map((s) => s.trim()).filter((s) => valid.has(s));
  if (!parsed.length) {
    const first = allowed.find((o) => o.id === 'player') ?? allowed[0];
    return first ? [first.label] : [];
  }
  return [...new Set(parsed)];
}

/** 所选选项里只要有一个占名额，就按正常名额/候补规则处理；纯旁观/评委不占名额。 */
export function selectedCountsCapacity(labels: string[], activityOptions: SignupOption[]): boolean {
  if (!labels.length) return true;
  return labels.some((label) => {
    const opt = activityOptions.find((o) => o.label === label);
    return !opt || opt.countsCapacity !== false;
  });
}

/** 名单里各选项人数统计（一人可多选，所以合计可能大于报名人数）。 */
export function optionBreakdown(
  rows: Array<{ options?: string; status?: string }>,
  activityOptions: SignupOption[],
): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const opt of activityOptions) counts[opt.label] = 0;
  for (const row of rows) {
    if (row.status === 'canceled') continue;
    for (const label of signupOptionLabelsOf(row.options ?? '', activityOptions)) {
      counts[label] = (counts[label] ?? 0) + 1;
    }
  }
  return counts;
}
