import crypto from 'node:crypto';
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import type { Logger } from './logger';
import { payloadData, type GatewayPayload } from './types';

/**
 * 官方 Webhook 回调：Ed25519 验签 + op=13 地址校验。
 * 与 WebSocket 互斥——后台配了 Webhook 后平台不再推送网关事件。
 *
 * 签名规则（官方文档）：
 *   seed = BotSecret 重复至 >= 32 字节，取前 32 字节；
 *   普通事件：verify(timestamp + rawBody)；
 *   op=13：sign(event_ts + plain_token)，返回十六进制。
 */

const PKCS8_ED25519_PREFIX = Buffer.from('302e020100300506032b657004220420', 'hex');

export function secretSeed(secret: string): Buffer {
  if (!secret) throw new Error('Bot Secret 不能为空');
  let seed = Buffer.from(secret, 'utf8');
  while (seed.length < 32) seed = Buffer.concat([seed, seed]);
  return seed.subarray(0, 32);
}

export function webhookKeys(secret: string): { privateKey: crypto.KeyObject; publicKey: crypto.KeyObject } {
  const privateKey = crypto.createPrivateKey({
    key: Buffer.concat([PKCS8_ED25519_PREFIX, secretSeed(secret)]),
    format: 'der',
    type: 'pkcs8',
  });
  return { privateKey, publicKey: crypto.createPublicKey(privateKey) };
}

/** 校验普通事件回调签名。timestamp 与 body 必须原样使用，不能重新序列化 JSON。 */
export function verifyWebhookSignature(
  secret: string,
  timestamp: string | undefined,
  rawBody: string,
  signatureHex: string | undefined,
): boolean {
  try {
    if (!timestamp || !signatureHex || !secret) return false;
    const normalized = signatureHex.toLowerCase();
    if (!/^[0-9a-f]{128}$/.test(normalized)) return false;
    const signature = Buffer.from(normalized, 'hex');
    const { publicKey } = webhookKeys(secret);
    return crypto.verify(null, Buffer.concat([Buffer.from(timestamp, 'utf8'), Buffer.from(rawBody, 'utf8')]), publicKey, signature);
  } catch {
    return false;
  }
}

/** 构造 op=13 回调地址校验响应。 */
export function buildValidationResponse(
  secret: string,
  plainToken: string,
  eventTs: string,
): { plain_token: string; signature: string } {
  const { privateKey } = webhookKeys(secret);
  const signature = crypto
    .sign(null, Buffer.concat([Buffer.from(eventTs, 'utf8'), Buffer.from(plainToken, 'utf8')]), privateKey)
    .toString('hex');
  return { plain_token: plainToken, signature };
}

export interface WebhookReceiverOptions {
  secret: string;
  host: string;
  port: number;
  path: string;
  logger: Logger;
  onEvent: (payload: GatewayPayload) => void;
}

/** 独立 HTTP 服务：只接 Webhook 回调，默认 0.0.0.0:8080（官方允许的端口之一）。 */
export class WebhookReceiver {
  private server?: Server;
  private readonly log: Logger;

  constructor(private readonly options: WebhookReceiverOptions) {
    this.log = options.logger.child('webhook');
  }

  start(): void {
    if (this.server) return;
    this.server = createServer((req, res) => {
      void this.handle(req, res);
    });
    const { host, port, path } = this.options;
    this.server.listen(port, host, () => {
      this.log.info('Webhook 回调已启动', { url: `http://${host}:${port}${path}` });
    });
  }

  stop(): void {
    this.server?.close();
    this.server = undefined;
  }

  isConnected(): boolean {
    return Boolean(this.server?.listening);
  }

  private async handle(req: IncomingMessage, res: ServerResponse): Promise<void> {
    const url = new URL(req.url ?? '/', 'http://localhost');
    if (url.pathname !== this.options.path || req.method !== 'POST') {
      res.writeHead(404);
      res.end();
      return;
    }

    const raw = await new Promise<string>((resolve, reject) => {
      let body = '';
      req.on('data', (chunk: Buffer) => {
        body += chunk.toString('utf8');
        if (body.length > 1024 * 1024) {
          reject(new Error('回调请求体过大'));
          req.destroy();
        }
      });
      req.on('end', () => resolve(body));
      req.on('error', reject);
    }).catch((error: unknown) => {
      this.log.warn('读取回调请求体失败', { error: String(error) });
      return '';
    });
    if (!raw) {
      res.writeHead(400);
      res.end();
      return;
    }

    const timestamp = header(req.headers['x-signature-timestamp']);
    const signature = header(req.headers['x-signature-ed25519']);
    if (!verifyWebhookSignature(this.options.secret, timestamp, raw, signature)) {
      this.log.warn('Webhook 签名校验失败', { timestamp, path: url.pathname });
      res.writeHead(401, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ ok: false, error: 'invalid signature' }));
      return;
    }

    let payload: GatewayPayload;
    try {
      payload = JSON.parse(raw) as GatewayPayload;
    } catch {
      res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ ok: false, error: 'invalid json' }));
      return;
    }

    if (payload.op === 13) {
      const token = String(payloadData(payload).plain_token ?? '');
      const eventTs = String(payloadData(payload).event_ts ?? '');
      if (!token || !eventTs) {
        res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ ok: false, error: 'invalid validation payload' }));
        return;
      }
      this.log.info('Webhook 地址校验通过', { eventTs });
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify(buildValidationResponse(this.options.secret, token, eventTs)));
      return;
    }

    // 平台要求尽快应答；业务处理异步进行，避免回调超时。
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ ok: true }));
    if (payload.op === 0) this.options.onEvent(payload);
    else this.log.debug('未处理的回调 opcode', { op: payload.op, event: payload.t });
  }
}

function header(value: string | string[] | undefined): string | undefined {
  if (Array.isArray(value)) return value[0];
  return value;
}
