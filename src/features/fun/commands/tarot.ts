/**
 * 趣味玩法命令：群周报 / 成就 / 赛马押注 / 幸运转盘 / 数字炸弹 / 群投票 / 群宠物 / 结缘 / 每日塔罗 / 玩法导航。
 *
 * 规则函数都在 `src/fun.ts`（纯函数），数据落 MySQL（见 db.ts 的 achievements / race_bets /
 * wheel_logs / bombs / votes / vote_ballots / pets / bonds 表）；积分统一走签到积分账户
 * （`${scene}:${openid}` 为 key，和 /签到 /抽卡 同一份）。
 */
import type { Router } from '../../../router';
import type { BotDatabase } from '../../../db';

import { shDay, tarotOfDay, type AchievementStats } from '../../../fun';


export function registerTarot(router: Router, db: BotDatabase): void {
  // ===== 每日塔罗 =====
  router.register({
    name: '塔罗',
    aliases: ['今日塔罗', 'tarot'],
    description: '每日塔罗牌：每人每天一张（22 张大阿尔卡那，正位 / 逆位）',
    markdown: true,
    cooldownMs: 2000,
    handler: async ({ ctx }) => {
      const draw = tarotOfDay(ctx.userOpenid, shDay());
      const position = draw.reversed ? '逆位' : '正位';
      const meaning = draw.reversed ? draw.card.reversedText : draw.card.upright;
      return [
        '# 🔮 今日塔罗牌',
        '',
        `> ${ctx.authorName} · ${draw.date}`,
        '',
        `## 第 ${draw.card.id} 号 · ${draw.card.name} · ${position}`,
        '',
        `**关键词**：${draw.card.keywords}`,
        '',
        meaning,
        '',
        '---',
        '',
        `✨ 今日指引：${draw.advice}`,
        '',
        '> 同一人同一天固定，明天再来抽一张不一样的手气～',
      ].join('\n');
    },
  });

}


