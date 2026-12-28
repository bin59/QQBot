/**
 * 趣味玩法命令：群周报 / 成就 / 赛马押注 / 幸运转盘 / 数字炸弹 / 群投票 / 群宠物 / 结缘 / 每日塔罗 / 玩法导航。
 *
 * 规则函数都在 `src/fun.ts`（纯函数），数据落 MySQL（见 db.ts 的 achievements / race_bets /
 * wheel_logs / bombs / votes / vote_ballots / pets / bonds 表）；积分统一走签到积分账户
 * （`${scene}:${openid}` 为 key，和 /签到 /抽卡 同一份）。
 */
import type { Router } from '../../../router';
import type { BotDatabase } from '../../../db';

import { ACHIEVEMENTS, type AchievementStats } from '../../../fun';

import { displayMember, resolveMemberTarget } from '../../../target';

import { checkinKeyOf } from '../helpers';
import { achievementStatsOf, sceneKeyOf } from '../helpers';

export function registerAchievements(router: Router, db: BotDatabase): void {
  // ===== 成就徽章墙 =====
  router.register({
    name: '成就',
    aliases: ['徽章', '成就墙', 'achievements'],
    description: '成就徽章墙：看自己的解锁进度，解锁自动奖积分（/成就 @群友 看别人）',
    markdown: true,
    cooldownMs: 3000,
    handler: async ({ ctx, rawArgs }) => {
      const text = rawArgs.trim();
      let openid = ctx.userOpenid;
      let name = ctx.authorName || '群友';
      let isSelf = true;
      if (text) {
        const target = await resolveMemberTarget(ctx, db, text, { action: '查看', allowSelf: true });
        if (target.error) return target.error;
        if (target.openid !== ctx.userOpenid) {
          openid = target.openid;
          name = target.name || displayMember('', target.openid);
          isSelf = false;
        }
      }
      const sceneKey = sceneKeyOf(ctx);
      const stats = await achievementStatsOf(db, openid, sceneKey);
      const rows = await db.listAchievements(openid).catch(() => []);
      const unlocked = new Map(rows.map((row) => [row.code, row]));
      const newly: string[] = [];
      if (isSelf) {
        for (const def of ACHIEVEMENTS) {
          if (unlocked.has(def.code)) continue;
          if (def.metric(stats) >= def.target) {
            const ok = await db.unlockAchievement(openid, def.code).catch(() => false);
            if (ok) {
              unlocked.set(def.code, { openid, code: def.code, unlockedAt: '' });
              newly.push(def.name);
              await db.addCheckinPoints(checkinKeyOf(ctx), ctx.authorName, def.reward).catch(() => {});
            }
          }
        }
      }
      const lines = [
        `# 🎖 ${name} 的成就徽章墙`,
        `> 已解锁 ${unlocked.size}/${ACHIEVEMENTS.length} 个`,
        '',
      ];
      for (const def of ACHIEVEMENTS) {
        const unlockedRow = unlocked.get(def.code);
        if (unlockedRow) {
          lines.push(`${def.icon} ✅ **${def.name}** — ${def.desc}`);
        } else {
          const current = Math.max(0, Math.floor(def.metric(stats)));
          const progress = def.target > 1 ? `（${Math.min(current, def.target)}/${def.target}）` : '';
          lines.push(`${def.icon} ⬜ ${def.name} — ${def.desc}${progress}`);
        }
      }
      if (newly.length) {
        lines.push('', `🎉 新解锁：${newly.join('、')}（奖励积分已到账，去 /我的积分 看看）`);
      }
      lines.push('', '> 发 /周报 看你的群周报 · /我的积分 看积分');
      return lines.join('\n');
    },
  });

}


