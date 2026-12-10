import type { Router } from '../router';
import type { BotDatabase, ScheduleRow } from '../db';
import type { QQBot } from '../bot';
import type { OutgoingMessage, Scene } from '../types';
import { nextDaily, toMysqlDate } from './scheduler';
import {
  describeGreetingStats, imageMarkdown, peekGreeting, pickGreeting, type GreetingPick,
} from './greeting';

/**
 * 每日早安：内置多类文案，按「日期 + 群」确定性随机，每天一条、重启也不会重发。
 * 定时任务复用 bot_schedules（/早安开 写入 daily 08:00），Scheduler 见到 morning: 前缀就走这里。
 */

export const MORNING_PREFIX = 'morning:daily';
export const MORNING_DEFAULT_TIME = '08:00';

/** 文案库：分六类，条数多一点，连看一周不重样。 */
export const MORNING_LINES: Array<{ kind: string; text: string }> = [
  // 元气满满
  { kind: '元气', text: '早上好！今天的你，比昨天又厉害了一点点 ✨' },
  { kind: '元气', text: '叮咚～新的一天已送达，记得签收好心情！' },
  { kind: '元气', text: '太阳都起床了，你也该闪闪发光啦 ☀️' },
  { kind: '元气', text: '早安！今天也要把日子过得热气腾腾。' },
  { kind: '元气', text: '起床啦，世界在等你去掀开它的新一页 📖' },
  { kind: '元气', text: '早！元气补满，今天可以放心大胆地冲。' },
  { kind: '元气', text: '新的一天，新的存档，新的好运气 🍀' },
  { kind: '元气', text: '早安，愿你今天每一步都踩在点上。' },
  // 温柔治愈
  { kind: '治愈', text: '慢慢来，比较快。早安，别急着赶路 🌿' },
  { kind: '治愈', text: '今天不用赢过谁，只要温柔地过好自己。' },
  { kind: '治愈', text: '早安呀，窗外的风是新的，你的心事可以放一放。' },
  { kind: '治愈', text: '允许自己慢一点，世界不会因此少一块。' },
  { kind: '治愈', text: '愿你醒来的第一眼，看见的都是值得高兴的小事。' },
  { kind: '治愈', text: '把昨晚的烦恼存个档，今天从空背包出发 🎒' },
  { kind: '治愈', text: '早安，记得喝口水，也记得对自己好一点。' },
  { kind: '治愈', text: '日子是自己的， sunshine 自备 ☀️' },
  // 可爱搞怪
  { kind: '搞怪', text: '早！本鱼已上线，正在给今天加糖 🐳' },
  { kind: '搞怪', text: '起床检测：✅ 眼睛睁开 ✅ 灵魂在线 ✅ 早饭待办' },
  { kind: '搞怪', text: '早安！今天也要做一个「看起来很忙其实很快乐」的人。' },
  { kind: '搞怪', text: '叮——你的今日份好运已发放，过期不候哦 🍀' },
  { kind: '搞怪', text: '早呀，被子封印解除失败的话，就再躺五分钟吧（真的只有五分钟）。' },
  { kind: '搞怪', text: '报告：今天的精神状态已更新为「勉强可爱」✨' },
  { kind: '搞怪', text: '早安，鱼片们！本鱼先去吃早饭了，你们随意 🐟' },
  { kind: '搞怪', text: '起床啦，再不起来，早饭就要被本鱼吃光了！' },
  // MC 生存服梗
  { kind: '生存', text: '早安！今天先搓一把工具，再考虑称霸世界 ⛏️' },
  { kind: '生存', text: '新的一天，先确认：有床、有面包、有家。出发！' },
  { kind: '生存', text: '早上好，愿你的箱子永远不爆、怪物永远不拆家 🏠' },
  { kind: '生存', text: '今天的目标：挖矿不迷路，打怪不送头 💎' },
  { kind: '生存', text: '早安，记得给领地插旗，也记得给朋友留条路 🚩' },
  { kind: '生存', text: '起床第一件事：看看南瓜币涨没涨 🎃' },
  { kind: '生存', text: '今天的生存服，等你上线开荒。别让箱子等太久～' },
  { kind: '生存', text: '早！愿你的每一次出门都能满载而归，而不是被苦力怕送到家 💥' },
  // 天气季节
  { kind: '天气', text: '早安！不管窗外晴雨，心里给自己留一块晴天 ☀️' },
  { kind: '天气', text: '今天风刚好，适合把不开心吹走一点点 🌬️' },
  { kind: '天气', text: '早呀，记得看一眼天气，别让好心情被淋湿 ☔' },
  { kind: '天气', text: '清早的空气是免费的，深呼吸一口，算赚到了 🌤️' },
  { kind: '天气', text: '早安，愿你今天遇到的都是好天气和好人。' },
  { kind: '天气', text: '天亮了，云也散了，该做的事慢慢来就好 ☁️' },
  // 一句文艺
  { kind: '文艺', text: '早安。把今天过成一首短诗，不必押韵。' },
  { kind: '文艺', text: '晨光落下来的时候，一切都还来得及。' },
  { kind: '文艺', text: '愿你手中有光，眼里有人，心里有山海。' },
  { kind: '文艺', text: '每一个普通的清晨，都是生活偷偷给的礼物。' },
  { kind: '文艺', text: '早安，愿你所行皆坦途，所遇皆温柔。' },
  { kind: '文艺', text: '把日子过慢一点，阳光就能多停留一会儿。' },
];

/** 简单稳定哈希：同一天同一群选同一条，重启、多实例都不会各发各的。 */
function hash(text: string): number {
  let value = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    value ^= text.charCodeAt(i);
    value = Math.imul(value, 16777619);
  }
  return value >>> 0;
}

function dayKey(now: Date): string {
  const local = new Date(now.getTime() + 8 * 3600 * 1000);
  return local.toISOString().slice(0, 10);
}

/** 按日期 + 群确定性挑一条；seed 可用来在 /早安 预览时换一条。 */
export function pickMorningLine(seed = '', now: Date = new Date()): { kind: string; text: string } {
  const index = hash(`${dayKey(now)}|${seed}`) % MORNING_LINES.length;
  return MORNING_LINES[index]!;
}

/** 解析任务内容：morning:daily 或 morning:daily|url1,url2（图片可选）。 */
export function parseMorningContent(content: string): { prefix: string; images: string[] } {
  const [prefix, rest = ''] = String(content ?? '').split('|', 2);
  const images = rest.split(/[,，\s]+/).map((item) => item.trim()).filter((url) => /^https:\/\//i.test(url));
  return { prefix: prefix ?? MORNING_PREFIX, images };
}

export function buildMorningContent(time: string, images: string[] = []): string {
  const valid = images.filter((url) => /^https:\/\//i.test(url));
  return valid.length ? `${MORNING_PREFIX}|${valid.join(',')}` : MORNING_PREFIX;
}

function weekday(now: Date): string {
  const local = new Date(now.getTime() + 8 * 3600 * 1000);
  return ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'][local.getUTCDay()] ?? '';
}

export interface MorningMessage {
  markdown: string;
  plain: string;
}

/**
 * 生成早安消息：有配图时 markdown 内嵌图片（官方 ![text #宽 #高](url) 语法）。
 * image 优先用图库挑出来的那张，没有才退回任务内容里写死的链接（兼容 /早安图）。
 */
export function morningMessage(
  content: string,
  seed = '',
  now: Date = new Date(),
  image: GreetingPick | null = null,
): MorningMessage {
  const line = pickMorningLine(seed, now);
  const { images } = parseMorningContent(content);
  const fallback = images.length ? images[hash(seed + dayKey(now)) % images.length]! : '';
  const date = dayKey(now);
  const heading = `# ☀️ 早安 · ${weekday(now)}`;
  const meta = `> ${date} · ${line.kind} · 新的一天，慢慢来`;
  const plain = `${heading.replace(/^# /, '')}\n${meta.replace(/^> /, '')}\n${line.text}`;
  const picture = image
    ? imageMarkdown('晨光', image)
    : fallback ? `![晨光 #600px #340px](${fallback})` : '';
  const markdown = [
    heading,
    '',
    meta,
    '',
    line.text,
    '',
    ...(picture ? [picture, ''] : []),
    '---',
    '',
    '> 今天也要开开心心呀 ✨',
  ].join('\n');
  return { markdown, plain };
}

/** 定时发送：Markdown 带图，失败退纯文本，保证早安一定发得出去。 */
export async function sendMorning(
  bot: QQBot,
  db: BotDatabase,
  scene: Scene,
  openid: string,
  content: string,
  now: Date = new Date(),
): Promise<'markdown' | 'plain'> {
  const image = await pickGreeting(db, 'morning');
  const message = morningMessage(content, openid, now, image);
  const outgoing: OutgoingMessage = { msg_type: 2, markdown: { content: message.markdown } };
  try {
    await bot.sendTo(scene, openid, outgoing);
    return 'markdown';
  } catch {
    await bot.sendTo(scene, openid, { msg_type: 0, content: message.plain });
    return 'plain';
  }
}

/** 找当前会话已有的早安任务（一个群只留一条，避免重复发）。 */
async function existing(db: BotDatabase, scene: Scene, openid: string): Promise<ScheduleRow[]> {
  const rows = await db.getSchedules(200);
  return rows.filter((row) => row.scene === scene && row.openid === openid && row.content.startsWith('morning:'));
}

export function registerMorningCommands(router: Router, db: BotDatabase): void {
  router.register({
    name: '早安',
    aliases: ['morning'],
    description: '立刻发一条早安（随机文案，带配图则内嵌图片）',
    cooldownMs: 1000,
    handler: async ({ ctx, bot, rawArgs }) => {
      const rows = await existing(db, ctx.scene, ctx.targetOpenid);
      const content = rows[0]?.content ?? MORNING_PREFIX;
      const seed = rawArgs.trim() || ctx.userOpenid;
      const image = await peekGreeting(db, 'morning', seed);
      const message = morningMessage(content, seed, new Date(), image);
      try {
        await bot.sendTo(ctx.scene, ctx.targetOpenid, { msg_type: 2, markdown: { content: message.markdown } });
      } catch {
        await bot.reply(ctx, message.plain);
      }
    },
  });

  router.register({
    name: '早安开',
    description: '每天定时早安：/早安开 [08:00]（默认早上 8 点，本群）',
    adminOnly: true,
    cooldownMs: 500,
    handler: async ({ ctx, rawArgs }) => {
      const spec = rawArgs.trim().split(/\s+/)[0] || MORNING_DEFAULT_TIME;
      const next = nextDaily(spec);
      if (!next) return '时间格式不对，例如 /早安开 08:00';
      const rows = await existing(db, ctx.scene, ctx.targetOpenid);
      const content = rows[0]?.content ?? MORNING_PREFIX;
      for (const row of rows) await db.deleteSchedule(row.id);
      const created = await db.addSchedule({
        scene: ctx.scene, openid: ctx.targetOpenid, kind: 'daily', spec,
        content, enabled: true, nextRun: toMysqlDate(next), createdBy: ctx.userOpenid,
      });
      return `每天早上 ${spec} 发一条早安已开启（任务 #${created.id}，随机文案不重样）。\n用 /早安图 https://图片地址 可以加配图，/早安关 关闭。`;
    },
  });

  router.register({
    name: '早安关',
    description: '关闭本群每日早安',
    adminOnly: true,
    cooldownMs: 500,
    handler: async ({ ctx }) => {
      const rows = await existing(db, ctx.scene, ctx.targetOpenid);
      if (!rows.length) return '本群没有开启每日早安';
      for (const row of rows) await db.deleteSchedule(row.id);
      return `已关闭每日早安（删掉 ${rows.length} 条任务）`;
    },
  });

  router.register({
    name: '早安图',
    description: '设置/取消早安配图：/早安图 https://…（多个用逗号隔开），/早安图 off',
    adminOnly: true,
    cooldownMs: 500,
    handler: async ({ ctx, rawArgs }) => {
      const rows = await existing(db, ctx.scene, ctx.targetOpenid);
      if (!rows.length) return '先用 /早安开 开启每日早安';
      const spec = rows[0]!;
      const arg = rawArgs.trim();
      const images = /^(off|关闭|无|clear)$/i.test(arg) ? [] : arg.split(/[,，\s]+/).filter(Boolean);
      const bad = images.filter((url) => !/^https:\/\//i.test(url));
      if (bad.length) return '图片链接要用 https:// 开头（QQ 平台会下载转存）；填 off 可取消配图。';
      const content = buildMorningContent(spec.spec, images);
      await db.updateScheduleContent(spec.id, content);
      return images.length
        ? `已设置 ${images.length} 张早安配图，每天随机选一张内嵌到 markdown 里。`
        : '已取消早安配图，恢复纯文字早安。';
    },
  });
}
