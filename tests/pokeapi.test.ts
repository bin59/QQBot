import assert from 'node:assert/strict';
import test from 'node:test';
import { loadConfig } from '../src/config';
import { Logger } from '../src/logger';
import { QQBot } from '../src/bot';
import { LocalHttpServer } from '../src/http';
import { NullDatabase } from '../src/db';
import { POKE_BUILTIN_LINES } from '../src/poke-corpus';
import { waitPort } from './support';

const logger = new Logger('error');

async function withPokeServer(run: (base: string, headers: Record<string, string>, bot: QQBot) => Promise<void>) {
  const env = {
    ...process.env,
    QQBOT_HTTP_PORT: '0',
    QQBOT_HTTP_TOKEN: 'poke-token',
    QQBOT_DB_ENABLED: 'false',
    QQBOT_AI_API_KEY: '',
  };
  const cfg = loadConfig({ dryRun: true }, env);
  const bot = new QQBot(cfg, logger);
  bot.logger = logger;
  bot.db = new NullDatabase();
  const server = new LocalHttpServer(bot, logger);
  server.start();
  const base = `http://127.0.0.1:${await waitPort(server)}`;
  try {
    await run(base, { 'X-Local-Token': 'poke-token', 'Content-Type': 'application/json' }, bot);
  } finally {
    server.stop();
  }
}

async function post(base: string, headers: Record<string, string>, path: string, body: unknown) {
  const res = await fetch(`${base}${path}`, { method: 'POST', headers, body: JSON.stringify(body) });
  return { status: res.status, data: await res.json() as any };
}

test('接口：戳一戳概览、文案库检索与预览', async () => {
  await withPokeServer(async (base, headers) => {
    const overview = await (await fetch(`${base}/api/poke/overview`, { headers })).json();
    assert.equal(overview.ok, true);
    assert.equal(overview.settings.enabled, true);
    assert.equal(overview.settings.cooldownSec, 5);
    assert.equal(overview.stats.total, POKE_BUILTIN_LINES.length);
    assert.equal(overview.stats.streak, 20);
    assert.equal(overview.categories.length, 12);

    const lines = await (await fetch(`${base}/api/poke/lines?category=mc&limit=500`, { headers })).json();
    assert.equal(lines.ok, true);
    assert.ok(lines.total >= 40);
    assert.ok(lines.rows.every((row: any) => row.category === 'mc'));

    const search = await (await fetch(`${base}/api/poke/lines?q=苦力怕`, { headers })).json();
    assert.ok(search.total >= 1);

    const preview = await (await fetch(`${base}/api/poke/preview?name=%E5%B0%8F%E5%8D%8E&count=3`, { headers })).json();
    assert.equal(preview.ok, true);
    assert.equal(preview.reply.streak, 3);
    assert.ok(preview.reply.text.length > 0);
  });
});

test('接口：保存配置 / 自定义文案增删改 / 屏蔽解禁 / 恢复默认 / 405', async () => {
  await withPokeServer(async (base, headers) => {
    const saved = await post(base, headers, '/api/poke/settings', { cooldownSec: 9, streakEnabled: false, disabledCategories: ['mc'] });
    assert.equal(saved.status, 200);
    assert.equal(saved.data.settings.cooldownSec, 9);
    assert.equal(saved.data.settings.streakEnabled, false);
    assert.deepEqual(saved.data.settings.disabledCategories, ['mc']);

    const added = await post(base, headers, '/api/poke/custom/add', { text: '第一行\n第二行\n第一行' });
    assert.equal(added.status, 200);
    assert.equal(added.data.added, 2);
    assert.equal(added.data.duplicate, true);
    assert.equal(added.data.settings.customLines.length, 2);

    const custom = await (await fetch(`${base}/api/poke/lines?source=custom`, { headers })).json();
    assert.equal(custom.total, 2);
    const deleted = await post(base, headers, '/api/poke/custom/delete', { id: custom.rows[0].id });
    assert.equal(deleted.status, 200);
    assert.equal(deleted.data.removed, 1);
    assert.equal(deleted.data.settings.customLines.length, 1);

    const target = POKE_BUILTIN_LINES[0]!.text;
    const blocked = await post(base, headers, '/api/poke/block', { texts: [target] });
    assert.equal(blocked.status, 200);
    assert.equal(blocked.data.settings.blockedLines.includes(target), true);
    const blockedList = await (await fetch(`${base}/api/poke/lines?status=blocked`, { headers })).json();
    assert.equal(blockedList.total, 1);

    const unblocked = await post(base, headers, '/api/poke/unblock', { all: true });
    assert.equal(unblocked.status, 200);
    assert.equal(unblocked.data.settings.blockedLines.length, 0);

    const bad = await post(base, headers, '/api/poke/block', { texts: ['这句不存在于文案池'] });
    assert.equal(bad.status, 400);
    const method = await post(base, headers, '/api/poke/overview', {});
    assert.equal(method.status, 405);

    const reset = await post(base, headers, '/api/poke/reset', {});
    assert.equal(reset.status, 200);
    assert.equal(reset.data.settings.cooldownSec, 5);
    assert.equal(reset.data.settings.customLines.length, 0);
    assert.equal(reset.data.settings.disabledCategories.length, 0);
  });
});
