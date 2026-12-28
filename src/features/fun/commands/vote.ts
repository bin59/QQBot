/**
 * 趣味玩法命令：群周报 / 成就 / 赛马押注 / 幸运转盘 / 数字炸弹 / 群投票 / 群宠物 / 结缘 / 每日塔罗 / 玩法导航。
 *
 * 规则函数都在 `src/fun.ts`（纯函数），数据落 MySQL（见 db.ts 的 achievements / race_bets /
 * wheel_logs / bombs / votes / vote_ballots / pets / bonds 表）；积分统一走签到积分账户
 * （`${scene}:${openid}` 为 key，和 /签到 /抽卡 同一份）。
 */
import type { Router } from '../../../router';
import type { BotDatabase } from '../../../db';



import { parseVoteOptions, renderVote, sceneKeyOf } from '../helpers';

export function registerVote(router: Router, db: BotDatabase): void {
  // ===== 群投票 =====
  router.register({
    name: '投票',
    aliases: ['groupvote', 'poll'],
    description: '群投票：/投票 标题 | 选项1 | 选项2 发起；/投票 编号 选项号 投票；/投票 编号 看结果；/投票 结束 编号',
    cooldownMs: 2000,
    handler: async ({ ctx, rawArgs, bot }) => {
      const raw = rawArgs.trim();
      const sceneKey = sceneKeyOf(ctx);
      if (!raw) {
        return '用法：/投票 标题 | 选项1 | 选项2 …\n· /投票 编号 看结果\n· /投票 编号 选项号 投票\n· /投票 结束 编号（发起人或管理员）\n· /投票 列表 看进行中的投票';
      }
      const tokens = raw.split(/\s+/);
      if (tokens[0] === '列表') {
        const votes = await db.listVotes(sceneKey, true, 10).catch(() => []);
        if (!votes.length) return '本群没有进行中的投票，发 /投票 标题 | 选项1 | 选项2 发起一个吧～';
        return ['🗳 进行中的投票：', ...votes.map((vote) => `#${vote.id} ${vote.title}`), '', '发 /投票 <编号> 看详情'].join('\n');
      }
      if (tokens[0] === '结束') {
        const id = Number(tokens[1]);
        if (!Number.isFinite(id)) return '用法：/投票 结束 <编号>';
        const vote = await db.getVote(id).catch(() => null);
        if (!vote || vote.groupOpenid !== sceneKey) return `没找到本群的投票 #${id}`;
        if (vote.closed) return `投票 #${id} 已经结束啦`;
        if (vote.createdBy !== ctx.userOpenid && !bot.isAdmin(ctx)) return '只有发起人（或管理员）能结束投票哦';
        await db.closeVote(id);
        return (await renderVote(db, { ...vote, closed: true })) + '\n\n> 投票已结束～';
      }
      if (/^\d+$/.test(tokens[0]!)) {
        const id = Number(tokens[0]);
        const vote = await db.getVote(id).catch(() => null);
        if (!vote || vote.groupOpenid !== sceneKey) return `没找到本群的投票 #${id}（发 /投票 列表 看进行中的）`;
        if (tokens[1] === undefined) return renderVote(db, vote);
        if (!/^\d+$/.test(tokens[1]!)) return `发 /投票 ${id} <选项号> 来投票（看选项：/投票 ${id}）`;
        const options = parseVoteOptions(vote.optionsJson);
        const index = Number(tokens[1]) - 1;
        if (index < 0 || index >= options.length) return `选项号要在 1~${options.length} 之间`;
        if (vote.closed) return `投票 #${id} 已经结束啦`;
        await db.castVote(id, ctx.userOpenid, ctx.authorName || '', index);
        return `🗳 投好啦！你选了 #${id}「${vote.title}」的 ${index + 1}. ${options[index]}\n\n${await renderVote(db, vote)}`;
      }
      // 发起：标题 | 选项1 | 选项2
      const parts = raw.split(/[|｜]/).map((item) => item.trim()).filter(Boolean);
      if (parts.length < 3) return '投票要有标题和至少 2 个选项：\n/投票 今晚打不打本 | 打 | 不打';
      const title = parts[0]!.slice(0, 60);
      const options = parts.slice(1, 11).map((item) => item.slice(0, 30));
      const id = await db.createVote({
        groupOpenid: sceneKey, title, options, createdBy: ctx.userOpenid, createdByName: ctx.authorName || '',
      });
      return [
        `🗳 投票 #${id} 已发起：${title}`,
        ...options.map((option, index) => `${index + 1}. ${option}`),
        '',
        `发 /投票 ${id} <选项号> 投票（可以改票）· /投票 ${id} 看结果 · /投票 结束 ${id}`,
      ].join('\n');
    },
  });

}



