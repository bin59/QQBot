import assert from 'node:assert/strict';
import test from 'node:test';
import { loadConfig } from '../src/config';
import { Logger } from '../src/logger';
import { Database } from '../src/db';
import { toMessageContext } from '../src/context';
import { createMcBridgePlugin } from '../src/features/mcbridge';
import { SettingsStore } from '../src/settings';
import type { GatewayPayload } from '../src/types';

/** 用假 q() 捕获 SQL / 参数，不连真实库。 */
function fakeDatabase() {
  const config = loadConfig({ dryRun: true }, { ...process.env, QQBOT_DB_ENABLED: 'false' });
  const db = new Database(config, new Logger('error', undefined, 20));
  const calls: Array<{ sql: string; params: any[] }> = [];
  (db as any).q = async (sql: string, params: any[] = []) => {
    calls.push({ sql, params });
    return [];
  };
  return { db, calls, close: async () => { await (db as any).pool.end(); } };
}

test('收到的消息：图片附件与结构化卡片（ark_data）都进消息记录', async () => {
  const payload = {
    t: 'GROUP_MESSAGE_CREATE',
    id: 'evt-1',
    d: {
      id: 'msg-1',
      group_openid: 'G1',
      content: '<faceType=6,faceId="0",ext="eyJ0ZXh0IjoiIn0=">',
      timestamp: '2026-12-25T11:00:00+08:00',
      message_type: 3,
      author: { id: 'U1', member_openid: 'U1', member_nickname: '南瓜', bot: false },
      attachments: [
        {
          url: 'https://multimedia.nt.qq.com.cn/download?appid=x&fileid=y',
          content_type: 'image/jpeg', filename: 'photo.jpg', width: 1920, height: 1080, size: 256000,
        },
      ],
      ark_data: {
        ark_type: 'miniapp', ark_name: '小程序', prompt: '[每日打卡] 快来完成今日学习打卡',
        fields: { title: '快来完成今日学习打卡', desc: '学习助手', jump_url: 'https://example.com/a', preview: 'https://example.com/p.png' },
      },
    },
  } as unknown as GatewayPayload;

  const ctx = toMessageContext(payload);
  assert.ok(ctx, '消息事件要解析成上下文');
  assert.equal(ctx!.attachments.length, 1);
  assert.equal(ctx!.arkData?.ark_type, 'miniapp');

  const harness = fakeDatabase();
  try {
    await harness.db.insertMessage(ctx!);
    const insert = harness.calls[0]!;
    assert.ok(insert.sql.includes('`ark_data`'), 'SQL 要写 ark_data 列');
    const attachments = insert.params.find((p) => typeof p === 'string' && p.startsWith('[{'));
    const ark = insert.params.find((p) => typeof p === 'string' && p.includes('"ark_type":"miniapp"'));
    assert.ok(attachments, '附件 JSON 要入库');
    const parsed = JSON.parse(attachments);
    assert.equal(parsed[0].url, 'https://multimedia.nt.qq.com.cn/download?appid=x&fileid=y');
    assert.equal(parsed[0].contentType, 'image/jpeg');
    assert.equal(parsed[0].filename, 'photo.jpg');
    assert.ok(ark, 'ark_data JSON 要入库');
    const arkParsed = JSON.parse(ark);
    assert.equal(arkParsed.fields.jump_url, 'https://example.com/a');
  } finally {
    await harness.close();
  }
});

test('消息查询：把附件与卡片字段取出来（老消息为空串也不报错）', async () => {
  const harness = fakeDatabase();
  try {
    (harness.db as any).q = async (sql: string) => {
      if (sql.includes('COUNT(*)')) return [{ n: 1 }];
      return [{
        id: 'm1', scene: 'group', eventType: 'GROUP_MESSAGE_CREATE', groupOpenid: 'G1', userOpenid: 'U1',
        authorName: '南瓜', content: '看图', attachments: '[{"url":"https://x/1.png","contentType":"image/png"}]',
        arkData: '', eventTime: '', receivedAt: '2026-12-25 11:00:00.000',
      }];
    };
    const page = await harness.db.queryMessages({ limit: 10 });
    assert.equal(page.rows[0]!.attachments.startsWith('[{"url"'), true);
    assert.equal(page.rows[0]!.arkData, '');
  } finally {
    await harness.close();
  }
});

test('服务器转发的消息入库：event_type=SERVER_RELAY，作者记服务器名', async () => {
  const harness = fakeDatabase();
  try {
    await harness.db.insertServerMessage({ serverId: 'survival', serverName: '生存服', groupOpenid: 'G1', content: '南瓜 来到了服务器' });
    const call = harness.calls[0]!;
    assert.ok(call.sql.includes('SERVER_RELAY'), '要用 SERVER_RELAY 事件类型（前端靠它分「服务器」卡片）');
    assert.equal(call.params[1], 'G1');
    assert.equal(call.params[2], '生存服');
    assert.equal(call.params[3], '南瓜 来到了服务器');
  } finally {
    await harness.close();
  }
});

test('群服互通：机器人转发到群的服务器消息也会记进消息记录', async () => {
  const config = loadConfig({ dryRun: true }, { ...process.env, QQBOT_HTTP_PORT: '0', QQBOT_DB_ENABLED: 'false' });
  const settings = new SettingsStore(config);
  await settings.update({
    mcBridge: {
      servers: [{
        id: 'survival', name: '生存服', token: 'tok-survival-123', groupOpenid: 'G1',
        relayGameToQQ: true, relayQQToGame: true, relayJoinLeave: true, relayDeath: true, allowBind: true,
        platform: 'java',
      }],
    },
  });
  const recorded: Array<Record<string, unknown>> = [];
  const db: any = {
    insertServerMessage: async (input: Record<string, unknown>) => { recorded.push(input); },
  };
  let handler: ((event: any) => void) | null = null;
  const hub: any = { setEventHandler(fn: any) { handler = fn; } };
  const sent: string[] = [];
  const bot: any = {
    settings,
    sendTo: async (_scene: string, openid: string, message: any) => { sent.push(`${openid}|${message.content}`); return {}; },
  };
  const plugin = createMcBridgePlugin(hub, db, new Logger('error'));
  plugin.setup?.(bot);
  handler?.({ kind: 'death', serverId: 'survival', player: '南瓜', message: '南瓜 被 苦力怕 炸死了' });
  await new Promise((resolve) => setTimeout(resolve, 10));
  assert.equal(sent.length, 1, '消息照常发到群');
  await new Promise((resolve) => setTimeout(resolve, 10));
  assert.equal(recorded.length, 1, '同一条也要写进消息记录');
  assert.equal(recorded[0]!.serverName, '生存服');
  assert.equal(recorded[0]!.groupOpenid, 'G1');
  assert.ok(String(recorded[0]!.content).includes('苦力怕'));
});
