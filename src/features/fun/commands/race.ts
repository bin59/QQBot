/**
 * 趣味玩法命令：群周报 / 成就 / 赛马押注 / 幸运转盘 / 数字炸弹 / 群投票 / 群宠物 / 结缘 / 每日塔罗 / 玩法导航。
 *
 * 规则函数都在 `src/fun.ts`（纯函数），数据落 MySQL（见 db.ts 的 achievements / race_bets /
 * wheel_logs / bombs / votes / vote_ballots / pets / bonds 表）；积分统一走签到积分账户
 * （`${scene}:${openid}` 为 key，和 /签到 /抽卡 同一份）。
 */
import type { Router } from '../../../router';
import type { BotDatabase } from '../../../db';

import { RACE_CLOSE_HOUR, RACE_STAKE_MAX, RACE_STAKE_MIN, raceBettingOpen, raceOfDay, racePayout, raceSecondsToClose, shDay, shHour, type AchievementStats } from '../../../fun';


import { checkinKeyOf, settleRace } from '../helpers';

export function registerRace(router: Router, db: BotDatabase): void {
  // ===== 赛马 =====
  router.register({
    name: '赛马',
    aliases: ['赛马场', 'horse'],
    description: '今日赛马：看马匹与赔率，20:00 开奖（/押注 马号 积分 下注）',
    markdown: true,
    cooldownMs: 2000,
    handler: async ({ ctx }) => {
      const now = Date.now();
      const day = shDay(now);
      const race = raceOfDay(day);
      if (shHour(now) < RACE_CLOSE_HOUR) {
        const seconds = raceSecondsToClose(now);
        const hours = Math.floor(seconds / 3600);
        const minutes = Math.floor((seconds % 3600) / 60);
        const mine = await db.getRaceBetOf(day, ctx.userOpenid).catch(() => null);
        return [
          `# 🏇 今日赛马 · ${day}`,
          '',
          `> 20:00 开奖（还有 ${hours ? `${hours} 小时 ` : ''}${minutes} 分钟）· 押注截止 20:00`,
          '',
          ...race.horses.map((horse) => `${horse.id}. ${horse.emoji} **${horse.name}** · 赔率 \`x${horse.odds.toFixed(1)}\``),
          '',
          mine
            ? `🎫 你押了 ${mine.horse} 号 ${mine.stake} 积分（押中得 ${racePayout(mine.stake, mine.odds)} 分）`
            : `还没押注，发 \`/押注 <马号> <积分>\` 试试（${RACE_STAKE_MIN}~${RACE_STAKE_MAX} 分，每人每天一注）`,
          '',
          '---',
          '',
          '> 押中按赔率结算积分，娱乐为主，小赌怡情～',
        ].join('\n');
      }
      await settleRace(db, day, race.winner);
      const bets = await db.listRaceBets(day).catch(() => []);
      const winner = race.horses.find((horse) => horse.id === race.winner) ?? race.horses[0]!;
      const winners = bets.filter((bet) => bet.won && bet.payout > 0);
      return [
        `# 🏇 今日赛马 · ${day} · 已开奖`,
        '',
        `## 🏆 冠军：${winner.id} 号 ${winner.emoji} ${winner.name}`,
        `> ${race.line}`,
        '',
        bets.length ? `今天共 ${bets.length} 注，中奖 ${winners.length} 人：` : '今天没人押注，冠军自己跑完了全场～',
        ...winners.slice(0, 10).map((bet) => `- **${bet.name || '某群友'}** 押 ${bet.horse} 号 ${bet.stake} 分 → 赢 **${bet.payout}** 分`),
        '',
        '> 明天 0 点后开新赛道，20:00 开奖～',
      ].join('\n');
    },
  });

  router.register({
    name: '押注',
    aliases: ['赛马押注', 'bet'],
    description: `赛马押注：/押注 <马号> <积分>（${RACE_STAKE_MIN}~${RACE_STAKE_MAX} 分，每人每天一注，20:00 开奖）`,
    cooldownMs: 1500,
    handler: async ({ ctx, rawArgs }) => {
      const tokens = rawArgs.trim().split(/\s+/).filter(Boolean);
      const horse = Number(tokens[0]);
      const stake = Math.trunc(Number(tokens[1]));
      if (!tokens.length || !Number.isFinite(horse) || !Number.isFinite(stake)) {
        return `用法：/押注 <马号> <积分>\n例：/押注 3 ${RACE_STAKE_MIN}（看赛马和赔率：/赛马）`;
      }
      if (horse < 1 || horse > 6) return '马号要在 1~6 之间（看 /赛马）';
      if (stake < RACE_STAKE_MIN || stake > RACE_STAKE_MAX) return `押注积分要在 ${RACE_STAKE_MIN}~${RACE_STAKE_MAX} 之间`;
      const now = Date.now();
      const day = shDay(now);
      const race = raceOfDay(day);
      if (!raceBettingOpen(now)) return '今天 20:00 已经开奖啦，明天再来押～（每天 0 点后开新赛道）';
      const existing = await db.getRaceBetOf(day, ctx.userOpenid).catch(() => null);
      if (existing) return `今天已经押过啦（${existing.horse} 号 ${existing.stake} 分），20:00 开奖见分晓～`;
      const key = checkinKeyOf(ctx);
      const unified = db.persistent !== false && typeof db.getUnifiedPoints === 'function'
        ? await db.getUnifiedPoints(ctx.userOpenid).catch(() => null)
        : null;
      const points = unified?.points ?? Number((await db.getCheckin(key).catch(() => null))?.points ?? 0);
      if (points < stake) return `积分不够呀（现在 ${points} 分，押注要 ${stake} 分，去 /签到 攒攒）`;
      const ok = await Promise.resolve(
        db.persistent !== false && typeof db.spendTotalPoints === 'function'
          ? db.spendTotalPoints(ctx.userOpenid, stake)
          : db.spendCheckinPoints(key, stake),
      ).catch(() => false);
      if (!ok) return '积分不够呀…';
      const horseInfo = race.horses.find((item) => item.id === horse)!;
      try {
        await db.addRaceBet({
          day, openid: ctx.userOpenid, name: ctx.authorName || '', horse, stake, odds: horseInfo.odds, checkinKey: key,
        });
      } catch {
        await db.addCheckinPoints(key, ctx.authorName || '', stake).catch(() => {});
        return '押注没成功，积分已经退回去了，稍后再试试～';
      }
      return `🎫 押注成功！${ctx.authorName} 押 ${horse} 号 ${horseInfo.emoji}「${horseInfo.name}」 ${stake} 积分\n` +
        `赔率 x${horseInfo.odds.toFixed(1)}，押中可得 ${racePayout(stake, horseInfo.odds)} 分 · 今天 20:00 开奖（/赛马 看赛道）`;
    },
  });

}



