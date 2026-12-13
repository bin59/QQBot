import type { Router } from '../router';
import type { Config } from '../config';
import type { BotDatabase } from '../db';
import type { SettingsStore } from '../settings';

function fill(template: string, values: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) =>
    encodeURIComponent(values[key] ?? match),
  );
}

async function fetchText(url: string, timeoutMs = 12_000): Promise<string> {
  const response = await fetch(url, { signal: AbortSignal.timeout(timeoutMs) });
  const text = await response.text();
  if (!response.ok) throw new Error(`HTTP ${response.status}: ${text.slice(0, 120)}`);
  return text;
}

/** 从任意文本里提取最可能的 JSON 值，避免工具接口只吐 JSON 时刷屏。 */
function extractJsonText(text: string): string {
  try {
    const data = JSON.parse(text);
    if (typeof data === 'string') return data;
    for (const key of ['translatedText', 'result', 'content', 'text', 'answer', 'summary']) {
      const value = key === 'result' ? data?.responseData?.translatedText : data?.[key];
      if (typeof value === 'string' && value) return value;
    }
    return JSON.stringify(data).slice(0, 600);
  } catch {
    return text.slice(0, 600);
  }
}

/**
 * 中文按 2 字组合计词频，英文按单词；无分词依赖也能看出热点。
 * blocked 里的词与统计词相同或互相包含都会被过滤（屏蔽「南瓜」也会挡掉「南瓜生存」类长词拆出的片段）。
 */
export function wordFrequency(texts: string[], blocked: string[] = []): Array<[string, number]> {
  const filters = blocked.map((word) => String(word ?? '').trim().toLowerCase()).filter(Boolean);
  const isBlocked = (word: string): boolean =>
    filters.some((item) => word.includes(item) || item.includes(word));
  const counts = new Map<string, number>();
  for (const text of texts) {
    for (const word of text.match(/[a-zA-Z]{2,}/g) ?? []) {
      const key = word.toLowerCase();
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    const plain = text.replace(/[^\u4e00-\u9fa5]/g, '');
    for (let i = 0; i + 1 < plain.length; i++) {
      const key = plain.slice(i, i + 2);
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
  }
  return [...counts.entries()]
    .filter(([word, count]) => count > 1 && word.length > 0 && !isBlocked(word))
    .sort((a, b) => b[1] - a[1])
    .slice(0, 20);
}

export function registerToolCommands(
  router: Router, config: Config, db: BotDatabase, settings?: SettingsStore,
): void {
  router.register({
    name: '天气',
    aliases: ['weather'],
    description: '查天气：/天气 [城市]（默认上海）',
    cooldownMs: 3000,
    handler: async ({ rawArgs }) => {
      const city = rawArgs.trim() || '上海';
      try {
        const url = fill(config.tools.weatherUrl, { city });
        return `天气 · ${city}\n${(await fetchText(url)).trim().slice(0, 600)}`;
      } catch (error) {
        return `天气查询失败: ${error instanceof Error ? error.message : String(error)}`;
      }
    },
  });

  router.register({
    name: '翻译',
    aliases: ['translate', '译'],
    description: '翻译：/翻译 en 你好（目标语言代码）',
    cooldownMs: 3000,
    handler: async ({ rawArgs }) => {
      const [lang, ...rest] = rawArgs.trim().split(/\s+/);
      const text = rest.join(' ');
      if (!lang || !text) return '用法: /翻译 en 你好（语言代码如 zh-CN / en / ja）';
      try {
        const url = fill(config.tools.translateUrl, { text, from: 'auto', to: lang });
        return extractJsonText(await fetchText(url));
      } catch (error) {
        return `翻译失败: ${error instanceof Error ? error.message : String(error)}`;
      }
    },
  });

  router.register({
    name: '搜索',
    aliases: ['s'],
    description: '网页搜索（需配置 QQBOT_TOOL_SEARCH_URL，支持 {q} 占位）',
    cooldownMs: 3000,
    handler: async ({ rawArgs }) => {
      const query = rawArgs.trim();
      if (!query) return '用法: /搜索 <关键词>';
      if (!config.tools.searchUrl) return '搜索未配置。在 .env 设置 QQBOT_TOOL_SEARCH_URL，支持 {q} 占位符。';
      try {
        const url = fill(config.tools.searchUrl, { q: query });
        return extractJsonText(await fetchText(url)).slice(0, 800);
      } catch (error) {
        return `搜索失败: ${error instanceof Error ? error.message : String(error)}`;
      }
    },
  });

  router.register({
    name: '群报',
    aliases: ['日报', '群日报'],
    description: '生成群聊日报（基于本地消息与命令记录）',
    cooldownMs: 5000,
    markdown: true,
    handler: async ({ ctx }) => {
      if (ctx.scene !== 'group') return '群报只能在群里查看';
      const [messages, members, usage] = await Promise.all([
        db.getMessages(1000), db.getMembers(200), db.getCommandUsage(500),
      ]);
      const groupMessages = messages.filter((item) => item.groupOpenid === ctx.targetOpenid);
      const active = members
        .filter((item) => item.scene === 'group')
        .sort((a, b) => b.messageCount - a.messageCount)
        .slice(0, 8);
      const commands = usage.reduce<Record<string, number>>((acc, item) => {
        acc[item.command] = (acc[item.command] ?? 0) + 1;
        return acc;
      }, {});
      const topCommands = Object.entries(commands).sort((a, b) => b[1] - a[1]).slice(0, 8);
      const date = new Date().toLocaleDateString('zh-CN', { timeZone: 'Asia/Shanghai' });
      return [
        `# 群聊日报 · ${date}`,
        '',
        `> 记录消息 ${groupMessages.length} 条，活跃成员 ${active.length} 位`,
        '',
        '**活跃榜**',
        ...active.map((item, index) => `${index + 1}. ${item.name} · ${item.messageCount} 条`),
        '',
        '**常用指令**',
        ...(topCommands.length ? topCommands.map(([name, count]) => `- /${name} × ${count}`) : ['- 暂无']),
      ].join('\n');
    },
  });

  router.register({
    name: '词云',
    description: '群聊热词 Top 20（文字版柱状图）',
    cooldownMs: 5000,
    markdown: true,
    handler: async ({ ctx }) => {
      if (ctx.scene !== 'group') return '词云只能在群里查看';
      const messages = await db.getMessages(1000);
      const texts = messages
        .filter((item) => item.groupOpenid === ctx.targetOpenid)
        .map((item) => item.content)
        .filter(Boolean);
      const blocked = settings?.get().wordcloud?.blocked ?? [];
      const words = wordFrequency(texts, blocked);
      if (words.length === 0) return '消息太少，还统计不出热词（或全被屏蔽词挡掉了，可发 /词云屏蔽 列表 看看）';
      const max = words[0]![1];
      return [
        '# 群聊热词 Top 20', '',
        ...words.map(([word, count], index) =>
          `${String(index + 1).padStart(2)}. ${word.padEnd(6, ' ')} ${'█'.repeat(Math.max(1, Math.round((count / max) * 20)))} ${count}`,
        ),
        '',
        `> 已屏蔽 ${blocked.length} 个词，/词云屏蔽 列表 查看`,
      ].join('\n');
    },
  });

  router.register({
    name: '词云屏蔽',
    description: '管理员：/词云屏蔽 [列表|加 词|删 词|重置|清空]，管理词云不统计的词',
    adminOnly: true,
    cooldownMs: 500,
    handler: async ({ rawArgs }) => {
      if (!settings) return '当前环境不能保存屏蔽词';
      const [action, ...rest] = rawArgs.trim().split(/[\s,，、]+/).filter(Boolean);
      const current = settings.get().wordcloud?.blocked ?? [];
      const save = async (list: string[]): Promise<string> => {
        const result = await settings.update({ wordcloud: { blocked: list } }, '群命令 /词云屏蔽');
        if (!result.ok) return `保存失败：${result.errors.join('；')}`;
        return `已保存，当前屏蔽 ${result.value.wordcloud.blocked.length} 个词`;
      };
      if (!action || action === '列表' || action === 'list') {
        return current.length
          ? `词云屏蔽词（${current.length}）：\n${current.join('、')}\n\n用法：/词云屏蔽 加 词1 词2 / 删 词1 / 重置 / 清空`
          : '词云还没设屏蔽词。用法：/词云屏蔽 加 词1 词2';
      }
      if (action === '重置') return save([...settings.defaults.wordcloud.blocked]);
      if (action === '清空') return save([]);
      const words = rest.map((word) => word.trim()).filter(Boolean);
      if (!words.length) return '用法：/词云屏蔽 加 词1 词2 / 删 词1 词2（也可用逗号隔开）';
      if (action === '加' || action === 'add') {
        const next = [...current];
        for (const word of words) if (!next.includes(word)) next.push(word);
        return save(next);
      }
      if (action === '删' || action === 'del' || action === '移除') {
        const next = current.filter((word) => !words.includes(word));
        return next.length === current.length
          ? `这些词没在屏蔽列表里：${words.join('、')}`
          : save(next);
      }
      return '用法：/词云屏蔽 列表 / 加 词 / 删 词 / 重置 / 清空';
    },
  });
}
