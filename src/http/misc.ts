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
import { handleMiniGamesApi } from '../features/minigamesapi';
import { handleWelcomeApi } from '../features/welcomeapi';
import { handleSoupApi } from '../features/soupapi';
import { handleMcresApi } from '../features/mcresapi';
import { handlePokeApi } from '../features/pokeapi';
import { handlePumpkinApi } from '../features/pumpkinapi';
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

export async function getApiUsage(this: LocalHttpServer, ctx: RouteContext): Promise<void> {
  const { req, res, url, method } = ctx;
        const limit = clampLimit(url.searchParams.get('limit'), 100, 500);
        json(res, 200, { ok: true, usage: await this.bot.db.getCommandUsage(limit) });
        return;
}

export async function getApiMcBindings(this: LocalHttpServer, ctx: RouteContext): Promise<void> {
  const { req, res, url, method } = ctx;
        const qq = url.searchParams.get('qq')?.trim() || undefined;
        const limit = clampLimit(url.searchParams.get('limit'), 200, 1000);
        json(res, 200, { ok: true, bindings: await this.bot.db.getMcBindings(qq, limit) });
        return;
}

export async function getApiMcPlayers(this: LocalHttpServer, ctx: RouteContext): Promise<void> {
  const { req, res, url, method } = ctx;
        const limit = clampLimit(url.searchParams.get('limit'), 200, 1000);
        json(res, 200, { ok: true, players: await this.bot.db.getMcPlayers(limit) });
        return;
}

export async function getApiMcQuota(this: LocalHttpServer, ctx: RouteContext): Promise<void> {
  const { req, res, url, method } = ctx;
        const qq = url.searchParams.get('qq')?.trim();
        if (qq) {
          json(res, 200, { ok: true, quota: await this.bot.db.getMcQuota(qq) });
        } else {
          const limit = clampLimit(url.searchParams.get('limit'), 200, 1000);
          json(res, 200, { ok: true, quotas: await this.bot.db.getMcQuotas(limit) });
        }
        return;
}

export async function postApiMcBindingAdd(this: LocalHttpServer, ctx: RouteContext): Promise<void> {
  const { req, res, url, method } = ctx;
        const body = await readJson(req);
        const qqOpenid = String(body.qqOpenid ?? '').trim();
        const platform = normalizeMcPlatform(String(body.platform ?? ''));
        const playerName = String(body.playerName ?? '').trim();
        if (!qqOpenid || !platform || !playerName) {
          json(res, 400, { ok: false, error: 'qqOpenid、platform、playerName 必填' });
          return;
        }
        const result = await this.bot.db.addMcBinding(
          qqOpenid,
          platform,
          playerName,
          normalizeMcUuid(String(body.uuid ?? '')),
          String(body.boundBy ?? '网页后台'),
          String(body.note ?? ''),
        );
        json(res, result.ok ? 200 : 400, result);
        return;
}

export async function postApiMcBindingDelete(this: LocalHttpServer, ctx: RouteContext): Promise<void> {
  const { req, res, url, method } = ctx;
        const body = await readJson(req);
        const id = Number(body.id);
        const qqOpenid = String(body.qqOpenid ?? '').trim();
        const platform = normalizeMcPlatform(String(body.platform ?? ''));
        const playerName = String(body.playerName ?? '').trim();
        let removed = 0;
        if (Number.isInteger(id) && id > 0) {
          removed = await this.bot.db.removeMcBindingById(id);
        } else if (qqOpenid && platform && playerName) {
          removed = await this.bot.db.removeMcBinding(qqOpenid, platform, playerName);
        } else {
          json(res, 400, { ok: false, error: '需要 id 或 qqOpenid + platform + playerName' });
          return;
        }
        json(res, 200, { ok: true, removed });
        return;
}

export async function postApiMcQuotaSet(this: LocalHttpServer, ctx: RouteContext): Promise<void> {
  const { req, res, url, method } = ctx;
        const body = await readJson(req);
        const qqOpenid = String(body.qqOpenid ?? '').trim();
        const javaLimit = Number(body.javaLimit);
        const bedrockLimit = Number(body.bedrockLimit);
        const validLimit = (value: number): boolean => Number.isInteger(value) && value >= 0 && value <= 99;
        if (!qqOpenid || !validLimit(javaLimit) || !validLimit(bedrockLimit)) {
          json(res, 400, { ok: false, error: 'qqOpenid 必填，名额需为 0-99 的整数' });
          return;
        }
        await this.bot.db.setMcQuota(qqOpenid, javaLimit, bedrockLimit, String(body.note ?? '网页后台设置'));
        json(res, 200, { ok: true, quota: await this.bot.db.getMcQuota(qqOpenid) });
        return;
}

export async function postApiDataCountdownDelete(this: LocalHttpServer, ctx: RouteContext): Promise<void> {
  const { req, res, url, method } = ctx;
        const body = await readJson(req);
        const id = String(body.id ?? '');
        if (!id) {
          json(res, 400, { ok: false, error: '缺少 id' });
          return;
        }
        const removed = await this.bot.db.deleteCountdown(id);
        json(res, 200, { ok: true, removed });
        return;
}

export async function postApiDataReset(this: LocalHttpServer, ctx: RouteContext): Promise<void> {
  const { req, res, url, method } = ctx;
        const body = await readJson(req);
        if (body.confirm !== 'RESET') {
          json(res, 400, { ok: false, error: '需要 confirm=RESET 才能清空数据' });
          return;
        }
        await this.bot.db.resetCheckins();
        await this.bot.db.resetCountdowns();
        json(res, 200, { ok: true });
        return;
}

export async function anyApiServerWildcard(this: LocalHttpServer, ctx: RouteContext): Promise<void> {
  const { req, res, url, method } = ctx;
        const handled = await handleServerApi({
          method,
          pathname: url.pathname,
          query: url.searchParams,
          body: method === 'GET' ? {} : await readJson(req),
          bot: this.bot,
          db: this.bot.db,
          log: this.log,
        });
        if (handled) {
          json(res, handled.status, handled.data);
          return;
        }
}

export async function anyApiMcbridgeWildcard(this: LocalHttpServer, ctx: RouteContext): Promise<void> {
  const { req, res, url, method } = ctx;
        const handled = await handleMcBridgeApi({
          method,
          pathname: url.pathname,
          query: url.searchParams,
          body: method === 'GET' ? {} : await readJson(req),
          bot: this.bot,
          log: this.log,
        });
        if (handled) {
          json(res, handled.status, handled.data);
          return;
        }
}

export async function anyApiFavorWildcard(this: LocalHttpServer, ctx: RouteContext): Promise<void> {
  const { req, res, url, method } = ctx;
        const handled = await handleFavorApi({
          method,
          pathname: url.pathname,
          query: url.searchParams,
          db: this.bot.db,
          log: this.log,
        });
        if (handled) {
          json(res, handled.status, handled.data);
          return;
        }
        json(res, 404, { ok: false, error: '接口不存在' });
        return;
}

export async function anyApiFortuneWildcard(this: LocalHttpServer, ctx: RouteContext): Promise<void> {
  const { req, res, url, method } = ctx;
        const handled = await handleFortuneApi({
          method,
          pathname: url.pathname,
          query: url.searchParams,
          db: this.bot.db,
          log: this.log,
        });
        if (handled) {
          json(res, handled.status, handled.data);
          return;
        }
        json(res, 404, { ok: false, error: '接口不存在' });
        return;
}

export async function anyApiMiniGamesWildcard(this: LocalHttpServer, ctx: RouteContext): Promise<void> {
  const { req, res, url, method } = ctx;
  const handled = await handleMiniGamesApi({
    method,
    pathname: url.pathname,
    query: url.searchParams,
    body: {},
    bot: this.bot,
    db: this.bot.db,
    log: this.log,
  });
  if (handled) {
    json(res, handled.status, handled.data);
    return;
  }
  json(res, 404, { ok: false, error: '接口不存在' });
}

export async function anyApiFunWildcard(this: LocalHttpServer, ctx: RouteContext): Promise<void> {
  const { req, res, url, method } = ctx;
        const body = method === 'POST' ? await readJson(req) : {};
        const handled = await handleFunApi({
          method,
          pathname: url.pathname,
          query: url.searchParams,
          body,
          bot: this.bot,
          db: this.bot.db,
          log: this.log,
        });
        if (handled) {
          json(res, handled.status, handled.data);
          return;
        }
        json(res, 404, { ok: false, error: '接口不存在' });
        return;
}

export async function anyApiSoupWildcard(this: LocalHttpServer, ctx: RouteContext): Promise<void> {
  const { req, res, url, method } = ctx;
        const body = method === 'POST' ? await readJson(req) : {};
        const handled = await handleSoupApi({
          method,
          pathname: url.pathname,
          query: url.searchParams,
          body,
          db: this.bot.db,
          bot: this.bot,
          log: this.log,
        });
        if (handled) {
          json(res, handled.status, handled.data);
          return;
        }
        json(res, 404, { ok: false, error: '接口不存在' });
        return;
}

export async function anyApiWelcomeWildcard(this: LocalHttpServer, ctx: RouteContext): Promise<void> {
  const { req, res, url, method } = ctx;
        const body = method === 'POST' ? await readJson(req) : {};
        const handled = await handleWelcomeApi({
          method,
          pathname: url.pathname,
          query: url.searchParams,
          body,
          bot: this.bot,
          db: this.bot.db,
          log: this.log,
        });
        if (handled) {
          json(res, handled.status, handled.data);
          return;
        }
        json(res, 404, { ok: false, error: '接口不存在' });
        return;
}

export async function anyApiScheduleWildcard(this: LocalHttpServer, ctx: RouteContext): Promise<void> {
  const { req, res, url, method } = ctx;
        const handled = await handleScheduleApi({
          method,
          pathname: url.pathname,
          query: url.searchParams,
          body: method === 'GET' ? {} : await readJson(req),
          bot: this.bot,
          db: this.bot.db,
          log: this.log,
        });
        if (handled) {
          json(res, handled.status, handled.data);
          return;
        }
}

export async function anyApiGreetingWildcard(this: LocalHttpServer, ctx: RouteContext): Promise<void> {
  const { req, res, url, method } = ctx;
        const handled = await handleGreetingApi({
          method,
          pathname: url.pathname,
          query: url.searchParams,
          body: method === 'GET' ? {} : await readJson(req),
          bot: this.bot,
          db: this.bot.db,
          log: this.log,
        });
        if (handled) {
          json(res, handled.status, handled.data);
          return;
        }
}

export async function anyApiActivitWildcard(this: LocalHttpServer, ctx: RouteContext): Promise<void> {
  const { req, res, url, method } = ctx;
        const handled = await handleActivityApi({
          method,
          pathname: url.pathname,
          query: url.searchParams,
          body: method === 'GET' ? {} : await readJson(req),
          bot: this.bot,
          db: this.bot.db,
          log: this.log,
        });
        if (handled) {
          json(res, handled.status, handled.data);
          return;
        }
}

export async function getApiSendTargets(this: LocalHttpServer, ctx: RouteContext): Promise<void> {
  const { req, res, url, method } = ctx;
        const sceneParam = url.searchParams.get('scene')?.trim();
        const scene = sceneParam === 'group' || sceneParam === 'c2c' ? (sceneParam as Scene) : undefined;
        json(res, 200, { ok: true, targets: await this.bot.db.getSendTargets(scene) });
        return;
}

export async function postApiSendTargetAdd(this: LocalHttpServer, ctx: RouteContext): Promise<void> {
  const { req, res, url, method } = ctx;
        const body = await readJson(req);
        const scene = body.scene as Scene;
        const openid = String(body.openid ?? '').trim();
        if ((scene !== 'group' && scene !== 'c2c') || !openid) {
          json(res, 400, { ok: false, error: 'scene 必须是 group 或 c2c，且 openid 不能为空' });
          return;
        }
        const target = await this.bot.db.saveSendTarget(scene, openid, String(body.label ?? ''));
        json(res, 200, { ok: true, target });
        return;
}

export async function postApiSendTargetDelete(this: LocalHttpServer, ctx: RouteContext): Promise<void> {
  const { req, res, url, method } = ctx;
        const body = await readJson(req);
        const id = Number(body.id);
        if (!Number.isInteger(id) || id <= 0) {
          json(res, 400, { ok: false, error: '需要有效的 id' });
          return;
        }
        json(res, 200, { ok: true, removed: await this.bot.db.deleteSendTarget(id) });
        return;
}

export async function postSend(this: LocalHttpServer, ctx: RouteContext): Promise<void> {
  const { req, res, url, method } = ctx;
        await this.handleSend(req, res, await readJson(req));
        return;
}

export async function anyApiMcresWildcard(this: LocalHttpServer, ctx: RouteContext): Promise<void> {
  const { req, res, url, method } = ctx;
        const body = method === 'POST' ? await readJson(req) : {};
        const handled = await handleMcresApi({
          method,
          pathname: url.pathname,
          query: url.searchParams,
          body,
          db: this.bot.db,
          log: this.log,
        });
        if (handled) {
          json(res, handled.status, handled.data);
          return;
        }
        json(res, 404, { ok: false, error: '接口不存在' });
        return;
}

export async function anyApiPokeWildcard(this: LocalHttpServer, ctx: RouteContext): Promise<void> {
  const { req, res, url, method } = ctx;
  const body = method === 'POST' ? await readJson(req) : {};
  const handled = await handlePokeApi({
    method,
    pathname: url.pathname,
    query: url.searchParams,
    body,
    bot: this.bot,
    log: this.log,
  });
  if (handled) {
    json(res, handled.status, handled.data);
    return;
  }
  json(res, 404, { ok: false, error: '接口不存在' });
}

export async function anyApiPumpkinWildcard(this: LocalHttpServer, ctx: RouteContext): Promise<void> {
  const { req, res, url, method } = ctx;
  const body = method === 'POST' ? await readJson(req) : {};
  const handled = await handlePumpkinApi({
    method,
    pathname: url.pathname,
    query: url.searchParams,
    body,
    bot: this.bot,
    db: this.bot.db,
    log: this.log,
  });
  if (handled) {
    json(res, handled.status, handled.data);
    return;
  }
  json(res, 404, { ok: false, error: '接口不存在' });
}
