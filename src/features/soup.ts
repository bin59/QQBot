/**
 * 海龟汤（情境推理）命令：/海龟汤 [问 问题 | 提示 | 猜 推理 | 揭底 | 换一题 | 状态 | 帮助]
 *
 * 题库在 src/data/soup.ts（约 1.8 万条开源题），规则在 src/soup.ts；
 * 对局状态落 `bot_soup_games`（每个会话一局，status='playing' 的即当前局）。
 * 提问判定与猜底判定用大模型（网页「设置 → 大模型接入」里的那套），AI 不可用时退回本地提示 / 揭底。
 * 相关参数在 RuntimeSettings.soup（网页后台「群玩法 → 🕵️ 海龟汤」可改）。
 */
import type { Router } from '../router';
import type { BotDatabase, SoupGameRow } from '../db';
import type { QQBot } from '../bot';
import type { MessageContext } from '../types';
import type { SoupSettings } from '../settings';
import { chatCompletion } from './ai';
import { shDay } from '../fun';
import {
  SOUP_DIFFICULTY_LABELS, SOUP_GUESS_TEXT, SOUP_JUDGE_TEXT, SOUP_TOTAL,
  guessSystemPrompt, judgeSystemPrompt, parseGuessReply, parseJudgeReply, parseSoupInput,
  pickSoupPuzzle, similarityScore, soupBlockedSet, soupPuzzle, type SoupGuess, type SoupPuzzle,
} from '../soup';

export const SOUP_HELP = [
  '🕵️ 海龟汤玩法',
  '/海龟汤 —— 开局（或看当前进度）',
  '/海龟汤 问 <问题> —— 向主持人提问，只会回答「是 / 不是 / 无关」',
  '/海龟汤 提示 —— 给一条线索',
  '/海龟汤 猜 <你的推理> —— 猜汤底，猜中有积分',
  '/海龟汤 揭底 —— 直接看汤底（不算猜中）',
  '/海龟汤 换一题 —— 放弃当前、换下一题',
].join('\n');

const FALLBACK_SOUP: SoupSettings = {
  enabled: true, aiJudge: true, maxQuestions: 30, maxHints: 3, rewardPoints: 15, cooldownSec: 3, blocked: [],
};

/** 当前生效的海龟汤参数（网页后台改了即时生效；没配就用默认）。 */
export function soupSettingsOf(bot: QQBot): SoupSettings {
  const value = bot && bot.settings && typeof bot.settings.get === 'function' ? (bot.settings.get() as any).soup : null;
  return { ...FALLBACK_SOUP, ...(value ?? {}) };
}

/** 群聊用群 OpenID，私聊按人 —— 和炸弹/投票/宠物同一套场景 key。 */
function sceneKeyOf(ctx: MessageContext): string {
  return ctx.scene === 'group' ? `group:${ctx.targetOpenid}` : `c2c:${ctx.userOpenid}`;
}

function checkinKeyOf(ctx: MessageContext): string {
  return `${ctx.scene}:${ctx.userOpenid}`;
}

/** 同一会话上一次提问的时间（进程内）：用于提问冷却。 */
const lastAskAt = new Map<string, number>();

function stageLine(active: SoupGameRow, settings: SoupSettings): string {
  const q = settings.maxQuestions > 0 ? `${active.questions}/${settings.maxQuestions}` : `${active.questions}/∞`;
  const h = settings.maxHints > 0 ? `${active.hints}/${settings.maxHints}` : `${active.hints}/0`;
  return `已问 ${q} · 已提示 ${h}`;
}

function puzzleOf(active: SoupGameRow): SoupPuzzle | null {
  return soupPuzzle(active.puzzleId);
}

function startText(puzzle: SoupPuzzle, ctx: MessageContext, settings: SoupSettings): string {
  const lines = [
    `🕵️ 海龟汤 · 第 ${puzzle.id} 号 · 难度：${SOUP_DIFFICULTY_LABELS[puzzle.difficulty] ?? '中等'}`,
    '',
    '【汤面】',
    puzzle.riddle,
    '',
    '🎯 提问：/海龟汤 问 <问题>（主持人只答 是 / 不是 / 无关）',
    '💡 卡住了：/海龟汤 提示　　🔍 有把握：/海龟汤 猜 <你的推理>',
    '🕯️ 直接看答案：/海龟汤 揭底',
    `（题库共 ${SOUP_TOTAL} 题 · 本局由 ${ctx.authorName || '群友'} 开启` +
      (settings.maxQuestions > 0 ? ` · 每局最多问 ${settings.maxQuestions} 次` : '') + '）',
  ];
  return lines.join('\n');
}

function stateText(puzzle: SoupPuzzle, active: SoupGameRow, ctx: MessageContext, settings: SoupSettings): string {
  return [
    `🕵️ 进行中的海龟汤 · 第 ${puzzle.id} 号 · 难度：${SOUP_DIFFICULTY_LABELS[puzzle.difficulty] ?? '中等'}`,
    '',
    '【汤面】',
    puzzle.riddle,
    '',
    stageLine(active, settings),
    '发 /海龟汤 问 <问题> 继续推理 · /海龟汤 揭底 看答案 · /海龟汤 换一题 换题',
  ].join('\n');
}


async function logSoupAi(
  db: BotDatabase, ctx: MessageContext, model: string,
  question: string, answer: string, ok: boolean, error: string, latencyMs: number,
): Promise<void> {
  try {
    if (typeof (db as any).insertAiLog !== 'function') return;
    await db.insertAiLog({
      scene: ctx.scene, groupOpenid: ctx.scene === 'group' ? ctx.targetOpenid : '',
      userOpenid: ctx.userOpenid, userName: ctx.authorName || '',
      source: 'soup', model,
      question: `[海龟汤] ${question}`.slice(0, 4000), answer: String(answer ?? '').slice(0, 8000),
      ok, error: String(error ?? '').slice(0, 255), latencyMs: Math.max(0, Math.min(600_000, Math.round(latencyMs))),
    });
  } catch { /* 流水写不进去不影响游戏 */ }
}

interface JudgeCall { reply: string; error?: string; latencyMs: number }

/** 调大模型拿一句裁判话；没有 key / 接口报错都返回 error，不抛。 */
async function callSoupAi(
  bot: QQBot, db: BotDatabase, ctx: MessageContext, system: string, user: string,
): Promise<JudgeCall> {
  const current = bot && bot.settings && typeof bot.settings.get === 'function' ? (bot.settings.get() as any) : null;
  const ai = current?.ai ?? (bot as any)?.config?.ai;
  if (!ai || !ai.apiKey) return { reply: '', error: 'AI 未配置密钥（网页「设置 → 大模型接入」）', latencyMs: 0 };
  const started = Date.now();
  try {
    const reply = await chatCompletion({ ai }, [{ role: 'system', content: system }, { role: 'user', content: user }]);
    const latencyMs = Date.now() - started;
    void logSoupAi(db, ctx, ai.model ?? '', user, reply, true, '', latencyMs);
    return { reply, latencyMs };
  } catch (error) {
    const latencyMs = Date.now() - started;
    const message = String((error as any)?.message ?? error).slice(0, 180);
    void logSoupAi(db, ctx, ai.model ?? '', user, '', false, message, latencyMs);
    return { reply: '', error: message, latencyMs };
  }
}

async function startNewGame(
  ctx: MessageContext, db: BotDatabase, settings: SoupSettings, sceneKey: string,
): Promise<string> {
  // 后台屏蔽 / 下架的题号永远不会被抽到
  const blocked = soupBlockedSet(settings.blocked ?? []);
  if (blocked.size >= SOUP_TOTAL) {
    return '😵 题库被管理员全部屏蔽了，先玩不了海龟汤（网页后台「群玩法 → 海龟汤」可解禁）';
  }
  const recent = typeof db.listRecentSoupIds === 'function' ? await db.listRecentSoupIds(sceneKey, 120).catch(() => []) : [];
  const puzzleId = pickSoupPuzzle(recent, Math.random, blocked);
  const puzzle = soupPuzzle(puzzleId);
  if (!puzzle) return '题库读取失败，先玩不了海龟汤了～';
  await db.startSoupGame({
    sceneKey, puzzleId, startedBy: ctx.userOpenid, startedByName: ctx.authorName || '', day: shDay(),
  });
  return startText(puzzle, ctx, settings);
}

/** 主命令入口：所有 /海龟汤 子流程都在这里。 */
export async function handleSoup(
  ctx: MessageContext, bot: QQBot, db: BotDatabase, rawArgs: string,
): Promise<string> {
  const settings = soupSettingsOf(bot);
  if (!settings.enabled) return '🕵️ 海龟汤暂时关闭了（管理员可在网页后台「群玩法 → 海龟汤」打开）';
  const input = parseSoupInput(rawArgs);
  if (input.action === 'help') return SOUP_HELP;

  const sceneKey = sceneKeyOf(ctx);
  const active = typeof db.getActiveSoup === 'function' ? await db.getActiveSoup(sceneKey).catch(() => null) : null;

  // 没有进行中的局：只有「开局 / 状态 / 换一题」能直接开一局，其它动作提示先开局
  if (!active) {
    if (input.action === 'start' || input.action === 'state' || input.action === 'new') {
      return startNewGame(ctx, db, settings, sceneKey);
    }
    return '🕵️ 这里还没开局呢～ 发 `/海龟汤` 来一题，再提问 / 提示 / 猜底吧';
  }

  const puzzle = puzzleOf(active);
  if (!puzzle) {
    await db.finishSoupGame(active.id, { status: 'abandoned' }).catch(() => {});
    return '这局的题目找不到（题库更新过了），已经结束，发 /海龟汤 重新开一题～';
  }

  // 正在玩的那题被后台下架了：结束这局并自动换一道新的，不把下架题继续发出来
  const blockedNow = soupBlockedSet(settings.blocked ?? []);
  if (blockedNow.has(puzzle.id)) {
    await db.finishSoupGame(active.id, { status: 'abandoned' }).catch(() => {});
    if (blockedNow.size >= SOUP_TOTAL) {
      return '😵 这一题被管理员下架了，而且题库都被屏蔽光了，先玩不了海龟汤～';
    }
    const fresh = await startNewGame(ctx, db, settings, sceneKey);
    return `🚫 这题（#${puzzle.id}）被管理员下架了，已自动换一道新的～

${fresh}`;
  }

  if (input.action === 'start' || input.action === 'state') return stateText(puzzle, active, ctx, settings);

  if (input.action === 'new') {
    await db.finishSoupGame(active.id, { status: 'abandoned' }).catch(() => {});
    return `已放弃上一局（汤底没公布）\n\n${await startNewGame(ctx, db, settings, sceneKey)}`;
  }

  if (input.action === 'quit') {
    await db.finishSoupGame(active.id, { status: 'abandoned' }).catch(() => {});
    return '🕯️ 已放弃本局（汤底不公布）。想玩了随时 /海龟汤 来一题～';
  }

  if (input.action === 'reveal') {
    await db.finishSoupGame(active.id, { status: 'revealed' }).catch(() => {});
    return [
      '🕯️ 揭晓汤底（这局不算猜中）',
      '',
      puzzle.answer,
      '',
      '想继续挑战：发 /海龟汤 换一题',
    ].join('\n');
  }

  if (input.action === 'hint') {
    if (settings.maxHints <= 0) return '本局的提示功能被关掉了（网页后台可调）～';
    if (active.hints >= settings.maxHints) {
      return `💡 本局的 ${settings.maxHints} 次提示已经用完了，试试 /海龟汤 猜 或 /海龟汤 揭底`;
    }
    const next = active.hints;
    const clue = puzzle.clues[next] ?? fallbackClue(puzzle);
    await db.bumpSoupProgress(active.id, 'hints').catch(() => {});
    const after: SoupGameRow = { ...active, hints: active.hints + 1 };
    return [`💡 提示 ${next + 1}/${settings.maxHints}：${clue}`, '', stageLine(after, settings)].join('\n');
  }

  if (input.action === 'ask') {
    const question = input.text.trim();
    if (!question) return '要问什么？例如：/海龟汤 问 他是自杀吗？（主持人只答 是 / 不是 / 无关）';
    if (settings.maxQuestions > 0 && active.questions >= settings.maxQuestions) {
      return `❓ 本局的 ${settings.maxQuestions} 次提问已经用完了，试试 /海龟汤 猜 <推理> 或 /海龟汤 揭底`;
    }
    const waitMs = Math.max(0, Number(settings.cooldownSec) || 0) * 1000;
    const last = lastAskAt.get(sceneKey) ?? 0;
    const now = Date.now();
    if (waitMs > 0 && now - last < waitMs) {
      const sec = Math.ceil((waitMs - (now - last)) / 1000);
      return `慢一点～ ${sec} 秒后再问吧（同一会话提问间隔 ${settings.cooldownSec} 秒）`;
    }
    if (!settings.aiJudge) {
      return '⚙️ 网页后台关掉了「AI 裁判」，现在只能 /海龟汤 提示 或 /海龟汤 揭底（猜底仍可用）';
    }
    const call = await callSoupAi(bot, db, ctx, judgeSystemPrompt(puzzle), question);
    if (call.error || !call.reply) return `😵 裁判开小差了：${call.error ?? '没有回复'}。稍后再问一次吧～`;
    const verdict = parseJudgeReply(call.reply);
    if (!verdict) return `🤔 裁判这次没答在点上（回了：${call.reply.slice(0, 40)}）。换个说法再问一次？`;
    lastAskAt.set(sceneKey, Date.now());
    await db.bumpSoupProgress(active.id, 'questions').catch(() => {});
    const after: SoupGameRow = { ...active, questions: active.questions + 1 };
    return [
      `❓ ${ctx.authorName || '群友'} 问：${question}`,
      `🎩 主持人：${SOUP_JUDGE_TEXT[verdict]}`,
      '',
      stageLine(after, settings),
    ].join('\n');
  }

  if (input.action === 'guess') {
    const guess = input.text.trim();
    if (!guess) return '把你的推理写出来：/海龟汤 猜 <你的推理>';
    const outcome = await judgeGuess(bot, db, ctx, puzzle, settings, guess);
    if (outcome.result === 'correct') {
      await db.finishSoupGame(active.id, {
        status: 'solved', solvedBy: ctx.userOpenid, solvedByName: ctx.authorName || '',
      }).catch(() => {});
      let rewardLine = '';
      if (settings.rewardPoints > 0 && typeof db.addCheckinPoints === 'function') {
        await db.addCheckinPoints(checkinKeyOf(ctx), ctx.authorName || '', settings.rewardPoints).catch(() => {});
        rewardLine = `\n奖励 +${settings.rewardPoints} 积分！`;
      }
      return [
        `🎉 破汤成功！${ctx.authorName || '群友'} 猜中了这道题的真相！`,
        '',
        '【汤底】',
        puzzle.answer,
        `\n${rewardLine.trim()} 想再来一题：/海龟汤 换一题`,
      ].filter(Boolean).join('\n');
    }
    if (outcome.result === 'near') {
      return `🔍 有点接近了！再补一点细节，或者 /海龟汤 问 缩小范围～\n\n${stageLine(active, settings)}`;
    }
    return `❌ 不对哦……再想想？可以 /海龟汤 问 <问题> 找线索，或 /海龟汤 提示`;
  }

  return SOUP_HELP;
}

/** 没有预设提示时的兜底：从汤底第一句里摘一小段（最多 36 字）。 */
export function fallbackClue(puzzle: Pick<SoupPuzzle, 'answer'>): string {
  const first = String(puzzle.answer ?? '').split(/[。！？!\n]/).map((s) => s.trim()).find(Boolean) ?? '';
  if (!first) return '这题没有预设提示，试试问「是不是有人死了？」这类基础问题';
  const short = first.length > 36 ? `${first.slice(0, 36)}…` : first;
  return `这题没有预设提示，给你一小段汤底开头：${short}`;
}

export interface GuessOutcome {
  result: SoupGuess;
  /** ai = 大模型判定；local = 本地相似度兜底 */
  by: 'ai' | 'local';
}

/** 猜底判定：有大模型就让它判（对/接近/不对）；不可用或看不懂就退回字面相似度。 */
export async function judgeGuess(
  bot: QQBot, db: BotDatabase, ctx: MessageContext, puzzle: SoupPuzzle, settings: SoupSettings, guess: string,
): Promise<GuessOutcome> {
  if (settings.aiJudge) {
    const call = await callSoupAi(bot, db, ctx, guessSystemPrompt(puzzle), guess);
    if (call.reply) {
      const parsed = parseGuessReply(call.reply);
      if (parsed) return { result: parsed, by: 'ai' };
    }
  }
  const score = similarityScore(guess, puzzle);
  if (score >= 0.5) return { result: 'correct', by: 'local' };
  if (score >= 0.28) return { result: 'near', by: 'local' };
  return { result: 'wrong', by: 'local' };
}

/** 注册 /海龟汤 命令（别名 /汤、/soup）。 */
export function registerSoupCommands(router: Router, db: BotDatabase): void {
  router.register({
    name: '海龟汤',
    aliases: ['汤', 'soup'],
    description: `海龟汤推理（${SOUP_TOTAL} 题）：/海龟汤 [问 问题|提示|猜 推理|揭底|换一题]`,
    cooldownMs: 1200,
    handler: async ({ ctx, bot, rawArgs }) => handleSoup(ctx, bot, db, rawArgs),
  });
}
