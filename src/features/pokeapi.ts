/**
 * 网页后台「群玩法 → 👆 戳一戳」接口：
 *   GET  /api/poke/overview        设置 / 语料统计 / 分类 / 连戳档位
 *   GET  /api/poke/lines           全部文案（分类、搜索、分页、屏蔽状态）
 *   GET  /api/poke/preview?name=&count=  按当前配置抽一条预览（不触发冷却）
 *   POST /api/poke/settings        保存玩法配置（走 SettingsStore.update，即时生效）
 *   POST /api/poke/custom/add      添加自定义文案（支持多行）
 *   POST /api/poke/custom/delete   删除自定义文案（按 id 或原文）
 *   POST /api/poke/block           屏蔽文案
 *   POST /api/poke/unblock         解禁文案（或 all: true）
 *   POST /api/poke/reset           恢复默认配置
 *
 * 配置落在 bot_settings.runtime.poke；语料在 src/poke-corpus.ts。
 */
import type { QQBot } from '../bot';
import type { Logger } from '../logger';
import {
  DEFAULT_POKE_SETTINGS, PokeResponder, activePokeLines, normalizePokeSettings, pokeLines, pokeStats, type PokeSettings,
} from '../poke';
import { POKE_CATEGORIES, POKE_STREAK_LINES } from '../poke-corpus';

export interface PokeApiInput {
  method: string;
  pathname: string;
  query: URLSearchParams;
  body?: Record<string, unknown>;
  bot?: QQBot;
  log: Logger;
}

export interface PokeApiResult {
  status: number;
  data: unknown;
}

function ok(data: Record<string, unknown>): PokeApiResult {
  return { status: 200, data: { ok: true, ...data } };
}

function fail(status: number, error: string): PokeApiResult {
  return { status, data: { ok: false, error } };
}

const POST_PATHS = new Set([
  '/api/poke/settings', '/api/poke/custom/add', '/api/poke/custom/delete',
  '/api/poke/block', '/api/poke/unblock', '/api/poke/reset',
]);

const SETTINGS_KEYS = [
  'enabled', 'groups', 'cooldownSec', 'streakWindowSec', 'streakEnabled',
  'streakMuteEnabled', 'streakMuteCount', 'streakMuteSeconds',
  'rareEnabled', 'groupRateLimit', 'disabledCategories', 'customLines', 'blockedLines',
] as const;

function currentSettings(bot?: QQBot): PokeSettings {
  return normalizePokeSettings(bot?.settings?.get?.()?.poke);
}

async function saveSettings(bot: QQBot | undefined, patch: Partial<PokeSettings>): Promise<PokeApiResult> {
  if (!bot || typeof bot.settings?.update !== 'function') return fail(400, '当前环境不支持修改设置');
  const clean: Record<string, unknown> = {};
  for (const key of SETTINGS_KEYS) {
    const value = patch[key];
    if (value !== undefined) clean[key] = value;
  }
  const result = await bot.settings.update({ poke: clean });
  if (!result.ok) return fail(400, result.errors.join('；'));
  return ok({ settings: normalizePokeSettings(result.value.poke), stats: pokeStats(result.value.poke) });
}

function clampInt(value: string | null, fallback: number, min: number, max: number): number {
  const n = Number(value);
  return Number.isFinite(n) ? Math.max(min, Math.min(max, Math.floor(n))) : fallback;
}

function parseLinesInput(raw: unknown): string[] {
  const text = Array.isArray(raw)
    ? raw.map((item) => String(item ?? '')).join('\n')
    : String(raw ?? '');
  return text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
}

export async function handlePokeApi(input: PokeApiInput): Promise<PokeApiResult | null> {
  const { method, pathname, query, body, bot } = input;
  if (!pathname.startsWith('/api/poke')) return null;
  if (method === 'POST') {
    if (!POST_PATHS.has(pathname)) return fail(405, '这个接口只支持 GET');
    const payload = body && typeof body === 'object' ? body : {};

    if (pathname === '/api/poke/settings') {
      const allowed: Record<string, unknown> = {};
      for (const key of SETTINGS_KEYS) {
        if (payload[key] !== undefined) allowed[key] = payload[key];
      }
      return saveSettings(bot, allowed as Partial<PokeSettings>);
    }

    if (pathname === '/api/poke/custom/add') {
      const lines = parseLinesInput(payload.text ?? payload.lines);
      if (!lines.length) return fail(400, '至少填一行自定义文案哦');
      const settings = currentSettings(bot);
      const existing = new Set(settings.customLines);
      const added: string[] = [];
      for (const line of lines) {
        if (line.length > 200) return fail(400, '单条文案最多 200 个字');
        if (!existing.has(line)) { existing.add(line); added.push(line); }
      }
      if (!added.length) return fail(400, '这些文案都已经在自定义池里啦');
      const next = [...settings.customLines, ...added].slice(0, 2000);
      const saved = await saveSettings(bot, { customLines: next });
      if (saved.status !== 200) return saved;
      return ok({ ...(saved.data as object), added: added.length, duplicate: added.length < lines.length });
    }

    if (pathname === '/api/poke/custom/delete') {
      const settings = currentSettings(bot);
      const id = String(payload.id ?? '').trim();
      const text = String(payload.text ?? '').trim();
      const target = id.startsWith('custom:') ? Number(id.slice('custom:'.length)) - 1 : -1;
      const removed: string[] = [];
      const next = settings.customLines.filter((line, index) => {
        const match = (target >= 0 && index === target) || (text && line === text);
        if (match) { removed.push(line); return false; }
        return true;
      });
      if (!removed.length) return fail(404, '没找到要删除的自定义文案');
      const saved = await saveSettings(bot, { customLines: next, blockedLines: settings.blockedLines.filter((x) => !removed.includes(x)) });
      if (saved.status !== 200) return saved;
      return ok({ ...(saved.data as object), removed: removed.length });
    }

    if (pathname === '/api/poke/block' || pathname === '/api/poke/unblock') {
      const texts = parseLinesInput(payload.texts ?? payload.text);
      if (pathname !== '/api/poke/unblock' && !texts.length) return fail(400, '要屏蔽哪些文案？填文案原文或粘贴多行');
      const settings = currentSettings(bot);
      const known = new Set(pokeLines(settings).map((line) => line.text));
      const unknown = texts.filter((text) => !known.has(text));
      if (unknown.length) return fail(400, `这些文案不在当前文案池里：${unknown.slice(0, 3).join(' / ')}`);
      const blocked = new Set(settings.blockedLines);
      if (pathname === '/api/poke/block') {
        texts.forEach((text) => blocked.add(text));
      } else if (payload.all === true) {
        blocked.clear();
      } else {
        texts.forEach((text) => blocked.delete(text));
      }
      const saved = await saveSettings(bot, { blockedLines: [...blocked] });
      if (saved.status !== 200) return saved;
      return ok({ ...(saved.data as object), blockedCount: blocked.size });
    }

    // reset
    const saved = await saveSettings(bot, { ...DEFAULT_POKE_SETTINGS });
    if (saved.status !== 200) return saved;
    return ok({ ...(saved.data as object), reset: true });
  }

  const settings = currentSettings(bot);
  if (pathname === '/api/poke/overview') {
    return ok({
      settings,
      stats: pokeStats(settings),
      categories: pokeStats(settings).byCategory.map((item) => ({ ...item, key: item.key, weight: POKE_CATEGORIES.find((c) => c.key === item.key)?.weight ?? 1 })),
      streaks: POKE_STREAK_LINES,
    });
  }

  if (pathname === '/api/poke/lines') {
    const category = query.get('category') ?? '';
    const q = (query.get('q') ?? '').trim().toLowerCase();
    const source = query.get('source') ?? '';
    const status = query.get('status') ?? '';
    const limit = clampInt(query.get('limit'), 50, 1, 500);
    const offset = clampInt(query.get('offset'), 0, 0, 100_000);
    const all = pokeLines(settings).filter((line) => {
      if (category && line.category !== category) return false;
      if (source && line.source !== source) return false;
      if (status === 'blocked' && !line.blocked) return false;
      if (status === 'active' && line.blocked) return false;
      if (q && !line.text.toLowerCase().includes(q) && !line.categoryLabel.toLowerCase().includes(q) && !line.id.toLowerCase().includes(q)) return false;
      return true;
    });
    return ok({
      total: all.length,
      active: activePokeLines(settings).length,
      rows: all.slice(offset, offset + limit),
      limit,
      offset,
    });
  }

  if (pathname === '/api/poke/preview') {
    const name = query.get('name') ?? '';
    const count = clampInt(query.get('count'), 1, 1, 1000);
    const reply = new PokeResponder(settings).preview({ name, count });
    return ok({ reply });
  }

  return fail(404, '接口不存在');
}
