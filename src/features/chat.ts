import type { QQBot } from '../bot'
import type { Config } from '../config'
import type { BotDatabase } from '../db'
import type { Logger } from '../logger'
import type { Plugin } from '../plugins'
import { normalizeText, shouldIgnore } from '../text'
import { asObj, type MessageContext } from '../types'
import { askWithHistory } from './ai'
import { compileChatRules, DEFAULT_CHAT_RULES, type ChatRuleSetting } from './chatrules'
import { FAVOR_RULES } from '../favor'
import { grantBotFavor } from './favor'

/**
 * 群聊闲聊：让机器人能接普通聊天的话，而不只是回命令。
 *
 * 触发优先级：被 @ > 被叫名字 > 随机接话（概率 + 群级冷却）。
 * 有 AI 密钥时走大模型，没配就退回本地台词表，保证不配密钥也能说话。
 */

export type ChatTrigger = 'mention' | 'name' | 'chance'

// 放在 text.ts 里，AI 自动回复也要用同一套规则；这里再导出，保持既有引用不变。
export { normalizeText, shouldIgnore }

/**
 * 是否在 @ 本鱼。
 * 只看官方给的 `mentions[].is_you` 与「@机器人专用事件」——不能拿原文里的 `<@id>` 判断，
 * 群里 @别人 也是这个格式（实测全量消息里 `<@群友openid>` 很常见），那样会到处乱插嘴。
 */
export function isMentioned(ctx: MessageContext): boolean {
  const mentions = asObj(ctx.payload?.d).mentions as
    | Array<{ is_you?: boolean }>
    | undefined
  if (Array.isArray(mentions) && mentions.some(item => item?.is_you === true))
    return true
  return ctx.payload?.t === 'GROUP_AT_MESSAGE_CREATE'
}

/** 消息里有没有叫到机器人的名字。 */
export function callsName(text: string, nickname: string): boolean {
  const names = [nickname, '本鱼', '鱼鱼', '大肥鱼'].filter(
    item => item && item.length >= 2,
  )
  return names.some(name => text.includes(name))
}

/** 决定这次要不要接话；`rate` 只在没人叫它时生效。 */
export function decideTrigger(
  ctx: MessageContext,
  options: { nickname: string; rate: number; commandPrefix: string },
  rand: number = Math.random(),
): ChatTrigger | null {
  if (shouldIgnore(ctx, options.commandPrefix)) return null
  if (isMentioned(ctx)) return 'mention'
  if (callsName(normalizeText(ctx.content), options.nickname)) return 'name'
  return rand < options.rate ? 'chance' : null
}

const FALLBACKS = [
  '唔，然后呢？',
  '这话本鱼听着有点意思，说下去。',
  '？？？你再说一遍。',
  '本鱼在听，继续。',
  '有道理，但本鱼不太信。',
]

function pick<T>(items: readonly T[], rand: number): T {
  const index = Math.min(
    items.length - 1,
    Math.max(0, Math.floor(rand * items.length)),
  )
  return items[index]!
}

/** 按台词表挑一句；没有命中就返回 null，交给兜底池。 */
export function ruleReply(
  text: string,
  rand: number = Math.random(),
  rules: ChatRuleSetting[] = DEFAULT_CHAT_RULES,
): string | null {
  for (const rule of compileChatRules(rules)) {
    if (rule.test.test(text)) return pick(rule.replies, rand)
  }
  return null
}

/** 不在台词表里的普通聊天。 */
export function fallbackReply(rand: number = Math.random()): string {
  return pick(FALLBACKS, rand)
}

/** 全部本地台词（测试用，确认没写脏话/不冒充真人）。 */
export function chatCorpus(rules: ChatRuleSetting[] = DEFAULT_CHAT_RULES): string[] {
  return [...compileChatRules(rules).flatMap(rule => rule.replies), ...FALLBACKS]
}

export function createChatPlugin(
  config: Config,
  db: BotDatabase,
  logger: Logger,
): Plugin {
  const groupLast = new Map<string, number>()
  const userLast = new Map<string, number>()

  return {
    name: 'chat',
    async onMessage(ctx: MessageContext, bot: QQBot): Promise<boolean> {
      // 参数以网页后台的当前值为准（没改过就是 .env 默认值），改完不用重启
      const chat = bot.settings?.get().chat ?? config.chat
      if (!chat.enabled || ctx.isBot) return false

      // 群级开关：/config chat off 之后这个群就不接话
      if (ctx.scene === 'group') {
        const groupConfig = await bot.db
          .getGroupConfig(ctx.targetOpenid)
          .catch(() => null)
        if (groupConfig?.chatEnabled === false) return false
      }

      const sceneKey =
        ctx.scene === 'group' ? ctx.targetOpenid : `c2c:${ctx.userOpenid}`
      const trigger = decideTrigger(ctx, {
        nickname: chat.nickname,
        // 私聊就一对一，基本每条都回；群里只在没人叫它时按概率接话
        rate: ctx.scene === 'c2c' ? 1 : chat.rate,
        commandPrefix: bot.config.commandPrefix,
      })
      if (!trigger) return false

      const now = Date.now()
      if (now - (userLast.get(ctx.userOpenid) ?? 0) < chat.userCooldownMs)
        return false
      if (
        trigger === 'chance' &&
        now - (groupLast.get(sceneKey) ?? 0) < chat.cooldownMs
      )
        return false

      userLast.set(ctx.userOpenid, now)
      if (trigger === 'chance') groupLast.set(sceneKey, now)

      let text: string | null = null
      const clean = normalizeText(ctx.content) || ctx.content
      const ai = bot.settings?.get().ai ?? config.ai
      if (chat.useAi && ai.enabled && ai.apiKey && clean.length >= 2) {
        try {
          text = await askWithHistory(
            { ai },
            db,
            ctx.userOpenid,
            clean,
            logger,
            {
              systemPrompt: chat.systemPrompt,
              meta: {
                scene: ctx.scene,
                groupOpenid: ctx.scene === 'group' ? ctx.targetOpenid : '',
                userName: ctx.authorName,
                source: 'chat',
              },
            },
          )
        } catch (error) {
          // 模型挂了就当没配，退回本地台词，别把聊天整个吞掉
          logger.warn('闲聊 AI 回复失败，改用本地台词', {
            error: String(error).slice(0, 160),
          })
        }
      }
      // 台词表走网页后台的当前值（没改过就是内置表），保存后即时生效
      const rules = bot.settings?.get().chat.rules ?? DEFAULT_CHAT_RULES
      if (!text) text = ruleReply(clean, Math.random(), rules) ?? fallbackReply()
      await bot.reply(ctx, text.slice(0, 300))
      // 被机器人搭话也算一次互动；每天上限由好感规则统一管，失败不影响回复
      await grantBotFavor(db, ctx, FAVOR_RULES.chat, 'chat')
      logger.debug('闲聊已回复', {
        scene: ctx.scene,
        trigger,
        chars: text.length,
      })
      return true
    },
  }
}
