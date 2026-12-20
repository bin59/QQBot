/**
 * @机器人 欢迎卡：群里只 @ 机器人（没有别的文字）时，回一张 Markdown 卡片：
 *   介绍 + 配图（`![猫娘机器人 #640px #320px](媒体基址/bot-card.png)`）+ 全部大功能分类按钮（一排两个）。
 *
 * 按钮走指令按钮（actionType=2）：点一下把 `/玩法 娱乐` 填进输入框并发送，
 * `/玩法 <分类>` 会把该分类的命令列出来；`/玩法`（不带分类）会再发一次这张卡。
 *
 * 配图地址：媒体基址（后台「图库」/ 设置里的 `media_base`）+ `/bot-card.png`。
 * 没配媒体基址时不发图（只发文字 + 按钮），不会出裂图。
 */
import type { BotDatabase } from '../db';
import type { Logger } from '../logger';
import type { Plugin } from '../plugins';
import type { RichCommandResult } from '../router';
import { buildGuideButtons, buildGuideMarkdown, buildGuidePlain, type GuideText } from '../fun';
import { getMediaBase } from './greeting';
import { isMentioned } from './chat';
import { normalizeText } from '../text';

export const GUIDE_IMAGE_PATH = 'bot-card.png';

/** 欢迎卡配图的完整 URL；没配媒体基址返回空串（调用方据此省略图片）。 */
export async function guideImageUrl(db: BotDatabase): Promise<string> {
  const base = await getMediaBase(db);
  if (!base) return '';
  return `${base}/${GUIDE_IMAGE_PATH}`;
}

/** 欢迎卡（markdown + 按钮 + 纯文本降级），`/玩法` 命令与 @机器人 插件共用。 */
export async function buildGuideResult(db: BotDatabase, guide?: GuideText): Promise<RichCommandResult> {
  const imageUrl = await guideImageUrl(db);
  return { markdown: buildGuideMarkdown(imageUrl, guide), plain: buildGuidePlain(guide), buttons: buildGuideButtons() };
}

const GUIDE_COOLDOWN_MS = 5000;

export function createGuidePlugin(db: BotDatabase, logger: Logger): Plugin {
  const last = new Map<string, number>();
  return {
    name: 'guide',
    async onMessage(ctx, bot) {
      if (ctx.isBot || ctx.scene !== 'group') return false;
      if (!isMentioned(ctx)) return false;
      // 只有 @机器人 本身（没有其他文字）才出卡；带文字的交给命令 / 闲聊
      // 去掉所有 <@机器人> / <@!机器人> 形式后还有字，说明不是「只 @」→ 不抢
      if (normalizeText(ctx.content)) return false;

      const key = `${ctx.targetOpenid}:${ctx.userOpenid}`;
      const now = Date.now();
      if (now - (last.get(key) ?? 0) < GUIDE_COOLDOWN_MS) return true;
      last.set(key, now);
      if (last.size > 2000) last.clear();

      const guide = bot.settings && typeof bot.settings.get === 'function' ? bot.settings.get().guide : undefined;
      const result = await buildGuideResult(db, guide);
      try {
        await bot.replyWithButtons(ctx, result.markdown, result.buttons, { markdown: true });
      } catch (markdownError) {
        logger.warn('欢迎卡 markdown 发送失败，改用纯文本 + 按钮', { error: String(markdownError) });
        try {
          await bot.replyWithButtons(ctx, result.plain ?? result.markdown, result.buttons, { markdown: false });
        } catch (buttonError) {
          logger.warn('欢迎卡按钮也发不出去，最终降级纯文本', { error: String(buttonError) });
          await bot.reply(ctx, result.plain ?? result.markdown);
        }
      }
      return true;
    },
  };
}