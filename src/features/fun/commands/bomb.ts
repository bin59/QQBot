/**
 * 趣味玩法命令：群周报 / 成就 / 赛马押注 / 幸运转盘 / 数字炸弹 / 群投票 / 群宠物 / 结缘 / 每日塔罗 / 玩法导航。
 *
 * 规则函数都在 `src/fun.ts`（纯函数），数据落 MySQL（见 db.ts 的 achievements / race_bets /
 * wheel_logs / bombs / votes / vote_ballots / pets / bonds 表）；积分统一走签到积分账户
 * （`${scene}:${openid}` 为 key，和 /签到 /抽卡 同一份）。
 */
import type { Router } from '../../../router';
import type { BotDatabase } from '../../../db';

import { BOMB_DEFAULT_MAX, BOMB_DEFAULT_MIN, BOMB_MAX_LIMIT, bombGuess, pickBombSecret, type AchievementStats } from '../../../fun';


import { sceneKeyOf } from '../helpers';

export function registerBomb(router: Router, db: BotDatabase): void {
  // ===== 数字炸弹 =====
  router.register({
    name: '数字炸弹',
    aliases: ['炸弹', 'numberbomb'],
    description: '数字炸弹：/数字炸弹 [上限] 开一局，/数字炸弹 <数字> 来猜，猜中炸弹的人 boom',
    cooldownMs: 1500,
    handler: async ({ ctx, rawArgs, bot }) => {
      const sceneKey = sceneKeyOf(ctx);
      const tokens = rawArgs.trim().split(/\s+/).filter(Boolean);
      const first = tokens[0] ?? '';
      const state = await db.getBomb(sceneKey).catch(() => null);
      const active = state?.active ? state : null;

      const startGame = async (max: number) => {
        const secret = pickBombSecret(BOMB_DEFAULT_MIN, max);
        await db.saveBomb({ groupOpenid: sceneKey, low: BOMB_DEFAULT_MIN, high: max, secret, startedBy: ctx.userOpenid });
        return `💣 数字炸弹已埋好！范围 ${BOMB_DEFAULT_MIN} ~ ${max}，发 /数字炸弹 <数字> 来猜，猜中炸弹的人会 boom 哦～`;
      };

      if (!first) {
        if (active) {
          return `💣 数字炸弹进行中：范围 ${active.low} ~ ${active.high}（剩 ${active.high - active.low + 1} 个数），发 /数字炸弹 <数字> 来猜`;
        }
        return startGame(BOMB_DEFAULT_MAX);
      }
      if (['结束', '重置', '停止', 'end'].includes(first)) {
        if (!active) return '现在没有进行中的数字炸弹～发 /数字炸弹 开一局';
        if (active.startedBy !== ctx.userOpenid && !bot.isAdmin(ctx)) return '只有开局的人或管理员能结束这局哦';
        await db.closeBomb(sceneKey);
        return `🛑 数字炸弹结束啦（炸弹其实是 ${active.secret}）`;
      }
      if (['开始', '新局', 'start'].includes(first)) {
        const max = Math.trunc(Number(tokens[1] ?? BOMB_DEFAULT_MAX));
        if (!Number.isFinite(max) || max < 10 || max > BOMB_MAX_LIMIT) {
          return `范围上限要在 10~${BOMB_MAX_LIMIT} 之间，例：/数字炸弹 开始 200`;
        }
        return startGame(max);
      }
      if (!/^\d+$/.test(first)) return '用法：/数字炸弹 [上限] 开局，或 /数字炸弹 <数字> 猜';
      const guess = Number(first);
      if (!active) {
        // 没开局却直接发了个数字：≥10 就当范围上限开局，否则给提示
        if (guess >= 10 && guess <= BOMB_MAX_LIMIT) return startGame(guess);
        return '现在没有进行中的数字炸弹～发 /数字炸弹 开一局';
      }
      if (guess < active.low || guess > active.high) {
        return `范围是 ${active.low} ~ ${active.high} 哦，猜 ${guess} 不在里面～`;
      }
      const result = bombGuess(active, guess);
      if (result.hit) {
        await db.closeBomb(sceneKey);
        return `💥 BOOM！${ctx.authorName} 猜中了炸弹 ${active.secret}！\n本局共猜了 ${active.guessCount + 1} 次，炸弹王就是你啦～ 想再来一局发 /数字炸弹`;
      }
      await db.updateBombRange(sceneKey, result.low, result.high);
      return `💨 没炸！${ctx.authorName} 猜了 ${guess}，炸弹在 ${result.low} ~ ${result.high} 里（剩 ${result.high - result.low + 1} 个数）`;
    },
  });

}



