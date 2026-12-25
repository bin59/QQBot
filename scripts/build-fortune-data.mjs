/**
 * 生成运势语料库 src/data/fortune.json 与轻量入口 src/data/fortune.ts（一次性/可重复运行的离线构建脚本）。
 *
 * 语料全部来自 GitHub 开源项目，许可与出处见 README「运势语料来源」：
 *   - ruanyf/fortunes（BSD）                    : data/chinese、data/diet       → 今日一句 / 建议
 *   - mmlong818/daily-fortune（MIT）             : fortune-library.js、index.html → 600 组每日三签
 *   - hhym/guanyinlingqian（数据 CC BY 4.0）     : guanyin-liutong-100.json      → 100 签观音灵签
 *   - 10XuQ/astrbot_plugin_goodluck（MIT）       : main.py                      → 宜/忌/建议/幸运/等级点评
 *   - 16bh/dsh-pc-almanac（MIT）                 : lib/define.json              → 程序员黄历宜忌
 *   - 6tail/lunar-javascript 1.7.9（MIT）        : npm tarball                  → 黄历宜忌词表
 *
 * 用法：先把上述源文件下载到 .workbuddy/fortune-src/（文件名见脚本里），再运行
 *   node scripts/build-fortune-data.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CACHE = path.join(ROOT, '.workbuddy', 'fortune-src');
const OUT = path.join(ROOT, 'src', 'data', 'fortune.ts');

const ANSI = /\x1b\[[0-9;]*m/g;
const read = (name) => fs.readFileSync(path.join(CACHE, name), 'utf8');
const uniq = (list) => [...new Set(list.map((item) => String(item ?? '').trim()).filter(Boolean))];

// ---------- 1) ruanyf/fortunes：经典 fortune 文本（% 分隔） ----------

function parseFortuneFile(text) {
  const entries = [];
  const raw = text.replace(/^\uFEFF/, '').split('\n%\n');
  for (const entry of raw) {
    const clean = entry.replace(ANSI, '').replace(/\r/g, '').trim();
    if (!clean) continue;
    const lines = clean
      .split('\n')
      .map((line) => line.replace(/^[\s\u3000]+|[\s\u3000]+$/g, ''))
      .filter(Boolean);
    if (lines.length === 0) continue;
    let source = '';
    if (lines[lines.length - 1].startsWith('－')) {
      source = lines.pop().slice(1).trim();
    }
    const body = lines.join(' ').replace(/\s+/g, ' ').trim();
    if (body) entries.push({ text: body, source });
  }
  return entries;
}

const BLOCKED = ['自杀', '色情', '他妈', '妈的', '屎', '屁', '婊', '贱', '蠢', '傻', '滚蛋', '狗眼', '死', '杀', '尼玛'];
const sayings = [];
const seenSayings = new Set();
for (const item of parseFortuneFile(read('chinese.txt'))) {
  const text = item.text;
  if (text.length < 4 || text.length > 64) continue;
  if (!/[\u4e00-\u9fa5]/.test(text)) continue;
  if (BLOCKED.some((word) => text.includes(word))) continue;
  // 金句库里有少量词条带「出自…解释」的注释尾巴，不适合当今日一句，跳过
  if (/出自|意为|意思是|解释|比喻|【/.test(text)) continue;
  if (seenSayings.has(text)) continue;
  seenSayings.add(text);
  sayings.push([text, item.source.slice(0, 24)]);
}
console.log('sayings', sayings.length);

const dietAdvices = parseFortuneFile(read('diet.txt')).map((item) => item.text).filter((text) => text.length >= 4);

// ---------- 2) 观音灵签 100 签（cc by 4.0 数据） ----------

const guanyinRaw = JSON.parse(read('guanyin100.json'));
const guanyinSigns = guanyinRaw.entries.map((entry) => ({
  no: Number(entry.no),
  grade: String(entry.grade ?? ''),
  title: String(entry.allusion ?? ''),
  palace: String(entry.palace ?? ''),
  poem: Array.isArray(entry.poem) ? entry.poem.join('') : String(entry.poem ?? ''),
  gist: String(entry.gist ?? ''),
  tip: String(entry.tip ?? ''),
}));
console.log('guanyin', guanyinSigns.length);

// ---------- 3) mmlong818/daily-fortune：600 组每日三签 + 幸运池 ----------

const fortuneLibSource = read('daily_fortune_lib.js').replace(
  '})(window);',
  'global.__pools = { COLORS: COLORS, ITEMS: ITEMS, ACTIONS: ACTIONS, PLACES: PLACES };\n})(window);',
);
const libWindow = {};
vm.runInNewContext(fortuneLibSource, { window: libWindow });
const extensionSigns = libWindow.FORTUNE_LIBRARY_EXTENSION ?? [];
const libPools = libWindow.__pools ?? { COLORS: [], ITEMS: [], ACTIONS: [], PLACES: [] };

const indexHtml = read('daily_fortune_index.html');
const baseStart = indexHtml.indexOf('var FORTUNES = [');
const baseEnd = indexHtml.indexOf('if(Array.isArray(window.FORTUNE_LIBRARY_EXTENSION))', baseStart);
if (baseStart < 0 || baseEnd < 0) throw new Error('daily-fortune index.html 里找不到基础签数组');
const baseExpr = indexHtml
  .slice(baseStart + 'var FORTUNES = '.length, baseEnd)
  .trim()
  .replace(/;\s*$/, '');
const baseSigns = vm.runInNewContext(`(${baseExpr})`, {});

const CAT_ORDER = ['love', 'work', 'money', 'health', 'social', 'meal', 'slack'];
const CAT_NAMES = { love: '恋爱', work: '事业', money: '财运', health: '健康', social: '人际', meal: '干饭', slack: '摸鱼' };

function normalizeSign(raw) {
  const cats = [];
  for (const key of CAT_ORDER) {
    const value = raw.cats?.[key];
    if (!value) continue;
    cats.push({ key, name: CAT_NAMES[key], score: Math.max(1, Math.min(5, Number(value.s) || 3)), text: String(value.t ?? '') });
  }
  return {
    id: Number(raw.id),
    level: String(raw.level ?? ''),
    title: String(raw.title ?? ''),
    poem: Array.isArray(raw.poem) ? raw.poem.join('，') : String(raw.poem ?? ''),
    point: String(raw.point ?? '').replace(/<\/?b>/g, ''),
    cats,
    lucky: {
      color: String(raw.lucky?.color?.name ?? raw.lucky?.color ?? ''),
      item: String(raw.lucky?.item ?? ''),
      num: Number(raw.lucky?.num ?? 0),
      action: String(raw.lucky?.action ?? ''),
      place: String(raw.lucky?.place ?? ''),
    },
  };
}

const dailySigns = [...baseSigns, ...extensionSigns].map(normalizeSign);
console.log('daily signs', dailySigns.length, 'base', baseSigns.length, 'ext', extensionSigns.length);
console.log('cats per sign: base', dailySigns[0].cats.length, 'ext', dailySigns[12].cats.length);

// ---------- 4) 10XuQ/astrbot_plugin_goodluck：宜/忌/建议/幸运 ----------

function extractPyLiteral(source, name) {
  const marker = `${name} = `;
  const start = source.indexOf(marker);
  if (start < 0) throw new Error(`goodluck.py 找不到 ${name}`);
  let i = start + marker.length;
  let depth = 0;
  let quote = '';
  for (let k = i; k < source.length; k += 1) {
    const ch = source[k];
    if (quote) {
      if (ch === '\\') { k += 1; continue; }
      if (ch === quote) quote = '';
      continue;
    }
    if (ch === '"' || ch === "'") { quote = ch; continue; }
    if (ch === '[' || ch === '(') depth += 1;
    else if (ch === ']' || ch === ')') {
      depth -= 1;
      if (depth === 0) {
        let expr = source.slice(i, k + 1);
        // Python 相邻字符串自动拼接："a" "b" → "a" + "b"
        expr = expr.replace(/(["'])\s*\n\s*\1/g, '$1 + $1');
        expr = expr.replace(/\(/g, '[').replace(/\)/g, ']');
        return vm.runInNewContext(`(${expr})`, {});
      }
    }
  }
  throw new Error(`goodluck.py ${name} 括号不闭合`);
}

const goodluckSource = read('goodluck.py');
const goodActs = extractPyLiteral(goodluckSource, 'GOOD_ACTS').map(String);
const badActs = extractPyLiteral(goodluckSource, 'BAD_ACTS').map(String);
const advices = extractPyLiteral(goodluckSource, 'ADVICES').map(String);
const luckyColors = extractPyLiteral(goodluckSource, 'LUCKY_COLORS').map(String);
const luckyDirections = extractPyLiteral(goodluckSource, 'LUCKY_DIRECTIONS').map(String);
const goodHours = extractPyLiteral(goodluckSource, 'GOOD_HOURS').map(String);
const luckLevels = extractPyLiteral(goodluckSource, 'LUCK_LEVELS').map((row) => ({
  min: Number(row[0]),
  name: String(row[1]),
  comment: String(row[2]),
}));
console.log('goodluck', { goodActs: goodActs.length, badActs: badActs.length, advices: advices.length, colors: luckyColors.length, levels: luckLevels.length });

// ---------- 5) 16bh/dsh-pc-almanac：程序员黄历 ----------

const pcAlmanac = JSON.parse(read('pc_almanac_define.json'));
const pcGood = (pcAlmanac.activities ?? []).map((item) => `${item.name}（${item.good}）`);
const pcBad = (pcAlmanac.activities ?? []).map((item) => `${item.name}（${item.bad}）`);
const pcDirections = (pcAlmanac.directions ?? []).map(String);
const pcDrinks = (pcAlmanac.drinks ?? []).map(String);
const pcTools = (pcAlmanac.tools ?? []).map(String);
console.log('pc almanac', { activities: pcGood.length, directions: pcDirections.length, drinks: pcDrinks.length });

// ---------- 6) lunar-javascript：黄历宜忌词表 ----------

let lunarYi = [];
let lunarJi = [];
const lunarEntry = path.join(CACHE, 'lunar', 'package', 'index.js');
if (fs.existsSync(lunarEntry)) {
  const require = createRequire(import.meta.url);
  const { Solar } = require(lunarEntry);
  const yiSet = new Set();
  const jiSet = new Set();
  for (let year = 2020; year <= 2035; year += 1) {
    for (let month = 1; month <= 12; month += 1) {
      for (let day = 1; day <= 28; day += 1) {
        const lunar = Solar.fromYmd(year, month, day).getLunar();
        for (const item of lunar.getDayYi()) if (item !== '无') yiSet.add(item);
        for (const item of lunar.getDayJi()) if (item !== '无') jiSet.add(item);
      }
    }
  }
  lunarYi = [...yiSet];
  lunarJi = [...jiSet];
  console.log('lunar yi/ji', lunarYi.length, lunarJi.length);
} else {
  console.log('skip lunar: 未找到 .workbuddy/fortune-src/lunar/package（不影响其它语料）');
}

const dailyColors = uniq((libPools.COLORS ?? []).map((item) => (typeof item === 'string' ? item : item.name)));
const dailyItems = uniq(libPools.ITEMS ?? []);
const dailyActions = uniq(libPools.ACTIONS ?? []);
const dailyPlaces = uniq(libPools.PLACES ?? []);

const FORTUNE_YI = uniq([...goodActs, ...pcGood, ...dailyActions]);
const FORTUNE_JI = uniq([...badActs, ...pcBad]);
const FORTUNE_ADVICES = uniq([...advices, ...dietAdvices]);
const FORTUNE_COLORS = uniq([...dailyColors, ...luckyColors]);
const FORTUNE_DIRECTIONS = uniq([...luckyDirections, ...pcDirections]);
const FORTUNE_ITEMS = uniq([...dailyItems, ...pcDrinks, ...pcTools]);
const FORTUNE_HOURS = uniq(goodHours);

console.log('pools', {
  FORTUNE_YI: FORTUNE_YI.length, FORTUNE_JI: FORTUNE_JI.length,
  FORTUNE_ADVICES: FORTUNE_ADVICES.length, FORTUNE_COLORS: FORTUNE_COLORS.length,
  FORTUNE_DIRECTIONS: FORTUNE_DIRECTIONS.length, FORTUNE_ITEMS: FORTUNE_ITEMS.length,
  FORTUNE_HOURS: FORTUNE_HOURS.length,
});

// ---------- 输出 TS ----------

const q = (value) => JSON.stringify(value);
const corpus = {
  sayings,
  guanyinSigns,
  dailySigns,
  almanacYi: lunarYi,
  almanacJi: lunarJi,
  fortuneYi: FORTUNE_YI,
  fortuneJi: FORTUNE_JI,
  fortuneAdvices: FORTUNE_ADVICES,
  fortuneColors: FORTUNE_COLORS,
  fortuneDirections: FORTUNE_DIRECTIONS,
  fortuneItems: FORTUNE_ITEMS,
  fortuneHours: FORTUNE_HOURS,
  fortuneLevels: luckLevels,
};

fs.mkdirSync(path.dirname(OUT), { recursive: true });
const jsonOut = OUT.replace(/\.ts$/, '.json');
fs.writeFileSync(jsonOut, JSON.stringify(corpus), 'utf8');

const header = [
  '/**',
  ' * 运势语料库入口（自动生成，勿手改；重新生成：node scripts/build-fortune-data.mjs）。',
  ' *',
  ' * 大语料在 fortune.json，首次调用 get*() 才读盘解析并缓存；小常量表留在本文件以便启动即用。',
  ' * 数据来源（全部开源，许可详见 README「运势语料来源」）：',
  ` *   - ruanyf/fortunes (BSD): 金句 ${sayings.length} 条 + 建议 ${dietAdvices.length} 条`,
  ` *   - mmlong818/daily-fortune (MIT): 每日三签 ${dailySigns.length} 组 / 分项运势 ${dailySigns.reduce((n, s) => n + s.cats.length, 0)} 条`,
  ` *   - hhym/guanyinlingqian (数据 CC BY 4.0): 观音灵签 ${guanyinSigns.length} 签`,
  ' *   - 10XuQ/astrbot_plugin_goodluck (MIT) + 16bh/dsh-pc-almanac (MIT): 宜/忌/建议/幸运池',
  ` *   - 6tail/lunar-javascript 1.7.9 (MIT): 黄历宜 ${lunarYi.length} / 忌 ${lunarJi.length} 词`,
  ' */',
  'import { loadCorpus } from "./json";',
  '',
  '/** [正文, 出处] */',
  'export type FortuneSayingRow = readonly [string, string];',
  'export interface GuanyinSign { no: number; grade: string; title: string; palace: string; poem: string; gist: string; tip: string }',
  'export interface DailyFortuneCat { key: string; name: string; score: number; text: string }',
  'export interface DailyFortuneSign {',
  '  id: number; level: string; title: string; poem: string; point: string;',
  '  cats: DailyFortuneCat[];',
  '  lucky: { color: string; item: string; num: number; action: string; place: string };',
  '}',
  'export interface FortuneLevelRow { min: number; name: string; comment: string }',
  'interface FortuneCorpus {',
  '  sayings: FortuneSayingRow[];',
  '  guanyinSigns: GuanyinSign[];',
  '  dailySigns: DailyFortuneSign[];',
  '  almanacYi: string[];',
  '  almanacJi: string[];',
  '}',
  'function corpus(): FortuneCorpus { return loadCorpus<FortuneCorpus>("fortune.json"); }',
  '',
  'export function getFortuneSayings(): readonly FortuneSayingRow[] { return corpus().sayings; }',
  'export function getGuanyinSigns(): readonly GuanyinSign[] { return corpus().guanyinSigns; }',
  'export function getDailyFortuneSigns(): readonly DailyFortuneSign[] { return corpus().dailySigns; }',
  'export function getAlmanacYi(): readonly string[] { return corpus().almanacYi; }',
  'export function getAlmanacJi(): readonly string[] { return corpus().almanacJi; }',
  '',
];
const stringArray = (name, values) => {
  header.push(`export const ${name}: readonly string[] = [`);
  for (const value of values) header.push(`  ${q(value)},`);
  header.push('];', '');
};
stringArray('FORTUNE_YI', FORTUNE_YI);
stringArray('FORTUNE_JI', FORTUNE_JI);
stringArray('FORTUNE_ADVICES', FORTUNE_ADVICES);
stringArray('FORTUNE_COLORS', FORTUNE_COLORS);
stringArray('FORTUNE_DIRECTIONS', FORTUNE_DIRECTIONS);
stringArray('FORTUNE_ITEMS', FORTUNE_ITEMS);
stringArray('FORTUNE_HOURS', FORTUNE_HOURS);
header.push('export const FORTUNE_LEVELS: readonly FortuneLevelRow[] = [');
for (const row of luckLevels) header.push(`  { min: ${row.min}, name: ${q(row.name)}, comment: ${q(row.comment)} },`);
header.push('];', '');
fs.writeFileSync(OUT, header.join('\n'), 'utf8');

console.log('written', jsonOut, (fs.statSync(jsonOut).size / 1024).toFixed(0) + ' KB');
console.log('written', OUT, (fs.statSync(OUT).size / 1024).toFixed(0) + ' KB');

const total = sayings.length + guanyinSigns.length + dailySigns.length
  + dailySigns.reduce((n, sign) => n + sign.cats.length + 1, 0)
  + FORTUNE_YI.length + FORTUNE_JI.length + FORTUNE_ADVICES.length + FORTUNE_COLORS.length
  + FORTUNE_DIRECTIONS.length + FORTUNE_ITEMS.length + FORTUNE_HOURS.length + lunarYi.length + lunarJi.length;
console.log('total entries (approx)', total);
