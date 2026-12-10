import type { Router } from '../router';
import type { BotDatabase, ScheduleRow } from '../db';
import type { QQBot } from '../bot';
import type { OutgoingMessage, Scene } from '../types';
import { nextDaily, toMysqlDate } from './scheduler';
import { imageMarkdown, peekGreeting, pickGreeting, type GreetingPick } from './greeting';

/**
 * 每日晚安：与早安对称，默认 23:30。
 * 定时任务复用 bot_schedules（/晚安开 写入 daily 23:30），Scheduler 见到 night: 前缀走这里。
 * 配图走同一个图库（kind = night / both），每发一次换一张，最少使用优先。
 */

export const NIGHT_PREFIX = 'night:daily';
export const NIGHT_DEFAULT_TIME = '23:30';

/** 文案库：分六类，够看半个月不重样。 */
export const NIGHT_LINES: Array<{ kind: string; text: string }> = [
  // 温柔
  { kind: '温柔', text: '今天到这里就很好啦，晚安 🌙' },
  { kind: '温柔', text: '把手机放下，把心事也放下，晚安。' },
  { kind: '温柔', text: '夜晚很温柔，愿你也是。' },
  { kind: '温柔', text: '睡吧，明天的事交给明天的你。' },
  { kind: '温柔', text: '关灯之前，先对自己说一句「今天辛苦啦」。' },
  { kind: '温柔', text: '愿你被这个世界温柔以待，晚安。' },
  { kind: '温柔', text: '不用把每一天都过成满分，及格也值得睡个好觉。' },
  { kind: '温柔', text: '晚安，把今天没说完的话，留给明天慢慢讲。' },
  // 搞怪
  { kind: '搞怪', text: '晚安！本鱼要沉到水底睡觉了 🐟' },
  { kind: '搞怪', text: '报告：今日电量已耗尽，正在充电中 🔋' },
  { kind: '搞怪', text: '睡前检测：✅ 刷牙 ✅ 关灯 ✅ 手机 —— 喂，放下！' },
  { kind: '搞怪', text: '被子已经就位，请本体速速归队！' },
  { kind: '搞怪', text: '晚安，梦里也要记得本鱼，不然扣你南瓜币 🎃' },
  { kind: '搞怪', text: '今日份营业结束，明天继续可爱（大概）。' },
  { kind: '搞怪', text: '已开启睡眠模式，有事请留言，明早一起看 📮' },
  { kind: '搞怪', text: '晚安，别熬了，再熬就变成熬夜冠军（没有奖品）。' },
  // MC 夜
  { kind: '生存', text: '晚安，记得 /sleep，不然怪会来找你 🧟' },
  { kind: '生存', text: '睡前检查：火把点好、门关好、箱子锁好。' },
  { kind: '生存', text: '夜深了，游戏明天再打，觉只有一个晚上。' },
  { kind: '生存', text: '愿你今晚的梦，像出生点一样安全。' },
  { kind: '生存', text: '晚安，愿你的领地今夜无人造访 🚩' },
  { kind: '生存', text: '下线前记得把南瓜币存进箱子，梦里别惦记了 💰' },
  { kind: '生存', text: '今晚不做苦力怕的邻居，早点回家睡觉 💥' },
  { kind: '生存', text: '晚安，明天上线继续挖矿，今天先挖到枕头里。' },
  // 星空
  { kind: '星空', text: '星星今晚值班，替你看着整个世界。' },
  { kind: '星空', text: '晚安，把烦恼折成纸船，让它顺着夜色漂走。' },
  { kind: '星空', text: '月亮很亮，但不如你睡着时安静。' },
  { kind: '星空', text: '愿你今晚看到的最后一眼，都是温柔的光。' },
  { kind: '星空', text: '夜色把世界收起来了，你也该收一收心。' },
  { kind: '星空', text: '晚安，愿有星星落进你的梦里。' },
  { kind: '星空', text: '今晚的月亮，替你保管所有没说出口的心事。' },
  { kind: '星空', text: '抬头看一眼夜空，然后把眼睛闭上，晚安。' },
  // 治愈
  { kind: '治愈', text: '今天不开心的话，睡一觉就翻篇了。' },
  { kind: '治愈', text: '晚安，允许自己什么都不做，也是一种休息。' },
  { kind: '治愈', text: '睡得着是本事，睡得香是福气，愿你两样都有。' },
  { kind: '治愈', text: '别把明天要用的力气，花在今天晚上的焦虑上。' },
  { kind: '治愈', text: '晚安，你已经很努力了，剩下的交给时间。' },
  { kind: '治愈', text: '愿你在被窝里，把所有委屈都化成一声叹气，然后睡去。' },
  { kind: '治愈', text: '今晚不用想明白任何事，睡饱了再说。' },
  { kind: '治愈', text: '晚安，明天醒来，天气会好的，你也会好的。' },
  // 简短
  { kind: '简短', text: '晚安，好梦。' },
  { kind: '简短', text: '早点睡，明天见。' },
  { kind: '简短', text: '睡啦，明天一起玩。' },
  { kind: '简短', text: '晚安，记得盖被子。' },
  { kind: '简短', text: '今天结束，睡觉。' },
  { kind: '简短', text: '晚安，明天再说。' },
  { kind: '简短', text: '去睡吧，我守着群。' },
  { kind: '简短', text: '晚安，别做梦太累。' },
];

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

function weekday(now: Date): string {
  const local = new Date(now.getTime() + 8 * 3600 * 1000);
  return ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'][local.getUTCDay()] ?? '';
}

/** 按「日期 + 群」确定性挑一条，重启、多实例都一致。 */
export function pickNightLine(seed = '', now: Date = new Date()): { kind: string; text: string } {
  const index = hash(`night|${dayKey(now)}|${seed}`) % NIGHT_LINES.length;
  return NIGHT_LINES[index]!;
}

export interface NightMessage {
  markdown: string;
  plain: string;
}

/** 生成晚安消息：图库那张图优先，没有就纯文案。 */
export function nightMessage(
  seed = '',
  now: Date = new Date(),
  image: GreetingPick | null = null,
): NightMessage {
  const line = pickNightLine(seed, now);
  const date = dayKey(now);
  const heading = `# 🌙 晚安 · ${weekday(now)}`;
  const meta = `> ${date} · ${line.kind} · 今天到这里就很好`;
  const plain = `${heading.replace(/^# /, '')}\n${meta.replace(/^> /, '')}\n${line.text}`;
  const picture = image ? imageMarkdown('夜色', image) : '';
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
    '> 早点睡，明天见 🌌',
  ].join('\n');
  return { markdown, plain };
}

/** 定时发送：markdown 带图，失败退纯文本。 */
export async function sendNight(
  bot: QQBot,
  db: BotDatabase,
  scene: Scene,
  openid: string,
  _content = NIGHT_PREFIX,
  now: Date = new Date(),
): Promise<'markdown' | 'plain'> {
  const image = await pickGreeting(db, 'night');
  const message = nightMessage(openid, now, image);
  const outgoing: OutgoingMessage = { msg_type: 2, markdown: { content: message.markdown } };
  try {
    await bot.sendTo(scene, openid, outgoing);
    return 'markdown';
  } catch {
    await bot.sendTo(scene, openid, { msg_type: 0, content: message.plain });
    return 'plain';
  }
}

/** 找当前会话已有的晚安任务（一个群只留一条）。 */
async function existing(db: BotDatabase, scene: Scene, openid: string): Promise<ScheduleRow[]> {
  const rows = await db.getSchedules(200);
  return rows.filter((row) => row.scene === scene && row.openid === openid && row.content.startsWith('night:'));
}

export function registerNightCommands(router: Router, db: BotDatabase): void {
  router.register({
    name: '晚安',
    aliases: ['night'],
    description: '立刻发一条晚安（随机文案 + 图库配图）',
    cooldownMs: 1000,
    handler: async ({ ctx, bot, rawArgs }) => {
      const seed = rawArgs.trim() || ctx.userOpenid;
      const image = await peekGreeting(db, 'night', seed);
      const message = nightMessage(seed, new Date(), image);
      try {
        await bot.sendTo(ctx.scene, ctx.targetOpenid, { msg_type: 2, markdown: { content: message.markdown } });
      } catch {
        await bot.reply(ctx, message.plain);
      }
    },
  });

  router.register({
    name: '晚安开',
    description: '每天定时晚安：/晚安开 [23:30]（默认 23:30，本群）',
    adminOnly: true,
    cooldownMs: 500,
    handler: async ({ ctx, rawArgs }) => {
      const spec = rawArgs.trim().split(/\s+/)[0] || NIGHT_DEFAULT_TIME;
      const next = nextDaily(spec);
      if (!next) return '时间格式不对，例如 /晚安开 23:30';
      const rows = await existing(db, ctx.scene, ctx.targetOpenid);
      for (const row of rows) await db.deleteSchedule(row.id);
      const created = await db.addSchedule({
        scene: ctx.scene, openid: ctx.targetOpenid, kind: 'daily', spec,
        content: NIGHT_PREFIX, enabled: true, nextRun: toMysqlDate(next), createdBy: ctx.userOpenid,
      });
      const stats = await db.greetingImageStats();
      return `每天 ${spec} 发一条晚安已开启（任务 #${created.id}，随机文案不重样）。`
        + `\n图库现有 ${stats.enabled} 张可用，发一次换一张；去后台「图库」加图，/晚安关 关闭。`;
    },
  });

  router.register({
    name: '晚安关',
    description: '关闭本群每日晚安',
    adminOnly: true,
    cooldownMs: 500,
    handler: async ({ ctx }) => {
      const rows = await existing(db, ctx.scene, ctx.targetOpenid);
      if (!rows.length) return '本群没有开启每日晚安';
      for (const row of rows) await db.deleteSchedule(row.id);
      return `已关闭每日晚安（删掉 ${rows.length} 条任务）`;
    },
  });
}
