import type { Router } from '../router';
import type { BotDatabase } from '../db';
import { buildRankResult } from './rankview';
import { FAVOR_RULES } from '../favor';
import { favorGainNote, grantBotFavor } from './favor';
import {
  buildDailyFortune, drawRandomSaying, drawRandomSign, formatDailyFortuneMarkdown, formatSignText,
} from '../fortune';

export function shanghaiDate(date = new Date()): string {
  return new Date(date.getTime() + 8 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

export function previousDate(dateStr: string): string {
  const date = new Date(`${dateStr}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() - 1);
  return date.toISOString().slice(0, 10);
}

export function dailySeed(key: string, date = shanghaiDate()): number {
  const text = `${key}|${date}`;
  let hash = 2166136261;
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function randomInt(min: number, max: number): number {
  return min + Math.floor(Math.random() * (max - min + 1));
}

export function parseDice(input: string): { notation: string; rolls: number[]; total: number } | null {
  const text = input.trim().toLowerCase();
  if (!text) return null;

  let count = 1;
  let sides = 6;
  const matched = text.match(/^(\d*)d(\d+)$/);
  if (matched) {
    count = matched[1] ? Number(matched[1]) : 1;
    sides = Number(matched[2]);
  } else {
    const countOnly = Number(text);
    if (!Number.isInteger(countOnly) || countOnly < 1 || countOnly > 20) return null;
    count = countOnly;
  }
  if (count < 1 || count > 20 || sides < 2 || sides > 100) return null;

  const rolls = Array.from({ length: count }, () => randomInt(1, sides));
  return { notation: `${count}d${sides}`, rolls, total: rolls.reduce((sum, value) => sum + value, 0) };
}

function daysUntil(target: string): number {
  const timestamp = new Date(`${target}T00:00:00+08:00`).getTime();
  return Math.ceil((timestamp - Date.now()) / 86_400_000);
}

export function registerPopularFeatures(router: Router, db: BotDatabase): void {
  router.register({
    name: '签到',
    aliases: ['checkin', 'qd'],
    description: '每日签到领积分',
    cooldownMs: 3000,
    markdown: true,
    handler: async ({ ctx }) => {
      const key = `${ctx.scene}:${ctx.userOpenid}`;
      const today = shanghaiDate();
      const before = await db.getCheckin(key);
      const result = await db.checkin(key, ctx.authorName, today, previousDate(today));
      const [record, unified] = await Promise.all([
        db.getCheckin(key),
        db.persistent !== false && typeof db.getUnifiedPoints === 'function' ? db.getUnifiedPoints(ctx.userOpenid) : Promise.resolve(null),
      ]);
      // 只有今天第一次签到才算加分，重复签到不刷好感
      const favor = before?.last === today ? null : await grantBotFavor(db, ctx, FAVOR_RULES.checkin, 'checkin');
      const note = favorGainNote(favor);
      if (!record) return `# 签到\n\n> ${result}${note ? `\n\n${note}` : ''}`;
      const totalPoints = unified?.points ?? record.points;
      const lines = [
        '# ✅ 今日签到',
        '',
        `**${record.name || ctx.authorName}** 连续 **${record.streak}** 天`,
        '',
        `- 总积分：**${totalPoints}**`,
        `- 累计签到：**${record.total}** 次`,
      ];
      if (unified && unified.points !== record.points) lines.push(`- 当前场景积分：**${record.points}**`);
      if (note) lines.push('', note);
      lines.push('', `> ${result}`);
      return lines.join('\n');
    },
  });

  router.register({
    name: '积分榜',
    aliases: ['rank', '积分', 'points'],
    description: '积分排行：/积分榜 [页码]（每页 10 名，有多少列多少）',
    markdown: true,
    handler: async ({ rawArgs }) => {
      const pageSize = 10;
      const page = Math.max(1, Number(rawArgs.trim()) || 1);
      const [top, total] = await Promise.all([
        db.persistent !== false && typeof db.listUnifiedCheckins === 'function'
          ? db.listUnifiedCheckins(pageSize, (page - 1) * pageSize)
          : db.getCheckins(pageSize, (page - 1) * pageSize),
        db.persistent !== false && typeof db.countUnifiedCheckins === 'function' ? db.countUnifiedCheckins() : db.countCheckins(),
      ]);
      if (total === 0) return '# 积分榜\n\n还没有人签到或钓鱼获得积分，抢个头名？';
      const pages = Math.max(1, Math.ceil(total / pageSize));
      if (top.length === 0) return `没有第 ${page} 页了，一共 ${pages} 页`;
      const medals = ['🥇', '🥈', '🥉'];
      const lines = top.map((record, index) => {
        const rank = (page - 1) * pageSize + index + 1;
        return `${medals[rank - 1] ?? `${rank}.`} **${record.name}** — ${record.points} 分 · 连续 ${record.streak} 天`;
      });
      return buildRankResult({
        title: '🏆 积分榜',
        meta: `共 ${total} 人 · 第 ${page}/${pages} 页`,
        lines,
        plain: ['🏆 积分榜', '──────────────────', ...lines.map((line) => line.replace(/\*\*/g, '')), '发 /签到 每天都能往上爬一点'].join('\n'),
        nav: { command: '积分榜', page, pages },
      });
    },
  });

  router.register({
    name: '我的积分',
    aliases: ['score', 'me'],
    description: '查看自己的积分',
    markdown: true,
    handler: async ({ ctx }) => {
      const key = `${ctx.scene}:${ctx.userOpenid}`;
      const [record, unified] = await Promise.all([
        db.getCheckin(key),
        db.persistent !== false && typeof db.getUnifiedPoints === 'function'
          ? db.getUnifiedPoints(ctx.userOpenid).catch(() => null)
          : Promise.resolve(null),
      ]);
      if (!record && !unified?.points) return '你还没签到过，发 `/签到` 试试';
      return [
        '# 我的积分',
        '',
        `**${record?.name || ctx.authorName}**`,
        '',
        `- 总积分：**${unified?.points ?? record?.points ?? 0}**`,
        `- 当前场景积分：**${record?.points ?? 0}**`,
        `- 其中钓鱼积分：**${unified?.fishPoints ?? 0}**`,
        `- 连续签到：**${record?.streak ?? 0}** 天`,
        `- 累计签到：**${record?.total ?? 0}** 次`,
        '',
        '> 签到、钓鱼、游戏与活动积分统一累加，可在后台「兑换南瓜币」按总积分兑换',
      ].join('\n');
    },
  });

  router.register({
    name: '倒计时',
    aliases: ['countdown', 'cd'],
    description: '/倒计时 名称 日期 或 /倒计时 查看 或 /倒计时 删除 名称',
    handler: async ({ args, ctx }) => {
      if (!args[0] || args[0] === '查看' || args[0] === 'list') {
        const items = (await db.getCountdowns())
          .map((item) => ({ ...item, days: daysUntil(item.target) }))
          .filter((item) => Number.isFinite(item.days) && item.days >= 0)
          .sort((left, right) => left.days! - right.days!)
          .slice(0, 10);
        if (items.length === 0) return '还没有倒计时。用法：/倒计时 名称 YYYY-MM-DD';
        return items.map((item) => `${item.id} ${item.name}：还有 ${item.days} 天`).join('\n');
      }

      if (args[0] === '删除' || args[0] === 'del' || args[0] === 'rm') {
        const query = args[1];
        if (!query) return '用法：/倒计时 删除 名称或ID';
        const removed = await db.deleteCountdown(query);
        return removed > 0 ? `已删除 ${removed} 个倒计时` : '没找到这个倒计时';
      }

      const name = args[0];
      const target = args[1];
      if (!target || !/^\d{4}-\d{2}-\d{2}$/.test(target)) {
        return '用法：/倒计时 名称 YYYY-MM-DD';
      }
      const days = daysUntil(target);
      if (!Number.isFinite(days) || days < 0) return '这个日期已经过去了，换个未来的吧';
      const id = Math.random().toString(36).slice(2, 8);
      await db.addCountdown(id, name, target, ctx.userOpenid, shanghaiDate());
      return `倒计时「${name}」已创建，还有 ${days} 天`;
    },
  });

  router.register({
    name: '骰子',
    aliases: ['dice', 'roll'],
    description: '/骰子 [次数]d[面数]，例如 /骰子 3d6',
    handler: ({ rawArgs }) => {
      const rolled = parseDice(rawArgs || '1');
      if (!rolled) return '用法：/骰子 [次数]d[面数]，例如 /骰子 3d6';
      return `${rolled.notation} → [${rolled.rolls.join(', ')}] 合计 ${rolled.total}`;
    },
  });

  router.register({
    name: '猜拳',
    aliases: ['rps'],
    description: '/猜拳 石头|剪刀|布',
    handler: ({ args }) => {
      const aliases: Record<string, string> = {
        石头: '石头',
        剪刀: '剪刀',
        布: '布',
        rock: '石头',
        scissors: '剪刀',
        paper: '布',
      };
      const player = aliases[(args[0] ?? '').toLowerCase()];
      if (!player) return '用法：/猜拳 石头|剪刀|布';
      const choices = ['石头', '剪刀', '布'];
      const bot = choices[randomInt(0, 2)]!;
      const won =
        (player === '石头' && bot === '剪刀') ||
        (player === '剪刀' && bot === '布') ||
        (player === '布' && bot === '石头');
      const result = player === bot ? '平局' : won ? '你赢了' : '我赢了';
      return `我出了「${bot}」，你出了「${player}」：${result}`;
    },
  });

  router.register({
    name: '硬币',
    aliases: ['coin'],
    description: '抛一枚硬币',
    handler: () => (randomInt(0, 1) === 0 ? '正面' : '反面'),
  });

  router.register({
    name: '抽签',
    aliases: ['draw'],
    description: '抽一签：观音灵签 100 签 + 每日三签 600 组里随机一签',
    handler: () => formatSignText(drawRandomSign()),
  });

  router.register({
    name: '运势',
    aliases: ['fortune'],
    description: '每日运势（每人每天固定）：评分/等级 · 今日签文 · 宜忌 · 分项运势 · 幸运锦囊 · 今日一句',
    markdown: true,
    handler: ({ ctx }) => {
      const result = buildDailyFortune({
        key: ctx.userOpenid, name: ctx.authorName, date: shanghaiDate(),
      });
      return formatDailyFortuneMarkdown(ctx.authorName, result);
    },
  });

  router.register({
    name: '随机数',
    aliases: ['random'],
    description: '/随机数 [最小值] [最大值]',
    handler: ({ args }) => {
      const first = Number(args[0]);
      const second = Number(args[1]);
      let min = 1;
      let max = 100;
      if (args.length === 1 && Number.isFinite(first)) {
        max = first;
      } else if (args.length >= 2 && Number.isFinite(first) && Number.isFinite(second)) {
        min = first;
        max = second;
      } else {
        return '用法：/随机数 [最小值] [最大值]';
      }
      min = Math.ceil(min);
      max = Math.floor(max);
      if (min > max) [min, max] = [max, min];
      if (max - min > 1_000_000) return '范围太大啦，收着点';
      return `随机数：${randomInt(min, max)}`;
    },
  });

  router.register({
    name: '一言',
    aliases: ['hitokoto'],
    description: '随机来一句金句（开源语料近两万条）',
    handler: () => {
      const saying = drawRandomSaying();
      return saying.source ? `${saying.text} —— ${saying.source}` : saying.text;
    },
  });
}
