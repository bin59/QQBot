import assert from 'node:assert/strict';
import test from 'node:test';
import WebSocket from 'ws';
import { loadConfig } from '../src/config';
import { Logger } from '../src/logger';
import { NullDatabase } from '../src/db';
import { QQBot } from '../src/bot';
import { LocalHttpServer } from '../src/http';
import { SettingsStore, applySettingsPatch, defaultSettings } from '../src/settings';
import { McBridgeHub, renderKickMessage } from '../src/mcbridgehub';
import {
  createMcBridgePlugin, parseBindCodeMessage, parseBindTarget, formatBridgeEvent, fillBridgeTemplate, hitsBlockWords,
  pickBindPlatform, isMcAdmin, isMcPublicCommand, parseGroupMcCommand, resolveGroupMcCommand,
} from '../src/features/mcbridge';
import { DEFAULT_BRIDGE_TEMPLATES } from '../src/settings';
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
  // 群内直接绑定：支持游戏名（含基岩版 . 前缀），仍拒绝句子
  assert.equal(parseBindTarget('绑定 #123456'), '123456');
  assert.equal(parseBindTarget('绑定 Steve'), 'Steve');
  assert.equal(parseBindTarget('绑定Steve'), 'Steve');
  assert.equal(parseBindTarget('  /绑定 .LananZzz9887  '), '.LananZzz9887');
  assert.equal(parseBindTarget('<@!bot> 绑定 Merry_1'), 'Merry_1');
  assert.equal(parseBindTarget('绑定 java Steve'), null);
  assert.equal(parseBindTarget('绑定一下'), null);
});

test('群服互通设置：校验 token、群与服务器标识', () => {
  const base = defaultSettings(loadConfig({ dryRun: true }));
  const ok = applySettingsPatch(base, { mcBridge: { servers: [bridgeServer()] } });
  assert.deepEqual(ok.errors, []);
  assert.equal(ok.value.mcBridge.servers.length, 1);
  assert.deepEqual(ok.value.mcBridge.servers[0]!.platforms, ['java'], '旧配置只写 platform 时按单平台处理');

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

test('群内 MC 指令：前缀解析、游戏管理员与自定义指令权限', () => {
  assert.equal(parseGroupMcCommand('!list', '!'), 'list');
  assert.equal(parseGroupMcCommand('<@!bot> !time set day', '!'), 'time set day');
  assert.equal(parseGroupMcCommand('  /list', '!'), null);
  assert.equal(parseGroupMcCommand('!', '!'), '');

  const cfg = {
    mcCommandPrefix: '!',
    mcAdmins: ['ADMIN1'],
    mcCommands: [
      { name: '在线', command: 'list', permission: 'all' as const },
      { name: '天气', command: 'weather {args}', permission: 'admin' as const },
    ],
  };
  assert.equal(isMcAdmin(cfg, 'ADMIN1'), true);
  assert.equal(isMcAdmin(cfg, 'USER1'), false);
  assert.equal(isMcAdmin(cfg, 'USER1', 'ADMIN1'), true);

  // 普通群友：自定义普通指令可用，{args} 会替换
  const all = resolveGroupMcCommand(cfg, '在线', false);
  assert.equal(all.ok, true);
  assert.ok(all.ok && all.command === 'list');
  // 普通群友：管理员指令被拦
  const denied = resolveGroupMcCommand(cfg, '天气 clear', false);
  assert.equal(denied.ok, false);
  assert.ok(!denied.ok && denied.error.includes('仅游戏管理员'));
  // 管理员：管理员自定义指令 + {args}
  const weather = resolveGroupMcCommand(cfg, '天气 clear', true);
  assert.ok(weather.ok && weather.command === 'weather clear' && weather.raw === false);
  // 管理员：任意 MC 指令直接执行
  const raw = resolveGroupMcCommand(cfg, 'time set day', true);
  assert.ok(raw.ok && raw.command === 'time set day' && raw.raw === true);
  // 普通群友：没命中的指令拒绝并提示可用自定义指令
  const unknown = resolveGroupMcCommand(cfg, 'time set day', false);
  assert.ok(!unknown.ok && unknown.error.includes('!在线'));

  // 普通群友可用指令白名单：list / help 这类所有人都有权限的指令直接放行
  const pubCfg = { ...cfg, mcPublicCommands: ['list', 'help', 'time query'] };
  assert.equal(isMcPublicCommand(pubCfg.mcPublicCommands, '/list'), true);
  assert.equal(isMcPublicCommand(pubCfg.mcPublicCommands, 'list'), true);
  assert.equal(isMcPublicCommand(pubCfg.mcPublicCommands, 'time query day'), true);
  assert.equal(isMcPublicCommand(pubCfg.mcPublicCommands, 'time set day'), false);
  assert.equal(isMcPublicCommand([], 'list'), false);
  const pubList = resolveGroupMcCommand(pubCfg, 'list', false);
  assert.ok(pubList.ok && pubList.command === 'list' && pubList.permission === 'all' && pubList.raw === true);
  // 白名单清空后：普通群友发 list 也被拒（只剩自定义的 all 指令）
  const emptyPub = resolveGroupMcCommand({ ...cfg, mcPublicCommands: [] }, 'list', false);
  assert.ok(!emptyPub.ok && emptyPub.error.includes('没有自定义指令「list」') && emptyPub.error.includes('!在线'));
  const noneAtAll = resolveGroupMcCommand({ mcCommandPrefix: '!', mcCommands: [], mcPublicCommands: [] }, 'list', false);
  assert.ok(!noneAtAll.ok && noneAtAll.error.includes('没有对普通群友开放'));
});

test('踢出提示占位符：{code} / {player} / {minutes} 可自定义，缺省自动补有效期', () => {
  assert.equal(
    renderKickMessage('来 QQ 群发「绑定 {code}」找 {player}，{minutes} 分钟内有效', '4821', 'Steve', 10),
    '来 QQ 群发「绑定 4821」找 Steve，10 分钟内有效',
  );
  // 写了 {code} 但没写有效期：自动补一行有效期
  assert.equal(
    renderKickMessage('请发「绑定 {code}」', '4821', 'Steve', 7),
    '请发「绑定 4821」\n绑定码 7 分钟内有效，过期重新进服即可刷新。',
  );
  // 没写 {code}：先补绑定码行，再补有效期行
  assert.equal(
    renderKickMessage('先去绑定', '4821', 'Steve', 15),
    '先去绑定\n本次绑定码：【4821】，在 QQ 群发送「绑定 4821」即可绑定角色。\n绑定码 15 分钟内有效，过期重新进服即可刷新。',
  );
  // 自己写了「分钟」就不再补
  assert.equal(renderKickMessage('绑定 {code}，5 分钟有效', '4821', 'Steve', 15), '绑定 4821，5 分钟有效');
});

test('群服互通：握手、绑定验证码、群消息双向转发与强制绑定', async () => {
  const config = loadConfig({ dryRun: true }, { ...process.env, QQBOT_HTTP_PORT: '0', QQBOT_DB_ENABLED: 'false' });
  config.http.port = 0;
  config.http.host = '127.0.0.1';
  const settings = new SettingsStore(config);
  await settings.update({
    mcBridge: {
      servers: [
        bridgeServer({
          forceBind: true, loginCodeMinutes: 7, mcAdmins: ['U1'],
          mcCommands: [
            { name: '在线', command: 'list', permission: 'all' },
            { name: '天气', command: 'weather {args}', permission: 'admin' },
          ],
        }),
        // 同群第二台（创造服）：没设游戏管理员、没配自定义指令，普通群友只能用默认白名单
        bridgeServer({ id: 'creative', name: '创造服', token: 'tok-creative-456' }),
      ],
    },
  });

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
  db.getMember = async (openid: string) => ({ openid, qqUin: '569428313', name: '南瓜', groupName: '南瓜' });
  const playerLogins: any[] = [];
  const playerOwners: any[] = [];
  db.recordMcPlayer = async (platform: string, info: any) => { playerLogins.push({ platform, ...info }); };
  db.bindMcPlayerOwner = async (platform: string, playerName: string, qqOpenid: string, uuid: string) => {
    playerOwners.push({ platform, playerName, qqOpenid, uuid });
  };
  db.updateMcBindingUuid = async () => 0;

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
    ws2.on('message', (data) => {
      const msg = JSON.parse(String(data));
      queue2.push(msg);
      if (msg.op === 4 && msg.exec_op === 'RUN_COMMAND' && msg.callback_id) {
        ws2.send(JSON.stringify({
          op: 5, callback_id: msg.callback_id, exec_op: 'RUN_COMMAND', success: true,
          text: msg.command === 'list' ? 'There are 1 of a max of 20 players online: Steve' : `执行了 /${msg.command}`,
        }));
      }
    });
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

    // 同群第二台服务器（创造服）也连上
    const ws3 = new WebSocket(`ws://127.0.0.1:${port}/bridge`);
    const queue3: any[] = [];
    ws3.on('message', (data) => {
      const msg = JSON.parse(String(data));
      queue3.push(msg);
      if (msg.op === 4 && msg.exec_op === 'RUN_COMMAND' && msg.callback_id) {
        ws3.send(JSON.stringify({
          op: 5, callback_id: msg.callback_id, exec_op: 'RUN_COMMAND', success: true,
          text: msg.command === 'list' ? 'There are 2 of a max of 20 players online: Alex' : `创造服执行了 /${msg.command}`,
        }));
      }
    });
    await new Promise<void>((resolve, reject) => { ws3.once('open', () => resolve()); ws3.once('error', reject); });
    const wait3 = async (predicate: (msg: any) => boolean): Promise<any> => {
      const deadline = Date.now() + 3000;
      while (Date.now() < deadline) {
        const index = queue3.findIndex(predicate);
        if (index >= 0) return queue3.splice(index, 1)[0];
        await new Promise((resolve) => setTimeout(resolve, 15));
      }
      throw new Error('等待创造服插件消息超时');
    };
    const send3 = (packet: Record<string, unknown>) => ws3.send(JSON.stringify(packet));
    await wait3((m) => m.op === 0);
    send3({ op: 1, token: 'tok-creative-456', plugin_version: '2.4.0', server_description: 'creative@cloud' });
    const idOk3 = await wait3((m) => m.op === 3);
    assert.equal(idOk3.server_name, '创造服');

    await wait2((m) => m.op === 0);
    send2({ op: 1, token: 'tok-survival-123', plugin_version: '2.4.0', server_description: 'survival@cloud' });
    const idOk = await wait2((m) => m.op === 3);
    assert.equal(idOk.server_name, '生存服');

    send2({ op: 4, exec_op: 'NEED_SYNC_SETTING', callback_id: '' });
    const sync = await wait2((m) => m.exec_op === 'SYNC_SETTINGS_UPDATED');
    assert.equal(sync.op, 4);

    // 登录校验：未绑定且强制绑定 → kick=true
    send2({ op: 4, exec_op: 'PLAYER_JOIN', callback_id: 'cb-join', player: { player_name: 'Steve', player_uuid: '11111111-2222-3333-4444-555555555555', ip: '10.0.0.8' } });
    const joinResult = await wait2((m) => m.op === 5 && m.callback_id === 'cb-join');
    assert.equal(joinResult.kick, true);
    assert.ok(String(joinResult.kick_message).startsWith('先去绑定'));
    const steveCode = String(joinResult.kick_message).match(/绑定 (\d{4})/)?.[1] ?? '';
    assert.ok(/^\d{4}$/.test(steveCode), '踢出提示里应带 4 位数字绑定码');
    assert.ok(String(joinResult.kick_message).includes('7 分钟内有效'), '踢出提示里应写明后台配置的绑定码有效期（loginCodeMinutes）');
    assert.deepEqual(hub.state()[0]!.players, [], '被强制绑定踢出的玩家只是尝试登录，不算在线玩家');
    // 登录上报：玩家信息入库（名字 / UUID / IP / 服务器）
    assert.equal(playerLogins[0].platform, 'java');
    assert.equal(playerLogins[0].name, 'Steve');
    assert.equal(playerLogins[0].uuid, '11111111-2222-3333-4444-555555555555');
    assert.equal(playerLogins[0].ip, '10.0.0.8');
    assert.equal(playerLogins[0].serverId, 'survival');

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
    const owner = playerOwners.find((item) => item.playerName === 'Steve');
    assert.ok(owner, '绑定成功后应更新玩家信息里的绑定 QQ');
    assert.equal(owner.qqOpenid, 'U1');
    assert.equal(owner.uuid, '11111111-2222-3333-4444-555555555555');
    const notify = await wait2((m) => m.exec_op === 'BIND_SUCCESS_NOTIFY');
    assert.equal(notify.player_name, 'Steve');
    assert.equal(notify.account_id, 'U1');
    assert.equal(notify.account_name, '南瓜');
    assert.equal(notify.account_qq, '569428313');

    // 绑定后再次登录校验放行，并被记为在线
    send2({ op: 4, exec_op: 'PLAYER_JOIN', callback_id: 'cb-join2', player: { player_name: 'Steve', player_uuid: '11111111-2222-3333-4444-555555555555', ip: '' } });
    const join2 = await wait2((m) => m.op === 5 && m.callback_id === 'cb-join2');
    assert.equal(join2.kick, false);
    assert.deepEqual(hub.state()[0]!.players, ['Steve']);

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

    // 群内 MC 指令：普通群友只能用「普通权限」的自定义指令
    assert.equal(await plugin.onMessage!(ctx('!在线', 'G1', 'U9', '路人'), bot), true);
    assert.ok(replies.some((item) => item.includes('There are 1 of a max of 20 players online: Steve')), '应回复插件返回的指令输出');
    // 普通群友：管理员权限的自定义指令被拒
    assert.equal(await plugin.onMessage!(ctx('!天气 clear', 'G1', 'U9', '路人'), bot), true);
    assert.ok(replies.some((item) => item.includes('仅游戏管理员')));
    // 普通群友：任意 MC 指令被拒并提示可用指令
    assert.equal(await plugin.onMessage!(ctx('!time set day', 'G1', 'U9', '路人'), bot), true);
    assert.ok(replies.some((item) => item.includes('没有自定义指令') && item.includes('!在线')));
    // 游戏管理员：可直接执行任意 MC 指令，也可用管理员自定义指令（带 {args}）
    assert.equal(await plugin.onMessage!(ctx('!time set day', 'G1', 'U1', '南瓜'), bot), true);
    assert.ok(replies.some((item) => item.includes('/time set day') && item.includes('执行了 /time set day')));
    assert.equal(await plugin.onMessage!(ctx('!天气 clear', 'G1', 'U1', '南瓜'), bot), true);
    assert.ok(replies.some((item) => item.includes('/weather clear') && item.includes('执行了 /weather clear')));
    // 普通群友直接发白名单指令（!list）：同群两台服务器都会执行并分别回结果
    replies.length = 0;
    assert.equal(await plugin.onMessage!(ctx('!list', 'G1', 'U9', '路人'), bot), true);
    const listReply = replies[replies.length - 1] || '';
    assert.ok(listReply.includes('【生存服】') && listReply.includes('Steve'), '生存服应执行 !list');
    assert.ok(listReply.includes('【创造服】') && listReply.includes('Alex'), '创造服也应执行 !list');
    assert.ok(listReply.includes('\n\n'), '多台服务器的输出应分段汇总');
    // 指令消息不再当聊天转进游戏
    assert.equal(queue2.filter((m) => m.exec_op === 'SEND_TO_CHAT').length, 0);

    // 状态接口
    const state = await (await fetch(`http://127.0.0.1:${port}/api/mcbridge/state`)).json();
    assert.equal(state.ok, true);
    assert.equal(state.servers[0].connected, true);
    assert.equal(state.servers[0].id, 'survival');
    assert.equal(state.servers[0].players[0], 'Steve');

    // 强制绑定踢出的玩家不用进游戏：踢出提示带 4 位数字码，群里直接「绑定 4821」即可
    send2({ op: 4, exec_op: 'PLAYER_JOIN', callback_id: 'cb-join-alex', player: { player_name: 'Alex', player_uuid: '22222222-3333-4444-5555-666666666666', ip: '10.0.0.9' } });
    const alexKick = await wait2((m) => m.op === 5 && m.callback_id === 'cb-join-alex');
    assert.equal(alexKick.kick, true);
    const alexCode = String(alexKick.kick_message).match(/绑定 (\d{4})/)?.[1] ?? '';
    assert.ok(/^\d{4}$/.test(alexCode), 'Alex 的踢出提示应带 4 位数字绑定码');
    const directByCode = await plugin.onMessage!(ctx(`绑定 ${alexCode}`, 'G1', 'U2', '小明'), bot);
    assert.equal(directByCode, true);
    const alexRow = bindings.find((item) => item.playerName === 'Alex');
    assert.ok(alexRow, '群内输入绑定码应写入数据库');
    assert.equal(alexRow.uuid, '22222222-3333-4444-5555-666666666666');
    assert.equal(alexRow.qqOpenid, 'U2');
    const alexNotify = await wait2((m) => m.exec_op === 'BIND_SUCCESS_NOTIFY' && m.player_name === 'Alex');
    assert.equal(alexNotify.account_id, 'U2');
    assert.equal(alexNotify.account_name, '小明');

    // 兼容按游戏名直绑（新玩家 Bobby）
    send2({ op: 4, exec_op: 'PLAYER_JOIN', callback_id: 'cb-join-bobby', player: { player_name: 'Bobby', player_uuid: '33333333-4444-5555-6666-777777777777', ip: '10.0.0.10' } });
    await wait2((m) => m.op === 5 && m.callback_id === 'cb-join-bobby');
    const direct = await plugin.onMessage!(ctx('绑定 Bobby', 'G1', 'U3', '路人甲'), bot);
    assert.equal(direct, true);
    assert.ok(bindings.find((item) => item.playerName === 'Bobby'), '按角色名直绑仍应可用');

    // 不认识的玩家名 → 不绑，提示先尝试进服
    const before = bindings.length;
    const miss = await plugin.onMessage!(ctx('绑定 NobodyHere', 'G1', 'U3', '路人'), bot);
    assert.equal(miss, true);
    assert.equal(bindings.length, before);
    assert.ok(replies.some((item) => item.includes('没找到绑定码或最近尝试进服的玩家')));

    ws2.close();
    ws3.close();
  } finally {
    ws.close();
    hub.stop();
    server.stop();
  }
});

test('群服互通新配置：模板 / 屏蔽词 / 冷却 / 绑定关键词 的默认值与校验', () => {
  assert.equal(DEFAULT_BRIDGE_TEMPLATES.relayQQFormat, '[QQ] {name}：{content}');
  const base = defaultSettings(loadConfig({ dryRun: true }));
  assert.equal(base.mcBridge.enabled, true);
  assert.equal(base.mcBridge.heartbeatSec, 120);

  // 不传新字段 → 自动补默认值（老配置升级无感）
  const filled = applySettingsPatch(base, { mcBridge: { servers: [bridgeServer()] } });
  assert.deepEqual(filled.errors, []);
  const srv = filled.value.mcBridge.servers[0]!;
  assert.equal(srv.enabled, true);
  assert.equal(srv.qqCooldownSec, 0);
  assert.equal(srv.bindKeyword, '绑定');
  assert.deepEqual(srv.qqBlockWords, []);
  assert.deepEqual(srv.gameBlockWords, []);
  assert.equal(srv.relayGameFormat, DEFAULT_BRIDGE_TEMPLATES.relayGameFormat);
  assert.equal(srv.joinFormat, DEFAULT_BRIDGE_TEMPLATES.joinFormat);
  assert.equal(srv.deathFormat, DEFAULT_BRIDGE_TEMPLATES.deathFormat);
  assert.equal(srv.bindSuccessReply, DEFAULT_BRIDGE_TEMPLATES.bindSuccessReply);

  // 自定义值原样保留（数组 / 逗号字符串都行）
  const custom = applySettingsPatch(filled.value, {
    mcBridge: {
      enabled: false,
      heartbeatSec: 45,
      servers: [bridgeServer({
        enabled: false, qqCooldownSec: 30, bindKeyword: '绑定角色', relayQQFormat: '{name}在群里说：{content}',
        qqBlockWords: '广告, 刷屏', gameBlockWords: ['discord'], joinFormat: '{player} 来啦',
      })],
    },
  });
  assert.deepEqual(custom.errors, []);
  assert.equal(custom.value.mcBridge.enabled, false);
  assert.equal(custom.value.mcBridge.heartbeatSec, 45);
  const c = custom.value.mcBridge.servers[0]!;
  assert.equal(c.enabled, false);
  assert.equal(c.qqCooldownSec, 30);
  assert.equal(c.bindKeyword, '绑定角色');
  assert.deepEqual(c.qqBlockWords, ['广告', '刷屏']);
  assert.deepEqual(c.gameBlockWords, ['discord']);
  assert.equal(c.relayQQFormat, '{name}在群里说：{content}');
  assert.equal(c.joinFormat, '{player} 来啦');

  // 非法值整批拒绝
  const badKey = applySettingsPatch(filled.value, { mcBridge: { servers: [bridgeServer({ bindKeyword: '绑定 角色' })] } });
  assert.ok(badKey.errors.some((item) => item.includes('绑定关键词')));
  const badTimer = applySettingsPatch(filled.value, { mcBridge: { heartbeatSec: 3 } });
  assert.ok(badTimer.errors.some((item) => item.includes('心跳间隔')));
  const badTpl = applySettingsPatch(filled.value, { mcBridge: { servers: [bridgeServer({ relayQQFormat: 'x'.repeat(300) })] } });
  assert.ok(badTpl.errors.some((item) => item.includes('QQ→游戏模板')));
  const badWords = applySettingsPatch(filled.value, {
    mcBridge: { servers: [bridgeServer({ qqBlockWords: Array.from({ length: 60 }, (_, i) => 'w' + i) })] },
  });
  assert.ok(badWords.errors.some((item) => item.includes('屏蔽词')));
});

test('模板替换 / 屏蔽词 / 事件文案：{占位符}、命中和关闭', () => {
  assert.equal(fillBridgeTemplate('【{server}】{player}：{message}（{unknown}）', { server: '生存服', player: 'Steve', message: 'hi' }), '【生存服】Steve：hi（{unknown}）');
  assert.equal(hitsBlockWords('买点广告吧', ['广告']), true);
  assert.equal(hitsBlockWords('Discord 群', ['discord']), true);
  assert.equal(hitsBlockWords('你好', ['广告']), false);
  assert.equal(hitsBlockWords('你好', []), false);

  const cfg = bridgeServer({
    relayGameFormat: '「{server}」{player}说：{message}',
    joinFormat: '{player} 来到 {server}',
    leaveFormat: '{player} 走了',
    deathFormat: '{player} 被 {killer} 干掉了',
    gameBlockWords: ['discord'],
  }) as any;
  assert.equal(formatBridgeEvent(cfg, { kind: 'chat', serverId: 'survival', player: 'Steve', message: 'hi' }), '「生存服」Steve说：hi');
  // 屏蔽词命中就不转发
  assert.equal(formatBridgeEvent(cfg, { kind: 'chat', serverId: 'survival', player: 'Steve', message: '来 Discord 玩' }), null);
  assert.equal(formatBridgeEvent(cfg, { kind: 'join', serverId: 'survival', player: 'Steve' }), 'Steve 来到 生存服');
  assert.equal(formatBridgeEvent(cfg, { kind: 'leave', serverId: 'survival', player: 'Steve' }), 'Steve 走了');
  assert.equal(formatBridgeEvent(cfg, { kind: 'death', serverId: 'survival', player: 'Steve', message: '', killer: 'Zombie' }), 'Steve 被 Zombie 干掉了');
  // 停用的服务器什么都不转发
  assert.equal(formatBridgeEvent({ ...cfg, enabled: false }, { kind: 'chat', serverId: 'survival', player: 'Steve', message: 'hi' }), null);

  // 可自定义绑定关键词
  assert.equal(parseBindCodeMessage('绑定角色 #123456', '绑定角色'), '123456');
  assert.equal(parseBindCodeMessage('绑定 #123456', '绑定角色'), null);
});

test('插件：QQ→游戏 模板 / 屏蔽词 / 冷却；自定义绑定关键词与绑定成功回复', async () => {
  const config = loadConfig({ dryRun: true }, { ...process.env, QQBOT_HTTP_PORT: '0', QQBOT_DB_ENABLED: 'false' });
  const settings = new SettingsStore(config);
  await settings.update({
    mcBridge: {
      servers: [bridgeServer({
        relayQQFormat: '{name}(QQ)：{content}', qqBlockWords: ['广告'], qqCooldownSec: 30, bindKeyword: '绑定角色',
        bindSuccessReply: '{server} 的 {player} 已绑定到 {member}（{platform}）{uuidNote}', joinFormat: '{player} 来啦',
      })],
    },
  });
  const chats: string[] = [];
  const replies: string[] = [];
  const toGroup: string[] = [];
  const db: any = new NullDatabase();
  db.addMcBinding = async (openid: string, platform: string, playerName: string, uuid: string) => ({
    ok: true, message: 'ok', binding: { id: 1, qqOpenid: openid, platform, playerName, uuid, boundAt: '2026-12-23 10:00:00' },
  });
  let handler: ((event: any) => void) | null = null;
  const hub: any = {
    setEventHandler(fn: any) { handler = fn; },
    sendToChat: (id: string, text: string) => { chats.push(`${id}|${text}`); return true; },
    takeBindCode: (code: string) => (code === '123456' ? { code, serverId: 'survival', playerName: 'Steve', uuid: 'UUID-1', expiresAt: 0 } : null),
    playerUuid: () => 'UUID-1',
    notifyBindSuccess: () => true,
  };
  const bot: any = {
    config: { commandPrefix: '/' },
    settings,
    sendTo: async (scene: string, openid: string, message: any) => { toGroup.push(`${scene}:${openid}|${message.content}`); return {}; },
    reply: async (_ctx: any, text: string) => { replies.push(text); return {}; },
  };
  const plugin = createMcBridgePlugin(hub, db, logger);
  plugin.setup?.(bot);

  // QQ 聊天 → 游戏：自定义模板
  await plugin.onMessage!(ctx('今晚打龙吗', 'G1', 'U1', '南瓜'), bot);
  assert.deepEqual(chats, ['survival|南瓜(QQ)：今晚打龙吗']);
  // 30 秒冷却内同一个人再发 → 不转
  await plugin.onMessage!(ctx('有人吗', 'G1', 'U1', '南瓜'), bot);
  assert.equal(chats.length, 1);
  // 换个人不受影响
  await plugin.onMessage!(ctx('来了', 'G1', 'U2', '阿鱼'), bot);
  assert.equal(chats.length, 2);
  // 屏蔽词命中 → 不转
  await plugin.onMessage!(ctx('看广告', 'G1', 'U3', '南瓜3'), bot);
  assert.equal(chats.length, 2);

  // 绑定：默认关键词不再生效（被当普通聊天），改后的「绑定角色」生效
  const pluginCfg = settings.get();
  pluginCfg.mcBridge.servers[0]!.qqCooldownSec = 0;
  await plugin.onMessage!(ctx('绑定 #123456', 'G1', 'U9', '路人'), bot);
  assert.equal(replies.length, 0);
  assert.equal(chats.length, 3, '没写「绑定角色」时被当成普通群聊转发');
  const ok = await plugin.onMessage!(ctx('绑定角色 #123456', 'G1', 'U1', '南瓜'), bot);
  assert.equal(ok, true);
  assert.equal(replies.length, 1);
  assert.equal(replies[0], '生存服 的 Steve 已绑定到 南瓜（Java）（UUID UUID-1）');

  // 游戏事件 → QQ：自定义进服模板
  handler!({ kind: 'join', serverId: 'survival', player: 'Alex' });
  await new Promise((resolve) => setTimeout(resolve, 20));
  assert.ok(toGroup.some((item) => item === 'group:G1|Alex 来啦'));
});

test('群服互通：总开关关闭 / 停用服务器 → 插件被拒（4002）；心跳间隔写进 Hello', async () => {
  const config = loadConfig({ dryRun: true }, { ...process.env, QQBOT_HTTP_PORT: '0', QQBOT_DB_ENABLED: 'false' });
  config.http.port = 0;
  config.http.host = '127.0.0.1';
  const settings = new SettingsStore(config);
  await settings.update({ mcBridge: { enabled: false, heartbeatSec: 45, servers: [bridgeServer()] } });
  const db: any = new NullDatabase();
  const hub = new McBridgeHub({ settings: () => settings.get(), db, log: logger });
  const bot = new QQBot(config, logger);
  bot.db = db;
  bot.settings = settings;
  bot.mcBridgeHub = hub;
  const server = new LocalHttpServer(bot, logger);
  server.start();
  const port = await waitPort(server);

  const tryConnect = async (token: string): Promise<{ hello: any; closeCode: number }> => {
    const ws = new WebSocket(`ws://127.0.0.1:${port}/bridge`);
    let hello: any = null;
    const closed = new Promise<number>((resolve) => ws.once('close', (code) => resolve(code)));
    ws.on('message', (data) => {
      const msg = JSON.parse(String(data));
      if (msg.op === 0) {
        hello = msg;
        ws.send(JSON.stringify({ op: 1, token, plugin_version: '2.4.0', server_description: 'x' }));
      }
    });
    const code = await Promise.race([
      closed,
      new Promise<number>((resolve) => setTimeout(() => resolve(-1), 800)),
    ]);
    try { ws.terminate(); } catch { /* ignore */ }
    return { hello, closeCode: code };
  };

  try {
    // 总开关关闭：握手时带出自定义心跳，Identify 后被拒 4002
    const denied = await tryConnect('tok-survival-123');
    assert.equal(denied.hello.interval, 45);
    assert.equal(denied.closeCode, 4002);
    assert.equal(hub.state()[0]!.connected, false);

    // 打开总开关，但停用这台服务器：仍然 4002
    await settings.update({ mcBridge: { enabled: true, servers: [bridgeServer({ enabled: false })] } });
    const offServer = await tryConnect('tok-survival-123');
    assert.equal(offServer.closeCode, 4002);

    // 都打开后能正常连上（IdentifySuccess）
    await settings.update({ mcBridge: { servers: [bridgeServer()] } });
    const ws = new WebSocket(`ws://127.0.0.1:${port}/bridge`);
    const got = await new Promise<string>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('等待 IdentifySuccess 超时')), 3000);
      ws.on('message', (data) => {
        const msg = JSON.parse(String(data));
        if (msg.op === 0) ws.send(JSON.stringify({ op: 1, token: 'tok-survival-123', plugin_version: '2.4.0', server_description: 'x' }));
        if (msg.op === 3) { clearTimeout(timer); resolve('ok'); }
      });
    });
    assert.equal(got, 'ok');
    assert.equal(hub.state()[0]!.connected, true);
    ws.terminate();
  } finally {
    hub.stop();
    server.stop();
  }
});

test('绑定平台可多选：platforms 解析（数组 / 旧 platform 兼容 / 非法拒绝）', () => {
  const base = defaultSettings(loadConfig({ dryRun: true }));
  const both = applySettingsPatch(base, { mcBridge: { servers: [bridgeServer({ platforms: ['java', 'bedrock'] })] } });
  assert.deepEqual(both.errors, []);
  assert.deepEqual(both.value.mcBridge.servers[0]!.platforms, ['java', 'bedrock']);

  const str = applySettingsPatch(base, { mcBridge: { servers: [bridgeServer({ platforms: '基岩, java' })] } });
  assert.deepEqual(str.errors, []);
  assert.deepEqual(str.value.mcBridge.servers[0]!.platforms, ['java', 'bedrock'], '统一按 Java、基岩排序');

  // 只选基岩（旧 platform 字段也能用）
  const onlyBe = applySettingsPatch(base, { mcBridge: { servers: [bridgeServer({ platform: 'bedrock' })] } });
  assert.deepEqual(onlyBe.errors, []);
  assert.deepEqual(onlyBe.value.mcBridge.servers[0]!.platforms, ['bedrock']);

  // 不认识的值 / 空数组 → 空数组回落到 java，非法写法整批拒绝
  const blank = applySettingsPatch(base, { mcBridge: { servers: [bridgeServer({ platforms: [] })] } });
  assert.deepEqual(blank.value.mcBridge.servers[0]!.platforms, ['java']);
  const bad = applySettingsPatch(base, { mcBridge: { servers: [bridgeServer({ platforms: ['java', 'switch'] })] } });
  assert.ok(bad.errors.some((item) => item.includes('绑定平台')));
  assert.equal(bad.value.mcBridge.servers.length, 0, '校验失败整批不保存');
});

test('互通服绑定时自动认平台：已有绑定 > 名字前缀（. = 基岩）> 第一个平台', async () => {
  assert.equal(pickBindPlatform(['java', 'bedrock'], 'Steve'), 'java');
  assert.equal(pickBindPlatform(['java', 'bedrock'], '.BedrockKid'), 'bedrock');
  assert.equal(pickBindPlatform(['bedrock'], 'Steve'), 'bedrock');
  assert.equal(pickBindPlatform(['java'], '.BedrockKid'), 'java', '没勾基岩就按勾的平台记');
  assert.equal(pickBindPlatform(['java', 'bedrock'], 'Steve', ['bedrock']), 'bedrock', '同名已在基岩绑过 → 沿用');
  assert.equal(pickBindPlatform(undefined, '.Kid'), 'java', '缺省只认 java');

  // 走一遍插件绑定流程：互通服勾两个平台，基岩角色名（. 开头）落 bedrock
  const config = loadConfig({ dryRun: true }, { ...process.env, QQBOT_HTTP_PORT: '0', QQBOT_DB_ENABLED: 'false' });
  const settings = new SettingsStore(config);
  await settings.update({ mcBridge: { servers: [bridgeServer({ platforms: ['java', 'bedrock'] })] } });
  const added: Array<{ platform: string; player: string }> = [];
  const replies: string[] = [];
  const db: any = new NullDatabase();
  db.getMcBindingByPlayer = async () => null;
  db.addMcBinding = async (_openid: string, platform: string, playerName: string) => {
    added.push({ platform, player: playerName });
    return { ok: true, message: 'ok', binding: { id: 1, qqOpenid: _openid, platform, playerName, uuid: '', boundAt: '' } };
  };
  const hub: any = {
    setEventHandler() {},
    sendToChat: () => true,
    takeBindCode: (code: string) => (code === '123456'
      ? { code, serverId: 'survival', playerName: '.BedrockKid', uuid: '', expiresAt: 0 } : null),
    playerUuid: () => '',
    notifyBindSuccess: () => true,
  };
  const bot: any = {
    config: { commandPrefix: '/' }, settings,
    sendTo: async () => ({}),
    reply: async (_ctx: any, text: string) => { replies.push(text); return {}; },
  };
  const plugin = createMcBridgePlugin(hub, db, logger);
  plugin.setup?.(bot);
  const ok = await plugin.onMessage!(ctx('绑定 #123456', 'G1', 'U1', '南瓜'), bot);
  assert.equal(ok, true);
  assert.deepEqual(added, [{ platform: 'bedrock', player: '.BedrockKid' }]);
  assert.ok(replies[0]!.includes('基岩'), '回复里的 {platform} 显示为 基岩');
});

test('群服互通：PLAYER_LIST / GET_SERVER_INFO 请求插件查询在线玩家（实时在线）', async () => {
  const config = loadConfig({ dryRun: true }, { ...process.env, QQBOT_HTTP_PORT: '0', QQBOT_DB_ENABLED: 'false' });
  config.http.port = 0;
  config.http.host = '127.0.0.1';
  const settings = new SettingsStore(config);
  await settings.update({ mcBridge: { servers: [bridgeServer()] } });
  const db: any = new NullDatabase();
  const hub = new McBridgeHub({ settings: () => settings.get(), db, log: logger });
  const bot = new QQBot(config, logger);
  bot.db = db;
  bot.settings = settings;
  bot.mcBridgeHub = hub;
  const server = new LocalHttpServer(bot, logger);
  server.start();
  const port = await waitPort(server);

  const ws = new WebSocket(`ws://127.0.0.1:${port}/bridge`);
  ws.on('message', (data) => {
    const msg = JSON.parse(String(data));
    if (msg.op === 0) ws.send(JSON.stringify({ op: 1, token: 'tok-survival-123', plugin_version: '2.4.0', server_description: 'x' }));
    if (msg.op === 4 && msg.exec_op === 'PLAYER_LIST') {
      ws.send(JSON.stringify({
        op: 5, callback_id: msg.callback_id, exec_op: 'PLAYER_LIST',
        list: [
          { player_name: 'Steve', player_uuid: 'uuid-steve', ip: '1.2.3.4', skin_url: '', bedrock: false },
          { player_name: '.BedrockKid', player_uuid: 'uuid-kid', ip: '', skin_url: '', bedrock: true },
        ],
      }));
    }
    if (msg.op === 4 && msg.exec_op === 'GET_SERVER_INFO') {
      ws.send(JSON.stringify({
        op: 5, callback_id: msg.callback_id, exec_op: 'GET_SERVER_INFO',
        server_name: '南瓜生存服', server_version: '1.21.4', plugin_version: '2.4.0',
        has_geyser: true, is_online_mode: true,
      }));
    }
  });
  try {
    await new Promise<void>((resolve, reject) => { ws.once('open', () => resolve()); ws.once('error', reject); });
    const deadline = Date.now() + 3000;
    while (!hub.isConnected('survival')) {
      if (Date.now() > deadline) throw new Error('插件未连上');
      await new Promise((resolve) => setTimeout(resolve, 15));
    }

    const players = await hub.queryPlayers('survival');
    assert.deepEqual(players, [
      { name: 'Steve', uuid: 'uuid-steve', bedrock: false },
      { name: '.BedrockKid', uuid: 'uuid-kid', bedrock: true },
    ]);
    const info = await hub.queryServerInfo('survival');
    assert.equal(info?.serverName, '南瓜生存服');
    assert.equal(info?.hasGeyser, true);
    // 没连接的服务器：直接 null，不等待
    assert.equal(await hub.queryPlayers('nope'), null);
  } finally {
    try { ws.terminate(); } catch { /* ignore */ }
    server.stop();
    hub.stop();
  }
});
