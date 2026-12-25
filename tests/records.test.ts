import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { loadConfig } from '../src/config';
import { Logger } from '../src/logger';
import { QQBot } from '../src/bot';
import { Database, NullDatabase, escapeLike, normalizeQueryTime, toMysqlTime } from '../src/db';
import { LocalHttpServer } from '../src/http';
import { createFileLogSink } from '../src/logfile';
import { waitPort } from './support';

test('查询时间归一化：日期、datetime-local、ISO 与结束时间取当天末', () => {
  assert.equal(normalizeQueryTime('2026-12-03'), '2026-12-03 00:00:00');
  assert.equal(normalizeQueryTime('2026-12-03', true), '2026-12-03 23:59:59');
  assert.equal(normalizeQueryTime('2026-12-03T21:05'), '2026-12-03 21:05:00');
  assert.equal(normalizeQueryTime('2026-12-03 21:05:09'), '2026-12-03 21:05:09');
  assert.equal(normalizeQueryTime(''), undefined);
  assert.equal(normalizeQueryTime('not-a-date'), undefined);
});

test('LIKE 通配符转义，避免关键词变成匹配所有', () => {
  assert.equal(escapeLike('100%'), '100\\%');
  assert.equal(escapeLike('a_b'), 'a\\_b');
  assert.equal(escapeLike('c\\d'), 'c\\\\d');
});

test('写库时间使用本地时间而不是 UTC', () => {
  const date = new Date(2026, 11, 3, 23, 59, 1, 5);
  const text = toMysqlTime(date);
  assert.equal(text, '2026-12-03 23:59:01.005');
  // 与 MySQL DATETIME 兼容的长度，不含时区后缀
  assert.equal(text.length, 23);
});

test('日志文件存档按天写入，字段脱敏后落盘', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'qqbot-log-'));
  try {
    const sink = createFileLogSink(dir);
    sink({ time: '2026-12-03T21:00:00.000Z', level: 'info', scope: 'bot', message: '收到消息', fields: { from: '鱼片' } });
    sink({ time: '2026-12-03T21:00:01.000Z', level: 'error', scope: 'gateway', message: '连接断开' });
    await new Promise((resolve) => setTimeout(resolve, 80));
    const files = fs.readdirSync(dir).filter((name) => name.endsWith('.log'));
    assert.equal(files.length, 1);
    const content = fs.readFileSync(path.join(dir, files[0]!), 'utf8');
    assert.ok(content.includes('[INFO] [bot] 收到消息'));
    assert.ok(content.includes('[ERROR] [gateway] 连接断开'));
    assert.equal(content.trim().split('\n').length, 2);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('消息增量拉取：since 只查 received_at 之后的新消息（气泡轮询用）', async () => {
  const config = loadConfig({ dryRun: true }, { ...process.env, QQBOT_DB_ENABLED: 'false' });
  const db = new Database(config, new Logger('error', undefined, 20));
  const calls: Array<{ sql: string; params: any[] }> = [];
  (db as any).q = async (sql: string, params: any[] = []) => {
    calls.push({ sql, params });
    return sql.includes('SELECT `id`') ? [] : [{ n: 0 }];
  };
  try {
    await db.queryMessages({ since: '2026-12-25 10:32:01.123', limit: 50 });
    const page = calls[0]!;
    assert.ok(page.sql.includes('`received_at` >= ?'), '要带 since 条件');
    assert.ok(page.params.includes('2026-12-25 10:32:01'), '时间归一化到秒后传给库');
    assert.ok(!page.sql.includes('`received_at` <= ?'), '增量拉取不带截止时间');
  } finally {
    await (db as any).pool.end();
  }
});

test('记录接口把关键词与时间范围传给数据库，并返回总数', async () => {
  const env = {
    ...process.env,
    QQBOT_HTTP_PORT: '0',
    QQBOT_HTTP_TOKEN: 'test-token',
    // 走数据库查询分支（db 本体是桩，不会真的连库）
    QQBOT_DB_ENABLED: 'true',
  };
  const config = loadConfig({ dryRun: true }, env);
  const logger = new Logger('error');
  const bot = new QQBot(config, logger);
  bot.logger = logger;

  let captured: Record<string, unknown> = {};
  const db: any = new NullDatabase();
  db.queryMessages = async (query: Record<string, unknown>) => {
    captured.messages = query;
    return { rows: [], total: 7 };
  };
  db.queryEvents = async (query: Record<string, unknown>) => {
    captured.events = query;
    return { rows: [], total: 3 };
  };
  db.queryLogs = async (query: Record<string, unknown>) => {
    captured.logs = query;
    return { rows: [], total: 1 };
  };
  bot.db = db;

  const server = new LocalHttpServer(bot, logger);
  server.start();
  const base = `http://127.0.0.1:${await waitPort(server)}`;
  const headers = { 'X-Local-Token': 'test-token' };

  try {
    const keyword = encodeURIComponent('南瓜');
    const messages = await (
      await fetch(`${base}/api/messages?keyword=${keyword}&from=2026-12-01&to=2026-12-03&scene=group&limit=50&offset=100`, { headers })
    ).json();
    assert.equal(messages.total, 7);
    assert.equal(messages.offset, 100);
    assert.deepEqual(captured.messages, {
      scene: 'group',
      userOpenid: undefined,
      groupOpenid: undefined,
      eventType: undefined,
      excludeEventType: undefined,
      keyword: '南瓜',
      from: '2026-12-01',
      to: '2026-12-03',
      since: undefined,
      limit: 50,
      offset: 100,
    });

    // 增量拉新（右下角气泡轮询用）：since 原样传给数据库
    const incremental = await (
      await fetch(`${base}/api/messages?limit=50&since=${encodeURIComponent('2026-12-25 10:32:01.123')}`, { headers })
    ).json();
    assert.equal(incremental.total, 7);
    assert.equal((captured.messages as any).since, '2026-12-25 10:32:01.123');

    const events = await (
      await fetch(`${base}/api/events?type=GROUP_ADD_ROBOT&keyword=abc&from=2026-12-02&limit=20`, { headers })
    ).json();
    assert.equal(events.total, 3);
    assert.equal((captured.events as any).eventType, 'GROUP_ADD_ROBOT');
    assert.equal((captured.events as any).keyword, 'abc');

    const logs = await (
      await fetch(`${base}/api/logs?level=warn&keyword=入库失败&from=2026-12-03T10:00&to=2026-12-03T11:00&limit=100`, { headers })
    ).json();
    assert.equal(logs.total, 1);
    assert.equal((captured.logs as any).level, 'warn');
    assert.equal((captured.logs as any).keyword, '入库失败');
    assert.equal((captured.logs as any).from, '2026-12-03T10:00');
  } finally {
    server.stop();
  }
});
