import assert from 'node:assert/strict';
import test from 'node:test';
import { loadConfig } from '../src/config';
import { Logger } from '../src/logger';
import { QQBot } from '../src/bot';
import { NullDatabase } from '../src/db';
import { LocalHttpServer } from '../src/http';
import { waitPort } from './support';

test('网页后台：固定回复词条增删改查与参数校验', async () => {
  const env = { ...process.env, QQBOT_HTTP_PORT: '0', QQBOT_HTTP_TOKEN: 'kw-token', QQBOT_DB_ENABLED: 'false' };
  const config = loadConfig({ dryRun: true }, env);
  const logger = new Logger('error', undefined, 30);
  const bot = new QQBot(config, logger);
  bot.logger = logger;

  let seq = 1;
  let rows: any[] = [];
  const db: any = new NullDatabase();
  db.getKeywordList = async () => rows.map((row) => ({ ...row }));
  db.addKeyword = async (scope: string, groupOpenid: string, matchType: string, keyword: string, reply: string) => {
    const row = {
      id: seq++, scope, groupOpenid, matchType, keyword, reply,
      enabled: true, hitCount: 0, createdAt: '',
    };
    rows.push(row);
    return { ...row };
  };
  db.updateKeyword = async (id: number, patch: any) => {
    const row = rows.find((item) => item.id === id);
    if (!row) return 0;
    Object.assign(row, patch);
    return 1;
  };
  db.setKeywordEnabled = async (id: number, enabled: boolean) => {
    const row = rows.find((item) => item.id === id);
    if (!row) return 0;
    row.enabled = enabled;
    return 1;
  };
  db.deleteKeyword = async (id: number) => {
    const before = rows.length;
    rows = rows.filter((item) => item.id !== id);
    return before - rows.length;
  };
  bot.db = db;

  const server = new LocalHttpServer(bot, logger);
  server.start();
  const base = `http://127.0.0.1:${await waitPort(server)}`;
  const headers = { 'X-Local-Token': 'kw-token', 'Content-Type': 'application/json' };
  const post = (path: string, body: unknown) =>
    fetch(`${base}${path}`, { method: 'POST', headers, body: JSON.stringify(body) });

  try {
    assert.equal((await fetch(`${base}/api/keywords`)).status, 401);

    const empty = await (await fetch(`${base}/api/keywords`, { headers })).json();
    assert.deepEqual(empty.keywords, []);

    const added = await (await post('/api/keywords', {
      keyword: '群规', reply: '本群禁止广告', matchType: 'contains', scope: 'all',
    })).json();
    assert.equal(added.ok, true);
    assert.equal(added.keyword.id, 1);

    // 本群词条必须带群 OpenID；正则必须合法；触发词与回复不能空
    assert.equal((await post('/api/keywords', {
      keyword: 'x', reply: 'y', scope: 'group',
    })).status, 400);
    assert.equal((await post('/api/keywords', {
      keyword: '[', reply: 'y', matchType: 'regex', scope: 'all',
    })).status, 400);
    assert.equal((await post('/api/keywords', {
      keyword: ' ', reply: 'y', scope: 'all',
    })).status, 400);
    assert.equal((await post('/api/keywords', {
      keyword: 'x', reply: '   ', scope: 'all',
    })).status, 400);
    assert.equal((await post('/api/keywords', {
      keyword: 'x', reply: 'y', matchType: 'nope', scope: 'all',
    })).status, 400);

    const list = await (await fetch(`${base}/api/keywords`, { headers })).json();
    assert.equal(list.keywords.length, 1);
    assert.equal(list.keywords[0].matchType, 'contains');

    const updated = await (await post('/api/keywords/update', {
      id: 1, keyword: '新群规', reply: '禁止刷屏\n禁止广告', matchType: 'exact', scope: 'all',
    })).json();
    assert.equal(updated.ok, true);
    const afterUpdate = await (await fetch(`${base}/api/keywords`, { headers })).json();
    assert.equal(afterUpdate.keywords[0].keyword, '新群规');
    assert.equal(afterUpdate.keywords[0].reply, '禁止刷屏\n禁止广告');
    assert.equal(afterUpdate.keywords[0].matchType, 'exact');

    assert.equal((await post('/api/keywords/update', { id: 999, keyword: 'x', reply: 'y' })).status, 404);
    assert.equal((await post('/api/keywords/toggle', { id: 1 })).status, 400);

    const toggled = await (await post('/api/keywords/toggle', { id: 1, enabled: false })).json();
    assert.equal(toggled.ok, true);
    const afterToggle = await (await fetch(`${base}/api/keywords`, { headers })).json();
    assert.equal(afterToggle.keywords[0].enabled, false);

    const filtered = await (await fetch(`${base}/api/keywords?keyword=广告`, { headers })).json();
    assert.equal(filtered.keywords.length, 1);
    const filteredNone = await (await fetch(`${base}/api/keywords?keyword=不存在`, { headers })).json();
    assert.equal(filteredNone.keywords.length, 0);

    const removed = await (await post('/api/keywords/delete', { id: 1 })).json();
    assert.equal(removed.removed, 1);
    const final = await (await fetch(`${base}/api/keywords`, { headers })).json();
    assert.deepEqual(final.keywords, []);
  } finally {
    server.stop();
  }
});
