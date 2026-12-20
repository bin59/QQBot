/**
 * 网页后台「群服互通」接口：查看 EasyBot 插件连接状态、维护服务器/群映射、发测试消息。
 */
import type { QQBot } from '../bot';
import type { Logger } from '../logger';

export interface McBridgeApiInput {
  method: string;
  pathname: string;
  query: URLSearchParams;
  body: Record<string, any>;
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
    return ok({ enabled: true, servers: hub.state() });
  }

  if (method === 'POST' && pathname === '/api/mcbridge/settings') {
    const servers = body.servers;
    if (!Array.isArray(servers)) return fail(400, 'servers 需要是数组');
    const result = await bot.settings.update({ mcBridge: { servers } });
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
