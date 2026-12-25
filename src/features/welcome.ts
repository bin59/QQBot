/**
 * 新人入群欢迎：
 *   - 插件 `createWelcomePlugin`：收到 GROUP_MEMBER_ADD 事件后，按 `RuntimeSettings.welcome`
 *     给这个群发一张 Markdown 欢迎卡（标题 + @新人 + 提示 + 配图 + 入群时间 + 按钮）。
 *     开关 / 文案 / 配图 / 按钮 / 哪些群生效 都在网页后台「群玩法 → 👋 新人欢迎」里改。
 *   - 命令 `/入群欢迎`（管理员）：看状态 / 开 / 关 / 测试（立刻发一张示例欢迎卡到本群）。
 *
 * 发送优先 Markdown + 按钮，失败自动退纯文本 + 按钮，再失败只剩纯文本，绝不会因为
 * Markdown 权限没开就把新人晾着。
 */
import type { BotDatabase, GroupRow } from '../db';
import type { Logger } from '../logger';
import type { Plugin } from '../plugins';
import type { QQBot } from '../bot';
import type { Router } from '../router';
import { payloadData, type OutgoingMessage } from '../types';
import type { WelcomeSettings } from '../settings';
import { formatLocal } from '../timeutil';
import { withKeyboard } from '../messages';
import { getMediaBase } from './greeting';
import {
  WELCOME_IMAGE_FILE, buildWelcomeButtons, buildWelcomeMarkdown, buildWelcomePlain,
  pickWelcomeName, resolveWelcomeImage, welcomeActiveFor, type WelcomeConfigLike,
} from '../welcome';

/** 欢迎卡配图（本站路径，发消息时拼媒体基址）；QQ 服务器来下载，HTTP 路由免鉴权。 */
export const WELCOME_IMAGE_PATH = `/${WELCOME_IMAGE_FILE}`;

/** 同一人同一群 60 秒内只欢迎一次（事件重投 / 重连补发时不会刷屏）。 */
const WELCOME_DEDUPE_MS = 60_000;

export interface WelcomeMessageInput {
  groupOpenid: string;
  memberOpenid: string;
  /** 事件里带的名字；空就回档案查 */
  name?: string;
  /** 群名（可空） */
  groupName?: string;
  /** 当前时间（毫秒），测试时传固定值 */
  now?: number;
  config?: WelcomeConfigLike;
}

/** 配图解析成可访问 URL：https 原样、本站路径拼媒体基址；没配媒体基址返回空串（此时不发图，不出裂图）。 */
export async function welcomeImageUrl(db: BotDatabase, image?: string | null): Promise<string> {
  const raw = String(image ?? '').trim();
  if (!raw) return '';
  if (/^https?:\/\//i.test(raw)) return raw;
  const base = await getMediaBase(db).catch(() => '');
  return resolveWelcomeImage(raw, base);
}

/** 群名（拿不到就用空串，欢迎语里的 {group} 会变成空）。 */
async function lookupGroupName(db: BotDatabase, groupOpenid: string): Promise<string> {
  try {
    if (typeof db.getGroups !== 'function') return '';
    const groups: GroupRow[] = await db.getGroups();
    const found = (groups || []).find((group) => group.groupOpenid === groupOpenid);
    return String(found?.name ?? '').trim();
  } catch {
    return '';
  }
}

/** 新人昵称：事件字段 → 群友档案 → 「新朋友」。 */
async function lookupMemberName(db: BotDatabase, memberOpenid: string, given?: string): Promise<string> {
  let stored = '';
  try {
    if (typeof db.getMember === 'function' && memberOpenid) {
      const member = (await db.getMember(memberOpenid, 'group')) ?? null;
      stored = String(member?.name ?? member?.groupName ?? '');
    }
  } catch { /* 查不到名字就用兜底 */ }
  return pickWelcomeName(given, stored);
}

/** 生成欢迎卡正文（markdown + 纯文本 + 按钮）。 */
export async function buildMemberWelcome(
  db: BotDatabase,
  input: WelcomeMessageInput & { config?: WelcomeConfigLike },
): Promise<{ markdown: string; plain: string; name: string; buttons: ReturnType<typeof buildWelcomeButtons> }> {
  const now = input.now ?? Date.now();
  const config: WelcomeConfigLike = input.config ?? {};
  const name = await lookupMemberName(db, input.memberOpenid, input.name);
  const groupName = input.groupName ?? (await lookupGroupName(db, input.groupOpenid));
  const imageUrl = await welcomeImageUrl(db, config.image);
  const text = {
    name, openid: input.memberOpenid, time: formatLocal(now), groupName, imageUrl, config,
  };
  return {
    markdown: buildWelcomeMarkdown(text),
    plain: buildWelcomePlain(text),
    name,
    buttons: buildWelcomeButtons(config),
  };
}

function welcomeMessage(content: string, buttons: ReturnType<typeof buildWelcomeButtons>, markdown: boolean): OutgoingMessage {
  if (buttons.length > 0) return withKeyboard(content, buttons, { markdown });
  return markdown ? { msg_type: 2, markdown: { content } } : { msg_type: 0, content };
}

/**
 * 发一张新人欢迎卡：Markdown + 按钮 → 纯文本 + 按钮 → 纯文本。
 * 返回实际发出去的形式（markdown / plain），调用方用来记日志。
 */
export async function sendMemberWelcome(
  bot: QQBot,
  db: BotDatabase,
  input: WelcomeMessageInput,
): Promise<{ mode: 'markdown' | 'plain'; name: string }> {
  const config = input.config ?? bot.settings?.get?.().welcome ?? {};
  const built = await buildMemberWelcome(db, { ...input, config });
  try {
    await bot.sendTo('group', input.groupOpenid, welcomeMessage(built.markdown, built.buttons, true));
    return { mode: 'markdown', name: built.name };
  } catch {
    try {
      await bot.sendTo('group', input.groupOpenid, welcomeMessage(built.plain, built.buttons, false));
      return { mode: 'plain', name: built.name };
    } catch {
      await bot.sendTo('group', input.groupOpenid, { msg_type: 0, content: built.plain });
      return { mode: 'plain', name: built.name };
    }
  }
}

/**
 * 新人欢迎插件：监听 GROUP_MEMBER_ADD。
 * 注：`bot.handleNonMessageEvent` 先写档案（markMemberJoined）再跑插件，所以这里能直接查到名字。
 */
export function createWelcomePlugin(db: BotDatabase, logger: Logger): Plugin {
  const recent = new Map<string, number>();
  return {
    name: 'welcome',
    async onEvent(payload, bot) {
      if (payload.t !== 'GROUP_MEMBER_ADD') return;
      const d = payloadData(payload);
      const groupOpenid = String(d.group_openid ?? '');
      const memberOpenid = String(d.member_openid ?? d.user_openid ?? '');
      if (!groupOpenid || !memberOpenid) return;
      // 机器人自己不会触发 GROUP_MEMBER_ADD；保险起见别欢迎「appId」
      if (memberOpenid === bot.config.appId) return;

      const settings: WelcomeSettings | undefined = bot.settings && typeof bot.settings.get === 'function'
        ? bot.settings.get().welcome
        : undefined;
      if (!welcomeActiveFor(settings, groupOpenid, bot.config.allowedGroups)) return;

      const key = `${groupOpenid}:${memberOpenid}`;
      const now = Date.now();
      if (now - (recent.get(key) ?? 0) < WELCOME_DEDUPE_MS) {
        logger.debug('新人欢迎 60 秒内已发过，跳过重复事件', { groupOpenid, memberOpenid });
        return;
      }
      recent.set(key, now);
      if (recent.size > 4000) recent.clear();

      try {
        const eventName = String(d.nickname ?? d.username ?? d.member_nickname ?? '');
        const result = await sendMemberWelcome(bot, db, {
          groupOpenid, memberOpenid, name: eventName, now, config: settings,
        });
        logger.info('新人入群欢迎已发送', { groupOpenid, memberOpenid, name: result.name, mode: result.mode });
      } catch (error) {
        logger.warn('新人入群欢迎发送失败', { groupOpenid, memberOpenid, error: String(error) });
      }
    },
  };
}

/** 群名（命令里显示用，拿不到就显示短 OpenID）。 */
async function groupNameOf(db: BotDatabase, groupOpenid: string): Promise<string> {
  const name = await lookupGroupName(db, groupOpenid);
  return name || `群 ${groupOpenid.slice(0, 8)}…`;
}

/** `/入群欢迎` 管理员命令：状态 / 开 / 关 / 测试。 */
export function registerWelcomeCommands(router: Router, db: BotDatabase): void {
  router.register({
    name: '入群欢迎',
    aliases: ['新人欢迎', '新成员欢迎'],
    description: '新人入群欢迎（管理员）：/入群欢迎 [开|关|测试]；文案 / 配图 / 按钮 / 开启哪些群在网页「新人欢迎」配置',
    adminOnly: true,
    cooldownMs: 1000,
    handler: async ({ ctx, bot, rawArgs }) => {
      const settings = bot.settings;
      if (!settings || typeof settings.get !== 'function') return '当前环境不支持修改新人欢迎配置，去网页后台改吧～';
      const current = settings.get().welcome;
      const arg = rawArgs.trim();
      const action = arg.split(/\s+/)[0]?.toLowerCase() ?? '';
      const usage = [
        '用法（都是管理员）：',
        '/入群欢迎                看当前状态',
        '/入群欢迎 关             本群不再发新人欢迎',
        '/入群欢迎 开             本群重新开启新人欢迎',
        '/入群欢迎 测试           立刻给本群发一张示例欢迎卡',
        '文案、配图、按钮、开启哪些群：网页后台「群玩法 → 👋 新人欢迎」。',
      ].join('\n');

      if (action === '测试' || action === 'test' || action === '预览') {
        if (ctx.scene !== 'group') return '测试要发到群里，请在群里发 /入群欢迎 测试';
        const result = await sendMemberWelcome(bot, db, {
          groupOpenid: ctx.targetOpenid,
          memberOpenid: ctx.userOpenid,
          name: ctx.authorName || '新来的鱼',
          config: current,
        });
        return `已发一张示例欢迎卡（${result.mode === 'markdown' ? 'Markdown + 按钮' : '纯文本'}）到本群 ✅`;
      }

      if (action === '关' || action === 'off' || action === '关闭') {
        if (ctx.scene !== 'group') return '请在要关闭的那个群里发 /入群欢迎 关';
        if (!welcomeActiveFor(current, ctx.targetOpenid)) {
          return '本群现在本来就不会发新人欢迎（要么总开关关着，要么本群不在开启名单里）。发 /入群欢迎 开 可以重新打开。';
        }
        let groups: string[];
        if ((current.groups ?? []).length === 0) {
          // 原本「所有群都开」：改成「指定群」，把已知的其它群先列进去，只去掉本群
          const all = typeof db.getGroups === 'function' ? await db.getGroups().catch(() => []) : [];
          groups = all.map((group) => group.groupOpenid).filter((id) => id && id !== ctx.targetOpenid);
        } else {
          groups = current.groups.filter((id) => id !== ctx.targetOpenid);
        }
        const result = await settings.update({ welcome: { groups } }, `群命令 /入群欢迎 关（${ctx.authorName || ctx.userOpenid}）`);
        if (!result.ok) return result.errors.join('；');
        const count = result.value.welcome.groups.length;
        return `已关闭本群的新人欢迎 ✅\n现在只在 ${count} 个指定群发（其它群不发；以后想看名单/勾选去网页后台「新人欢迎」，新加群想欢迎要发 /入群欢迎 开 或网页勾选）。`;
      }

      if (action === '开' || action === 'on' || action === '开启') {
        if (ctx.scene !== 'group') return '请在要开启的那个群里发 /入群欢迎 开';
        const groups = [...new Set([...(current.groups ?? []), ctx.targetOpenid])];
        const result = await settings.update(
          { welcome: { enabled: true, groups } },
          `群命令 /入群欢迎 开（${ctx.authorName || ctx.userOpenid}）`,
        );
        if (!result.ok) return result.errors.join('；');
        const count = result.value.welcome.groups.length;
        return `已开启本群的新人欢迎 ✅\n当前开启 ${count} 个群（全是名单里的群）；新人进群就会收到欢迎卡。`;
      }

      // 无参数（或看不懂的参数）：看状态
      const active = welcomeActiveFor(current, ctx.targetOpenid);
      const groups = current.groups ?? [];
      const scope = groups.length === 0
        ? '所有群'
        : (await Promise.all(groups.slice(0, 6).map(async (id) => await groupNameOf(db, id)))).join('、') +
          (groups.length > 6 ? ` 等 ${groups.length} 个群` : `（共 ${groups.length} 个群）`);
      const lines = [
        `👋 新人入群欢迎：${current.enabled ? '已开启' : '已关闭'}`,
        `- 本群：${active ? '会发' : '不会发'}（开启范围：${scope}）`,
        `- 标题：${current.title}`,
        `- 欢迎语：${current.greeting}`,
        `- 配图：${current.image || '（不发图）'}`,
        `- 按钮：${current.buttons ? '带（菜单 / 今日运势 / 猫咪指南 / 关闭提示）' : '不带'}`,
        '',
        usage,
      ];
      return arg ? `${usage}\n` : lines.join('\n');
    },
  });
}