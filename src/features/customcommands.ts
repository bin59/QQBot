import type { Router } from '../router';
import { parseCommand } from '../router';
import type { BotDatabase, CustomCommandRow } from '../db';
import type { Logger } from '../logger';
import type { Plugin } from '../plugins';
import type { MessageContext } from '../types';

let cache: { key: string; until: number; rows: CustomCommandRow[] } | undefined;
const CACHE_MS = 10_000;

/** 网页后台改了自定义命令后立刻让机器人侧缓存失效。 */
export function invalidateCustomCommands(): void {
  cache = undefined;
}

async function loadCommands(db: BotDatabase, groupOpenid: string): Promise<CustomCommandRow[]> {
  if (cache && cache.key === groupOpenid && cache.until > Date.now()) return cache.rows;
  const rows = await db.getCustomCommands(groupOpenid);
  cache = { key: groupOpenid, until: Date.now() + CACHE_MS, rows };
  return rows;
}

/**
 * 自定义命令插件：群里发 /名字 就回网页里配好的内容。
 * 排在命令路由之前，但只接管「没被内置/其他插件注册过」的名字，绝不抢已有命令。
 */
export function createCustomCommandPlugin(db: BotDatabase, logger: Logger): Plugin {
  return {
    name: 'custom-commands',
    async onMessage(ctx: MessageContext, bot) {
      const parsed = parseCommand(ctx.content, bot.config.commandPrefix);
      if (!parsed) return false;
      // 内置命令和其它插件的命令永远优先，自定义命令只填「没用过的名字」
      if ((bot.router as Router).allNames().includes(parsed.name)) return false;
      try {
        const rows = await loadCommands(db, ctx.scene === 'group' ? ctx.targetOpenid : '');
        // 主命令名和别名都指向同一条回复，命中计数也只加到这一行上。
        const row = rows.find((item) =>
          [item.name, ...(item.aliases ?? [])].some((trigger) => trigger.toLowerCase() === parsed.name));
        if (!row) return false;
        await bot.reply(ctx, row.reply);
        void db.hitCustomCommand(row.id).catch(() => {});
        logger.debug('自定义命令命中', { id: row.id, name: row.name, from: ctx.authorName });
        return true;
      } catch (error) {
        logger.warn('自定义命令匹配失败', { error: String(error) });
        return false;
      }
    },
  };
}
