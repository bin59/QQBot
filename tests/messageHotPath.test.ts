import assert from 'node:assert/strict';
import test from 'node:test';
import { loadConfig } from '../src/config';
import { Logger } from '../src/logger';
import { Database } from '../src/db';

/** 假数据库：只记录 SQL 与参数，不连真实 MySQL。 */
function fakeDatabase() {
  const env = { ...process.env, QQBOT_DB_ENABLED: 'false' };
  const config = loadConfig({ dryRun: true }, env);
  const logger = new Logger('error', undefined, 20);
  const db = new Database(config, logger);
  const calls: Array<{ sql: string; params: any[] }> = [];
  let handler: (sql: string, params: any[]) => any = () => [];
  (db as any).q = async (sql: string, params: any[] = []) => {
    calls.push({ sql, params });
    return handler(sql, params);
  };
  return {
    db,
    calls,
    setHandler(fn: (sql: string, params: any[]) => any) { handler = fn; },
    async close() { await (db as any).pool.end(); },
  };
}

test('图库批量登记：一次 SELECT 查已存在 + 一条多行 INSERT 写新增，批内重复只算一次', async () => {
  const harness = fakeDatabase();
  try {
    harness.setHandler((sql) => {
      if (sql.trimStart().startsWith('SELECT')) return [{ path: 'https://x/b.jpg' }];
      return { affectedRows: 2 };
    });
    const inserted = await (harness.db as any).addGreetingImages([
      { kind: 'media', path: 'https://x/a.jpg', mediaType: 'image', width: 10, height: 20, bytes: 100, createdBy: 'message:attach', name: 'a.jpg', expiresAt: '2026-12-25 15:55:00' },
      { kind: 'media', path: 'https://x/b.jpg', mediaType: 'video', createdBy: 'message:attach' },
      { kind: 'media', path: 'https://x/a.jpg', mediaType: 'image', createdBy: 'message:attach' },
      { kind: 'media', path: 'https://x/c.jpg', mediaType: 'file', createdBy: 'message:attach', name: 'c.pdf' },
    ]);
    assert.equal(inserted, 2, '新增 a 和 c（b 已在库，重复的 a 只算一次）');

    const selects = harness.calls.filter((c) => c.sql.trimStart().startsWith('SELECT'));
    assert.equal(selects.length, 1, '已存在的 path 合并成一条 SELECT 查');
    assert.deepEqual(
      selects[0]!.params,
      ['https://x/a.jpg', 'https://x/b.jpg', 'https://x/c.jpg', 'a.jpg', 'c.pdf'],
      '批内重复先去重；带上非空 name 查同名（已经在图库的不再记录）',
    );
    assert.match(selects[0]!.sql, /OR \(\`name\` <> '' AND \`name\` IN \(\?, \?\)\)/, '同名也算已在图库');

    const inserts = harness.calls.filter((c) => c.sql.includes('INSERT INTO'));
    assert.equal(inserts.length, 1, '新增行只有一条多行 INSERT');
    assert.equal((inserts[0]!.sql.match(/\(\?, \?, \?, \?, \?, 1, \?, \?, \?, \?\)/g) ?? []).length, 2);
    assert.equal(inserts[0]!.params.length, 18, '每行 9 个参数');
    assert.equal(inserts[0]!.params[8], '2026-12-25 15:55:00', '带预计过期时间');
    assert.equal(inserts[0]!.params[17], null, '没传 expiresAt 写 NULL');
  } finally {
    await harness.close();
  }
});

test('图库批量登记：全部已在库时不发 INSERT；空列表不查库', async () => {
  const harness = fakeDatabase();
  try {
    harness.setHandler(() => [{ path: 'https://x/a.jpg' }]);
    const same = await (harness.db as any).addGreetingImages([
      { kind: 'media', path: 'https://x/a.jpg' },
    ]);
    assert.equal(same, 0);
    assert.equal(harness.calls.filter((c) => c.sql.includes('INSERT INTO')).length, 0);

    const before = harness.calls.length;
    assert.equal(await (harness.db as any).addGreetingImages([]), 0);
    assert.equal(harness.calls.length, before, '空列表直接返回，不查库');
  } finally {
    await harness.close();
  }
});
