/**
 * 网页后台的定时任务接口：列表 / 概况 / 新建 / 修改 / 开关 / 立即执行 / 删除。
 *
 * 挂在 `/api/schedule...` 下，由 http.ts 拦截后交给这里。
 * 和群里 `/提醒 /每天 /每分` 用的是同一张 bot_schedules 表，改哪边都生效。
 */
import type { QQBot } from '../bot';
import type { Logger } from '../logger';
import type { BotDatabase, ScheduleFilter, ScheduleRow } from '../db';
import type { Scene } from '../types';
import { dispatchSchedule, nextDaily, nextEvery, parseAt, scheduleNext } from './scheduler';
import { toMysqlDate } from '../timeutil';
import { MORNING_PREFIX } from './morning';
import { NIGHT_PREFIX } from './night';
import { ACTIVITY_PREFIX, isActivitySchedule } from './activity';

export interface ScheduleApiInput {
  method: string;
  pathname: string;
  query: URLSearchParams;
  body: Record<string, unknown>;
  bot: QQBot;
  db: BotDatabase;
  log: Logger;
}

export interface ScheduleApiResult {
  status: number;
  data: unknown;
}

type Kind = 'at' | 'daily' | 'every';
const KINDS: Kind[] = ['at', 'daily', 'every'];

const KIND_LABEL: Record<Kind, string> = {
  at: '一次性',
  daily: '每天',
  every: '每隔',
};

function ok(data: Record<string, unknown>): ScheduleApiResult {
  return { status: 200, data: { ok: true, ...data } };
}

function fail(status: number, error: string): ScheduleApiResult {
  return { status, data: { ok: false, error } };
}

function parseId(value: unknown): number {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : 0;
}

/** 场景只认 group / c2c，其他一律当群。 */
function asScene(value: unknown): Scene {
  return String(value ?? '') === 'c2c' ? 'c2c' : 'group';
}

/** 把 content 翻译成人话：内置任务给出图标、标签和一句说明，普通文本原样截断。 */
export function describeContent(content: string): { kind: string; label: string; preview: string } {
  const text = String(content ?? '');
  if (isActivitySchedule(text)) {
    const parts = text.split(':');
    const id = parts[1] ?? '';
    // before:30 本身带冒号，必须把后面的拼回来
    const stage = parts.slice(2).join(':');
    const stageLabel: Record<string, string> = {
      signup: '报名截止', start: '开始', end: '结束',
    };
    const name = stage.startsWith('before:')
      ? `开始前 ${stage.slice(7)} 分钟`
      : stageLabel[stage] ?? stage ?? '提醒';
    return {
      kind: 'activity',
      label: `📅 活动 #${id} · ${name}`,
      preview: `活动 #${id} 的「${name}」提醒，到点自动发到群里；活动结束或取消后这条会自动停用。`,
    };
  }
  if (text.startsWith(MORNING_PREFIX)) {
    const custom = text.includes('|');
    return {
      kind: 'morning',
      label: custom ? '☀️ 早安（自定义配图）' : '☀️ 早安（走图库）',
      preview: custom
        ? '发一条早安文案，配图用 content 里写死的链接（不走图库）。'
        : '发一条早安文案，配图每次从图库里取一张，按最少使用优先轮换。',
    };
  }
  if (text.startsWith(NIGHT_PREFIX)) {
    return {
      kind: 'night',
      label: '🌙 晚安（走图库）',
      preview: '发一条晚安文案，配图每次从图库里取一张，按最少使用优先轮换。',
    };
  }
  return {
    kind: 'text',
    label: '💬 普通消息',
    preview: text.length > 60 ? `${text.slice(0, 60)}…` : text,
  };
}

/** 校验 kind + spec，返回规范化后的 spec 与下次执行时间。 */
export function normalizeSpec(
  kind: Kind,
  rawSpec: string,
  now = Date.now(),
): { ok: true; spec: string; next: string } | { ok: false; error: string } {
  const spec = String(rawSpec ?? '').trim();
  if (kind === 'at') {
    const at = parseAt(spec);
    if (!at) return { ok: false, error: '时间格式不对，要 2026-12-12T20:00 或 2026-12-12 20:00' };
    if (at <= now) return { ok: false, error: '一次性任务的时间必须在未来' };
    return { ok: true, spec: toMysqlDate(at).replace(' ', 'T').slice(0, 16), next: toMysqlDate(at) };
  }
  if (kind === 'daily') {
    const next = nextDaily(spec, now);
    if (!next) return { ok: false, error: '每天任务要写 HH:MM，比如 08:00' };
    return { ok: true, spec, next: toMysqlDate(next) };
  }
  const minutes = Number(spec);
  const next = nextEvery(spec, now);
  if (!next) return { ok: false, error: '间隔要是 1～43200 的整数分钟' };
  return { ok: true, spec: String(Math.trunc(minutes)), next: toMysqlDate(next) };
}

/** 给前端的一份视图：补上中文标签与相对状态。 */
function view(row: ScheduleRow, now = Date.now()): Record<string, unknown> {
  const desc = describeContent(row.content);
  const nextMs = row.nextRun ? Date.parse(`${row.nextRun.replace(' ', 'T')}+08:00`) : NaN;
  const overdue = row.enabled && Number.isFinite(nextMs) && nextMs < now;
  return {
    id: row.id,
    scene: row.scene,
    openid: row.openid,
    kind: row.kind,
    kindLabel: KIND_LABEL[row.kind] ?? row.kind,
    spec: row.spec,
    content: row.content,
    contentType: desc.kind,
    contentLabel: desc.label,
    preview: desc.preview,
    enabled: row.enabled,
    nextRun: row.nextRun,
    lastRun: row.lastRun,
    createdBy: row.createdBy,
    createdAt: row.createdAt,
    overdue,
    /** 距下次执行的毫秒数，负数表示已过点 */
    untilNext: Number.isFinite(nextMs) ? nextMs - now : null,
  };
}

function readFilter(query: URLSearchParams): ScheduleFilter {
  const scene = query.get('scene')?.trim() ?? '';
  const kind = query.get('kind')?.trim() ?? '';
  const contentTypeRaw = query.get('contentType')?.trim() ?? '';
  const activityIdRaw = Number(query.get('activityId'));
  const enabledRaw = query.get('enabled')?.trim() ?? '';
  return {
    scene: scene === 'group' || scene === 'c2c' ? scene : '',
    kind: (KINDS as string[]).includes(kind) ? (kind as Kind) : '',
    enabled: enabledRaw === '1' ? true : enabledRaw === '0' ? false : null,
    contentType: ['activity', 'morning', 'night', 'text'].includes(contentTypeRaw)
      ? (contentTypeRaw as ScheduleFilter['contentType'])
      : '',
    activityId: Number.isFinite(activityIdRaw) && activityIdRaw > 0 ? Math.trunc(activityIdRaw) : 0,
    keyword: query.get('keyword')?.trim() ?? '',
  };
}

/**
 * 分类计数：后台「类型 / 活动」两组页签上的数字。
 * 用一次列表查询算出来，任务表通常就几十条，没必要为四个数字写四组 SQL。
 */
async function categoryCounts(db: BotDatabase): Promise<Record<string, unknown>> {
  const rows = await db.listSchedules({}, 2000, 0);
  const activities = await db.listAllActivities([], 200, 0);
  const titleById = new Map(activities.map((item) => [item.id, item.title]));
  const kinds = { at: 0, daily: 0, every: 0 };
  const contentTypes = { morning: 0, night: 0, activity: 0, text: 0 };
  const activityIds = new Map<number, number>();
  for (const row of rows) {
    if (row.kind === 'at' || row.kind === 'daily' || row.kind === 'every') kinds[row.kind] += 1;
    const type = describeContent(row.content).kind as keyof typeof contentTypes;
    if (type in contentTypes) contentTypes[type] += 1;
    if (type === 'activity') {
      const id = Number(row.content.split(':')[1]);
      if (Number.isFinite(id) && id > 0) activityIds.set(id, (activityIds.get(id) ?? 0) + 1);
    }
  }
  // 有提醒的活动排前面；一条提醒都没有的活动也列出来，点进去是空列表。
  // 排序必须放在补完「已删除活动」之后，否则有提醒的孤儿活动会被挤到 60 条之外看不到。
  const activityList = activities
    .map((item) => ({ id: item.id, title: item.title, count: activityIds.get(item.id) ?? 0 }));
  for (const [id, count] of activityIds) {
    if (!titleById.has(id)) activityList.push({ id, title: `活动 #${id}（已删除）`, count });
  }
  activityList.sort((a, b) => (b.count - a.count) || (b.id - a.id));
  return { kinds, contentTypes, activities: activityList.slice(0, 60), total: rows.length };
}

export async function handleScheduleApi(input: ScheduleApiInput): Promise<ScheduleApiResult | null> {
  const { method, pathname, query, body, db, bot, log } = input;

  // ---------- 列表 ----------
  if (method === 'GET' && pathname === '/api/schedule/list') {
    const filter = readFilter(query);
    const page = Math.max(1, Math.trunc(Number(query.get('page') ?? 1)) || 1);
    const size = Math.max(1, Math.min(200, Math.trunc(Number(query.get('size') ?? 20)) || 20));
    const [rows, total] = await Promise.all([
      db.listSchedules(filter, size, (page - 1) * size),
      db.countSchedules(filter),
    ]);
    return ok({
      items: rows.map((row) => view(row)),
      total,
      page,
      size,
      pages: Math.max(1, Math.ceil(total / size)),
    });
  }

  // ---------- 概况 ----------
  if (method === 'GET' && pathname === '/api/schedule/overview') {
    return ok({ overview: await db.scheduleOverview() });
  }

  // ---------- 分类页签计数（类型 / 活动） ----------
  if (method === 'GET' && pathname === '/api/schedule/categories') {
    return ok({ categories: await categoryCounts(db) });
  }

  // ---------- 新建 ----------
  if (method === 'POST' && pathname === '/api/schedule/create') {
    const scene = asScene(body.scene);
    const openid = String(body.openid ?? '').trim();
    if (!openid) return fail(400, scene === 'group' ? '群 OpenID 不能为空' : '用户 OpenID 不能为空');
    const kind = String(body.kind ?? 'daily') as Kind;
    if (!KINDS.includes(kind)) return fail(400, '类型只能是 at / daily / every');
    const content = String(body.content ?? '').trim();
    if (!content) return fail(400, '消息内容不能为空');
    if (content.length > 2000) return fail(400, '内容太长了（上限 2000 字）');

    const normalized = normalizeSpec(kind, String(body.spec ?? ''));
    if (!normalized.ok) return fail(400, normalized.error);

    const row = await db.addSchedule({
      scene,
      openid,
      kind,
      spec: normalized.spec,
      content,
      enabled: body.enabled === false ? false : true,
      nextRun: normalized.next,
      createdBy: String(body.createdBy ?? 'web'),
    });
    log.info('后台新建定时任务', { id: row.id, scene, kind, spec: normalized.spec });
    return ok({ item: view(row) });
  }

  // ---------- 修改 ----------
  if (method === 'POST' && pathname === '/api/schedule/update') {
    const id = parseId(body.id);
    if (!id) return fail(400, '缺少任务 id');
    const row = await db.getSchedule(id);
    if (!row) return fail(404, `没找到任务 ${id}`);

    const patch: Parameters<BotDatabase['updateSchedule']>[1] = {};
    if (body.content !== undefined) {
      const content = String(body.content).trim();
      if (!content) return fail(400, '消息内容不能为空');
      patch.content = content.slice(0, 2000);
    }
    // 改类型或时间点都要重算下次执行
    const kind = body.kind !== undefined ? String(body.kind) as Kind : row.kind;
    const spec = body.spec !== undefined ? String(body.spec) : row.spec;
    if (body.kind !== undefined && !KINDS.includes(kind)) return fail(400, '类型只能是 at / daily / every');
    if (body.kind !== undefined || body.spec !== undefined) {
      const normalized = normalizeSpec(kind, spec);
      if (!normalized.ok) return fail(400, normalized.error);
      patch.kind = kind;
      patch.spec = normalized.spec;
      patch.nextRun = normalized.next;
    }
    if (body.enabled !== undefined) {
      patch.enabled = Boolean(body.enabled);
      // 重新启用但下次执行已过点：按当前时间往后推一次，避免开起来就立刻炸
      if (patch.enabled && body.kind === undefined && body.spec === undefined) {
        const nextMs = row.nextRun ? Date.parse(`${row.nextRun.replace(' ', 'T')}+08:00`) : NaN;
        if (!Number.isFinite(nextMs) || nextMs <= Date.now()) {
          const recomputed = normalizeSpec(row.kind, row.spec);
          if (!recomputed.ok) return fail(400, recomputed.error);
          patch.nextRun = recomputed.next;
        }
      }
    }
    const affected = await db.updateSchedule(id, patch);
    const fresh = await db.getSchedule(id);
    log.info('后台修改定时任务', { id, fields: Object.keys(patch) });
    return ok({ affected, item: fresh ? view(fresh) : null });
  }

  // ---------- 开关 ----------
  if (method === 'POST' && pathname === '/api/schedule/toggle') {
    const id = parseId(body.id);
    if (!id) return fail(400, '缺少任务 id');
    const row = await db.getSchedule(id);
    if (!row) return fail(404, `没找到任务 ${id}`);
    const enabled = Boolean(body.enabled);
    const patch: Parameters<BotDatabase['updateSchedule']>[1] = { enabled };
    if (enabled) {
      const nextMs = row.nextRun ? Date.parse(`${row.nextRun.replace(' ', 'T')}+08:00`) : NaN;
      if (!Number.isFinite(nextMs) || nextMs <= Date.now()) {
        const recomputed = normalizeSpec(row.kind, row.spec);
        if (!recomputed.ok) return fail(400, recomputed.error);
        patch.nextRun = recomputed.next;
      }
    }
    const affected = await db.updateSchedule(id, patch);
    const fresh = await db.getSchedule(id);
    return ok({ affected, item: fresh ? view(fresh) : null });
  }

  // ---------- 立即执行一次 ----------
  if (method === 'POST' && pathname === '/api/schedule/run') {
    const id = parseId(body.id);
    if (!id) return fail(400, '缺少任务 id');
    const row = await db.getSchedule(id);
    if (!row) return fail(404, `没找到任务 ${id}`);
    try {
      const result = await dispatchSchedule(bot, db, row);
      // 活动提醒是一次性的：跑完就停，跟调度器一致
      if (result.terminal) {
        await db.updateScheduleRun(row.id, null, false);
      } else {
        const next = scheduleNext(row);
        await db.updateScheduleRun(row.id, next?.nextRun ?? null, next?.enabled ?? false);
      }
      const fresh = await db.getSchedule(id);
      log.info('后台手动执行定时任务', { id, kind: result.kind });
      return ok({ sent: result.kind, item: fresh ? view(fresh) : null });
    } catch (error) {
      return fail(500, `发送失败：${String((error as Error)?.message ?? error)}`);
    }
  }

  // ---------- 删除 ----------
  if (method === 'POST' && pathname === '/api/schedule/delete') {
    const id = parseId(body.id);
    if (!id) return fail(400, '缺少任务 id');
    const deleted = await db.deleteSchedule(id);
    log.info('后台删除定时任务', { id, deleted });
    return deleted ? ok({ deleted }) : fail(404, `没找到任务 ${id}`);
  }

  return null;
}
