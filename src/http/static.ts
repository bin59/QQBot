import type { IncomingMessage, ServerResponse } from 'node:http';
import type { LocalHttpServer } from '../http';
import type { RouteContext } from './context';
import { assetFromFile, sendTextAsset } from './assets';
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
import { ensureMcresIcon } from '../features/mcresicon';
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

export async function anyHealth(this: LocalHttpServer, ctx: RouteContext): Promise<void> {
  const { req, res, url, method } = ctx;
        json(res, 200, { ok: true, connected: this.bot.isConnected() });
        return;
}

export async function getIndex(this: LocalHttpServer, ctx: RouteContext): Promise<void> {
  const { req, res, url, method } = ctx;
        this.renderPage(req, res);
        return;
}

export async function getFaviconico(this: LocalHttpServer, ctx: RouteContext): Promise<void> {
  const { req, res, url, method } = ctx;
        res.writeHead(204);
        res.end();
        return;
}

export async function getMcresIconWildcard(this: LocalHttpServer, ctx: RouteContext): Promise<void> {
  const { req, res, url } = ctx;
        const raw = decodeURIComponent(url.pathname.slice('/mcres-icons/'.length));
        const id = Number(raw.replace(/\.\w+$/, ''));
        if (!Number.isInteger(id) || id <= 0) {
          json(res, 400, { ok: false, error: '图标 id 不合法' });
          return;
        }
        const icon = await ensureMcresIcon(this.bot.db, id);
        if (!icon) {
          json(res, 404, { ok: false, error: '还没有这个资源的图标' });
          return;
        }
        res.writeHead(200, {
          'Content-Type': icon.contentType,
          'Cache-Control': 'public, max-age=86400',
        });
        fs.createReadStream(icon.file).pipe(res);
        return;
}

export async function getCardsWildcard(this: LocalHttpServer, ctx: RouteContext): Promise<void> {
  const { req, res, url, method } = ctx;
        const name = decodeURIComponent(url.pathname.slice('/cards/'.length));
        if (!/^[a-z0-9_-]+\.png$/.test(name)) {
          json(res, 400, { ok: false, error: '非法卡面文件名' });
          return;
        }
        const candidates = [
          path.resolve(process.cwd(), 'public', 'cards', name),
          path.resolve(__dirname, '..', 'public', 'cards', name),
        ];
        const file = candidates.find((item) => fs.existsSync(item));
        if (!file) {
          json(res, 404, { ok: false, error: '卡面不存在' });
          return;
        }
        res.writeHead(200, { 'Content-Type': 'image/png', 'Cache-Control': 'public, max-age=86400' });
        fs.createReadStream(file).pipe(res);
        return;
}

export async function getGreetingsWildcard(this: LocalHttpServer, ctx: RouteContext): Promise<void> {
  const { req, res, url, method } = ctx;
        const name = decodeURIComponent(url.pathname.slice('/greetings/'.length));
        const file = greetingFilePath(name);
        if (!file) {
          json(res, 404, { ok: false, error: '媒体不存在' });
          return;
        }
        const ext = path.extname(file).slice(1);
        const mime = mediaMime(ext);
        const size = fs.statSync(file).size;
        const range = String(req.headers.range ?? '').match(/^bytes=(\d*)-(\d*)$/);
        const baseHeaders: Record<string, string> = {
          'Content-Type': mime,
          'Cache-Control': 'public, max-age=604800',
          'Accept-Ranges': 'bytes',
        };
        if (range && (range[1] || range[2])) {
          let start = range[1] ? Number(range[1]) : Math.max(0, size - Number(range[2]));
          let end = range[1] && range[2] ? Number(range[2]) : (range[1] ? size - 1 : size - 1);
          if (!Number.isFinite(start) || start < 0) start = 0;
          if (!Number.isFinite(end) || end >= size) end = size - 1;
          if (start > end) {
            res.writeHead(416, { 'Content-Range': `bytes */${size}` });
            res.end();
            return;
          }
          res.writeHead(206, {
            ...baseHeaders,
            'Content-Range': `bytes ${start}-${end}/${size}`,
            'Content-Length': String(end - start + 1),
          });
          fs.createReadStream(file, { start, end }).pipe(res);
          return;
        }
        res.writeHead(200, { ...baseHeaders, 'Content-Length': String(size) });
        fs.createReadStream(file).pipe(res);
        return;
}

export async function getMsgMediaWildcard(this: LocalHttpServer, ctx: RouteContext): Promise<void> {
  const { req, res, url, method } = ctx;
        const name = decodeURIComponent(url.pathname.slice('/msg-media/'.length));
        const file = msgMediaFilePath(name);
        if (!file) {
          json(res, 404, { ok: false, error: '图片缓存不存在' });
          return;
        }
        res.writeHead(200, {
          'Content-Type': mediaMime(path.extname(file).slice(1)),
          'Cache-Control': 'public, max-age=604800',
        });
        fs.createReadStream(file).pipe(res);
        return;
}

export async function getBotCardpng(this: LocalHttpServer, ctx: RouteContext): Promise<void> {
  const { req, res, url, method } = ctx;
        const candidates = [
          path.resolve(process.cwd(), 'public', 'bot-card.png'),
          path.resolve(__dirname, '..', 'public', 'bot-card.png'),
        ];
        const file = candidates.find((item) => fs.existsSync(item));
        if (!file) {
          json(res, 404, { ok: false, error: '欢迎卡配图不存在' });
          return;
        }
        res.writeHead(200, { 'Content-Type': 'image/png', 'Cache-Control': 'public, max-age=604800' });
        fs.createReadStream(file).pipe(res);
        return;
}

export async function getWelcomeCardpng(this: LocalHttpServer, ctx: RouteContext): Promise<void> {
  const { req, res, url, method } = ctx;
        const candidates = [
          path.resolve(process.cwd(), 'public', 'welcome-card.png'),
          path.resolve(__dirname, '..', 'public', 'welcome-card.png'),
        ];
        const file = candidates.find((item) => fs.existsSync(item));
        if (!file) {
          json(res, 404, { ok: false, error: '欢迎卡配图不存在' });
          return;
        }
        res.writeHead(200, { 'Content-Type': 'image/png', 'Cache-Control': 'public, max-age=604800' });
        fs.createReadStream(file).pipe(res);
        return;
}

export async function getMcItemsWildcard(this: LocalHttpServer, ctx: RouteContext): Promise<void> {
  const { req, res, url } = ctx;
        const name = decodeURIComponent(url.pathname.slice('/mc-items/'.length));
        if (name !== 'index.html' && name !== 'mc-item-search.js') {
          json(res, 404, { ok: false, error: '资源不存在' });
          return;
        }
        const candidates = [
          path.resolve(process.cwd(), 'public', 'mc-items', name),
          path.resolve(__dirname, '..', 'public', 'mc-items', name),
        ];
        const file = candidates.find((item) => fs.existsSync(item));
        if (!file) {
          json(res, 404, { ok: false, error: '全物品查询资源不存在' });
          return;
        }
        const cached = assetFromFile(file);
        if (!cached) {
          json(res, 404, { ok: false, error: '全物品查询资源不存在' });
          return;
        }
        sendTextAsset(
          req, res, cached,
          name === 'index.html' ? 'text/html; charset=utf-8' : 'application/javascript; charset=utf-8',
          name === 'index.html' ? 'no-cache' : 'public, max-age=604800',
        );
        return;
}

export async function getAdmincss(this: LocalHttpServer, ctx: RouteContext): Promise<void> {
  const { req, res, url, method } = ctx;
  // 2.85.52：admin.css 源码已迁至 web/src/styles/admin.scss 并编译进 app/style.css；
  // 旧缓存页面仍可能请求 /admin.css?v=老版本，这里直接回退同一份编译产物，不裂样式。
  const asset = url.pathname === '/admin.css' ? 'app/style.css' : url.pathname.slice(1);
        const candidates = [
          path.resolve(process.cwd(), 'public', asset),
          path.resolve(__dirname, '..', 'public', asset),
        ];
        const file = candidates.find((item) => fs.existsSync(item));
        if (!file) {
          json(res, 404, { ok: false, error: '静态资源不存在' });
          return;
        }
        const cached = assetFromFile(file);
        if (!cached) {
          json(res, 404, { ok: false, error: '静态资源不存在' });
          return;
        }
        const contentType = asset.endsWith('.css')
          ? 'text/css; charset=utf-8'
          : 'application/javascript; charset=utf-8';
        // 带 ?v=<版本> 的链接可长期缓存；直接访问（无版本参数）仍走协商缓存
        const cacheControl = url.searchParams.has('v') ? 'public, max-age=31536000, immutable' : 'no-cache';
        sendTextAsset(req, res, cached, contentType, cacheControl);
        return;
}
