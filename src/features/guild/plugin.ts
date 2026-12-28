import type { BotDatabase, GuildMemberRow } from '../../db';

import type { Plugin } from '../../plugins';
import type { Logger } from '../../logger';
import { normalizeText } from '../../text';

import { CHAT_CREDIT_MS, money, roleBadge, roleLabel } from './helpers';

export interface GuildActivityOptions {
  /** 攒多久刷一次库（毫秒），默认 15 秒；测试里调小。 */
  intervalMs?: number;
  /** 同一个人多久算一次贡献（毫秒），默认 60 秒。 */
  creditMs?: number;
}

export function createGuildActivityPlugin(
  db: BotDatabase,
  logger: Logger,
  options: GuildActivityOptions = {},
): Plugin {
  const intervalMs = options.intervalMs ?? 15_000;
  const creditMs = options.creditMs ?? CHAT_CREDIT_MS;
  const pending = new Map<string, { points: number; name: string }>();
  const lastCredit = new Map<string, number>();
  let flushing = false;
  let timer: ReturnType<typeof setInterval> | null = null;

  const startTimer = (): void => {
    if (timer) return;
    timer = setInterval(() => void flush(), intervalMs);
    timer.unref?.();
  };

  const flush = async (): Promise<void> => {
    if (flushing || pending.size === 0) return;
    flushing = true;
    const entries = [...pending.entries()].map(([openid, item]) => ({
      openid,
      points: item.points,
      name: item.name,
    }));
    pending.clear();
    try {
      await db.addGuildChatPoints(entries);
      // 公会战期间，同一批发言顺带记战功（只对首发生效，内部会判断）
      if (typeof db.addGuildWarChatScores === 'function') {
        await db.addGuildWarChatScores(entries).catch(() => 0);
      }
    } catch (error) {
      // 丢一批贡献不影响聊天，日志留痕就行
      logger.warn('公会发言贡献写入失败', {
        count: entries.length,
        error: error instanceof Error ? error.message : String(error),
      });
    } finally {
      flushing = false;
    }
  };

  return {
    name: 'guild-activity',
    setup() {
      startTimer();
    },
    onMessage(ctx, bot) {
      // 兜底：即使宿主忘了调 setup，第一条消息也把定时器拉起来，别让贡献永远卡在 0。
      if (!timer) startTimer();
      if (!db.persistent) return false;
      if (ctx.scene !== 'group' || ctx.isBot || !ctx.userOpenid) return false;
      const content = ctx.content.trim();
      if (!content) return false;
      const prefix = bot.config.commandPrefix;
      if (prefix && normalizeText(content).startsWith(prefix)) return false;

      const now = Date.now();
      if (now - (lastCredit.get(ctx.userOpenid) ?? 0) < creditMs) return false;
      lastCredit.set(ctx.userOpenid, now);

      const entry = pending.get(ctx.userOpenid) ?? { points: 0, name: '' };
      entry.points += 1;
      if (ctx.authorName) entry.name = ctx.authorName;
      pending.set(ctx.userOpenid, entry);

      // 两个 Map 都别无限长：人多的群跑久了会积出几万个键
      if (pending.size > 2000) void flush();
      if (lastCredit.size > 5000) {
        const cutoff = now - creditMs * 10;
        for (const [openid, at] of lastCredit) if (at < cutoff) lastCredit.delete(openid);
      }
      return false;
    },
  };
}

/** 给成员列表单独用：把库里的成员行转成一行文本。 */
export function formatGuildMember(row: GuildMemberRow, gameName?: string): string {
  const extra = gameName ? `（${gameName}）` : '';
  return `${roleBadge(row.role)} ${row.displayName || '某位群友'}${extra} · ${roleLabel(row.role)} · 贡献 ${money(row.contribution)}`;
}



