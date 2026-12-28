/**
 * 趣味玩法命令：群周报 / 成就 / 赛马押注 / 幸运转盘 / 数字炸弹 / 群投票 / 群宠物 / 结缘 / 每日塔罗 / 玩法导航。
 *
 * 规则函数都在 `src/fun.ts`（纯函数），数据落 MySQL（见 db.ts 的 achievements / race_bets /
 * wheel_logs / bombs / votes / vote_ballots / pets / bonds 表）；积分统一走签到积分账户
 * （`${scene}:${openid}` 为 key，和 /签到 /抽卡 同一份）。
 */
import type { Router } from '../../../router';
import type { BotDatabase } from '../../../db';


import { displayMember, resolveMemberTarget } from '../../../target';

import { bestCheckin, parseGameData, reportDateRange, weekComment } from '../helpers';

export function registerWeeklyReport(router: Router, db: BotDatabase): void {
  // ===== 群周报 =====
  router.register({
    name: '周报',
    aliases: ['我的周报', '群周报', 'weekly'],
    description: '个人群周报：本周发言、最活跃时段、常用命令、好感与战绩',
    markdown: true,
    cooldownMs: 3000,
    handler: async ({ ctx, rawArgs }) => {
      const text = rawArgs.trim();
      let openid = ctx.userOpenid;
      let name = ctx.authorName || '群友';
      if (text) {
        const target = await resolveMemberTarget(ctx, db, text, { action: '查看', allowSelf: true });
        if (target.error) return target.error;
        if (target.openid !== ctx.userOpenid) {
          openid = target.openid;
          name = target.name || displayMember('', target.openid);
        }
      }
      const { from, to, fromDay, day } = reportDateRange();
      const [stats, ck, favor, received, gameRow] = await Promise.all([
        db.weekReportStats(openid, from, to).catch(() => ({ total: 0, chars: 0, hours: [], days: [], commands: [] })),
        bestCheckin(db, openid),
        db.getBotFavor(openid).catch(() => null),
        db.getFavorReceivedOf(openid).catch(() => ({ received: 0, givers: 0 })),
        db.getGameData(openid).catch(() => null),
      ]);
      const game = parseGameData(gameRow?.dataJson);
      const topHour = [...stats.hours].sort((a, b) => b.count - a.count)[0];
      const topDay = [...stats.days].sort((a, b) => b.count - a.count)[0];
      const topCommands = stats.commands.slice(0, 3).map((item) => `${item.command}×${item.count}`).join(' · ');
      const lines = [
        `# 📊 ${name} 的群周报`,
        `> ${fromDay.slice(5)} ~ ${day.slice(5)} · 本周也要开心呀`,
        '',
        `- 💬 发言 **${stats.total}** 条 · 共 **${stats.chars}** 字`,
        topHour ? `- ⏰ 最活跃时段：**${topHour.hour} 点**（${topHour.count} 条）` : '- ⏰ 最活跃时段：这周还没发言',
        topDay ? `- 📅 最活跃的一天：**${topDay.day.slice(5)}**（${topDay.count} 条）` : '- 📅 最活跃的一天：—',
        topCommands ? `- ⌨️ 常用命令：${topCommands}` : '- ⌨️ 常用命令：还没有记录',
        `- 📆 连续签到 **${ck?.streak ?? 0}** 天 · 累计 **${ck?.total ?? 0}** 次`,
        `- 💗 对机器人好感 ${favor ? `**${favor.score} 分**` : '还没有'} · 收到群友好感 ${received.received} 分`,
        `- 🎣 钓鱼 ${Number(game.fish ?? 0)} 条 · 🃏 图鉴 ${Object.keys(game.cards ?? {}).length} 种`,
        '',
        '---',
        '',
        `本周评语：${weekComment(stats.total)}`,
        '',
        '> 发 /成就 看徽章墙 · /运势 看今天的手气',
      ];
      return lines.join('\n');
    },
  });

}



