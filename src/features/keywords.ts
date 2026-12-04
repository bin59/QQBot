import type { Router } from '../router';
import type { BotDatabase, KeywordMatch, KeywordRow } from '../db';
import type { Logger } from '../logger';
import type { Plugin } from '../plugins';
import type { MessageContext } from '../types';
import { shouldIgnore } from '../text';

const MATCH_TYPES: KeywordMatch[] = ['exact', 'contains', 'prefix', 'regex'];

let cache: { key: string; until: number; rows: KeywordRow[] } | undefined;
const CACHE_MS = 10_000;

/** 命令改词条后让缓存立即失效。 */
export function invalidateKeywords(): void {
  cache = undefined;
}

function matches(row: KeywordRow, content: string): boolean {
  switch (row.matchType) {
    case 'exact': return content === row.keyword;
    case 'prefix': return content.startsWith(row.keyword);
    case 'regex': {
      try { return new RegExp(row.keyword, 'i').test(content); } catch { return false; }
    }
    default: return content.includes(row.keyword);
  }
}

async function loadKeywords(db: BotDatabase, groupOpenid: string): Promise<KeywordRow[]> {
  if (cache && cache.key === groupOpenid && cache.until > Date.now()) return cache.rows;
  const rows = await db.getKeywords(groupOpenid);
  cache = { key: groupOpenid, until: Date.now() + CACHE_MS, rows };
  return rows;
}

/** 关键词插件：命中任意词条即回复并消费消息，命令消息永远优先。 */
export function createKeywordPlugin(db: BotDatabase, logger: Logger): Plugin {
  return {
    name: 'keywords',
    async onMessage(ctx: MessageContext, bot) {
      // 「@机器人 /签到」剥掉 @ 后也是命令，交给 router，别让词条再抢一条
      if (shouldIgnore(ctx, bot.config.commandPrefix)) return false;
      try {
        const rows = await loadKeywords(db, ctx.scene === 'group' ? ctx.targetOpenid : '');
        for (const row of rows) {
          if (!matches(row, ctx.content)) continue;
          await bot.reply(ctx, row.reply);
          void db.hitKeyword(row.id).catch(() => {});
          logger.debug('关键词命中', { id: row.id, keyword: row.keyword, from: ctx.authorName });
          return true;
        }
      } catch (error) {
        logger.warn('关键词匹配失败', { error: String(error) });
      }
      return false;
    },
  };
}

function parseSpec(raw: string): { keyword: string; reply: string; matchType: KeywordMatch } | string {
  const parts = raw.split('|').map((item) => item.trim());
  if (parts.length < 2 || !parts[0] || !parts[1]) {
    return '用法: <关键词>|<回复>|[匹配方式 exact|contains|prefix|regex]';
  }
  const matchType = (parts[2] || 'contains').toLowerCase() as KeywordMatch;
  if (!MATCH_TYPES.includes(matchType)) return `匹配方式只能是 ${MATCH_TYPES.join('/')}`;
  return { keyword: parts[0], reply: parts[1], matchType };
}

export function registerKeywordCommands(router: Router, db: BotDatabase): void {
  const add = async (ctx: MessageContext, rawArgs: string, scope: 'all' | 'group'): Promise<string> => {
    const parsed = parseSpec(rawArgs);
    if (typeof parsed === 'string') return parsed;
    await db.addKeyword(
      scope,
      scope === 'group' && ctx.scene === 'group' ? ctx.targetOpenid : '',
      parsed.matchType,
      parsed.keyword,
      parsed.reply,
    );
    invalidateKeywords();
    return `已${scope === 'group' ? '在本群' : '全局'}添加词条「${parsed.keyword}」（${parsed.matchType}）`;
  };

  router.register({
    name: '词条加',
    aliases: ['kwadd'],
    description: '管理员：/词条加 关键词|回复|[匹配方式]（全局）',
    adminOnly: true,
    cooldownMs: 500,
    handler: async ({ ctx, rawArgs }) => add(ctx, rawArgs, 'all'),
  });

  router.register({
    name: '词条群加',
    aliases: ['kwgroup'],
    description: '管理员：/词条群加 关键词|回复|[匹配方式]（仅本群）',
    adminOnly: true,
    cooldownMs: 500,
    handler: async ({ ctx, rawArgs }) => add(ctx, rawArgs, 'group'),
  });

  router.register({
    name: '词条删',
    aliases: ['kwdel'],
    description: '管理员：/词条删 <id>',
    adminOnly: true,
    handler: async ({ rawArgs }) => {
      const id = Number(rawArgs.trim());
      if (!Number.isInteger(id) || id <= 0) return '用法: /词条删 <id>，先用 /词条列表 查 id';
      const removed = await db.deleteKeyword(id);
      invalidateKeywords();
      return removed ? `已删除词条 ${id}` : `没找到词条 ${id}`;
    },
  });

  router.register({
    name: '词条列表',
    aliases: ['kwlist', '词条'],
    description: '查看全部词条',
    handler: async () => {
      const rows = await db.getKeywordList(60);
      if (rows.length === 0) return '还没有词条。管理员可用 /词条加 关键词|回复 添加一条。';
      return rows.map((row) =>
        `#${row.id} [${row.scope === 'group' ? '本群' : '全局'}/${row.matchType}] ${row.keyword} → ${row.reply.slice(0, 40)}${row.enabled ? '' : '（停用）'}`,
      ).join('\n');
    },
  });
}
