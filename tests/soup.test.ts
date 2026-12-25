import assert from 'node:assert/strict';
import test from 'node:test';
import http from 'node:http';
import { loadConfig } from '../src/config';
import { Logger } from '../src/logger';
import { Router } from '../src/router';
import type { BotDatabase, SoupGameRow } from '../src/db';
import type { MessageContext } from '../src/types';
import type { QQBot } from '../src/bot';
import { getSoupRows, SOUP_STATS } from '../src/data/soup';
import {
  SOUP_BLOCK_MAX, SOUP_TOTAL, guessSystemPrompt, judgeSystemPrompt, parseGuessReply, parseJudgeReply,
  parseSoupBlockInput, parseSoupInput, pickSoupPuzzle, similarityScore, soupBlockedSet, soupPuzzle, soupTitle,
} from '../src/soup';
import { applySettingsPatch, defaultSettings } from '../src/settings';
import { SOUP_HELP, fallbackClue, handleSoup, registerSoupCommands } from '../src/features/soup';

const logger = new Logger('error');
const config = loadConfig({ dryRun: true });

function context(content: string, patch: Partial<MessageContext> = {}): MessageContext {
  return {
    scene: 'group', eventId: 'e1', msgId: 'm1', targetOpenid: 'Gsoup', userOpenid: 'U1',
    authorName: '鱼片', content, rawContent: content, timestamp: '',
    attachments: [], isBot: false, dedupeKey: `k-${content}`, payload: { op: 0, d: {} },
    ...patch,
  };
}

function makeBot(opts: { soup?: Record<string, unknown>; aiBaseUrl?: string; aiJudge?: boolean } = {}) {
  const soup = {
    enabled: true, aiJudge: opts.aiJudge !== false, maxQuestions: 30, maxHints: 3,
    rewardPoints: 15, cooldownSec: 0, ...(opts.soup ?? {}),
  };
  const ai = opts.aiBaseUrl
    ? {
      enabled: true, baseUrl: opts.aiBaseUrl, apiKey: 'sk-test-key', model: 'test-model',
      autoReply: false, maxHistory: 5, timeoutMs: 5000, systemPrompt: '',
    }
    : null;
  return {
    settings: { get: () => ({ soup, ai }) },
    config: { ai: ai ?? undefined },
  } as unknown as QQBot;
}

/** 内存版海龟汤库：只实现命令用到的几个方法。 */
function memorySoupDb() {
  let nextId = 1;
  const games: SoupGameRow[] = [];
  const points = new Map<string, number>();
  const logs: any[] = [];
  const db: any = {
    async getActiveSoup(sceneKey: string) {
      const found = games.filter((g) => g.sceneKey === sceneKey && g.status === 'playing');
      return found.length ? { ...found[found.length - 1] } : null;
    },
    async startSoupGame(input: any) {
      const row: SoupGameRow = {
        id: nextId++, sceneKey: input.sceneKey, puzzleId: input.puzzleId, status: 'playing',
        startedBy: input.startedBy, startedByName: input.startedByName,
        solvedBy: '', solvedByName: '', questions: 0, hints: 0, day: input.day,
        createdAt: '2026-12-23 10:00:00', updatedAt: '', finishedAt: '',
      };
      games.push(row);
      return row.id;
    },
    async bumpSoupProgress(id: number, kind: 'questions' | 'hints') {
      const row = games.find((g) => g.id === id);
      if (row) row[kind] += 1;
    },
    async finishSoupGame(id: number, input: { status: string; solvedBy?: string; solvedByName?: string }) {
      const row = games.find((g) => g.id === id);
      if (!row) return;
      row.status = input.status;
      row.solvedBy = input.solvedBy ?? '';
      row.solvedByName = input.solvedByName ?? '';
      row.finishedAt = '2026-12-23 10:05:00';
    },
    async listRecentSoupIds(sceneKey: string) {
      return games.filter((g) => g.sceneKey === sceneKey).map((g) => g.puzzleId);
    },
    async addCheckinPoints(key: string, _name: string, amount: number) {
      points.set(key, (points.get(key) ?? 0) + amount);
      return points.get(key) ?? 0;
    },
    async insertAiLog(entry: any) { logs.push(entry); return logs.length; },
  } as unknown as BotDatabase;
  return { db, games, points, logs };
}

/** 假大模型服务：按调用顺序决定回复（字符串 = 正常回复，null = 500 报错）。 */
function startModel(replies: Array<string | null>): Promise<{ baseUrl: string; close: () => void; calls: any[] }> {
  const calls: any[] = [];
  const server = http.createServer((req, res) => {
    let raw = '';
    req.on('data', (chunk) => { raw += chunk; });
    req.on('end', () => {
      try { calls.push(JSON.parse(raw)); } catch { calls.push(raw); }
      const reply = replies.length ? replies[Math.min(calls.length - 1, replies.length - 1)] : null;
      if (reply === null) {
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: { message: '上游模型炸了' } }));
        return;
      }
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ choices: [{ message: { content: reply } }] }));
    });
  });
  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      const address = server.address();
      const port = typeof address === 'object' && address ? address.port : 0;
      resolve({ baseUrl: `http://127.0.0.1:${port}/v1`, close: () => server.close(), calls });
    });
  });
}

// ---------------------------------------------------------------------------

test('子命令解析：空 / 问 / 提示 / 猜 / 揭底 / 换 / 放弃 / 状态 / 帮助 / 没写「问」也当提问', () => {
  assert.deepEqual(parseSoupInput(''), { action: 'start', text: '' });
  assert.deepEqual(parseSoupInput('开'), { action: 'start', text: '' });
  assert.deepEqual(parseSoupInput('问 他是自杀吗'), { action: 'ask', text: '他是自杀吗' });
  assert.deepEqual(parseSoupInput('提示'), { action: 'hint', text: '' });
  assert.deepEqual(parseSoupInput('猜 他以为汤是人肉'), { action: 'guess', text: '他以为汤是人肉' });
  assert.deepEqual(parseSoupInput('揭底'), { action: 'reveal', text: '' });
  assert.deepEqual(parseSoupInput('换一题'), { action: 'new', text: '' });
  assert.deepEqual(parseSoupInput('下一题'), { action: 'new', text: '' });
  assert.deepEqual(parseSoupInput('放弃'), { action: 'quit', text: '' });
  assert.deepEqual(parseSoupInput('状态'), { action: 'state', text: '' });
  assert.deepEqual(parseSoupInput('帮助'), { action: 'help', text: '' });
  assert.deepEqual(parseSoupInput('他是不是死了？'), { action: 'ask', text: '他是不是死了？' });
});

test('裁判回复解析：是 / 不是 / 无关 与 对 / 接近 / 不对', () => {
  assert.equal(parseJudgeReply('是'), 'yes');
  assert.equal(parseJudgeReply('是。'), 'yes');
  assert.equal(parseJudgeReply('不是'), 'no');
  assert.equal(parseJudgeReply('不是，而是……'), 'no');
  assert.equal(parseJudgeReply('否'), 'no');
  assert.equal(parseJudgeReply('无关'), 'irrelevant');
  assert.equal(parseJudgeReply('不相关'), 'irrelevant');
  assert.equal(parseJudgeReply('这个无法判断'), null);

  assert.equal(parseGuessReply('对'), 'correct');
  assert.equal(parseGuessReply('正确'), 'correct');
  assert.equal(parseGuessReply('接近'), 'near');
  assert.equal(parseGuessReply('有点接近了'), 'near');
  assert.equal(parseGuessReply('不对'), 'wrong');
  assert.equal(parseGuessReply('不是这样'), 'wrong');
  assert.equal(parseGuessReply(''), null);
});

test('题库：约 1.8 万条、没有重复的汤面、字段完整、抽题可避开已玩过的', () => {
  assert.ok(SOUP_TOTAL >= 17000, `题库太小：${SOUP_TOTAL}`);
  assert.equal(SOUP_STATS.total, SOUP_TOTAL);
  const seen = new Set<string>();
  for (const row of getSoupRows()) {
    assert.ok(row.r.length >= 8 && row.r.length <= 600);
    assert.ok(row.a.length >= 8 && row.a.length <= 1200);
    const key = row.r.replace(/\s+/g, '');
    assert.ok(!seen.has(key), `重复汤面：${row.r.slice(0, 30)}`);
    seen.add(key);
    if (row.h) assert.ok(row.h.length <= 3 && row.h.every((h) => h.length >= 2));
    assert.ok([1, 2, 3].includes(row.d));
  }
  const first = soupPuzzle(1);
  assert.ok(first && first.riddle.length > 0 && first.answer.length > 0);
  assert.equal(soupPuzzle(0), null);
  assert.equal(soupPuzzle(SOUP_TOTAL + 1), null);
  assert.ok(soupTitle(getSoupRows()[0]!).length <= 15);

  // 抽题：避开传入的题号
  assert.ok(![1, 2, 3].includes(pickSoupPuzzle([1, 2, 3], () => 0)));
  // 全部排除时退回全库随机，仍能给出题号
  const all = Array.from({ length: SOUP_TOTAL }, (_, i) => i + 1);
  const picked = pickSoupPuzzle(all, () => 0.5);
  assert.ok(picked >= 1 && picked <= SOUP_TOTAL);

  // 提示词里有汤面 + 汤底 + 三个选项
  const prompt = judgeSystemPrompt(first!);
  assert.ok(prompt.includes(first!.riddle) && prompt.includes(first!.answer));
  assert.ok(prompt.includes('是') && prompt.includes('不是') && prompt.includes('无关'));
  assert.ok(guessSystemPrompt(first!).includes('对 / 接近 / 不对'));
});

test('本地相似度兜底：照抄汤底最高，瞎写很低', () => {
  const puzzle = soupPuzzle(1)!;
  assert.ok(similarityScore(puzzle.answer, puzzle) >= 0.99);
  assert.ok(similarityScore('zzzzxxxx qqqq 完全无关', puzzle) < 0.15);
  const half = puzzle.answer.slice(0, Math.ceil(puzzle.answer.length * 0.6));
  assert.ok(similarityScore(half, puzzle) > similarityScore('zzzzxxxx qqqq 完全无关', puzzle));
  assert.ok(fallbackClue(puzzle).length > 0);
});

test('流程（无 AI）：开局 → 状态 → 提示 → 猜错 → 猜中领积分 → 换题 → 揭底 → 放弃', async () => {
  const mem = memorySoupDb();
  const bot = makeBot(); // 没配 AI：猜底走本地相似度
  const ctx = context('/海龟汤');
  const scene = 'group:Gsoup';

  const start = await handleSoup(ctx, bot, mem.db, '');
  assert.match(start, /🕵️ 海龟汤/);
  assert.match(start, /【汤面】/);
  assert.equal(mem.games.length, 1);
  const game = mem.games[0]!;
  assert.equal(game.sceneKey, scene);
  assert.equal(game.status, 'playing');
  const puzzle = soupPuzzle(game.puzzleId)!;
  assert.ok(start.includes(puzzle.riddle), '开局文本要有汤面');

  // 再来一次 = 看状态，不新开一局
  const state = await handleSoup(ctx, bot, mem.db, '');
  assert.match(state, /进行中的海龟汤/);
  assert.equal(mem.games.length, 1);

  // 提示：用第一条线索（没线索就退回汤底摘句）
  const hintText = (puzzle.clues[0] ?? fallbackClue(puzzle));
  const hint1 = await handleSoup(ctx, bot, mem.db, '提示');
  assert.match(hint1, /💡 提示 1\/3/);
  assert.ok(hint1.includes(hintText.slice(0, 12)));
  assert.equal(mem.games[0]!.hints, 1);
  await handleSoup(ctx, bot, mem.db, '提示');
  await handleSoup(ctx, bot, mem.db, '提示');
  const hint4 = await handleSoup(ctx, bot, mem.db, '提示');
  assert.match(hint4, /提示已经用完了/);
  assert.equal(mem.games[0]!.hints, 3);

  // 猜错（离题千里 → 本地相似度判不对）
  const wrong = await handleSoup(ctx, bot, mem.db, '猜 zzzz qqqq 完全无关的东西');
  assert.match(wrong, /不对/);
  assert.equal(mem.games[0]!.status, 'playing');

  // 猜中（直接照抄汤底）
  const win = await handleSoup(ctx, bot, mem.db, `猜 ${puzzle.answer}`);
  assert.match(win, /破汤成功/);
  assert.ok(win.includes(puzzle.answer));
  assert.match(win, /\+15 积分/);
  assert.equal(mem.games[0]!.status, 'solved');
  assert.equal(mem.games[0]!.solvedBy, 'U1');
  assert.equal(mem.points.get('group:U1'), 15);

  // 猜中后再发 = 自动开新一局（并且避开上一题）
  const again = await handleSoup(ctx, bot, mem.db, '');
  assert.match(again, /【汤面】/);
  assert.equal(mem.games.length, 2);
  assert.notEqual(mem.games[1]!.puzzleId, game.puzzleId, '新一局不要立刻重复上一题');

  // 换一题：上一局标成放弃
  const swapped = await handleSoup(ctx, bot, mem.db, '换一题');
  assert.match(swapped, /已放弃上一局/);
  assert.match(swapped, /【汤面】/);
  assert.equal(mem.games[1]!.status, 'abandoned');
  assert.equal(mem.games.length, 3);

  // 揭底
  const revealed = await handleSoup(ctx, bot, mem.db, '揭底');
  const p3 = soupPuzzle(mem.games[2]!.puzzleId)!;
  assert.match(revealed, /揭晓汤底/);
  assert.ok(revealed.includes(p3.answer));
  assert.equal(mem.games[2]!.status, 'revealed');

  // 开一局后放弃
  await handleSoup(ctx, bot, mem.db, '');
  const quit = await handleSoup(ctx, bot, mem.db, '放弃');
  assert.match(quit, /已放弃本局/);
  assert.equal(mem.games[3]!.status, 'abandoned');
});

test('没开局时提问 / 提示 给引导；帮助与关闭开关', async () => {
  const mem = memorySoupDb();
  const bot = makeBot();
  const ctx = context('/海龟汤', { targetOpenid: 'Gsoup2' });
  assert.match(await handleSoup(ctx, bot, mem.db, '提示'), /还没开局/);
  assert.match(await handleSoup(ctx, bot, mem.db, '揭底'), /还没开局/);
  assert.match(await handleSoup(ctx, bot, mem.db, '问 他在吗'), /还没开局/);
  assert.equal(await handleSoup(ctx, bot, mem.db, '帮助'), SOUP_HELP);

  const closed = makeBot({ soup: { enabled: false } });
  assert.match(await handleSoup(ctx, closed, mem.db, ''), /暂时关闭/);
});

test('AI 裁判：问 → 是 / 无关；猜 → 接近 / 对；提问上限生效', async () => {
  const mem = memorySoupDb();
  const model = await startModel(['是', '不相关', '接近', '对']);
  try {
  const bot = makeBot({ aiBaseUrl: model.baseUrl, soup: { maxQuestions: 2 } });
  const ctx = context('/海龟汤', { targetOpenid: 'GsoupAi' });
  const start = await handleSoup(ctx, bot, mem.db, '');
  const puzzle = soupPuzzle(mem.games[0]!.puzzleId)!;
  assert.match(start, /【汤面】/);

  const asked1 = await handleSoup(ctx, bot, mem.db, '问 他是自杀的吗');
  assert.match(asked1, /主持人：是/);
  assert.match(asked1, /已问 1\/2/);
  assert.equal(mem.games[0]!.questions, 1);

  const asked2 = await handleSoup(ctx, bot, mem.db, '问 他是男的');
  assert.match(asked2, /主持人：无关/);
  assert.equal(mem.games[0]!.questions, 2);

  // 提问用完
  const asked3 = await handleSoup(ctx, bot, mem.db, '问 还有吗');
  assert.match(asked3, /提问已经用完了/);

  // AI 猜底：接近 → 对
  const near = await handleSoup(ctx, bot, mem.db, '猜 他猜到了一半');
  assert.match(near, /有点接近了/);
  assert.equal(mem.games[0]!.status, 'playing');
  const correct = await handleSoup(ctx, bot, mem.db, '猜 这回猜对了');
  assert.match(correct, /破汤成功/);
  assert.equal(mem.games[0]!.status, 'solved');

  // AI 流水 source = soup、问题带 [海龟汤] 前缀
  assert.ok(mem.logs.length >= 4);
  assert.equal(mem.logs[0].source, 'soup');
  assert.match(mem.logs[0].question, /^\[海龟汤\]/);

  // 问的内容确实发给了模型（system 里有汤面/汤底）
  assert.ok(String(model.calls[0].messages[0].content).includes(puzzle.riddle));
  assert.equal(model.calls[0].messages[1].content, '他是自杀的吗');
  } finally { model.close(); }
});

test('AI 不可用 / 关闭 AI 裁判 时的提示', async () => {
  const mem = memorySoupDb();
  const noAi = makeBot();
  const ctx = context('/海龟汤', { targetOpenid: 'GsoupNoAi' });
  await handleSoup(ctx, noAi, mem.db, '');
  const reply = await handleSoup(ctx, noAi, mem.db, '问 他是自杀吗');
  assert.match(reply, /裁判开小差/);
  assert.match(reply, /AI 未配置密钥/);
  assert.equal(mem.games[0]!.questions, 0, '裁判失败不算提问次数');

  const off = makeBot({ aiJudge: false });
  const ctx2 = context('/海龟汤', { targetOpenid: 'GsoupNoJudge' });
  await handleSoup(ctx2, off, mem.db, '');
  assert.match(await handleSoup(ctx2, off, mem.db, '问 他是自杀吗'), /关掉了「AI 裁判」/);
});

test('AI 裁判报错时提示开小差，不抛异常；猜底退回本地相似度', async () => {
  const mem = memorySoupDb();
  const model = await startModel([null]); // 500
  try {
  const bot = makeBot({ aiBaseUrl: model.baseUrl });
  const ctx = context('/海龟汤', { targetOpenid: 'GsoupErr' });
  await handleSoup(ctx, bot, mem.db, '');
  const reply = await handleSoup(ctx, bot, mem.db, '问 他在吗');
  assert.match(reply, /裁判开小差/);
  const puzzle = soupPuzzle(mem.games[0]!.puzzleId)!;
  // 猜底：模型挂了 → 本地相似度兜底；照抄汤底仍能判对
  const win = await handleSoup(ctx, bot, mem.db, `猜 ${puzzle.answer}`);
  assert.match(win, /破汤成功/);
  } finally { model.close(); }
});

test('注册命令：/海龟汤 有别名 汤 / soup，描述里带题库总数', () => {
  const router = new Router(config, logger);
  registerSoupCommands(router, memorySoupDb().db);
  const command = router.list().find((item) => item.name === '海龟汤');
  assert.ok(command);
  assert.ok(command!.aliases?.includes('汤') && command!.aliases?.includes('soup'));
  assert.ok(command!.description.includes(String(SOUP_TOTAL)));
});
test('屏蔽题号解析：数组 / 逗号 / 区间 / 去重升序；越界与非数字报错', () => {
  assert.deepEqual(parseSoupBlockInput('12, 20-23, #30').ids, [12, 20, 21, 22, 23, 30]);
  assert.deepEqual(parseSoupBlockInput([3, '3', '1~2']).ids, [1, 2, 3]);
  assert.deepEqual(parseSoupBlockInput('  5\n7、9  ').ids, [5, 7, 9]);
  assert.deepEqual(parseSoupBlockInput('').ids, []);
  assert.deepEqual(parseSoupBlockInput(42).ids, [42]);

  const out = parseSoupBlockInput(`${SOUP_TOTAL + 1}, 0, abc, 8-2`);
  assert.equal(out.ids.length, 0, '有非法片段就整批不生效');
  assert.equal(out.errors.length, 1);
  assert.match(out.errors[0]!, /不合法|超出范围/);
  const tooMany = parseSoupBlockInput(`1-${SOUP_BLOCK_MAX + 5}`, SOUP_BLOCK_MAX + 10);
  assert.ok(tooMany.errors[0]!.includes(String(SOUP_BLOCK_MAX)));

  assert.equal(soupBlockedSet([1, 2, SOUP_TOTAL + 9, 0, Number.NaN]).size, 2);
});

test('抽题避开屏蔽题号；参数校验：soup.blocked 写法不合法整批拒绝', () => {
  // 屏蔽 1、2、3 → random=0 一定抽到 4
  assert.equal(pickSoupPuzzle([], () => 0, [1, 2, 3]), 4);
  assert.equal(pickSoupPuzzle([1, 2], () => 0, [3, 4]), 5);
  // 全库屏蔽（模拟小池）：candidates 空时退回全库随机，不抛错（真实全库屏蔽在命令里会被拦）
  assert.equal(pickSoupPuzzle([], () => 0, Array.from({ length: SOUP_TOTAL }, (_, i) => i + 1)), 1);

  const start = defaultSettings(config);
  assert.deepEqual(start.soup.blocked, []);
  const good = applySettingsPatch(start, { soup: { blocked: '10, 20-22' } });
  assert.equal(good.errors.length, 0);
  assert.deepEqual(good.value.soup.blocked, [10, 20, 21, 22]);
  const bad = applySettingsPatch(good.value, { soup: { blocked: '0, 999999' } });
  assert.ok(bad.errors.length > 0);
  assert.deepEqual(bad.value.soup.blocked, [10, 20, 21, 22], '校验失败时保留原值');
  // 不带 blocked 的保存不会把已有屏蔽清空
  const other = applySettingsPatch(good.value, { soup: { maxQuestions: 40 } });
  assert.deepEqual(other.value.soup.blocked, [10, 20, 21, 22]);
  assert.equal(other.value.soup.maxQuestions, 40);
});

test('命令：屏蔽的题永远抽不到；正在玩的题被下架会自动换新的；全屏蔽时给提示', async () => {
  const mem = memorySoupDb();
  const bot = makeBot({ soup: { blocked: '1-50' } });
  const ctx = context('/海龟汤', { targetOpenid: 'GsoupBlocked' });
  for (let i = 0; i < 6; i += 1) {
    const reply = await handleSoup(ctx, bot, mem.db, i === 0 ? '' : '换一题');
    const id = mem.games[mem.games.length - 1]!.puzzleId;
    assert.ok(id > 50, `抽到了被屏蔽的 #${id}`);
    assert.match(reply, new RegExp(`第 ${id} 号`));
  }

  // 正在玩的那题被后台下架 → 下次交互自动结束旧的、换一道新的
  const activeBefore = mem.games[mem.games.length - 1]!;
  const blockedNow = makeBot({ soup: { blocked: [...Array.from({ length: 50 }, (_, i) => i + 1), activeBefore.puzzleId] } });
  const reply = await handleSoup(ctx, blockedNow, mem.db, '问 他是自杀吗');
  assert.match(reply, new RegExp(`#${activeBefore.puzzleId}.*下架`));
  assert.equal(mem.games.find((g) => g.id === activeBefore.id)!.status, 'abandoned');
  const fresh = mem.games[mem.games.length - 1]!;
  assert.notEqual(fresh.id, activeBefore.id);
  assert.equal(fresh.status, 'playing');
  assert.ok(!(fresh.puzzleId >= 1 && fresh.puzzleId <= 50), '换到的新题也不能是被屏蔽的');
  assert.notEqual(fresh.puzzleId, activeBefore.puzzleId);

  // 全库屏蔽（绕过网页上限直接灌全量，防守护城河）：开局直接说清楚，不建对局
  const before = mem.games.length;
  const allBlocked = makeBot({ soup: { blocked: Array.from({ length: SOUP_TOTAL }, (_, i) => i + 1) } });
  const none = await handleSoup(context('/海龟汤', { targetOpenid: 'GsoupAllBlocked' }), allBlocked, mem.db, '');
  assert.match(none, /全部屏蔽/);
  assert.equal(mem.games.length, before);
});
