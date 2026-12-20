import {
  ALMANAC_JI,
  ALMANAC_YI,
  DAILY_FORTUNE_SIGNS,
  FORTUNE_ADVICES,
  FORTUNE_COLORS,
  FORTUNE_DIRECTIONS,
  FORTUNE_HOURS,
  FORTUNE_ITEMS,
  FORTUNE_JI,
  FORTUNE_LEVELS,
  FORTUNE_SAYINGS,
  FORTUNE_YI,
  GUANYIN_SIGNS,
  type DailyFortuneSign,
  type GuanyinSign,
} from './data/fortune';

/**
 * 运势 v2（纯函数，无数据库 / 无网络）：
 *   每天的结果由「用户 key + 东八区日期」决定，同一天同一人固定，换人或换天就变。
 *   语料全部来自开源项目（约 2.6 万条，见 src/data/fortune.ts 与 README「运势语料来源」）：
 *   观音灵签 100 签、每日三签 600 组（7 项运势 / 签诗 / 幸运）、黄历宜忌词、金句 19920 条。
 */

export interface FortuneSignView {
  /** guanyin=观音灵签 / daily=每日三签 */
  kind: 'guanyin' | 'daily';
  label: string;
  title: string;
  grade: string;
  poem: string;
  gist: string;
  tip: string;
}

export interface FortuneCategory {
  name: string;
  score: number;
  text: string;
}

export interface FortuneSaying {
  text: string;
  source: string;
}

export interface DailyFortuneResult {
  score: number;
  level: string;
  levelComment: string;
  sign: FortuneSignView;
  yi: string[];
  ji: string[];
  cats: FortuneCategory[];
  lucky: {
    number: number;
    color: string;
    direction: string;
    item: string;
    action: string;
    place: string;
    hour: string;
  };
  advice: string;
  saying: FortuneSaying;
}

/** 近 20 年没出过问题的 FNV-1a 哈希，跟 dailySeed 同款，保证跨平台稳定。 */
function hash(text: string): number {
  let value = 2166136261;
  for (let index = 0; index < text.length; index += 1) {
    value ^= text.charCodeAt(index);
    value = Math.imul(value, 16777619);
  }
  return value >>> 0;
}

function pick<T>(list: readonly T[], seed: number): T {
  return list[Math.abs(Math.trunc(seed)) % list.length]!;
}

/** 运势等级 → 每日三签的等级池。 */
const DAILY_LEVEL: Record<string, string> = {
  大吉: '大吉', 中吉: '中吉', 小吉: '小吉', 平: '平', 小凶: '凶', 大凶: '凶',
};

/** 运势等级 → 观音灵签的等第池。 */
const GUANYIN_GRADE: Record<string, string> = {
  大吉: '上签', 中吉: '上签', 小吉: '中签', 平: '中签', 小凶: '下签', 大凶: '下签',
};

function guanyinView(sign: GuanyinSign): FortuneSignView {
  return {
    kind: 'guanyin',
    label: '观音灵签',
    title: `第 ${sign.no} 签 · ${sign.title}`,
    grade: sign.grade,
    poem: sign.poem,
    gist: sign.gist,
    tip: sign.tip,
  };
}

function dailyView(sign: DailyFortuneSign): FortuneSignView {
  return {
    kind: 'daily',
    label: '每日三签',
    title: sign.title,
    grade: sign.level,
    poem: sign.poem,
    gist: sign.point,
    tip: '',
  };
}

function levelRowOf(score: number) {
  return FORTUNE_LEVELS.find((row) => score >= row.min) ?? FORTUNE_LEVELS[FORTUNE_LEVELS.length - 1]!;
}

/** 进度条：10 格。 */
export function fortuneBar(score: number): string {
  const filled = Math.max(0, Math.min(10, Math.round(score / 10)));
  return '█'.repeat(filled) + '░'.repeat(10 - filled);
}

/** 按「用户 + 日期」算今天的完整运势（同一天重复调用结果完全一致）。 */
export function buildDailyFortune(input: { key: string; name: string; date: string }): DailyFortuneResult {
  const { key, date } = input;
  const seed = (salt: string): number => hash(`${key}|${date}|${salt}`);

  const base = seed('base');
  const score = base % 101;
  const levelRow = levelRowOf(score);

  const dailyLevel = DAILY_LEVEL[levelRow.name] ?? '平';
  const dailyPool = DAILY_FORTUNE_SIGNS.filter((sign) => sign.level === dailyLevel);
  const fullCatPool = dailyPool.filter((sign) => sign.cats.length >= 7);
  const companion = pick(fullCatPool.length ? fullCatPool : dailyPool.length ? dailyPool : DAILY_FORTUNE_SIGNS, seed('cats'));

  const grade = GUANYIN_GRADE[levelRow.name] ?? '中签';
  const guanyinPool = GUANYIN_SIGNS.filter((sign) => sign.grade === grade);
  // 约三成日子抽到观音灵签，其余是每日三签；两套签都按今日运势等级匹配等第。
  const sign = seed('kind') % 100 < 30 && guanyinPool.length
    ? guanyinView(pick(guanyinPool, seed('sign')))
    : dailyView(pick(dailyPool.length ? dailyPool : DAILY_FORTUNE_SIGNS, seed('sign')));

  const saying = pick(FORTUNE_SAYINGS, seed('saying'));
  return {
    score,
    level: levelRow.name,
    levelComment: levelRow.comment,
    sign,
    yi: [pick(ALMANAC_YI, seed('yi-trad')), pick(FORTUNE_YI, seed('yi-modern'))],
    ji: [pick(ALMANAC_JI, seed('ji-trad')), pick(FORTUNE_JI, seed('ji-modern'))],
    cats: companion.cats.map((cat) => ({ name: cat.name, score: cat.score, text: cat.text })),
    lucky: {
      number: 1 + (seed('number') % 99),
      color: pick(FORTUNE_COLORS, seed('color')),
      direction: pick(FORTUNE_DIRECTIONS, seed('direction')),
      item: companion.lucky.item || pick(FORTUNE_ITEMS, seed('item')),
      action: companion.lucky.action || pick(FORTUNE_YI, seed('action')),
      place: companion.lucky.place || '',
      hour: pick(FORTUNE_HOURS, seed('hour')),
    },
    advice: pick(FORTUNE_ADVICES, seed('advice')),
    saying: { text: saying[0], source: saying[1] },
  };
}

/** 「今日运势」的 markdown 正文（/运势 命令与 /md模板 运势 共用同一份）。 */
export function formatDailyFortuneMarkdown(name: string, result: DailyFortuneResult): string {
  const { sign, lucky } = result;
  const lines: string[] = [
    `# 今日运势 · ${result.level}`,
    '',
    `**${name}** 的运势评分：**${result.score} / 100**`,
    `\`${fortuneBar(result.score)}\` ${result.score}%`,
    '',
    result.levelComment,
    '',
    '## 📜 今日签文',
    `**${sign.label}** · ${sign.title} · **${sign.grade}**`,
    `> ${sign.poem}`,
    `- 签意：${sign.gist}`,
  ];
  if (sign.tip) lines.push(`- 提醒：${sign.tip}`);
  lines.push(
    '',
    '## ✅ 今日宜',
    `- ${result.yi[0]}`,
    `- ${result.yi[1]}`,
    '',
    '## ⛔ 今日忌',
    `- ${result.ji[0]}`,
    `- ${result.ji[1]}`,
    '',
    '## 🔮 分项运势',
  );
  for (const cat of result.cats) lines.push(`- **${cat.name} ${cat.score}/5**：${cat.text}`);
  lines.push(
    '',
    '## 🍀 幸运锦囊',
    `- 幸运数字：**${lucky.number}** · 幸运颜色：**${lucky.color}**`,
    `- 幸运方位：**${lucky.direction}** · 黄金时段：**${lucky.hour}**`,
    `- 幸运物：**${lucky.item}**${lucky.place ? ` · 幸运地点：**${lucky.place}**` : ''}`,
    `- 幸运行动：${lucky.action}`,
    '',
    '## ✨ 今日一句',
    `> ${result.saying.text}`,
    result.saying.source ? `—— ${result.saying.source}` : '',
    '',
    '---',
    '',
    result.advice ? `💡 今日建议：${result.advice}` : '',
    '',
    '> 本运势由大肥鱼现编，语料来自开源项目，仅供娱乐；别拿它做重要决定。',
  );
  return lines.filter((line, index, arr) => line !== '' || (index > 0 && arr[index - 1] !== '')).join('\n');
}

/** 随机抽一签（/抽签 用）：观音灵签 35% / 每日三签 65%。 */
export function drawRandomSign(rand: number = Math.random()): FortuneSignView {
  const value = Math.max(0, Math.min(0.999999, Number(rand) || 0));
  if (value < 0.35) return guanyinView(pick(GUANYIN_SIGNS, Math.floor((value / 0.35) * GUANYIN_SIGNS.length)));
  return dailyView(pick(DAILY_FORTUNE_SIGNS, Math.floor(((value - 0.35) / 0.65) * DAILY_FORTUNE_SIGNS.length)));
}

/** 随机抽一句金句（/一言 用），返回「正文 —— 出处」。 */
export function drawRandomSaying(rand: number = Math.random()): FortuneSaying {
  const value = Math.max(0, Math.min(0.999999, Number(rand) || 0));
  const row = pick(FORTUNE_SAYINGS, Math.floor(value * FORTUNE_SAYINGS.length));
  return { text: row[0], source: row[1] };
}

export function formatSignText(sign: FortuneSignView): string {
  const lines = [`🔖 ${sign.label} · ${sign.title} · ${sign.grade}`, `> ${sign.poem}`];
  if (sign.gist) lines.push(`签意：${sign.gist}`);
  if (sign.tip) lines.push(`提醒：${sign.tip}`);
  return lines.join('\n');
}

/** 语料规模（/帮助或测试用）。 */
export const FORTUNE_LIBRARY_STATS = {
  sayings: FORTUNE_SAYINGS.length,
  guanyinSigns: GUANYIN_SIGNS.length,
  dailySigns: DAILY_FORTUNE_SIGNS.length,
  dailyCatTexts: DAILY_FORTUNE_SIGNS.reduce((sum, sign) => sum + sign.cats.length, 0),
  almanacYi: ALMANAC_YI.length,
  almanacJi: ALMANAC_JI.length,
  modernYi: FORTUNE_YI.length,
  modernJi: FORTUNE_JI.length,
  advices: FORTUNE_ADVICES.length,
  colors: FORTUNE_COLORS.length,
  directions: FORTUNE_DIRECTIONS.length,
  items: FORTUNE_ITEMS.length,
  hours: FORTUNE_HOURS.length,
  levels: FORTUNE_LEVELS.length,
} as const;