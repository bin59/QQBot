import assert from 'node:assert/strict';
import test from 'node:test';
import { loadConfig } from '../src/config';
import { Logger } from '../src/logger';
import { QQBot } from '../src/bot';
import { NullDatabase, type SendTargetRow } from '../src/db';
import { LocalHttpServer } from '../src/http';

test('网页管理：常用发送目标的保存、切换与使用计数', async () => {
  const env = {
    ...process.env,
    QQBOT_HTTP_PORT: '0',
    QQBOT_HTTP_TOKEN: '',
    QQBOT_DB_ENABLED: 'false',
  };
  const config = loadConfig({ dryRun: true }, env);
  const logger = new Logger('error', undefined, 20);
  const bot = new QQBot(config, logger);
  bot.logger = logger;

  let seq = 0;
  let targets: SendTargetRow[] = [];
  const db: any = new NullDatabase();
  db.getSendTargets = async (scene?: string) =>
    targets.filter((item) => !scene || item.scene === scene).map((item) => ({ ...item }));
  db.saveSendTarget = async (scene: any, openid: string, label = '') => {
    let row = targets.find((item) => item.scene === scene && item.openid === openid);
    if (!row) {
      row = { id: ++seq, scene, openid, label, useCount: 0, lastUsedAt: '', createdAt: '' };
      targets.push(row);
    } else if (label) {
      row.label = label;
    }
    return { ...row };
  };
  db.deleteSendTarget = async (id: number) => {
    const before = targets.length;
    targets = targets.filter((item) => item.id !== id);
    return before - targets.length;
  };
  db.touchSendTarget = async (scene: any, openid: string) => {
    const row = targets.find((item) => item.scene === scene && item.openid === openid);
    if (row) row.useCount += 1;
  };
  bot.db = db;

  let sent: any = null;
  bot.sendTo = (async (scene: string, openid: string, message: unknown) => {
    sent = { scene, openid, message };
    return { id: 'MOCK_MESSAGE_ID' };
  }) as never;

  const server = new LocalHttpServer(bot, logger);
  server.start();
  await new Promise((resolve) => setTimeout(resolve, 200));
  const internal = (server as unknown as { server: { address: () => { port: number } } }).server;
  const base = `http://127.0.0.1:${internal.address().port}`;
  const jsonHeaders = { 'Content-Type': 'application/json' };

  const post = (path: string, body: unknown): Promise<Response> =>
    fetch(`${base}${path}`, { method: 'POST', headers: jsonHeaders, body: JSON.stringify(body) });

  try {
    // 场景必填校验
    assert.equal((await post('/api/send/target/add', { scene: 'bad', openid: 'x' })).status, 400);
    assert.equal((await post('/api/send/target/add', { scene: 'group', openid: '' })).status, 400);
    assert.equal((await post('/api/send/target/delete', { id: 0 })).status, 400);

    const saved = await (await post('/api/send/target/add', {
      scene: 'group',
      openid: 'GROUP_OPENID_A',
      label: '主服群',
    })).json();
    assert.equal(saved.ok, true);
    assert.equal(saved.target.label, '主服群');

    // 重复保存幂等，且空备注不会覆盖已有备注
    await post('/api/send/target/add', { scene: 'group', openid: 'GROUP_OPENID_A' });
    let groupList = await (await fetch(`${base}/api/send/targets?scene=group`)).json();
    assert.equal(groupList.targets.length, 1);
    assert.equal(groupList.targets[0].label, '主服群');

    // 场景隔离
    await post('/api/send/target/add', { scene: 'c2c', openid: 'USER_OPENID_B', label: '测试用户' });
    groupList = await (await fetch(`${base}/api/send/targets?scene=group`)).json();
    const c2cList = await (await fetch(`${base}/api/send/targets?scene=c2c`)).json();
    assert.equal(groupList.targets.length, 1);
    assert.equal(c2cList.targets.length, 1);
    assert.equal(c2cList.targets[0].openid, 'USER_OPENID_B');

    // 发送成功后累加使用次数
    const sendResult = await (await post('/send', {
      scene: 'group',
      openid: 'GROUP_OPENID_A',
      msg_type: 0,
      content: '测试消息',
    })).json();
    assert.equal(sendResult.ok, true);
    assert.equal(sent.openid, 'GROUP_OPENID_A');
    groupList = await (await fetch(`${base}/api/send/targets?scene=group`)).json();
    assert.equal(groupList.targets[0].useCount, 1);

    // 未保存过的目标发送后不会被自动创建
    await post('/send', { scene: 'group', openid: 'GROUP_OPENID_NEW', msg_type: 0, content: '临时' });
    groupList = await (await fetch(`${base}/api/send/targets?scene=group`)).json();
    assert.equal(groupList.targets.length, 1);

    // 删除
    const deleted = await (await post('/api/send/target/delete', { id: saved.target.id })).json();
    assert.equal(deleted.removed, 1);
    groupList = await (await fetch(`${base}/api/send/targets?scene=group`)).json();
    assert.equal(groupList.targets.length, 0);
  } finally {
    server.stop();
  }
});
