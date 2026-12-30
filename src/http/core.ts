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
import { moduleOverview, validateModuleCatalog, MODULES } from '../modules';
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

export async function getStatus(this: LocalHttpServer, ctx: RouteContext): Promise<void> {
  const { req, res, url, method } = ctx;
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

export async function getApiModules(this: LocalHttpServer, ctx: RouteContext): Promise<void> {
  const { res } = ctx;
  const errors = validateModuleCatalog();
  const modules = moduleOverview();
  const commands = this.bot.router.list().length;
  json(res, 200, {
    ok: true,
    modules,
    totals: {
      modules: modules.length,
      commands,
      apiPatterns: modules.reduce((sum, m) => sum + m.counts.apiPatterns, 0),
      tabs: modules.reduce((sum, m) => sum + m.counts.tabs, 0),
      scripts: modules.reduce((sum, m) => sum + m.counts.scripts, 0),
      tables: new Set(modules.flatMap((m) => m.tables)).size,
    },
    errors,
    ARCHITECTURE: 'docs/ARCHITECTURE.md',
  });
}

export async function getApiOverview(this: LocalHttpServer, ctx: RouteContext): Promise<void> {
  const { req, res, url, method } = ctx;
        // 概览页只用到这 9 张表，不再把 50 张表全部 COUNT 一遍（结果还会缓存 10 秒）
        const counts = await this.bot.db.counts([
          'checkins', 'countdowns', 'messages', 'members', 'events', 'logs',
          'command_usage', 'mc_bindings', 'mc_quota',
        ]);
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

export async function getApiMutes(this: LocalHttpServer, ctx: RouteContext): Promise<void> {
  const { req, res, url, method } = ctx;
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

export async function postApiMutesMute(this: LocalHttpServer, ctx: RouteContext): Promise<void> {
  const { req, res, url, method } = ctx;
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

export async function postApiMutesUnmute(this: LocalHttpServer, ctx: RouteContext): Promise<void> {
  const { req, res, url, method } = ctx;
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

export async function getApiSettings(this: LocalHttpServer, ctx: RouteContext): Promise<void> {
  const { req, res, url, method } = ctx;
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

export async function postApiSettings(this: LocalHttpServer, ctx: RouteContext): Promise<void> {
  const { req, res, url, method } = ctx;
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

export async function postApiSettingsReset(this: LocalHttpServer, ctx: RouteContext): Promise<void> {
  const { req, res, url, method } = ctx;
        const value = await this.bot.settings.reset();
        json(res, 200, {
          ok: true,
          settings: this.redactSettings(value),
          updatedAt: this.bot.settings.updatedAt,
          persisted: this.bot.settings.persisted,
        });
        return;
}

export async function postApiSettingsAiTest(this: LocalHttpServer, ctx: RouteContext): Promise<void> {
  const { req, res, url, method } = ctx;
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

export async function getApiCustomCommands(this: LocalHttpServer, ctx: RouteContext): Promise<void> {
  const { req, res, url, method } = ctx;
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

export async function postApiCustomCommands(this: LocalHttpServer, ctx: RouteContext): Promise<void> {
  const { req, res, url, method } = ctx;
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

export async function postApiCustomCommandsUpdate(this: LocalHttpServer, ctx: RouteContext): Promise<void> {
  const { req, res, url, method } = ctx;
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

export async function postApiCustomCommandsToggle(this: LocalHttpServer, ctx: RouteContext): Promise<void> {
  const { req, res, url, method } = ctx;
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

export async function postApiCustomCommandsDelete(this: LocalHttpServer, ctx: RouteContext): Promise<void> {
  const { req, res, url, method } = ctx;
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

export async function postApiCommand(this: LocalHttpServer, ctx: RouteContext): Promise<void> {
  const { req, res, url, method } = ctx;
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

export async function getApiCommands(this: LocalHttpServer, ctx: RouteContext): Promise<void> {
  const { req, res, url, method } = ctx;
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

export async function getApiLogs(this: LocalHttpServer, ctx: RouteContext): Promise<void> {
  const { req, res, url, method } = ctx;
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

export async function deleteApiLogs(this: LocalHttpServer, ctx: RouteContext): Promise<void> {
  const { req, res, url, method } = ctx;
        await this.bot.db.clearLogs();
        this.bot.logger?.clearHistory();
        json(res, 200, { ok: true });
        return;
}

export async function getApiData(this: LocalHttpServer, ctx: RouteContext): Promise<void> {
  const { req, res, url, method } = ctx;
        const checkins = await this.bot.db.getCheckins();
        const countdowns = (await this.bot.db.getCountdowns())
          .map((item) => ({ ...item, days: daysUntil(item.target) }));
        json(res, 200, { ok: true, checkins, countdowns });
        return;
}

export async function getApiMessages(this: LocalHttpServer, ctx: RouteContext): Promise<void> {
  const { req, res, url, method } = ctx;
        const limit = clampLimit(url.searchParams.get('limit'), 100, 500);
        const offset = clampOffset(url.searchParams.get('offset'));
        const page = await this.bot.db.queryMessages({
          scene: url.searchParams.get('scene')?.trim() || undefined,
          userOpenid: url.searchParams.get('user')?.trim() || undefined,
          // 消息记录页每个群 / 私聊一张卡、各自分页：group=群 OpenID（按群查）
          groupOpenid: url.searchParams.get('group')?.trim() || undefined,
          // 服务器转发卡：eventType=SERVER_RELAY；群聊卡排除它：excludeEventType=SERVER_RELAY
          eventType: url.searchParams.get('eventType')?.trim() || undefined,
          excludeEventType: url.searchParams.get('excludeEventType')?.trim() || undefined,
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

/** 消息记录页的会话列表：所有存在的群 / 私聊 / 服务器卡（没消息的也列出来）。 */
export async function getApiMessageConversations(this: LocalHttpServer, ctx: RouteContext): Promise<void> {
  const { res, url } = ctx;
        const scene = url.searchParams.get('scene')?.trim() || '';
        const conversations = await this.bot.db.listMessageConversations({ scene });
        json(res, 200, { ok: true, conversations, total: conversations.length });
        return;
}
