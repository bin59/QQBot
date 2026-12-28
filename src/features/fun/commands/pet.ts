/**
 * 趣味玩法命令：群周报 / 成就 / 赛马押注 / 幸运转盘 / 数字炸弹 / 群投票 / 群宠物 / 结缘 / 每日塔罗 / 玩法导航。
 *
 * 规则函数都在 `src/fun.ts`（纯函数），数据落 MySQL（见 db.ts 的 achievements / race_bets /
 * wheel_logs / bombs / votes / vote_ballots / pets / bonds 表）；积分统一走签到积分账户
 * （`${scene}:${openid}` 为 key，和 /签到 /抽卡 同一份）。
 */
import type { Router } from '../../../router';
import type { BotDatabase } from '../../../db';

import { progressBar } from '../../favor';

import { PET_FEED_COOLDOWN_SEC, PET_FEED_EXP, petLevelOf, type AchievementStats } from '../../../fun';
import { favorWaitText } from '../../../favor';

import { ensurePetFor, sceneKeyOf } from '../helpers';

export function registerPet(router: Router, db: BotDatabase): void {
  // ===== 群宠物 =====
  router.register({
    name: '宠物',
    aliases: ['群宠物', 'pet'],
    description: '本群宠物：看状态，/宠物 改名 新名字 改名',
    cooldownMs: 1500,
    handler: async ({ ctx, rawArgs }) => {
      const sceneKey = sceneKeyOf(ctx);
      const tokens = rawArgs.trim().split(/\s+/).filter(Boolean);
      const pet = await db.getPet(sceneKey).catch(() => null);
      if (['改名', '名字'].includes(tokens[0] ?? '')) {
        if (!pet) return '本群还没有宠物，发 /喂宠物 先领养一只～';
        const newName = tokens.slice(1).join(' ').trim().slice(0, 12);
        if (!newName) return '用法：/宠物 改名 <新名字>';
        await db.renamePet(sceneKey, newName);
        return `🐾 改好啦，本群宠物现在叫「${newName}」`;
      }
      if (!pet) return '本群还没有宠物，发 /喂宠物 领养一只吧～';
      const lv = petLevelOf(pet.exp);
      return [
        `🐾 本群宠物「${pet.name}」`,
        `Lv.${lv.level} ${lv.name} · 经验 ${pet.exp}${lv.next === null ? '（已满级）' : `/${lv.next}`}`,
        `进度 ${progressBar(lv.progress)} ${lv.progress}%`,
        `累计被喂 ${pet.feeds} 次${pet.lastFedBy ? ` · 上次：${pet.lastFedBy}` : ''}`,
        '',
        `发 /喂宠物 喂它（每 ${PET_FEED_COOLDOWN_SEC} 秒一次，+${PET_FEED_EXP} 经验）· /宠物 改名 xxx`,
      ].join('\n');
    },
  });

  router.register({
    name: '喂宠物',
    aliases: ['投喂', '撸宠物'],
    description: `喂本群宠物：+${PET_FEED_EXP} 经验（每 ${PET_FEED_COOLDOWN_SEC} 秒一次，第一次喂就是领养）`,
    cooldownMs: 1500,
    handler: async ({ ctx }) => {
      const sceneKey = sceneKeyOf(ctx);
      const ago = await db.getPetFeedAgo(sceneKey).catch(() => null);
      if (ago !== null && ago < PET_FEED_COOLDOWN_SEC) {
        return `🍖 宠物刚吃饱啦，${favorWaitText(PET_FEED_COOLDOWN_SEC - ago)}后再来喂～（每 ${PET_FEED_COOLDOWN_SEC} 秒一次）`;
      }
      const before = await db.getPet(sceneKey).catch(() => null);
      const newborn = !before;
      const pet = before ?? await ensurePetFor(db, sceneKey);
      const beforeLevel = petLevelOf(pet.exp);
      const updated = await db.feedPet(sceneKey, PET_FEED_EXP, ctx.authorName || '').catch(() => pet);
      const afterLevel = petLevelOf(updated.exp);
      const lines = [
        newborn ? `🥚 领养了一只本群宠物「${updated.name}」！` : '',
        `🍖 ${ctx.authorName} 喂了「${updated.name}」 +${PET_FEED_EXP} 经验`,
        `Lv.${afterLevel.level} ${afterLevel.name} · 经验 ${updated.exp}${afterLevel.next === null ? '（已满级）' : `/${afterLevel.next}`} · 累计被喂 ${updated.feeds} 次`,
      ];
      if (before && afterLevel.level > beforeLevel.level) {
        lines.push(`🎉 进化啦！从「${beforeLevel.name}」变成「${afterLevel.name}」（Lv.${afterLevel.level}）`);
      }
      return lines.filter(Boolean).join('\n');
    },
  });

}



