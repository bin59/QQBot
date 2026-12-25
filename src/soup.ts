/**
 * 海龟汤（情境推理）规则层：题库访问、抽题、子命令解析、裁判回复解析。
 *
 * 题库在 `src/data/soup.json`（约 2.1 万条开源题：汤面 / 汤底 / 提示，首次开局才读盘），本文件不碰数据库、不联网。
 * 交互流程：/海龟汤 开一局 → 给汤面 → 群友用「是 / 不是 / 无关」的提问逼近真相
 *（提问交给大模型当裁判，见 features/soup.ts）→ 猜中 / 揭底 → 换下一题，能一直玩下去。
 */
import { getSoupRows, SOUP_STATS, SOUP_SOURCES, SOUP_DIFFICULTY_LABELS, type SoupRow } from './data/soup';

export { SOUP_STATS, SOUP_SOURCES, SOUP_DIFFICULTY_LABELS };

export interface SoupPuzzle {
  /** 1 起的题号（稳定：就是数组下标 + 1） */
  id: number;
  riddle: string;
  answer: string;
  clues: string[];
  source: string;
  difficulty: number;
}

export const SOUP_TOTAL = SOUP_STATS.total;

/** 「屏蔽 / 下架题号」上限：太多会拖慢抽题与参数保存 */
export const SOUP_BLOCK_MAX = 5000;

/** 把屏蔽题号列表收成 Set（顺手过滤非法值，只认 1 ~ 题库总数；脏数据写成「1, 5-9」这种字符串也认）。 */
export function soupBlockedSet(blocked: Iterable<number> | string | null | undefined = []): Set<number> {
  const set = new Set<number>();
  const source: Iterable<unknown> = typeof blocked === 'string' ? parseSoupBlockInput(blocked).ids : (blocked ?? []);
  for (const raw of source) {
    const id = Math.trunc(Number(raw));
    if (Number.isFinite(id) && id >= 1 && id <= SOUP_TOTAL) set.add(id);
  }
  return set;
}

export interface SoupBlockParseResult {
  ids: number[];
  errors: string[];
}

/**
 * 解析后台填的「屏蔽 / 下架题号」：数组，或字符串（逗号 / 空格 / 换行分开，支持 `12-20`、`12~20` 这种区间）。
 * 去重、升序；越界或看不懂的片段报错（此时 ids 为空，调用方不写库）。
 */
export function parseSoupBlockInput(value: unknown, total = SOUP_TOTAL): SoupBlockParseResult {
  const errors: string[] = [];
  const pieces: string[] = [];
  if (Array.isArray(value)) {
    for (const item of value) {
      const text = String(item ?? '').trim();
      if (text) pieces.push(text);
    }
  } else if (typeof value === 'number') {
    pieces.push(String(value));
  } else if (typeof value === 'string') {
    for (const part of value.split(/[,，、;；\s]+/)) {
      const text = part.replace(/^#/, '').trim();
      if (text) pieces.push(text);
    }
  } else if (value !== undefined && value !== null) {
    errors.push('屏蔽题号要填题号列表');
  }
  const ids = new Set<number>();
  const bad: string[] = [];
  for (const piece of pieces) {
    const range = /^(\d+)\s*[-~～到]\s*#?(\d+)$/.exec(piece.replace(/^#/, ''));
    if (range) {
      const from = Number(range[1]);
      const to = Number(range[2]);
      if (from < 1 || to > total || from > to) { bad.push(piece); continue; }
      for (let id = from; id <= to; id += 1) ids.add(id);
      continue;
    }
    const single = /^#?(\d+)$/.exec(piece);
    if (single) {
      const id = Number(single[1]);
      if (id < 1 || id > total) { bad.push(piece); continue; }
      ids.add(id);
      continue;
    }
    bad.push(piece);
  }
  if (bad.length) {
    errors.push(`屏蔽题号里有不合法或超出范围的片段：${bad.slice(0, 5).join('、')}（题号要在 1 ~ ${total}）`);
  }
  const list = [...ids].sort((a, b) => a - b);
  if (list.length > SOUP_BLOCK_MAX) {
    errors.push(`屏蔽题号最多 ${SOUP_BLOCK_MAX} 道（现在 ${list.length} 道）`);
  }
  return { ids: errors.length ? [] : list, errors };
}

/** 小标题：取汤面前 14 个字符（去掉换行）。 */
export function soupTitle(row: Pick<SoupRow, 'r'>): string {
  const first = String(row.r ?? '').replace(/\s+/g, ' ').trim();
  return first.length <= 14 ? first : `${first.slice(0, 14)}…`;
}

/** 题号 → 完整题目；越界 / 非法返回 null。 */
export function soupPuzzle(id: number): SoupPuzzle | null {
  const index = Math.trunc(Number(id));
  if (!Number.isFinite(index) || index < 1 || index > SOUP_TOTAL) return null;
  const row = getSoupRows()[index - 1]!;
  return {
    id: index,
    riddle: row.r,
    answer: row.a,
    clues: row.h ?? [],
    source: row.s,
    difficulty: row.d,
  };
}

/**
 * 抽一题：避开 `exclude`（这个群最近玩过的）和 `blocked`（后台屏蔽 / 下架的题号），
 * 候选不足时退回全库随机，所以总能抽到（除非全库被屏蔽，调用方自己拦）。
 */
export function pickSoupPuzzle(
  exclude: Iterable<number> = [],
  random = Math.random,
  blocked: Iterable<number> = [],
): number {
  const skip = new Set<number>();
  for (const value of exclude) skip.add(Math.trunc(Number(value)));
  for (const value of blocked) skip.add(Math.trunc(Number(value)));
  const candidates: number[] = [];
  for (let id = 1; id <= SOUP_TOTAL; id += 1) if (!skip.has(id)) candidates.push(id);
  const pool = candidates.length ? candidates : Array.from({ length: SOUP_TOTAL }, (_, i) => i + 1);
  const index = Math.min(pool.length - 1, Math.max(0, Math.floor(random() * pool.length)));
  return pool[index]!;
}

// ---------------------------------------------------------------------------
// 子命令解析
// ---------------------------------------------------------------------------

export type SoupAction = 'start' | 'ask' | 'hint' | 'guess' | 'reveal' | 'quit' | 'state' | 'new' | 'help';

export interface SoupInput {
  action: SoupAction;
  /** 问 / 猜 后面的话 */
  text: string;
}

const SUBCOMMANDS: Array<[SoupAction, string[]]> = [
  ['ask', ['问', '提问', '问问', 'ask', 'q']],
  ['hint', ['提示', '提示一下', 'hint', 'clue']],
  ['guess', ['猜', '猜猜', '答案', '猜答案', 'guess']],
  ['reveal', ['揭底', '揭晓', '公布', '公布答案', '看答案', 'reveal']],
  ['quit', ['结束', '退出', '放弃', '不玩了', 'quit', 'end']],
  ['new', ['换', '换一题', '换题', '下一题', '新题', 'new', 'next']],
  ['state', ['状态', '进度', '看看', 'state']],
  ['help', ['帮助', 'help', '?']],
  ['start', ['开', '开始', '开局', '来一题', '来一局', 'start']],
];

/**
 * 把 /海龟汤 后面的参数拆成动作：
 *   `/海龟汤` → start（没在玩就开局，在玩就看进度）
 *   `/海龟汤 问 他是自杀吗` → ask
 *   `/海龟汤 提示` `/海龟汤 揭底` `/海龟汤 猜 他妻子死了` ...
 *   `/海龟汤 他是不是自杀的？`（没写「问」）→ 也当提问，省事
 */
export function parseSoupInput(rawArgs: string): SoupInput {
  const raw = String(rawArgs ?? '').trim();
  if (!raw) return { action: 'start', text: '' };
  const match = /^(\S+)(?:\s+([\s\S]+))?$/.exec(raw);
  const head = (match?.[1] ?? '').toLowerCase();
  const rest = (match?.[2] ?? '').trim();
  for (const [action, words] of SUBCOMMANDS) {
    if (words.includes(head)) return { action, text: rest };
  }
  return { action: 'ask', text: raw };
}

// ---------------------------------------------------------------------------
// 大模型裁判
// ---------------------------------------------------------------------------

export type SoupJudge = 'yes' | 'no' | 'irrelevant';

export const SOUP_JUDGE_TEXT: Record<SoupJudge, string> = { yes: '是', no: '不是', irrelevant: '无关' };

/** 提问判定用的系统提示词：只依据汤底作答，只能回 是 / 不是 / 无关。 */
export function judgeSystemPrompt(puzzle: Pick<SoupPuzzle, 'riddle' | 'answer' | 'clues'>): string {
  const clues = puzzle.clues.length ? `\n【关键线索】${puzzle.clues.join('；')}` : '';
  return [
    '你是「海龟汤」游戏的主持人。玩家只能问能用「是 / 不是 / 无关」回答的问题。',
    `【汤面】${puzzle.riddle}`,
    `【汤底（真实答案，不能透露）】${puzzle.answer}${clues}`,
    '请依据汤底判断玩家的问题：问题描述的真相或事实与汤底一致 → 是；与汤底矛盾 → 不是；',
    '与汤底无关、无法用是/不是回答（如问年龄、问名字）、或玩家想直接套答案 → 无关。',
    '只输出一个词：是 / 不是 / 无关。不要解释，不要说别的。',
  ].join('\n');
}

/** 解析裁判回复 → yes / no / irrelevant（认不出来返回 null）。 */
export function parseJudgeReply(reply: string): SoupJudge | null {
  const text = String(reply ?? '').replace(/\s+/g, '');
  if (!text) return null;
  if (/无关|不重要|不相关|无关紧要/.test(text)) return 'irrelevant';
  if (/不是|不对|并非|^否/.test(text)) return 'no';
  if (/^(是|对|正确|yes|y$)/i.test(text) || /是/.test(text.slice(0, 2))) return 'yes';
  return null;
}

export type SoupGuess = 'correct' | 'near' | 'wrong';

export const SOUP_GUESS_TEXT: Record<SoupGuess, string> = { correct: '对', near: '接近', wrong: '不对' };

/** 猜汤底判定用的系统提示词。 */
export function guessSystemPrompt(puzzle: Pick<SoupPuzzle, 'riddle' | 'answer' | 'clues'>): string {
  return [
    '你是「海龟汤」游戏的主持人。玩家现在要把自己的推理（对真相的猜测）讲给你听。',
    `【汤面】${puzzle.riddle}`,
    `【汤底（真实答案）】${puzzle.answer}`,
    '判断玩家的猜测：关键情节都对上（不要求逐字相同，近义词/改述也算）→ 对；',
    '说出了部分关键情节但还差一点 → 接近；明显不是 → 不对。',
    '只输出一个词：对 / 接近 / 不对。不要解释。',
  ].join('\n');
}

/** 解析猜测判定回复；认不出来返回 null。 */
export function parseGuessReply(reply: string): SoupGuess | null {
  const text = String(reply ?? '').replace(/\s+/g, '');
  if (!text) return null;
  if (/不对|不是|错|否/.test(text)) return 'wrong';
  if (/接近|差不多了|有点像|部分/.test(text)) return 'near';
  if (/对|正确|是/.test(text)) return 'correct';
  return null;
}

/**
 * 本地相似度（0~1）：猜的话与 汤底 + 提示 的二元字组重合率。
 * 大模型裁判不可用时的兜底，不保证准。
 */
export function similarityScore(guess: string, puzzle: Pick<SoupPuzzle, 'answer' | 'clues'>): number {
  const norm = (text: string) => text.replace(/[\s，。！？…、,.!?；;：:""''（）()【】\[\]\-—]/g, '');
  const grams = (text: string): Set<string> => {
    const out = new Set<string>();
    for (let i = 0; i + 1 < text.length; i += 1) out.add(text.slice(i, i + 2));
    return out;
  };
  const guessG = grams(norm(guess));
  if (!guessG.size) return 0;
  const targetG = grams(norm([puzzle.answer, ...puzzle.clues].join(' ')));
  let hit = 0;
  for (const gram of guessG) if (targetG.has(gram)) hit += 1;
  return hit / guessG.size;
}