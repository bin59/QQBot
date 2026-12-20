/**
 * 网页后台「运势」接口（群玩法 → 运势）：
 *   GET /api/fortune/overview          今日运势汇总：等级分布、平均分、最旺 / 最需要小心、签文构成、语料库规模
 *   GET /api/fortune/board?limit=&q=   今日运势榜（群友档案逐人算分，按分数倒序，可搜索）
 *   GET /api/fortune/member?openid=    某位群友今天的完整运势（和群里发 /运势 完全同一套结果）
 *
 * 运势本身不落库：`buildDailyFortune({ key: openid, date })` 按「OpenID + 东八区日期」确定性生成，
 * 所以后台看到的和群里看到的必然一致，也不需要新表。
 */
import type { BotDatabase, MemberRow } from '../db';
import type { Logger } from '../logger';
import { FORTUNE_LIBRARY_STATS, buildDailyFortune, formatDailyFortuneMarkdown, type DailyFortuneResult } from '../fortune';
import { FORTUNE_LEVELS } from '../data/fortune';
import { shanghaiDate } from './popular';

export interface FortuneApiInput {
  method: string;
  pathname: string;
  query: URLSearchParams;
  db: BotDatabase;
  log: Logger;
}

export interface FortuneApiResult {
  status: number;
  data: unknown;
}

function ok(data: Record<string, unknown>): FortuneApiResult {
  return { status: 200, data: { ok: true, ...data } };
}

function fail(status: number, error: string): FortuneApiResult {
  return { status, data: { ok: false, error } };
}

function clampLimit(value: string | null, fallback: number, max: number): number {
  const parsed = Number(value ?? fallback);
  return Number.isFinite(parsed) ? Math.max(1, Math.min(max, Math.floor(parsed))) : fallback;
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

/** 后台汇总最多读这么多群友档案（按发言数取活跃的），几千人以内都够。 */
const FORTUNE_MEMBER_LIMIT = 2000;

interface FortunePerson {
  openid: string;
  name: string;
  fortune: DailyFortuneResult;
}

function displayNameOf(row: MemberRow): string {
  return String(row.groupName || row.name || row.c2cName || '').trim() || '群友';
}

async function loadPeople(db: BotDatabase, date: string): Promise<FortunePerson[]> {
  if (typeof db.getMembers !== 'function') return [];
  const rows = await db.getMembers(FORTUNE_MEMBER_LIMIT, 'messages');
  // 只算「发过言」的群友：Q群导入的占位行“messageCount 0”名字可能是乱码 / QQ 号，进榜会把统计带偏
  return (rows || [])
    .filter((row) => Number(row.messageCount ?? 0) > 0)
    .map((row) => {
      const name = displayNameOf(row);
      return { openid: row.openid, name, fortune: buildDailyFortune({ key: row.openid, name, date }) };
    });
}

/** 语料总条数（各池子相加，给后台统计卡用）。 */
export const FORTUNE_LIBRARY_TOTAL = Object.entries(FORTUNE_LIBRARY_STATS)
  .filter(([key]) => key !== 'levels')
  .reduce((sum, [, value]) => sum + Number(value), 0);

/** 语料来源（页面底部列出，许可见 README「运势语料来源」）。 */
export const FORTUNE_SOURCES = [
  { name: 'ruanyf/fortunes', license: 'BSD', usage: '今日一句、今日建议', url: 'https://github.com/ruanyf/fortunes' },
  { name: 'mmlong818/daily-fortune', license: 'MIT', usage: '每日三签 600 组 · 7 项分运运势 · 幸运池', url: 'https://github.com/mmlong818/daily-fortune' },
  { name: 'hhym/guanyinlingqian', license: '数据 CC BY 4.0', usage: '观音灵签 100 签', url: 'https://github.com/hhym/guanyinlingqian' },
  { name: '10XuQ/astrbot_plugin_goodluck', license: 'MIT', usage: '宜忌、建议、幸运颜色/方位/时段、等级点评', url: 'https://github.com/10XuQ/astrbot_plugin_goodluck' },
  { name: '16bh/dsh-pc-almanac', license: 'MIT', usage: '程序员黄历宜忌、方位、饮品', url: 'https://github.com/16bh/dsh-pc-almanac' },
  { name: '6tail/lunar-javascript', license: 'MIT', usage: '黄历宜忌词表（宜 109 / 忌 85）', url: 'https://github.com/6tail/lunar-javascript' },
];

export async function handleFortuneApi(input: FortuneApiInput): Promise<FortuneApiResult | null> {
  const { method, pathname, query, db } = input;
  if (!pathname.startsWith('/api/fortune')) return null;
  if (method !== 'GET') return fail(405, '只支持 GET');

  const date = shanghaiDate();

  if (pathname === '/api/fortune/overview') {
    const people = await loadPeople(db, date);
    const total = people.length;
    const levelCount = new Map<string, number>();
    const colorCount = new Map<string, number>();
    let scoreSum = 0;
    let guanyin = 0;
    for (const person of people) {
      const { fortune } = person;
      scoreSum += fortune.score;
      levelCount.set(fortune.level, (levelCount.get(fortune.level) || 0) + 1);
      const color = fortune.lucky.color || '';
      if (color) colorCount.set(color, (colorCount.get(color) || 0) + 1);
      if (fortune.sign.kind === 'guanyin') guanyin += 1;
    }

    const levels = FORTUNE_LEVELS.map((row, index) => {
      const count = levelCount.get(row.name) || 0;
      return {
        name: row.name,
        min: row.min,
        max: index === 0 ? 100 : FORTUNE_LEVELS[index - 1]!.min - 1,
        count,
        percent: total ? round1((count / total) * 100) : 0,
        comment: row.comment || '',
      };
    });

    const sorted = [...people].sort((a, b) => b.fortune.score - a.fortune.score || a.name.localeCompare(b.name, 'zh-Hans-CN'));
    const best = sorted[0];
    const worst = sorted[sorted.length - 1];
    const goodCount = people.filter((person) => person.fortune.score >= FORTUNE_LEVELS[1]!.min).length;

    return ok({
      date,
      stats: {
        members: total,
        avgScore: total ? round1(scoreSum / total) : 0,
        goodCount,
        goodPercent: total ? round1((goodCount / total) * 100) : 0,
        guanyinCount: guanyin,
        dailySignCount: total - guanyin,
        best: best ? { openid: best.openid, name: best.name, score: best.fortune.score, level: best.fortune.level } : null,
        worst: worst ? { openid: worst.openid, name: worst.name, score: worst.fortune.score, level: worst.fortune.level } : null,
      },
      levels,
      colors: [...colorCount.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([color, count]) => ({ color, count })),
      library: { ...FORTUNE_LIBRARY_STATS, total: FORTUNE_LIBRARY_TOTAL },
      sources: FORTUNE_SOURCES,
    });
  }

  if (pathname === '/api/fortune/board') {
    const limit = clampLimit(query.get('limit'), 50, 200);
    const keyword = String(query.get('q') ?? '').trim().toLowerCase();
    const people = await loadPeople(db, date);
    const matched = keyword
      ? people.filter((person) => person.name.toLowerCase().includes(keyword) || person.openid.toLowerCase().includes(keyword))
      : people;
    const sorted = [...matched].sort((a, b) => b.fortune.score - a.fortune.score || a.name.localeCompare(b.name, 'zh-Hans-CN'));
    const rows = sorted.slice(0, limit).map((person, index) => ({
      rank: index + 1,
      openid: person.openid,
      name: person.name,
      score: person.fortune.score,
      level: person.fortune.level,
      signLabel: person.fortune.sign.label,
      signTitle: person.fortune.sign.title,
      signGrade: person.fortune.sign.grade,
      color: person.fortune.lucky.color,
      number: person.fortune.lucky.number,
    }));
    return ok({ date, total: matched.length, overall: people.length, rows });
  }

  if (pathname === '/api/fortune/member') {
    const openid = String(query.get('openid') ?? '').trim();
    if (!openid) return fail(400, '缺少 openid');
    const row = typeof db.getMember === 'function'
      ? (await db.getMember(openid, 'group').catch(() => null)) ?? (await db.getMember(openid, 'c2c').catch(() => null))
      : null;
    const name = row ? displayNameOf(row) : '群友';
    const fortune = buildDailyFortune({ key: openid, name, date });
    return ok({
      date,
      openid,
      name,
      found: Boolean(row),
      fortune,
      markdown: formatDailyFortuneMarkdown(name, fortune),
    });
  }

  return fail(404, '接口不存在');
}