import { INTENT_FLAGS, type Config } from './config';
import type { Logger } from './logger';
import { TokenManager } from './token';
import { QQApi, ApiError, type FileUploadResult } from './api';
import {
  detectImageSource,
  prepareLocalMedia,
  fileNameFromBase64,
  mediaKindOf,
  mediaKindFromBase64,
  fileTypeOf,
  buildMediaMessage,
  MAX_MEDIA_BYTES,
  type MediaKind,
} from './image';
import { tuwenCard, withKeyboard, withQuote, type ButtonSpec } from './messages';
import { isSilk, silkFileName, toSilk } from './silk';
import { formatLocalTime, registerAttachmentLinks } from './features/msgmedia';
import { GatewayClient } from './gateway';
import { WebhookReceiver } from './webhook';
import { Router } from './router';
import { LocalHttpServer } from './http';
import { toMessageContext } from './context';
import { Dedupe } from './utils';
import { asObj, payloadData, type GatewayPayload, type MessageContext, type OutgoingMessage, type Scene, type SendResult } from './types';
import type { Plugin } from './plugins';
import { NullDatabase, type BotDatabase } from './db';
import { SettingsStore } from './settings';
import { DEPRECATED_GROUP_EVENTS, OFFICIAL_GROUP_EVENTS, describeOfficialEvent } from './official';

const EXPIRED_MSG_CODES = new Set([304026, 304027, 40034005]);

/** 已发消息最多留多少条，防止长跑进程内存无限涨。 */
const SENT_LOG_LIMIT = 200;

/** 机器人自己发出去的一条消息（只留内存，进程重启就清空）。 */
export interface SentMessageRecord {
  id: string;
  /** 官方返回的 ext_info.ref_idx，可用于匹配用户「引用回复」的那条。 */
  refIdx?: string;
  scene: Scene;
  openid: string;
  summary: string;
  at: number;
}

/** 给已发消息留一句人看得懂的摘要，方便 /撤回列表 里挑。 */
function summarizeOutgoing(message: OutgoingMessage): string {
  const raw = message.content ?? message.markdown?.content ?? '';
  const text = String(raw)
    .replace(/<@!?[^>]+>/g, '@群友')
    .replace(/\s+/g, ' ')
    .trim();
  if (text) return text.slice(0, 40);
  if (message.card) return '[卡片]';
  if (message.media) return '[媒体]';
  return '[消息]';
}

/** 非消息类事件：只记审计 + 交给插件，不进命令路由。 */
const NON_MESSAGE_EVENTS = new Set([
  'GROUP_MEMBER_ADD', 'GROUP_MEMBER_REMOVE', 'GROUP_JOIN_REQUEST',
  'INTERACTION_CREATE',
  // 20261211 群机器人状态与权限事件（Intent GROUP_AND_C2C_EVENT，默认已订阅）
  ...OFFICIAL_GROUP_EVENTS,
  // 20261218 下线的两个事件仍兼容接收，只在描述里标注
  ...DEPRECATED_GROUP_EVENTS,
  'MESSAGE_AUDIT_PASS', 'MESSAGE_AUDIT_REJECT',
  'MESSAGE_REACTION_ADD', 'MESSAGE_REACTION_REMOVE',
  'GUILD_CREATE', 'GUILD_UPDATE', 'GUILD_DELETE',
  'CHANNEL_CREATE', 'CHANNEL_UPDATE', 'CHANNEL_DELETE',
  'GUILD_MEMBER_ADD', 'GUILD_MEMBER_UPDATE', 'GUILD_MEMBER_REMOVE',
  'AUDIO_START', 'AUDIO_FINISH',
  'LIVE_CHANNEL_MEMBER_ENTER', 'LIVE_CHANNEL_MEMBER_EXIT',
  'FORUM_THREAD_CREATE', 'FORUM_THREAD_UPDATE', 'FORUM_THREAD_DELETE',
  'FORUM_POST_CREATE', 'FORUM_POST_DELETE', 'FORUM_REPLY_CREATE', 'FORUM_REPLY_DELETE',
]);

function describeEvent(payload: GatewayPayload): string {
  const d = payloadData(payload);
  // 官方 20261211 / 20261218 的新事件优先走专门的人话描述
  const official = describeOfficialEvent(payload.t, d);
  if (official) return official;
  const name = d.username ?? d.member_nickname ?? d.nickname ?? asObj(d.user).username ?? '';
  switch (payload.t) {
    case 'GROUP_MEMBER_ADD': return `${name || d.member_openid || '成员'} 加入群聊`;
    case 'GROUP_MEMBER_REMOVE': return `${name || d.member_openid || '成员'} 退出群聊`;
    case 'GROUP_JOIN_REQUEST': return `${name || d.member_openid || '用户'} 申请入群（${d.join_request_id ?? ''}）`;
    case 'INTERACTION_CREATE': return `按钮/菜单交互：${asObj(asObj(d.data).resolved).button_id ?? d.button_id ?? asObj(d.data).button_id ?? ''}`;
    case 'MESSAGE_AUDIT_PASS': return '消息审核通过';
    case 'MESSAGE_AUDIT_REJECT': return '消息审核驳回';
    case 'MESSAGE_REACTION_ADD': return `新增表态：${asObj(d.emoji).name ?? asObj(d.emoji).id ?? ''}`;
    case 'MESSAGE_REACTION_REMOVE': return `移除表态：${asObj(d.emoji).name ?? asObj(d.emoji).id ?? ''}`;
    default: return payload.t ?? '未知事件';
  }
}

export class QQBot {
  readonly tokens: TokenManager;
  readonly api: QQApi;
  readonly gateway: GatewayClient;
  readonly router: Router;
  readonly plugins: Plugin[] = [];
  readonly startedAt = Date.now();
  eventCount = 0;
  /** 由入口注入，全部运行时数据的持久化层。 */
  db: BotDatabase = new NullDatabase();
  /** 由入口注入，供网页管理后台查看最近日志。 */
  logger?: Logger;
  /** 由入口注入，Plan 玩家库只读查询（查 ID/中文）。 */
  plan?: import('./plan').PlanLookup;
  /** 网页后台可改的运行参数（闲聊/小游戏），改完即时生效。 */
  settings: SettingsStore;
  /** 由入口注入，自研群服互通网关（MCQQBotBridge 插件连这里）。 */
  mcBridgeHub?: import('./mcbridgehub').McBridgeHub;

  private http?: LocalHttpServer;
  private webhook?: WebhookReceiver;
  private readonly interactionHandlers = new Map<string, (payload: GatewayPayload) => void | Promise<void>>();
  private readonly dedupe = new Dedupe();
  private readonly replySeq = new Map<string, number>();
  /** 每个群最近一次拉官方名单的时间，防止反复进群 / 多次触发把接口打爆。 */
  private readonly rosterSyncAt = new Map<string, number>();
  /** 机器人自己发出去的消息留底，供 /撤回 不带 ID 时使用。 */
  private readonly sentLog: SentMessageRecord[] = [];
  private readonly log: Logger;

  constructor(
    readonly config: Config,
    logger: Logger,
  ) {
    this.log = logger.child('bot');
    this.tokens = new TokenManager(config, logger);
    this.api = new QQApi(config, this.tokens, logger);
    this.gateway = new GatewayClient(config, this.api, this.tokens, logger);
    this.router = new Router(config, logger);
    this.settings = new SettingsStore(config);
  }

  get uptimeMs(): number {
    return Date.now() - this.startedAt;
  }

  /** Webhook 模式下没有网关长连接，用回调服务是否监听表示在线。 */
  isConnected(): boolean {
    return this.config.webhook.enabled ? Boolean(this.webhook?.isConnected()) : this.gateway.isConnected();
  }

  /** 注册按钮 / 快捷菜单回调，按按钮 id 精确匹配。 */
  onInteraction(buttonId: string, handler: (payload: GatewayPayload) => void | Promise<void>): void {
    this.interactionHandlers.set(buttonId, handler);
  }

  async start(): Promise<void> {
    if (this.config.dryRun) return;

    if (this.config.webhook.enabled) {
      this.webhook = new WebhookReceiver({
        secret: this.config.clientSecret,
        host: this.config.webhook.host,
        port: this.config.webhook.port,
        path: this.config.webhook.path,
        logger: this.logger ?? this.log,
        onEvent: (payload) => void this.onDispatch(payload),
      });
      this.webhook.start();
    } else {
      this.gateway.on('error', (error: unknown) => {
        this.log.error('网关错误', { error: String(error) });
      });
      this.gateway.on('dispatch', (payload: GatewayPayload) => {
        void this.onDispatch(payload);
      });
    }

    if (this.config.http.enabled) {
      this.http = new LocalHttpServer(this, this.log);
      this.http.start();
    }

    await this.tokens.get();
    if (!this.config.webhook.enabled) void this.gateway.start();
    if (this.config.webhook.enabled) {
      this.log.warn(
        'Webhook 模式：新人欢迎与退群记录依赖 QQ 开放平台勾选「其他群友状态事件」下的' +
        '「群用户添加（GROUP_MEMBER_ADD）」「群用户移除（GROUP_MEMBER_REMOVE）」；没勾选就收不到进群/退群事件，' +
        '只能靠后台「同步群成员」按官方名单对账。',
      );
    } else if ((this.config.intents & INTENT_FLAGS.GROUP_MEMBER) === 0) {
      this.log.warn(
        '未订阅群成员变动事件（GROUP_MEMBER / 官方名 GROUP_MEMBER_EVENT，1<<24）：进群/退群不会实时更新档案，' +
        '也没有新人欢迎与退群记录；只能靠后台「同步群成员」比对。' +
        '需在 QQ 开放平台勾选「其他群友状态事件」（群用户添加/群用户移除），' +
        '并在 .env 的 QQBOT_INTENTS 追加 GROUP_MEMBER 后重启。',
      );
    }
    this.log.info('机器人已启动', {
      appId: this.config.appId,
      transport: this.config.webhook.enabled ? 'webhook' : 'websocket',
    });
  }

  stop(): void {
    this.gateway.stop();
    this.webhook?.stop();
    this.http?.stop();
    this.log.info('机器人已停止');
  }

  isAdmin(ctx: MessageContext): boolean {
    if (ctx.scene === 'group' && (ctx.role === 'owner' || ctx.role === 'admin')) return true;
    return this.config.adminUsers.has(ctx.userOpenid) ||
      (ctx.memberOpenid ? this.config.adminUsers.has(ctx.memberOpenid) : false);
  }

  /**
   * 统一发送出口：发成功就记一条「已发消息」，供 /撤回 不带 ID 时倒序找回。
   * 官方 message_id 不会出现在 QQ 客户端里，只能由机器人自己留底。
   */
  async sendTo(scene: Scene, openid: string, message: OutgoingMessage): Promise<SendResult> {
    const result = scene === 'group'
      ? await this.api.sendGroupMessage(openid, message)
      : await this.api.sendC2CMessage(openid, message);
    this.rememberSent(scene, openid, message, result);
    return result;
  }

  /** 当前会话最近发出去的消息，最新在前。 */
  recentSent(scene: Scene, openid: string, limit = 10): SentMessageRecord[] {
    const target = String(openid ?? '');
    return this.sentLog
      .filter((item) => item.scene === scene && item.openid === target)
      .slice(-Math.max(1, Math.min(50, limit)))
      .reverse();
  }

  /** 用被引用消息的 ref_idx 找回机器人自己那条（用户引用回复 /撤回 时用）。 */
  findSentByRef(scene: Scene, openid: string, refIdx: string): SentMessageRecord | undefined {
    if (!refIdx) return undefined;
    const target = String(openid ?? '');
    for (let i = this.sentLog.length - 1; i >= 0; i -= 1) {
      const item = this.sentLog[i]!;
      if (item.scene === scene && item.openid === target && item.refIdx === refIdx) return item;
    }
    return undefined;
  }

  /** 撤回成功后把它从留底里删掉，避免重复撤。 */
  forgetSent(messageId: string): void {
    const index = this.sentLog.findIndex((item) => item.id === messageId);
    if (index >= 0) this.sentLog.splice(index, 1);
  }

  private rememberSent(
    scene: Scene,
    openid: string,
    message: OutgoingMessage,
    result: SendResult,
  ): void {
    const id = String(result?.id ?? '').trim();
    if (!id) return;
    this.sentLog.push({
      id,
      refIdx: result.ext_info?.ref_idx ? String(result.ext_info.ref_idx) : undefined,
      scene,
      openid: String(openid ?? ''),
      summary: summarizeOutgoing(message),
      at: Date.now(),
    });
    if (this.sentLog.length > SENT_LOG_LIMIT) {
      this.sentLog.splice(0, this.sentLog.length - SENT_LOG_LIMIT);
    }
  }

  async reply(ctx: MessageContext, text: string): Promise<SendResult> {
    return this.replyWith(ctx, { msg_type: 0, content: text });
  }

  async replyMarkdown(ctx: MessageContext, content: string): Promise<SendResult> {
    return this.replyWith(ctx, { msg_type: 2, markdown: { content } });
  }

  /** 引用某条消息回复；messageId 来自收到消息的 ext.msg_idx。 */
  async replyQuoted(ctx: MessageContext, text: string, messageId: string): Promise<SendResult> {
    return this.replyWith(ctx, withQuote({ msg_type: 0, content: text }, messageId));
  }

  /** 发送带按钮的文本或 Markdown 消息。 */
  async replyWithButtons(
    ctx: MessageContext,
    content: string,
    rows: ButtonSpec[][],
    options: { markdown?: boolean; groupId?: string; quoteMessageId?: string } = {},
  ): Promise<SendResult> {
    let message = withKeyboard(content, rows, options);
    if (options.quoteMessageId) message = withQuote(message, options.quoteMessageId);
    return this.replyWith(ctx, message);
  }

  /** 发送 msg_type=8 图文卡片。url 与 picUrl 必须是 https。 */
  async replyCard(
    ctx: MessageContext,
    title: string,
    description: string,
    url: string,
    picUrl: string,
  ): Promise<SendResult> {
    return this.replyWith(ctx, tuwenCard(title, description, url, picUrl));
  }

  /** 撤回机器人自己发的消息（群/私聊接口不同）。 */
  recallMessage(scene: Scene, openid: string, messageId: string): Promise<SendResult> {
    if (!messageId) return Promise.reject(new Error('消息 ID 不能为空'));
    return scene === 'group'
      ? this.api.recallGroupMessage(openid, messageId)
      : this.api.recallC2CMessage(openid, messageId);
  }

  /**
   * 上传媒体并回复到当前会话。source 支持公网 URL、base64 或本地路径；
   * 图片（含 GIF/WebP/BMP）与视频按扩展名或魔数自动识别。
   * 被动回复过期时自动降级为主动消息（复用 replyWith 的降级逻辑）。
   */
  async replyMedia(ctx: MessageContext, source: string, mediaType?: MediaKind): Promise<SendResult> {
    const fileInfo = await this.uploadMedia(ctx.scene, ctx.targetOpenid, source, mediaType);
    const message = buildMediaMessage(fileInfo, {
      msgId: ctx.msgId,
      msgSeq: this.nextSeq(ctx.msgId),
    });
    try {
      return await this.sendTo(ctx.scene, ctx.targetOpenid, message);
    } catch (error) {
      if (error instanceof ApiError && error.code !== undefined && EXPIRED_MSG_CODES.has(error.code)) {
        this.log.warn('媒体被动回复已过期，改用主动消息', { code: error.code });
        delete message.msg_id;
        delete message.msg_seq;
        return this.sendTo(ctx.scene, ctx.targetOpenid, message);
      }
      throw error;
    }
  }

  /** 旧名保留：replyMedia 的别名。 */
  replyImage(ctx: MessageContext, source: string): Promise<SendResult> {
    return this.replyMedia(ctx, source);
  }

  /** 主动发送媒体到指定会话。source 支持公网 URL、base64 或本地路径。 */
  async sendMedia(scene: Scene, openid: string, source: string, mediaType?: MediaKind): Promise<SendResult> {
    const fileInfo = await this.uploadMedia(scene, openid, source, mediaType);
    return this.sendTo(scene, openid, buildMediaMessage(fileInfo));
  }

  /** 旧名保留：sendMedia 的别名。 */
  sendImage(scene: Scene, openid: string, source: string): Promise<SendResult> {
    return this.sendMedia(scene, openid, source);
  }

  /** 上传图片/视频/语音/文件到指定会话，返回 file_info（群聊与私聊上传接口不互通）。 */
  async uploadMedia(scene: Scene, openid: string, source: string, mediaType?: MediaKind): Promise<string> {
    const detected = detectImageSource(source);
    let mediaKind: MediaKind;
    let result: FileUploadResult;

    if (detected.kind === 'url') {
      mediaKind = mediaType ?? mediaKindOf(detected.value);
      const linkIsSilk = /\.silk(\?|#|$)/i.test(detected.value);
      if (mediaKind === 'audio' && !linkIsSilk) {
        // 语音只认 SILK：外链多半是 mp3/wav，先下载再转码，不然官方报 40034002
        const raw = await this.downloadMedia(detected.value);
        const silk = await toSilk(raw);
        this.log.info('语音转码 SILK', { from: 'url', bytes: silk.data.length, truncated: silk.truncated });
        const fileType = fileTypeOf('audio');
        const base64 = silk.data.toString('base64');
        result = scene === 'group'
          ? await this.api.uploadGroupFileByData(openid, base64, silkFileName(this.fileNameFromUrl(detected.value)), fileType)
          : await this.api.uploadC2CFileByData(openid, base64, silkFileName(this.fileNameFromUrl(detected.value)), fileType);
      } else {
        const fileType = fileTypeOf(mediaKind);
        result = scene === 'group'
          ? await this.api.uploadGroupFileByUrl(openid, detected.value, fileType)
          : await this.api.uploadC2CFileByUrl(openid, detected.value, fileType);
      }
    } else {
      const prepared = detected.kind === 'base64'
        ? {
            base64: detected.value,
            fileName: mediaType === 'file' ? 'file.bin' : fileNameFromBase64(detected.value),
            mediaKind: mediaType ?? mediaKindFromBase64(detected.value),
          }
        : prepareLocalMedia(detected.value, mediaType);
      if (!prepared.base64) throw new Error('媒体数据为空');
      if (Buffer.byteLength(prepared.base64, 'utf8') > MAX_MEDIA_BYTES * 2) {
        throw new Error('base64 数据过大，直传上限约 5MB，请压缩或改用公网 URL');
      }
      mediaKind = mediaType ?? prepared.mediaKind;
      let base64 = prepared.base64;
      let fileName = prepared.fileName;
      if (mediaKind === 'audio') {
        const raw = Buffer.from(base64, 'base64');
        if (!isSilk(raw)) {
          const silk = await toSilk(raw);
          this.log.info('语音转码 SILK', { from: 'local', bytes: silk.data.length, truncated: silk.truncated });
          base64 = silk.data.toString('base64');
          fileName = silkFileName(fileName);
        }
      }
      const fileType = fileTypeOf(mediaKind);
      result = scene === 'group'
        ? await this.api.uploadGroupFileByData(openid, base64, fileName, fileType)
        : await this.api.uploadC2CFileByData(openid, base64, fileName, fileType);
    }

    if (!result.file_info) {
      throw new Error(`媒体上传未返回 file_info: ${result.message ?? JSON.stringify(result).slice(0, 120)}`);
    }
    this.log.info('媒体上传成功', { scene, mediaKind, ttl: result.ttl });
    return result.file_info;
  }

  /** 下载公网媒体（语音转码用），带 30MB 上限和 20 秒超时。 */
  private async downloadMedia(url: string): Promise<Buffer> {
    let response: Response;
    try {
      response = await fetch(url, { signal: AbortSignal.timeout(20000) });
    } catch (error) {
      throw new Error(`媒体下载失败: ${error instanceof Error ? error.message : String(error)}`);
    }
    if (!response.ok) throw new Error(`媒体下载失败: HTTP ${response.status}`);
    const length = Number(response.headers.get('content-length') ?? 0);
    if (length > 30 * 1024 * 1024) throw new Error('媒体文件超过 30MB 上限');
    const buffer = Buffer.from(await response.arrayBuffer());
    if (!buffer.length) throw new Error('媒体下载为空');
    return buffer;
  }

  private fileNameFromUrl(url: string): string {
    try {
      const pathname = new URL(url).pathname;
      const base = pathname.split('/').filter(Boolean).pop() ?? '';
      return base || 'voice';
    } catch {
      return 'voice';
    }
  }

  /** 旧名保留：uploadMedia 的别名。 */
  uploadImage(scene: Scene, openid: string, source: string): Promise<string> {
    return this.uploadMedia(scene, openid, source);
  }

  private async replyWith(ctx: MessageContext, message: OutgoingMessage): Promise<SendResult> {
    const payload: OutgoingMessage = {
      ...message,
      msg_id: ctx.msgId,
      msg_seq: this.nextSeq(ctx.msgId),
    };
    try {
      return await this.sendTo(ctx.scene, ctx.targetOpenid, payload);
    } catch (error) {
      if (error instanceof ApiError && error.code !== undefined && EXPIRED_MSG_CODES.has(error.code)) {
        this.log.warn('被动回复已过期，改用主动消息', { code: error.code });
        delete payload.msg_id;
        delete payload.msg_seq;
        return this.sendTo(ctx.scene, ctx.targetOpenid, payload);
      }
      throw error;
    }
  }

  private nextSeq(msgId: string): number {
    const next = (this.replySeq.get(msgId) ?? 0) + 1;
    this.replySeq.set(msgId, Math.min(next, 50));
    if (this.replySeq.size > 10_000) {
      const oldest = this.replySeq.keys().next().value;
      if (oldest) this.replySeq.delete(oldest);
    }
    return next;
  }

  private async onDispatch(payload: GatewayPayload): Promise<void> {
    this.eventCount += 1;
    if (payload.t === 'GROUP_ADD_ROBOT') {
      const groupOpenid = payloadData(payload).group_openid as string | undefined;
      void this.recordEvent(payload, '机器人被加入群聊');
      this.log.info('机器人被加入群聊', { groupOpenid });
      if (groupOpenid) {
        try {
          const groupConfig = await this.db.getGroupConfig(groupOpenid);
          const welcomeEnabled = groupConfig?.welcomeEnabled ?? this.config.welcomeEnabled;
          if (welcomeEnabled) {
            const welcomeText = groupConfig?.welcomeText || this.config.welcomeText;
            // 走统一出口，欢迎语也留底，出问题能被 /撤回 撤掉
            await this.sendTo('group', groupOpenid, {
              msg_type: 0,
              content: welcomeText,
              event_id: payload.id,
            });
          }
        } catch (error) {
          this.log.warn('入群欢迎消息发送失败', { error: String(error) });
        }
        // 刚进新群：顺手拉一遍官方成员名单，档案里立刻有整群人（失败只记日志）
        void this.syncRoster(groupOpenid).catch((error: unknown) => {
          this.log.warn('进群后同步成员名单失败', { groupOpenid, error: String(error) });
        });
      }
      return;
    }
    if (payload.t === 'GROUP_DEL_ROBOT') {
      void this.recordEvent(payload, '机器人被移出群聊');
      this.log.info('机器人被移出群聊', { groupOpenid: payloadData(payload).group_openid });
      return;
    }

    if (payload.t && NON_MESSAGE_EVENTS.has(payload.t)) {
      await this.handleNonMessageEvent(payload);
      return;
    }

    const ctx = toMessageContext(payload);
    if (!ctx) {
      // 认不出的调度事件也落库，避免「什么都没记」的黑洞；连接握手类不算业务事件
      if (payload.t && payload.t !== 'READY' && payload.t !== 'RESUMED') {
        this.log.debug('未识别的调度事件，已记录', { event: payload.t });
        void this.recordEvent(payload, describeEvent(payload));
      }
      return;
    }
    if (ctx.isBot) return;
    if (ctx.scene === 'group' && this.config.allowedGroups.size > 0 && !this.config.allowedGroups.has(ctx.targetOpenid)) {
      this.log.debug('群聊不在白名单，已忽略', { groupOpenid: ctx.targetOpenid });
      return;
    }
    if (!this.dedupe.check(ctx.dedupeKey)) {
      this.log.debug('重复事件，已忽略', { msgId: ctx.msgId });
      return;
    }

    this.log.info('收到消息', { scene: ctx.scene, from: ctx.authorName, content: ctx.content.slice(0, 80) });
    void this.db.insertMessage(ctx)
      .then(() => {
        // 附件（图片 / 视频 / 语音 / 文件）收到就登记进图库（只记链接不下载，界面上显示预计过期时间）
        if (!ctx.attachments || ctx.attachments.length === 0) return undefined;
        const receivedAt = formatLocalTime(new Date());
        const forGallery = (ctx.attachments ?? []).map((item) => ({
          url: item.url,
          contentType: item.content_type ?? '',
          filename: item.filename ?? '',
          size: item.size,
          width: item.width,
          height: item.height,
        }));
        return registerAttachmentLinks(this.db, forGallery, receivedAt).catch(() => undefined);
      })
      .catch((error: unknown) => this.onMessageStoreFailed(ctx, error));
    void this.db.upsertMember(ctx).catch(() => {});
    if (ctx.mentionAvatars?.length && typeof this.db.saveMemberAvatars === 'function') {
      void this.db.saveMemberAvatars(ctx.mentionAvatars).catch(() => {});
    }
    for (const plugin of this.plugins) {
      try {
        if (await plugin.onMessage?.(ctx, this)) return;
      } catch (error) {
        this.log.error('插件处理失败', { plugin: plugin.name, error: String(error) });
      }
    }
    await this.router.handle(ctx, this);
  }

  /**
   * 消息入库失败时：先记一条 warn（以前静默吞掉，导致后台看不到任何消息也查不出原因），
   * 再把原始事件落到 bot_events，保证消息内容不会丢。
   */
  private async onMessageStoreFailed(ctx: MessageContext, error: unknown): Promise<void> {
    const message = error instanceof Error ? error.message : String(error);
    this.log.warn('消息入库失败，已转存事件表', {
      scene: ctx.scene,
      msgId: ctx.msgId,
      error: message.slice(0, 200),
    });
    try {
      await this.db.insertEvent({
        eventType: 'MESSAGE_STORE_FAILED',
        scene: ctx.scene,
        groupOpenid: ctx.scene === 'group' ? ctx.targetOpenid : '',
        userOpenid: ctx.userOpenid,
        summary: `${ctx.authorName}: ${ctx.content.slice(0, 200)} | 失败: ${message.slice(0, 200)}`,
        rawJson: JSON.stringify(ctx.payload ?? {}).slice(0, 60000),
      });
    } catch {
      // 兜底也失败就只剩日志，不能影响主流程
    }
  }

  /** 事件落库，失败静默：审计不能影响机器人主流程。 */
  private async recordEvent(payload: GatewayPayload, summary: string): Promise<void> {
    const d = payloadData(payload);
    const userOpenid = d.member_openid ?? d.user_openid ?? asObj(d.author).member_openid ?? asObj(d.author).id ?? asObj(d.user).id ?? '';
    try {
      await this.db.insertEvent({
        eventType: payload.t ?? 'UNKNOWN',
        scene: d.group_openid ? 'group' : d.user_openid ? 'c2c' : '',
        groupOpenid: String(d.group_openid ?? ''),
        userOpenid: String(userOpenid),
        summary,
        rawJson: JSON.stringify(d),
      });
    } catch (error) {
      this.log.debug('事件落库失败', { event: payload.t, error: String(error) });
    }
  }

  /** 进群 / 退群：只动归属状态，不删档——历史发言、积分、公会都还在。 */
  private async trackGroupMembership(payload: GatewayPayload): Promise<void> {
    const d = payloadData(payload);
    const openid = String(d.member_openid ?? d.user_openid ?? asObj(d.author).member_openid ?? '');
    const groupOpenid = String(d.group_openid ?? '');
    if (!openid || !groupOpenid) return;
    const name = String(d.nickname ?? d.username ?? d.member_nickname ?? '');
    try {
      if (payload.t === 'GROUP_MEMBER_ADD') {
        await this.db.markMemberJoined(openid, groupOpenid, name);
        this.log.info('群友进群，已记入档案', { groupOpenid, openid });
      } else {
        const wasActive = await this.db.markMemberLeft(openid, groupOpenid);
        this.log.info('群友退群，档案标记为已退群', { groupOpenid, openid, wasActive });
      }
    } catch (error) {
      this.log.warn('群成员变动写档案失败', { event: payload.t, error: String(error) });
    }
  }

  /**
   * 用官方完整名单对齐本地档案：名单里有的补档并标「在群」、更新本群昵称 / 身份 / 入群时间；
   * 名单里没有的标「已退群」。官方名单已分页拉全，才做这一次对账。
   * 机器人刚进群会自动跑一次；后台「同步群成员」也走这里。同群 5 分钟内不重复拉（force 强制）。
   */
  async syncRoster(groupOpenid: string, force = false): Promise<{ fetched: number; added: number; left: number }> {
    const group = String(groupOpenid ?? '').trim();
    if (!group) return { fetched: 0, added: 0, left: 0 };
    const last = this.rosterSyncAt.get(group) ?? 0;
    if (!force && Date.now() - last < 5 * 60_000) return { fetched: 0, added: 0, left: 0 };
    this.rosterSyncAt.set(group, Date.now());
    const list = await this.api.listGroupMembers(group);
    // 官方成员列表带 username / member_role / joined_at：一并写回「本群群名片 / 群身份 / 入群时间」
    const added = await this.db.ensureMembers(
      list.map((item) => ({ openid: item.openid, name: item.name, role: item.role, joinedAt: item.joinedAt })),
      group,
    );
    // 名单全部拉齐后才做一次对账（名单为空/过少时 markMissingMembers 自己会跳过）
    const left = await this.db.markMissingMembers(group, list.map((item) => item.openid));
    if (added || left) {
      this.log.info('群成员档案已对齐', { groupOpenid: group, fetched: list.length, added, left });
    }
    return { fetched: list.length, added, left };
  }

  /**
   * 后台批量踢出群成员：走官方 POST /v2/groups/{group_openid}/batch_remove_members
   * （官方单次上限 20 个 openid），超过自动分批；成功的标记成「已被踢出」（档案保留），失败的带原因回来。
   */
  async kickGroupMembers(
    groupOpenid: string,
    openids: string[],
    by = '后台批量踢出',
  ): Promise<{ removed: string[]; failed: Array<{ openid: string; error: string }>; batches: number }> {
    const group = String(groupOpenid ?? '').trim();
    const ids = [...new Set((openids ?? []).map((id) => String(id ?? '').trim()).filter(Boolean))].slice(0, 500);
    const removed: string[] = [];
    const failed: Array<{ openid: string; error: string }> = [];
    let batches = 0;
    if (!group || ids.length === 0) return { removed, failed, batches };
    for (let i = 0; i < ids.length; i += 20) {
      const chunk = ids.slice(i, i + 20);
      batches += 1;
      try {
        const result = await this.api.batchRemoveGroupMembers(group, chunk);
        if (String(result?.remove_members_result ?? '') === 'success') {
          await this.db.markMembersKicked(group, chunk, by);
          removed.push(...chunk);
        } else {
          const detail = JSON.stringify(result ?? {}).slice(0, 120);
          for (const id of chunk) failed.push({ openid: id, error: `官方未确认成功：${detail}` });
        }
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        for (const id of chunk) failed.push({ openid: id, error: message });
      }
      if (i + 20 < ids.length) await new Promise((resolve) => setTimeout(resolve, 300));
    }
    if (removed.length || failed.length) {
      this.log.info('后台批量踢出群成员', { groupOpenid: group, removed: removed.length, failed: failed.length, batches });
    }
    return { removed, failed, batches };
  }

  private async handleNonMessageEvent(payload: GatewayPayload): Promise<void> {
    const summary = describeEvent(payload);
    this.log.info('收到事件', { event: payload.t, summary });
    void this.recordEvent(payload, summary);

    // 群成员进出：写进群友档案（标记在群 / 已退群），历史发言与积分都保留
    if (payload.t === 'GROUP_MEMBER_ADD' || payload.t === 'GROUP_MEMBER_REMOVE') {
      await this.trackGroupMembership(payload);
    }

    if (payload.t === 'INTERACTION_CREATE') {
      const d = payloadData(payload);
      const buttonId = String(asObj(asObj(d.data).resolved).button_id ?? d.button_id ?? asObj(d.data).button_id ?? '');
      const handler = buttonId && this.interactionHandlers.get(buttonId);
      if (handler) {
        try {
          await handler(payload);
        } catch (error) {
          this.log.error('按钮回调处理失败', { buttonId, error: String(error) });
        }
      } else {
        this.log.debug('按钮未注册回调', { buttonId });
      }
    }

    for (const plugin of this.plugins) {
      try {
        await plugin.onEvent?.(payload, this);
      } catch (error) {
        this.log.error('插件事件处理失败', { plugin: plugin.name, event: payload.t, error: String(error) });
      }
    }
  }
}
