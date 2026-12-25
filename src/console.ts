import type { QQBot } from './bot';
import type { MessageContext, OutgoingMessage, Scene, SendResult } from './types';

export interface ConsoleOptions {
  scene?: Scene;
  /** 目标群 OpenID（群聊）或用户 OpenID（私聊）。 */
  targetOpenid?: string;
  /** 以谁的身份执行，默认 console。 */
  userOpenid?: string;
  userName?: string;
}

export interface ConsoleResult {
  ok: boolean;
  /** false = 不是命令（没以 / 开头，或命令不存在）。 */
  handled: boolean;
  output: string;
  error?: string;
  hint?: string;
}

function consoleContext(input: string, options: ConsoleOptions): MessageContext {
  const scene: Scene = options.scene === 'c2c' ? 'c2c' : 'group';
  const userOpenid = options.userOpenid?.trim() || 'console';
  return {
    scene,
    eventId: `console-${Date.now()}`,
    msgId: `console-${Date.now()}`,
    targetOpenid: options.targetOpenid?.trim() || (scene === 'c2c' ? userOpenid : ''),
    // 本地执行一律视为管理员（网页有 Token、CMD 有本机权限），否则很多命令根本没法调试
    userOpenid,
    memberOpenid: userOpenid,
    authorName: options.userName?.trim() || '控制台',
    role: 'owner',
    content: input.trim(),
    rawContent: input,
    timestamp: String(Math.floor(Date.now() / 1000)),
    attachments: [],
    isBot: false,
    dedupeKey: `console:${Date.now()}:${Math.random().toString(36).slice(2)}`,
    payload: { op: 0, d: { mentions: [] } } as MessageContext['payload'],
  };
}

/**
 * 在本地执行一条命令，把机器人的被动回复收集起来返回，而不是发到 QQ。
 *
 * - `/签到`、`/禁言 @某人 10m`、`/抽卡` 这类「回复型」命令：只把回复显示给你，不会往群里发消息；
 * - `/say`、`/发图` 这类「主动发送型」命令：仍然是真发（它们本身就是发消息的命令）。
 */
export async function runConsoleCommand(
  bot: QQBot,
  input: string,
  options: ConsoleOptions = {},
): Promise<ConsoleResult> {
  const text = String(input ?? '').trim();
  if (!text) {
    return { ok: false, handled: false, output: '', error: '命令不能为空' };
  }
  const prefix = bot.config.commandPrefix || '/';
  if (!text.startsWith(prefix)) {
    return { ok: false, handled: false, output: '', error: `命令要以 ${prefix} 开头，例如 ${prefix}help` };
  }
  const ctx = consoleContext(text, options);
  if (ctx.scene === 'group' && !ctx.targetOpenid) {
    return {
      ok: false,
      handled: false,
      output: '',
      error: '群聊命令需要指定群 OpenID（网页里选目标，或命令行加 --to <群OpenID>）',
    };
  }

  const output: string[] = [];
  const capture = (content: string): SendResult => {
    if (content) output.push(content);
    return { id: 'console' } as SendResult;
  };

  // 用原型链复制一个 bot：db / api / settings / plan 全部沿用真实的，
  // 只把「被动回复」截流到本地；sendTo 不动，所以 /say、/发图 仍会真的发出去。
  const proxy = Object.create(bot) as QQBot;
  interface ProxyReply { reply: (ctx: MessageContext, content: string) => Promise<SendResult>; replyWith: (ctx: MessageContext, message: OutgoingMessage) => Promise<SendResult> }
  const replyHook = proxy as unknown as ProxyReply;
  replyHook.reply = async (_ctx: MessageContext, content: string) => capture(content);
  replyHook.replyWith = async (_ctx: MessageContext, message: OutgoingMessage) => {
    // 文本 / Markdown 都能还原成可读内容；纯媒体/卡片没有文字时给个占位
    const content = typeof message?.content === 'string' && message.content
      ? message.content
      : typeof message?.markdown?.content === 'string' ? message.markdown.content : '';
    return capture(content || '[已生成非文本消息（卡片/媒体）]');
  };

  const handled = await bot.router.handle(ctx, proxy);
  if (!handled) {
    return {
      ok: false,
      handled: false,
      output: output.join('\n'),
      error: `没有这条命令：${text.split(/\s+/)[0]}`,
      hint: `发 ${prefix}help 看全部命令`,
    };
  }
  return {
    ok: true,
    handled: true,
    output: output.join('\n') || '（命令已执行，没有文本回复）',
  };
}

/** 网页/命令行没给目标时，从常用目标里挑一个同场景的。 */
export async function pickConsoleTarget(
  bot: QQBot,
  scene: Scene,
): Promise<string> {
  try {
    const targets = await bot.db.getSendTargets(scene);
    if (targets.length > 0) return targets[0]!.openid;
  } catch {
    // 查不到就算了，交给调用方提示
  }
  return '';
}
