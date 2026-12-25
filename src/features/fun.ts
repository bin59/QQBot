/**
 * 趣味玩法命令：群周报 / 成就 / 赛马押注 / 幸运转盘 / 数字炸弹 / 群投票 / 群宠物 / 结缘 / 每日塔罗 / 玩法导航。
 *
 * 规则函数都在 `src/fun.ts`（纯函数），数据落 MySQL（见 db.ts 的 achievements / race_bets /
 * wheel_logs / bombs / votes / vote_ballots / pets / bonds 表）；积分统一走签到积分账户
 * （`${scene}:${openid}` 为 key，和 /签到 /抽卡 同一份）。
 */
import type { Router } from '../router';
import type { BotDatabase, PetRow, VoteRow } from '../db';
import type { MessageContext } from '../types';
import { progressBar } from './favor';
import { FISH } from './games';
import { buildGuideResult } from './guide';
import {
  ACHIEVEMENTS, BOMB_DEFAULT_MAX, BOMB_DEFAULT_MIN, BOMB_MAX_LIMIT, PET_DEFAULT_NAMES, PET_FEED_COOLDOWN_SEC,
  PET_FEED_EXP, RACE_CLOSE_HOUR, RACE_STAKE_MAX, RACE_STAKE_MIN, WHEEL_COST, WHEEL_DAILY_LIMIT,
  categoryByKey, GUIDE_CATEGORIES, bombGuess, hash32, petLevelOf, pickBombSecret, raceBettingOpen,
  raceOfDay, racePayout, raceSecondsToClose, shDay, shHour, spinWheel, tarotOfDay,
  type AchievementStats,
} from '../fun';
import { favorWaitText } from '../favor';
import {
  displayMember, mentionName, mentionOpenidInText, mentionedMember, resolveMemberTarget, stripMentions,
} from '../target';
import { toMysqlTime } from '../db';

// ---- 小工具 ----

/** 群级数据（炸弹 / 投票 / 宠物）用的会话 key：群聊用群 OpenID，私聊按人。 */
function sceneKeyOf(ctx: MessageContext): string {
  return ctx.scene === 'group' ? ctx.targetOpenid : `c2c:${ctx.userOpenid}`;
}

/** 签到积分账户 key（和 /签到、/抽卡 一致）。 */
function checkinKeyOf(ctx: MessageContext): string {
  return `${ctx.scene}:${ctx.userOpenid}`;
}

function parseGameData(json: string | undefined): Record<string, unknown> {
  try {
    const value = JSON.parse(json ?? '{}');
    return value && typeof value === 'object' ? value : {};
  } catch {
    return {};
  }
}

async function bestCheckin(db: BotDatabase, openid: string) {
  const rows = await Promise.all([
    db.getCheckin(`group:${openid}`).catch(() => null),
    db.getCheckin(`c2c:${openid}`).catch(() => null),
  ]);
  return rows.filter(Boolean).sort((a, b) => (b?.total ?? 0) - (a?.total ?? 0))[0] ?? null;
}

/** 解析 /结缘 这类「带一个目标」的参数：@（正文或 mentions）> 昵称 > OpenID。 */
async function resolveTargetLite(
  ctx: MessageContext, db: BotDatabase, rawText: string, action = '操作',
): Promise<{ openid: string; name: string; error: string }> {
  const text = rawText.trim();
  if (!text) return { openid: '', name: '', error: '要指定谁？用 @群友 / 昵称 / OpenID' };
  const nameOf = async (openid: string, hint: string) => {
    if (hint) return hint;
    try {
      const member = (await db.getMember(openid, 'group').catch(() => null))
        ?? (await db.getMember(openid, 'c2c').catch(() => null));
      if (member?.name) return member.name;
    } catch { /* 查不到名字不影响操作 */ }
    return displayMember('', openid);
  };
  const mentionId = mentionOpenidInText(text);
  if (mentionId) {
    return { openid: mentionId, name: await nameOf(mentionId, mentionName(ctx, mentionId)), error: '' };
  }
  const mentioned = mentionedMember(ctx);
  if (mentioned) {
    return { openid: mentioned.openid, name: await nameOf(mentioned.openid, mentioned.name), error: '' };
  }
  const token = stripMentions(text).split(/\s+/)[0] ?? '';
  const target = await resolveMemberTarget(ctx, db, token, { action, allowSelf: false });
  return { openid: target.openid, name: await nameOf(target.openid, target.name), error: target.error ?? '' };
}

/** 确保本群已领养宠物；默认名按群 key 哈希，同一群永远一样。 */
async function ensurePetFor(db: BotDatabase, sceneKey: string): Promise<PetRow> {
  const pet = await db.getPet(sceneKey).catch(() => null);
  if (pet) return pet;
  const name = PET_DEFAULT_NAMES[hash32(sceneKey) % PET_DEFAULT_NAMES.length]!;
  return db.ensurePet(sceneKey, name);
}

// ---- 周报 ----

function reportDateRange(now = Date.now()): { from: string; to: string; fromDay: string; day: string } {
  const day = shDay(now);
  const fromDay = new Date(Date.parse(`${day}T00:00:00Z`) - 6 * 86400_000).toISOString().slice(0, 10);
  return { from: `${fromDay} 00:00:00`, to: toMysqlTime(new Date(now + 1000)), fromDay, day };
}

function weekComment(total: number): string {
  if (total >= 200) return '话好多！群里一半的热闹都是你带来的～';
  if (total >= 60) return '这周很活跃呀，大家都看到你了。';
  if (total > 0) return '有在认真冒泡，继续保持呀。';
  return '这周有点安静，发条消息就能破冰啦～';
}

// ---- 投票渲染 ----

function parseVoteOptions(json: string): string[] {
  try {
    const value = JSON.parse(json);
    return Array.isArray(value) ? value.map((item) => String(item)) : [];
  } catch {
    return [];
  }
}

async function renderVote(db: BotDatabase, vote: VoteRow): Promise<string> {
  const options = parseVoteOptions(vote.optionsJson);
  const ballots = await db.listBallots(vote.id).catch(() => []);
  const counts = options.map(() => 0);
  for (const ballot of ballots) {
    if (ballot.optionIndex >= 0 && ballot.optionIndex < options.length) counts[ballot.optionIndex]! += 1;
  }
  const total = ballots.length;
  const lines = [`🗳 投票 #${vote.id}「${vote.title}」${vote.closed ? '（已结束）' : '（进行中）'}`, ''];
  options.forEach((option, index) => {
    const count = counts[index]!;
    const pct = total ? Math.round((count / total) * 100) : 0;
    lines.push(`${index + 1}. ${option}  ${progressBar(pct, 8)} ${count} 票 ${pct}%`);
  });
  lines.push('', `共 ${total} 票` + (vote.closed ? '' : ` · 发 /投票 ${vote.id} <选项号> 投票（可以改票）`));
  return lines.join('\n');
}

// ---- 赛马结算 ----

async function settleRace(db: BotDatabase, day: string, winner: number): Promise<number> {
  const pending = await db.listUnsettledRaceBets(day).catch(() => []);
  let settled = 0;
  for (const bet of pending) {
    const won = bet.horse === winner;
    const payout = won ? racePayout(bet.stake, bet.odds) : 0;
    await db.settleRaceBet(bet.id, won, payout).catch(() => {});
    if (won && payout > 0) {
      try {
        await db.addCheckinPoints(bet.checkinKey || `group:${bet.openid}`, bet.name, payout);
      } catch {
        // 派奖失败不回滚下注状态（日志里有记录可人工补），不影响别人结算
      }
    }
    settled += 1;
  }
  return settled;
}

// ---- 成就统计 ----

async function achievementStatsOf(db: BotDatabase, openid: string, sceneKey: string): Promise<AchievementStats> {
  const [ck, favor, received, gameRow, raceWins, wheelSpins, pet] = await Promise.all([
    bestCheckin(db, openid),
    db.getBotFavor(openid).catch(() => null),
    db.getFavorReceivedOf(openid).catch(() => ({ received: 0, givers: 0 })),
    db.getGameData(openid).catch(() => null),
    db.countRaceWins(openid).catch(() => 0),
    db.countWheelSpins(openid).catch(() => 0),
    db.getPet(sceneKey).catch(() => null),
  ]);
  const game = parseGameData(gameRow?.dataJson);
  const bestFishScore = FISH.find((fish) => fish.name === game.bestFish)?.score ?? 0;
  return {
    totalCheckins: Number(ck?.total ?? 0),
    streak: Number(ck?.streak ?? 0),
    fish: Number(game.fish ?? 0),
    bestFishScore,
    cardKinds: Object.keys(game.cards ?? {}).length,
    botFavor: Number(favor?.score ?? 0),
    receivedFavor: Number(received.received ?? 0),
    spentPoints: Number(ck?.spentPoints ?? 0),
    raceWins: Number(raceWins ?? 0),
    wheelSpins: Number(wheelSpins ?? 0),
    petLevel: pet ? petLevelOf(pet.exp).level : 0,
  };
}

// ---- 注册 ----

export function registerFunCommands(router: Router, db: BotDatabase): void {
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
      const points = Number((await db.getCheckin(key).catch(() => null))?.points ?? 0);
      if (points < stake) return `积分不够呀（现在 ${points} 分，押注要 ${stake} 分，去 /签到 攒攒）`;
      const ok = await db.spendCheckinPoints(key, stake).catch(() => false);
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
      const points = Number((await db.getCheckin(key).catch(() => null))?.points ?? 0);
      if (points < WHEEL_COST) return `积分不够呀（转一次要 ${WHEEL_COST} 积分，现在 ${points} 分，去 /签到 攒攒）`;
      const paid = await db.spendCheckinPoints(key, WHEEL_COST).catch(() => false);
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
      const after = Number((await db.getCheckin(key).catch(() => null))?.points ?? 0);
      return `🎰 幸运转盘转起来……\n${effect}\n花了 ${WHEEL_COST} 积分 · 今日第 ${used + 1}/${WHEEL_DAILY_LIMIT} 次 · 现在还有 ${after} 积分`;
    },
  });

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