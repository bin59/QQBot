import assert from 'node:assert/strict';
import test from 'node:test';
import { loadConfig } from '../src/config';
import { Logger } from '../src/logger';
import { Database } from '../src/db';
import { handleGreetingApi, greetingSendSource } from '../src/features/greetingapi';

const logger = new Logger('error');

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

test('图库历史资源：从消息附件里扒图片、按 url 去重、时间新的在前', async () => {
  const harness = fakeDatabase();
  try {
    harness.setHandler(() => [
      {
        messageId: 'm1', scene: 'group', groupOpenid: 'G1', groupName: 'A群', authorName: '南瓜',
        receivedAt: '2026-12-25 11:00:00',
        attachments: JSON.stringify([
          { url: 'https://x/1.png', contentType: 'image/png', filename: '1.png', width: 100, height: 80, size: 1234 },
          { url: 'https://x/1.png', contentType: 'image/png', filename: '1.png' },
          { url: 'https://x/v.mp4', contentType: 'video/mp4', filename: 'v.mp4' },
        ]),
      },
      {
        messageId: 'm2', scene: 'c2c', groupOpenid: '', groupName: '', authorName: '鱼片',
        receivedAt: '2026-12-25 10:00:00',
        attachments: JSON.stringify([{ url: 'https://x/2.jpg', contentType: 'image/jpeg', filename: '2.jpg' }]),
      },
    ]);
    const items = await harness.db.listHistoryImageAttachments(60);
    assert.equal(items.length, 3, '图片 / 视频都算，重复 url 只留一条');
    assert.equal(items[0].url, 'https://x/1.png');
    assert.equal(items[0].mediaType, 'image');
    assert.equal(items[0].groupName, 'A群');
    assert.equal(items[0].width, 100);
    assert.equal(items[1].url, 'https://x/v.mp4');
    assert.equal(items[1].mediaType, 'video', '视频附件也要算成媒体（图库不只存图片）');
    assert.equal(items[2].url, 'https://x/2.jpg');
    assert.equal(items[2].scene, 'c2c');
    const sql = harness.calls[0]!.sql;
    assert.ok(sql.includes('attachments'), '要查消息附件列');
    assert.ok(!sql.includes('contentType":"image'), '不再只挑图片');
  } finally {
    await harness.close();
  }
});

test('图库历史资源接口：返回候选并标出已在图库的（外链型）', async () => {
  const db: any = {
    listHistoryImageAttachments: async () => [
      { url: 'https://x/a.png', filename: 'a.png', contentType: 'image/png', width: 1, height: 1, size: 2048,
        messageId: 'm1', scene: 'group', groupOpenid: 'G1', groupName: 'A群', authorName: '南瓜', receivedAt: '2026-12-25 11:00:00' },
      { url: 'https://x/b.png', filename: 'b.png', contentType: 'image/png', width: 1, height: 1, size: 0,
        messageId: 'm2', scene: 'group', groupOpenid: 'G1', groupName: 'A群', authorName: '南瓜', receivedAt: '2026-12-25 10:00:00' },
    ],
    listGreetingImages: async () => [{ id: 1, path: 'https://x/a.png' }],
    getSetting: async () => null,
  };
  const result = await handleGreetingApi({
    method: 'GET', pathname: '/api/greeting/history', query: new URLSearchParams('limit=10'),
    body: {}, db, log: logger, bot: {} as any,
  });
  assert.ok(result, '该路径要被图库接口接管');
  const data = result!.data as any;
  assert.equal(data.items.length, 2);
  assert.equal(data.items[0].inGallery, true, '图库里已有同一外链 → 标已在图库');
  assert.equal(data.items[1].inGallery, false);
  assert.equal(data.items[0].sizeText, '2.0KB');
});

test('发消息选图库：媒体来源按图库 id 取（外链给 URL，本地图给文件路径）', async () => {
  const external = await greetingSendSource(
    { getGreetingImageById: async () => ({ id: 9, path: 'https://cdn.example.com/a.webp' }) } as any,
    9,
  );
  assert.equal(external, 'https://cdn.example.com/a.webp');

  const missing = await greetingSendSource(
    { getGreetingImageById: async () => null } as any,
    404,
  );
  assert.equal(missing, null);
  const missingFile = await greetingSendSource(
    { getGreetingImageById: async () => ({ id: 3, path: '/greetings/0000000000000000.webp' }) } as any,
    3,
  );
  assert.equal(missingFile, null, '文件不在就返回 null（接口会给 400 而不是发裂图）');
});