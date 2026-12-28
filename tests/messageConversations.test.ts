import assert from 'node:assert/strict';
import test from 'node:test';
import { loadConfig } from '../src/config';
import { Logger } from '../src/logger';
import { Database } from '../src/db';
import { QQBot } from '../src/bot';
import { NullDatabase } from '../src/db';
import { LocalHttpServer } from '../src/http';
import { waitPort } from './support';

const logger = new Logger('error', undefined, 30);

/** 假数据库：记录 SQL 与参数，按关键字给桩数据，不连真实 MySQL。 */
function fakeDatabase() {
  const config = loadConfig({ dryRun: true }, { ...process.env, QQBOT_DB_ENABLED: 'false' });
  const db = new Database(config, logger);
  const calls: Array<{ sql: string; params: any[] }> = [];
  let handler: (sql: string, params: any[]) => any = () => [];
  (db as any).q = async (sql: string, params: any[] = []) => {
    calls.push({ sql, params });
    return handler(sql, params);
  };
  return {
    db: db as any,
    calls,
    setHandler(fn: (sql: string, params: any[]) => any) { handler = fn; },
    async close() { await (db as any).pool.end(); },
  };
}

test('消息检索：按群查 / 只要某事件类型 / 排除某事件类型，条件与参数都对', async () => {
  const harness = fakeDatabase();
  try {
    harness.setHandler((sql) => (sql.includes('SELECT `id`') ? [] : [{ n: 0 }]));
    await harness.db.queryMessages({ groupOpenid: 'G1', excludeEventType: 'SERVER_RELAY', limit: 50, offset: 100 });
    assert.equal(harness.calls.length, 2, '先 COUNT 再取这一页');
    const count = harness.calls[0]!;
    const page = harness.calls[1]!;
    assert.ok(count.sql.includes('`group_openid` = ?'), '按群查要带 group_openid 条件');
    assert.ok(count.sql.includes('`event_type` <> ?'), '群聊卡要排除服务器转发');
    assert.deepEqual(count.params, ['G1', 'SERVER_RELAY']);
    assert.deepEqual(page.params.slice(-2), [50, 100], '分页参数在最后');

    harness.calls.length = 0;
    const c2cPage = await harness.db.queryMessages({ scene: 'c2c', userOpenid: 'U1', limit: 50 });
    const c2c = harness.calls[0]!;
    assert.ok(c2c.sql.includes('SELECT `id`'), '第一页先取数据');
    assert.ok(c2c.sql.includes('`scene` = ?') && c2c.sql.includes('`user_openid` = ?'));
    assert.ok(!c2c.sql.includes('`group_openid` = ?'), '私聊卡不带 group 条件');
    assert.equal(harness.calls.length, 1, '不满一页就不用 COUNT，直接得出总数');
    assert.equal(c2cPage.total, 0);

    harness.calls.length = 0;
    await harness.db.queryMessages({ eventType: 'SERVER_RELAY', limit: 50 });
    const srv = harness.calls[0]!;
    assert.ok(srv.sql.includes('`event_type` = ?'));
    assert.ok(!srv.sql.includes('`event_type` <> ?'), '只要 SERVER_RELAY 时不带排除条件');
    assert.deepEqual(srv.params, ['SERVER_RELAY', 50, 0]);

    harness.calls.length = 0;
    harness.setHandler((sql) => (sql.includes('SELECT `id`') ? [{ id: 'm1' }] : [{ n: 99 }]));
    const fullPage = await harness.db.queryMessages({ limit: 1 });
    assert.equal(harness.calls.length, 2, '满一页时仍要 COUNT 拿总数');
    assert.ok(harness.calls[0]!.sql.includes('SELECT `id`'), '满页时先取这一页数据');
    assert.ok(harness.calls[1]!.sql.includes('COUNT(*)'), '再补一次 COUNT 拿总数');
    assert.equal(fullPage.total, 99);
  } finally {
    await harness.close();
  }
});

test('会话列表：所有存在的群 / 私聊都列出来（没消息的也列），服务器卡有消息才出现', async () => {
  const harness = fakeDatabase();
  try {
    harness.db.getGroups = async () => [
      { groupOpenid: 'G_EMPTY', name: '空群（没说过话）', messageCount: 0, lastSeen: '' },
      { groupOpenid: 'G_A', name: 'A 群', messageCount: 10, lastSeen: '' },
      { groupOpenid: 'G_B', name: '', messageCount: 3, lastSeen: '' },
    ];
    harness.setHandler((sql) => {
      if (sql.includes('event_type` = \'SERVER_RELAY\'')) return [{ n: 2, lastAt: '2026-12-25 08:00:00' }];
      if (sql.includes('GROUP BY `group_openid`')) {
        return [
          { id: 'G_A', n: 120, lastAt: '2026-12-25 10:00:00' },
          { id: 'G_ONLY_MSG', n: 5, lastAt: '2026-12-24 09:00:00' },
        ];
      }
      if (sql.includes('GROUP BY `user_openid`')) {
        return [{ id: 'U1', n: 7, lastAt: '2026-12-20 08:00:00' }];
      }
      if (sql.includes('c2c_name')) return [{ id: 'U1', title: '咸鱼片' }, { id: 'U2', title: '只聊过没消息' }];
      return [];
    });
    const list = await harness.db.listMessageConversations();
    const keys = list.map((c: any) => c.key);
    assert.ok(keys.includes('g:G_EMPTY'), '没有消息的群也要有卡片');
    assert.ok(keys.includes('g:G_A') && keys.includes('g:G_B'), '群目录里的群全在');
    assert.ok(keys.includes('g:G_ONLY_MSG'), '只在消息里出现过的群也列出来');
    assert.ok(keys.includes('u:U1') && keys.includes('u:U2'), '私聊：有消息的和只聊过没消息的都列出来');
    assert.ok(keys.includes('__server__'), '有 SERVER_RELAY 消息时出服务器卡');

    const empty = list.find((c: any) => c.key === 'g:G_EMPTY');
    assert.equal(empty.total, 0);
    assert.equal(empty.lastAt, '');
    assert.equal(empty.title, '空群（没说过话）');
    const noName = list.find((c: any) => c.key === 'g:G_B');
    assert.ok(noName.title.startsWith('群 '), '没群名用尾号兜底');
    const msgOnly = list.find((c: any) => c.key === 'g:G_ONLY_MSG');
    assert.equal(msgOnly.total, 5);
    const c2c = list.find((c: any) => c.key === 'u:U1');
    assert.equal(c2c.title, '咸鱼片');
    assert.equal(c2c.total, 7);
    assert.equal(c2c.scene, 'c2c');

    // 有最近消息的排在前面（时间倒序），没消息的排后面
    assert.equal(list[0].key, 'g:G_A');
    assert.equal(list[1].key, '__server__');
    assert.equal(list[2].key, 'g:G_ONLY_MSG');
    assert.equal(list[3].key, 'u:U1');
    const noMsg = list.slice(4);
    assert.equal(noMsg.length, 3);
    assert.ok(noMsg.every((c: any) => c.lastAt === '' && c.total === 0), '没消息的排最后');
    assert.deepEqual(noMsg.map((c: any) => c.key).sort(), ['g:G_B', 'g:G_EMPTY', 'u:U2']);

    // 场景筛选：只要私聊 / 只要群聊
    const onlyC2c = await harness.db.listMessageConversations({ scene: 'c2c' });
    assert.ok(onlyC2c.every((c: any) => c.scene === 'c2c'));
    assert.ok(!onlyC2c.some((c: any) => c.scene === 'server' || c.scene === 'group'));
    const onlyGroup = await harness.db.listMessageConversations({ scene: 'group' });
    assert.ok(onlyGroup.every((c: any) => c.scene !== 'c2c'));
    assert.ok(onlyGroup.some((c: any) => c.key === 'g:G_EMPTY'));
  } finally {
    await harness.close();
  }
});

test('会话列表：服务器没有任何 SERVER_RELAY 消息时不出现服务器卡', async () => {
  const harness = fakeDatabase();
  try {
    harness.db.getGroups = async () => [{ groupOpenid: 'G1', name: '群一', messageCount: 0, lastSeen: '' }];
    harness.setHandler((sql) => {
      if (sql.includes('SERVER_RELAY')) return [{ n: 0, lastAt: null }];
      if (sql.includes('GROUP BY `group_openid`')) return [];
      if (sql.includes('GROUP BY `user_openid`')) return [];
      return [];
    });
    const list = await harness.db.listMessageConversations();
    assert.deepEqual(list.map((c: any) => c.key), ['g:G1']);
  } finally {
    await harness.close();
  }
});

test('接口 /api/messages/conversations：返回全部会话；/api/messages 支持 group / eventType / excludeEventType', async () => {
  const env = { ...process.env, QQBOT_HTTP_PORT: '0', QQBOT_HTTP_TOKEN: 'test-token', QQBOT_DB_ENABLED: 'true' };
  const config = loadConfig({ dryRun: true }, env);
  const bot = new QQBot(config, logger);
  bot.logger = logger;
  let lastQuery: Record<string, unknown> = {};
  let lastScene = '';
  const db: any = new NullDatabase();
  db.listMessageConversations = async (opts: { scene?: string }) => {
    lastScene = opts.scene || '';
    return [
      { key: 'g:G1', scene: 'group', openid: 'G1', title: '群一', total: 3, lastAt: '2026-12-25 10:00:00' },
      { key: 'g:G0', scene: 'group', openid: 'G0', title: '群零（没消息）', total: 0, lastAt: '' },
      { key: 'u:U1', scene: 'c2c', openid: 'U1', title: '咸鱼片', total: 1, lastAt: '' },
    ];
  };
  db.queryMessages = async (query: Record<string, unknown>) => {
    lastQuery = query;
    return { rows: [], total: 3 };
  };
  bot.db = db;
  const server = new LocalHttpServer(bot, logger);
  server.start();
  const base = `http://127.0.0.1:${await waitPort(server)}`;
  const headers = { 'X-Local-Token': 'test-token' };
  try {
    const convs = await (await fetch(`${base}/api/messages/conversations`, { headers })).json();
    assert.equal(convs.ok, true);
    assert.equal(convs.total, 3);
    assert.equal(convs.conversations[1].total, 0, '没有消息的会话也返回');
    assert.equal(convs.conversations[1].key, 'g:G0');
    assert.equal(lastScene, '', '不传 scene 就是全部');

    const c2c = await (await fetch(`${base}/api/messages/conversations?scene=c2c`, { headers })).json();
    assert.equal(c2c.ok, true);
    assert.equal(lastScene, 'c2c', 'scene 筛选会传给数据库');

    await fetch(`${base}/api/messages?group=G1&excludeEventType=SERVER_RELAY&limit=50&offset=100`, { headers });
    assert.equal((lastQuery as any).groupOpenid, 'G1');
    assert.equal((lastQuery as any).excludeEventType, 'SERVER_RELAY');
    assert.equal((lastQuery as any).eventType, undefined);
    assert.equal((lastQuery as any).limit, 50);
    assert.equal((lastQuery as any).offset, 100);

    await fetch(`${base}/api/messages?eventType=SERVER_RELAY&limit=50`, { headers });
    assert.equal((lastQuery as any).eventType, 'SERVER_RELAY');
    assert.equal((lastQuery as any).groupOpenid, undefined);
  } finally {
    server.stop();
  }
});