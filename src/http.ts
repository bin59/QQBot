import fs from 'node:fs';
import path from 'node:path';
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import type { QQBot } from './bot';
import type { Logger, LogEntry } from './logger';
import type { OutgoingMessage, Scene } from './types';
import type { MediaKind } from './image';
import {
  normalizeMcPlatform, normalizeMcUuid, normalizeCommandName, parseCommandAliases,
  type KeywordMatch,
} from './db';
import { GACHA_CARDS } from './features/games';
import { invalidateKeywords } from './features/keywords';
import { invalidateCustomCommands } from './features/customcommands';
import { DEFAULT_MUTE_SECONDS, MAX_MUTE_SECONDS, clampMuteSeconds, describeMuteError, formatDateTime, parseMuteDuration } from './features/mute';
import { pickConsoleTarget, runConsoleCommand } from './console';
import { chatCompletion } from './features/ai';
import { maskApiKey, type RuntimeSettings } from './settings';

function json(res: ServerResponse, status: number, data: unknown): void {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(data));
}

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

function clampOffset(value: string | null): number {
  const parsed = Number(value ?? 0);
  return Number.isFinite(parsed) ? Math.max(0, Math.floor(parsed)) : 0;
}

function csvCell(value: unknown): string {
  const text = String(value ?? '');
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function parseTags(value: string): string[] {
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

const KEYWORD_MATCH_TYPES: KeywordMatch[] = ['exact', 'contains', 'prefix', 'regex'];

/** 网页后台新增/编辑固定回复的参数校验。reply 保留原样（允许换行），只 trim 判空。 */
function parseKeywordInput(body: Record<string, any>):
  | { ok: true; value: { scope: 'all' | 'group'; groupOpenid: string; matchType: KeywordMatch; keyword: string; reply: string } }
  | { ok: false; error: string } {
  const keyword = String(body.keyword ?? '').trim();
  const reply = String(body.reply ?? '');
  if (!keyword) return { ok: false, error: '触发词不能为空' };
  if (keyword.length > 255) return { ok: false, error: '触发词不能超过 255 字' };
  if (!reply.trim()) return { ok: false, error: '回复内容不能为空' };
  if (reply.length > 4000) return { ok: false, error: '回复内容不能超过 4000 字' };
  const matchType = String(body.matchType ?? 'contains').trim().toLowerCase() as KeywordMatch;
  if (!KEYWORD_MATCH_TYPES.includes(matchType)) {
    return { ok: false, error: `匹配方式只能是 ${KEYWORD_MATCH_TYPES.join(' / ')}` };
  }
  if (matchType === 'regex') {
    try { new RegExp(keyword, 'i'); } catch { return { ok: false, error: '正则表达式不合法，请检查括号、反斜杠等' }; }
  }
  const scope = body.scope === 'group' ? 'group' : 'all';
  const groupOpenid = scope === 'group' ? String(body.groupOpenid ?? '').trim() : '';
  if (scope === 'group' && !groupOpenid) return { ok: false, error: '本群词条需要填群 OpenID（群里 @机器人 发 /id）' };
  return { ok: true, value: { scope, groupOpenid, matchType, keyword, reply } };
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

      const token = this.bot.config.http.token;
      if (token && req.headers['x-local-token'] !== token) {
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

      // 固定回复（关键词自动回复）：网页增删改后立刻让机器人侧缓存失效
      if (method === 'GET' && url.pathname === '/api/keywords') {
        const keyword = url.searchParams.get('keyword')?.trim().toLowerCase() ?? '';
        const scope = url.searchParams.get('scope')?.trim() ?? '';
        let rows = await this.bot.db.getKeywordList(500);
        if (scope === 'all' || scope === 'group') rows = rows.filter((row) => row.scope === scope);
        if (keyword) {
          rows = rows.filter((row) =>
            row.keyword.toLowerCase().includes(keyword) || row.reply.toLowerCase().includes(keyword));
        }
        json(res, 200, { ok: true, keywords: rows });
        return;
      }

      if (method === 'POST' && url.pathname === '/api/keywords') {
        const parsed = parseKeywordInput(await readJson(req));
        if (!parsed.ok) {
          json(res, 400, { ok: false, error: parsed.error });
          return;
        }
        const row = await this.bot.db.addKeyword(
          parsed.value.scope, parsed.value.groupOpenid,
          parsed.value.matchType, parsed.value.keyword, parsed.value.reply,
        );
        invalidateKeywords();
        json(res, 200, { ok: true, keyword: row });
        return;
      }

      if (method === 'POST' && url.pathname === '/api/keywords/update') {
        const body = await readJson(req);
        const id = Number(body.id);
        if (!Number.isInteger(id) || id <= 0) {
          json(res, 400, { ok: false, error: '词条 id 不合法' });
          return;
        }
        const parsed = parseKeywordInput(body);
        if (!parsed.ok) {
          json(res, 400, { ok: false, error: parsed.error });
          return;
        }
        const changed = await this.bot.db.updateKeyword(id, parsed.value);
        invalidateKeywords();
        if (changed === 0) {
          json(res, 404, { ok: false, error: `没找到词条 ${id}` });
          return;
        }
        json(res, 200, { ok: true, changed });
        return;
      }

      if (method === 'POST' && url.pathname === '/api/keywords/toggle') {
        const body = await readJson(req);
        const id = Number(body.id);
        if (!Number.isInteger(id) || id <= 0 || body.enabled === undefined) {
          json(res, 400, { ok: false, error: '需要 id 与 enabled' });
          return;
        }
        const enabled = body.enabled === true || body.enabled === 1 || body.enabled === '1';
        const changed = await this.bot.db.setKeywordEnabled(id, enabled);
        invalidateKeywords();
        if (changed === 0) {
          json(res, 404, { ok: false, error: `没找到词条 ${id}` });
          return;
        }
        json(res, 200, { ok: true, changed, enabled });
        return;
      }

      if (method === 'POST' && url.pathname === '/api/keywords/delete') {
        const body = await readJson(req);
        const id = Number(body.id);
        if (!Number.isInteger(id) || id <= 0) {
          json(res, 400, { ok: false, error: '词条 id 不合法' });
          return;
        }
        const removed = await this.bot.db.deleteKeyword(id);
        invalidateKeywords();
        json(res, 200, { ok: true, removed });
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
          limit,
          offset,
        });
        json(res, 200, { ok: true, total: page.total, messages: page.rows, limit, offset });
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
        const limit = clampLimit(url.searchParams.get('limit'), 100, 500);
        const sort = url.searchParams.get('sort') ?? 'messages';
        json(res, 200, { ok: true, members: await this.bot.db.getMembers(limit, sort) });
        return;
      }

      if (method === 'GET' && url.pathname === '/api/member/detail') {
        const openid = url.searchParams.get('openid')?.trim() ?? '';
        if (!openid) {
          json(res, 400, { ok: false, error: '缺少 openid' });
          return;
        }
        const scene = url.searchParams.get('scene') === 'c2c' ? 'c2c' : 'group';
        const [detail, mute, groupOpenid] = await Promise.all([
          this.bot.db.getMemberDetail(openid, scene),
          this.bot.db.getActiveMuteOf(openid, formatDateTime(Date.now())),
          this.bot.db.getMemberGroup(openid),
        ]);
        json(res, 200, { ok: true, detail, mute, groupOpenid });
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
        const members = await this.bot.db.getMembers(500, 'messages');
        const header = ['群昵称', 'QQ名字', '场景', '消息数', '签到积分', '连续签到', 'MC绑定数', '命令数', '违规数', '首次出现', '最近出现', '备注', '标签', '收藏'];
        const lines = [header.join(',')];
        for (const member of members) {
          lines.push([
            member.groupName, member.c2cName, member.scene, member.messageCount, member.points,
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
        json(res, 200, {
          ok: true,
          guilds,
          totals: {
            guilds: guilds.length,
            members: guilds.reduce((sum, guild) => sum + guild.memberCount, 0),
            contribution: guilds.reduce((sum, guild) => sum + guild.contribution, 0),
            announcements: counts.guild_announcements ?? 0,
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

    // 富媒体：直接给 file_info 最快；给 media_*/image_*/video_* 来源则自动上传再发。
    const mediaSource =
      body.media_url ?? body.media_path ?? body.media_base64 ??
      body.image_url ?? body.image_path ?? body.image_base64 ??
      body.video_url ?? body.video_path ?? body.video_base64 ??
      body.base64;
    if (body.msg_type === 7 || body.file_info || mediaSource) {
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
