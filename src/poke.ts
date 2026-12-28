/**
 * 戳一戳玩法（纯规则层，不碰数据库 / 不联网）。
 *
 * 内置 334 条常规回应 + 20 条连戳递进彩蛋（src/poke-corpus.ts），
 * 后台「群玩法 → 戳一戳」可改开关、生效群、冷却、连戳、分类启停、
 * 自定义文案与屏蔽文案，保存即时生效。
 *
 * 抽取策略：
 *   - 分类权重 + 确定性可注入随机；
 *   - 一次抽最多 10 个候选，优先挑最近没发过的，避免连着重复同一句；
 *   - 同一人连戳窗口内累计次数，命中 2/3/5/7/10… 档位切递进文案；
 *   - 同人冷却 + 每群每分钟上限，防刷屏；
 *   - 连戳达到阈值时由 features/poke.ts 调官方禁言 API 真禁言（默认第 10 下 3 分钟）。
 */
import {
  POKE_BUILTIN_LINES, POKE_CATEGORIES, POKE_STREAK_LINES,
  type PokeCategory, type PokeLineSeed,
} from './poke-corpus';

export type { PokeCategory };

export interface PokeSettings {
  /** 总开关 */
  enabled: boolean;
  /** 生效群（空 = 所有群 / 私聊都生效） */
  groups: string[];
  /** 同一人两次回应的最小间隔（秒，0~600） */
  cooldownSec: number;
  /** 连戳统计窗口（秒，超过窗口重新从 1 数） */
  streakWindowSec: number;
  /** 是否启用连戳递进彩蛋 */
  streakEnabled: boolean;
  /** 连戳达标是否真的调用官方 API 禁言戳人者 */
  streakMuteEnabled: boolean;
  /** 触发禁言的连戳次数（默认第 10 下） */
  streakMuteCount: number;
  /** 禁言时长（秒，默认 180 = 3 分钟） */
  streakMuteSeconds: number;
  /** 是否启用低概率稀有彩蛋 */
  rareEnabled: boolean;
  /** 每个群每分钟最多回应多少条（0 = 不限） */
  groupRateLimit: number;
  /** 禁用的内置分类 */
  disabledCategories: PokeCategory[];
  /** 自定义补充文案（每行一条，支持 {name} {count}） */
  customLines: string[];
  /** 屏蔽的文案原文（内置与自定义都生效） */
  blockedLines: string[];
}

export const DEFAULT_POKE_SETTINGS: PokeSettings = {
  enabled: true,
  groups: [],
  cooldownSec: 5,
  streakWindowSec: 30,
  streakEnabled: true,
  streakMuteEnabled: true,
  streakMuteCount: 10,
  streakMuteSeconds: 180,
  rareEnabled: true,
  groupRateLimit: 12,
  disabledCategories: [],
  customLines: [],
  blockedLines: [],
};

export interface PokeLine {
  id: string;
  category: PokeCategory | 'custom';
  categoryLabel: string;
  text: string;
  weight: number;
  source: 'builtin' | 'custom';
  /** 是否被后台屏蔽（列表里仍展示，便于解禁） */
  blocked: boolean;
}

export type PokeSkipReason = 'ok' | 'disabled' | 'group' | 'cooldown' | 'rate' | 'empty';

export interface PokeReply {
  ok: boolean;
  text: string;
  reason: PokeSkipReason;
  /** 当前连续戳的次数（含本次） */
  streak: number;
  lineId: string;
  category: string;
}

const CATEGORY_KEYS = new Set<string>(POKE_CATEGORIES.map((item) => item.key));
const CATEGORY_LABEL = new Map<string, string>(POKE_CATEGORIES.map((item) => [item.key, item.label]));
const CATEGORY_WEIGHT = new Map<string, number>(POKE_CATEGORIES.map((item) => [item.key, item.weight]));

function asStringList(value: unknown, max = 2000): string[] {
  if (!Array.isArray(value)) return [];
  const out: string[] = [];
  for (const item of value) {
    const text = String(item ?? '').trim();
    if (text && out.length < max) out.push(text);
  }
  return out;
}

function clampInt(value: unknown, fallback: number, min: number, max: number): number {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, Math.floor(n)));
}

/** 兼容线上已存的 runtime.poke：缺字段补默认、旧值校验，不传不清空。 */
export function normalizePokeSettings(raw?: Partial<PokeSettings> | null): PokeSettings {
  const input = raw && typeof raw === 'object' ? raw : {};
  return {
    enabled: input.enabled === undefined ? DEFAULT_POKE_SETTINGS.enabled : Boolean(input.enabled),
    groups: asStringList(input.groups, 500),
    cooldownSec: clampInt(input.cooldownSec, DEFAULT_POKE_SETTINGS.cooldownSec, 0, 600),
    streakWindowSec: clampInt(input.streakWindowSec, DEFAULT_POKE_SETTINGS.streakWindowSec, 1, 600),
    streakEnabled: input.streakEnabled === undefined ? DEFAULT_POKE_SETTINGS.streakEnabled : Boolean(input.streakEnabled),
    streakMuteEnabled: input.streakMuteEnabled === undefined ? DEFAULT_POKE_SETTINGS.streakMuteEnabled : Boolean(input.streakMuteEnabled),
    streakMuteCount: clampInt(input.streakMuteCount, DEFAULT_POKE_SETTINGS.streakMuteCount, 2, 1000),
    streakMuteSeconds: clampInt(input.streakMuteSeconds, DEFAULT_POKE_SETTINGS.streakMuteSeconds, 1, 86400),
    rareEnabled: input.rareEnabled === undefined ? DEFAULT_POKE_SETTINGS.rareEnabled : Boolean(input.rareEnabled),
    groupRateLimit: clampInt(input.groupRateLimit, DEFAULT_POKE_SETTINGS.groupRateLimit, 0, 120),
    disabledCategories: asStringList(input.disabledCategories, 20).filter((key): key is PokeCategory => CATEGORY_KEYS.has(key)),
    customLines: asStringList(input.customLines, 2000),
    blockedLines: asStringList(input.blockedLines, 2000),
  };
}

/** 全部候选文案（内置 + 自定义），带屏蔽标记，供后台列表与抽取共用。 */
export function pokeLines(settings: PokeSettings = DEFAULT_POKE_SETTINGS): PokeLine[] {
  const blocked = new Set(settings.blockedLines);
  const disabled = new Set(settings.disabledCategories);
  const out: PokeLine[] = POKE_BUILTIN_LINES.map((seed: PokeLineSeed) => ({
    id: seed.id,
    category: seed.category,
    categoryLabel: CATEGORY_LABEL.get(seed.category) ?? seed.category,
    text: seed.text,
    weight: seed.weight,
    source: 'builtin' as const,
    blocked: blocked.has(seed.text),
  }));
  settings.customLines.forEach((text, index) => {
    out.push({
      id: `custom:${index + 1}`,
      category: 'custom',
      categoryLabel: '自定义',
      text,
      weight: 1.0,
      source: 'custom',
      blocked: blocked.has(text),
    });
  });
  return out.filter((line) => !disabled.has(line.category as PokeCategory));
}

/** 可用池：去掉被屏蔽的文案，并按稀有开关过滤稀有彩蛋。 */
export function activePokeLines(settings: PokeSettings = DEFAULT_POKE_SETTINGS): PokeLine[] {
  return pokeLines(settings).filter((line) =>
    !line.blocked && (settings.rareEnabled || line.category !== 'rare'));
}

/** 替换 {name} / {count} 占位符。 */
export function renderPokeText(
  template: string,
  opts: { name?: string; count?: number } = {},
): string {
  const name = String(opts.name ?? '').trim() || '群友';
  const count = Math.max(1, Math.trunc(Number(opts.count) || 1));
  return String(template ?? '')
    .replace(/\{name\}/g, name)
    .replace(/\{count\}/g, String(count));
}

/** 按权重抽一条；recentTexts 里的文案尽量避开，最多试 10 次。 */
export function pickPokeLine(
  lines: PokeLine[],
  opts: { random?: () => number; recentTexts?: string[]; name?: string; count?: number } = {},
): PokeLine | null {
  if (!lines.length) return null;
  const random = typeof opts.random === 'function' ? opts.random : Math.random;
  const recent = new Set(opts.recentTexts ?? []);
  const total = lines.reduce((sum, line) => sum + Math.max(0.01, line.weight), 0);
  let best: PokeLine | null = null;
  for (let attempt = 0; attempt < 10; attempt += 1) {
    let roll = Math.min(Math.max(random(), 0), 0.999999) * total;
    let picked = lines[lines.length - 1]!;
    for (const line of lines) {
      roll -= Math.max(0.01, line.weight);
      if (roll < 0) { picked = line; break; }
    }
    best = picked;
    if (!recent.has(picked.text)) break;
  }
  return best;
}

/** 连戳档位文案：先找精确次数，再退到通用连戳句；没有则返回 null 走常规池。 */
export function pickPokeStreakText(
  count: number,
  opts: { random?: () => number; recentTexts?: string[]; name?: string } = {},
): string | null {
  const n = Math.max(1, Math.trunc(Number(count) || 1));
  if (n < 2) return null;
  const exact = POKE_STREAK_LINES.filter((item) => item.count === n);
  const generic = POKE_STREAK_LINES.filter((item) => item.count === 0);
  const random = typeof opts.random === 'function' ? opts.random : Math.random;
  const recent = new Set(opts.recentTexts ?? []);
  const pool = exact.length ? exact : (random() < 0.35 ? generic : []);
  if (!pool.length) return null;
  const candidates = pool.filter((item) => !recent.has(item.text));
  const chosen = (candidates.length ? candidates : pool)[Math.floor(random() * (candidates.length ? candidates.length : pool.length))]!;
  return renderPokeText(chosen.text, { name: opts.name, count: n });
}

interface UserState {
  lastAt: number;
  streak: number;
  recent: string[];
}

/** 会话级状态机：冷却 / 连戳 / 群限流 / 最近去重都在内存里，重启即重置。 */
export class PokeResponder {
  private settings: PokeSettings;
  private readonly clock: () => number;
  private readonly users = new Map<string, UserState>();
  private readonly groupTimes = new Map<string, number[]>();

  constructor(settings: PokeSettings = DEFAULT_POKE_SETTINGS, clock: () => number = Date.now) {
    this.settings = normalizePokeSettings(settings);
    this.clock = clock;
  }

  setSettings(settings: PokeSettings | Partial<PokeSettings>): void {
    this.settings = normalizePokeSettings(settings);
  }

  getSettings(): PokeSettings {
    return this.settings;
  }

  private trimMaps(now: number): void {
    if (this.users.size <= 5000) return;
    for (const [key, state] of this.users) {
      if (now - state.lastAt > 3600_000) this.users.delete(key);
    }
    if (this.groupTimes.size <= 1000) return;
    for (const [key, times] of this.groupTimes) {
      const fresh = times.filter((t) => now - t < 60_000);
      if (!fresh.length) this.groupTimes.delete(key);
      else this.groupTimes.set(key, fresh);
    }
  }

  /** 按当前配置抽一条预览，不触发冷却、连戳与限流（后台「抽一条看看」用）。 */
  preview(opts: { name?: string; count?: number; random?: () => number } = {}): PokeReply {
    const lines = activePokeLines(this.settings);
    const count = Math.max(1, Math.trunc(Number(opts.count) || 1));
    if (this.settings.streakEnabled && count >= 2) {
      const streakText = pickPokeStreakText(count, { ...opts, recentTexts: [] });
      if (streakText) {
        return { ok: true, text: streakText, reason: 'ok', streak: count, lineId: 'streak', category: 'streak' };
      }
    }
    const line = pickPokeLine(lines, { ...opts, count, recentTexts: [] });
    if (!line) return { ok: false, text: '当前启用池为空，去后台打开几个分类或加几条自定义文案吧', reason: 'empty', streak: count, lineId: '', category: '' };
    return {
      ok: true,
      text: renderPokeText(line.text, { name: opts.name, count }),
      reason: 'ok',
      streak: count,
      lineId: line.id,
      category: line.category,
    };
  }

  /** 真正响应一次戳一戳；force = 跳过冷却与限流（群内手动测试用）。 */
  react(input: {
    userOpenid: string;
    groupOpenid?: string;
    name?: string;
    now?: number;
    force?: boolean;
    random?: () => number;
  }): PokeReply {
    const now = typeof input.now === 'number' ? input.now : this.clock();
    const settings = this.settings;
    const userKey = `${input.groupOpenid ?? ''}:${input.userOpenid}`;
    const state = this.users.get(userKey) ?? { lastAt: -Infinity, streak: 0, recent: [] };
    const streak = now - state.lastAt <= settings.streakWindowSec * 1000 ? state.streak + 1 : 1;
    const skip = (reason: PokeSkipReason): PokeReply => ({
      ok: false, text: '', reason, streak, lineId: '', category: '',
    });

    if (!settings.enabled) return skip('disabled');
    if (settings.groups.length && input.groupOpenid && !settings.groups.includes(input.groupOpenid)) return skip('group');
    if (!input.force) {
      if (settings.cooldownSec > 0 && now - state.lastAt < settings.cooldownSec * 1000) return skip('cooldown');
      if (settings.groupRateLimit > 0 && input.groupOpenid) {
        const times = (this.groupTimes.get(input.groupOpenid) ?? []).filter((t) => now - t < 60_000);
        if (times.length >= settings.groupRateLimit) return skip('rate');
      }
    }

    const reply = this.preview({ name: input.name, count: streak, random: input.random });
    if (!reply.ok) return { ...reply, streak };

    state.lastAt = now;
    state.streak = streak;
    state.recent = [reply.text, ...state.recent].slice(0, 8);
    this.users.set(userKey, state);
    if (input.groupOpenid) {
      const times = (this.groupTimes.get(input.groupOpenid) ?? []).filter((t) => now - t < 60_000);
      times.push(now);
      this.groupTimes.set(input.groupOpenid, times);
    }
    this.trimMaps(now);
    return reply;
  }
}

/** 后台概览统计。 */
export function pokeStats(settings: PokeSettings = DEFAULT_POKE_SETTINGS): {
  total: number;
  active: number;
  blocked: number;
  custom: number;
  streak: number;
  byCategory: Array<{ key: string; label: string; count: number; enabled: boolean }>;
} {
  const all = pokeLines(settings);
  const disabled = new Set(settings.disabledCategories);
  return {
    total: all.length,
    active: activePokeLines(settings).length,
    blocked: settings.blockedLines.filter((text) => all.some((line) => line.text === text)).length,
    custom: settings.customLines.length,
    streak: POKE_STREAK_LINES.length,
    byCategory: POKE_CATEGORIES.map((cat) => ({
      key: cat.key,
      label: cat.label,
      count: POKE_BUILTIN_LINES.filter((line) => line.category === cat.key).length,
      enabled: !disabled.has(cat.key),
    })),
  };
}
