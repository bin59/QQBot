/**
 * 网页后台「群服互通」接口：查看 MCQQBotBridge 插件连接状态、维护服务器/群映射、发测试消息。
 */
import type { QQBot } from '../bot';
import type { Logger } from '../logger';

export interface McBridgeApiInput {
  method: string;
  pathname: string;
  query: URLSearchParams;
  body: Record<string, unknown>;
  bot: QQBot;
  log: Logger;
}

export interface McBridgeApiResult {
  status: number;
  data: unknown;
}

function ok(data: Record<string, unknown>): McBridgeApiResult {
  return { status: 200, data: { ok: true, ...data } };
}

function fail(status: number, error: string): McBridgeApiResult {
  return { status, data: { ok: false, error } };
}

export async function handleMcBridgeApi(input: McBridgeApiInput): Promise<McBridgeApiResult | null> {
  const { method, pathname, body, bot, log } = input;
  if (!pathname.startsWith('/api/mcbridge')) return null;
  const hub = bot.mcBridgeHub;

  if (method === 'GET' && pathname === '/api/mcbridge/state') {
    if (!hub) return ok({ enabled: false, servers: [] });
    const bridge = bot.settings.get().mcBridge;
    return ok({
      enabled: true,
      servers: hub.state(),
      /** 网关总开关 + 心跳间隔（网页上的全局配置） */
      config: {
        enabled: bridge?.enabled !== false,
        heartbeatSec: bridge?.heartbeatSec ?? 120,
      },
    });
  }

  if (method === 'POST' && pathname === '/api/mcbridge/settings') {
    const patch: Record<string, unknown> = {};
    if (body.servers !== undefined) {
      if (!Array.isArray(body.servers)) return fail(400, 'servers 需要是数组');
      patch.servers = body.servers;
    }
    // 总开关 / 心跳间隔：不传就保持原值（老调用只传 servers 也能用）
    if (body.enabled !== undefined) patch.enabled = body.enabled;
    if (body.heartbeatSec !== undefined) patch.heartbeatSec = body.heartbeatSec;
    if (Object.keys(patch).length === 0) return fail(400, '没有要保存的内容（servers / enabled / heartbeatSec）');
    const result = await bot.settings.update({ mcBridge: patch });
    if (!result.ok) return fail(400, result.errors.join('；'));
    return ok({ servers: hub ? hub.state() : result.value.mcBridge.servers, settings: result.value.mcBridge });
  }

  if (method === 'POST' && pathname === '/api/mcbridge/send') {
    if (!hub) return fail(503, '群服互通未启用');
    const serverId = String(body.serverId ?? '').trim();
    const text = String(body.text ?? '').replace(/[\r\n]+/g, ' ').trim().slice(0, 300);
    if (!serverId || !text) return fail(400, '需要 serverId 和 text');
    const sent = hub.sendToChat(serverId, text);
    if (!sent) return fail(409, '该服务器插件当前未连接');
    log.info('群服互通：后台发送测试消息', { server: serverId });
    return ok({ sent: true });
  }

  return null;
}
