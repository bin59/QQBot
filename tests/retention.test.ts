import assert from 'node:assert/strict';
import test from 'node:test';
import {
  listGreetingImages, countGreetingImages, greetingMediaSummary,
  getMediaRetention, saveMediaRetention, pruneMediaLinks,
} from '../src/db/greeting';
import {
  getMessageRetentionDays, saveMessageRetentionDays, pruneMessageAttachments,
} from '../src/db/messages';
import { DEFAULT_MEDIA_RETENTION } from '../src/db/greeting';
import { DEFAULT_MESSAGE_RETENTION_DAYS } from '../src/db/messages';

interface Call { sql: string; params: Array<string | number | bigint | boolean | null> }

function makeDb(handler: (call: Call) => unknown) {
  const calls: Call[] = [];
  const db: Record<string, unknown> = {
    t: (name: string) => `\`qqbot\`.\`bot_${name}\``,
    log: { info() {}, warn() {} },
    greetingColumns: () => '`id`, `kind`, `path`',
    getSetting: async (key: string) => {
      const rows = handler({ sql: `SETTING:${key}`, params: [] }) as Array<{ value: string }> | null;
      return rows?.[0] ?? null;
    },
    saveSetting: async (key: string, value: string) => {
      calls.push({ sql: `SAVE:${key}`, params: [value] });
      return '';
    },
    q: async <T>(sql: string, params: Array<string | number | bigint | boolean | null> = []): Promise<T> => {
      calls.push({ sql, params });
      return handler({ sql, params }) as T;
    },
  };
  // 真实 Database 上这些方法由 Object.assign 挂在原型；测试桩按同样方式补齐
  db.getMediaRetention = () => getMediaRetention.call(db as never);
  db.saveMediaRetention = (input: { maxRows?: number; maxDays?: number }) => saveMediaRetention.call(db as never, input);
  db.pruneMediaLinks = (opts: { maxRows?: number; maxDays?: number; batch?: number }) => pruneMediaLinks.call(db as never, opts);
  db.getMessageRetentionDays = () => getMessageRetentionDays.call(db as never);
  db.saveMessageRetentionDays = (days: number) => saveMessageRetentionDays.call(db as never, days);
  db.pruneMessageAttachments = (opts: { olderThanDays?: number; batch?: number }) => pruneMessageAttachments.call(db as never, opts);
  return { db, calls };
}

test('图库列表支持 offset 分页，统计与分页无关', async () => {
  const { db, calls } = makeDb(() => []);
  await listGreetingImages.call(db as never, 'media', 200, 400);
  assert.match(calls[0]!.sql, /LIMIT \? OFFSET \?/);
  assert.deepEqual(calls[0]!.params, [200, 400]);
  assert.match(calls[0]!.sql, /ORDER BY `kind`, `id` DESC/);

  await countGreetingImages.call(db as never, 'media');
  assert.match(calls[1]!.sql, /SELECT COUNT\(\*\)/);
  assert.match(calls[1]!.sql, /`kind` = 'media'/);
  assert.deepEqual(calls[1]!.params, []);

  await greetingMediaSummary.call(db as never, 'morning', 512000);
  assert.match(calls[2]!.sql, /GROUP BY `mediaType`/);
  assert.deepEqual(calls[2]!.params, [512000, 'morning'], 'SELECT 里的占位符在前，WHERE 在后');
});

test('媒体链接清理：可配置保留策略，只删 kind=media 外链记录，不动 /greetings/ 本地文件', async () => {
  const { db, calls } = makeDb((call) => {
    if (call.sql === 'SETTING:gallery.media_retention') return [];
    if (call.sql.includes('SELECT `id`') && call.sql.includes('LIMIT ? OFFSET ?')) return [{ id: 1 }, { id: 2 }];
    if (call.sql.startsWith('DELETE FROM')) return { affectedRows: 2 };
    if (call.sql.includes('SELECT COUNT(*)')) return [{ n: 2 }];
    return [];
  });
  const result = await pruneMediaLinks.call(db as never, { maxRows: 100, maxDays: 0, batch: 10 });
  assert.equal(result.deleted, 2);
  assert.equal(result.remaining, 2);
  assert.equal(result.maxRows, 100);
  assert.equal(result.maxDays, 0);
  const dels = calls.filter((c) => c.sql.startsWith('DELETE FROM'));
  assert.equal(dels.length, 1);
  const selects = calls.filter((c) => c.sql.startsWith('SELECT `id`'));
  assert.match(selects[0]!.sql, /`kind` = 'media' AND `path` NOT LIKE '\/greetings\/%'/);
  assert.ok(calls.every((c) => !/unlink|DROP|TRUNCATE/i.test(c.sql)), '只做数据库记录删除，不碰本地文件');

  const cfg = await getMediaRetention.call(db as never);
  assert.deepEqual(cfg, DEFAULT_MEDIA_RETENTION);
  await saveMediaRetention.call(db as never, { maxRows: 300, maxDays: 0 });
  assert.ok(calls.some((c) => c.sql === 'SAVE:gallery.media_retention' && c.params[0] === '{"maxRows":300,"maxDays":0}'));
  await saveMediaRetention.call(db as never, { maxRows: 2, maxDays: 999 });
  assert.ok(calls.some((c) => c.sql === 'SAVE:gallery.media_retention' && c.params[0] === '{"maxRows":100,"maxDays":365}'), '条数与天数都有安全上下限');
});

test('清理过期链接：链接本身已过期（expires_at 过了）的直接清，不用等满保留天数', async () => {
  const { db, calls } = makeDb((call) => {
    if (call.sql === 'SETTING:gallery.media_retention') return [{ value: '{"maxRows":5000,"maxDays":7}' }];
    if (call.sql.includes('`expires_at`') && call.sql.startsWith('SELECT `id`')) {
      // 第一次查到 1 条已过期的，删完再查就没了
      const deleted = calls.some((c) => c.sql.startsWith('DELETE FROM'));
      return deleted ? [] : [{ id: 11 }];
    }
    if (call.sql.startsWith('DELETE FROM')) return { affectedRows: 1 };
    if (call.sql.includes('SELECT COUNT(*)')) return [{ n: 0 }];
    return [];
  });
  const result = await pruneMediaLinks.call(db as never, { now: '2026-12-26 02:00:00' });
  assert.equal(result.expired, 1, '已过期的那条清掉了');
  assert.equal(result.deleted, 1);
  const first = calls.find((c) => c.sql.startsWith('SELECT `id`'))!;
  assert.match(first.sql, /`expires_at` IS NOT NULL AND `expires_at` < \?/, '按 expires_at 判断，不管 created_at 新不新');
  assert.equal(first.params[0], '2026-12-26 02:00:00', '「现在」用同格式本地时间字符串比，不依赖 MySQL NOW() 时区');
  assert.match(first.sql, /`kind` = 'media' AND `path` NOT LIKE '\/greetings\/%'/, '还是只清没缓存到磁盘的外链');
  assert.ok(calls.every((c) => !/unlink|DROP|TRUNCATE/i.test(c.sql)), '只删数据库记录，不碰本地文件');
});

test('消息保留策略：超期只清 attachments / ark_data，正文不动；0 天不清理', async () => {
  const { db, calls } = makeDb((call) => {
    if (call.sql === 'SETTING:message.attachment_retention_days') return [{ value: '7' }];
    if (call.sql.includes('SELECT `id`')) return [{ id: 'm1' }, { id: 'm2' }];
    if (call.sql.startsWith('UPDATE')) return { affectedRows: 2 };
    return [];
  });
  assert.equal(await getMessageRetentionDays.call(db as never), DEFAULT_MESSAGE_RETENTION_DAYS);
  const result = await pruneMessageAttachments.call(db as never, { batch: 1000 });
  assert.equal(result.scanned, 2);
  assert.equal(result.cleared, 2);
  assert.equal(result.retentionDays, 7);
  const updates = calls.filter((c) => c.sql.startsWith('UPDATE'));
  assert.equal(updates.length, 1);
  assert.match(updates[0]!.sql, /SET `attachments` = NULL, `ark_data` = NULL/);
  assert.ok(!updates[0]!.sql.includes('`content`'), '正文不参与清理');
  assert.ok(calls.every((c) => !c.sql.startsWith('DELETE FROM')), '不删消息行');

  const disabled = makeDb((call) => call.sql === 'SETTING:message.attachment_retention_days' ? [{ value: '0' }] : []);
  const off = await pruneMessageAttachments.call(disabled.db as never);
  assert.equal(off.cleared, 0);
  assert.equal(off.retentionDays, 0);
  assert.equal(disabled.calls.some((c) => c.sql.startsWith('UPDATE')), false, '0 天表示关闭策略');
  await saveMessageRetentionDays.call(disabled.db as never, 30);
  assert.ok(disabled.calls.some((c) => c.sql === 'SAVE:message.attachment_retention_days' && c.params[0] === '30'));
});
