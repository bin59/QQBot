import { EventEmitter } from 'node:events';
import WebSocket from 'ws';
import type { Config } from './config';
import type { Logger } from './logger';
import type { QQApi } from './api';
import type { TokenManager } from './token';
import { asObj, payloadData, type GatewayPayload } from './types';
import { sleep } from './utils';

/**
 * 官方 WebSocket 网关客户端：鉴权、心跳、Resume、断线重连。
 * token 使用新规范 `QQBot <access_token>`。
 */
export class GatewayClient extends EventEmitter {
  private ws?: WebSocket;
  private seq: number | null = null;
  private sessionId?: string;
  private heartbeatTimer?: NodeJS.Timeout;
  private ackTimer?: NodeJS.Timeout;
  private stopped = false;
  private reconnectAttempt = 0;
  private readonly log: Logger;

  constructor(
    private readonly config: Config,
    private readonly api: QQApi,
    private readonly tokens: TokenManager,
    logger: Logger,
  ) {
    super();
    this.log = logger.child('gateway');
  }

  async start(): Promise<void> {
    this.stopped = false;
    while (!this.stopped) {
      try {
        await this.connectOnce();
      } catch (error) {
        if (this.stopped) break;
        this.emit('error', error);
      }
      if (this.stopped) break;
      await sleep(this.nextDelay());
    }
  }

  stop(): void {
    this.stopped = true;
    this.clearTimers();
    if (this.ws) {
      this.ws.close(1000, 'shutdown');
      this.ws = undefined;
    }
  }

  isConnected(): boolean {
    return this.ws?.readyState === WebSocket.OPEN;
  }

  private nextDelay(): number {
    const base = Math.min(30_000, 1000 * 2 ** this.reconnectAttempt);
    this.reconnectAttempt += 1;
    return base + Math.floor(Math.random() * 500);
  }

  private async connectOnce(): Promise<void> {
    const info = this.config.gatewayUrl
      ? { url: this.config.gatewayUrl }
      : await this.api.getGateway();
    if (!info.url) throw new Error('网关地址为空');
    const authToken = `QQBot ${await this.tokens.get()}`;

    return new Promise<void>((resolve, reject) => {
      let settled = false;
      const ws = new WebSocket(info.url);
      this.ws = ws;

      const finish = (error?: Error): void => {
        if (settled) return;
        settled = true;
        this.clearTimers();
        if (this.ws === ws) this.ws = undefined;
        if (error) reject(error);
        else resolve();
      };

      ws.on('open', () => this.log.info('网关连接已建立'));

      ws.on('message', (raw) => {
        let payload: GatewayPayload;
        try {
          payload = JSON.parse(raw.toString()) as GatewayPayload;
        } catch {
          finish(new Error('网关消息不是合法 JSON'));
          return;
        }
        try {
          this.handlePayload(payload, authToken);
        } catch (error) {
          finish(error as Error);
        }
      });

      ws.on('error', (error) => finish(error));

      ws.on('close', (code, reason) => {
        this.log.warn('网关连接关闭', { code, reason: reason.toString() });
        if (code === 4014) {
          this.log.warn(
            '网关拒绝鉴权（4014）：当前机器人没有所订阅 intent 的权限。' +
            '若要收进群/退群事件，请在 QQ 开放平台「事件订阅与回调地址」勾选「其他群友状态事件」' +
            '（群用户添加 / 群用户移除）；若平台未开放该权限，请先把 QQBOT_INTENTS 改回默认 GROUP_AND_C2C_EVENT。',
          );
        }
        finish(new Error(`网关连接关闭: ${code}`));
      });
    });
  }

  private handlePayload(payload: GatewayPayload, authToken: string): void {
    switch (payload.op) {
      case 0: {
        if (typeof payload.s === 'number') this.seq = payload.s;
        if (payload.t === 'READY') {
          this.sessionId = payloadData(payload).session_id as string | undefined;
          this.reconnectAttempt = 0;
          this.log.info('网关鉴权成功', { botId: asObj(payloadData(payload).user).id });
          this.emit('ready', payload);
        } else if (payload.t === 'RESUMED') {
          this.reconnectAttempt = 0;
          this.log.info('网关会话已恢复');
          this.emit('resumed', payload);
        }
        this.emit('dispatch', payload);
        break;
      }
      case 1: {
        this.send({ op: 1, d: this.seq });
        break;
      }
      case 7: {
        this.log.warn('服务端要求重连');
        this.ws?.close(1000, 'reconnect requested');
        break;
      }
      case 9: {
        this.log.warn('会话无效，将重新鉴权');
        this.sessionId = undefined;
        this.seq = null;
        this.ws?.close(1000, 'invalid session');
        break;
      }
      case 10: {
        const interval = Number(payloadData(payload).heartbeat_interval ?? 45000);
        this.startHeartbeat(interval);
        if (this.sessionId && this.seq !== null) {
          this.log.info('恢复网关会话', { seq: this.seq });
          this.send({ op: 6, d: { token: authToken, session_id: this.sessionId, seq: this.seq } });
        } else {
          this.send({
            op: 2,
            d: {
              token: authToken,
              intents: this.config.intents,
              shard: this.config.shard,
              properties: {
                $os: process.platform,
                $browser: 'local-qqbot-bridge',
                $device: 'local-qqbot-bridge',
              },
            },
          });
        }
        break;
      }
      case 11: {
        if (this.ackTimer) clearTimeout(this.ackTimer);
        this.ackTimer = undefined;
        break;
      }
      default:
        this.log.debug('未处理的网关 opcode', { op: payload.op, event: payload.t });
    }
  }

  private startHeartbeat(interval: number): void {
    this.clearTimers();
    const safeInterval = Number.isFinite(interval) ? Math.max(5000, interval) : 45000;
    this.heartbeatTimer = setInterval(() => {
      if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
      this.send({ op: 1, d: this.seq });
      if (this.ackTimer) clearTimeout(this.ackTimer);
      this.ackTimer = setTimeout(() => {
        this.log.warn('心跳 ACK 超时，主动重连');
        this.ws?.terminate();
      }, Math.min(safeInterval, 30_000));
    }, safeInterval);
  }

  private clearTimers(): void {
    if (this.heartbeatTimer) clearInterval(this.heartbeatTimer);
    if (this.ackTimer) clearTimeout(this.ackTimer);
    this.heartbeatTimer = undefined;
    this.ackTimer = undefined;
  }

  private send(payload: GatewayPayload): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    this.ws.send(JSON.stringify(payload));
  }
}
