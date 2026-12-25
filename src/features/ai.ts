import type { Router } from '../router';
import type { BotDatabase } from '../db';
import type { Logger } from '../logger';
import type { Plugin } from '../plugins';
import { asObj, type MessageContext } from '../types';
import type { AiSettings } from '../settings';
import { shouldIgnore } from '../text';
import { FAVOR_RULES, favorPromptFor } from '../favor';
import { favorGainNote, grantBotFavor } from './favor';

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

/** 只依赖 `ai` 一段配置：既能直接传 Config，也能传网页后台的当前值。 */
export interface AiConfigSource {
  ai: AiSettings;
}

/** 调 OpenAI 兼容的 /chat/completions；密钥只走请求头，不写日志。 */
export async function chatCompletion(source: AiConfigSource, messages: ChatMessage[]): Promise<string> {
  const ai = source.ai;
  if (!ai.apiKey) throw new Error('AI 未配置密钥（网页「设置」页或 QQBOT_AI_API_KEY）');
  const response = await fetch(`${ai.baseUrl}/chat/completions`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${ai.apiKey}`,
      'Content-Type': 'application/json; charset=utf-8',
    },
    body: JSON.stringify({
      model: ai.model,
      messages,
      stream: false,
    }),
    signal: AbortSignal.timeout(ai.timeoutMs),
  });
  const text = await response.text();
  let data: Record<string, unknown> = {};
  try { data = text ? JSON.parse(text) : {}; } catch { /* 下面统一报错 */ }
  if (!response.ok || data?.error) {
    const err = asObj(data.error);
    const detail = err.message ?? data.message ?? `HTTP ${response.status}`;
    throw new Error(`AI 接口失败: ${String(detail).slice(0, 160)}`);
  }
  const choices = Array.isArray(data.choices) ? data.choices : [];
  const first = asObj(choices[0]);
  const answer = asObj(first.message).content;
  if (typeof answer !== 'string' || !answer.trim()) throw new Error('AI 接口未返回内容');
  return answer.trim();
}

function parseHistory(json: string): ChatMessage[] {
  try {
    const value = JSON.parse(json);
    return Array.isArray(value)
      ? value.filter((item: unknown) => { const row = asObj(item); return typeof row.content === 'string' && ['user', 'assistant'].includes(String(row.role)); }).slice(-40)
      : [];
  } catch {
    return [];
  }
}

/** 这次调用的来源与上下文，用于落 `bot_ai_logs`。 */
export interface AiAskMeta {
  scene?: string;
  groupOpenid?: string;
  userName?: string;
  /** chat=群聊闲聊 / ai=/ai 命令 / auto=普通消息自动回复 */
  source?: 'chat' | 'ai' | 'auto';
}

/** 写 AI 流水；失败只 warn，不影响对话本身。 */
async function logAiCall(
  db: BotDatabase,
  logger: Logger,
  input: { ai: AiSettings; userOpenid: string; question: string; meta: AiAskMeta },
  result: { answer: string; ok: boolean; error?: string; latencyMs: number },
): Promise<void> {
  try {
    await db.insertAiLog({
      scene: input.meta.scene ?? '',
      groupOpenid: input.meta.groupOpenid ?? '',
      userOpenid: input.userOpenid,
      userName: input.meta.userName ?? '',
      source: input.meta.source ?? 'ai',
      model: input.ai.model,
      question: input.question,
      answer: result.answer,
      ok: result.ok,
      error: result.error ?? '',
      latencyMs: result.latencyMs,
    });
  } catch (error) {
    logger.warn('AI 流水写入失败', { error: String(error).slice(0, 160) });
  }
}

/**
 * 带上下文地提问，把最新历史写回数据库，并记一条 AI 流水。
 * 调用失败也会落库（`ok=0` + 错误理由），方便在网页后台看「为什么没回」。
 */
export async function askWithHistory(
  source: AiConfigSource,
  db: BotDatabase,
  userOpenid: string,
  question: string,
  logger: Logger,
  options: { systemPrompt?: string; meta?: AiAskMeta } = {},
): Promise<string> {
  const ai = source.ai;
  const meta = options.meta ?? {};
  const started = Date.now();
  const row = await db.getAiHistory(userOpenid);
  const history = parseHistory(row?.historyJson ?? '[]');
  // 长期好感度注入系统提示词：读不到好感不影响正常对话
  let favorLine = '';
  try {
    if (typeof db.getBotFavor === 'function') {
      const favor = await db.getBotFavor(userOpenid);
      if (favor && Number(favor.score) > 0) favorLine = favorPromptFor(Number(favor.score), meta.userName ?? '');
    }
  } catch { /* 好感读取失败就按原人设照常聊 */ }
  const basePrompt = options.systemPrompt?.trim() || ai.systemPrompt;
  const messages: ChatMessage[] = [
    { role: 'system', content: favorLine ? `${basePrompt}\n\n${favorLine}` : basePrompt },
    ...history,
    { role: 'user', content: question.slice(0, 4000) },
  ];

  let answer: string;
  try {
    answer = await chatCompletion({ ai }, messages);
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    await logAiCall(db, logger, { ai, userOpenid, question, meta }, {
      answer: '', ok: false, error: reason, latencyMs: Date.now() - started,
    });
    throw error;
  }

  const next = [...history, { role: 'user' as const, content: question.slice(0, 4000) }, { role: 'assistant' as const, content: answer }];
  const keep = Math.max(1, ai.maxHistory) * 2;
  await db.setAiHistory(userOpenid, JSON.stringify(next.slice(-keep)));
  await logAiCall(db, logger, { ai, userOpenid, question, meta }, {
    answer, ok: true, latencyMs: Date.now() - started,
  });
  logger.debug('AI 对话完成', { user: userOpenid, chars: answer.length });
  return answer;
}

/** 当前生效的 AI 配置；单元测试的假 bot 没有 settings 时退回 .env。 */
function aiOf(bot: { settings?: { get(): AiConfigSource } }, config: AiConfigSource): AiSettings {
  return bot.settings?.get().ai ?? config.ai;
}

export function createAiPlugin(config: AiConfigSource, db: BotDatabase, logger: Logger): Plugin {
  const lastReply = new Map<string, number>();
  return {
    name: 'ai',
    async onMessage(ctx: MessageContext, bot) {
      const ai = aiOf(bot, config);
      if (!ai.enabled || !ai.autoReply || ctx.isBot) return false;
      // 命令一律交给 router，AI 不要跟着再回一句：
      // 群里常写成「@机器人 /签到」，原文并不是以 / 开头，所以要先去 @ 再判断。
      if (shouldIgnore(ctx, bot.config.commandPrefix)) return false;
      if (ctx.content.length < 2) return false;
      const now = Date.now();
      if (now - (lastReply.get(ctx.userOpenid) ?? 0) < 10_000) return false;
      lastReply.set(ctx.userOpenid, now);
      try {
        const answer = await askWithHistory({ ai }, db, ctx.userOpenid, ctx.content, logger, {
          meta: {
            scene: ctx.scene,
            groupOpenid: ctx.scene === 'group' ? ctx.targetOpenid : '',
            userName: ctx.authorName,
            source: 'auto',
          },
        });
        await bot.reply(ctx, answer);
        await grantBotFavor(db, ctx, FAVOR_RULES.chat, 'chat');
        return true;
      } catch (error) {
        logger.warn('AI 自动回复失败', { error: String(error) });
        return false;
      }
    },
  };
}

export function registerAiCommands(router: Router, config: AiConfigSource, db: BotDatabase, logger: Logger): void {
  router.register({
    name: 'ai',
    description: 'AI 对话：/ai <问题>（网页「设置」页或 QQBOT_AI_* 里配置）',
    cooldownMs: 1500,
    handler: async ({ ctx, bot, rawArgs }) => {
      const ai = aiOf(bot, config);
      if (!ai.enabled) {
        return 'AI 未开启。到网页后台「设置」页打开大模型，或设置 QQBOT_AI_ENABLED=true 后重启。';
      }
      if (!ai.apiKey) {
        return 'AI 还没有配 API Key。到网页后台「设置」页填一个，或设置 QQBOT_AI_API_KEY 后重启。';
      }
      if (!rawArgs) return '用法: /ai <问题>\n例: /ai 用一句话解释空岛服怎么玩';
      try {
        const answer = await askWithHistory({ ai }, db, ctx.userOpenid, rawArgs, logger, {
          meta: {
            scene: ctx.scene,
            groupOpenid: ctx.scene === 'group' ? ctx.targetOpenid : '',
            userName: ctx.authorName,
            source: 'ai',
          },
        });
        const favor = await grantBotFavor(db, ctx, FAVOR_RULES.ai, 'ai');
        const note = favorGainNote(favor);
        return note ? `${answer}\n\n${note}` : answer;
      } catch (error) {
        return `AI 调用失败: ${error instanceof Error ? error.message : String(error)}`;
      }
    },
  });

  router.register({
    name: 'ai清空',
    aliases: ['清空记忆', 'aireset'],
    description: '清空自己的 AI 对话记忆',
    cooldownMs: 2000,
    handler: async ({ ctx }) => {
      await db.clearAiHistory(ctx.userOpenid);
      return '已清空你的 AI 对话记忆';
    },
  });
}
