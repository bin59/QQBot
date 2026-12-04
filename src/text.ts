import type { MessageContext } from './types';

/**
 * 消息文本的公共判断：闲聊接话和 AI 自动回复都靠这里决定「这条不该接」。
 * 单独成文件是为了让 chat.ts 和 features/ai.ts 共用而不互相 require（chat 会调 ai）。
 */

/** 去掉消息里的 @ 标记与多余空白，台词匹配和名字判定都基于这段干净文本。 */
export function normalizeText(text: string): string {
  return text.replace(/<@!?[A-Za-z0-9_-]+>/g, ' ').replace(/\s+/g, ' ').trim();
}

/** 这些消息不接：命令、控制台指令、服务器进出播报、纯附件、超长文本。 */
export function shouldIgnore(ctx: MessageContext, commandPrefix: string): boolean {
  // 先去掉 @ 标记：群里常见「<@机器人> /抽卡」，剥完还是命令就交给 router，别被闲聊截胡
  const text = normalizeText(ctx.content);
  if (!text) return true;
  if (commandPrefix && text.startsWith(commandPrefix)) return true;
  // .list 这类控制台指令、🖥 开头的服务器进出播报
  if (text.startsWith('.') || text.startsWith('🖥')) return true;
  // 群里分享的小程序/图文卡片：官方把卡片渲染成多行文本，AI 别去解读它
  if (text.startsWith('[卡片消息]')) return true;
  if (/^.{0,12}(进入|退出|加入|离开).{0,12}(服|服务器)/.test(text)) return true;
  if (text.length > 300) return true;
  return false;
}
