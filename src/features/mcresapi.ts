/**
 * 网页后台「MC工具与资源 · 资源导航」接口：
 *   GET  /api/mcres/list           资源列表（?all=1 含停用的）
 *   POST /api/mcres/add            新增
 *   POST /api/mcres/update         修改
 *   POST /api/mcres/delete         删除
 *   POST /api/mcres/toggle         启用 / 停用
 *   POST /api/mcres/refresh-icon   清掉图标缓存（{ id } 或 { all: true }）
 *
 * 数据表 mc_resources（src/db/mcres.ts）；图标缓存见 src/features/mcresicon.ts。
 */
import type { BotDatabase, McResourceInput, McResourceRow } from '../db';
import type { Logger } from '../logger';
import { clearMcresIcons } from './mcresicon';

export interface McresApiInput {
  method: string;
  pathname: string;
  query: URLSearchParams;
  body?: Record<string, unknown>;
  db: BotDatabase;
  log: Logger;
}

export interface McresApiResult {
  status: number;
  data: unknown;
}

function ok(data: Record<string, unknown>): McresApiResult {
  return { status: 200, data: { ok: true, ...data } };
}

function fail(status: number, error: string): McresApiResult {
  return { status, data: { ok: false, error } };
}

function text(value: unknown, max: number): string {
  return String(value ?? '').trim().slice(0, max);
}

function toBool(value: unknown, fallback: boolean): boolean {
  if (value === undefined || value === null || value === '') return fallback;
  if (typeof value === 'string') return value === '1' || value === 'true' || value === 'on' || value === 'yes';
  return Boolean(value);
}

/** 校验 + 归一化表单输入。 */
function parseInput(body: Record<string, unknown>): { ok: true; value: McResourceInput } | { ok: false; error: string } {
  const title = text(body.title, 120);
  if (!title) return { ok: false, error: '标题不能为空' };

  const url = text(body.url, 500);
  if (!url) return { ok: false, error: '链接不能为空' };
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return { ok: false, error: '链接要写完整的 http(s) 地址，比如 https://papermc.io' };
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return { ok: false, error: '链接只支持 http / https' };
  }

  const rawSort = Number(body.sort);
  const sort = Number.isFinite(rawSort) ? Math.max(-99999, Math.min(99999, Math.trunc(rawSort))) : 0;

  return {
    ok: true,
    value: {
      title,
      url,
      description: text(body.description, 600),
      category: text(body.category, 40) || '未分类',
      tags: text(body.tags, 200),
      icon: text(body.icon, 120),
      oss: toBool(body.oss, false),
      sort,
      enabled: toBool(body.enabled, true),
    },
  };
}

function normUrl(url: string): string {
  return url.trim().toLowerCase().replace(/\/+$/, '');
}

/** 同一个链接别重复录（忽略大小写和末尾斜杠）。 */
function findDuplicate(rows: McResourceRow[], url: string, exceptId = 0): McResourceRow | null {
  const target = normUrl(url);
  return rows.find((row) => row.id !== exceptId && normUrl(row.url) === target) ?? null;
}

function parseId(value: unknown): number | null {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
}

export async function handleMcresApi(input: McresApiInput): Promise<McresApiResult | null> {
  const { method, pathname, query, db } = input;
  const body = input.body ?? {};
  const route = pathname.replace(/^\/api\/mcres\/?/, '').replace(/\/+$/, '');

  if (method === 'GET' && (route === '' || route === 'list')) {
    const all = query.get('all') === '1' || query.get('all') === 'true';
    const items = await db.listMcResources(all);
    const categories: string[] = [];
    for (const item of items) {
      if (item.category && !categories.includes(item.category)) categories.push(item.category);
    }
    return ok({ items, categories });
  }

  if (method === 'POST' && route === 'add') {
    const parsed = parseInput(body);
    if (!parsed.ok) return fail(400, parsed.error);
    const dup = findDuplicate(await db.listMcResources(true), parsed.value.url);
    if (dup) return fail(400, `这个链接已经收录了：${dup.title}`);
    const row = await db.addMcResource(parsed.value);
    return ok({ item: row });
  }

  if (method === 'POST' && route === 'update') {
    const id = parseId(body.id);
    if (!id) return fail(400, '资源 id 不合法');
    const parsed = parseInput(body);
    if (!parsed.ok) return fail(400, parsed.error);
    const dup = findDuplicate(await db.listMcResources(true), parsed.value.url, id);
    if (dup) return fail(400, `这个链接已经收录了：${dup.title}`);
    const changed = await db.updateMcResource(id, parsed.value);
    if (changed === 0) return fail(404, `没找到资源 ${id}`);
    return ok({ changed });
  }

  if (method === 'POST' && route === 'delete') {
    const id = parseId(body.id);
    if (!id) return fail(400, '资源 id 不合法');
    const removed = await db.deleteMcResource(id);
    if (removed > 0) clearMcresIcons([id]);
    return ok({ removed });
  }

  if (method === 'POST' && route === 'toggle') {
    const id = parseId(body.id);
    if (!id || body.enabled === undefined) return fail(400, '需要 id 与 enabled');
    const enabled = toBool(body.enabled, true);
    const changed = await db.setMcResourceEnabled(id, enabled);
    if (changed === 0) return fail(404, `没找到资源 ${id}`);
    return ok({ changed, enabled });
  }

  if (method === 'POST' && route === 'refresh-icon') {
    const all = toBool(body.all, false);
    const id = parseId(body.id);
    if (!all && !id) return fail(400, '需要 id 或 all: true');
    const removed = clearMcresIcons(all ? undefined : [id as number]);
    return ok({ removed });
  }

  return null;
}
