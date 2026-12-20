/**
 * 新人入群欢迎（纯规则层：不碰数据库、不联网，方便单测）。
 *
 * 有人进群（GROUP_MEMBER_ADD）时发一张 Markdown 欢迎卡：
 *   标题 + @新人 欢迎语 + 规则提示 + 配图 + 入群时间 + 按钮（菜单 / 今日运势 / 猫咪指南 / 关闭入群提示）。
 *
 * 文案、配图、按钮开关、开启哪些群都在 `RuntimeSettings.welcome`（网页后台「群玩法 → 👋 新人欢迎」可改）。
 * 本文件只管「把配置 + 新人信息拼成消息」，发不发、发到哪由 `features/welcome.ts` 决定。
 */
import type { ButtonSpec } from './messages';

export interface WelcomeConfigLike {
  enabled?: boolean;
  /** 卡片标题（Markdown 的一级标题） */
  title?: string;
  /** 欢迎语：支持 {at}（@新人）{name}（新人昵称）{group}（群名）{time}（入群时间） */
  greeting?: string;
  /** 提示行：一行一条（如 群规 / 一句欢迎），可空 */
  notes?: string;
  /** 配图：空 = 不发图；https 外链 或 /welcome-card.png 这种本站路径（走媒体基址） */
  image?: string;
  /** 是否显示按钮（菜单 / 今日运势 / 猫咪指南 / 关闭入群提示） */
  buttons?: boolean;
  /** 在哪些群生效；空 = 所有群都生效 */
  groups?: string[];
}

export const DEFAULT_WELCOME_TITLE = '🎉 欢迎入群';
export const DEFAULT_WELCOME_GREETING = '{at} 欢迎加入本群～';
export const DEFAULT_WELCOME_NOTES = '🎉 欢迎加入本群\n💬 请遵守本群规则，玩得开心～';
/** 默认配图：本站 public/welcome-card.png（发消息时拼媒体基址） */
export const DEFAULT_WELCOME_IMAGE = '/welcome-card.png';
export const WELCOME_IMAGE_FILE = 'welcome-card.png';

/** 欢迎卡底部三个功能按钮（指令按钮：点一下把命令填进输入框并发送）。 */
export const WELCOME_ACTION_BUTTONS: ReadonlyArray<{ id: string; label: string; command: string }> = [
  { id: 'welcome_menu', label: '菜单', command: '/menu' },
  { id: 'welcome_fortune', label: '今日运势', command: '/运势' },
  { id: 'welcome_guide', label: '猫咪指南', command: '/玩法' },
];
/** 第四个按钮：关掉本群的新人欢迎（管理员命令）；标签用 4 字，QQ 按钮宽度超了会被截成省略号。 */
export const WELCOME_CLOSE_BUTTON = { id: 'welcome_close', label: '关闭提示', command: '/入群欢迎 关' } as const;

export interface WelcomeTextInput {
  /** 新人昵称（没有就「新朋友」） */
  name: string;
  /** 新人 OpenID（Markdown 里用 <qqbot-at-user> 真 @ 到人；没有就退回纯文本 @昵称） */
  openid?: string;
  /** 入群时间 'YYYY-MM-DD HH:mm'（东八区） */
  time: string;
  /** 群名（可空） */
  groupName?: string;
  /** 解析好的图片 URL（空串 = 不发图） */
  imageUrl?: string;
  config?: WelcomeConfigLike;
}

function textOf(input: WelcomeTextInput): {
  title: string; greeting: string; notes: string;
} {
  const title = String(input.config?.title ?? '').trim() || DEFAULT_WELCOME_TITLE;
  const greeting = String(input.config?.greeting ?? '').trim() || DEFAULT_WELCOME_GREETING;
  const notes = input.config?.notes === undefined
    ? DEFAULT_WELCOME_NOTES
    : String(input.config.notes ?? '').trim();
  return { title, greeting, notes };
}

/** 占位替换：{name} / {at} / {group} / {time}；markdown 下 {at} 用官方 @ 标签。 */
function fill(template: string, input: WelcomeTextInput, markdown: boolean): string {
  const name = input.name || '新朋友';
  const at = markdown && input.openid
    ? `<qqbot-at-user id="${String(input.openid).replace(/"/g, '')}" />`
    : `@${name}`;
  return template
    .replace(/\{at\}/g, at)
    .replace(/\{name\}/g, name)
    .replace(/\{group\}/g, input.groupName ?? '')
    .replace(/\{time\}/g, input.time);
}

/** 欢迎卡 Markdown 正文：标题 + 欢迎语 + 提示行 + 配图 + 入群时间 + 引导语。 */
export function buildWelcomeMarkdown(input: WelcomeTextInput): string {
  const { title, greeting, notes } = textOf(input);
  const lines: string[] = [`# ${title}`, '', fill(greeting, input, true)];
  if (notes) {
    lines.push('');
    for (const line of notes.split(/\r?\n/).map((item) => item.trim()).filter(Boolean).slice(0, 8)) {
      lines.push(line);
    }
  }
  if (input.imageUrl) lines.push('', `![${title} #640px #320px](${input.imageUrl})`);
  lines.push('', `🕒 ${input.time} 入群 · 发 \`/玩法\` 看全部玩法，点按钮出发 👇`);
  return lines.join('\n');
}

/** 纯文本降级版（没 Markdown 权限或发送失败时用）。 */
export function buildWelcomePlain(input: WelcomeTextInput): string {
  const { title, greeting, notes } = textOf(input);
  const lines: string[] = [title, fill(greeting, input, false)];
  if (notes) {
    for (const line of notes.split(/\r?\n/).map((item) => item.trim()).filter(Boolean).slice(0, 8)) lines.push(line);
  }
  lines.push(`🕒 ${input.time} 入群 · 发 /玩法 看全部玩法，发 /menu 看菜单`);
  return lines.join('\n');
}

/** 欢迎卡按钮：第一行三个功能，第二行「关闭入群提示」（配置 buttons=false 时返回空数组）。 */
export function buildWelcomeButtons(config?: WelcomeConfigLike): ButtonSpec[][] {
  if (config?.buttons === false) return [];
  const row1: ButtonSpec[] = WELCOME_ACTION_BUTTONS.map((button) => ({
    id: button.id,
    label: button.label,
    actionType: 2 as const,
    data: button.command,
    enter: true,
    reply: true,
    style: 1 as const,
  }));
  const row2: ButtonSpec[] = [{
    id: WELCOME_CLOSE_BUTTON.id,
    label: WELCOME_CLOSE_BUTTON.label,
    actionType: 2 as const,
    data: WELCOME_CLOSE_BUTTON.command,
    enter: true,
    reply: true,
    style: 3 as const,
  }];
  return [row1, row2];
}

/**
 * 这个群现在要不要发新人欢迎：
 *   - 总开关关着 → 不发；
 *   - `groups` 非空时只有名单里的群发（空 = 所有群）；
 *   - 机器人本身有群白名单（config.allowedGroups）时也遵守。
 */
export function welcomeActiveFor(
  config: WelcomeConfigLike | undefined | null,
  groupOpenid: string,
  allowedGroups?: ReadonlySet<string>,
): boolean {
  if (!config || config.enabled !== true) return false;
  const group = String(groupOpenid ?? '');
  if (!group) return false;
  if (allowedGroups && allowedGroups.size > 0 && !allowedGroups.has(group)) return false;
  const groups = config.groups ?? [];
  if (groups.length === 0) return true;
  return groups.includes(group);
}

/** 把配置里的「配图」解析成可访问的 URL：空 → 空串；https → 原样；/xxx.png → 媒体基址 + 路径。 */
export function resolveWelcomeImage(image: string | undefined | null, mediaBase: string): string {
  const raw = String(image ?? '').trim();
  if (!raw) return '';
  if (/^https?:\/\//i.test(raw)) return raw;
  const pathPart = raw.startsWith('/') ? raw : `/${raw}`;
  const base = String(mediaBase ?? '').trim().replace(/\/+$/, '');
  return base ? `${base}${pathPart}` : '';
}

/** 新人昵称：事件字段 → 档案 → 兜底。 */
export function pickWelcomeName(...candidates: Array<string | undefined | null>): string {
  for (const candidate of candidates) {
    const name = String(candidate ?? '').trim();
    if (name) return name.slice(0, 40);
  }
  return '新朋友';
}