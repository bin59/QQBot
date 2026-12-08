import assert from 'node:assert/strict';
import test from 'node:test';
import { loadConfig } from '../src/config';
import { Logger } from '../src/logger';
import { Router } from '../src/router';
import { QQBot } from '../src/bot';
import { NullDatabase, type BotDatabase, type CustomCommandRow } from '../src/db';
import { LocalHttpServer } from '../src/http';
import { createCustomCommandPlugin, invalidateCustomCommands } from '../src/features/customcommands';
import { registerBuiltinCommands } from '../src/commands';
import { registerPopularFeatures } from '../src/features/popular';
import { waitPort } from './support';

const logger = new Logger('error');

function ctx(content: string, overrides: Record<string, unknown> = {}): any {
  return {
    scene: 'group', eventId: 'e1', msgId: 'm1', targetOpenid: 'G1',
    userOpenid: 'U1', authorName: '鱼片', content, rawContent: content,
    timestamp: '', attachments: [], isBot: false, dedupeKey: 'k', payload: { op: 0 },
    ...overrides,
  };
}

function makeBot(router: Router, replies: string[]): QQBot {
  return {
    config: { commandPrefix: '/' },
    router,
    reply: async (_ctx: unknown, text: string) => { replies.push(text); return {}; },
  } as unknown as QQBot;
}

test('自定义命令：/名字 回复内容，已有命令不抢，停用与范围生效', async () => {
  const rows: CustomCommandRow[] = [
    { id: 1, name: '群规', aliases: ['规则', '群规2'], reply: '禁止广告\n和谐交流', scope: 'all', groupOpenid: '', enabled: true, hitCount: 0, createdAt: '' },
    { id: 2, name: '内部', aliases: [], reply: '本群专属', scope: 'group', groupOpenid: 'G1', enabled: true, hitCount: 0, createdAt: '' },
    { id: 3, name: '停用', aliases: [], reply: '不该出现', scope: 'all', groupOpenid: '', enabled: false, hitCount: 0, createdAt: '' },
    { id: 4, name: '别的', aliases: ['签到'], reply: '别名撞内置也不抢', scope: 'all', groupOpenid: '', enabled: true, hitCount: 0, createdAt: '' },
  ];
  const hits: number[] = [];
  const db = {
    ...new NullDatabase(),
    getCustomCommands: async (group?: string) => rows.filter((row) =>
      row.enabled && (row.scope === 'all' || row.groupOpenid === group)),
    hitCustomCommand: async (id: number) => { hits.push(id); },
  } as unknown as BotDatabase;

  const config = loadConfig({ dryRun: true });
  const router = new Router(config, logger);
  router.register({ name: '签到', description: '已有命令', handler: () => '签到成功' });
  invalidateCustomCommands();
  const plugin = createCustomCommandPlugin(db, logger);
  const replies: string[] = [];
  const bot = makeBot(router, replies);

  assert.equal(await plugin.onMessage!(ctx('/群规'), bot), true);
  assert.equal(replies[0], '禁止广告\n和谐交流');
  assert.deepEqual(hits, [1]);

  // 别名回同一段内容，命中数仍加到原命令上
  assert.equal(await plugin.onMessage!(ctx('/规则'), bot), true);
  assert.equal(await plugin.onMessage!(ctx('/群规2'), bot), true);
  assert.equal(replies[1], '禁止广告\n和谐交流');
  assert.equal(replies[2], '禁止广告\n和谐交流');
  assert.deepEqual(hits, [1, 1, 1]);

  assert.equal(await plugin.onMessage!(ctx('/内部'), bot), true);
  assert.equal(replies[3], '本群专属');

  // 已有命令（含别名）永远优先；普通聊天、停用命令、别的群的本群命令都不接管
  assert.equal(await plugin.onMessage!(ctx('/签到'), bot), false);
  assert.equal(await plugin.onMessage!(ctx('<@A9CD> /签到'), bot), false);
  assert.equal(await plugin.onMessage!(ctx('今天天气不错'), bot), false);
  assert.equal(await plugin.onMessage!(ctx('/停用'), bot), false);
  assert.equal(await plugin.onMessage!(ctx('/内部', { targetOpenid: 'G2' }), bot), false);
  assert.equal(replies.length, 4);
});

test('网页后台：自定义命令增删改查、占用校验与鉴权', async () => {
  const env = { ...process.env, QQBOT_HTTP_PORT: '0', QQBOT_HTTP_TOKEN: 'cc-token', QQBOT_DB_ENABLED: 'false' };
  const config = loadConfig({ dryRun: true }, env);
  const bot = new QQBot(config, logger);
  bot.logger = logger;
  registerBuiltinCommands(bot.router);
  registerPopularFeatures(bot.router, new NullDatabase());

  let seq = 1;
  let rows: any[] = [];
  const db: any = new NullDatabase();
  db.getCustomCommandList = async () => rows.map((row) => ({ ...row }));
  db.addCustomCommand = async (
    name: string, reply: string, scope: string, groupOpenid: string, aliases: string[] = [],
  ) => {
    if (rows.some((row) => row.name === name)) {
      const error: any = new Error('duplicate');
      error.code = 'ER_DUP_ENTRY';
      throw error;
    }
    const row = {
      id: seq++, name, aliases, reply, scope, groupOpenid,
      enabled: true, hitCount: 0, createdAt: '',
    };
    rows.push(row);
    return { ...row };
  };
  db.updateCustomCommand = async (id: number, patch: any) => {
    const row = rows.find((item) => item.id === id);
    if (!row) return 0;
    Object.assign(row, patch);
    return 1;
  };
  db.setCustomCommandEnabled = async (id: number, enabled: boolean) => {
    const row = rows.find((item) => item.id === id);
    if (!row) return 0;
    row.enabled = enabled;
    return 1;
  };
  db.deleteCustomCommand = async (id: number) => {
    const before = rows.length;
    rows = rows.filter((item) => item.id !== id);
    return before - rows.length;
  };
  bot.db = db;

  const server = new LocalHttpServer(bot, logger);
  server.start();
  const base = `http://127.0.0.1:${await waitPort(server)}`;
  const headers = { 'X-Local-Token': 'cc-token', 'Content-Type': 'application/json' };
  const post = (path: string, body: unknown) =>
    fetch(`${base}${path}`, { method: 'POST', headers, body: JSON.stringify(body) });

  try {
    assert.equal((await fetch(`${base}/api/custom-commands`)).status, 401);
    const listed = await (await fetch(`${base}/api/custom-commands`, { headers })).json();
    assert.deepEqual(listed.commands, []);
    assert.ok(listed.takenNames.includes('签到'));

    const added = await (await post('/api/custom-commands', {
      name: '/群规', reply: '禁止广告', scope: 'all',
    })).json();
    assert.equal(added.ok, true);
    assert.equal(added.command.name, '群规'); // 斜杠被剥掉

    // 占用已有命令、重复自定义命令、非法名字、空回复、本群缺群号，全部拒绝
    assert.equal((await post('/api/custom-commands', { name: '签到', reply: 'x' })).status, 400);
    assert.equal((await post('/api/custom-commands', { name: '群规', reply: 'x' })).status, 400);
    assert.equal((await post('/api/custom-commands', { name: 'a b', reply: 'x' })).status, 400);
    assert.equal((await post('/api/custom-commands', { name: '空回复', reply: '  ' })).status, 400);
    assert.equal((await post('/api/custom-commands', { name: '本群命令', reply: 'x', scope: 'group' })).status, 400);

    const updated = await (await post('/api/custom-commands/update', {
      id: 1, name: '群规新', aliases: [], reply: '新规则\n第二行', scope: 'all',
    })).json();
    assert.equal(updated.ok, true);
    const after = await (await fetch(`${base}/api/custom-commands`, { headers })).json();
    assert.equal(after.commands[0].name, '群规新');
    assert.equal(after.commands[0].reply, '新规则\n第二行');

    assert.equal((await post('/api/custom-commands/update', { id: 999, name: '不存在', reply: 'y' })).status, 404);
    assert.equal((await post('/api/custom-commands/toggle', { id: 1 })).status, 400);
    const toggled = await (await post('/api/custom-commands/toggle', { id: 1, enabled: false })).json();
    assert.equal(toggled.ok, true);
    const off = await (await fetch(`${base}/api/custom-commands`, { headers })).json();
    assert.equal(off.commands[0].enabled, false);

    const filtered = await (await fetch(`${base}/api/custom-commands?keyword=第二行`, { headers })).json();
    assert.equal(filtered.commands.length, 1);
    const none = await (await fetch(`${base}/api/custom-commands?keyword=不存在`, { headers })).json();
    assert.equal(none.commands.length, 0);

    const removed = await (await post('/api/custom-commands/delete', { id: 1 })).json();
    assert.equal(removed.removed, 1);
    const final = await (await fetch(`${base}/api/custom-commands`, { headers })).json();
    assert.deepEqual(final.commands, []);

    // 别名：一条命令多个触发词，同一段回复；去重、内置命令与跨命令冲突都要拦
    const withAlias = await (await post('/api/custom-commands', {
      name: '公告', aliases: '规则, 群规2, /规则, 公告', reply: '看这里', scope: 'all',
    })).json();
    assert.equal(withAlias.ok, true);
    assert.deepEqual(withAlias.command.aliases, ['规则', '群规2']); // 与主名相同和重复的别名被去掉
    assert.equal((await post('/api/custom-commands', {
      name: '别的', aliases: '签到', reply: 'x',
    })).status, 400);
    assert.equal((await post('/api/custom-commands', {
      name: '别的', aliases: '规则', reply: 'x',
    })).status, 400);
    assert.equal((await post('/api/custom-commands', {
      name: '规则', reply: 'x', // 主名撞了别人的别名
    })).status, 400);
    const byAlias = await (await fetch(`${base}/api/custom-commands?keyword=群规2`, { headers })).json();
    assert.equal(byAlias.commands.length, 1);
    assert.equal(byAlias.commands[0].name, '公告');

    // 编辑自己时保留自己的别名不算冲突
    const selfEdit = await (await post('/api/custom-commands/update', {
      id: withAlias.command.id, name: '公告', aliases: ['规则', '群规2'], reply: '新公告', scope: 'all',
    })).json();
    assert.equal(selfEdit.ok, true);
    const changedAlias = await (await post('/api/custom-commands/update', {
      id: withAlias.command.id, name: '公告', aliases: '公告栏', reply: '新公告', scope: 'all',
    })).json();
    assert.equal(changedAlias.ok, true);
    const noByAlias = await (await fetch(`${base}/api/custom-commands?keyword=群规2`, { headers })).json();
    assert.equal(noByAlias.commands.length, 0);
    assert.equal((await (await post('/api/custom-commands/delete', {
      id: withAlias.command.id,
    })).json()).removed, 1);
  } finally {
    server.stop();
  }
});
