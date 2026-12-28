/**
 * 趣味玩法命令：群周报 / 成就 / 赛马押注 / 幸运转盘 / 数字炸弹 / 群投票 / 群宠物 / 结缘 / 每日塔罗 / 玩法导航。
 *
 * 规则函数都在 `src/fun.ts`（纯函数），数据落 MySQL（见 db.ts 的 achievements / race_bets /
 * wheel_logs / bombs / votes / vote_ballots / pets / bonds 表）；积分统一走签到积分账户
 * （`${scene}:${openid}` 为 key，和 /签到 /抽卡 同一份）。
 */
import type { Router } from '../../../router';
import type { BotDatabase } from '../../../db';

import { buildGuideResult } from '../../guide';
import { categoryByKey, GUIDE_CATEGORIES, type AchievementStats } from '../../../fun';


export function registerGuide(router: Router, db: BotDatabase): void {
  // ===== 玩法导航（@机器人 欢迎卡 + 分类命令列表） =====
  router.register({
    name: '玩法',
    aliases: ['guide', '分类'],
    description: '玩法导航：/玩法 出欢迎卡，/玩法 娱乐 看该分类的全部命令',
    markdown: true,
    cooldownMs: 1500,
    handler: async ({ rawArgs, bot }) => {
      const key = rawArgs.trim();
      if (!key) return buildGuideResult(db, bot.settings && typeof bot.settings.get === 'function' ? bot.settings.get().guide : undefined);
      const category = categoryByKey(key);
      if (!category) {
        return `没有「${key}」这个分类～ 可以选：${GUIDE_CATEGORIES.map((item) => item.key).join(' / ')}`;
      }
      if (category.key === '全部') {
        return '📖 全部命令：发 /help 看完整列表，发 /menu 看菜单图～';
      }
      const commands = bot.router.list();
      const lines: string[] = [];
      for (const name of category.commands) {
        const command = commands.find((item) => item.name === name);
        if (command) lines.push(`- **/${command.name}** — ${command.description}`);
      }
      return [
        `# ${category.title}`,
        '',
        `> ${category.desc}`,
        '',
        ...lines,
        '',
        '---',
        '',
        '> 发 /命令 就能用 · 发 /玩法 回到分类菜单',
      ].join('\n');
    },
  });
}


