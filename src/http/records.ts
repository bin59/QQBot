import type { IncomingMessage, ServerResponse } from 'node:http';
import type { LocalHttpServer } from '../http';
import type { RouteContext } from './context';
import { GACHA_CARDS } from '../features/games';
import { invalidateCustomCommands } from '../features/customcommands';
import { DEFAULT_MUTE_SECONDS, MAX_MUTE_SECONDS, clampMuteSeconds, describeMuteError, formatDateTime, parseMuteDuration } from '../features/mute';
import { pickConsoleTarget, runConsoleCommand } from '../console';
import { chatCompletion } from '../features/ai';
import { LANES, LANE_TARGET, laneOf, missionByCode, tierOf } from '../guildwar';
import { PAGE_SIZE, fetchQunMembers, parseCookieInput, parseCurl, parseQunText } from '../qun';
import { handleActivityApi } from '../features/activityapi';
import { handleScheduleApi } from '../features/scheduleapi';
import { greetingFilePath, greetingSendSource, handleGreetingApi } from '../features/greetingapi';
import { ensureAttachmentLocal, msgMediaFilePath, parseAttachmentsJson, proxyMedia } from '../features/msgmedia';
import { handleServerApi } from '../features/serverapi';
import { handleMcBridgeApi } from '../features/mcbridgeapi';
import { handleFavorApi } from '../features/favorapi';
import { handleFortuneApi } from '../features/fortuneapi';
import { handleFunApi } from '../features/funapi';
import { handleWelcomeApi } from '../features/welcomeapi';
import { handleSoupApi } from '../features/soupapi';
import { isOfficialMembersDenied, OFFICIAL_MEMBERS_DENIED_HINT } from '../features/membersync';
import { findKickCandidates, hasKickFilter, normalizeKickCriteria } from '../features/memberkick';
import { imageMime, mediaMime } from '../imageSize';
import { normalizeSuggestPrompt } from '../official';
import { normalizeMcPlatform, normalizeMcUuid } from '../db';
import type { Scene } from '../types';
import type { Logger, LogEntry } from '../logger';
import type { RuntimeSettings } from '../settings';
import type { OutgoingMessage } from '../types';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { imageMime as _imageMime } from '../imageSize';
import {
  json, readJson, mask, clampLimit, memberLimit, clampOffset, csvCell,
  extractGroupName, parseTags, guildWarCheckin, customNameError,
  parseCustomCommandInput, customCommandConflict, isDuplicateEntry, daysUntil,
  KICK_CONFIRM_TEXT, MAX_KICK_PER_RUN,
} from './common';
// 由 src/http.ts 路由表化拆出；新增接口只需在 http.ts 的 ROUTES 加一行并在此实现处理函数。

export async function postApiMessagesMediaCache(this: LocalHttpServer, ctx: RouteContext): Promise<void> {
  const { req, res, url, method } = ctx;
        const body = await readJson(req);
        const id = String(body.id ?? '').trim();
        if (!id) {
          json(res, 400, { ok: false, error: '缺少消息 id' });
          return;
        }
        const idxRaw = Number(body.index ?? 0);
        const local = await ensureAttachmentLocal(this.bot.db, id, Number.isFinite(idxRaw) ? Math.trunc(idxRaw) : 0);
        if (!local) {
          json(res, 404, { ok: false, error: '缓存失败（链接可能已过期，或该附件不是图片）' });
          return;
        }
        json(res, 200, { ok: true, local });
        return;
}

export async function postApiMessagesPrune(this: LocalHttpServer, ctx: RouteContext): Promise<void> {
  const { req, res } = ctx;
        const body = await readJson(req);
        const db = this.bot.db;
        if (typeof db.pruneMessageAttachments !== 'function') {
          json(res, 400, { ok: false, error: '当前数据库不支持消息保留策略' });
          return;
        }
        const saving = body.olderThanDays !== undefined;
        if (saving && typeof db.saveMessageRetentionDays === 'function') {
          await db.saveMessageRetentionDays(Number(body.olderThanDays));
        }
        const result = await db.pruneMessageAttachments({ batch: 1000 });
        json(res, 200, { ok: true, ...result, saved: saving });
        return;
}

export async function getApiMessagesAttachment(this: LocalHttpServer, ctx: RouteContext): Promise<void> {
  const { req, res, url, method } = ctx;
        const id = String(url.searchParams.get('id') ?? '').trim();
        const indexRaw = Number(url.searchParams.get('index') ?? url.searchParams.get('i') ?? 0);
        const index = Number.isFinite(indexRaw) ? Math.max(0, Math.trunc(indexRaw)) : 0;
        const mode = url.searchParams.get('mode') === 'download' ? 'attachment' : 'inline';
        const list = parseAttachmentsJson(await this.bot.db.getMessageAttachments(id));
        const item = list[index];
        if (!item || !item.url) {
          json(res, 404, { ok: false, error: '附件不存在' });
          return;
        }
        await proxyMedia(req, res, {
          url: String(item.url),
          filename: String(item.filename ?? ''),
          contentType: String(item.contentType ?? ''),
        }, mode);
        return;
}

export async function getApiGreetingView(this: LocalHttpServer, ctx: RouteContext): Promise<void> {
  const { req, res, url, method } = ctx;
        const idRaw = Number(url.searchParams.get('id'));
        if (!Number.isFinite(idRaw)) {
          json(res, 400, { ok: false, error: '缺少 id' });
          return;
        }
        const row = await this.bot.db.getGreetingImageById(Math.trunc(idRaw));
        if (!row) {
          json(res, 404, { ok: false, error: '图库条目不存在' });
          return;
        }
        const mode = url.pathname === '/api/greeting/download' || url.searchParams.get('mode') === 'download'
          ? 'attachment' : 'inline';
        const isLocal = row.path.startsWith('/greetings/');
        const file = isLocal ? greetingFilePath(path.basename(row.path)) : null;
        const filename = String(row.name || '').trim() || (isLocal ? path.basename(row.path) : '');
        const typeByExt: Record<string, string> = {
          png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', bmp: 'image/bmp', avif: 'image/avif',
          mp4: 'video/mp4', m4v: 'video/mp4', mov: 'video/quicktime', webm: 'video/webm', mkv: 'video/x-matroska',
          mp3: 'audio/mpeg', wav: 'audio/wav', ogg: 'audio/ogg', m4a: 'audio/mp4',
        };
        const contentType = typeByExt[path.extname(isLocal ? row.path : filename).slice(1).toLowerCase()] || '';
        if (isLocal && !file) {
          json(res, 404, { ok: false, error: '图库文件丢了' });
          return;
        }
        await proxyMedia(req, res, {
          url: isLocal ? '' : row.path,
          filePath: file ?? undefined,
          filename,
          contentType,
        }, mode);
        return;
}

export async function getApiEvents(this: LocalHttpServer, ctx: RouteContext): Promise<void> {
  const { req, res, url, method } = ctx;
        const limit = clampLimit(url.searchParams.get('limit'), 100, 500);
        const offset = clampOffset(url.searchParams.get('offset'));
        const page = await this.bot.db.queryEvents({
          eventType: url.searchParams.get('type')?.trim() || undefined,
          keyword: url.searchParams.get('keyword')?.trim() || undefined,
          from: url.searchParams.get('from')?.trim() || undefined,
          to: url.searchParams.get('to')?.trim() || undefined,
          limit,
          offset,
        });
        json(res, 200, { ok: true, total: page.total, events: page.rows, limit, offset });
        return;
}

export async function getApiGachaLogs(this: LocalHttpServer, ctx: RouteContext): Promise<void> {
  const { req, res, url, method } = ctx;
        const limit = clampLimit(url.searchParams.get('limit'), 50, 200);
        const offset = Math.max(0, Math.floor(Number(url.searchParams.get('offset')) || 0));
        const userOpenid = url.searchParams.get('user')?.trim() || undefined;
        const raw = url.searchParams.get('rarity')?.trim().toUpperCase() ?? '';
        const rarity = ['N', 'R', 'SR', 'SSR'].includes(raw) ? raw : undefined;
        json(res, 200, { ok: true, logs: await this.bot.db.getGachaLogs({ userOpenid, rarity, limit, offset }) });
        return;
}

export async function getApiAiLogs(this: LocalHttpServer, ctx: RouteContext): Promise<void> {
  const { req, res, url, method } = ctx;
        const limit = clampLimit(url.searchParams.get('limit'), 100, 500);
        const offset = Math.max(0, Math.floor(Number(url.searchParams.get('offset')) || 0));
        const source = url.searchParams.get('source')?.trim() || undefined;
        const scene = url.searchParams.get('scene')?.trim() || undefined;
        const okRaw = url.searchParams.get('ok');
        const ok = okRaw === '1' || okRaw === '0' ? okRaw === '1' : undefined;
        const page = await this.bot.db.queryAiLogs({
          user: url.searchParams.get('user')?.trim() || undefined,
          keyword: url.searchParams.get('keyword')?.trim() || undefined,
          source,
          scene,
          ok,
          from: url.searchParams.get('from')?.trim() || undefined,
          to: url.searchParams.get('to')?.trim() || undefined,
          limit,
          offset,
        });
        json(res, 200, { ok: true, logs: page.rows, total: page.total });
        return;
}

export async function postApiAiLogsClear(this: LocalHttpServer, ctx: RouteContext): Promise<void> {
  const { req, res, url, method } = ctx;
        const body = await readJson(req);
        const before = typeof body.before === 'string' ? body.before : '';
        const deleted = await this.bot.db.clearAiLogs(before || undefined);
        json(res, 200, { ok: true, deleted });
        return;
}

export async function getApiGachaStats(this: LocalHttpServer, ctx: RouteContext): Promise<void> {
  const { req, res, url, method } = ctx;
        json(res, 200, { ok: true, stats: await this.bot.db.getGachaStats() });
        return;
}

export async function getApiGachaCards(this: LocalHttpServer, ctx: RouteContext): Promise<void> {
  const { req, res, url, method } = ctx;
        const user = url.searchParams.get('user')?.trim() || '';
        if (!user) {
          json(res, 200, { ok: true, cards: GACHA_CARDS });
          return;
        }
        const stats = await this.bot.db.getGachaMemberStats(user);
        json(res, 200, { ok: true, cards: GACHA_CARDS, stats });
        return;
}

export async function getApiMembers(this: LocalHttpServer, ctx: RouteContext): Promise<void> {
  const { req, res, url, method } = ctx;
        const limit = memberLimit(url.searchParams.get('limit'), 100);
        const sort = url.searchParams.get('sort') ?? 'messages';
        const scene = url.searchParams.get('scene') ?? '';
        const group = url.searchParams.get('group')?.trim() ?? '';
        const status = url.searchParams.get('status') ?? '';
        json(res, 200, {
          ok: true,
          members: await this.bot.db.getMembers(limit, sort, { scene, group, status }),
        });
        return;
}

export async function getApiMembersStats(this: LocalHttpServer, ctx: RouteContext): Promise<void> {
  const { req, res, url, method } = ctx;
        json(res, 200, { ok: true, stats: await this.bot.db.getMemberStatusStats() });
        return;
}

export async function getApiGroups(this: LocalHttpServer, ctx: RouteContext): Promise<void> {
  const { req, res, url, method } = ctx;
        const groups = await this.bot.db.getGroups();
        json(res, 200, {
          ok: true,
          groups: groups.map((item) => ({
            ...item,
            displayName: item.name || `群 ${item.groupOpenid.slice(-6)}`,
          })),
        });
        return;
}

export async function postApiGroupsRefresh(this: LocalHttpServer, ctx: RouteContext): Promise<void> {
  const { req, res, url, method } = ctx;
        const groups = await this.bot.db.getGroups();
        const updated: Array<{ groupOpenid: string; name: string }> = [];
        const failed: Array<{ groupOpenid: string; error: string }> = [];
        for (const item of groups.slice(0, 20)) {
          try {
            const info = await this.bot.api.getGroupInfo(item.groupOpenid);
            const name = extractGroupName(info);
            if (name) {
              await this.bot.db.saveGroupName(item.groupOpenid, name);
              updated.push({ groupOpenid: item.groupOpenid, name });
            } else {
              failed.push({ groupOpenid: item.groupOpenid, error: '接口没返回群名' });
            }
          } catch (error) {
            failed.push({
              groupOpenid: item.groupOpenid,
              error: error instanceof Error ? error.message : String(error),
            });
          }
        }
        json(res, 200, { ok: true, updated, failed });
        return;
}

export async function getApiGroupsAnnounces(this: LocalHttpServer, ctx: RouteContext): Promise<void> {
  const { req, res, url, method } = ctx;
        const groupOpenid = url.searchParams.get('groupOpenid')?.trim() ?? '';
        if (!groupOpenid) {
          json(res, 400, { ok: false, error: 'groupOpenid 不能为空' });
          return;
        }
        const cursor = url.searchParams.get('cursor')?.trim() ?? '';
        const limit = clampLimit(url.searchParams.get('limit'), 10, 50);
        try {
          const data = await this.bot.api.getGroupAnnounces(groupOpenid, cursor || undefined, limit);
          json(res, 200, {
            ok: true,
            announces: Array.isArray(data.announces) ? data.announces : [],
            nextCursor: String(data.next_cursor ?? ''),
          });
        } catch (error) {
          json(res, 502, { ok: false, error: error instanceof Error ? error.message : String(error) });
        }
        return;
}

export async function getApiGroupsState(this: LocalHttpServer, ctx: RouteContext): Promise<void> {
  const { req, res, url, method } = ctx;
        const groupOpenid = url.searchParams.get('groupOpenid')?.trim() ?? '';
        if (!groupOpenid) {
          json(res, 400, { ok: false, error: 'groupOpenid 不能为空' });
          return;
        }
        try {
          const [info, state] = await Promise.all([
            this.bot.api.getGroupInfo(groupOpenid),
            this.bot.api.getGroupBotState(groupOpenid),
          ]);
          json(res, 200, { ok: true, info, state });
        } catch (error) {
          json(res, 502, { ok: false, error: error instanceof Error ? error.message : String(error) });
        }
        return;
}

export async function getApiUsersInfo(this: LocalHttpServer, ctx: RouteContext): Promise<void> {
  const { req, res, url, method } = ctx;
        const openid = url.searchParams.get('openid')?.trim() ?? '';
        if (!openid) {
          json(res, 400, { ok: false, error: 'openid 不能为空' });
          return;
        }
        try {
          const info = await this.bot.api.getUserInfo(openid);
          json(res, 200, { ok: true, info });
        } catch (error) {
          json(res, 502, { ok: false, error: error instanceof Error ? error.message : String(error) });
        }
        return;
}
