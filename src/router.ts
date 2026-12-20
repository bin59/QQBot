import type { Config } from './config';
import type { Logger } from './logger';
import type { MessageContext, OutgoingMessage, SendResult } from './types';
import type { QQBot } from './bot';
import type { ButtonSpec } from './messages';

export interface CommandContext {
  ctx: MessageContext;
  bot: QQBot;
  args: string[];
  rawArgs: string;
  reply: (text: string) => Promise<SendResult>;
}

/** 富文本命令结果：markdown 正文 + 网页式按钮。markdown 或按钮发不出去就降级纯文本。 */
export interface RichCommandResult {
  markdown: string;
  plain?: string;
  buttons: ButtonSpec[][];
}

export type CommandResult = string | OutgoingMessage | RichCommandResult | void;

/** 命令的展示范围标记；具体名单存在 RuntimeSettings 里，改配置不用重启。 */
export type CommandVisibility = 'serverinfo';

export interface Command {
  name: string;
  aliases?: string[];
  description: string;
  adminOnly?: boolean;
  /** 只对 serverinfo 生效：受「设置 → 服务器信息展示群」白名单约束。 */
  visibility?: CommandVisibility;
  cooldownMs?: number;
  /** 返回字符串时改用 markdown 消息发送；失败自动降级为纯文本。 */
  markdown?: boolean;
  handler: (context: CommandContext) => Promise<CommandResult> | CommandResult;
}

export interface ParsedCommand {
  name: string;
  args: string[];
  rawArgs: string;
}

/** 编辑距离（Levenshtein），用于指令纠错。 */
export function editDistance(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const curr = [i];
    for (let j = 1; j <= b.length; j++) {
      curr[j] = Math.min(
        (curr[j - 1] ?? 0) + 1,
        (prev[j] ?? 0) + 1,
        (prev[j - 1] ?? 0) + (a[i - 1] === b[j - 1] ? 0 : 1),
      );
    }
    prev = curr;
  }
  return prev[b.length] ?? Math.max(a.length, b.length);
}

/** 找出与输入最接近的命令名（含别名），用于 /fix 纠错提示。 */
export function suggestCommand(input: string, names: string[]): string | null {
  const normalized = input.toLowerCase().trim();
  if (!normalized || names.length === 0) return null;
  let best: string | null = null;
  let bestDistance = Number.POSITIVE_INFINITY;
  for (const name of names) {
    const candidate = name.toLowerCase();
    const distance = editDistance(normalized, candidate);
    if (distance < bestDistance) {
      bestDistance = distance;
      best = name;
    }
  }
  // 容许 1~2 个字差异，过远就不猜
  const tolerance = Math.max(1, Math.floor(normalized.length / 2));
  return bestDistance <= tolerance ? best : null;
}

export function parseCommand(content: string, prefix: string): ParsedCommand | null {
  // 官方群聊 @机器人事件会把 <@openid> 留在 content 开头，先剥掉再解析。
  // 可能是多个 @、后面跟空格或 CRLF，例如 "<@AAA> <@BBB>\r\n/ping"。
  const trimmed = content
    .trim()
    .replace(/^(?:<@[A-Za-z0-9_-]+>\s*)+/, '')
    .trim();
  if (!prefix || !trimmed.startsWith(prefix)) return null;
  const body = trimmed.slice(prefix.length).trim();
  if (!body) return null;
  const parts = body.split(/\s+/);
  const name = parts[0]!.toLowerCase();
  return {
    name,
    args: parts.slice(1),
    rawArgs: body.slice(name.length).trim(),
  };
}

export class Router {
  private readonly commands = new Map<string, Command>();
  private readonly lastUsed = new Map<string, number>();

  constructor(
    private readonly config: Config,
    private readonly logger: Logger,
  ) {}

  register(command: Command): void {
    const normalized = command.name.toLowerCase();
    this.commands.set(normalized, command);
    for (const alias of command.aliases ?? []) {
      this.commands.set(alias.toLowerCase(), command);
    }
  }

  list(): Command[] {
    return [...new Set(this.commands.values())];
  }

  /** 所有可调用名（主名 + 别名），用于 /fix 纠错。 */
  allNames(): string[] {
    return [...this.commands.keys()];
  }

  async handle(ctx: MessageContext, bot: QQBot): Promise<boolean> {
    const parsed = parseCommand(ctx.content, this.config.commandPrefix);
    if (!parsed) return false;
    const command = this.commands.get(parsed.name);
    if (!command) {
      // 指令纠错：输错命令时提示最相近的正确指令，不误伤普通聊天。
      const suggestion = suggestCommand(parsed.name, this.allNames());
      if (suggestion) {
        await bot.reply(ctx, `没找到 /${parsed.name}，你是不是想输入 /${suggestion}？`);
        return true;
      }
      return false;
    }

    if (command.adminOnly && !bot.isAdmin(ctx)) {
      await bot.reply(ctx, '这条命令只有管理员能用，咕～');
      return true;
    }

    if (command.visibility === 'serverinfo') {
      const allowed = bot.settings?.get().serverInfo?.groups ?? [];
      if (allowed.length && (ctx.scene !== 'group' || !allowed.includes(ctx.targetOpenid))) {
        await bot.reply(ctx, '服务器信息只在指定的群里展示，这里是看不到的，咕～');
        return true;
      }
    }

    void bot.db.recordCommand(command.name, ctx).catch(() => {});

    const cooldownMs = command.cooldownMs ?? 1000;
    const key = `${ctx.scene}:${ctx.userOpenid}:${command.name}`;
    const now = Date.now();
    if (now - (this.lastUsed.get(key) ?? 0) < cooldownMs) {
      this.logger.debug('命令冷却中', { command: command.name, user: ctx.userOpenid });
      return true;
    }
    this.lastUsed.set(key, now);

    try {
      const result = await command.handler({
        ctx,
        bot,
        args: parsed.args,
        rawArgs: parsed.rawArgs,
        reply: (text) => bot.reply(ctx, text),
      });
      if (typeof result === 'string') {
        if (command.markdown) {
          try {
            await bot.replyMarkdown(ctx, result);
          } catch (error) {
            // Markdown 消息需要后台权限，没开就退回纯文本，别让命令整个失败。
            this.logger.warn('Markdown 发送失败，降级为纯文本', {
              command: command.name,
              error: String(error),
            });
            await bot.reply(ctx, result);
          }
        } else {
          await bot.reply(ctx, result);
        }
      } else if (result && typeof result === 'object' && 'buttons' in result && Array.isArray(result.buttons)) {
        // 富文本榜单三级降级，尽量把按钮留住：
        //   1) markdown + 按钮（最好看）
        //   2) 纯文本 + 按钮（Markdown 权限没开时，指令按钮照样能发、能翻页）
        //   3) 纯文本兜底（连按钮都发不出去）
        // 内嵌指令按钮不需要后台申请「消息按钮模板」，所以第 2 级通常就够了。
        const rich = result as RichCommandResult;
        const text = rich.plain ?? rich.markdown;
        const replyWithButtons = (bot as unknown as {
          replyWithButtons?: (ctx: MessageContext, content: string, rows: ButtonSpec[][], options?: { markdown?: boolean }) => Promise<SendResult>;
        }).replyWithButtons;
        if (typeof replyWithButtons === 'function') {
          try {
            await replyWithButtons.call(bot, ctx, rich.markdown, rich.buttons, { markdown: true });
          } catch (markdownError) {
            this.logger.warn('Markdown 榜单发送失败，改用纯文本 + 按钮', {
              command: command.name,
              error: String(markdownError),
            });
            try {
              // msg_type=0 的文本消息也能带内嵌 keyboard，按钮不依赖 Markdown 权限
              await replyWithButtons.call(bot, ctx, text, rich.buttons, { markdown: false });
            } catch (buttonError) {
              this.logger.warn('带按钮消息也失败，最终降级为纯文本', {
                command: command.name,
                error: String(buttonError),
              });
              await bot.reply(ctx, text);
            }
          }
        } else {
          await bot.reply(ctx, text);
        }
      } else if (result && typeof result === 'object') {
        await bot.sendTo(ctx.scene, ctx.targetOpenid, result as OutgoingMessage);
      }
    } catch (error) {
      this.logger.error('命令执行失败', { command: command.name, error: String(error) });
      await bot.reply(ctx, '命令执行失败，去看看日志吧');
    }
    return true;
  }
}
