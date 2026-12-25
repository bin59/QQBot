/**
 * 生成 海龟汤 / 推理 题库 src/data/soup.ts（一次性 / 可重复跑）。
 *
 * 数据全部来自公开开源项目（许可与出处见 README「海龟汤题库来源」）：
 *   - lpj990/haiguitang（HF，Apache-2.0）：neww_clue_data.jsonl，16,563 条 汤面/汤底/线索/问答
 *   - neurostellar/haiguitang（HF）：turtle.json，3,729 条「故事情节 / 真相」生成题
 *   - solcat1007/haitao-puzzle（GitHub，MIT/内容民间流传）：puzzles.json，143 条带提示与判定事实
 *   - skhdjsh/dsh-turtle-soup（GitHub，MIT）：bank-seed.json，100 条（含 清汤/红汤 本格/变格）
 *   - ZeroTang05/Situation-Puzzle（GitHub，GPL-3.0）：data/library.json，350 条（作者原创/改编署名）
 *   - Wangdajin11/turtle-soup（GitHub）：lib/seed-soups.json，25 条
 *   - spoonnotfound/soupbase（GitHub，CC BY-SA 4.0）：content/puzzles/zh/*.json，50 条
 *   - mazzzystar/TurtleBench（GitHub）：data/zh/stories.json，32 条
 *
 * 源文件放在 `.workbuddy/soup-src/`（不随仓库走，脚本里没有下载逻辑：
 * 用 webfetch 或 `curl -L https://hf-mirror.com/datasets/.../resolve/main/...` / `cdn.jsdelivr.net/gh/...` 拉）。
 * 用法：node scripts/build-soup-data.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const srcDir = path.join(root, '.workbuddy', 'soup-src');
const outFile = path.join(root, 'src', 'data', 'soup.ts');

function readJson(name) {
  const file = path.join(srcDir, name);
  if (!fs.existsSync(file)) {
    console.warn(`[skip] 找不到 ${name}`);
    return null;
  }
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

function readJsonl(name) {
  const file = path.join(srcDir, name);
  if (!fs.existsSync(file)) {
    console.warn(`[skip] 找不到 ${name}`);
    return [];
  }
  const out = [];
  for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
    if (!line.trim()) continue;
    try { out.push(JSON.parse(line)); } catch { /* 坏行跳过 */ }
  }
  return out;
}

const norm = (text) => String(text ?? '')
  .replace(/\s+/g, '')
  .replace(/[，。！？…、,.!?~～"'“”‘’（）()【】\[\]：:；;—-]/g, '')
  .toLowerCase();

const rows = [];
const seen = new Set();
const stats = {};

function add(entry) {
  const riddle = String(entry.riddle ?? '').replace(/\r/g, '').replace(/\n{3,}/g, '\n\n').trim();
  const answer = String(entry.answer ?? '').replace(/\r/g, '').replace(/\n{3,}/g, '\n\n').trim();
  if (riddle.length < 8 || riddle.length > 600) return false;
  if (answer.length < 8 || answer.length > 1200) return false;
  const key = norm(riddle);
  if (key.length < 6 || seen.has(key)) return false;
  if (key === norm(answer)) return false;
  const clues = (entry.clues ?? [])
    .map((item) => String(item ?? '').replace(/\s+/g, ' ').trim())
    .filter((item) => item.length >= 2 && item.length <= 120)
    .slice(0, 3);
  seen.add(key);
  rows.push({
    r: riddle,
    a: answer,
    h: clues.length ? clues : undefined,
    s: entry.source || 'unknown',
    d: Math.max(1, Math.min(3, Number(entry.difficulty) || 2)),
  });
  stats[entry.source] = (stats[entry.source] ?? 0) + 1;
  return true;
}

function difficultyOf(value) {
  const text = String(value ?? '').trim().toLowerCase();
  if (!text) return 2;
  if (text === '1' || text === '简单' || text === 'easy') return 1;
  if (text === '2' || text === '中等' || text === 'normal' || text === 'medium') return 2;
  if (text === '3' || text === '烧脑' || text === 'hard' || text === '困难') return 3;
  const n = Number(text);
  if (Number.isFinite(n)) return n <= 2 ? 1 : n === 3 ? 2 : 3;
  return 2;
}

// ---- 1. solcat1007/haitao-puzzle：143 条带 hints + key_facts ----
const haitao = readJson('haitao143.json');
if (haitao?.puzzles) {
  for (const p of haitao.puzzles) {
    add({
      riddle: p.surface, answer: p.solution, clues: p.hints ?? [],
      source: 'haitao', difficulty: difficultyOf(p.difficulty),
    });
  }
}

// ---- 2. spoonnotfound/soupbase：50 条（CC BY-SA 4.0） ----
const soupbaseDir = path.join(srcDir, 'soupbase_zh');
if (fs.existsSync(soupbaseDir)) {
  for (const file of fs.readdirSync(soupbaseDir).filter((f) => f.endsWith('.json')).sort()) {
    try {
      const p = JSON.parse(fs.readFileSync(path.join(soupbaseDir, file), 'utf8'));
      add({
        riddle: p.surface, answer: p.solution, clues: p.hints ?? [],
        source: 'soupbase', difficulty: difficultyOf(p.difficulty),
      });
    } catch { /* 跳过坏文件 */ }
  }
}

// ---- 3. skhdjsh/dsh-turtle-soup：100 条 ----
const dsh = readJson('dsh_bank.json');
if (dsh?.puzzles) {
  for (const p of dsh.puzzles) {
    add({
      riddle: p.face, answer: p.truth, clues: p.hints ?? [],
      source: 'dsh', difficulty: difficultyOf(p.difficulty),
    });
  }
}

// ---- 4. ZeroTang05/Situation-Puzzle：350 条 ----
const situation = readJson('situation_lib.json');
if (Array.isArray(situation)) {
  for (const p of situation) {
    add({
      riddle: p.story, answer: p.answer, clues: p.hints?.map((h) => (typeof h === 'string' ? h : (h?.text ?? h?.content ?? ''))) ?? [],
      source: 'situation', difficulty: difficultyOf(p.difficulty),
    });
  }
}

// ---- 5. Wangdajin11/turtle-soup：25 条 ----
const wang = readJson('wang_seed.json');
if (Array.isArray(wang)) {
  for (const p of wang) {
    add({
      riddle: p.soup_face, answer: p.answer_key ?? p.answer,
      clues: (p.hints ?? []).map((h) => (typeof h === 'string' ? h : (h?.text ?? h?.content ?? ''))),
      source: 'wang', difficulty: difficultyOf(p.difficulty),
    });
  }
}

// ---- 6. mazzzystar/TurtleBench：32 条 ----
const tb = readJson('tb_stories_zh.json');
if (Array.isArray(tb)) {
  for (const p of tb) {
    add({ riddle: p.surface, answer: p.bottom, clues: [], source: 'turtlebench', difficulty: 2 });
  }
}

// ---- 7. lpj990/haiguitang：16,563 条（主角，Apache-2.0） ----
let lpjSkipped = 0;
for (const p of readJsonl('lpj_haiguitang.jsonl')) {
  const clues = String(p.Clues ?? '').split('\n')
    .map((line) => line.replace(/^\s*\d+\s*[.、)]\s*/, '').trim())
    .filter(Boolean);
  const riddleLen = String(p.Riddle ?? '').trim().length;
  const diff = riddleLen <= 40 ? 1 : riddleLen >= 85 ? 3 : 2;
  if (!add({ riddle: p.Riddle, answer: p.Solution, clues, source: 'lpj', difficulty: diff })) lpjSkipped += 1;
}

// ---- 8. neurostellar/haiguitang：3,729 条生成题（故事情节 / 真相） ----
let neuroSkipped = 0;
for (const p of readJson('neurostellar_turtle.json') ?? []) {
  const out = String(p.output ?? '');
  const m = /故事情节[：:]\s*([\s\S]*?)\n?真相[：:]\s*([\s\S]+)$/.exec(out);
  if (!m) { neuroSkipped += 1; continue; }
  if (!add({ riddle: m[1], answer: m[2], clues: [], source: 'neuro', difficulty: 2 })) neuroSkipped += 1;
}

console.log('per-source:', stats);
console.log('total', rows.length, '| lpj skipped', lpjSkipped, '| neuro skipped', neuroSkipped);

const bySource = Object.entries(stats).sort((a, b) => b[1] - a[1]);
const diffCount = [0, 0, 0];
for (const row of rows) diffCount[row.d - 1] += 1;

const jsonOut = outFile.replace(/\.ts$/, '.json');
fs.mkdirSync(path.dirname(outFile), { recursive: true });
fs.writeFileSync(jsonOut, JSON.stringify(rows), 'utf8');

const header = `/**
 * 海龟汤 / 推理题库入口（自动生成，别手改；改上一步跑 scripts/build-soup-data.mjs）。
 *
 * 题库正文在 soup.json，首次调用 getSoupRows() 才读盘解析并缓存，启动不占 13MB 内存。
 * 共 ${rows.length} 条，來源：${bySource.map(([k, v]) => `${k} ${v}`).join(' / ')}。
 * 字段：r 汤面（谜面）· a 汤底（答案）· h 提示（最多 3 条，可能没有）· s 来源代号 · d 难度 1简单 2中等 3烧脑。
 * 许可与出处在 README「海龟汤题库来源」；各条 RC / R18 内容未做人工复核，仅供娱乐。
 */
import { loadCorpus } from './json';

export interface SoupRow {
  r: string;
  a: string;
  h?: string[];
  s: string;
  d: 1 | 2 | 3;
}

export const SOUP_SOURCES: Record<string, string> = {
  lpj: 'lpj990/haiguitang（HF · Apache-2.0）',
  haitao: 'solcat1007/haitao-puzzle（GitHub）',
  dsh: 'skhdjsh/dsh-turtle-soup（GitHub · MIT）',
  situation: 'ZeroTang05/Situation-Puzzle（GitHub · GPL-3.0）',
  wang: 'Wangdajin11/turtle-soup（GitHub）',
  soupbase: 'spoonnotfound/soupbase（GitHub · CC BY-SA 4.0）',
  turtlebench: 'mazzzystar/TurtleBench（GitHub）',
  neuro: 'neurostellar/haiguitang（HF）',
};

export const SOUP_DIFFICULTY_LABELS: Record<number, string> = { 1: '简单', 2: '中等', 3: '烧脑' };

export const SOUP_STATS = {
  total: ${rows.length},
  bySource: ${JSON.stringify(Object.fromEntries(bySource))},
  byDifficulty: ${JSON.stringify({ '1': diffCount[0], '2': diffCount[1], '3': diffCount[2] })},
} as const;

/** 首次调用才读取 soup.json，之后命中内存缓存。 */
export function getSoupRows(): SoupRow[] {
  return loadCorpus<SoupRow[]>('soup.json');
}
`;

fs.writeFileSync(outFile, header, 'utf8');
const mb = (fs.statSync(jsonOut).size / 1024 / 1024).toFixed(2);
console.log(`written ${jsonOut} ${mb} MB`);
console.log(`written ${outFile}`);
