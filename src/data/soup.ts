/**
 * 海龟汤 / 推理题库入口（自动生成，别手改；改上一步跑 scripts/build-soup-data.mjs）。
 *
 * 题库正文在 soup.json，首次调用 getSoupRows() 才读盘解析并缓存，启动不占 13MB 内存。
 * 共 21425 条，來源：lpj 19904 / neuro 827 / situation 350 / haitao 143 / dsh 100 / soupbase 50 / turtlebench 26 / wang 25。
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
  total: 21425,
  bySource: {"lpj":19904,"neuro":827,"situation":350,"haitao":143,"dsh":100,"soupbase":50,"turtlebench":26,"wang":25},
  byDifficulty: {"1":6649,"2":10971,"3":3805},
} as const;

/** 首次调用才读取 soup.json，之后命中内存缓存。 */
export function getSoupRows(): SoupRow[] {
  return loadCorpus<SoupRow[]>('soup.json');
}
