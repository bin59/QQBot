import assert from 'node:assert/strict';
import test from 'node:test';
import { loadConfig } from '../src/config';
import { Logger } from '../src/logger';
import { QQBot } from '../src/bot';
import { NullDatabase } from '../src/db';
import { LocalHttpServer } from '../src/http';
import { registerBuiltinCommands } from '../src/commands';
import { waitPort } from './support';

test('网页管理：页面、鉴权、概览、日志与数据接口', async () => {
  const env = {
    ...process.env,
    QQBOT_HTTP_PORT: '0',
    QQBOT_HTTP_TOKEN: 'test-token',
    QQBOT_DB_ENABLED: 'false',
  };
  const config = loadConfig({ dryRun: true }, env);
  const logger = new Logger('info', undefined, 50);
  const bot = new QQBot(config, logger);
  bot.logger = logger;

  let checkins: any[] = [{ key: 'u', name: '测试鱼', last: '2026-12-01', streak: 1, total: 1, points: 12 }];
  let countdowns: any[] = [{ id: 'cd1', name: '测试', target: '2027-01-01', owner: 'u1', createdAt: '2026-12-01' }];
  const db: any = new NullDatabase();
  db.getCheckins = async () => checkins;
  db.getCountdowns = async () => countdowns;
  db.deleteCountdown = async (id: string) => {
    const before = countdowns.length;
    countdowns = countdowns.filter((item) => item.id !== id);
    return before - countdowns.length;
  };
  db.resetCheckins = async () => { checkins = []; };
  db.resetCountdowns = async () => { countdowns = []; };
  db.counts = async () => ({ checkins: checkins.length, countdowns: countdowns.length });
  bot.db = db;
  registerBuiltinCommands(bot.router);
  logger.info('测试日志', { secret: 'hidden-value' });

  const server = new LocalHttpServer(bot, logger);
  server.start();
  const base = `http://127.0.0.1:${await waitPort(server)}`;
  const headers = { 'X-Local-Token': 'test-token' };

  try {
    const page = await fetch(`${base}/`);
    assert.equal(page.status, 200);
    assert.ok((await page.text()).includes('管理后台'));

    assert.equal((await fetch(`${base}/api/overview`)).status, 401);

    const overview = await (await fetch(`${base}/api/overview`, { headers })).json();
    assert.equal(overview.ok, true);
    assert.ok(overview.commandCount >= 7);
    assert.equal(overview.checkinCount, 1);
    assert.equal(overview.config.authEnabled, true);
    assert.ok(!JSON.stringify(overview).includes('clientSecret'));

    const logs = await (await fetch(`${base}/api/logs`, { headers })).json();
    assert.ok(logs.entries.length >= 2);
    assert.ok(!JSON.stringify(logs.entries).includes('hidden-value'));

    const data = await (await fetch(`${base}/api/data`, { headers })).json();
    assert.equal(data.checkins.length, 1);
    assert.equal(data.countdowns.length, 1);

    assert.equal(
      (await fetch(`${base}/api/data/reset`, { method: 'POST', headers, body: JSON.stringify({}) })).status,
      400,
    );
    const removed = await (
      await fetch(`${base}/api/data/countdown/delete`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ id: 'cd1' }),
      })
    ).json();
    assert.equal(removed.removed, 1);

    const reset = await (
      await fetch(`${base}/api/data/reset`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ confirm: 'RESET' }),
      })
    ).json();
    assert.equal(reset.ok, true);

    const empty = await (await fetch(`${base}/api/data`, { headers })).json();
    assert.equal(empty.checkins.length, 0);
    assert.equal(empty.countdowns.length, 0);
  } finally {
    server.stop();
  }
});
