import type { Router } from '../router';
import type { BotDatabase } from '../db';
import type { OutgoingMessage } from '../types';
import { buildDailyFortune, formatDailyFortuneMarkdown } from '../fortune';

/** 把一段 markdown 包成可直接 return 的消息对象，任何命令都能用。 */
export function markdownMessage(content: string): OutgoingMessage {
  return { msg_type: 2, markdown: { content } };
}

/** 模板渲染上下文：能用真实数据就用，拿不到就退回示例。 */
export interface MarkdownContext {
  /** 发送者昵称 */
  name: string;
  /** 签到表主键（scene:openid） */
  key: string;
  now: Date;
  db: BotDatabase;
}

export interface MarkdownTemplate {
  key: string;
  aliases?: string[];
  title: string;
  description: string;
  build: (ctx: MarkdownContext) => string | Promise<string>;
}

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

function dateOf(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** 稳定哈希：同一个人同一天抽到同一个结果，避免刷新就变。 */
function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function pick<T>(list: readonly T[], seed: number): T {
  return list[seed % list.length]!;
}

const QUOTES = [
  '我明天一定早睡',
  '这次真的只挖一格',
  '我就看一眼，不拿',
  '这个红石肯定能跑',
  '我不生气，我只是记下来了',
  '最后一次，真的最后一次',
] as const;

/** 效果展示：一条消息把这套 markdown 能用的语法全过一遍。 */
const SHOW: MarkdownTemplate = {
  key: 'show',
  title: '效果展示',
  description: '标题、加粗、链接、列表、引用、分割线、代码块',
  build: () =>
    [
      '# Markdown 试验田 🐳',
      '',
      '**加粗** · *斜体* · ~~删除线~~ · `行内代码`',
      '[点这里去开放平台文档](https://bot.q.qq.com/wiki/)',
      '',
      '## 今日清单',
      '- 签到领南瓜币',
      '- 挖矿别站 TNT 上',
      '- 23 点前睡觉（做不到）',
      '',
      '> 引用：鱼片说今晚一定早睡',
      '',
      '---',
      '',
      '```js',
      "console.log('咕～');",
      '```',
      '',
      '更多排版：`/md模板`',
    ].join('\n'),
};

const CHECKIN: MarkdownTemplate = {
  key: 'checkin',
  aliases: ['签到'],
  title: '签到卡片',
  description: '读你的真实签到记录，做成卡片',
  build: async ({ key, name, db, now }) => {
    const openid = String(key ?? '').includes(':') ? String(key).slice(String(key).indexOf(':') + 1) : String(key ?? '');
    const [record, unified] = await Promise.all([
      db.getCheckin(key),
      db.persistent !== false && typeof db.getUnifiedCheckin === 'function' ? db.getUnifiedCheckin(openid) : Promise.resolve(null),
    ]);
    if (!record && !unified) {
      return [
        '# 还没签到 咕',
        '',
        '先发 `/签到` 领一份，再回来看看这张卡片长什么样',
        '',
        `> 现在的时间：${dateOf(now)}`,
      ].join('\n');
    }
    const total = unified?.points ?? record?.points ?? 0;
    return [
      '# ✅ 签到卡片',
      '',
      `**${record?.name || unified?.name || name}** 的签到记录`,
      '',
      `- 总积分：**${total}**`,
      `- 连续签到：**${record?.streak ?? unified?.streak ?? 0}** 天`,
      `- 累计签到：**${record?.total ?? unified?.total ?? 0}** 次`,
      '',
      `> 数据来自 bot_checkins · ${dateOf(now)}`,
    ].join('\n');
  },
};

const RANK: MarkdownTemplate = {
  key: 'rank',
  aliases: ['排行', '积分榜'],
  title: '积分榜',
  description: '取总积分榜前 5 名，金银铜牌排版',
  build: async ({ db }) => {
    const top = db.persistent !== false && typeof db.listUnifiedCheckins === 'function'
      ? await db.listUnifiedCheckins(5)
      : await db.getCheckins(5);
    if (top.length === 0) return '# 积分榜\n\n还没有人签到或钓鱼获得积分，抢个头名？';
    const medals = ['🥇', '🥈', '🥉', '4.', '5.'];
    const lines = top
      .slice(0, 5)
      .map((row, index) => `${medals[index]} **${row.name || row.key}** — ${row.points} 分（连续 ${row.streak} 天）`);
    return ['# 🏆 总积分榜', '', ...lines, '', '> 签到、钓鱼、游戏与活动积分统一累加'].join('\n');
  },
};

const LUCK: MarkdownTemplate = {
  key: 'luck',
  aliases: ['运势'],
  title: '今日运势',
  description: '按用户+日期算，同一天结果固定（与 /运势 同一套语料）',
  build: ({ name, key, now }) => {
    const result = buildDailyFortune({ key: key || name, name, date: dateOf(now) });
    return formatDailyFortuneMarkdown(name, result);
  },
};

const NOTICE: MarkdownTemplate = {
  key: 'notice',
  aliases: ['公告'],
  title: '维护公告',
  description: '带时间、范围、影响的公告模板',
  build: ({ now }) =>
    [
      '# 📢 服务器维护公告',
      '',
      `**时间**：${dateOf(now)} 23:00 - 23:30`,
      '**范围**：南瓜生存服全服',
      '',
      '- 请提前下线，存档会自动保存',
      '- 领地、背包、金币不受影响',
      '',
      '> 维护期间机器人也打盹，命令可能没反应',
    ].join('\n'),
};

const STATUS: MarkdownTemplate = {
  key: 'status',
  aliases: ['状态'],
  title: '服务器状态',
  description: '在线人数 / 版本 / 延迟的排版示例',
  build: () =>
    [
      '# 🎮 南瓜生存服',
      '',
      '- 状态：**在线**',
      '- 在线人数：**3 / 20**',
      '- 版本：**1.21.11** · 基岩互通',
      '- 延迟：**32 ms**',
      '',
      '> 这是排版示例，接上 Plan / RCON 后换成真实数据',
    ].join('\n'),
};

const MEME: MarkdownTemplate = {
  key: 'meme',
  aliases: ['整活', '鱼言'],
  title: '今日鱼言',
  description: '随机一句群友常用借口',
  build: ({ name, now }) => {
    const seed = hash(`${name}:${dateOf(now)}:quote`);
    const quote = pick(QUOTES, seed);
    const day = (seed % 6) + 1;
    return [
      '# 今日鱼言',
      '',
      `**${name}** 刚刚说：`,
      '',
      `> 「${quote}」`,
      '',
      `~~第 ${day} 天了~~`,
    ].join('\n');
  },
};

const ERROR: MarkdownTemplate = {
  key: 'error',
  aliases: ['报错'],
  title: '报错卡',
  description: '行内代码 + 建议列表',
  build: () =>
    [
      '# ⚠️ 出错了',
      '',
      "`Error: Cannot read properties of undefined (reading '南瓜')`",
      '',
      '- 原因：想太多',
      '- 建议：重启自己，别重启服务器',
      '',
      '> 真要报错，把日志贴给管理员',
    ].join('\n'),
};

export const MARKDOWN_TEMPLATES: readonly MarkdownTemplate[] = [
  SHOW,
  CHECKIN,
  RANK,
  LUCK,
  NOTICE,
  STATUS,
  MEME,
  ERROR,
];

export function findTemplate(input: string): MarkdownTemplate | null {
  const name = input.trim().toLowerCase();
  if (!name) return null;
  return (
    MARKDOWN_TEMPLATES.find(
      (item) => item.key === name || (item.aliases ?? []).some((alias) => alias.toLowerCase() === name),
    ) ?? null
  );
}

/** 模板目录：用 markdown 本身排版，发出去刚好能看效果。 */
export function templateCatalog(): string {
  const lines = MARKDOWN_TEMPLATES.map(
    (item) => `- **${item.key}** — ${item.title}：${item.description}`,
  );
  return [
    '# Markdown 模板',
    '',
    '发 `/md模板 名字` 直接套用：',
    '',
    ...lines,
    '',
    '> `/md 任意内容` 仍然原样发送',
  ].join('\n');
}

export function registerMarkdownFeatures(router: Router, db: BotDatabase): void {
  router.register({
    name: 'md模板',
    aliases: ['mdtpl'],
    description: 'Markdown 模板：/md模板 [名字]，不带名字看目录',
    cooldownMs: 1500,
    handler: async ({ ctx, bot, rawArgs }) => {
      const input = rawArgs.trim();
      const send = async (content: string): Promise<void> => {
        try {
          await bot.replyMarkdown(ctx, content);
        } catch (error) {
          bot.logger?.warn('Markdown 模板发送失败，降级为纯文本', { error: String(error) });
          await bot.reply(ctx, content);
        }
      };
      if (!input) {
        await send(templateCatalog());
        return;
      }
      const template = findTemplate(input);
      if (!template) {
        await send(`没找到模板「${input}」，先看目录：\n\n${templateCatalog()}`);
        return;
      }
      const content = await template.build({
        name: ctx.authorName,
        key: `${ctx.scene}:${ctx.userOpenid}`,
        now: new Date(),
        db,
      });
      await send(content);
    },
  });
}
