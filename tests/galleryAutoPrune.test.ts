import assert from 'node:assert/strict';
import test from 'node:test';
import { loadConfig } from '../src/config';
import { Logger } from '../src/logger';
import { Database } from '../src/db';
import { runGalleryPruneTick } from '../src/features/galleryprune';
import { handleGreetingApi } from '../src/features/greetingapi';

const logger = new Logger('error', undefined, 30);

/** 假数据库：只记录 SQL 与参数，不连真实 MySQL。 */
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

test('已经在图库的不再记录：同名媒体（已经缓存到磁盘的那张）不再登记新链接', async () => {
  const harness = fakeDatabase();
  try {
    harness.setHandler((sql) => {
      if (sql.trimStart().startsWith('SELECT')) {
        // 图库里只有缓存到磁盘的那张：path 已变成 /greetings/…，name 还是 QQ 原文件名
        return [{ path: '/greetings/abc123.webp', name: 'A1B2C3.jpg' }];
      }
      return { affectedRows: 1 };
    });
    const inserted = await harness.db.addGreetingImages([
      // 同一张图再发一次：链接带了新签名（fileid 一样、rkey 变了），path 不同但 name 相同
      { kind: 'media', path: 'https://multimedia.nt.qq.com.cn/download?fileid=1&rkey=new', mediaType: 'image', createdBy: 'message:attach', name: 'A1B2C3.jpg' },
      { kind: 'media', path: 'https://multimedia.nt.qq.com.cn/download?fileid=2&rkey=x', mediaType: 'image', createdBy: 'message:attach', name: 'D4E5F6.jpg' },
    ]);
    assert.equal(inserted, 1, '同名的那张跳过，只新增另一张');

    const inserts = harness.calls.filter((c) => c.sql.includes('INSERT INTO'));
    assert.equal(inserts.length, 1);
    assert.equal((inserts[0]!.sql.match(/\(\?, \?, \?, \?, \?, 1, \?, \?, \?, \?\)/g) ?? []).length, 1);
    assert.equal(inserts[0]!.params[1], 'https://multimedia.nt.qq.com.cn/download?fileid=2&rkey=x');
  } finally {
    await harness.close();
  }
});

test('自动清除设置：默认开、每 30 分钟；保存只改传了的字段，间隔夹在 5–1440 分钟', async () => {
  const { getGalleryAutoPrune, saveGalleryAutoPrune } = await import('../src/db/greeting');
  let stored = '';
  const db: any = {
    getSetting: async () => (stored ? { value: stored } : null),
    saveSetting: async (_key: string, value: string) => { stored = value; return '2026-12-26 00:00:00'; },
  };
  // 真实 Database 上这两个方法挂在原型；存的时候会读一次当前值，桩里照同样方式挂上
  db.getGalleryAutoPrune = () => getGalleryAutoPrune.call(db);
  db.saveGalleryAutoPrune = (input: any) => saveGalleryAutoPrune.call(db, input);
  const def = await getGalleryAutoPrune.call(db);
  assert.deepEqual(def, { enabled: true, intervalMin: 30, lastAt: '', lastDeleted: 0 });

  const saved = await saveGalleryAutoPrune.call(db, { enabled: false, intervalMin: 1 });
  assert.equal(saved.enabled, false);
  assert.equal(saved.intervalMin, 5, '最少 5 分钟');
  assert.equal(JSON.parse(stored).intervalMin, 5);

  await saveGalleryAutoPrune.call(db, { lastAt: '2026-12-26 01:00:00', lastDeleted: 4 });
  const keep = await saveGalleryAutoPrune.call(db, { enabled: true });
  assert.equal(keep.lastAt, '2026-12-26 01:00:00', '只改开关时上次运行时间保留');
  assert.equal(keep.lastDeleted, 4);
  assert.equal(keep.enabled, true);
  assert.equal(keep.intervalMin, 5);
});

test('自动清除 tick：开关关着不跑；到间隔才跑并记下时间；间隔没到不重复跑', async () => {
  const state = { enabled: true, intervalMin: 30, lastAt: '', lastDeleted: 0 };
  let pruned = 0;
  const saved: any[] = [];
  const logs: any[] = [];
  const db: any = {
    getGalleryAutoPrune: async () => ({ ...state }),
    saveGalleryAutoPrune: async (patch: any) => {
      saved.push(patch);
      Object.assign(state, patch);
      return { ...state };
    },
    pruneMediaLinks: async () => {
      pruned += 1;
      return { deleted: 3, remaining: 7, maxRows: 5000, maxDays: 7 };
    },
  };
  const log: any = { info: (msg: string, meta: any) => logs.push({ msg, meta }), warn() {} };
  const t0 = new Date(2026, 11, 26, 1, 0, 0).getTime();

  const off = await runGalleryPruneTick({ ...db, getGalleryAutoPrune: async () => ({ ...state, enabled: false }) }, log, t0);
  assert.equal(off.ran, false);
  assert.equal(off.reason, 'disabled');
  assert.equal(pruned, 0, '关着就不清理');

  const first = await runGalleryPruneTick(db, log, t0);
  assert.equal(first.ran, true);
  assert.equal(first.deleted, 3);
  assert.equal(pruned, 1);
  assert.equal(state.lastAt, '2026-12-26 01:00:00', '记下上次运行时间（本地时间）');
  assert.equal(state.lastDeleted, 3);
  assert.ok(logs.some((item) => item.msg.includes('自动清除') && item.meta.deleted === 3), '清掉链接要记日志');

  const early = await runGalleryPruneTick(db, log, t0 + 10 * 60_000);
  assert.equal(early.ran, false);
  assert.equal(early.reason, 'not-due', '间隔没到不重复跑');
  assert.equal(pruned, 1);

  const due = await runGalleryPruneTick(db, log, t0 + 31 * 60_000);
  assert.equal(due.ran, true);
  assert.equal(pruned, 2, '过了间隔再跑一次');
  assert.equal(state.lastAt, '2026-12-26 01:31:00');
});

test('图库接口：保存保留策略 + 自动清除设置；列表带出当前设置', async () => {
  const savedRetention: any[] = [];
  const savedAuto: any[] = [];
  const db: any = {
    getSetting: async () => null,
    saveSetting: async () => '',
    addGreetingImage: async (input: any) => ({ id: 1, ...input }),
    listGreetingImages: async () => [],
    greetingImageStats: async () => ({ total: 0, enabled: 0, morning: 0, night: 0, both: 0, used: 0 }),
    getMediaRetention: async () => savedRetention[savedRetention.length - 1] ?? { maxRows: 5000, maxDays: 7 },
    saveMediaRetention: async (input: any) => {
      const next = { maxRows: input.maxRows ?? 5000, maxDays: input.maxDays ?? 7 };
      savedRetention.push(next);
      return next;
    },
    getGalleryAutoPrune: async () => ({ enabled: true, intervalMin: 30, lastAt: '', lastDeleted: 0, ...(savedAuto[savedAuto.length - 1] ?? {}) }),
    saveGalleryAutoPrune: async (input: any) => {
      savedAuto.push(input);
      return input;
    },
  };
  const result = await handleGreetingApi({
    method: 'POST', pathname: '/api/greeting/retention', query: new URLSearchParams(),
    body: { maxRows: 3000, maxDays: 3, enabled: true, intervalMin: 15 },
    bot: {} as any, db, log: logger,
  });
  assert.ok(result, '新接口要被图库接管');
  assert.equal(result!.status, 200);
  const payload = result!.data as any;
  assert.equal(payload.mediaRetention.maxRows, 3000);
  assert.equal(payload.mediaRetention.maxDays, 3);
  assert.deepEqual(savedAuto[0], { enabled: true, intervalMin: 15 });

  const listed = await handleGreetingApi({
    method: 'GET', pathname: '/api/greeting/list', query: new URLSearchParams(),
    body: {}, bot: {} as any, db, log: logger,
  });
  const listPayload = listed!.data as any;
  assert.equal(listPayload.mediaRetention.maxRows, 3000);
  assert.deepEqual(listPayload.mediaAutoPrune, { enabled: true, intervalMin: 15, lastAt: '', lastDeleted: 0 });
});

test('历史资源：缓存在磁盘的同名媒体也算已在图库，导入时不再重复记录', async () => {
  const db: any = {
    listHistoryImageAttachments: async () => [
      { url: 'https://multimedia.nt.qq.com.cn/download?fileid=1&rkey=new', filename: 'A1B2C3.jpg', contentType: 'image/jpeg',
        width: 1, height: 1, size: 2048, messageId: 'm1', scene: 'group', groupOpenid: 'G1', groupName: 'A群',
        authorName: '南瓜', receivedAt: '2026-12-25 11:00:00' },
    ],
    listGreetingImages: async () => [{ id: 7, path: '/greetings/abc123.webp', name: 'A1B2C3.jpg' }],
    getGreetingImageByName: async (name: string) => (name === 'A1B2C3.jpg'
      ? { id: 7, kind: 'media', path: '/greetings/abc123.webp', name: 'A1B2C3.jpg', mediaType: 'image', bytes: 5 }
      : null),
    addGreetingImage: async () => { throw new Error('已在图库的不该再登记'); },
    getSetting: async () => null,
  };
  const history = await handleGreetingApi({
    method: 'GET', pathname: '/api/greeting/history', query: new URLSearchParams('limit=10'),
    body: {}, db, log: logger,
  });
  const items = (history!.data as any).items;
  assert.equal(items[0].inGallery, true, 'path 变了但 name 相同 → 已在图库');

  const added = await handleGreetingApi({
    method: 'POST', pathname: '/api/greeting/add', query: new URLSearchParams(),
    body: { url: 'https://multimedia.nt.qq.com.cn/download?fileid=1&rkey=new', kind: 'media', from: 'history', name: 'A1B2C3.jpg' },
    bot: {} as any, db, log: logger,
  });
  const payload = added!.data as any;
  assert.equal(payload.duplicate, true);
  assert.equal(payload.image.id, 7);
  assert.match(String(payload.note), /已经在图库/);
});