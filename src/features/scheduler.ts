import type { Router } from '../router';
import type { BotDatabase, ScheduleRow } from '../db';
import type { Logger } from '../logger';
import type { QQBot } from '../bot';
import { parseSceneToken, resolveSceneTarget } from '../target';
import { TZ_OFFSET, toMysqlDate } from '../timeutil';
import { MORNING_PREFIX, sendMorning } from './morning';
import { NIGHT_PREFIX, sendNight } from './night';
import { isActivitySchedule, sendActivityReminder } from './activity';
import { runFunDigestTick } from './funpush';
import { runGalleryPruneTick } from './galleryprune';
import { runPumpkinExchangeTick } from './pumpkin';

export { toMysqlDate };

export function parseAt(spec: string): number | null {
  const text = spec.trim().replace(' ', 'T');
  const normalized = /(?:Z|[+-]\d{2}:\d{2})$/.test(text) ? text : `${text}+08:00`;
  const value = new Date(normalized).getTime();
  return Number.isFinite(value) ? value : null;
}

export function nextDaily(spec: string, from = Date.now()): number | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec(spec.trim());
  if (!match) return null;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (hour > 23 || minute > 59) return null;
  const nowLocal = new Date(from + TZ_OFFSET);
  const candidate = new Date(Date.UTC(
    nowLocal.getUTCFullYear(), nowLocal.getUTCMonth(), nowLocal.getUTCDate(), hour - 8, minute, 0,
  )).getTime();
  return candidate > from ? candidate : candidate + 86_400_000;
}

export function nextEvery(spec: string, from = Date.now()): number | null {
  const minutes = Number(spec);
  if (!Number.isInteger(minutes) || minutes < 1 || minutes > 43200) return null;
  return from + minutes * 60_000;
}

/** 计算下一次执行时间；at 类型返回 null 并停用。 */
export function scheduleNext(row: ScheduleRow, from = Date.now()): { nextRun: string | null; enabled: boolean } | null {
  if (row.kind === 'daily') {
    const value = nextDaily(row.spec, from);
    return value ? { nextRun: toMysqlDate(value), enabled: true } : null;
  }
  if (row.kind === 'every') {
    const value = nextEvery(row.spec, from);
    return value ? { nextRun: toMysqlDate(value), enabled: true } : null;
  }
  return { nextRun: null, enabled: false };
}

/** RSS/Atom 极简解析：只取 item/entry 的标题与链接，不依赖 XML 库。 */
export function parseFeed(xml: string): Array<{ guid: string; title: string; link: string }> {
  const blocks = [...xml.matchAll(/<(item|entry)\b[\s\S]*?<\/\1>/gi)].map((match) => match[0]);
  return blocks.map((block) => {
    const pick = (tag: string): string => {
      const match = new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`, 'i').exec(block);
      return match ? match[1]!.replace(/<!\[CDATA\[|\]\]>/g, '').replace(/<[^>]+>/g, '').trim() : '';
    };
    const title = pick('title');
    const linkMatch = /<link\b[^>]*href=["']([^"']+)["']/i.exec(block) ?? /<link\b[^>]*>([\s\S]*?)<\/link>/i.exec(block);
    const link = (linkMatch?.[1] ?? '').trim();
    return { guid: pick('guid') || link || title, title, link };
  }).filter((item) => item.title);
}

/**
 * 执行一条定时任务的内容分发：活动提醒 / 早安 / 晚安 / 纯文本。
 * 调度器和后台「立即执行」都走这里，保证两边行为一致。
 * 返回 true 表示这条任务应当就地停用（活动提醒是终态）。
 */
export async function dispatchSchedule(
  bot: QQBot,
  db: BotDatabase,
  row: ScheduleRow,
): Promise<{ terminal: boolean; kind: string }> {
  if (isActivitySchedule(row.content)) {
    const sent = await sendActivityReminder(bot, db, row);
    return { terminal: true, kind: sent ? 'activity' : 'activity-skip' };
  }
  if (row.content.startsWith(MORNING_PREFIX)) {
    await sendMorning(bot, db, row.scene, row.openid, row.content);
    return { terminal: false, kind: 'morning' };
  }
  if (row.content.startsWith(NIGHT_PREFIX)) {
    await sendNight(bot, db, row.scene, row.openid, row.content);
    return { terminal: false, kind: 'night' };
  }
  await bot.sendTo(row.scene, row.openid, { msg_type: 0, content: row.content });
  return { terminal: false, kind: 'text' };
}

export class Scheduler {
  private timer?: NodeJS.Timeout;
  private feedTimer?: NodeJS.Timeout;
  private readonly log: Logger;

  constructor(
    private readonly bot: QQBot,
    private readonly db: BotDatabase,
    logger: Logger,
  ) {
    this.log = logger.child('scheduler');
  }

  start(): void {
    this.stop();
    this.timer = setInterval(() => { void this.tick(); }, 30_000);
    this.feedTimer = setInterval(() => { void this.pollFeeds(); }, 10 * 60_000);
    this.log.info('定时任务调度已启动');
  }

  stop(): void {
    if (this.timer) clearInterval(this.timer);
    if (this.feedTimer) clearInterval(this.feedTimer);
    this.timer = undefined;
    this.feedTimer = undefined;
  }

  async tick(): Promise<void> {
    try {
      // 活动状态推进：到点自动「报名截止 → 进行中 → 已结束」，不依赖有人发命令。
      try {
        await this.db.tickActivities();
      } catch (error) {
        this.log.warn('活动状态推进失败', { error: String(error) });
      }

      const due = await this.db.getDueSchedules();
      for (const row of due) {
        try {
          const result = await dispatchSchedule(this.bot, this.db, row);
          if (result.terminal) {
            // 活动已结束/取消，或提醒过期太久：停掉这条，不再反复触发。
            await this.db.updateScheduleRun(row.id, null, false);
            this.log.info('活动提醒已处理', { id: row.id, scene: row.scene, kind: result.kind });
            continue;
          }
          const next = scheduleNext(row);
          await this.db.updateScheduleRun(row.id, next?.nextRun ?? null, next?.enabled ?? false);
          this.log.info('定时任务已执行', { id: row.id, scene: row.scene, kind: result.kind });
        } catch (error) {
          this.log.warn('定时任务执行失败', { id: row.id, error: String(error) });
        }
      }

      // 每日玩法播报：网页勾了群、到点且今天没发过 → 发一条「今日玩法速报」。
      try {
        await runFunDigestTick(this.bot, this.db, this.log);
      } catch (error) {
        this.log.warn('每日玩法播报扫描失败', { error: String(error) });
      }

      // 图库过期链接自动清除：按保留策略定时清掉还没缓存到磁盘的外链登记（开关 / 间隔看 gallery.auto_prune）。
      try {
        await runGalleryPruneTick(this.db, this.log);
      } catch (error) {
        this.log.warn('图库过期链接自动清除失败', { error: String(error) });
      }

      // 积分兑换南瓜币：每日定时 / 周期定时默认关闭，开启后到点自动执行 1:N 兑换。
      try {
        await runPumpkinExchangeTick(this.bot, this.db, this.log);
      } catch (error) {
        this.log.warn('积分兑换南瓜币定时任务失败', { error: String(error) });
      }
    } catch (error) {
      this.log.warn('定时任务扫描失败', { error: String(error) });
    }
  }

  async pollFeeds(): Promise<void> {
    try {
      const feeds = await this.db.getFeeds(50);
      for (const feed of feeds) {
        try {
          const response = await fetch(feed.url, { signal: AbortSignal.timeout(15_000) });
          if (!response.ok) continue;
          const xml = await response.text();
          const items = parseFeed(xml).filter((item) => !feed.keyword || item.title.includes(feed.keyword));
          const lastIndex = feed.lastGuid ? items.findIndex((item) => item.guid === feed.lastGuid) : -1;
          const fresh = lastIndex >= 0 ? items.slice(0, lastIndex) : items.slice(0, 3);
          for (const item of fresh.reverse().slice(0, 3)) {
            await this.bot.sendTo(feed.scene, feed.openid, {
              msg_type: 0,
              content: `📰 ${item.title}${item.link ? `\n${item.link}` : ''}`,
            });
          }
          if (items[0]) await this.db.updateFeedGuid(feed.id, items[0].guid);
        } catch (error) {
          this.log.warn('订阅拉取失败', { id: feed.id, error: String(error) });
        }
      }
    } catch (error) {
      this.log.warn('订阅扫描失败', { error: String(error) });
    }
  }
}

export function registerSchedulerCommands(router: Router, db: BotDatabase): void {
  router.register({
    name: '提醒',
    aliases: ['定时'],
    description: '一次性提醒：/提醒 [@某人|昵称|group 本群] 2026-12-04T10:00 内容',
    cooldownMs: 500,
    handler: async ({ ctx, rawArgs }) => {
      const usage = [
        '用法：',
        '/提醒 2026-12-04T10:00 内容         → 提醒当前会话',
        '/提醒 @群友 2026-12-04T10:00 内容   → 私聊提醒他',
        '/提醒 昵称 2026-12-04T10:00 内容    → 同上（也认 OpenID）',
        '/提醒 group 本群 2026-12-04T10:00 内容',
      ].join('\n');

      // 先定位时间，前面是目标、后面是内容，避免目标名与时间抢位置。
      const matched = /(\d{4}-\d{2}-\d{2})[T ](\d{1,2}:\d{2}(?::\d{2})?)/.exec(rawArgs);
      if (!matched) return usage;
      const spec = `${matched[1]}T${matched[2]}`;
      const before = rawArgs.slice(0, matched.index).trim();
      const content = rawArgs.slice(matched.index + matched[0].length).trim();
      if (!content) return `${usage}\n\n提醒内容不能为空`;

      const scene = before ? parseSceneToken(before.split(/\s+/)[0]) : null;
      const targetToken = scene
        ? before.split(/\s+/).slice(1).join(' ').trim()
        : before;

      const target = await resolveSceneTarget(ctx, db, scene ?? undefined, targetToken || undefined);
      if (target.error || !target.openid) {
        return `${target.error ?? '没找到提醒对象'}\n\n${usage}`;
      }

      const at = parseAt(spec);
      if (!at || at <= Date.now()) return '时间必须是未来的时刻，例如 2026-12-04T10:00';
      const row = await db.addSchedule({
        scene: target.scene, openid: target.openid, kind: 'at', spec, content,
        enabled: true, nextRun: toMysqlDate(at), createdBy: ctx.userOpenid,
      });
      return `已设置提醒 #${row.id}，将于 ${spec} 提醒${target.label}`;
    },
  });

  router.register({
    name: '每天',
    description: '每天定时：/每天 09:00 内容（不支持秒级）',
    cooldownMs: 500,
    handler: async ({ ctx, rawArgs }) => {
      const [spec, ...rest] = rawArgs.trim().split(/\s+/);
      const content = rest.join(' ');
      const value = nextDaily(spec ?? '');
      if (!value || !content) return '用法: /每天 HH:MM 内容';
      const row = await db.addSchedule({
        scene: ctx.scene, openid: ctx.targetOpenid, kind: 'daily', spec: spec!, content,
        enabled: true, nextRun: toMysqlDate(value), createdBy: ctx.userOpenid,
      });
      return `已设置每天任务 #${row.id}，首次 ${spec}`;
    },
  });

  router.register({
    name: '每分',
    description: '每隔 N 分钟：/每分 30 内容',
    cooldownMs: 500,
    handler: async ({ ctx, rawArgs }) => {
      const [spec, ...rest] = rawArgs.trim().split(/\s+/);
      const content = rest.join(' ');
      const value = nextEvery(spec ?? '');
      if (!value || !content) return '用法: /每分 <1-43200> 内容';
      const row = await db.addSchedule({
        scene: ctx.scene, openid: ctx.targetOpenid, kind: 'every', spec: spec!, content,
        enabled: true, nextRun: toMysqlDate(value), createdBy: ctx.userOpenid,
      });
      return `已设置周期任务 #${row.id}，每 ${spec} 分钟`;
    },
  });

  router.register({
    name: '任务列表',
    aliases: ['任务'],
    description: '查看定时任务',
    handler: async () => {
      const rows = await db.getSchedules(50);
      if (rows.length === 0) return '还没有定时任务';
      return rows.map((row) =>
        `#${row.id} [${row.kind}:${row.spec}] ${row.enabled ? '启用' : '停用'} 下次 ${row.nextRun || '—'} ${row.content.slice(0, 30)}`,
      ).join('\n');
    },
  });

  router.register({
    name: '任务删',
    description: '删除定时任务：/任务删 <id>',
    adminOnly: true,
    handler: async ({ rawArgs }) => {
      const id = Number(rawArgs.trim());
      if (!Number.isInteger(id) || id <= 0) return '用法: /任务删 <id>';
      return (await db.deleteSchedule(id)) ? `已删除任务 ${id}` : `没找到任务 ${id}`;
    },
  });

  router.register({
    name: '订阅',
    description: 'RSS/Atom 订阅：/订阅 <URL> [关键词]（当前会话）',
    adminOnly: true,
    handler: async ({ ctx, rawArgs }) => {
      const [url, ...rest] = rawArgs.trim().split(/\s+/);
      if (!url || !/^https?:\/\//i.test(url)) return '用法: /订阅 https://example.com/rss.xml [关键词]';
      const row = await db.addFeed(ctx.scene, ctx.targetOpenid, url, rest.join(' '));
      return `已订阅 #${row.id}，每 10 分钟拉取一次，新条目发到当前会话`;
    },
  });

  router.register({
    name: '订阅列表',
    description: '查看 RSS 订阅',
    handler: async () => {
      const rows = await db.getFeeds(50);
      if (rows.length === 0) return '还没有订阅';
      return rows.map((row) => `#${row.id} ${row.url}${row.keyword ? `（关键词 ${row.keyword}）` : ''}`).join('\n');
    },
  });

  router.register({
    name: '订阅删',
    description: '删除订阅：/订阅删 <id>',
    adminOnly: true,
    handler: async ({ rawArgs }) => {
      const id = Number(rawArgs.trim());
      if (!Number.isInteger(id) || id <= 0) return '用法: /订阅删 <id>';
      return (await db.deleteFeed(id)) ? `已删除订阅 ${id}` : `没找到订阅 ${id}`;
    },
  });
}
