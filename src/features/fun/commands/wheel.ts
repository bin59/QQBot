/**
 * 趣味玩法命令：群周报 / 成就 / 赛马押注 / 幸运转盘 / 数字炸弹 / 群投票 / 群宠物 / 结缘 / 每日塔罗 / 玩法导航。
 *
 * 规则函数都在 `src/fun.ts`（纯函数），数据落 MySQL（见 db.ts 的 achievements / race_bets /
 * wheel_logs / bombs / votes / vote_ballots / pets / bonds 表）；积分统一走签到积分账户
 * （`${scene}:${openid}` 为 key，和 /签到 /抽卡 同一份）。
 */
import type { Router } from '../../../router';
import type { BotDatabase } from '../../../db';

import { WHEEL_COST, WHEEL_DAILY_LIMIT, petLevelOf, shDay, spinWheel, type AchievementStats } from '../../../fun';


import { checkinKeyOf, ensurePetFor, sceneKeyOf } from '../helpers';

export function registerWheel(router: Router, db: BotDatabase): void {
  // ===== 幸运转盘 =====
  router.register({
    name: '转盘',
    aliases: ['幸运转盘', 'wheel'],
    description: `幸运转盘：花 ${WHEEL_COST} 积分转一次，每天限 ${WHEEL_DAILY_LIMIT} 次`,
    cooldownMs: 2000,
    handler: async ({ ctx }) => {
      const day = shDay();
      const key = checkinKeyOf(ctx);
      const used = await db.countWheelToday(ctx.userOpenid, day).catch(() => 0);
      if (used >= WHEEL_DAILY_LIMIT) return `今天已经转过 ${WHEEL_DAILY_LIMIT} 次啦，明天再来～`;
      const unified = db.persistent !== false && typeof db.getUnifiedPoints === 'function'
        ? await db.getUnifiedPoints(ctx.userOpenid).catch(() => null)
        : null;
      const points = unified?.points ?? Number((await db.getCheckin(key).catch(() => null))?.points ?? 0);
      if (points < WHEEL_COST) return `积分不够呀（转一次要 ${WHEEL_COST} 积分，现在 ${points} 分，去 /签到 攒攒）`;
      const paid = await Promise.resolve(
        db.persistent !== false && typeof db.spendTotalPoints === 'function'
          ? db.spendTotalPoints(ctx.userOpenid, WHEEL_COST)
          : db.spendCheckinPoints(key, WHEEL_COST),
      ).catch(() => false);
      if (!paid) return '积分不够呀…';
      const prize = spinWheel();
      let effect = '';
      if (prize.points) {
        await db.addCheckinPoints(key, ctx.authorName || '', prize.points).catch(() => {});
        effect = `🎉 转到【${prize.label}】！`;
      } else if (prize.petExp) {
        const pet = await ensurePetFor(db, sceneKeyOf(ctx));
        const updated = await db.feedPet(sceneKeyOf(ctx), prize.petExp, ctx.authorName || '').catch(() => pet);
        const lv = petLevelOf(updated.exp);
        effect = `🎁 转到【${prize.label}】！本群宠物「${updated.name}」现在是 Lv.${lv.level} ${lv.name}`;
      } else {
        effect = `😵 转到【${prize.label}】`;
      }
      await db.insertWheelLog({
        openid: ctx.userOpenid, name: ctx.authorName || '', prize: prize.label,
        delta: (prize.points ?? 0) - WHEEL_COST, day,
      }).catch(() => {});
      const afterUnified = db.persistent !== false && typeof db.getUnifiedPoints === 'function'
        ? await db.getUnifiedPoints(ctx.userOpenid).catch(() => null)
        : null;
      const after = afterUnified?.points ?? Number((await db.getCheckin(key).catch(() => null))?.points ?? 0);
      return `🎰 幸运转盘转起来……\n${effect}\n花了 ${WHEEL_COST} 积分 · 今日第 ${used + 1}/${WHEEL_DAILY_LIMIT} 次 · 现在还有 ${after} 总积分`;
    },
  });

}



