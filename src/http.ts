import fs from 'node:fs';
import path from 'node:path';
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import type { QQBot } from './bot';
import type { Logger, LogEntry } from './logger';
import type { OutgoingMessage, Scene } from './types';
import type { MediaKind } from './image';
import { normalizeMcPlatform, normalizeMcUuid, normalizeCommandName, parseCommandAliases } from './db';
import { GACHA_CARDS } from './features/games';
import { invalidateCustomCommands } from './features/customcommands';
import { DEFAULT_MUTE_SECONDS, MAX_MUTE_SECONDS, clampMuteSeconds, describeMuteError, formatDateTime, parseMuteDuration } from './features/mute';
import { pickConsoleTarget, runConsoleCommand } from './console';
import { chatCompletion } from './features/ai';
import { maskApiKey, type RuntimeSettings } from './settings';
import { LANES, LANE_TARGET, laneOf, missionByCode, tierOf } from './guildwar';
import { PAGE_SIZE, fetchQunMembers, parseCookieInput, parseCurl, parseQunText } from './qun';
import { handleActivityApi } from './features/activityapi';
import { handleScheduleApi } from './features/scheduleapi';
import { greetingFilePath, greetingSendSource, handleGreetingApi } from './features/greetingapi';
import { ensureAttachmentLocal, msgMediaFilePath, parseAttachmentsJson, proxyMedia } from './features/msgmedia';
import { handleServerApi } from './features/serverapi';
import { handleMcBridgeApi } from './features/mcbridgeapi';
import { handleFavorApi } from './features/favorapi';
import { handleFortuneApi } from './features/fortuneapi';
import { handleFunApi } from './features/funapi';
import { handleWelcomeApi } from './features/welcomeapi';
import { handleSoupApi } from './features/soupapi';
import { isOfficialMembersDenied, OFFICIAL_MEMBERS_DENIED_HINT } from './features/membersync';
import { findKickCandidates, hasKickFilter, normalizeKickCriteria } from './features/memberkick';
import { imageMime, mediaMime } from './imageSize';
import { normalizeSuggestPrompt } from './official';

function json(res: ServerResponse, status: number, data: unknown): void {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(data));
}

/** 后台批量踢出：二次确认文字 + 单次请求上限（官方接口每批 20 人，自动分批）。 */
const KICK_CONFIRM_TEXT = '确认踢出';
const MAX_KICK_PER_RUN = 200;

function readJson(req: IncomingMessage): Promise<Record<string, any>> {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk: Buffer) => {
      raw += chunk.toString();
      // base64 媒体（5MB 原文件约 6.7MB 字符）要留够余量
      if (raw.length > 12 * 1024 * 1024) {
        reject(new Error('请求体过大'));
        req.destroy();
      }
    });
    req.on('end', () => {
      try {
        resolve(raw ? (JSON.parse(raw) as Record<string, any>) : {});
      } catch {
        reject(new Error('请求体不是合法 JSON'));
      }
    });
    req.on('error', reject);
  });
}

function mask(value: string): string {
  if (!value || value === 'DRY_RUN_APP_ID') return '(未配置)';
  return value.length <= 8 ? '***' : `${value.slice(0, 4)}***${value.slice(-4)}`;
}

function clampLimit(value: string | null, fallback: number, max: number): number {
  const parsed = Number(value ?? fallback);
  return Number.isFinite(parsed) ? Math.max(1, Math.min(max, Math.floor(parsed))) : fallback;
}

/** 群友档案「显示全部」：limit=all 返回 0（db.getMembers 不加 LIMIT），数字则放宽到 100000。 */
function memberLimit(value: string | null, fallback: number): number {
  if (value?.trim().toLowerCase() === 'all') return 0;
  return clampLimit(value, fallback, 100000);
}

function clampOffset(value: string | null): number {
  const parsed = Number(value ?? 0);
  return Number.isFinite(parsed) ? Math.max(0, Math.floor(parsed)) : 0;
}

function csvCell(value: unknown): string {
  const text = String(value ?? '');
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/** 官方群信息里群名可能叫这几个键之一，都试一遍，拿不到就是空串。 */
function extractGroupName(info: unknown): string {
  if (!info || typeof info !== 'object') return '';
  const row = info as Record<string, unknown>;
  for (const key of ['group_name', 'groupName', 'name', 'group_finger_memo', 'group_memo']) {
    const value = row[key];
    if (typeof value === 'string' && value.trim()) return value.trim().slice(0, 255);
  }
  return '';
}

function parseTags(value: string): string[] {
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

/** 公会战军令里的签到：群里 / 私聊任一场景今天签过就算。 */
async function guildWarCheckin(db: { getCheckin: (key: string) => Promise<{ last: string | null } | null> }, openid: string): Promise<boolean> {
  const today = new Date();
  const pad = (value: number): string => String(value).padStart(2, '0');
  const stamp = `${today.getFullYear()}-${pad(today.getMonth() + 1)}-${pad(today.getDate())}`;
  for (const scene of ['group', 'c2c']) {
    const row = await db.getCheckin(`${scene}:${openid}`).catch(() => null);
    if (row?.last === stamp) return true;
  }
  return false;
}

/** 网页后台自定义命令参数校验。命令名不许跟已有命令（含别名）重复。 */
const CUSTOM_NAME_RE = /^[\w\u4e00-\u9fa5-]+$/u;

/** 检查一个命令名是否合法（主命令名与别名共用）。 */
function customNameError(name: string): string | null {
  if (!name) return '命令名不能为空';
  if (name.length < 2 || name.length > 32) return '命令名要 2~32 个字符';
  if (!CUSTOM_NAME_RE.test(name)) return '命令名只能用中英文、数字、下划线、短横线';
  return null;
}

function parseCustomCommandInput(body: Record<string, any>, takenNames: string[]):
  | { ok: true; value: { name: string; aliases: string[]; reply: string; scope: 'all' | 'group'; groupOpenid: string } }
  | { ok: false; error: string } {
  const name = normalizeCommandName(body.name);
  const reply = String(body.reply ?? '');
  const nameError = customNameError(name);
  if (nameError) return { ok: false, error: nameError };
  if (takenNames.some((item) => item.toLowerCase() === name)) {
    return { ok: false, error: `/${name} 已经被已有命令占用，换一个名字` };
  }
  const aliases = parseCommandAliases(body.aliases).filter((alias) => alias !== name);
  if (aliases.length > 12) return { ok: false, error: '一条命令最多 12 个别名' };
  for (const alias of aliases) {
    const error = customNameError(alias);
    if (error) return { ok: false, error: `别名 /${alias} 不合法：${error}` };
    if (takenNames.some((item) => item.toLowerCase() === alias)) {
      return { ok: false, error: `别名 /${alias} 已经被已有命令占用，换一个` };
    }
  }
  if (!reply.trim()) return { ok: false, error: '回复内容不能为空' };
  if (reply.length > 4000) return { ok: false, error: '回复内容不能超过 4000 字' };
  const scope = body.scope === 'group' ? 'group' : 'all';
  const groupOpenid = scope === 'group' ? String(body.groupOpenid ?? '').trim() : '';
  if (scope === 'group' && !groupOpenid) return { ok: false, error: '本群命令需要填群 OpenID（群里 @机器人 发 /id）' };
  return { ok: true, value: { name, aliases, reply, scope, groupOpenid } };
}

/**
 * 别名也要避开其它自定义命令的主命令名和别名（数据库唯一键只管主命令名）。
 * excludeId 用于编辑时跳过自己。
 */
async function customCommandConflict(
  bot: QQBot, name: string, aliases: string[], excludeId = 0,
): Promise<string | null> {
  const triggers = [name, ...aliases];
  const rows = await bot.db.getCustomCommandList(500);
  for (const row of rows) {
    if (row.id === excludeId) continue;
    const taken = [row.name, ...(row.aliases ?? [])];
    const hit = triggers.find((item) => taken.includes(item));
    if (hit) return `/${hit} 已被自定义命令 /${row.name} 使用`;
  }
  return null;
}

/** MySQL 唯一键冲突翻译成人话。 */
function isDuplicateEntry(error: unknown): boolean {
  const code = (error as { code?: string } | null)?.code;
  return code === 'ER_DUP_ENTRY' || code === 'ER_DUP_KEY';
}

function daysUntil(target: string): number | null {
  const timestamp = new Date(`${target}T00:00:00+08:00`).getTime();
  if (!Number.isFinite(timestamp)) return null;
  return Math.ceil((timestamp - Date.now()) / 86_400_000);
}

function resolvePage(): string {
  const candidates = [
    path.resolve(process.cwd(), 'public', 'index.html'),
    path.resolve(__dirname, '..', 'public', 'index.html'),
  ];
  return candidates.find((file) => fs.existsSync(file)) ?? candidates[0]!;
}

/** 本机 HTTP 接口 + 网页管理后台，默认只监听 127.0.0.1。 */
export class LocalHttpServer {
  private readonly server: Server;
  private readonly log: Logger;
  private readonly pagePath = resolvePage();
  private pageCache?: string;

  constructor(
    private readonly bot: QQBot,
    logger: Logger,
  ) {
    this.log = logger.child('http');
    this.server = createServer((req, res) => {
      void this.handle(req, res);
    });
    // 群服互通：EasyBot 插件通过 WebSocket 连到 /bridge
    this.bot.mcBridgeHub?.attach(this.server);
  }

  start(): void {
    const { host, port } = this.bot.config.http;
    // listen 的失败是异步 'error' 事件，不接就会抛未捕获异常、打一屏堆栈直接崩。
    // 端口被占时给一句能照着做的提示，然后以失败码退出（不能带着半启动状态继续跑，否则可能重复响应消息）。
    this.server.on('error', (error: NodeJS.ErrnoException) => {
      if (error.code === 'EADDRINUSE') {
        this.log.error('本地 HTTP 端口已被占用，机器人退出', {
          url: `http://${host}:${port}`,
          hint: '可能已有另一个实例在跑（或上次没退干净）：先关掉它，或改 QQBOT_HTTP_PORT 换端口',
        });
      } else {
        this.log.error('本地 HTTP 服务启动失败，机器人退出', {
          url: `http://${host}:${port}`,
          error: String(error),
        });
      }
      // 留一点时间让日志写入文件，再退出
      setTimeout(() => process.exit(1), 30);
    });
    this.server.listen(port, host, () => {
      this.log.info('本地 HTTP 接口已启动', { url: `http://${host}:${port}`, ui: `http://${host}:${port}/` });
    });
  }

  stop(): void {
    this.server.close();
  }

  private renderPage(res: ServerResponse): void {
    try {
      if (!this.pageCache) this.pageCache = fs.readFileSync(this.pagePath, 'utf8');
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache' });
      res.end(this.pageCache);
    } catch (error) {
      json(res, 500, { ok: false, error: `管理页面读取失败: ${String(error)}` });
    }
  }

  private async handle(req: IncomingMessage, res: ServerResponse): Promise<void> {
    try {
      const url = new URL(req.url ?? '/', 'http://localhost');
      const method = req.method ?? 'GET';

      // 健康检查与页面本身免鉴权，其余接口统一校验。
      if (url.pathname === '/health') {
        json(res, 200, { ok: true, connected: this.bot.isConnected() });
        return;
      }
      if (method === 'GET' && (url.pathname === '/' || url.pathname === '/index.html')) {
        this.renderPage(res);
        return;
      }
      if (method === 'GET' && url.pathname === '/favicon.ico') {
        res.writeHead(204);
        res.end();
        return;
      }
      // 管理页的卡面缩略图：只允许白名单文件名，避免任意文件读取。
      if (method === 'GET' && url.pathname.startsWith('/cards/')) {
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

      // 图库媒体：QQ 服务器要来下载，所以免鉴权（只有白名单文件名能取）。
      // 不只图片：视频 / 语音 / 文件也在同一目录；视频支持 Range（浏览器里能拖进度条）。
      if (method === 'GET' && url.pathname.startsWith('/greetings/')) {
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

      // 消息记录里图片附件的本地缓存：QQ 附件链接带签名会过期，收到时已下载到 /msg-media/。
      // 免鉴权（<img> 带不了 Token），但只认白名单文件名（sha1 + 图片后缀）。
      if (method === 'GET' && url.pathname.startsWith('/msg-media/')) {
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

      // 欢迎卡配图：@机器人 卡片与新人入群欢迎共用（QQ 服务器来下载，免鉴权，只此一个固定文件名）。
      if (method === 'GET' && url.pathname === '/bot-card.png') {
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

      // 新人入群欢迎卡配图（同上，固定文件名 /welcome-card.png）。
      if (method === 'GET' && url.pathname === '/welcome-card.png') {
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

      const token = this.bot.config.http.token;
      let providedToken = req.headers['x-local-token'];
      if (typeof providedToken !== 'string' || !providedToken) {
        // 新窗口打开的媒体查看 / 下载链接带不了请求头，这几条路由允许把 token 放 query
        if (/^\/api\/(messages\/attachment|greeting\/(view|download))$/.test(url.pathname)) {
          providedToken = url.searchParams.get('token') ?? '';
        }
      }
      if (token && providedToken !== token) {
        json(res, 401, { ok: false, error: 'X-Local-Token 无效' });
        return;
      }

      if (method === 'GET' && url.pathname === '/status') {
        json(res, 200, {
          ok: true,
          connected: this.bot.isConnected(),
          uptimeMs: this.bot.uptimeMs,
          eventCount: this.bot.eventCount,
          intents: this.bot.config.intents,
          intentNames: this.bot.config.intentNames,
        });
        return;
      }

      if (method === 'GET' && url.pathname === '/api/overview') {
        const counts = await this.bot.db.counts();
        const config = this.bot.config;
        json(res, 200, {
          ok: true,
          connected: this.bot.isConnected(),
          uptimeMs: this.bot.uptimeMs,
          eventCount: this.bot.eventCount,
          commandCount: this.bot.router.list().length,
          checkinCount: counts.checkins ?? 0,
          countdownCount: counts.countdowns ?? 0,
          messageCount: counts.messages ?? 0,
          memberCount: counts.members ?? 0,
          eventCountDb: counts.events ?? 0,
          logCount: counts.logs ?? 0,
          usageCount: counts.command_usage ?? 0,
          mcBindingCount: counts.mc_bindings ?? 0,
          mcQuotaCount: counts.mc_quota ?? 0,
          pluginCount: this.bot.plugins.length,
          config: {
            appId: mask(config.appId),
            apiBase: config.apiBase,
            httpHost: config.http.host,
            httpPort: config.http.port,
            transport: config.webhook.enabled ? 'webhook' : 'websocket',
            webhook: config.webhook.enabled
              ? `${config.webhook.host}:${config.webhook.port}${config.webhook.path}`
              : 'disabled',
            authEnabled: Boolean(config.http.token),
            intents: config.intents,
            intentNames: config.intentNames,
            shard: config.shard,
            commandPrefix: config.commandPrefix,
            logLevel: config.logLevel,
            dataFile: config.dataFile,
            db: {
              enabled: config.db.enabled,
              host: config.db.host,
              port: config.db.port,
              database: config.db.database,
              tablePrefix: config.db.tablePrefix,
            },
            mc: {
              defaultJava: config.mc.defaultJava,
              defaultBedrock: config.mc.defaultBedrock,
            },
            allowedGroups: [...config.allowedGroups],
            adminUsers: [...config.adminUsers],
            welcomeEnabled: config.welcomeEnabled,
            dryRun: config.dryRun,
          },
        });
        return;
      }

      if (method === 'GET' && url.pathname === '/api/mutes') {
        const group = url.searchParams.get('group')?.trim() ?? '';
        const limit = clampLimit(url.searchParams.get('limit'), 100, 500);
        const now = Date.now();
        const nowText = formatDateTime(now);
        const [active, history] = await Promise.all([
          this.bot.db.getActiveMutes(nowText, group, limit),
          this.bot.db.getMuteHistory(group, 50),
        ]);
        json(res, 200, { ok: true, now, active, history });
        return;
      }

      if (method === 'POST' && url.pathname === '/api/mutes/mute') {
        const body = await readJson(req);
        const memberOpenid = String(body.memberOpenid ?? '').trim();
        if (!memberOpenid) {
          json(res, 400, { ok: false, error: '缺少 memberOpenid' });
          return;
        }
        const groupOpenid = String(body.groupOpenid ?? '').trim()
          || await this.bot.db.getMemberGroup(memberOpenid);
        if (!groupOpenid) {
          json(res, 400, { ok: false, error: '找不到这位群友所在的群（他还没在群里发过言）' });
          return;
        }
        const parsed = body.duration !== undefined
          ? parseMuteDuration(String(body.duration))
          : clampMuteSeconds(Math.floor(Number(body.seconds) || DEFAULT_MUTE_SECONDS));
        if (parsed === null) {
          json(res, 400, {
            ok: false,
            error: `时长要在 1 秒 ~ ${Math.floor(MAX_MUTE_SECONDS / 86400)} 天之间（QQ 官方单次最长 30 天），` +
              '支持 1s / 30s / 10m / 2h / 1d / 30d',
          });
          return;
        }
        const memberName = String(body.memberName ?? '').slice(0, 100);
        const reason = String(body.reason ?? '').slice(0, 100);
        const expireMs = Date.now() + parsed * 1000;
        try {
          await this.bot.api.setGroupMemberMute(groupOpenid, [{
            op: 'add',
            member_openid: memberOpenid,
            mute_expire_at: new Date(expireMs).toISOString(),
          }]);
        } catch (error) {
          json(res, 502, {
            ok: false,
            error: `禁言失败：${describeMuteError(error)}` +
              '（机器人需是群管理员；群主/管理员能不能被禁言由 QQ 群权限决定）',
          });
          return;
        }
        await this.bot.db.insertMute({
          groupOpenid,
          memberOpenid,
          memberName,
          action: 'mute',
          seconds: parsed,
          reason,
          operatorOpenid: 'web',
          operatorName: '网页后台',
          expireAt: formatDateTime(expireMs),
        });
        json(res, 200, {
          ok: true,
          mute: { memberOpenid, memberName, groupOpenid, seconds: parsed, reason, expireAt: formatDateTime(expireMs) },
        });
        return;
      }

      if (method === 'POST' && url.pathname === '/api/mutes/unmute') {
        const body = await readJson(req);
        const memberOpenid = String(body.memberOpenid ?? '').trim();
        if (!memberOpenid) {
          json(res, 400, { ok: false, error: '缺少 memberOpenid' });
          return;
        }
        const groupOpenid = String(body.groupOpenid ?? '').trim()
          || await this.bot.db.getMemberGroup(memberOpenid);
        if (!groupOpenid) {
          json(res, 400, { ok: false, error: '找不到这位群友所在的群' });
          return;
        }
        try {
          await this.bot.api.setGroupMemberMute(groupOpenid, [{
            op: 'del',
            member_openid: memberOpenid,
            mute_expire_at: '',
          }]);
        } catch (error) {
          json(res, 502, {
            ok: false,
            error: `解禁失败：${error instanceof Error ? error.message : String(error)}`,
          });
          return;
        }
        const revoked = await this.bot.db.revokeMutes(groupOpenid, memberOpenid);
        await this.bot.db.insertMute({
          groupOpenid,
          memberOpenid,
          memberName: String(body.memberName ?? '').slice(0, 100),
          action: 'unmute',
          operatorOpenid: 'web',
          operatorName: '网页后台',
        });
        json(res, 200, { ok: true, revoked });
        return;
      }

      if (method === 'GET' && url.pathname === '/api/settings') {
        const settings = this.bot.settings;
        json(res, 200, {
          ok: true,
          settings: this.redactSettings(settings.get()),
          defaults: this.redactSettings(settings.defaults),
          updatedAt: settings.updatedAt,
          customized: settings.customized,
          persisted: settings.persisted,
        });
        return;
      }

      if (method === 'POST' && url.pathname === '/api/settings') {
        const body = await readJson(req);
        const result = await this.bot.settings.update(body);
        if (!result.ok) {
          json(res, 400, { ok: false, error: result.errors.join('；'), errors: result.errors });
          return;
        }
        json(res, 200, {
          ok: true,
          settings: this.redactSettings(result.value),
          updatedAt: this.bot.settings.updatedAt,
          persisted: this.bot.settings.persisted,
        });
        return;
      }

      if (method === 'POST' && url.pathname === '/api/settings/reset') {
        const value = await this.bot.settings.reset();
        json(res, 200, {
          ok: true,
          settings: this.redactSettings(value),
          updatedAt: this.bot.settings.updatedAt,
          persisted: this.bot.settings.persisted,
        });
        return;
      }

      // 用当前保存的配置发一次最小请求，确认地址/Key/模型能通（不落库、不改设置）
      if (method === 'POST' && url.pathname === '/api/settings/ai/test') {
        const ai = this.bot.settings.get().ai;
        if (!ai.apiKey) {
          json(res, 400, { ok: false, error: '还没有配置 API Key' });
          return;
        }
        try {
          const reply = await chatCompletion(
            { ai: { ...ai, timeoutMs: Math.min(ai.timeoutMs, 15_000) } },
            [{ role: 'user', content: '只回复两个字：在的' }],
          );
          json(res, 200, { ok: true, reply: reply.slice(0, 200), model: ai.model, baseUrl: ai.baseUrl });
        } catch (error) {
          json(res, 502, {
            ok: false,
            error: String(error instanceof Error ? error.message : error),
            model: ai.model,
            baseUrl: ai.baseUrl,
          });
        }
        return;
      }

      // 自定义命令：群里发 /名字 回网页配好的内容（不抢已有命令）
      if (method === 'GET' && url.pathname === '/api/custom-commands') {
        const keyword = url.searchParams.get('keyword')?.trim().toLowerCase() ?? '';
        const scope = url.searchParams.get('scope')?.trim() ?? '';
        let rows = await this.bot.db.getCustomCommandList(500);
        if (scope === 'all' || scope === 'group') rows = rows.filter((row) => row.scope === scope);
        if (keyword) {
          rows = rows.filter((row) =>
            row.name.toLowerCase().includes(keyword)
            || (row.aliases ?? []).some((alias) => alias.toLowerCase().includes(keyword))
            || row.reply.toLowerCase().includes(keyword));
        }
        json(res, 200, { ok: true, commands: rows, takenNames: this.bot.router.allNames() });
        return;
      }

      if (method === 'POST' && url.pathname === '/api/custom-commands') {
        const parsed = parseCustomCommandInput(await readJson(req), this.bot.router.allNames());
        if (!parsed.ok) {
          json(res, 400, { ok: false, error: parsed.error });
          return;
        }
        try {
          const conflict = await customCommandConflict(
            this.bot, parsed.value.name, parsed.value.aliases,
          );
          if (conflict) {
            json(res, 400, { ok: false, error: conflict });
            return;
          }
          const row = await this.bot.db.addCustomCommand(
            parsed.value.name, parsed.value.reply, parsed.value.scope,
            parsed.value.groupOpenid, parsed.value.aliases,
          );
          invalidateCustomCommands();
          json(res, 200, { ok: true, command: row });
        } catch (error) {
          json(res, isDuplicateEntry(error) ? 400 : 500, {
            ok: false,
            error: isDuplicateEntry(error) ? `/${parsed.value.name} 已经存在了` : String(error),
          });
        }
        return;
      }

      if (method === 'POST' && url.pathname === '/api/custom-commands/update') {
        const body = await readJson(req);
        const id = Number(body.id);
        if (!Number.isInteger(id) || id <= 0) {
          json(res, 400, { ok: false, error: '命令 id 不合法' });
          return;
        }
        const parsed = parseCustomCommandInput(body, this.bot.router.allNames());
        if (!parsed.ok) {
          json(res, 400, { ok: false, error: parsed.error });
          return;
        }
        try {
          const conflict = await customCommandConflict(
            this.bot, parsed.value.name, parsed.value.aliases, id,
          );
          if (conflict) {
            json(res, 400, { ok: false, error: conflict });
            return;
          }
          const changed = await this.bot.db.updateCustomCommand(id, parsed.value);
          invalidateCustomCommands();
          if (changed === 0) {
            json(res, 404, { ok: false, error: `没找到命令 ${id}` });
            return;
          }
          json(res, 200, { ok: true, changed });
        } catch (error) {
          json(res, isDuplicateEntry(error) ? 400 : 500, {
            ok: false,
            error: isDuplicateEntry(error) ? `/${parsed.value.name} 已经存在了` : String(error),
          });
        }
        return;
      }

      if (method === 'POST' && url.pathname === '/api/custom-commands/toggle') {
        const body = await readJson(req);
        const id = Number(body.id);
        if (!Number.isInteger(id) || id <= 0 || body.enabled === undefined) {
          json(res, 400, { ok: false, error: '需要 id 与 enabled' });
          return;
        }
        const enabled = body.enabled === true || body.enabled === 1 || body.enabled === '1';
        const changed = await this.bot.db.setCustomCommandEnabled(id, enabled);
        invalidateCustomCommands();
        if (changed === 0) {
          json(res, 404, { ok: false, error: `没找到命令 ${id}` });
          return;
        }
        json(res, 200, { ok: true, changed, enabled });
        return;
      }

      if (method === 'POST' && url.pathname === '/api/custom-commands/delete') {
        const body = await readJson(req);
        const id = Number(body.id);
        if (!Number.isInteger(id) || id <= 0) {
          json(res, 400, { ok: false, error: '命令 id 不合法' });
          return;
        }
        const removed = await this.bot.db.deleteCustomCommand(id);
        invalidateCustomCommands();
        json(res, 200, { ok: true, removed });
        return;
      }

      if (method === 'POST' && url.pathname === '/api/command') {
        const body = await readJson(req);
        const input = String(body.input ?? '').trim();
        if (!input) {
          json(res, 400, { ok: false, error: '命令不能为空' });
          return;
        }
        const scene = body.scene === 'c2c' ? 'c2c' : 'group';
        let targetOpenid = String(body.targetOpenid ?? '').trim();
        if (!targetOpenid) targetOpenid = await pickConsoleTarget(this.bot, scene);
        const result = await runConsoleCommand(this.bot, input, {
          scene,
          targetOpenid,
          userOpenid: String(body.userOpenid ?? '').trim() || 'web-console',
          userName: String(body.userName ?? '').trim() || '网页控制台',
        });
        json(res, 200, { ...result, scene, targetOpenid });
        return;
      }

      if (method === 'GET' && url.pathname === '/api/commands') {
        json(res, 200, {
          ok: true,
          commands: this.bot.router.list().map((command) => ({
            name: command.name,
            aliases: command.aliases ?? [],
            description: command.description,
            adminOnly: Boolean(command.adminOnly),
            cooldownMs: command.cooldownMs ?? 1000,
          })),
        });
        return;
      }

      if (method === 'GET' && url.pathname === '/api/logs') {
        const level = url.searchParams.get('level')?.toLowerCase() ?? '';
        const limit = clampLimit(url.searchParams.get('limit'), 200, 500);
        const offset = clampOffset(url.searchParams.get('offset'));
        const keyword = url.searchParams.get('keyword')?.trim() || undefined;
        const from = url.searchParams.get('from')?.trim() || undefined;
        const to = url.searchParams.get('to')?.trim() || undefined;
        if (this.bot.config.db.enabled) {
          const page = await this.bot.db.queryLogs({ level: level || undefined, keyword, from, to, limit, offset });
          json(res, 200, { ok: true, total: page.total, entries: page.rows, limit, offset });
        } else {
          let entries: LogEntry[] = this.bot.logger?.entries ?? [];
          if (level) entries = entries.filter((entry) => entry.level === level);
          if (keyword) {
            const needle = keyword.toLowerCase();
            entries = entries.filter((entry) =>
              entry.message.toLowerCase().includes(needle)
              || entry.scope.toLowerCase().includes(needle)
              || JSON.stringify(entry.fields ?? {}).toLowerCase().includes(needle));
          }
          if (from) {
            const limitFrom = new Date(from.replace(' ', 'T'));
            if (!Number.isNaN(limitFrom.getTime())) {
              entries = entries.filter((entry) => new Date(entry.time) >= limitFrom);
            }
          }
          if (to) {
            const limitTo = new Date((to.length === 10 ? `${to}T23:59:59` : to).replace(' ', 'T'));
            if (!Number.isNaN(limitTo.getTime())) {
              entries = entries.filter((entry) => new Date(entry.time) <= limitTo);
            }
          }
          const total = entries.length;
          const end = Math.max(0, total - offset);
          const start = Math.max(0, end - limit);
          json(res, 200, { ok: true, total, entries: entries.slice(start, end), limit, offset });
        }
        return;
      }

      if (method === 'DELETE' && url.pathname === '/api/logs') {
        await this.bot.db.clearLogs();
        this.bot.logger?.clearHistory();
        json(res, 200, { ok: true });
        return;
      }

      if (method === 'GET' && url.pathname === '/api/data') {
        const checkins = await this.bot.db.getCheckins();
        const countdowns = (await this.bot.db.getCountdowns())
          .map((item) => ({ ...item, days: daysUntil(item.target) }));
        json(res, 200, { ok: true, checkins, countdowns });
        return;
      }

      if (method === 'GET' && url.pathname === '/api/messages') {
        const limit = clampLimit(url.searchParams.get('limit'), 100, 500);
        const offset = clampOffset(url.searchParams.get('offset'));
        const page = await this.bot.db.queryMessages({
          scene: url.searchParams.get('scene')?.trim() || undefined,
          userOpenid: url.searchParams.get('user')?.trim() || undefined,
          keyword: url.searchParams.get('keyword')?.trim() || undefined,
          from: url.searchParams.get('from')?.trim() || undefined,
          to: url.searchParams.get('to')?.trim() || undefined,
          since: url.searchParams.get('since')?.trim() || undefined,
          limit,
          offset,
        });
        json(res, 200, { ok: true, total: page.total, messages: page.rows, limit, offset });
        return;
      }

      // 消息图片附件补缓存：页面发现裂图（同一张图链接过期）时调，后端下载存本地后返回 /msg-media/ 路径
      if (method === 'POST' && url.pathname === '/api/messages/media/cache') {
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

      // 消息附件的查看 / 下载代理：QQ 的附件链接直接点会变成下载、文件名是 download 还没后缀。
      // 这里用自己的路由流式转发：mode=view 新窗口内联看（视频能播），mode=download 下载且用原名（带后缀）。
      if (method === 'GET' && url.pathname === '/api/messages/attachment') {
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

      // 图库条目的查看 / 下载：本地缓存过的读盘，链接型的代理 QQ 链接（带正确文件名 + 类型）
      if (method === 'GET' && (url.pathname === '/api/greeting/view' || url.pathname === '/api/greeting/download')) {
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

      if (method === 'GET' && url.pathname === '/api/events') {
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

      if (method === 'GET' && url.pathname === '/api/gacha/logs') {
        const limit = clampLimit(url.searchParams.get('limit'), 50, 200);
        const offset = Math.max(0, Math.floor(Number(url.searchParams.get('offset')) || 0));
        const userOpenid = url.searchParams.get('user')?.trim() || undefined;
        const raw = url.searchParams.get('rarity')?.trim().toUpperCase() ?? '';
        const rarity = ['N', 'R', 'SR', 'SSR'].includes(raw) ? raw : undefined;
        json(res, 200, { ok: true, logs: await this.bot.db.getGachaLogs({ userOpenid, rarity, limit, offset }) });
        return;
      }

      if (method === 'GET' && url.pathname === '/api/ai/logs') {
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

      if (method === 'POST' && url.pathname === '/api/ai/logs/clear') {
        const body = await readJson(req);
        const before = typeof body.before === 'string' ? body.before : '';
        const deleted = await this.bot.db.clearAiLogs(before || undefined);
        json(res, 200, { ok: true, deleted });
        return;
      }

      if (method === 'GET' && url.pathname === '/api/gacha/stats') {
        json(res, 200, { ok: true, stats: await this.bot.db.getGachaStats() });
        return;
      }

      if (method === 'GET' && url.pathname === '/api/gacha/cards') {
        const user = url.searchParams.get('user')?.trim() || '';
        if (!user) {
          json(res, 200, { ok: true, cards: GACHA_CARDS });
          return;
        }
        const stats = await this.bot.db.getGachaMemberStats(user);
        json(res, 200, { ok: true, cards: GACHA_CARDS, stats });
        return;
      }

      if (method === 'GET' && url.pathname === '/api/members') {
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

      // 全库群友状态统计（不受筛选影响）：档案总数 / 在群 / 已退群 / 只在私聊
      if (method === 'GET' && url.pathname === '/api/members/stats') {
        json(res, 200, { ok: true, stats: await this.bot.db.getMemberStatusStats() });
        return;
      }

      // 群目录：机器人见过的群 + 名字 + 本地建档人数，筛选下拉用
      if (method === 'GET' && url.pathname === '/api/groups') {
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

      // 拉一次官方群信息，把群名刷新进本地库（拿不到名字就保持原样，不报错）
      if (method === 'POST' && url.pathname === '/api/groups/refresh') {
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

      // 20261211：查询群公告列表（公告 + 入群须知，游标分页；官方 11253 = 需白名单）
      if (method === 'GET' && url.pathname === '/api/groups/announces') {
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

      // 20261211：群资料 + 机器人状态（含 owner_openid / union_group_openid / admin_permissions）
      if (method === 'GET' && url.pathname === '/api/groups/state') {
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

      // 20261116：获取用户基本信息（40184001 = 无好友关系）
      if (method === 'GET' && url.pathname === '/api/users/info') {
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

      // 公共选群友组件：数据源就是群友档案（群昵称 / QQ 名字 / 游戏角色 / 群名 / OpenID）
      // group 传群 OpenID 只看那个群的人；scene=c2c 只看私聊过的；
      // status 默认 active（排除已退群），all 看全部，left 只看已退群；offset 用于「加载更多」
      if (method === 'GET' && url.pathname === '/api/members/search') {
        const q = url.searchParams.get('q')?.trim() ?? '';
        const limit = clampLimit(url.searchParams.get('limit'), 20, 100);
        const offset = Math.max(0, Number(url.searchParams.get('offset') ?? '0') || 0);
        const group = url.searchParams.get('group')?.trim() ?? '';
        const scene = url.searchParams.get('scene') ?? '';
        const status = url.searchParams.get('status') ?? '';
        const filter = { group, scene, status };
        const [members, total] = await Promise.all([
          this.bot.db.searchMemberPicks(q, limit, filter, offset),
          this.bot.db.countMemberPicks(q, filter),
        ]);
        json(res, 200, { ok: true, members, total, offset, hasMore: offset + members.length < total });
        return;
      }

      // 把官方群成员名单和本地档案对齐：新人补档、官方没有的人标记成「已退群」
      // 传 groupOpenid 同步单个群；传 allGroups 同步全部群；都不传就取最近说话的群
      if (method === 'POST' && url.pathname === '/api/members/sync') {
        const body = await readJson(req);
        const allGroups = body.allGroups === true;
        const requested = String(body.groupOpenid ?? '').trim();
        let targets: string[] = [];
        if (allGroups) {
          targets = (await this.bot.db.getGroups()).map((item) => item.groupOpenid).slice(0, 20);
        } else {
          const groupOpenid = requested || await this.bot.db.getLatestGroupOpenid();
          if (groupOpenid) targets = [groupOpenid];
        }
        if (targets.length === 0) {
          json(res, 400, { ok: false, error: '找不到群 OpenID：先在群里正常聊一句，或手动传 groupOpenid' });
          return;
        }

        let fetched = 0;
        let added = 0;
        let left = 0;
        const failed: Array<{ groupOpenid: string; error: string }> = [];
        for (const groupOpenid of targets) {
          try {
            // force：后台点了按钮就真拉一次，不走 5 分钟节流
            const result = await this.bot.syncRoster(groupOpenid, true);
            fetched += result.fetched;
            added += result.added;
            left += result.left;
            // 顺手记一下群名，筛选下拉里能显示人话（拿不到不影响同步结果）
            try {
              const name = extractGroupName(await this.bot.api.getGroupInfo(groupOpenid));
              if (name) await this.bot.db.saveGroupName(groupOpenid, name);
            } catch {
              // 群名拿不到就算了，界面用尾号兜底
            }
          } catch (error) {
            failed.push({
              groupOpenid,
              error: error instanceof Error ? error.message : String(error),
            });
          }
        }
        if (failed.length === targets.length) {
          const denied = failed.every((item) => isOfficialMembersDenied(item.error));
          json(res, 502, {
            ok: false,
            error: denied
              ? `官方接口拉取失败：${failed[0]?.error ?? '未知错误'}。${OFFICIAL_MEMBERS_DENIED_HINT}`
              : `官方接口拉取失败：${failed[0]?.error ?? '未知错误'}`,
            permissionDenied: denied,
            fetched,
            added,
            left,
            failed,
          });
          return;
        }
        json(res, 200, {
          ok: true,
          fetched,
          added,
          left,
          groups: targets.length,
          groupOpenid: targets.length === 1 ? targets[0] : '',
          failed,
        });
        return;
      }

      // 群友档案 · 批量踢出：按维度筛候选人（最后发言 / 最近活跃 / 入群时间 / 发言 / 积分 / MC 上线 / 活动报名）
      if (method === 'POST' && url.pathname === '/api/members/kick/candidates') {
        const body = await readJson(req);
        const groupOpenid = String(body.groupOpenid ?? '').trim();
        if (!groupOpenid) {
          json(res, 400, { ok: false, error: '先选要踢人的群（groupOpenid）' });
          return;
        }
        try {
          const rawCriteria = body.criteria && typeof body.criteria === 'object' ? body.criteria : body;
          const criteria = normalizeKickCriteria(rawCriteria);
          const result = await findKickCandidates(this.bot.db, this.bot.plan, groupOpenid, criteria);
          const kickPassword = this.bot.settings?.get?.().memberAdmin?.kickPassword ?? '';
          json(res, 200, {
            ok: true,
            groupOpenid,
            ...result,
            filterApplied: hasKickFilter(criteria),
            confirmText: KICK_CONFIRM_TEXT,
            passwordRequired: Boolean(kickPassword),
            officialBatchSize: 20,
            maxPerRun: MAX_KICK_PER_RUN,
          });
        } catch (error) {
          json(res, 500, { ok: false, error: error instanceof Error ? error.message : String(error) });
        }
        return;
      }

      // 群友档案 · 批量踢出：勾选的人逐个走官方 batch_remove_members（每批 ≤20），成功标「已被踢出」
      if (method === 'POST' && url.pathname === '/api/members/kick') {
        const body = await readJson(req);
        const groupOpenid = String(body.groupOpenid ?? '').trim();
        if (!groupOpenid) {
          json(res, 400, { ok: false, error: '缺少群 groupOpenid' });
          return;
        }
        const openids = [...new Set((Array.isArray(body.openids) ? body.openids : [])
          .map((id: unknown) => String(id ?? '').trim()).filter(Boolean))];
        if (openids.length === 0) {
          json(res, 400, { ok: false, error: '没有选中任何群友' });
          return;
        }
        if (openids.length > MAX_KICK_PER_RUN) {
          json(res, 400, { ok: false, error: `一次最多踢 ${MAX_KICK_PER_RUN} 人，当前选了 ${openids.length} 人` });
          return;
        }
        if (String(body.confirm ?? '').trim() !== KICK_CONFIRM_TEXT) {
          json(res, 400, { ok: false, error: `需要二次确认：confirm 必须填「${KICK_CONFIRM_TEXT}」` });
          return;
        }
        const kickPassword = String(this.bot.settings?.get?.().memberAdmin?.kickPassword ?? '');
        if (kickPassword && String(body.password ?? '') !== kickPassword) {
          json(res, 403, { ok: false, error: '踢出确认密码不正确（在「群友档案 → 批量踢出」里设置 / 修改）' });
          return;
        }
        try {
          const result = await this.bot.kickGroupMembers(groupOpenid, openids, '后台批量踢出');
          json(res, 200, { ok: true, ...result, requested: openids.length });
        } catch (error) {
          json(res, 502, { ok: false, error: error instanceof Error ? error.message : String(error) });
        }
        return;
      }

      // Q 群管家（qun.qq.com）直连拉取：贴一次浏览器 Cookie，按群号分页拿全员，然后并进档案
      if (method === 'POST' && url.pathname === '/api/members/qun/pull') {
        const body = await readJson(req);
        const groupOpenid = String(body.groupOpenid ?? '').trim();
        if (!groupOpenid) {
          json(res, 400, { ok: false, error: '先选一个群（groupOpenid）' });
          return;
        }
        const parsed = parseCookieInput(String(body.cookie ?? ''));
        const curlText = typeof body.curl === 'string' ? body.curl.trim() : '';
        const curlReady = curlText ? Boolean(parseCurl(curlText)) : false;
        if (!curlReady && !parsed.cookie) {
          json(res, 400, { ok: false, error: '先把 qun.qq.com 的 Cookie 贴上（浏览器登录后 F12 → Network → 任一 qun.qq.com 请求 → 复制 Cookie 整行）；也可以直接粘一段 cURL' });
          return;
        }
        if (!curlReady && !parsed.skey) {
          json(res, 400, {
            ok: false,
            error: `Cookie 里没找到 skey${parsed.uin ? `（识别到 uin=${parsed.uin}）` : ''}：要复制整行，别只复制 uin 那一小段`,
          });
          return;
        }
        const groupCode = String(body.groupCode ?? '').trim();
        try {
          const pulled = await fetchQunMembers({
            groupCode: groupCode || (await this.bot.db.getGroups())
              .find((item) => item.groupOpenid === groupOpenid)?.groupCode || '',
            cookie: parsed.cookie,
            pageSize: Number(body.pageSize ?? PAGE_SIZE) || PAGE_SIZE,
            max: Number(body.max ?? 5000) || 5000,
            bkn: body.bkn,
            curl: curlText,
          });
          // 只有真拉到完整名单时才允许对账标退群，避免半截名单把整群人误标
          const complete = pulled.members.length >= pulled.total;
          const result = await this.bot.db.importQunMembers({
            groupOpenid,
            groupCode: pulled.groupCode,
            rows: pulled.members,
            dryRun: body.dryRun === true,
            markLeft: body.markLeft === true && complete,
          });
          json(res, 200, {
            ok: true,
            pulled: pulled.total,
            members: pulled.members.length,
            complete,
            uin: parsed.uin,
            groupCode: pulled.groupCode,
            warning: parsed.missing.includes('uin') ? 'Cookie 里没抽到 uin，如果接口报 ec=1000，换个请求重抄一次整行' : '',
            debug: pulled.debug,
            result,
          });
        } catch (error) {
          json(res, 502, {
            ok: false,
            error: error instanceof Error ? error.message : String(error),
            debug: (error as { debug?: string }).debug || '',
          });
        }
        return;
      }

      // 只检查登录态：拉 1 页 41 个，确认 Cookie 还能用、群号对不对，不写库
      if (method === 'POST' && url.pathname === '/api/members/qun/probe') {
        const body = await readJson(req);
        const parsed = parseCookieInput(String(body.cookie ?? ''));
        const curlText = typeof body.curl === 'string' ? body.curl.trim() : '';
        const curlReady = curlText ? Boolean(parseCurl(curlText)) : false;
        if (!curlReady && !parsed.skey) {
          json(res, 400, { ok: false, error: 'Cookie 里没找到 skey，先复制 qun.qq.com 的 Cookie 整行；也可以直接粘一段 cURL' });
          return;
        }
        const groupOpenid = String(body.groupOpenid ?? '').trim();
        const groupCode = String(body.groupCode ?? '').trim() ||
          (groupOpenid ? (await this.bot.db.getGroups()).find((item) => item.groupOpenid === groupOpenid)?.groupCode || '' : '');
        try {
          const pulled = await fetchQunMembers({
            groupCode,
            cookie: parsed.cookie,
            pageSize: PAGE_SIZE,
            max: PAGE_SIZE,
            bkn: body.bkn,
            curl: curlText,
          });
          const sample = pulled.members.slice(0, 3).map((member) => ({
            uin: member.uin,
            label: member.card || member.nickname || member.uin,
            role: member.role,
          }));
          json(res, 200, {
            ok: true,
            uin: parsed.uin,
            groupCode: pulled.groupCode,
            total: pulled.total,
            sample,
            debug: pulled.debug,
            hint: pulled.total === 0
              ? '接口说这个群 0 人：要么群号不是这个群，要么当前登录的 QQ 不是群主 / 管理员（普通成员看不到成员列表），要么这个群是新版「QQ 群」用另一套接口'
              : '',
          });
        } catch (error) {
          json(res, 502, {
            ok: false,
            error: error instanceof Error ? error.message : String(error),
            debug: (error as { debug?: string }).debug || '',
          });
        }
        return;
      }

      // Q 群管家名单粘贴导入：JSON / CSV / TSV 都认，不需要 Cookie
      if (method === 'POST' && url.pathname === '/api/members/qun/import') {
        const body = await readJson(req);
        const groupOpenid = String(body.groupOpenid ?? '').trim();
        if (!groupOpenid) {
          json(res, 400, { ok: false, error: '先选一个群（groupOpenid）' });
          return;
        }
        const text = String(body.text ?? '');
        const rows = parseQunText(text);
        if (!rows.length) {
          json(res, 400, {
            ok: false,
            error: '没解析出成员：贴 JSON 数组，或每行「QQ号,群名片,昵称,身份,入群时间,最后发言」（Tab 分隔也行）',
          });
          return;
        }
        const result = await this.bot.db.importQunMembers({
          groupOpenid,
          groupCode: String(body.groupCode ?? '').trim(),
          rows,
          dryRun: body.dryRun === true,
          markLeft: body.markLeft === true,
        });
        json(res, 200, { ok: true, parsed: rows.length, result });
        return;
      }

      if (method === 'GET' && url.pathname === '/api/member/detail') {
        const openid = url.searchParams.get('openid')?.trim() ?? '';
        if (!openid) {
          json(res, 400, { ok: false, error: '缺少 openid' });
          return;
        }
        const scene = url.searchParams.get('scene') === 'c2c' ? 'c2c' : 'group';
        // 从某个群的筛选里点进来的，禁言就针对那个群，不要用「最近说话的群」
        const wantedGroup = url.searchParams.get('group')?.trim() ?? '';
        const [detail, mute, lastGroup] = await Promise.all([
          this.bot.db.getMemberDetail(openid, scene),
          this.bot.db.getActiveMuteOf(openid, formatDateTime(Date.now())),
          this.bot.db.getMemberGroup(openid),
        ]);
        json(res, 200, { ok: true, detail, mute, groupOpenid: wantedGroup || lastGroup });
        return;
      }

      if (method === 'POST' && url.pathname === '/api/member/profile') {
        const body = await readJson(req);
        const openid = String(body.openid ?? '').trim();
        const scene = body.scene === 'c2c' ? 'c2c' : 'group';
        if (!openid) {
          json(res, 400, { ok: false, error: '缺少 openid' });
          return;
        }
        const tags = Array.isArray(body.tags)
          ? body.tags.map((tag: unknown) => String(tag))
          : typeof body.tags === 'string'
            ? String(body.tags).split(/[,，\s]+/).filter(Boolean)
            : undefined;
        const profile = await this.bot.db.saveMemberProfile(openid, scene, {
          note: body.note === undefined ? undefined : String(body.note),
          tags,
          favorite: body.favorite === true || body.favorite === 1 || body.favorite === '1',
        });
        json(res, 200, { ok: true, profile });
        return;
      }

      if (method === 'GET' && url.pathname === '/api/member/export.csv') {
        const members = await this.bot.db.getMembers(0, 'messages');
        const header = ['群昵称', 'QQ号', 'QQ名字', '场景', '所在群', '群数', '在群数', '已退群数', '状态', '消息数', '签到积分', '连续签到', 'MC绑定数', '命令数', '违规数', '首次出现', '最近出现', '备注', '标签', '收藏'];
        const lines = [header.join(',')];
        for (const member of members) {
          lines.push([
            member.groupName, member.qqUin, member.c2cName, member.scene,
            (member.groupList
              ? String(member.groupList).split('|').filter(Boolean)
                .map((item) => (item[0] === '-' ? `${item.slice(1)}（已退）` : item[0] === 'x' ? `${item.slice(1)}（已被踢）` : item.slice(1)))
              : String(member.groupNames || '').split('|').filter(Boolean)
            ).join(' / '),
            member.groupCount ?? 0,
            member.activeGroups ?? 0,
            member.leftGroups ?? 0,
            (member.activeGroups ?? 0) > 0 ? '在群' : (member.groupCount ?? 0) > 0 ? '已退群' : '仅私聊',
            member.messageCount, member.points,
            member.streak, member.bindingCount, member.commandCount, member.violationCount,
            member.firstSeen, member.lastSeen, member.note,
            parseTags(member.tagsJson).join('|'), member.favorite ? '是' : '否',
          ].map(csvCell).join(','));
        }
        res.writeHead(200, {
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': 'attachment; filename="qqbot-members.csv"',
          'Cache-Control': 'no-store',
        });
        res.end(`\uFEFF${lines.join('\r\n')}\r\n`);
        return;
      }

      // 公会面板：列表带会长名 / 待审批数 / 公告数，详情一次给齐成员、公告历史和待审批。
      if (method === 'GET' && url.pathname === '/api/guilds') {
        const sort: 'members' | 'contribution' = url.searchParams.get('sort') === 'contribution'
          ? 'contribution' : 'members';
        const limit = clampLimit(url.searchParams.get('limit'), 100, 500);
        const rows = await this.bot.db.listGuilds(limit, 0, sort);
        const guilds = await Promise.all(rows.map(async (guild) => {
          const [owner, pending, announcements] = await Promise.all([
            this.bot.db.getMember(guild.ownerOpenid, 'group'),
            this.bot.db.countGuildRequests(guild.id),
            this.bot.db.countGuildAnnouncements(guild.id),
          ]);
          return {
            ...guild,
            ownerName: owner?.groupName || owner?.name || '',
            pending,
            announcementCount: announcements,
          };
        }));
        const counts = await this.bot.db.counts();
        const liveWars = await this.bot.db.countLiveGuildWars();
        json(res, 200, {
          ok: true,
          guilds,
          totals: {
            guilds: guilds.length,
            members: guilds.reduce((sum, guild) => sum + guild.memberCount, 0),
            contribution: guilds.reduce((sum, guild) => sum + guild.contribution, 0),
            announcements: counts.guild_announcements ?? 0,
            wars: counts.guild_wars ?? 0,
            liveWars,
          },
        });
        return;
      }

      if (method === 'GET' && url.pathname === '/api/guild/detail') {
        const id = Number(url.searchParams.get('id'));
        if (!Number.isInteger(id) || id <= 0) {
          json(res, 400, { ok: false, error: 'id 必须是正整数' });
          return;
        }
        const guild = await this.bot.db.getGuildById(id);
        if (!guild) {
          json(res, 404, { ok: false, error: '没有这个公会' });
          return;
        }
        const [owner, members, announcements, requests] = await Promise.all([
          this.bot.db.getMember(guild.ownerOpenid, 'group'),
          this.bot.db.listGuildMembers(guild.id, 200),
          this.bot.db.listGuildAnnouncements(guild.id, 50, 0),
          this.bot.db.listGuildRequests(guild.id, 50),
        ]);
        const games = await this.bot.db.getGuildPlayerNames(members.map((member) => member.openid));
        json(res, 200, {
          ok: true,
          guild,
          ownerName: owner?.groupName || owner?.name || '',
          members: members.map((member) => ({ ...member, gameName: games.get(member.openid) || '' })),
          announcements,
          requests,
        });
        return;
      }

      if (method === 'POST' && url.pathname === '/api/guild/update') {
        const body = await readJson(req);
        const id = Number(body.id);
        if (!Number.isInteger(id) || id <= 0) {
          json(res, 400, { ok: false, error: 'id 必须是正整数' });
          return;
        }
        const guild = await this.bot.db.getGuildById(id);
        if (!guild) {
          json(res, 404, { ok: false, error: '没有这个公会' });
          return;
        }

        const name = String(body.name ?? '').trim();
        if (name && name !== guild.name) {
          if (name.length < 2 || name.length > 16) {
            json(res, 400, { ok: false, error: '公会名要 2~16 个字' });
            return;
          }
          const exist = await this.bot.db.getGuildByName(name);
          if (exist && exist.id !== id) {
            json(res, 400, { ok: false, error: `「${name}」这个名字已经被占了` });
            return;
          }
          const renamed = await this.bot.db.renameGuild(id, name);
          if (!renamed.ok) {
            json(res, 400, { ok: false, error: renamed.message });
            return;
          }
        }

        const joinMode = String(body.joinMode ?? '');
        if (joinMode && joinMode !== 'open' && joinMode !== 'approve') {
          json(res, 400, { ok: false, error: 'joinMode 只能是 open 或 approve' });
          return;
        }
        const notice = body.notice === undefined ? undefined : String(body.notice).trim();
        const description = body.description === undefined ? undefined : String(body.description).trim();
        if (notice && notice.length > 500) {
          json(res, 400, { ok: false, error: '公告最多 500 字' });
          return;
        }
        if (description && description.length > 500) {
          json(res, 400, { ok: false, error: '公会介绍最多 500 字' });
          return;
        }

        await this.bot.db.updateGuildSettings(id, {
          ...(notice !== undefined ? { notice } : {}),
          ...(description !== undefined ? { description } : {}),
          ...(joinMode ? { joinMode: joinMode as 'open' | 'approve' } : {}),
        });

        // 网页改公告想同时留底时，补一条历史；不做群内 @，只在记录里标一下。
        let published = false;
        if (body.publishNotice && notice) {
          await this.bot.db.addGuildAnnouncement(id, 'web-admin', '网页后台', notice, Boolean(body.atAll));
          published = true;
        }
        json(res, 200, {
          ok: true,
          message: published ? '已保存，公告也记进历史了' : '已保存',
          guild: await this.bot.db.getGuildById(id),
        });
        return;
      }

      // 网页直接拉人进会（群里是 /公会 拉 @某人，共用同一套表）
      if (method === 'POST' && url.pathname === '/api/guild/member/add') {
        const body = await readJson(req);
        const id = Number(body.id);
        const openid = String(body.openid ?? '').trim();
        if (!Number.isInteger(id) || id <= 0 || !openid) {
          json(res, 400, { ok: false, error: 'id 与 openid 必填' });
          return;
        }
        const guild = await this.bot.db.getGuildById(id);
        if (!guild) {
          json(res, 404, { ok: false, error: '公会不存在' });
          return;
        }
        const member = (await this.bot.db.getMember(openid, 'group').catch(() => null))
          ?? (await this.bot.db.getMember(openid, 'c2c').catch(() => null));
        const name = member?.groupName || member?.name || '';
        const added = await this.bot.db.addGuildMember(id, openid, 'member', name);
        if (!added.ok) {
          json(res, 400, { ok: false, error: added.message });
          return;
        }
        json(res, 200, { ok: true, message: `${name || '这位群友'} 已加入「${guild.name}」` });
        return;
      }

      if (method === 'POST' && url.pathname === '/api/guild/member/role') {
        const body = await readJson(req);
        const id = Number(body.id);
        const openid = String(body.openid ?? '').trim();
        const role = String(body.role ?? '');
        if (!Number.isInteger(id) || id <= 0 || !openid) {
          json(res, 400, { ok: false, error: 'id 与 openid 必填' });
          return;
        }
        if (role !== 'vice' && role !== 'member') {
          json(res, 400, { ok: false, error: 'role 只能是 vice 或 member' });
          return;
        }
        const target = await this.bot.db.getGuildMember(id, openid);
        if (!target) {
          json(res, 404, { ok: false, error: '这人不在这个公会里' });
          return;
        }
        if (target.role === 'leader') {
          json(res, 400, { ok: false, error: '会长不能直接改身份，先转让会长' });
          return;
        }
        if (target.role === role) {
          json(res, 200, { ok: true, message: '身份没变化' });
          return;
        }
        if (role === 'vice' && (await this.bot.db.countGuildVices(id)) >= 3) {
          json(res, 400, { ok: false, error: '副会长最多 3 个，先撤一个' });
          return;
        }
        const changed = await this.bot.db.setGuildRole(id, openid, role);
        if (!changed) {
          json(res, 404, { ok: false, error: '这人不在这个公会里' });
          return;
        }
        json(res, 200, { ok: true, message: role === 'vice' ? '已设为副会长' : '已降为普通成员' });
        return;
      }

      if (method === 'POST' && url.pathname === '/api/guild/member/remove') {
        const body = await readJson(req);
        const id = Number(body.id);
        const openid = String(body.openid ?? '').trim();
        if (!Number.isInteger(id) || id <= 0 || !openid) {
          json(res, 400, { ok: false, error: 'id 与 openid 必填' });
          return;
        }
        const target = await this.bot.db.getGuildMember(id, openid);
        if (!target) {
          json(res, 404, { ok: false, error: '这人不在这个公会里' });
          return;
        }
        if (target.role === 'leader') {
          json(res, 400, { ok: false, error: '会长不能直接移出，先转让或解散公会' });
          return;
        }
        await this.bot.db.removeGuildMember(id, openid);
        json(res, 200, { ok: true, message: `已把「${target.displayName || '这位群友'}」移出公会` });
        return;
      }

      if (method === 'POST' && url.pathname === '/api/guild/member/transfer') {
        const body = await readJson(req);
        const id = Number(body.id);
        const openid = String(body.openid ?? '').trim();
        if (!Number.isInteger(id) || id <= 0 || !openid) {
          json(res, 400, { ok: false, error: 'id 与 openid 必填' });
          return;
        }
        const target = await this.bot.db.getGuildMember(id, openid);
        if (!target) {
          json(res, 404, { ok: false, error: '这人不在这个公会里，先拉进来再转让' });
          return;
        }
        if (target.role === 'leader') {
          json(res, 400, { ok: false, error: 'TA 已经是会长了' });
          return;
        }
        await this.bot.db.transferGuild(id, openid);
        json(res, 200, { ok: true, message: `会长已转给「${target.displayName || '这位群友'}」` });
        return;
      }

      if (method === 'POST' && url.pathname === '/api/guild/request/handle') {
        const body = await readJson(req);
        const id = Number(body.id);
        const openid = String(body.openid ?? '').trim();
        if (!Number.isInteger(id) || id <= 0 || !openid) {
          json(res, 400, { ok: false, error: 'id 与 openid 必填' });
          return;
        }
        const requests = await this.bot.db.listGuildRequests(id, 500);
        const item = requests.find((row) => row.openid === openid);
        if (!item) {
          json(res, 404, { ok: false, error: '没有这条待审批申请' });
          return;
        }
        if (!body.approve) {
          await this.bot.db.removeGuildRequest(id, openid);
          json(res, 200, { ok: true, message: '已拒绝这条申请' });
          return;
        }
        const added = await this.bot.db.addGuildMember(id, openid, 'member', item.displayName || '');
        if (!added.ok) {
          json(res, 400, { ok: false, error: added.message });
          return;
        }
        json(res, 200, { ok: true, message: `已同意「${item.displayName || '这位群友'}」入会` });
        return;
      }

      if (method === 'POST' && url.pathname === '/api/guild/delete') {
        const body = await readJson(req);
        const id = Number(body.id);
        if (!Number.isInteger(id) || id <= 0) {
          json(res, 400, { ok: false, error: 'id 必须是正整数' });
          return;
        }
        const guild = await this.bot.db.getGuildById(id);
        if (!guild) {
          json(res, 404, { ok: false, error: '没有这个公会' });
          return;
        }
        // 二次确认：必须原样输入公会名，防手滑删错。
        if (String(body.confirm ?? '').trim() !== guild.name) {
          json(res, 400, { ok: false, error: '要原样输入公会名才能解散' });
          return;
        }
        await this.bot.db.deleteGuild(id);
        json(res, 200, { ok: true, message: `「${guild.name}」已解散` });
        return;
      }

      // 公会战面板：赛季 / 当前战事 / 三路 / 名单 / 战报 / 历史 / 排行一次给齐
      if (method === 'GET' && url.pathname === '/api/guild/war') {
        const id = Number(url.searchParams.get('guildId'));
        if (!Number.isInteger(id) || id <= 0) {
          json(res, 400, { ok: false, error: 'guildId 必须是正整数' });
          return;
        }
        const guild = await this.bot.db.getGuildById(id);
        if (!guild) {
          json(res, 404, { ok: false, error: '没有这个公会' });
          return;
        }
        await this.bot.db.tickGuildWars().catch(() => undefined);
        const season = await this.bot.db.ensureGuildSeason();
        const [stats, rank, active, historyRows, leaderboard] = await Promise.all([
          this.bot.db.getGuildWarStats(id, season.id),
          this.bot.db.getGuildWarRank(id, season.id),
          this.bot.db.getActiveGuildWar(id),
          this.bot.db.listGuildWarHistory(id, 10),
          this.bot.db.listGuildWarStats(season.id, 10),
        ]);

        let war = active;
        let lanes: Array<Record<string, unknown>> = [];
        let players: Array<Record<string, unknown>> = [];
        let events: Array<Record<string, unknown>> = [];
        let missions: unknown = null;

        if (war) {
          const [scores, flags, roster, evs] = await Promise.all([
            this.bot.db.getGuildWarLaneScores(war.id),
            this.bot.db.getGuildWarFlags(war.id),
            this.bot.db.listGuildWarPlayers(war.id),
            this.bot.db.listGuildWarEvents(war.id, 20, 0),
          ]);
          lanes = LANES.map((def) => {
            const mineScore = scores.find((row) => row.lane === def.key && row.guildId === id)?.score ?? 0;
            const theirScore = scores.find((row) => row.lane === def.key && row.guildId !== id)?.score ?? 0;
            const flag = flags.find((row) => row.lane === def.key);
            return {
              lane: def.key,
              name: def.name,
              icon: def.icon,
              desc: def.desc,
              target: LANE_TARGET,
              mine: mineScore,
              theirs: theirScore,
              flag: flag ? (flag.guildId === id ? 'mine' : 'theirs') : '',
              captured: Boolean(flag),
            };
          });
          players = roster.map((row) => ({
            ...row,
            side: row.guildId === id ? 'mine' : 'theirs',
            laneName: LANES.find((def) => def.key === row.lane)?.name ?? '主阵',
          }));
          events = evs as unknown as Array<Record<string, unknown>>;
          const openid = String(url.searchParams.get('openid') ?? '').trim();
          if (war.status === 'live' && openid) {
            const checked = await guildWarCheckin(this.bot.db, openid);
            missions = await this.bot.db.getGuildWarDaily(war.id, openid, checked);
          }
        }

        const history = historyRows.map((row) => {
          const isA = row.guildA === id;
          const myScore = isA ? row.aScore : row.bScore;
          const enemyScore = isA ? row.bScore : row.aScore;
          const myFlags = isA ? row.aFlags : row.bFlags;
          const enemyFlags = isA ? row.bFlags : row.aFlags;
          const result = row.status === 'canceled' ? 'canceled'
            : row.winnerId === 0 ? 'draw' : row.winnerId === id ? 'win' : 'loss';
          return {
            ...row,
            opponent: isA ? row.bName : row.aName,
            myScore,
            enemyScore,
            myFlags,
            enemyFlags,
            result,
          };
        });

        json(res, 200, {
          ok: true,
          season,
          stats,
          rank,
          tier: tierOf(stats.points),
          war,
          opponent: war
            ? (war.guildA === id ? { id: war.guildB, name: war.bName } : { id: war.guildA, name: war.aName })
            : null,
          lanes,
          players,
          events,
          missions,
          history,
          leaderboard,
          counts: {
            wars: await this.bot.db.countGuildWars(),
            live: await this.bot.db.countLiveGuildWars(),
          },
        });
        return;
      }

      if (method === 'POST' && url.pathname === '/api/guild/war/open') {
        const body = await readJson(req);
        const id = Number(body.guildId ?? body.id);
        if (!Number.isInteger(id) || id <= 0) {
          json(res, 400, { ok: false, error: 'guildId 必须是正整数' });
          return;
        }
        const guild = await this.bot.db.getGuildById(id);
        if (!guild) {
          json(res, 404, { ok: false, error: '公会不存在' });
          return;
        }
        const hours = Math.max(1, Math.min(168, Number(body.hours) || 24));
        const target = String(body.target ?? '').trim();
        const result = target
          ? await this.bot.db.challengeGuildWar(id, target)
          : await this.bot.db.openGuildWar(id, hours);
        json(res, result.ok ? 200 : 400, result);
        return;
      }

      if (method === 'POST' && url.pathname === '/api/guild/war/reject') {
        const body = await readJson(req);
        const id = Number(body.guildId ?? body.id);
        if (!Number.isInteger(id) || id <= 0) {
          json(res, 400, { ok: false, error: 'guildId 必须是正整数' });
          return;
        }
        const rejected = await this.bot.db.rejectGuildWarChallenge(id);
        json(res, rejected ? 200 : 400, {
          ok: rejected,
          message: rejected ? '已拒绝约战' : '现在没有待确认的约战',
        });
        return;
      }

      if (method === 'POST' && url.pathname === '/api/guild/war/signup') {
        const body = await readJson(req);
        const id = Number(body.guildId ?? body.id);
        const openid = String(body.openid ?? '').trim();
        if (!Number.isInteger(id) || id <= 0 || !openid) {
          json(res, 400, { ok: false, error: 'guildId 与 openid 必填' });
          return;
        }
        await this.bot.db.tickGuildWars().catch(() => undefined);
        const war = await this.bot.db.getActiveGuildWar(id);
        if (!war || war.status !== 'signup') {
          json(res, 400, { ok: false, error: '现在没有在报名的战事' });
          return;
        }
        const member = await this.bot.db.getGuildMember(id, openid);
        if (!member) {
          json(res, 404, { ok: false, error: '这人不在这个公会里' });
          return;
        }
        const name = member.displayName
          || (await this.bot.db.getMember(openid, 'group').catch(() => null))?.groupName
          || '某位群友';
        const result = await this.bot.db.signupGuildWar(war.id, id, openid, name, laneOf(String(body.lane ?? '')));
        json(res, result.ok ? 200 : 400, result);
        return;
      }

      if (method === 'POST' && url.pathname === '/api/guild/war/cancel') {
        const body = await readJson(req);
        const id = Number(body.guildId ?? body.id);
        const openid = String(body.openid ?? '').trim();
        if (!Number.isInteger(id) || id <= 0 || !openid) {
          json(res, 400, { ok: false, error: 'guildId 与 openid 必填' });
          return;
        }
        const war = await this.bot.db.getActiveGuildWar(id);
        if (!war || war.status !== 'signup') {
          json(res, 400, { ok: false, error: '现在没有可以取消的报名' });
          return;
        }
        const removed = await this.bot.db.cancelGuildWarSignup(war.id, id, openid);
        json(res, removed ? 200 : 404, { ok: removed, message: removed ? '已取消报名' : '这人本来就没报名' });
        return;
      }

      if (method === 'POST' && url.pathname === '/api/guild/war/lane') {
        const body = await readJson(req);
        const id = Number(body.guildId ?? body.id);
        const openid = String(body.openid ?? '').trim();
        if (!Number.isInteger(id) || id <= 0 || !openid) {
          json(res, 400, { ok: false, error: 'guildId 与 openid 必填' });
          return;
        }
        const war = await this.bot.db.getActiveGuildWar(id);
        if (!war) {
          json(res, 400, { ok: false, error: '现在没有进行中的战事' });
          return;
        }
        const lane = laneOf(String(body.lane ?? ''));
        const changed = await this.bot.db.setGuildWarLane(war.id, id, openid, lane);
        json(res, changed ? 200 : 400, {
          ok: changed,
          message: changed ? '已换路' : '这人不在出战名单里',
        });
        return;
      }

      if (method === 'POST' && url.pathname === '/api/guild/war/mission') {
        const body = await readJson(req);
        const id = Number(body.guildId ?? body.id);
        const openid = String(body.openid ?? '').trim();
        const code = String(body.code ?? '').trim();
        if (!Number.isInteger(id) || id <= 0 || !openid || !missionByCode(code)) {
          json(res, 400, { ok: false, error: 'guildId、openid 与军令 code 必填' });
          return;
        }
        const war = await this.bot.db.getActiveGuildWar(id);
        if (!war || war.status !== 'live') {
          json(res, 400, { ok: false, error: '战事不在进行中' });
          return;
        }
        const checked = await guildWarCheckin(this.bot.db, openid);
        const result = await this.bot.db.claimGuildWarMission(war.id, openid, code, checked);
        json(res, result.ok ? 200 : 400, result);
        return;
      }

      if (method === 'POST' && url.pathname === '/api/guild/war/score') {
        const body = await readJson(req);
        const warId = Number(body.warId);
        const openid = String(body.openid ?? '').trim();
        const points = Math.trunc(Number(body.points));
        if (!Number.isInteger(warId) || warId <= 0 || !openid || !Number.isFinite(points) || points <= 0) {
          json(res, 400, { ok: false, error: 'warId、openid 与正数 points 必填' });
          return;
        }
        if (points > 100_000) {
          json(res, 400, { ok: false, error: '一次最多补 100000 战功' });
          return;
        }
        const result = await this.bot.db.addGuildWarScore(
          warId, openid, points, 'manual', String(body.note ?? '网页补录').slice(0, 255),
        );
        json(res, result.ok ? 200 : 400, result);
        return;
      }

      if (method === 'POST' && url.pathname === '/api/guild/war/match') {
        const result = await this.bot.db.forceMatchGuildWars();
        json(res, 200, {
          ok: true,
          message: `已锁定 ${result.locked} 场、匹配 ${result.matched} 场、取消 ${result.canceled} 场`,
          ...result,
        });
        return;
      }

      if (method === 'POST' && url.pathname === '/api/guild/war/settle') {
        const body = await readJson(req);
        const warId = Number(body.warId);
        if (!Number.isInteger(warId) || warId <= 0) {
          json(res, 400, { ok: false, error: 'warId 必须是正整数' });
          return;
        }
        const war = await this.bot.db.getGuildWar(warId);
        if (!war) {
          json(res, 404, { ok: false, error: '没有这场战事' });
          return;
        }
        const settled = await this.bot.db.settleGuildWar(warId);
        json(res, 200, { ok: true, message: '已结算', war: settled });
        return;
      }

      if (method === 'POST' && url.pathname === '/api/guild/war/season') {
        const body = await readJson(req);
        const season = await this.bot.db.startGuildSeason(String(body.name ?? ''));
        json(res, 200, { ok: true, message: `新赛季「${season.name}」已开始`, season });
        return;
      }

      if (method === 'GET' && url.pathname === '/api/usage') {
        const limit = clampLimit(url.searchParams.get('limit'), 100, 500);
        json(res, 200, { ok: true, usage: await this.bot.db.getCommandUsage(limit) });
        return;
      }

      if (method === 'GET' && url.pathname === '/api/mc/bindings') {
        const qq = url.searchParams.get('qq')?.trim() || undefined;
        const limit = clampLimit(url.searchParams.get('limit'), 200, 500);
        json(res, 200, { ok: true, bindings: await this.bot.db.getMcBindings(qq, limit) });
        return;
      }

      if (method === 'GET' && url.pathname === '/api/mc/quota') {
        const qq = url.searchParams.get('qq')?.trim();
        if (qq) {
          json(res, 200, { ok: true, quota: await this.bot.db.getMcQuota(qq) });
        } else {
          json(res, 200, { ok: true, quotas: await this.bot.db.getMcQuotas(200) });
        }
        return;
      }

      if (method === 'POST' && url.pathname === '/api/mc/binding/add') {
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

      if (method === 'POST' && url.pathname === '/api/mc/binding/delete') {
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

      if (method === 'POST' && url.pathname === '/api/mc/quota/set') {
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

      if (method === 'POST' && url.pathname === '/api/data/countdown/delete') {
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

      if (method === 'POST' && url.pathname === '/api/data/reset') {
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

      // 服务器模块：Plan 只读数据的概况 / 玩家 / 排行榜 / 命令清单。
      if (url.pathname.startsWith('/api/server')) {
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

      // 群服互通：EasyBot 插件连接状态 / 配置 / 测试消息。
      if (url.pathname.startsWith('/api/mcbridge')) {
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

      // 好感度面板：概览 / 榜单 / 流水，接口都在 features/favorapi.ts。
      if (url.pathname.startsWith('/api/favor')) {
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

      // 运势面板（群玩法 → 运势）：概览 / 今日运势榜 / 群友查询，接口都在 features/fortuneapi.ts。
      if (url.pathname.startsWith('/api/fortune')) {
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

      // 趣味玩法面板（群玩法 → 趣味玩法）：概览 / 赛马 / 转盘 / 投票 / 宠物 / 结缘 / 成就，接口在 features/funapi.ts。
      if (url.pathname.startsWith('/api/fun/')) {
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

      // 海龟汤面板（群玩法 → 🕵️ 海龟汤）：概览 / 对局记录 / 题库检索，接口在 features/soupapi.ts。
      if (url.pathname.startsWith('/api/soup')) {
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

      // 新人入群欢迎面板（群玩法 → 👋 新人欢迎）：概览 / 预览 / 发测试卡，接口在 features/welcomeapi.ts。
      if (url.pathname.startsWith('/api/welcome')) {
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

      // 定时任务面板：接口都在 features/scheduleapi.ts，这里只做分流。
      if (url.pathname.startsWith('/api/schedule')) {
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

      // 图库面板：接口都在 features/greetingapi.ts，这里只做分流。
      if (url.pathname.startsWith('/api/greeting')) {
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

      // 活动面板：接口都在 features/activityapi.ts，这里只做分流。
      if (url.pathname.startsWith('/api/activit')) {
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

      if (method === 'GET' && url.pathname === '/api/send/targets') {
        const sceneParam = url.searchParams.get('scene')?.trim();
        const scene = sceneParam === 'group' || sceneParam === 'c2c' ? (sceneParam as Scene) : undefined;
        json(res, 200, { ok: true, targets: await this.bot.db.getSendTargets(scene) });
        return;
      }

      if (method === 'POST' && url.pathname === '/api/send/target/add') {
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

      if (method === 'POST' && url.pathname === '/api/send/target/delete') {
        const body = await readJson(req);
        const id = Number(body.id);
        if (!Number.isInteger(id) || id <= 0) {
          json(res, 400, { ok: false, error: '需要有效的 id' });
          return;
        }
        json(res, 200, { ok: true, removed: await this.bot.db.deleteSendTarget(id) });
        return;
      }

      if (method === 'POST' && url.pathname === '/send') {
        await this.handleSend(req, res, await readJson(req));
        return;
      }

      json(res, 404, { ok: false, error: '未知接口' });
    } catch (error) {
      this.log.warn('HTTP 请求处理失败', { error: String(error) });
      json(res, 500, { ok: false, error: String(error instanceof Error ? error.message : error) });
    }
  }

  /** 回给前端的参数副本：API Key 只给「有没有配」和掩码，明文不出后端。 */
  private redactSettings(value: RuntimeSettings): Record<string, unknown> {
    const key = value.ai.apiKey;
    return {
      ...value,
      ai: {
        ...value.ai,
        apiKey: '',
        apiKeySet: Boolean(key),
        apiKeyHint: maskApiKey(key),
      },
    };
  }

  private async handleSend(req: IncomingMessage, res: ServerResponse, body: Record<string, any>): Promise<void> {
    const scene = body.scene as Scene;
    const openid = String(body.openid ?? '');
    if ((scene !== 'group' && scene !== 'c2c') || !openid) {
      json(res, 400, { ok: false, error: 'scene 必须是 group 或 c2c，且 openid 不能为空' });
      return;
    }

    // 20261218 自动建议：只支持单聊文本 / Markdown
    const suggest = normalizeSuggestPrompt(body.suggest_prompt ?? body.suggestions);
    if (suggest.error || (suggest.items.length > 0 && scene !== 'c2c')) {
      json(res, 400, { ok: false, error: suggest.error ?? '自动建议只在单聊场景可用' });
      return;
    }
    const isWakeup = body.is_wakeup === true;
    if (isWakeup && (scene !== 'c2c' || body.msg_id || body.event_id)) {
      json(res, 400, { ok: false, error: '互动召回消息只在单聊可用，且与 msg_id / event_id 互斥' });
      return;
    }

    // 富媒体：直接给 file_info 最快；给 media_*/image_*/video_* 来源则自动上传再发。
    let mediaSource =
      body.media_url ?? body.media_path ?? body.media_base64 ??
      body.image_url ?? body.image_path ?? body.image_base64 ??
      body.video_url ?? body.video_path ?? body.video_base64 ??
      body.base64;
    // 发消息页「从图库选择」：传 media_gallery_id，后端自己找图库里的本地文件 / 外链
    if (!mediaSource && body.media_gallery_id !== undefined && body.media_gallery_id !== null && body.media_gallery_id !== '') {
      const picked = await greetingSendSource(this.bot.db, Number(body.media_gallery_id));
      if (!picked) {
        json(res, 400, { ok: false, error: '图库图片不存在或文件丢了（media_gallery_id）' });
        return;
      }
      mediaSource = picked;
    }
    if (body.msg_type === 7 || body.file_info || mediaSource) {
      if (suggest.items.length > 0 || isWakeup) {
        json(res, 400, { ok: false, error: '自动建议 / 互动召回只支持单聊文本或 Markdown 消息' });
        return;
      }
      let fileInfo = String(body.file_info ?? '').trim();
      if (!fileInfo) {
        const source = String(mediaSource ?? '').trim();
        if (!source) {
          json(res, 400, { ok: false, error: 'msg_type=7 需要 file_info 或 media_url/media_path/media_base64 之一' });
          return;
        }
        const declared = String(body.media_type ?? '').toLowerCase();
        const fileType = Number(body.file_type);
        const mediaType: MediaKind | undefined =
          declared === 'video' || fileType === 2
            ? 'video'
            : declared === 'audio' || fileType === 3
              ? 'audio'
              : declared === 'file' || fileType === 4
                ? 'file'
                : declared === 'image' || fileType === 1
                  ? 'image'
                  : undefined;
        fileInfo = await this.bot.uploadMedia(scene, openid, source, mediaType);
      }
      const message: OutgoingMessage = {
        msg_type: 7,
        media: { file_info: fileInfo },
      };
      if (body.msg_id) message.msg_id = String(body.msg_id);
      if (body.event_id) message.event_id = String(body.event_id);
      if (body.msg_seq !== undefined) message.msg_seq = Number(body.msg_seq);
      const result = await this.bot.sendTo(scene, openid, message);
      await this.noteTargetUsage(scene, openid);
      json(res, 200, { ok: true, result });
      return;
    }

    const message: OutgoingMessage = {};
    if (body.msg_type === 8 || body.card) {
      if (suggest.items.length > 0 || isWakeup) {
        json(res, 400, { ok: false, error: '自动建议 / 互动召回只支持单聊文本或 Markdown 消息' });
        return;
      }
      const card = body.card ?? {};
      message.msg_type = 8;
      message.card = {
        type: String(card.type ?? 'tuwen'),
        content: card.content ?? {},
      };
    } else if (body.msg_type === 2) {
      message.msg_type = 2;
      message.markdown = { content: String(body.markdown ?? body.content ?? '') };
    } else {
      message.msg_type = 0;
      message.content = String(body.content ?? '');
    }
    if (body.keyboard) message.keyboard = body.keyboard;
    if (suggest.items.length > 0 && scene === 'c2c') message.suggest_prompt = suggest.items;
    if (isWakeup) message.is_wakeup = true;
    if (body.msg_id) message.msg_id = String(body.msg_id);
    if (body.event_id) message.event_id = String(body.event_id);
    if (body.msg_seq !== undefined) message.msg_seq = Number(body.msg_seq);
    if (body.message_reference) message.message_reference = body.message_reference;

    const result = await this.bot.sendTo(scene, openid, message);
    await this.noteTargetUsage(scene, openid);
    json(res, 200, { ok: true, result });
  }

  /** 发送成功后累加常用目标的使用次数；这里失败不影响发送结果。 */
  private async noteTargetUsage(scene: Scene, openid: string): Promise<void> {
    try {
      await this.bot.db.touchSendTarget(scene, openid);
    } catch (error) {
      this.log.warn('更新常用目标使用次数失败', { error: String(error) });
    }
  }
}
