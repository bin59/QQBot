/**
 * 自研 EasyBot 主程序侧的桥接网关：让现有的 EasyBot 2.x 服务端插件（Bukkit / Velocity 等）
 * 直接连到本机器人，复用它的聊天/进退服/死亡上报和游戏内绑定命令。
 *
 * 协议来自 easybot-team/easybot-bridge（JSON over WebSocket）：
 *   服务端先发 Hello(0)，插件回 Identify(1)，服务端回 IdentifySuccess(3)；
 *   之后双方用 Packet(4) 发请求（带 callback_id），接收方用 CallBack(5) 回结果。
 */
import type { Server as HttpServer } from 'node:http';
import crypto from 'node:crypto';
import WebSocket, { WebSocketServer, type RawData } from 'ws';
import type { Logger } from './logger';
import type { BotDatabase, McBindingRow } from './db';
import type { McBridgeServerConfig, RuntimeSettings } from './settings';

const OP = {
  Hello: 0,
  Identify: 1,
  HeartBeat: 2,
  IdentifySuccess: 3,
  Packet: 4,
  CallBack: 5,
} as const;

/** 数字绑定码（踢出提示里的 4 位码）默认有效期（分钟）；后台「群服互通」可按服务器改 loginCodeMinutes。 */
export const DEFAULT_LOGIN_CODE_MINUTES = 15;

/**
 * 强制绑定踢出提示：支持 {code}（短数字绑定码）、{player}（玩家名）、{minutes}（有效期分钟，同 {ttl}）。
 * 提示里没写 {code} 自动补一行绑定码；没写 {minutes} 且也没提有效期/分钟/过期，自动补一行有效期说明。
 */
export function renderKickMessage(template: string, code: string, player: string, ttlMin = DEFAULT_LOGIN_CODE_MINUTES): string {
  const raw = String(template ?? '');
  const hasCode = raw.includes('{code}');
  const hasMinutes = /\{(?:minutes|ttl)\}/.test(raw);
  let out = raw
    .replace(/\{code\}/g, code || '')
    .replace(/\{player\}/g, player || '')
    .replace(/\{(?:minutes|ttl)\}/g, String(ttlMin));
  if (code && !hasCode) {
    out = (out ? out + '\n' : '') + `本次绑定码：【${code}】，在 QQ 群发送「绑定 ${code}」即可绑定角色。`;
  }
  if (code && !hasMinutes && !/分钟|有效期|过期/.test(out)) {
    out = (out ? out + '\n' : '') + `绑定码 ${ttlMin} 分钟内有效，过期重新进服即可刷新。`;
  }
  return out.slice(0, 300);
}

export type BridgeGameEvent =
  | { kind: 'chat'; serverId: string; player: string; message: string }
  | { kind: 'join'; serverId: string; player: string }
  | { kind: 'leave'; serverId: string; player: string }
  | { kind: 'death'; serverId: string; player: string; message: string; killer?: string };

export interface PendingBind {
  code: string;
  serverId: string;
  playerName: string;
  uuid: string;
  expiresAt: number;
}

export interface BridgeServerState extends McBridgeServerConfig {
  connected: boolean;
  pluginVersion: string;
  serverDescription: string;
  players: string[];
  lastSeen: number;
  pendingBinds: number;
}

interface BridgeConn {
  serverId: string;
  ws: WebSocket;
  pluginVersion: string;
  serverDescription: string;
  lastSeen: number;
  players: Map<string, string>;
  alive: boolean;
}

/** EasyBot 插件 PLAYER_LIST 返回的一个在线玩家。 */
export interface BridgeOnlinePlayer {
  name: string;
  uuid: string;
  /** 基岩版玩家（插件上报的 bedrock 标记，或者名字以 . 开头） */
  bedrock: boolean;
}

/** EasyBot 插件 GET_SERVER_INFO 返回的服务器信息。 */
export interface BridgeServerInfo {
  serverName: string;
  serverVersion: string;
  pluginVersion: string;
  hasGeyser: boolean;
  onlineMode: boolean;
}

export interface McBridgeHubOptions {
  settings: () => RuntimeSettings;
  db: BotDatabase;
  log: Logger;
  /** 测试用：指定后不校验绑定/成员查询，直接走 db */
  now?: () => number;
}

export class McBridgeHub {
  private wss: WebSocketServer | null = null;
  private readonly conns = new Map<string, BridgeConn>();
  private eventHandler: ((event: BridgeGameEvent) => void) | null = null;
  private readonly pending = new Map<string, PendingBind>();
  /** 最近尝试登录的玩家（即使被强制绑定踢出也会记一笔），带短数字绑定码，供群里「绑定 4821 / 绑定 游戏名」。 */
  private readonly recentLogins = new Map<string, Map<string, { name: string; uuid: string; ip: string; code: string; at: number }>>();
  private readonly pendingCalls = new Map<string, { resolve: (value: Record<string, unknown>) => void; reject: (error: Error) => void; timer: NodeJS.Timeout }>();
  private pingTimer: NodeJS.Timeout | null = null;
  private readonly now: () => number;

  constructor(private readonly options: McBridgeHubOptions) {
    this.now = options.now ?? (() => Date.now());
  }

  setEventHandler(handler: ((event: BridgeGameEvent) => void) | null): void {
    this.eventHandler = handler;
  }

  attach(server: HttpServer): void {
    if (this.wss) return;
    const wss = new WebSocketServer({ noServer: true });
    this.wss = wss;
    server.on('upgrade', (req, socket, head) => {
      let pathname = '';
      try {
        pathname = new URL(req.url ?? '/', 'http://localhost').pathname;
      } catch {
        socket.destroy();
        return;
      }
      if (pathname !== '/bridge') {
        socket.destroy();
        return;
      }
      wss.handleUpgrade(req, socket, head, (ws) => {
        wss.emit('connection', ws, req);
      });
    });
    wss.on('connection', (ws) => this.onConnection(ws));
    this.pingTimer = setInterval(() => {
      for (const conn of this.conns.values()) {
        if (!conn.alive) {
          conn.ws.terminate();
          continue;
        }
        conn.alive = false;
        try {
          conn.ws.ping();
        } catch {
          // ignore
        }
      }
    }, 30000);
    this.pingTimer.unref?.();
  }

  stop(): void {
    if (this.pingTimer) clearInterval(this.pingTimer);
    this.pingTimer = null;
    for (const conn of this.conns.values()) {
      try {
        conn.ws.close();
      } catch {
        // ignore
      }
    }
    this.conns.clear();
    for (const [, call] of this.pendingCalls) {
      clearTimeout(call.timer);
      call.reject(new Error('网关已关闭'));
    }
    this.pendingCalls.clear();
    try {
      this.wss?.close();
    } catch {
      // ignore
    }
    this.wss = null;
  }

  private serverConfigs(): McBridgeServerConfig[] {
    return this.options.settings().mcBridge?.servers ?? [];
  }

  /** 群服互通总开关（网页后台可关）：关掉后插件连不上、也不转发。 */
  private bridgeEnabled(): boolean {
    return this.options.settings().mcBridge?.enabled !== false;
  }

  /** 握手 Hello 里带给插件的心跳间隔（秒，默认 120）。 */
  private heartbeatSec(): number {
    const value = Number(this.options.settings().mcBridge?.heartbeatSec);
    return Number.isFinite(value) && value >= 10 && value <= 600 ? Math.floor(value) : 120;
  }

  private findConfigByToken(token: string): McBridgeServerConfig | null {
    if (!token) return null;
    const found = this.serverConfigs().find((item) => item.token === token);
    return found ?? null;
  }

  private findConfig(id: string): McBridgeServerConfig | null {
    return this.serverConfigs().find((item) => item.id === id) ?? null;
  }

  /** 这台服务器的数字绑定码有效期（分钟，默认 15；后台可配）。 */
  private loginCodeMinutes(serverId: string): number {
    const value = Number(this.findConfig(serverId)?.loginCodeMinutes);
    return Number.isFinite(value) && value >= 1 && value <= 120 ? Math.floor(value) : DEFAULT_LOGIN_CODE_MINUTES;
  }

  /** 后台页面用的实时状态：配置 + 在线情况 + 在线玩家 + 待绑定验证码数量。 */
  state(): BridgeServerState[] {
    return this.serverConfigs().map((cfg) => {
      const conn = this.conns.get(cfg.id);
      return {
        ...cfg,
        connected: Boolean(conn && conn.ws.readyState === WebSocket.OPEN),
        pluginVersion: conn?.pluginVersion ?? '',
        serverDescription: conn?.serverDescription ?? '',
        players: conn ? [...conn.players.keys()] : [],
        lastSeen: conn?.lastSeen ?? 0,
        pendingBinds: [...this.pending.values()].filter((item) => item.serverId === cfg.id && item.expiresAt > this.now()).length,
      };
    });
  }

  isConnected(serverId: string): boolean {
    const conn = this.conns.get(serverId);
    return Boolean(conn && conn.ws.readyState === WebSocket.OPEN);
  }

  /** 把 QQ 群消息发到游戏内聊天（EasyBot 插件负责广播给在线玩家）。 */
  sendToChat(serverId: string, text: string): boolean {
    const conn = this.conns.get(serverId);
    if (!conn || conn.ws.readyState !== WebSocket.OPEN) return false;
    this.sendRaw(conn, { op: OP.Packet, exec_op: 'SEND_TO_CHAT', callback_id: '', text });
    return true;
  }

  /** 通知插件绑定成功（插件按配置给绑定角色发文案 + 执行 bind_success 事件命令）。 */
  notifyBindSuccess(serverId: string, playerName: string, accountId: string, accountName: string, accountQq = ''): boolean {
    const conn = this.conns.get(serverId);
    if (!conn || conn.ws.readyState !== WebSocket.OPEN) return false;
    this.sendRaw(conn, {
      op: OP.Packet,
      exec_op: 'BIND_SUCCESS_NOTIFY',
      callback_id: '',
      player_name: playerName,
      account_id: accountId,
      account_name: accountName,
      account_qq: accountQq,
    });
    return true;
  }

  notifyUnbind(serverId: string, playerName: string, kickMessage = ''): boolean {
    const conn = this.conns.get(serverId);
    if (!conn || conn.ws.readyState !== WebSocket.OPEN) return false;
    this.sendRaw(conn, {
      op: OP.Packet,
      exec_op: 'UN_BIND_NOTIFY',
      callback_id: '',
      player_name: playerName,
      kick_message: kickMessage,
    });
    return true;
  }

  /**
   * 给插件发一个请求并等它的 CallBack（带超时）。插件不在线 / 超时 / 没回包 → null。
   * 协议里所有「服务端 → 插件」的查询（PLAYER_LIST / GET_SERVER_INFO / RUN_COMMAND …）都走这个。
   */
  async request(serverId: string, execOp: string, fields: Record<string, unknown> = {}, timeoutMs = 2500): Promise<Record<string, unknown> | null> {
    const conn = this.conns.get(serverId);
    if (!conn || conn.ws.readyState !== WebSocket.OPEN) return null;
    const callbackId = `req-${crypto.randomUUID()}`;
    return new Promise((resolve) => {
      const timer = setTimeout(() => {
        this.pendingCalls.delete(callbackId);
        resolve(null);
      }, Math.max(200, timeoutMs));
      timer.unref?.();
      this.pendingCalls.set(callbackId, {
        resolve: (value) => resolve(value),
        reject: () => resolve(null),
        timer,
      });
      this.sendRaw(conn, { ...fields, op: OP.Packet, exec_op: execOp, callback_id: callbackId });
    });
  }

  /**
   * EasyBot 插件实时在线玩家名单（PLAYER_LIST）。
   * 返回 null 表示插件没回 / 不支持这个操作（老插件）—— 调用方退回「进退服事件累积的名单」。
   */
  async queryPlayers(serverId: string, timeoutMs = 2500): Promise<BridgeOnlinePlayer[] | null> {
    const reply = await this.request(serverId, 'PLAYER_LIST', {}, timeoutMs);
    if (!reply || !Array.isArray(reply.list)) return null;
    const out: BridgeOnlinePlayer[] = [];
    for (const row of reply.list as Array<Record<string, unknown>>) {
      if (!row || typeof row !== 'object') continue;
      const name = String(row.player_name ?? row.name ?? '').trim();
      if (!name) continue;
      out.push({
        name,
        uuid: String(row.player_uuid ?? row.uuid ?? '').trim(),
        bedrock: row.bedrock === true || name.startsWith('.'),
      });
    }
    return out;
  }

  /**
   * 让插件执行一条 MC 指令（RUN_COMMAND，控制台身份；player_name 用于占位符 / 归属）。
   * 返回 null 表示插件不在线 / 超时 / 没回包；否则 { success, text }（text 为指令输出）。
   */
  async runCommand(serverId: string, command: string, playerName = '', timeoutMs = 6000): Promise<{ success: boolean; text: string } | null> {
    const cmd = String(command ?? '').trim().replace(/^\//, '');
    if (!cmd) return null;
    const reply = await this.request(serverId, 'RUN_COMMAND', {
      player_name: String(playerName ?? ''),
      command: cmd,
      enable_papi: false,
    }, timeoutMs);
    if (!reply) return null;
    return { success: reply.success !== false, text: String(reply.text ?? '') };
  }

  /** 插件上报的服务器信息（GET_SERVER_INFO）：名字 / 版本 / 是否 Geyser 互通。没回包返回 null。 */
  async queryServerInfo(serverId: string, timeoutMs = 2000): Promise<BridgeServerInfo | null> {
    const reply = await this.request(serverId, 'GET_SERVER_INFO', {}, timeoutMs);
    if (!reply || (!reply.server_name && !reply.server_version)) return null;
    return {
      serverName: String(reply.server_name ?? ''),
      serverVersion: String(reply.server_version ?? ''),
      pluginVersion: String(reply.plugin_version ?? ''),
      hasGeyser: reply.has_geyser === true,
      onlineMode: reply.is_online_mode === true,
    };
  }

  /** 取出并消费一个绑定验证码（群里发「绑定 #code」时调用）。 */
  takeBindCode(rawCode: string): PendingBind | null {
    const code = String(rawCode ?? '').trim().replace(/^#/, '');
    if (!code) return null;
    const now = this.now();
    for (const [key, item] of this.pending) {
      if (item.expiresAt <= now) {
        this.pending.delete(key);
        continue;
      }
      if (key === code || key.toLowerCase() === code.toLowerCase()) {
        this.pending.delete(key);
        return item;
      }
    }
    return null;
  }

  /** 生成最近登录记录用的数字绑定码（4 位，避开当前所有有效的最近登录码），纯数字好记好打。 */
  private allocateLoginCode(): string {
    const used = new Set<string>();
    for (const bucket of this.recentLogins.values()) {
      for (const item of bucket.values()) used.add(item.code);
    }
    for (let i = 0; i < 200; i += 1) {
      const code = String(1000 + Math.floor(Math.random() * 9000));
      if (!used.has(code)) return code;
    }
    return String(1000 + Math.floor(Math.random() * 9000));
  }

  /** 记下玩家最近一次登录尝试（名字 / UUID / IP），分配或复用 4 位数字绑定码，有效期按服务器配置（默认 15 分钟）。 */
  private rememberLogin(serverId: string, playerName: string, uuid: string, ip = ''): string {
    const now = this.now();
    const ttlMs = this.loginCodeMinutes(serverId) * 60_000;
    let bucket = this.recentLogins.get(serverId);
    if (!bucket) {
      bucket = new Map();
      this.recentLogins.set(serverId, bucket);
    }
    for (const [key, item] of bucket) {
      if (now - item.at > ttlMs) bucket.delete(key);
    }
    const key = playerName.toLowerCase();
    const old = bucket.get(key);
    const code = old?.code || this.allocateLoginCode();
    bucket.set(key, {
      name: playerName,
      uuid: uuid || old?.uuid || '',
      ip: ip || old?.ip || '',
      code,
      at: now,
    });
    if (bucket.size > 60) {
      const oldest = [...bucket.entries()].sort((a, b) => a[1].at - b[1].at)[0];
      if (oldest) bucket.delete(oldest[0]);
    }
    return code;
  }

  /**
   * 查最近尝试登录的玩家：数字优先按 4 位绑定码匹配，否则按游戏名（不区分大小写）。
   * 用于群内「绑定 4821」/「绑定 游戏名」。
   */
  findRecentLogin(serverId: string, target: string): { name: string; uuid: string; code: string; ip: string } | null {
    const bucket = this.recentLogins.get(serverId);
    if (!bucket) return null;
    const raw = String(target ?? '').trim();
    if (!raw) return null;
    const now = this.now();
    const ttlMs = this.loginCodeMinutes(serverId) * 60_000;
    for (const [key, item] of bucket) {
      if (now - item.at > ttlMs) bucket.delete(key);
    }
    if (/^\d{4}$/.test(raw)) {
      const byCode = [...bucket.values()].find((item) => item.code === raw);
      if (byCode) return { name: byCode.name, uuid: byCode.uuid, code: byCode.code, ip: byCode.ip };
    }
    const hit = bucket.get(raw.toLowerCase());
    if (!hit) return null;
    return { name: hit.name, uuid: hit.uuid, code: hit.code, ip: hit.ip };
  }

  /** 最近尝试登录的玩家名（新的在前），用于没找到时给提示。 */
  recentLoginNames(serverId: string): string[] {
    return this.recentLoginEntries(serverId).map((item) => item.name);
  }

  /** 最近尝试登录的玩家 + 绑定码（新的在前），用于错误提示里告诉玩家该发什么。 */
  recentLoginEntries(serverId: string): Array<{ name: string; code: string; ttlMin: number }> {
    const bucket = this.recentLogins.get(serverId);
    if (!bucket) return [];
    const now = this.now();
    const minutes = this.loginCodeMinutes(serverId);
    const ttlMs = minutes * 60_000;
    for (const [key, item] of bucket) {
      if (now - item.at > ttlMs) bucket.delete(key);
    }
    return [...bucket.values()]
      .sort((a, b) => b.at - a.at)
      .map((item) => ({ name: item.name, code: item.code, ttlMin: minutes }));
  }

  /** 服务器上玩家绑定的 UUID 缓存（只读，仅用于给机器人绑定记录补 UUID）。 */
  playerUuid(serverId: string, playerName: string): string {
    return this.conns.get(serverId)?.players.get(playerName) ?? '';
  }

  private onConnection(ws: WebSocket): void {
    let conn: BridgeConn | null = null;
    ws.on('message', (data: RawData) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(String(data)) as Record<string, unknown>;
      } catch {
        return;
      }
      if (!msg || typeof msg !== 'object') return;
      if (conn) conn.lastSeen = this.now();
      const op = Number(msg.op);
      if (op === OP.Identify) {
        if (conn) return;
        const cfg = this.findConfigByToken(String(msg.token ?? '').trim());
        if (!cfg) {
          this.options.log.warn('群服互通：插件令牌不匹配，已拒绝连接', { description: String(msg.server_description ?? '').slice(0, 40) });
          try {
            ws.close(4001, 'token invalid');
          } catch {
            // ignore
          }
          return;
        }
        // 总开关关了、或这一台被停用：拒绝连接（插件会自己重连，打开后立刻恢复）
        if (!this.bridgeEnabled() || cfg.enabled === false) {
          this.options.log.info('群服互通：服务器已停用，拒绝插件连接', { server: cfg.id });
          try {
            ws.close(4002, 'bridge disabled');
          } catch {
            // ignore
          }
          return;
        }
        const old = this.conns.get(cfg.id);
        if (old && old.ws !== ws) {
          try {
            old.ws.close(4000, 'replaced');
          } catch {
            // ignore
          }
        }
        conn = {
          serverId: cfg.id,
          ws,
          pluginVersion: String(msg.plugin_version ?? '').slice(0, 40),
          serverDescription: String(msg.server_description ?? '').slice(0, 100),
          lastSeen: this.now(),
          players: new Map(),
          alive: true,
        };
        this.conns.set(cfg.id, conn);
        this.sendRaw(conn, {
          op: OP.IdentifySuccess,
          server_name: cfg.name,
          support_get_plugin_list: false,
        });
        this.options.log.info('群服互通：服务器插件已连接', {
          server: cfg.id,
          pluginVersion: conn.pluginVersion,
          description: conn.serverDescription,
        });
        return;
      }
      if (!conn) return;
      if (op === OP.HeartBeat) {
        this.sendRaw(conn, { op: OP.HeartBeat });
        return;
      }
      if (op === OP.CallBack) {
        const id = String(msg.callback_id ?? '');
        const call = this.pendingCalls.get(id);
        if (call) {
          this.pendingCalls.delete(id);
          clearTimeout(call.timer);
          call.resolve(msg);
        }
        return;
      }
      if (op === OP.Packet) {
        void this.handlePacket(conn, msg).catch((error) => {
          this.options.log.warn('群服互通：处理插件数据包失败', { server: conn?.serverId, op: msg.exec_op, error: String(error) });
          this.replyCallback(conn!, msg, {});
        });
      }
    });
    ws.on('pong', () => {
      if (conn) conn.alive = true;
    });
    ws.on('close', () => {
      if (conn && this.conns.get(conn.serverId) === conn) {
        this.conns.delete(conn.serverId);
        this.options.log.info('群服互通：服务器插件已断开', { server: conn.serverId });
      }
    });
    ws.on('error', () => {
      // close 事件会收尾
    });
    // 服务端先发 Hello，插件收到后才会回 Identify
    this.sendRaw(null, {
      op: OP.Hello,
      version: '2.4.0-qqbot',
      system: 'qqbot-bridge',
      dotnet: process.version,
      session_id: crypto.randomUUID(),
      token: '',
      interval: this.heartbeatSec(),
    }, ws);
  }

  private sendRaw(conn: BridgeConn | null, packet: Record<string, unknown>, socket?: WebSocket): void {
    const ws = socket ?? conn?.ws;
    if (!ws || ws.readyState !== WebSocket.OPEN) return;
    try {
      ws.send(JSON.stringify(packet));
    } catch {
      // ignore
    }
  }

  private replyCallback(conn: BridgeConn, request: Record<string, unknown>, fields: Record<string, unknown>): void {
    const callbackId = String(request.callback_id ?? '');
    if (!callbackId) return;
    this.sendRaw(conn, {
      op: OP.CallBack,
      callback_id: callbackId,
      exec_op: String(request.exec_op ?? ''),
      ...fields,
    });
  }

  private async handlePacket(conn: BridgeConn, msg: Record<string, unknown>): Promise<void> {
    const cfg = this.findConfig(conn.serverId);
    if (!cfg) return;
    const exec = String(msg.exec_op ?? '');
    switch (exec) {
      case 'NEED_SYNC_SETTING': {
        this.sendSyncSettings(conn);
        this.replyCallback(conn, msg, {});
        return;
      }
      case 'PLAYER_JOIN': {
        const player = (msg.player && typeof msg.player === 'object' ? msg.player : {}) as Record<string, unknown>;
        const name = String(player.player_name ?? '').trim();
        const uuid = String(player.player_uuid ?? '').trim();
        const ip = String(player.ip ?? '').trim();
        let code = '';
        if (name) {
          if (uuid) conn.lastSeen = this.now();
          code = this.rememberLogin(conn.serverId, name, uuid, ip);
          // 新插件会在 player 里直接给出 platform；旧 EasyBot 插件没有这个字段，按 . 前缀兜底
          const rawPlatform = String(player.platform ?? '').trim().toLowerCase();
          const platform: 'java' | 'bedrock' = rawPlatform === 'bedrock'
            ? 'bedrock'
            : rawPlatform === 'java'
              ? 'java'
              : name.startsWith('.')
                ? 'bedrock'
                : (cfg.platforms.includes('java') || cfg.platforms.length === 0 ? 'java' : cfg.platforms[0]!);
          if (typeof this.options.db.recordMcPlayer === 'function') {
            void this.options.db.recordMcPlayer(platform, { name, uuid, ip, serverId: cfg.id }).catch((error: unknown) => {
              this.options.log.warn('群服互通：玩家信息入库失败', { player: name, error: String(error) });
            });
          }
        }
        const bound = name ? await this.findBinding(cfg, name) : null;
        if (bound && name && uuid && bound.uuid !== uuid && typeof this.options.db.updateMcBindingUuid === 'function') {
          void this.options.db.updateMcBindingUuid(bound.platform, bound.playerName, uuid).catch(() => {});
        }
        if (bound && name && typeof this.options.db.bindMcPlayerOwner === 'function') {
          void this.options.db.bindMcPlayerOwner(bound.platform, bound.playerName, bound.qqOpenid, uuid).catch(() => {});
        }
        const kick = cfg.forceBind && !bound && cfg.enabled !== false && this.bridgeEnabled();
        // 被强制绑定踢出的玩家是在登录前被拒的，不算在线玩家（新插件走 AsyncPlayerPreLoginEvent，不会再有退出事件来清理）
        if (name) {
          if (kick) conn.players.delete(name);
          else conn.players.set(name, uuid);
        }
        this.replyCallback(conn, msg, {
          kick,
          kick_message: kick ? renderKickMessage(cfg.bindKickMessage, code, name, this.loginCodeMinutes(cfg.id)) : '',
        });
        return;
      }
      case 'SYNC_MESSAGE': {
        if (!cfg.relayGameToQQ) return;
        const player = (msg.player && typeof msg.player === 'object' ? msg.player : {}) as Record<string, unknown>;
        const name = String(player.player_name ?? player.player_name_raw ?? '').trim();
        const message = String(msg.message ?? '').replace(/[\r\n]+/g, ' ').trim();
        if (name && message) this.emitEvent({ kind: 'chat', serverId: cfg.id, player: name, message });
        return;
      }
      case 'SYNC_ENTER_EXIT_MESSAGE': {
        const player = (msg.player && typeof msg.player === 'object' ? msg.player : {}) as Record<string, unknown>;
        const name = String(player.player_name ?? player.player_name_raw ?? '').trim();
        const uuid = String(player.player_uuid ?? '').trim();
        const isEnter = msg.is_enter === true;
        if (name) {
          if (isEnter) conn.players.set(name, uuid);
          else conn.players.delete(name);
        }
        if (name && cfg.relayJoinLeave) {
          this.emitEvent({ kind: isEnter ? 'join' : 'leave', serverId: cfg.id, player: name });
        }
        return;
      }
      case 'SYNC_DEATH_MESSAGE': {
        if (!cfg.relayDeath) return;
        const player = (msg.player && typeof msg.player === 'object' ? msg.player : {}) as Record<string, unknown>;
        const name = String(player.player_name ?? player.player_name_raw ?? '').trim();
        const raw = String(msg.raw ?? '').replace(/[\r\n]+/g, ' ').trim();
        const killer = String(msg.killer ?? '').trim();
        if (name) this.emitEvent({ kind: 'death', serverId: cfg.id, player: name, message: raw, killer: killer || undefined });
        return;
      }
      case 'START_BIND': {
        const player = String(msg.player_name ?? '').trim();
        if (!player || !cfg.allowBind) {
          this.replyCallback(conn, msg, {
            code: '',
            time: '',
            why: !cfg.allowBind ? '当前服务器未开启游戏内绑定' : '没有解析出玩家名',
          });
          return;
        }
        const now = this.now();
        // 清掉已过期的验证码；同一个角色重新申请时旧码作废，避免旧码还能用 / 待绑定表无限增长
        for (const [key, item] of this.pending) {
          if (item.expiresAt <= now || (item.serverId === cfg.id && item.playerName.toLowerCase() === player.toLowerCase())) {
            this.pending.delete(key);
          }
        }
        const code = this.createBindCode();
        const expiresAt = now + cfg.bindMinutes * 60_000;
        // 在线玩家用实时列表里的 UUID；被强制绑定踢出的角色还没真正进服，用最近登录记录里的 UUID 兜底
        const recent = this.findRecentLogin(cfg.id, player);
        this.pending.set(code, {
          code,
          serverId: cfg.id,
          playerName: player,
          uuid: conn.players.get(player) ?? recent?.uuid ?? '',
          expiresAt,
        });
        const time = new Date(expiresAt);
        const pad = (value: number): string => String(value).padStart(2, '0');
        this.replyCallback(conn, msg, {
          code,
          time: `${pad(time.getHours())}:${pad(time.getMinutes())}`,
        });
        this.options.log.info('群服互通：玩家发起绑定', { server: cfg.id, player });
        return;
      }
      case 'CONFIRM_BIND': {
        this.replyCallback(conn, msg, {
          success: false,
          message: '暂不支持跨平台绑定，请在 QQ 群发送「绑定 #code」',
          bound_platforms: '',
        });
        return;
      }
      case 'QUERY_BIND_STATUS': {
        const player = String(msg.player_name ?? '').trim();
        const rows = await this.findBindings(cfg, player);
        const accounts = await Promise.all(rows.map(async (row) => ({
          platform: 'qq',
          name: await this.memberName(row.qqOpenid),
          uuid: row.qqOpenid,
        })));
        this.replyCallback(conn, msg, { is_bound: rows.length > 0, social_accounts: accounts });
        return;
      }
      case 'GET_SOCIAL_ACCOUNT':
      case 'GET_BIND_INFO': {
        const player = String(msg.player_name ?? '').trim();
        const rows = await this.findBindings(cfg, player);
        const row = rows[0];
        if (!row) {
          this.replyCallback(conn, msg, { name: '', platform: 'qq', uuid: '', id: '', bind_names: '', time: '' });
          return;
        }
        const name = await this.memberName(row.qqOpenid);
        this.replyCallback(conn, msg, {
          name,
          platform: 'qq',
          uuid: row.qqOpenid,
          id: row.qqOpenid,
          bind_names: name,
          time: row.boundAt ?? '',
        });
        return;
      }
      case 'IS_AUTHENTICATED': {
        const player = String(msg.player_name ?? '').trim();
        const rows = await this.findBindings(cfg, player);
        this.replyCallback(conn, msg, { authenticated: rows.length > 0 });
        return;
      }
      case 'SERVER_STATE_CHANGED': {
        const raw = String(msg.players ?? '').trim();
        const names = raw
          .split(/[,，;；|\s]+/)
          .map((item) => item.trim())
          .filter(Boolean)
          .slice(0, 200);
        conn.players = new Map(names.map((name) => [name, conn.players.get(name) ?? '']));
        return;
      }
      case 'REPORT_PLAYER': {
        const name = String(msg.player_name ?? '').trim();
        const uuid = String(msg.player_uuid ?? '').trim();
        if (name && uuid) conn.players.set(name, uuid);
        return;
      }
      case 'DATA_RECORD':
        return;
      default: {
        this.replyCallback(conn, msg, {});
      }
    }
  }

  private sendSyncSettings(conn: BridgeConn): void {
    // sync_mode / sync_money 由 EasyBot 主程序控制金币换算显示，这里保持 0（不显示金币）
    this.sendRaw(conn, {
      op: OP.Packet,
      exec_op: 'SYNC_SETTINGS_UPDATED',
      callback_id: '',
      sync_mode: 0,
      sync_money: 0,
    });
  }

  private createBindCode(): string {
    for (let attempt = 0; attempt < 20; attempt += 1) {
      const code = String(Math.floor(100000 + Math.random() * 900000));
      if (!this.pending.has(code)) return code;
    }
    return String(this.now()).slice(-6);
  }

  private async findBinding(cfg: McBridgeServerConfig, playerName: string): Promise<McBindingRow | null> {
    const rows = await this.findBindings(cfg, playerName);
    return rows[0] ?? null;
  }

  /**
   * 绑定记录：这台服务器勾的绑定平台优先查，再兼容 java / bedrock 两边（同一角色名可能在另一平台也登记过）。
   * 互通服两个平台都勾，查询时都会认。
   */
  private async findBindings(cfg: McBridgeServerConfig, playerName: string): Promise<McBindingRow[]> {
    if (!playerName) return [];
    const order: Array<'java' | 'bedrock'> = [...(cfg.platforms ?? ['java']), 'java', 'bedrock'];
    const platforms = [...new Set(order)];
    let failed = false;
    // 各平台并行查（登录校验在进服路径上，少等几个串行 DB 往返）
    const rows = await Promise.all(platforms.map(async (platform) => {
      try {
        return await this.options.db.getMcBindingByPlayer(platform, playerName);
      } catch {
        failed = true;
        return null;
      }
    }));
    if (failed) {
      this.options.log.warn('群服互通：查询绑定记录失败，本次按未绑定处理', { server: cfg.id, player: playerName });
    }
    return rows.filter((row): row is McBindingRow => Boolean(row));
  }

  private async memberName(openid: string): Promise<string> {
    try {
      const member = await this.options.db.getMember(openid, 'group');
      return member?.groupName || member?.name || openid;
    } catch {
      return openid;
    }
  }

  private emitEvent(event: BridgeGameEvent): void {
    try {
      this.eventHandler?.(event);
    } catch (error) {
      this.options.log.warn('群服互通：事件处理失败', { error: String(error) });
    }
  }
}
