import assert from 'node:assert/strict';
import test from 'node:test';
import WebSocket from 'ws';
import { loadConfig } from '../src/config';
import { Logger } from '../src/logger';
import { NullDatabase } from '../src/db';
import { QQBot } from '../src/bot';
import { LocalHttpServer } from '../src/http';
import { SettingsStore, applySettingsPatch, defaultSettings } from '../src/settings';
import { McBridgeHub } from '../src/mcbridgehub';
import { createMcBridgePlugin, parseBindCodeMessage, formatBridgeEvent } from '../src/features/mcbridge';
import type { MessageContext } from '../src/types';
import { waitPort } from './support';

const logger = new Logger('error');

function ctx(content: string, group = 'G1', user = 'U1', name = '南瓜'): MessageContext {
  return {
    scene: 'group', eventId: 'e1', msgId: 'm1', targetOpenid: group, userOpenid: user,
    authorName: name, content, rawContent: content, timestamp: '',
    attachments: [], isBot: false, dedupeKey: `k-${content}`, payload: { op: 0 },
  };
}

function bridgeServer(overrides: Record<string, unknown> = {}) {
  return {
    id: 'survival',
    name: '生存服',
    token: 'tok-survival-123',
    groupOpenid: 'G1',
    relayGameToQQ: true,
    relayQQToGame: true,
    relayJoinLeave: true,
    relayDeath: true,
    allowBind: true,
    forceBind: false,
    bindKickMessage: '先去绑定',
    bindMinutes: 5,
    platform: 'java',
    ...overrides,
  };
}

test('解析群里的绑定验证码消息', () => {
  assert.equal(parseBindCodeMessage('绑定 #123456'), '123456');
  assert.equal(parseBindCodeMessage('绑定#123456'), '123456');
  assert.equal(parseBindCodeMessage('  /绑定　＃654321 '), '654321');
  assert.equal(parseBindCodeMessage('<@!bot> 绑定 #123456'), '123456');
  assert.equal(parseBindCodeMessage('绑定 java Steve'), null);
  assert.equal(parseBindCodeMessage('今天绑定了吗'), null);
});

test('群服互通设置：校验 token、群与服务器标识', () => {
  const base = defaultSettings(loadConfig({ dryRun: true }));
  const ok = applySettingsPatch(base, { mcBridge: { servers: [bridgeServer()] } });
  assert.deepEqual(ok.errors, []);
  assert.equal(ok.value.mcBridge.servers.length, 1);
  assert.equal(ok.value.mcBridge.servers[0]!.platform, 'java');

  const bad = applySettingsPatch(base, {
    mcBridge: {
      servers: [
        bridgeServer({ id: 'a', token: '123' }),
        bridgeServer({ id: 'a', token: 'tok-survival-456' }),
        bridgeServer({ id: 'b', token: 'tok-survival-789', groupOpenid: '' }),
      ],
    },
  });
  assert.ok(bad.errors.some((item) => item.includes('token')));
  assert.ok(bad.errors.some((item) => item.includes('QQ 群')));
  assert.ok(bad.errors.some((item) => item.includes('重复')));
});

test('游戏事件文案格式化与开关', () => {
  const cfg = bridgeServer() as any;
  assert.equal(formatBridgeEvent(cfg, { kind: 'chat', serverId: 'survival', player: 'Steve', message: '你好' }), '【生存服】Steve：你好');
  assert.equal(formatBridgeEvent(cfg, { kind: 'join', serverId: 'survival', player: 'Steve' }), '【生存服】Steve 加入了服务器');
  assert.equal(formatBridgeEvent(cfg, { kind: 'leave', serverId: 'survival', player: 'Steve' }), '【生存服】Steve 离开了服务器');
  assert.equal(formatBridgeEvent(cfg, { kind: 'death', serverId: 'survival', player: 'Steve', message: 'Steve was slain by Zombie' }), '【生存服】Steve was slain by Zombie');
  assert.equal(formatBridgeEvent({ ...cfg, relayDeath: false }, { kind: 'death', serverId: 'survival', player: 'Steve', message: 'x' }), null);
});

test('群服互通：握手、绑定验证码、群消息双向转发与强制绑定', async () => {
  const config = loadConfig({ dryRun: true }, { ...process.env, QQBOT_HTTP_PORT: '0', QQBOT_DB_ENABLED: 'false' });
  config.http.port = 0;
  config.http.host = '127.0.0.1';
  const settings = new SettingsStore(config);
  await settings.update({ mcBridge: { servers: [bridgeServer({ forceBind: true })] } });

  const bindings: any[] = [];
  const db: any = new NullDatabase();
  db.getMcBindingByPlayer = async (platform: string, name: string) =>
    bindings.find((item) => item.platform === platform && item.playerName === name) ?? null;
  db.addMcBinding = async (openid: string, platform: string, playerName: string, uuid: string, boundBy: string, note: string) => {
    const existing = await db.getMcBindingByPlayer(platform, playerName);
    if (existing) return { ok: false, message: `角色「${playerName}」已被其他 QQ 绑定` };
    const row = { id: bindings.length + 1, qqOpenid: openid, platform, playerName, uuid, boundBy, note, boundAt: '2026-12-18 21:00:00' };
    bindings.push(row);
    return { ok: true, message: `已绑定 ${playerName}`, binding: row };
  };
  db.getMember = async (openid: string) => ({ openid, name: '南瓜', groupName: '南瓜' });

  const sent: Array<{ scene: string; openid: string; text: string }> = [];
  const replies: string[] = [];
  const hub = new McBridgeHub({ settings: () => settings.get(), db, log: logger });
  const bot = new QQBot(config, logger);
  bot.db = db;
  bot.settings = settings;
  bot.mcBridgeHub = hub;
  bot.sendTo = (async (scene: string, openid: string, message: any) => {
    sent.push({ scene, openid, text: String(message.content ?? '') });
    return { id: 'ok' };
  }) as any;
  bot.reply = (async (_c: MessageContext, text: string) => {
    replies.push(text);
    return { id: 'ok' };
  }) as any;

  const server = new LocalHttpServer(bot, logger);
  server.start();
  const port = await waitPort(server);
  const ws = new WebSocket(`ws://127.0.0.1:${port}/bridge`);
  const queue: any[] = [];
  const waiters: Array<(msg: any) => void> = [];
  ws.on('message', (data) => {
    const msg = JSON.parse(String(data));
    const waiter = waiters.shift();
    if (waiter) waiter(msg);
    else queue.push(msg);
  });
  const next = (predicate: (msg: any) => boolean = () => true): Promise<any> => new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('等待插件消息超时')), 3000);
    const tryGet = (): boolean => {
      const index = queue.findIndex(predicate);
      if (index >= 0) {
        clearTimeout(timer);
        resolve(queue.splice(index, 1)[0]);
        return true;
      }
      return false;
    };
    if (tryGet()) return;
    const poll = () => {
      const index = queue.findIndex(predicate);
      if (index >= 0) {
        clearTimeout(timer);
        resolve(queue.splice(index, 1)[0]);
        return;
      }
      waiters.push((msg) => {
        if (predicate(msg)) {
          clearTimeout(timer);
          resolve(msg);
        } else {
          queue.push(msg);
          poll();
        }
      });
    };
    poll();
  });
  const send = (packet: Record<string, unknown>) => ws.send(JSON.stringify(packet));

  try {
    await new Promise<void>((resolve, reject) => {
      ws.once('open', () => resolve());
      ws.once('error', reject);
    });

    const hello = await next((m) => m.op === 0);
    assert.equal(hello.interval, 120);
    send({ op: 1, token: 'bad-token', plugin_version: '2.4.0', server_description: 'x' });
    // 错误令牌会被关掉；重新建连接走正确流程
    await new Promise<void>((resolve) => ws.once('close', () => resolve()));

    const ws2 = new WebSocket(`ws://127.0.0.1:${port}/bridge`);
    const queue2: any[] = [];
    ws2.on('message', (data) => queue2.push(JSON.parse(String(data))));
    await new Promise<void>((resolve, reject) => { ws2.once('open', () => resolve()); ws2.once('error', reject); });
    const wait2 = async (predicate: (msg: any) => boolean): Promise<any> => {
      const deadline = Date.now() + 3000;
      while (Date.now() < deadline) {
        const index = queue2.findIndex(predicate);
        if (index >= 0) return queue2.splice(index, 1)[0];
        await new Promise((resolve) => setTimeout(resolve, 15));
      }
      throw new Error('等待插件消息超时');
    };
    const send2 = (packet: Record<string, unknown>) => ws2.send(JSON.stringify(packet));

    await wait2((m) => m.op === 0);
    send2({ op: 1, token: 'tok-survival-123', plugin_version: '2.4.0', server_description: 'survival@cloud' });
    const idOk = await wait2((m) => m.op === 3);
    assert.equal(idOk.server_name, '生存服');

    send2({ op: 4, exec_op: 'NEED_SYNC_SETTING', callback_id: '' });
    const sync = await wait2((m) => m.exec_op === 'SYNC_SETTINGS_UPDATED');
    assert.equal(sync.op, 4);

    // 登录校验：未绑定且强制绑定 → kick=true
    send2({ op: 4, exec_op: 'PLAYER_JOIN', callback_id: 'cb-join', player: { player_name: 'Steve', player_uuid: '11111111-2222-3333-4444-555555555555', ip: '' } });
    const joinResult = await wait2((m) => m.op === 5 && m.callback_id === 'cb-join');
    assert.equal(joinResult.kick, true);
    assert.equal(joinResult.kick_message, '先去绑定');
    assert.deepEqual(hub.state()[0]!.players, ['Steve']);

    // 游戏内 /easybot bind → 拿验证码
    send2({ op: 4, exec_op: 'START_BIND', callback_id: 'cb-bind', player_name: 'Steve' });
    const bindResult = await wait2((m) => m.op === 5 && m.callback_id === 'cb-bind');
    assert.ok(/^\d{6}$/.test(bindResult.code));
    assert.ok(/^\d{2}:\d{2}$/.test(bindResult.time));

    // 群里发「绑定 #code」→ 入库并通知插件
    const plugin = createMcBridgePlugin(hub, db, logger);
    plugin.setup?.(bot);
    const handled = await plugin.onMessage!(ctx(`绑定 #${bindResult.code}`), bot);
    assert.equal(handled, true);
    assert.equal(bindings.length, 1);
    assert.equal(bindings[0].playerName, 'Steve');
    assert.equal(bindings[0].uuid, '11111111-2222-3333-4444-555555555555');
    assert.equal(bindings[0].platform, 'java');
    assert.ok(replies.some((item) => item.includes('绑定成功')));
    const notify = await wait2((m) => m.exec_op === 'BIND_SUCCESS_NOTIFY');
    assert.equal(notify.player_name, 'Steve');
    assert.equal(notify.account_id, 'U1');
    assert.equal(notify.account_name, '南瓜');

    // 绑定后再次登录校验放行
    send2({ op: 4, exec_op: 'PLAYER_JOIN', callback_id: 'cb-join2', player: { player_name: 'Steve', player_uuid: '11111111-2222-3333-4444-555555555555', ip: '' } });
    const join2 = await wait2((m) => m.op === 5 && m.callback_id === 'cb-join2');
    assert.equal(join2.kick, false);

    // 查询绑定状态
    send2({ op: 4, exec_op: 'QUERY_BIND_STATUS', callback_id: 'cb-q', player_name: 'Steve' });
    const status = await wait2((m) => m.op === 5 && m.callback_id === 'cb-q');
    assert.equal(status.is_bound, true);
    assert.equal(status.social_accounts[0].platform, 'qq');
    assert.equal(status.social_accounts[0].name, '南瓜');

    // 游戏聊天 → QQ 群
    send2({ op: 4, exec_op: 'SYNC_MESSAGE', callback_id: '', player: { player_name: 'Steve', player_uuid: 'u', player_name_raw: 'Steve' }, message: '大家好', use_command: false });
    await new Promise((resolve) => setTimeout(resolve, 80));
    assert.ok(sent.some((item) => item.scene === 'group' && item.openid === 'G1' && item.text === '【生存服】Steve：大家好'));

    // QQ 群聊天 → 游戏
    const handledChat = await plugin.onMessage!(ctx('今晚打龙吗'), bot);
    assert.equal(handledChat, false);
    const toChat = await wait2((m) => m.exec_op === 'SEND_TO_CHAT');
    assert.equal(toChat.text, '[QQ] 南瓜：今晚打龙吗');

    // 命令不转发到游戏
    await plugin.onMessage!(ctx('/help'), bot);
    await new Promise((resolve) => setTimeout(resolve, 60));
    assert.equal(queue2.filter((m) => m.exec_op === 'SEND_TO_CHAT').length, 0);

    // 状态接口
    const state = await (await fetch(`http://127.0.0.1:${port}/api/mcbridge/state`)).json();
    assert.equal(state.ok, true);
    assert.equal(state.servers[0].connected, true);
    assert.equal(state.servers[0].id, 'survival');
    assert.equal(state.servers[0].players[0], 'Steve');
    ws2.close();
  } finally {
    ws.close();
    hub.stop();
    server.stop();
  }
});
