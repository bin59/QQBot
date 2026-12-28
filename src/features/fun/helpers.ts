/**
 * 趣味玩法命令：群周报 / 成就 / 赛马押注 / 幸运转盘 / 数字炸弹 / 群投票 / 群宠物 / 结缘 / 每日塔罗 / 玩法导航。
 *
 * 规则函数都在 `src/fun.ts`（纯函数），数据落 MySQL（见 db.ts 的 achievements / race_bets /
 * wheel_logs / bombs / votes / vote_ballots / pets / bonds 表）；积分统一走签到积分账户
 * （`${scene}:${openid}` 为 key，和 /签到 /抽卡 同一份）。
 */

import type { BotDatabase, PetRow, VoteRow } from '../../db';
import type { MessageContext } from '../../types';
import { progressBar } from '../favor';
import { FISH } from '../games';

import { PET_DEFAULT_NAMES, hash32, petLevelOf, racePayout, shDay, type AchievementStats } from '../../fun';

import { displayMember, mentionName, mentionOpenidInText, mentionedMember, resolveMemberTarget, stripMentions } from '../../target';
import { toMysqlTime } from '../../db';

// ---- 小工具 ----

/** 群级数据（炸弹 / 投票 / 宠物）用的会话 key：群聊用群 OpenID，私聊按人。 */
export function sceneKeyOf(ctx: MessageContext): string {
  return ctx.scene === 'group' ? ctx.targetOpenid : `c2c:${ctx.userOpenid}`;
}

/** 签到积分账户 key（和 /签到、/抽卡 一致）。 */
export function checkinKeyOf(ctx: MessageContext): string {
  return `${ctx.scene}:${ctx.userOpenid}`;
}

export function parseGameData(json: string | undefined): Record<string, unknown> {
  try {
    const value = JSON.parse(json ?? '{}');
    return value && typeof value === 'object' ? value : {};
  } catch {
    return {};
  }
}

export async function bestCheckin(db: BotDatabase, openid: string) {
  const rows = await Promise.all([
    db.getCheckin(`group:${openid}`).catch(() => null),
    db.getCheckin(`c2c:${openid}`).catch(() => null),
  ]);
  return rows.filter(Boolean).sort((a, b) => (b?.total ?? 0) - (a?.total ?? 0))[0] ?? null;
}

/** 解析 /结缘 这类「带一个目标」的参数：@（正文或 mentions）> 昵称 > OpenID。 */
export async function resolveTargetLite(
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
export async function ensurePetFor(db: BotDatabase, sceneKey: string): Promise<PetRow> {
  const pet = await db.getPet(sceneKey).catch(() => null);
  if (pet) return pet;
  const name = PET_DEFAULT_NAMES[hash32(sceneKey) % PET_DEFAULT_NAMES.length]!;
  return db.ensurePet(sceneKey, name);
}

// ---- 周报 ----

export function reportDateRange(now = Date.now()): { from: string; to: string; fromDay: string; day: string } {
  const day = shDay(now);
  const fromDay = new Date(Date.parse(`${day}T00:00:00Z`) - 6 * 86400_000).toISOString().slice(0, 10);
  return { from: `${fromDay} 00:00:00`, to: toMysqlTime(new Date(now + 1000)), fromDay, day };
}

export function weekComment(total: number): string {
  if (total >= 200) return '话好多！群里一半的热闹都是你带来的～';
  if (total >= 60) return '这周很活跃呀，大家都看到你了。';
  if (total > 0) return '有在认真冒泡，继续保持呀。';
  return '这周有点安静，发条消息就能破冰啦～';
}

// ---- 投票渲染 ----

export function parseVoteOptions(json: string): string[] {
  try {
    const value = JSON.parse(json);
    return Array.isArray(value) ? value.map((item) => String(item)) : [];
  } catch {
    return [];
  }
}

export async function renderVote(db: BotDatabase, vote: VoteRow): Promise<string> {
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

export async function settleRace(db: BotDatabase, day: string, winner: number): Promise<number> {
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

export async function achievementStatsOf(db: BotDatabase, openid: string, sceneKey: string): Promise<AchievementStats> {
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


