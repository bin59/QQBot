/**
 * 趣味玩法命令：群周报 / 成就 / 赛马押注 / 幸运转盘 / 数字炸弹 / 群投票 / 群宠物 / 结缘 / 每日塔罗 / 玩法导航。
 *
 * 规则函数都在 `src/fun.ts`（纯函数），数据落 MySQL（见 db.ts 的 achievements / race_bets /
 * wheel_logs / bombs / votes / vote_ballots / pets / bonds 表）；积分统一走签到积分账户
 * （`${scene}:${openid}` 为 key，和 /签到 /抽卡 同一份）。
 */
import type { Router } from '../../../router';
import type { BotDatabase } from '../../../db';



import { resolveTargetLite } from '../helpers';

export function registerBond(router: Router, db: BotDatabase): void {
  // ===== 结缘 =====
  router.register({
    name: '结缘',
    aliases: ['羁绊', 'bond'],
    description: '和群友结缘：双向好感合计到 30 分就能结（/结缘 @群友；/结缘 解除 @群友）',
    cooldownMs: 2000,
    handler: async ({ ctx, rawArgs }) => {
      const text = rawArgs.trim();
      if (!text) {
        const bonds = await db.listBondsOf(ctx.userOpenid).catch(() => []);
        if (!bonds.length) return '你还没有结缘对象～双向好感合计到 30 分后，发 /结缘 @群友 就能结缘';
        return ['💞 你的结缘：', ...bonds.map((bond) => {
          const other = bond.aOpenid === ctx.userOpenid ? bond.bName : bond.aName;
          return `- 和「${other || '某群友'}」结缘于 ${bond.createdAt.slice(0, 10)}`;
        }), '', '发 /好感度 @TA 看你们的双向好感'].join('\n');
      }
      const removing = /^(解除|解缘|取消)/.test(text);
      const targetText = removing ? text.replace(/^(解除|解缘|取消)\s*/, '').trim() : text;
      const target = await resolveTargetLite(ctx, db, targetText, removing ? '解缘' : '结缘');
      if (target.error) return target.error;
      const [a, b] = [ctx.userOpenid, target.openid].sort();
      const existing = await db.getBondBetween(a!, b!).catch(() => null);
      if (removing) {
        if (!existing) return '你们还没有结缘呀～';
        await db.removeBond(a!, b!);
        return `💔 已和「${target.name}」解除结缘，各自安好吧～`;
      }
      if (existing) return `你和「${target.name}」已经结缘啦（${existing.createdAt.slice(0, 10)}）～`;
      const [mine, theirs] = await Promise.all([
        db.getFavorPair(ctx.userOpenid, target.openid).catch(() => null),
        db.getFavorPair(target.openid, ctx.userOpenid).catch(() => null),
      ]);
      const total = Math.max(0, Number(mine?.score ?? 0)) + Math.max(0, Number(theirs?.score ?? 0));
      const needed = 30;
      if (total < needed) {
        return `你们双向好感合计 ${total}/${needed} 分，还不够结缘哦～互相多发 /送好感 @对方 攒一攒吧`;
      }
      const created = await db.createBond(a!, b!, ctx.authorName || '', target.name || '').catch(() => false);
      if (!created) return `你和「${target.name}」已经结缘啦～`;
      return [
        '💞 结缘成功！',
        `${ctx.authorName} × ${target.name}`,
        `双向好感合计 ${total} 分 · 从今天起就是彼此认证的「羁绊」啦～`,
        '',
        `发 /好感度 @${target.name} 看你们的双向好感 · 发 /送好感 @${target.name} 继续加`,
      ].join('\n');
    },
  });

}



