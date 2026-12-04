import type { Config } from '../config';
import type { BotDatabase } from '../db';
import type { Logger } from '../logger';
import type { Plugin } from '../plugins';
import type { MessageContext } from '../types';
import type { QQBot } from '../bot';
import { normalizeText, shouldIgnore } from '../text';
import { askWithHistory } from './ai';

/**
 * 群聊闲聊：让机器人能接普通聊天的话，而不只是回命令。
 *
 * 触发优先级：被 @ > 被叫名字 > 随机接话（概率 + 群级冷却）。
 * 有 AI 密钥时走大模型，没配就退回本地台词表，保证不配密钥也能说话。
 */

export type ChatTrigger = 'mention' | 'name' | 'chance';

// 放在 text.ts 里，AI 自动回复也要用同一套规则；这里再导出，保持既有引用不变。
export { normalizeText, shouldIgnore };

/**
 * 是否在 @ 本鱼。
 * 只看官方给的 `mentions[].is_you` 与「@机器人专用事件」——不能拿原文里的 `<@id>` 判断，
 * 群里 @别人 也是这个格式（实测全量消息里 `<@群友openid>` 很常见），那样会到处乱插嘴。
 */
export function isMentioned(ctx: MessageContext): boolean {
  const mentions = ctx.payload?.d?.mentions as Array<{ is_you?: boolean }> | undefined;
  if (Array.isArray(mentions) && mentions.some((item) => item?.is_you === true)) return true;
  return ctx.payload?.t === 'GROUP_AT_MESSAGE_CREATE';
}

/** 消息里有没有叫到机器人的名字。 */
export function callsName(text: string, nickname: string): boolean {
  const names = [nickname, '本鱼', '鱼鱼', '大肥鱼'].filter((item) => item && item.length >= 2);
  return names.some((name) => text.includes(name));
}

/** 决定这次要不要接话；`rate` 只在没人叫它时生效。 */
export function decideTrigger(
  ctx: MessageContext,
  options: { nickname: string; rate: number; commandPrefix: string },
  rand: number = Math.random(),
): ChatTrigger | null {
  if (shouldIgnore(ctx, options.commandPrefix)) return null;
  if (isMentioned(ctx)) return 'mention';
  if (callsName(normalizeText(ctx.content), options.nickname)) return 'name';
  return rand < options.rate ? 'chance' : null;
}

interface ChatRule {
  name: string;
  test: RegExp;
  replies: string[];
}

/** 本地台词表：没配 AI 也能接话，语气按大肥鱼人设来。 */
const RULES: ChatRule[] = [
  {
    name: 'greet',
    test: /^(在吗|在么|在不在|你好|您好|哈喽|嗨|hi|hello|早上好|早安|早|中午好|下午好|晚上好|晚安)/i,
    replies: ['在，本鱼一直在。', '咕～叫本鱼干嘛。', '在呢，说。', '醒了醒了，什么事。'],
  },
  {
    name: 'laugh',
    test: /(哈哈|hhh|笑死|xswl|233|草)/i,
    replies: ['笑什么呢，说出来让本鱼也笑。', '这么开心，分本鱼一点。', '笑成这样，多半没好事。'],
  },
  {
    name: 'who',
    test: /(你是谁|你叫什么|什么鱼|你是啥|谁啊你)/,
    replies: ['本鱼是大肥鱼，住在这个群里的鲸鱼娘。', '大肥鱼，不是能下锅的那个。'],
  },
  {
    name: 'food',
    test: /(吃什么|饿了|夜宵|奶茶|南瓜派|外卖)/,
    replies: ['说到吃，本鱼就不困了。', '南瓜派，谢谢。', '这个点还问吃，你是想害本鱼。'],
  },
  {
    name: 'insult',
    test: /(笨|傻|滚|闭嘴|真菜|好菜)/,
    replies: ['行，你聪明，下次别聪明了。', '骂得挺顺，就是没什么用。', '唔，这话本鱼记下了。'],
  },
  {
    name: 'comfort',
    test: /(好累|累了|难过|emo|烦死|不想活|崩了|寄了|心态炸)/i,
    replies: ['先歇会儿，鱼也得浮上来换气。', '那就先别硬撑了，喝口水。', '唔……本鱼在，慢慢说。'],
  },
  {
    name: 'praise',
    test: /(厉害|牛啊|太强|666|真棒|好看|好评)/,
    replies: ['嗯，本鱼知道。', '夸得不错，继续。', '这话本鱼爱听，多说两句。'],
  },
  {
    name: 'doing',
    test: /(在干嘛|干啥呢|干嘛呢|做什么呢|在忙什么)/,
    replies: ['在守着这个群，顺便等你说点有意思的。', '在想晚上吃什么。', '在听你们说话，别停。'],
  },
  {
    name: 'question',
    test: /[?？]\s*$/,
    replies: ['这个本鱼得想想。', '你先说你怎么想。', '不知道，但可以一起研究。'],
  },
  {
    name: 'bye',
    test: /(睡了|下线|拜拜|byebye|溜了|先撤)/i,
    replies: ['去吧，梦里也别忘了本鱼。', '晚安，别熬夜。', '溜吧，明天记得回来。'],
  },
];

const FALLBACKS = [
  '唔，然后呢？',
  '这话本鱼听着有点意思，说下去。',
  '？？？你再说一遍。',
  '本鱼在听，继续。',
  '有道理，但本鱼不太信。',
];

function pick<T>(items: readonly T[], rand: number): T {
  const index = Math.min(items.length - 1, Math.max(0, Math.floor(rand * items.length)));
  return items[index]!;
}

/** 按台词表挑一句；没有命中就返回 null，交给兜底池。 */
export function ruleReply(text: string, rand: number = Math.random()): string | null {
  for (const rule of RULES) {
    if (rule.test.test(text)) return pick(rule.replies, rand);
  }
  return null;
}

/** 不在台词表里的普通聊天。 */
export function fallbackReply(rand: number = Math.random()): string {
  return pick(FALLBACKS, rand);
}

/** 全部本地台词（测试用，确认没写脏话/不冒充真人）。 */
export function chatCorpus(): string[] {
  return [...RULES.flatMap((rule) => rule.replies), ...FALLBACKS];
}

export function createChatPlugin(config: Config, db: BotDatabase, logger: Logger): Plugin {
  const groupLast = new Map<string, number>();
  const userLast = new Map<string, number>();

  return {
    name: 'chat',
    async onMessage(ctx: MessageContext, bot: QQBot): Promise<boolean> {
      // 参数以网页后台的当前值为准（没改过就是 .env 默认值），改完不用重启
      const chat = bot.settings?.get().chat ?? config.chat;
      if (!chat.enabled || ctx.isBot) return false;

      // 群级开关：/config chat off 之后这个群就不接话
      if (ctx.scene === 'group') {
        const groupConfig = await bot.db.getGroupConfig(ctx.targetOpenid).catch(() => null);
        if (groupConfig?.chatEnabled === false) return false;
      }

      const sceneKey = ctx.scene === 'group' ? ctx.targetOpenid : `c2c:${ctx.userOpenid}`;
      const trigger = decideTrigger(ctx, {
        nickname: chat.nickname,
        // 私聊就一对一，基本每条都回；群里只在没人叫它时按概率接话
        rate: ctx.scene === 'c2c' ? 1 : chat.rate,
        commandPrefix: bot.config.commandPrefix,
      });
      if (!trigger) return false;

      const now = Date.now();
      if (now - (userLast.get(ctx.userOpenid) ?? 0) < chat.userCooldownMs) return false;
      if (trigger === 'chance' && now - (groupLast.get(sceneKey) ?? 0) < chat.cooldownMs) return false;

      userLast.set(ctx.userOpenid, now);
      if (trigger === 'chance') groupLast.set(sceneKey, now);

      let text: string | null = null;
      const clean = normalizeText(ctx.content) || ctx.content;
      const ai = bot.settings?.get().ai ?? config.ai;
      if (chat.useAi && ai.enabled && ai.apiKey && clean.length >= 2) {
        try {
          text = await askWithHistory({ ai }, db, ctx.userOpenid, clean, logger, {
            systemPrompt: chat.systemPrompt,
            meta: {
              scene: ctx.scene,
              groupOpenid: ctx.scene === 'group' ? ctx.targetOpenid : '',
              userName: ctx.authorName,
              source: 'chat',
            },
          });
        } catch (error) {
          // 模型挂了就当没配，退回本地台词，别把聊天整个吞掉
          logger.warn('闲聊 AI 回复失败，改用本地台词', { error: String(error).slice(0, 160) });
        }
      }
      if (!text) text = ruleReply(clean) ?? fallbackReply();
      await bot.reply(ctx, text.slice(0, 300));
      logger.debug('闲聊已回复', { scene: ctx.scene, trigger, chars: text.length });
      return true;
    },
  };
}
