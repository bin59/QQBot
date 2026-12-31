import { createServer } from 'node:http';
import { QQBot } from './bot';
import { maskApiKey } from './settings';
import { normalizeSuggestPrompt } from './official';
import { greetingSendSource } from './features/greetingapi';
import type { MediaKind } from './image';
import * as routes_static from './http/static';
import * as routes_core from './http/core';
import * as routes_records from './http/records';
import * as routes_members from './http/members';
import * as routes_guild from './http/guild';
import * as routes_misc from './http/misc';
import * as routes_bj from './http/bj';
import { json } from './http/common';
import { assetFromText, sendTextAsset } from './http/assets';
import { verifyMediaSignature } from './http/sign';
import { type Route, matchRoute } from './http/context';
import { createHash } from 'node:crypto';
import * as fs from 'node:fs';
import * as path from 'node:path';
import type { IncomingMessage, Server, ServerResponse } from 'node:http';
import type { Logger, LogEntry } from './logger';
import type { RuntimeSettings } from './settings';
import type { OutgoingMessage, Scene } from './types';

/** 小型路由表：新增接口 = 加一行路由 + 一个处理函数；:id 与 * 前缀通配由 matchRoute 统一处理。 */
const ROUTES: Route[] = [
  { method: '*', pattern: '/health', auth: 'public', handler: routes_static.anyHealth },
  { method: 'GET', pattern: '/', auth: 'public', handler: routes_static.getIndex },
  { method: 'GET', pattern: '/index.html', auth: 'public', handler: routes_static.getIndex },
  { method: 'GET', pattern: '/favicon.ico', auth: 'public', handler: routes_static.getFaviconico },
  { method: 'GET', pattern: '/cards/*', auth: 'public', handler: routes_static.getCardsWildcard },
  { method: 'GET', pattern: '/greetings/*', auth: 'public', handler: routes_static.getGreetingsWildcard },
  { method: 'GET', pattern: '/msg-media/*', auth: 'public', handler: routes_static.getMsgMediaWildcard },
  { method: 'GET', pattern: '/mcres-icons/*', auth: 'public', handler: routes_static.getMcresIconWildcard },
  { method: 'GET', pattern: '/bot-card.png', auth: 'public', handler: routes_static.getBotCardpng },
  { method: 'GET', pattern: '/welcome-card.png', auth: 'public', handler: routes_static.getWelcomeCardpng },
  { method: 'GET', pattern: '/mc-items/*', auth: 'public', handler: routes_static.getMcItemsWildcard },
  { method: 'GET', pattern: '/admin.css', auth: 'public', handler: routes_static.getAdmincss },
  { method: 'GET', pattern: '/js/*.js', auth: 'public', handler: routes_static.getAdmincss },
  { method: 'GET', pattern: '/app/*', auth: 'public', handler: routes_static.getAdmincss },
  // 玩家档案：皮肤材质 + QQBot 原生接口（查询逻辑移植自 BlockJournal）
  { method: 'GET', pattern: '/skins/*', auth: 'public', handler: routes_bj.getBjSkinStatic },
  { method: 'GET', pattern: '/uploads/*', auth: 'public', handler: routes_bj.getBjSkinStatic },
  { method: 'GET', pattern: '/bj-portal/*', auth: 'public', handler: routes_bj.getBjPortalStatic },
  { method: '*', pattern: '/api/bj/*', auth: 'token', handler: routes_bj.getBjPortalApi },
  { method: 'GET', pattern: '/status', auth: 'token', handler: routes_core.getStatus },
  { method: 'GET', pattern: '/api/modules', auth: 'token', handler: routes_core.getApiModules },
  { method: 'GET', pattern: '/api/overview', auth: 'token', handler: routes_core.getApiOverview },
  { method: 'GET', pattern: '/api/mutes', auth: 'token', handler: routes_core.getApiMutes },
  { method: 'POST', pattern: '/api/mutes/mute', auth: 'token', handler: routes_core.postApiMutesMute },
  { method: 'POST', pattern: '/api/mutes/unmute', auth: 'token', handler: routes_core.postApiMutesUnmute },
  { method: 'GET', pattern: '/api/settings', auth: 'token', handler: routes_core.getApiSettings },
  { method: 'POST', pattern: '/api/settings', auth: 'token', handler: routes_core.postApiSettings },
  { method: 'POST', pattern: '/api/settings/reset', auth: 'token', handler: routes_core.postApiSettingsReset },
  { method: 'POST', pattern: '/api/settings/ai/test', auth: 'token', handler: routes_core.postApiSettingsAiTest },
  { method: 'GET', pattern: '/api/custom-commands', auth: 'token', handler: routes_core.getApiCustomCommands },
  { method: 'POST', pattern: '/api/custom-commands', auth: 'token', handler: routes_core.postApiCustomCommands },
  { method: 'POST', pattern: '/api/custom-commands/update', auth: 'token', handler: routes_core.postApiCustomCommandsUpdate },
  { method: 'POST', pattern: '/api/custom-commands/toggle', auth: 'token', handler: routes_core.postApiCustomCommandsToggle },
  { method: 'POST', pattern: '/api/custom-commands/delete', auth: 'token', handler: routes_core.postApiCustomCommandsDelete },
  { method: 'POST', pattern: '/api/command', auth: 'token', handler: routes_core.postApiCommand },
  { method: 'GET', pattern: '/api/commands', auth: 'token', handler: routes_core.getApiCommands },
  { method: 'GET', pattern: '/api/logs', auth: 'token', handler: routes_core.getApiLogs },
  { method: 'DELETE', pattern: '/api/logs', auth: 'token', handler: routes_core.deleteApiLogs },
  { method: 'GET', pattern: '/api/data', auth: 'token', handler: routes_core.getApiData },
  { method: 'GET', pattern: '/api/messages', auth: 'token', handler: routes_core.getApiMessages },
  { method: 'GET', pattern: '/api/messages/conversations', auth: 'token', handler: routes_core.getApiMessageConversations },
  { method: 'POST', pattern: '/api/messages/media/cache', auth: 'token', handler: routes_records.postApiMessagesMediaCache },
  { method: 'POST', pattern: '/api/messages/prune', auth: 'token', handler: routes_records.postApiMessagesPrune },
  { method: 'GET', pattern: '/api/messages/attachment', auth: 'signed', handler: routes_records.getApiMessagesAttachment },
  { method: 'GET', pattern: '/api/greeting/view', auth: 'signed', handler: routes_records.getApiGreetingView },
  { method: 'GET', pattern: '/api/greeting/download', auth: 'signed', handler: routes_records.getApiGreetingView },
  { method: 'GET', pattern: '/api/events', auth: 'token', handler: routes_records.getApiEvents },
  { method: 'GET', pattern: '/api/gacha/logs', auth: 'token', handler: routes_records.getApiGachaLogs },
  { method: 'GET', pattern: '/api/ai/logs', auth: 'token', handler: routes_records.getApiAiLogs },
  { method: 'POST', pattern: '/api/ai/logs/clear', auth: 'token', handler: routes_records.postApiAiLogsClear },
  { method: 'GET', pattern: '/api/gacha/stats', auth: 'token', handler: routes_records.getApiGachaStats },
  { method: 'GET', pattern: '/api/gacha/cards', auth: 'token', handler: routes_records.getApiGachaCards },
  { method: 'GET', pattern: '/api/members', auth: 'token', handler: routes_records.getApiMembers },
  { method: 'GET', pattern: '/api/members/stats', auth: 'token', handler: routes_records.getApiMembersStats },
  { method: 'GET', pattern: '/api/groups', auth: 'token', handler: routes_records.getApiGroups },
  { method: 'POST', pattern: '/api/groups/refresh', auth: 'token', handler: routes_records.postApiGroupsRefresh },
  { method: 'GET', pattern: '/api/groups/announces', auth: 'token', handler: routes_records.getApiGroupsAnnounces },
  { method: 'GET', pattern: '/api/groups/state', auth: 'token', handler: routes_records.getApiGroupsState },
  { method: 'GET', pattern: '/api/users/info', auth: 'token', handler: routes_records.getApiUsersInfo },
  { method: 'GET', pattern: '/api/members/search', auth: 'token', handler: routes_members.getApiMembersSearch },
  { method: 'POST', pattern: '/api/members/sync', auth: 'token', handler: routes_members.postApiMembersSync },
  { method: 'POST', pattern: '/api/members/kick/candidates', auth: 'token', handler: routes_members.postApiMembersKickCandidates },
  { method: 'POST', pattern: '/api/members/kick', auth: 'token', handler: routes_members.postApiMembersKick },
  { method: 'POST', pattern: '/api/members/repair', auth: 'token', handler: routes_members.postApiMembersRepair },
  { method: 'POST', pattern: '/api/members/qun/pull', auth: 'token', handler: routes_members.postApiMembersQunPull },
  { method: 'POST', pattern: '/api/members/qun/probe', auth: 'token', handler: routes_members.postApiMembersQunProbe },
  { method: 'POST', pattern: '/api/members/qun/import', auth: 'token', handler: routes_members.postApiMembersQunImport },
  { method: 'GET', pattern: '/api/member/avatar', auth: 'signed', handler: routes_members.getApiMemberAvatar },
  { method: 'POST', pattern: '/api/member/avatar/refresh', auth: 'token', handler: routes_members.postApiMemberAvatarRefresh },
  { method: 'POST', pattern: '/api/member/avatar/upload', auth: 'token', handler: routes_members.postApiMemberAvatarUpload },
  { method: 'GET', pattern: '/api/member/detail', auth: 'token', handler: routes_members.getApiMemberDetail },
  { method: 'POST', pattern: '/api/member/profile', auth: 'token', handler: routes_members.postApiMemberProfile },
  { method: 'GET', pattern: '/api/member/export.csv', auth: 'token', handler: routes_members.getApiMemberExportcsv },
  { method: 'GET', pattern: '/api/guilds', auth: 'token', handler: routes_guild.getApiGuilds },
  { method: 'GET', pattern: '/api/guild/detail', auth: 'token', handler: routes_guild.getApiGuildDetail },
  { method: 'POST', pattern: '/api/guild/update', auth: 'token', handler: routes_guild.postApiGuildUpdate },
  { method: 'POST', pattern: '/api/guild/member/add', auth: 'token', handler: routes_guild.postApiGuildMemberAdd },
  { method: 'POST', pattern: '/api/guild/member/role', auth: 'token', handler: routes_guild.postApiGuildMemberRole },
  { method: 'POST', pattern: '/api/guild/member/remove', auth: 'token', handler: routes_guild.postApiGuildMemberRemove },
  { method: 'POST', pattern: '/api/guild/member/transfer', auth: 'token', handler: routes_guild.postApiGuildMemberTransfer },
  { method: 'POST', pattern: '/api/guild/request/handle', auth: 'token', handler: routes_guild.postApiGuildRequestHandle },
  { method: 'POST', pattern: '/api/guild/delete', auth: 'token', handler: routes_guild.postApiGuildDelete },
  { method: 'GET', pattern: '/api/guild/war', auth: 'token', handler: routes_guild.getApiGuildWar },
  { method: 'POST', pattern: '/api/guild/war/open', auth: 'token', handler: routes_guild.postApiGuildWarOpen },
  { method: 'POST', pattern: '/api/guild/war/reject', auth: 'token', handler: routes_guild.postApiGuildWarReject },
  { method: 'POST', pattern: '/api/guild/war/signup', auth: 'token', handler: routes_guild.postApiGuildWarSignup },
  { method: 'POST', pattern: '/api/guild/war/cancel', auth: 'token', handler: routes_guild.postApiGuildWarCancel },
  { method: 'POST', pattern: '/api/guild/war/lane', auth: 'token', handler: routes_guild.postApiGuildWarLane },
  { method: 'POST', pattern: '/api/guild/war/mission', auth: 'token', handler: routes_guild.postApiGuildWarMission },
  { method: 'POST', pattern: '/api/guild/war/score', auth: 'token', handler: routes_guild.postApiGuildWarScore },
  { method: 'POST', pattern: '/api/guild/war/match', auth: 'token', handler: routes_guild.postApiGuildWarMatch },
  { method: 'POST', pattern: '/api/guild/war/settle', auth: 'token', handler: routes_guild.postApiGuildWarSettle },
  { method: 'POST', pattern: '/api/guild/war/season', auth: 'token', handler: routes_guild.postApiGuildWarSeason },
  { method: 'GET', pattern: '/api/usage', auth: 'token', handler: routes_misc.getApiUsage },
  { method: 'GET', pattern: '/api/mc/bindings', auth: 'token', handler: routes_misc.getApiMcBindings },
  { method: 'GET', pattern: '/api/mc/players', auth: 'token', handler: routes_misc.getApiMcPlayers },
  { method: 'GET', pattern: '/api/mc/quota', auth: 'token', handler: routes_misc.getApiMcQuota },
  { method: 'POST', pattern: '/api/mc/binding/add', auth: 'token', handler: routes_misc.postApiMcBindingAdd },
  { method: 'POST', pattern: '/api/mc/binding/delete', auth: 'token', handler: routes_misc.postApiMcBindingDelete },
  { method: 'POST', pattern: '/api/mc/quota/set', auth: 'token', handler: routes_misc.postApiMcQuotaSet },
  { method: 'POST', pattern: '/api/data/countdown/delete', auth: 'token', handler: routes_misc.postApiDataCountdownDelete },
  { method: 'POST', pattern: '/api/data/reset', auth: 'token', handler: routes_misc.postApiDataReset },
  { method: '*', pattern: '/api/server*', auth: 'token', handler: routes_misc.anyApiServerWildcard },
  { method: '*', pattern: '/api/mcbridge*', auth: 'token', handler: routes_misc.anyApiMcbridgeWildcard },
  { method: '*', pattern: '/api/favor*', auth: 'token', handler: routes_misc.anyApiFavorWildcard },
  { method: '*', pattern: '/api/fortune*', auth: 'token', handler: routes_misc.anyApiFortuneWildcard },
  { method: '*', pattern: '/api/fun/*', auth: 'token', handler: routes_misc.anyApiFunWildcard },
  { method: '*', pattern: '/api/minigames*', auth: 'token', handler: routes_misc.anyApiMiniGamesWildcard },
  { method: '*', pattern: '/api/soup*', auth: 'token', handler: routes_misc.anyApiSoupWildcard },
  { method: '*', pattern: '/api/mcres*', auth: 'token', handler: routes_misc.anyApiMcresWildcard },
  { method: '*', pattern: '/api/welcome*', auth: 'token', handler: routes_misc.anyApiWelcomeWildcard },
  { method: '*', pattern: '/api/poke*', auth: 'token', handler: routes_misc.anyApiPokeWildcard },
  { method: '*', pattern: '/api/pumpkin*', auth: 'token', handler: routes_misc.anyApiPumpkinWildcard },
  { method: '*', pattern: '/api/schedule*', auth: 'token', handler: routes_misc.anyApiScheduleWildcard },
  { method: '*', pattern: '/api/greeting*', auth: 'token', handler: routes_misc.anyApiGreetingWildcard },
  { method: '*', pattern: '/api/activit*', auth: 'token', handler: routes_misc.anyApiActivitWildcard },
  { method: 'GET', pattern: '/api/send/targets', auth: 'token', handler: routes_misc.getApiSendTargets },
  { method: 'POST', pattern: '/api/send/target/add', auth: 'token', handler: routes_misc.postApiSendTargetAdd },
  { method: 'POST', pattern: '/api/send/target/delete', auth: 'token', handler: routes_misc.postApiSendTargetDelete },
  { method: 'POST', pattern: '/send', auth: 'token', handler: routes_misc.postSend },
];

function resolvePage(): string {
  const candidates = [
    path.resolve(process.cwd(), 'public', 'index.html'),
    path.resolve(__dirname, '..', 'public', 'index.html'),
  ];
  return candidates.find((file) => fs.existsSync(file)) ?? candidates[0]!;
}

/**
 * 前端资源版本号：按 public/app/vue-app.css、public/app/chunks/*、index.html、
 * bj-portal / mc-items 的 mtime+size 计算，
 * 只在文件变化或重启后改变。页面里的资源链接带 ?v=，可放心长缓存。
 */
function computeAssetVersion(pagePath: string): string {
  const dir = path.dirname(pagePath);
  const files: string[] = ['index.html', 'app/vue-app.css', 'app/vue-app.js'];
  const addDir = (sub: string, filter: (name: string) => boolean): void => {
    try {
      for (const name of fs.readdirSync(path.join(dir, sub))) {
        if (filter(name)) files.push(`${sub}/${name}`);
      }
    } catch {
      // 目录不存在就跳过（不影响启动）
    }
  };
  addDir('js', (name) => name.endsWith('.js'));
  addDir('app/chunks', (name) => name.endsWith('.js'));
  const hash = createHash('sha1');
  for (const rel of files.sort()) {
    try {
      const st = fs.statSync(path.join(dir, rel));
      hash.update(`${rel}:${st.size}:${Math.trunc(st.mtimeMs)}\n`);
    } catch {
      // 单个文件缺失不影响版本号
    }
  }
  return hash.digest('hex').slice(0, 10);
}

/** 本机 HTTP 接口 + 网页管理后台，默认只监听 127.0.0.1。 */
export class LocalHttpServer {
  readonly server: Server;
  readonly log: Logger;
  private readonly pagePath = resolvePage();
  private readonly assetVersion = computeAssetVersion(this.pagePath);
  private pageAsset?: ReturnType<typeof assetFromText>;

  constructor(
    readonly bot: QQBot,
    logger: Logger,
  ) {
    this.log = logger.child('http');
    this.server = createServer((req, res) => {
      void this.handle(req, res);
    });
    // 群服互通：MC 桥接插件通过 WebSocket 连到 /bridge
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

  renderPage(req: IncomingMessage, res: ServerResponse): void {
    try {
      if (!this.pageAsset) {
        const v = this.assetVersion;
        let html = fs.readFileSync(this.pagePath, 'utf8');
        // 给本地资源链接加上版本参数，浏览器可长期缓存；文件没变时重启后 URL 也不变
        html = html.replace(/(href|src)="(\/(?:app\/vue-app\.(?:css|js)|app\/chunks\/[A-Za-z0-9_.-]+\.js))(?<q>\?[^"]*)?"/g, (_m, attr, href, q) => `${attr}="${href}?v=${v}"`);
        html = html.replace(/(<meta\s+name="asset-version"\s+content=")[^"]*(")/i, `$1${v}$2`);
        this.pageAsset = assetFromText(html);
      }
      sendTextAsset(req, res, this.pageAsset, 'text/html; charset=utf-8', 'no-cache');
    } catch (error) {
      json(res, 500, { ok: false, error: `管理页面读取失败: ${String(error)}` });
    }
  }

  /** 当前前端资源版本号（页面与 /bj-portal 资源走同一版本）。 */
  get frontendVersion(): string {
    return this.assetVersion;
  }

  private async handle(req: IncomingMessage, res: ServerResponse): Promise<void> {
    // json() 需要知道客户端是否支持 gzip：把请求挂在响应对象上（测试里直接调处理函数时没有，自动不压缩）
    (res as ServerResponse & { __req?: IncomingMessage }).__req = req;
    try {
      const url = new URL(req.url ?? '/', 'http://localhost');
      const method = req.method ?? 'GET';
      for (const route of ROUTES) {
        const params = matchRoute(route, method, url.pathname);
        if (!params) continue;
        if (route.auth === 'token' || route.auth === 'signed') {
          const token = this.bot.config.http.token;
          if (token) {
            const provided = req.headers['x-local-token'];
            const headerOk = typeof provided === 'string' && provided === token;
            // 新窗口的媒体查看 / 下载链接带不了请求头：改用短时签名，不再把长期 token 放 URL
            const signedOk = route.auth === 'signed'
              && verifyMediaSignature(url.pathname, url.searchParams, token);
            if (!headerOk && !signedOk) {
              json(res, 401, { ok: false, error: 'X-Local-Token 无效或媒体链接签名已过期' });
              return;
            }
          }
        }
        await route.handler.call(this, { req, res, url, method, query: url.searchParams, params, server: this });
        return;
      }
      json(res, 404, { ok: false, error: '未知接口' });
    } catch (error) {
      this.log.warn('HTTP 请求处理失败', { error: String(error) });
      json(res, 500, { ok: false, error: String(error instanceof Error ? error.message : error) });
    }
  }

  /** 回给前端的参数副本：API Key 只给「有没有配」和掩码，明文不出后端。 */
  redactSettings(value: RuntimeSettings): Record<string, unknown> {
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

  async handleSend(req: IncomingMessage, res: ServerResponse, body: Record<string, unknown>): Promise<void> {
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
      const card = (body.card ?? {}) as Record<string, unknown>;
      message.msg_type = 8;
      message.card = {
        type: String(card.type ?? 'tuwen'),
        content: (card.content ?? {}) as Record<string, unknown>,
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
    if (body.message_reference) message.message_reference = body.message_reference as { message_id: string };

    const result = await this.bot.sendTo(scene, openid, message);
    await this.noteTargetUsage(scene, openid);
    json(res, 200, { ok: true, result });
  }

  /** 发送成功后累加常用目标的使用次数；这里失败不影响发送结果。 */
  async noteTargetUsage(scene: Scene, openid: string): Promise<void> {
    try {
      await this.bot.db.touchSendTarget(scene, openid);
    } catch (error) {
      this.log.warn('更新常用目标使用次数失败', { error: String(error) });
    }
  }
}

