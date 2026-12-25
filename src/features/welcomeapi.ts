/**
 * 网页后台「新人入群欢迎」接口（群玩法 → 👋 新人欢迎）：
 *   GET  /api/welcome/overview   配置 + 群列表（哪些群会发）+ 示例预览 + 统计 + 最近入群
 *   POST /api/welcome/preview    用请求体里的文案参数生成预览（不保存）；缺省字段用当前保存值
 *   POST /api/welcome/test       立刻给某个群发一张示例欢迎卡（用当前保存的配置）
 *
 * 配置本体存在 `bot_settings.runtime` 的 `welcome` 段（走 /api/settings），这里只读状态与做小工具；
 * 「最近入群」直接从事件表 GROUP_MEMBER_ADD 读，不另建表。
 */
import type { BotDatabase, EventRow, GroupRow } from '../db';
import type { QQBot } from '../bot';
import type { Logger } from '../logger';
import { shanghaiDate } from './popular';
import {
  DEFAULT_WELCOME_GREETING, DEFAULT_WELCOME_IMAGE, DEFAULT_WELCOME_NOTES, DEFAULT_WELCOME_TITLE,
  buildWelcomeButtons, buildWelcomeMarkdown, buildWelcomePlain, welcomeActiveFor, type WelcomeConfigLike,
} from '../welcome';
import { sendMemberWelcome, welcomeImageUrl } from './welcome';
import { formatLocal } from '../timeutil';

export interface WelcomeApiInput {
  method: string;
  pathname: string;
  query: URLSearchParams;
  body?: Record<string, unknown>;
  bot?: QQBot;
  db: BotDatabase;
  log: Logger;
}

export interface WelcomeApiResult {
  status: number;
  data: unknown;
}

function ok(data: Record<string, unknown>): WelcomeApiResult {
  return { status: 200, data: { ok: true, ...data } };
}

function fail(status: number, error: string): WelcomeApiResult {
  return { status, data: { ok: false, error } };
}

/** 把「开启群名单」的勾选状态算给前端看：这个群现在会不会发新人欢迎。 */
function groupActive(settings: WelcomeConfigLike, groupOpenid: string, allowed?: ReadonlySet<string>): boolean {
  return welcomeActiveFor(settings, groupOpenid, allowed);
}

async function groupRows(db: BotDatabase): Promise<GroupRow[]> {
  if (typeof db.getGroups !== 'function') return [];
  try {
    return (await db.getGroups()) || [];
  } catch {
    return [];
  }
}

/** 事件行 → 「谁在什么时候进了哪个群」。 */
function parseJoinEvent(row: EventRow): {
  userOpenid: string; name: string; groupOpenid: string; receivedAt: string;
} {
  let data: Record<string, unknown> = {};
  try {
    data = (JSON.parse(row.rawJson || '{}') ?? {}) as Record<string, unknown>;
  } catch { /* 坏 JSON 就只用行上的字段 */ }
  const openid = String(row.userOpenid || data.member_openid || data.user_openid || '');
  const name = String(data.nickname ?? data.username ?? data.member_nickname ?? '').trim()
    || (row.summary ? row.summary.replace(/\s*加入群聊\s*$/, '') : '') || '群友';
  return { userOpenid: openid, name: name.slice(0, 40), groupOpenid: String(row.groupOpenid ?? ''), receivedAt: String(row.receivedAt ?? '') };
}

/** 示例新人（预览/统计共用）：没有真名时的占位。 */
const DEMO_NAME = '新来的鱼';

function demoText(settings: WelcomeConfigLike, imageUrl: string) {
  const base = {
    name: DEMO_NAME,
    time: formatLocal(Date.now()),
    groupName: '',
    imageUrl,
    config: settings,
  };
  return { markdown: buildWelcomeMarkdown(base), plain: buildWelcomePlain(base) };
}

export async function handleWelcomeApi(input: WelcomeApiInput): Promise<WelcomeApiResult | null> {
  const { method, pathname, query, db } = input;
  if (!pathname.startsWith('/api/welcome')) return null;

  if (pathname === '/api/welcome/preview') {
    if (method !== 'POST') return fail(405, '只支持 POST');
    const bot = input.bot;
    const current: WelcomeConfigLike = bot?.settings?.get?.().welcome ?? {};
    const patch = input.body?.welcome && typeof input.body.welcome === 'object' ? input.body.welcome : input.body ?? {};
    const merged: WelcomeConfigLike = {
      ...current,
      ...(patch && typeof patch === 'object' ? patch : {}),
    } as WelcomeConfigLike;
    const demo = demoText(merged, await welcomeImageUrl(db, merged.image));
    return ok({ markdown: demo.markdown, plain: demo.plain, imageUrl: await welcomeImageUrl(db, merged.image), buttons: buildWelcomeButtons(merged).length });
  }

  if (pathname === '/api/welcome/test') {
    if (method !== 'POST') return fail(405, '只支持 POST');
    const bot = input.bot;
    if (!bot || typeof bot.sendTo !== 'function') return fail(400, '当前环境不支持发送测试');
    const groupOpenid = String(input.body?.groupOpenid ?? '').trim();
    if (!groupOpenid) return fail(400, '先选一个群');
    const settings = bot.settings?.get?.().welcome;
    if (!settings) return fail(400, '当前环境读取不到新人欢迎配置');
    try {
      const result = await sendMemberWelcome(bot, db, {
        groupOpenid, memberOpenid: 'demo-new-member', name: DEMO_NAME, config: settings,
      });
      return ok({ mode: result.mode, groupOpenid });
    } catch (error) {
      return fail(502, `示例欢迎卡发送失败：${error instanceof Error ? error.message : String(error)}`);
    }
  }

  if (method !== 'GET') return fail(405, '只支持 GET');
  if (db.persistent === false) return fail(503, '数据库未启用：新人欢迎的配置与最近入群都要靠 MySQL，先在 .env 里开启 QQBOT_DB_ENABLED');

  if (pathname === '/api/welcome/overview') {
    const bot = input.bot;
    const settings = bot?.settings?.get?.().welcome;
    if (!settings) return fail(400, '当前环境读取不到新人欢迎配置');
    const allowed = bot?.config?.allowedGroups;
    const groups = await groupRows(db);
    const labels = new Map(groups.map((group) => [group.groupOpenid, String(group.name ?? '').trim() || `群 ${group.groupOpenid.slice(0, 8)}…`]));
    const imageUrl = await welcomeImageUrl(db, settings.image);

    const today = shanghaiDate();
    let todayJoins = 0;
    let totalJoins = 0;
    let recentJoins: Array<{ userOpenid: string; name: string; groupOpenid: string; groupName: string; receivedAt: string }> = [];
    try {
      const todayRes = await db.queryEvents({ eventType: 'GROUP_MEMBER_ADD', from: today, limit: 1 });
      todayJoins = Number(todayRes.total ?? 0);
      const allRes = await db.queryEvents({ eventType: 'GROUP_MEMBER_ADD', limit: 15 });
      totalJoins = Number(allRes.total ?? 0);
      recentJoins = (allRes.rows || []).map((row) => {
        const join = parseJoinEvent(row as EventRow);
        return { ...join, groupName: labels.get(join.groupOpenid) ?? (join.groupOpenid ? `群 ${join.groupOpenid.slice(0, 8)}…` : '—') };
      });
    } catch { /* 统计失败不影响配置面板 */ }

    const demo = demoText(settings, imageUrl);
    return ok({
      settings,
      defaults: {
        title: DEFAULT_WELCOME_TITLE,
        greeting: DEFAULT_WELCOME_GREETING,
        notes: DEFAULT_WELCOME_NOTES,
        image: DEFAULT_WELCOME_IMAGE,
        buttons: true,
      },
      groups: groups.map((group) => ({
        groupOpenid: group.groupOpenid,
        name: group.name,
        displayName: labels.get(group.groupOpenid) ?? group.groupOpenid,
        memberCount: group.memberCount,
        active: groupActive(settings, group.groupOpenid, allowed),
      })),
      preview: {
        markdown: demo.markdown,
        plain: demo.plain,
        imageUrl,
        buttons: buildWelcomeButtons(settings).length,
        // 配图是本站路径但还没配媒体基址：发消息时会自动不带图
        imageNeedsBase: !!settings.image && !/^https?:\/\//i.test(settings.image) && !imageUrl,
      },
      stats: {
        todayJoins,
        totalJoins,
        groups: groups.length,
        activeGroups: groups.filter((group) => groupActive(settings, group.groupOpenid, allowed)).length,
        scopeAll: (settings.groups ?? []).length === 0,
      },
      recent: recentJoins,
    });
  }

  if (pathname === '/api/welcome/recent') {
    const limit = Math.max(1, Math.min(100, Number(query.get('limit') ?? 30) || 30));
    try {
      const res = await db.queryEvents({ eventType: 'GROUP_MEMBER_ADD', limit });
      const groups = await groupRows(db);
      const labels = new Map(groups.map((group) => [group.groupOpenid, String(group.name ?? '').trim() || `群 ${group.groupOpenid.slice(0, 8)}…`]));
      return ok({
        total: Number(res.total ?? 0),
        rows: (res.rows || []).map((row) => {
          const join = parseJoinEvent(row as EventRow);
          return { ...join, groupName: labels.get(join.groupOpenid) ?? (join.groupOpenid ? `群 ${join.groupOpenid.slice(0, 8)}…` : '—') };
        }),
      });
    } catch (error) {
      return fail(500, `读取最近入群失败：${error instanceof Error ? error.message : String(error)}`);
    }
  }

  return null;
}