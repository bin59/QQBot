/**
 * 网页后台「海龟汤」接口（群玩法 → 🕵️ 海龟汤）：
 *   GET  /api/soup/overview    设置（含屏蔽题号）/ 对局统计 / 题库规模 / 最近对局
 *   GET  /api/soup/games       对局记录（status / day / limit / offset 筛选，倒序）
 *   GET  /api/soup/search      题库检索（q 搜汤面或汤底，分页；行里带 blocked 标记）
 *   GET  /api/soup/puzzle?id=  单题详情（带 blocked）
 *   GET  /api/soup/blocked     已屏蔽 / 下架的题目清单（limit / offset）
 *   POST /api/soup/block       屏蔽 / 下架题号：{ "ids": "12, 20-30" } 或 { "ids": [12, 20] }
 *   POST /api/soup/unblock     解禁题号：{ "ids": "12, 20-30" } 或 { "ids": [12] } 或 { "all": true }
 *
 * 题库在 src/data/soup.json（首次访问才读盘），对局状态在 MySQL（bot_soup_games）。
 * 屏蔽题号存在 `bot_settings.runtime` 的 `soup.blocked`（走 SettingsStore.update 校验后保存，立即生效）。
 */
import type { BotDatabase, SoupGameRow } from '../db';
import type { QQBot } from '../bot';
import type { Logger } from '../logger';
import { shDay } from '../fun';
import { SOUP_BLOCK_MAX, SOUP_TOTAL, parseSoupBlockInput, soupBlockedSet } from '../soup';
import { getSoupRows, SOUP_SOURCES, SOUP_STATS, SOUP_DIFFICULTY_LABELS } from '../data/soup';

export interface SoupApiInput {
  method: string;
  pathname: string;
  query: URLSearchParams;
  /** POST 时的 JSON 请求体（block / unblock 用） */
  body?: Record<string, unknown>;
  db: BotDatabase;
  bot?: QQBot;
  log: Logger;
}

export interface SoupApiResult {
  status: number;
  data: unknown;
}

function ok(data: Record<string, unknown>): SoupApiResult {
  return { status: 200, data: { ok: true, ...data } };
}

function fail(status: number, error: string): SoupApiResult {
  return { status, data: { ok: false, error } };
}

function clampInt(value: string | null, fallback: number, min: number, max: number): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? Math.max(min, Math.min(max, Math.floor(parsed))) : fallback;
}

function titleOf(riddle: string): string {
  const first = String(riddle ?? '').replace(/\s+/g, ' ').trim();
  return first.length <= 18 ? first : `${first.slice(0, 18)}…`;
}

/** 对局行加上题号对应的题目标题 / 难度（题库在代码里，直接查）。 */
function decorateGame(row: SoupGameRow): Record<string, unknown> {
  const found = row.puzzleId >= 1 && row.puzzleId <= SOUP_TOTAL ? getSoupRows()[row.puzzleId - 1] : undefined;
  return {
    ...row,
    title: found ? titleOf(found.r) : `第 ${row.puzzleId} 题`,
    difficulty: found?.d ?? 0,
    difficultyLabel: found ? SOUP_DIFFICULTY_LABELS[found.d] : '—',
    source: found?.s ?? '',
    riddle: found?.r ?? '',
    answer: found?.a ?? '',
    clues: found?.h ?? [],
  };
}

const DEFAULT_SOUP_SETTINGS = {
  enabled: true, aiJudge: true, maxQuestions: 30, maxHints: 3, rewardPoints: 15, cooldownSec: 3, blocked: [] as number[],
};

const POST_PATHS = new Set(['/api/soup/block', '/api/soup/unblock']);

/** 当前保存的屏蔽题号（升序、已过滤非法值）。 */
function blockedIdsOf(bot?: QQBot): number[] {
  const raw = bot?.settings?.get?.()?.soup?.blocked ?? [];
  return [...soupBlockedSet(raw)].sort((a, b) => a - b);
}

/** 题库行 + 题目标题 / 难度，给「已屏蔽题目」清单用。 */
function puzzleRow(id: number): Record<string, unknown> | null {
  if (!Number.isFinite(id) || id < 1 || id > SOUP_TOTAL) return null;
  const row = getSoupRows()[id - 1]!;
  return {
    id, title: titleOf(row.r), riddle: row.r, answer: row.a, clues: row.h ?? [],
    difficulty: row.d, difficultyLabel: SOUP_DIFFICULTY_LABELS[row.d],
    source: row.s, sourceLabel: SOUP_SOURCES[row.s] ?? row.s, blocked: true,
  };
}

/** 把新的屏蔽列表写进运行参数（走 SettingsStore.update：校验 + 落库 + 立即生效）。 */
async function saveBlocked(bot: QQBot | undefined, ids: number[]): Promise<SoupApiResult> {
  if (!bot || typeof bot.settings?.update !== 'function') return fail(400, '当前环境不支持修改设置');
  const result = await bot.settings.update({ soup: { blocked: ids } });
  if (!result.ok) return fail(400, result.errors.join('；'));
  const blocked = [...soupBlockedSet(result.value.soup.blocked)].sort((a, b) => a - b);
  return ok({ blocked, blockedCount: blocked.length, available: SOUP_TOTAL - blocked.length, max: SOUP_BLOCK_MAX });
}

export async function handleSoupApi(input: SoupApiInput): Promise<SoupApiResult | null> {
  const { method, pathname, query, db, bot } = input;
  if (!pathname.startsWith('/api/soup')) return null;
  if (method === 'POST') {
    if (!POST_PATHS.has(pathname)) return fail(405, '这个接口只支持 GET（屏蔽 / 解禁题号用 /api/soup/block、/api/soup/unblock）');
    const body = input.body && typeof input.body === 'object' ? input.body : {};
    if (pathname === '/api/soup/block') {
      const parsed = parseSoupBlockInput(body.ids);
      if (parsed.errors.length) return fail(400, parsed.errors.join('；'));
      if (!parsed.ids.length) return fail(400, '要屏蔽哪些题？填题号，例如 12, 20-30 或 [12, 20]');
      const before = blockedIdsOf(bot);
      const merged = [...new Set([...before, ...parsed.ids])].sort((a, b) => a - b);
      if (merged.length > SOUP_BLOCK_MAX) return fail(400, `屏蔽题号最多 ${SOUP_BLOCK_MAX} 道（现在 ${merged.length} 道）`);
      const added = parsed.ids.filter((id) => !before.includes(id)).length;
      const saved = await saveBlocked(bot, merged);
      if (saved.status !== 200) return saved;
      return ok({ ...(saved.data as object), added });
    }
    // unblock
    if (body.all === true) return saveBlocked(bot, []);
    const parsed = parseSoupBlockInput(body.ids);
    if (parsed.errors.length) return fail(400, parsed.errors.join('；'));
    if (!parsed.ids.length) return fail(400, '要解禁哪些题？填题号，例如 12, 20-30，或传 {"all": true} 全部解禁');
    const drop = new Set(parsed.ids);
    return saveBlocked(bot, blockedIdsOf(bot).filter((id) => !drop.has(id)));
  }
  if (method !== 'GET') return fail(405, '海龟汤接口只支持 GET / POST');

  if (pathname === '/api/soup/overview') {
    const day = shDay();
    const current = bot?.settings?.get?.();
    const settings = current?.soup ?? DEFAULT_SOUP_SETTINGS;
    const ai = current?.ai ?? null;
    const aiReady = Boolean(ai && ai.apiKey);
    const stats = typeof db.soupStats === 'function'
      ? await db.soupStats(day).catch(() => ({ total: 0, playing: 0, solved: 0, revealed: 0, todayTotal: 0, todaySolved: 0 }))
      : { total: 0, playing: 0, solved: 0, revealed: 0, todayTotal: 0, todaySolved: 0 };
    const recent = typeof db.querySoupGames === 'function'
      ? await db.querySoupGames({ limit: 12, offset: 0 }).catch(() => ({ rows: [], total: 0 }))
      : { rows: [], total: 0 };
    return ok({
      day,
      settings: { ...DEFAULT_SOUP_SETTINGS, ...settings, blocked: blockedIdsOf(bot) },
      aiReady,
      blocked: {
        count: blockedIdsOf(bot).length,
        available: SOUP_TOTAL - blockedIdsOf(bot).length,
        max: SOUP_BLOCK_MAX,
      },
      stats,
      library: {
        total: SOUP_STATS.total,
        bySource: SOUP_STATS.bySource,
        byDifficulty: SOUP_STATS.byDifficulty,
        sources: SOUP_SOURCES,
        difficultyLabels: SOUP_DIFFICULTY_LABELS,
      },
      recent: recent.rows.map(decorateGame),
    });
  }

  if (pathname === '/api/soup/games') {
    if (db.persistent === false) return fail(503, '数据库未启用：对局记录存在 MySQL 里');
    const status = (query.get('status') ?? '').trim();
    const day = (query.get('day') ?? '').trim();
    const limit = clampInt(query.get('limit'), 30, 1, 200);
    const offset = clampInt(query.get('offset'), 0, 0, 100000);
    const page = await db.querySoupGames({ status, day, limit, offset });
    return ok({ rows: page.rows.map(decorateGame), total: page.total, limit, offset });
  }

  if (pathname === '/api/soup/blocked') {
    const limit = clampInt(query.get('limit'), 50, 1, 500);
    const offset = clampInt(query.get('offset'), 0, 0, SOUP_TOTAL);
    const ids = blockedIdsOf(bot);
    return ok({
      total: ids.length,
      rows: ids.slice(offset, offset + limit).map((id) => puzzleRow(id)).filter(Boolean),
      limit, offset,
    });
  }

  if (pathname === '/api/soup/search') {
    const q = (query.get('q') ?? '').trim().toLowerCase();
    const limit = clampInt(query.get('limit'), 20, 1, 100);
    const offset = clampInt(query.get('offset'), 0, 0, SOUP_TOTAL);
    const blocked = soupBlockedSet(blockedIdsOf(bot));
    const rows = getSoupRows();
    const hits: number[] = [];
    for (let i = 0; i < rows.length; i += 1) {
      const row = rows[i]!;
      if (!q || row.r.toLowerCase().includes(q) || row.a.toLowerCase().includes(q)) hits.push(i);
    }
    const slice = hits.slice(offset, offset + limit);
    return ok({
      total: hits.length,
      blockedTotal: blocked.size,
      rows: slice.map((index) => {
        const row = rows[index]!;
        return {
          id: index + 1, title: titleOf(row.r), riddle: row.r, answer: row.a,
          clues: row.h ?? [], difficulty: row.d, difficultyLabel: SOUP_DIFFICULTY_LABELS[row.d],
          source: row.s, sourceLabel: SOUP_SOURCES[row.s] ?? row.s,
          blocked: blocked.has(index + 1),
        };
      }),
      limit, offset,
    });
  }

  if (pathname === '/api/soup/puzzle') {
    const id = Number(query.get('id'));
    if (!Number.isFinite(id) || id < 1 || id > SOUP_TOTAL) return fail(400, '题号超出范围（1 ~ ' + SOUP_TOTAL + '）');
    const row = getSoupRows()[Math.trunc(id) - 1]!;
    return ok({
      id: Math.trunc(id), title: titleOf(row.r), riddle: row.r, answer: row.a, clues: row.h ?? [],
      difficulty: row.d, difficultyLabel: SOUP_DIFFICULTY_LABELS[row.d],
      source: row.s, sourceLabel: SOUP_SOURCES[row.s] ?? row.s,
      blocked: soupBlockedSet(blockedIdsOf(bot)).has(Math.trunc(id)),
    });
  }

  return fail(404, '接口不存在');
}