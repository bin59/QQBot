/**
 * 戳一戳玩法命令与插件：
 *   - 群聊 / 私聊收到官方 message_type=104（nudge）时自动回应，只回戳自己的；
 *   - 群里发 /戳一戳 也能随时抽一条玩（别名 /戳戳、/poke）。
 *
 * 语料与抽选规则在 src/poke.ts，配置在 RuntimeSettings.poke
 * （网页后台「群玩法 → 👆 戳一戳」可改，保存即时生效）。
 */
import type { Router } from '../router';
import type { MessageContext } from '../types';
import type { Plugin } from '../plugins';
import type { QQBot } from '../bot';
import { DEFAULT_POKE_SETTINGS, PokeResponder, normalizePokeSettings, pokeStats, type PokeReply, type PokeSettings } from '../poke';
import { POKE_CATEGORIES } from '../poke-corpus';
import { clampMuteSeconds, describeMuteError, formatDateTime } from './mute';

export const POKE_HELP = [
  '👆 戳一戳玩法',
  '/戳一戳 —— 随机抽一条回应（也可直接在群里戳机器人）',
  '/戳一戳 测试 —— 跳过冷却抽一条，并显示当前状态',
  '/戳一戳 状态 —— 查看语料数、冷却、连戳禁言与生效群',
  '/戳一戳 列表 [分类] —— 查看启用分类及示例文案',
  '/戳一戳 开|关（管理员）—— 开关本玩法',
].join('\n');

const responder = new PokeResponder(DEFAULT_POKE_SETTINGS);

/** 当前生效的戳一戳参数（网页后台改了即时生效，同时同步给状态机）。 */
export function pokeSettingsOf(bot: QQBot): PokeSettings {
  const raw = bot?.settings?.get?.()?.poke;
  const settings = normalizePokeSettings(raw);
  responder.setSettings(settings);
  return settings;
}

function isNudgeEvent(ctx: MessageContext): boolean {
  const data = ctx.payload?.d as { message_type?: number } | undefined;
  return data?.message_type === 104;
}

function isNudgeToBot(ctx: MessageContext): boolean {
  const data = ctx.payload?.d as { nudge?: { to?: { is_you?: boolean; bot?: boolean } } } | undefined;
  const to = ctx.nudge?.to ?? data?.nudge?.to;
  if (!to) return false;
  if (ctx.scene === 'c2c') return true;
  return to.is_you === true || to.bot === true;
}

/**
 * 连戳达标时真的调用官方禁言 API 禁言戳人者，并写禁言审计；
 * 机器人不是管理员等失败情况会把「没禁成」如实写进回复，不假装禁言成功。
 */
async function applyStreakMute(
  bot: QQBot,
  ctx: MessageContext,
  settings: PokeSettings,
  reply: PokeReply,
  fallbackOpenid: string,
): Promise<string> {
  if (!settings.streakMuteEnabled || !reply.ok || reply.streak !== settings.streakMuteCount) return reply.text;
  if (ctx.scene !== 'group' || !ctx.targetOpenid) return reply.text;
  const memberOpenid = ctx.nudge?.from?.member_openid ?? fallbackOpenid;
  if (!memberOpenid) return reply.text;
  const seconds = clampMuteSeconds(settings.streakMuteSeconds);
  const expireMs = Date.now() + seconds * 1000;
  try {
    await bot.api.setGroupMemberMute(ctx.targetOpenid, [{
      op: 'add',
      member_openid: memberOpenid,
      mute_expire_at: new Date(expireMs).toISOString(),
    }]);
    await bot.db?.insertMute?.({
      groupOpenid: ctx.targetOpenid,
      memberOpenid,
      memberName: ctx.authorName,
      action: 'mute',
      seconds,
      reason: `戳一戳连戳 ${reply.streak} 下`,
      operatorOpenid: 'system',
      operatorName: '戳一戳',
      expireAt: formatDateTime(expireMs),
    }).catch?.(() => {});
    return reply.text;
  } catch (error) {
    bot.logger?.warn('戳一戳连戳禁言失败', { error: String(error) });
    return `${reply.text}\n（没禁成：${describeMuteError(error)}）`;
  }
}

/** 官方戳一戳事件插件：只回戳机器人的，返回 true 吃掉消息，避免被当成普通文本闲聊。 */
export function createPokePlugin(): Plugin {
  return {
    name: 'poke',
    async onMessage(ctx, bot) {
      if (!isNudgeEvent(ctx)) return false;
      if (!isNudgeToBot(ctx)) return true;
      const settings = pokeSettingsOf(bot);
      const from = ctx.nudge?.from;
      const userOpenid = from?.member_openid ?? from?.user_openid ?? from?.id ?? ctx.userOpenid;
      const name = from?.member_nickname ?? from?.username ?? ctx.authorName;
      const reply = responder.react({
        userOpenid,
        groupOpenid: ctx.scene === 'group' ? ctx.targetOpenid : undefined,
        name,
      });
      if (reply.ok) {
        try {
          const text = await applyStreakMute(bot, ctx, settings, reply, userOpenid);
          await bot.reply(ctx, text);
        } catch (error) {
          bot.logger?.warn('戳一戳回应发送失败', { error: String(error) });
        }
      }
      return true;
    },
  };
}

function statusText(settings: PokeSettings): string {
  const stats = pokeStats(settings);
  return [
    '👆 戳一戳 · 当前状态',
    `开关：${settings.enabled ? '开启' : '关闭'} · 生效群：${settings.groups.length ? settings.groups.length + ' 个' : '所有群'}`,
    `内置文案：${stats.total} 条（启用 ${stats.active} / 屏蔽 ${stats.blocked} / 自定义 ${stats.custom}）· 连戳彩蛋 ${stats.streak} 条`,
    `同人冷却：${settings.cooldownSec} 秒 · 连戳窗口：${settings.streakWindowSec} 秒 · 每群每分钟上限：${settings.groupRateLimit || '不限'}`,
    `连戳递进：${settings.streakEnabled ? '开' : '关'} · 稀有彩蛋：${settings.rareEnabled ? '开' : '关'}`,
    `连戳禁言：${settings.streakMuteEnabled ? `第 ${settings.streakMuteCount} 下禁言 ${settings.streakMuteSeconds} 秒` : '关'}`,
    '分类：' + stats.byCategory.map((item) => `${item.enabled ? '✅' : '⬜'}${item.label}(${item.count})`).join(' '),
    '后台「群玩法 → 👆 戳一戳」可改文案、屏蔽、冷却与连戳配置。',
  ].join('\n');
}

export function registerPokeCommands(router: Router): void {
  router.register({
    name: '戳一戳',
    aliases: ['戳戳', 'poke'],
    description: '戳一戳互动：抽一句有趣回应（群里直接戳机器人也会回）',
    cooldownMs: 800,
    handler: async ({ ctx, bot, rawArgs }) => {
      const arg = String(rawArgs ?? '').trim();
      const settings = pokeSettingsOf(bot);
      const key = arg.split(/\s+/)[0]?.toLowerCase() ?? '';

      if (key === '状态' || key === 'status') return statusText(settings);
      if (key === '列表' || key === 'list') {
        const target = arg.slice(key.length).trim();
        const cat = POKE_CATEGORIES.find((item) =>
          item.key === target || item.label.includes(target) || item.label === target);
        const lines = responder.preview({ name: ctx.authorName, count: 1 }).text;
        return [
          `👆 戳一戳分类（${POKE_CATEGORIES.length} 类）：`,
          POKE_CATEGORIES.map((item) =>
            `${settings.disabledCategories.includes(item.key) ? '⬜' : '✅'} ${item.label} · ${item.key}（${pokeStats(settings).byCategory.find((x) => x.key === item.key)?.count ?? 0} 条）`).join('\n'),
          cat ? `\n【${cat.label}】随机示例：${lines}` : '\n发 /戳一戳 抽一条，后台「群玩法 → 戳一戳」可逐类开关与浏览全部文案。',
        ].join('\n');
      }
      if ((key === '开' || key === '关') && bot.isAdmin(ctx)) {
        const enabled = key === '开';
        if (bot.settings && typeof bot.settings.update === 'function') {
          const result = await bot.settings.update({ poke: { enabled } });
          if (!result.ok) return `❌ 保存失败：${result.errors.join('；')}`;
        }
        responder.setSettings({ ...settings, enabled });
        return `👆 戳一戳已${enabled ? '开启' : '关闭'}（网页后台「群玩法 → 戳一戳」同步生效）`;
      }
      if (key === '开' || key === '关') return '只有管理员可以开关戳一戳哦';

      const force = key === '测试' || key === 'test';
      const reply = responder.react({
        userOpenid: ctx.userOpenid,
        groupOpenid: ctx.scene === 'group' ? ctx.targetOpenid : undefined,
        name: ctx.authorName,
        force,
      });
      if (!reply.ok) {
        if (reply.reason === 'disabled') return '👆 戳一戳暂时关闭了（管理员可在网页后台「群玩法 → 戳一戳」打开）';
        if (reply.reason === 'cooldown') return `……刚回过你啦，歇 ${settings.cooldownSec} 秒再戳～`;
        if (reply.reason === 'rate') return '群里戳得太热闹啦，缓一会儿再回你哦';
        if (reply.reason === 'group') return '本群还没开启戳一戳（网页后台「群玩法 → 戳一戳」可勾选生效群）';
        return '当前可用文案池是空的，去网页后台打开几个分类或加几条自定义文案吧';
      }
      const text = await applyStreakMute(bot, ctx, settings, reply, ctx.userOpenid);
      return force ? `${text}\n\n（测试模式 · 连戳第 ${reply.streak} 下 · 分类 ${reply.category}）` : text;
    },
  });
}
