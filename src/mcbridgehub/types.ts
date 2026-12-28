/**
 * 自研群服互通桥接网关：让 MC 侧桥接插件（Bukkit / Velocity 等）
 * 直接连到本机器人，复用它的聊天/进退服/死亡上报和游戏内绑定命令。
 *
 * 协议来自 easybot-team/easybot-bridge（JSON over WebSocket）：
 *   服务端先发 Hello(0)，插件回 Identify(1)，服务端回 IdentifySuccess(3)；
 *   之后双方用 Packet(4) 发请求（带 callback_id），接收方用 CallBack(5) 回结果。
 */
import type { Server as HttpServer } from 'node:http';

import WebSocket, { WebSocketServer, type RawData } from 'ws';
import type { Logger } from '../logger';
import type { BotDatabase } from '../db';
import type { McBridgeServerConfig, RuntimeSettings } from '../settings';

export const OP = {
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

export interface BridgeConn {
  serverId: string;
  ws: WebSocket;
  pluginVersion: string;
  serverDescription: string;
  lastSeen: number;
  players: Map<string, string>;
  alive: boolean;
}

/** 桥接插件 PLAYER_LIST 返回的一个在线玩家。 */
export interface BridgeOnlinePlayer {
  name: string;
  uuid: string;
  /** 基岩版玩家（插件上报的 bedrock 标记，或者名字以 . 开头） */
  bedrock: boolean;
}

/** 桥接插件 GET_SERVER_INFO 返回的服务器信息。 */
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


