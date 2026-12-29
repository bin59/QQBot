import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { Logger } from '../src/logger';
import { historyMediaType } from '../src/db';
import { greetingFilePath, handleGreetingApi } from '../src/features/greetingapi';

const logger = new Logger('error');

/** 最小图库 db 桩：记录 addGreetingImage 的入参并返回一行。 */
function stubDb() {
  const added: any[] = [];
  const rows: any[] = [];
  const db: any = {
    added,
    rows,
    getSetting: async () => null,
    saveSetting: async () => '2026-12-25 11:00:00',
    addGreetingImage: async (input: any) => {
      const row = { id: rows.length + 1, enabled: 1, useCount: 0, lastUsedAt: '', createdAt: '2026-12-25 11:00:00', ...input };
      added.push(input);
      rows.push(row);
      return row;
    },
    listGreetingImages: async () => rows,
    greetingImageStats: async () => ({ total: rows.length, enabled: rows.length, morning: 0, night: 0, both: rows.length, used: 0 }),
    resetGreetingUsage: async () => 0,
  };
  return db;
}

test('附件归类：图片 / 视频 / 语音 / 文件 各归各的', () => {
  assert.equal(historyMediaType('image/png', ''), 'image');
  assert.equal(historyMediaType('video/mp4', ''), 'video');
  assert.equal(historyMediaType('audio/mpeg', ''), 'audio');
  assert.equal(historyMediaType('', 'https://x/clip.MP4?k=1'), 'video');
  assert.equal(historyMediaType('', 'song.mp3'), 'audio');
  assert.equal(historyMediaType('application/pdf', 'a.pdf'), 'file');
  assert.equal(historyMediaType('', 'archive.zip'), 'file');
});

test('图库上传非图片媒体：视频按 video 落盘（不压缩），文件名保留', async () => {
  const db = stubDb();
  const data = Buffer.from('not-an-image-just-fake-video-bytes').toString('base64');
  const result = await handleGreetingApi({
    method: 'POST', pathname: '/api/greeting/upload', query: new URLSearchParams(),
    body: { kind: 'both', data, fileName: 'clip.mp4', mediaType: 'video' },
    bot: {} as any, db, log: logger,
  });
  assert.ok(result, '上传接口要被图库接管');
  assert.equal(result!.status, 200);
  const payload = result!.data as any;
  assert.equal(payload.stored, 'local');
  assert.equal(payload.image.mediaType, 'video');
  assert.equal(payload.image.name, 'clip.mp4');
  assert.equal(payload.image.mediaLabel, '视频');
  assert.ok(payload.image.path.startsWith('/greetings/') && payload.image.path.endsWith('.mp4'), '视频用 sha1 + 原后缀存本地');
  // 落盘文件要清掉，别污染仓库
  const file = greetingFilePath(path.basename(payload.image.path));
  assert.ok(file, '白名单要认 .mp4');
  if (file) fs.unlinkSync(file);
});

test('图库外链：视频 / 语音 / 文件只记链接 + 类型', async () => {
  const db = stubDb();
  const result = await handleGreetingApi({
    method: 'POST', pathname: '/api/greeting/add', query: new URLSearchParams(),
    body: { url: 'https://cdn.example.com/mv/demo.mp4', kind: 'both' },
    bot: {} as any, db, log: logger,
  });
  const payload = result!.data as any;
  assert.equal(payload.stored, 'link', '视频外链不下载，只记链接');
  assert.equal(payload.image.mediaType, 'video');
  assert.equal(payload.image.name, 'demo.mp4');
  assert.equal(payload.image.path, 'https://cdn.example.com/mv/demo.mp4');
  assert.equal(db.added[0].mediaType, 'video');
});

test('图库列表：按类型筛选 + mediaCounts 分布', async () => {
  const db = stubDb();
  await db.addGreetingImage({ kind: 'both', path: '/greetings/a.png', mediaType: 'image', width: 10, height: 10, bytes: 5 });
  await db.addGreetingImage({ kind: 'both', path: '/greetings/b.mp4', mediaType: 'video' });
  const result = await handleGreetingApi({
    method: 'GET', pathname: '/api/greeting/list', query: new URLSearchParams('type=video'),
    body: {}, bot: {} as any, db, log: logger,
  });
  const payload = result!.data as any;
  assert.equal(payload.images.length, 1, '只返回视频');
  assert.equal(payload.images[0].mediaType, 'video');
  assert.equal(payload.mediaCounts.image, 1);
  assert.equal(payload.mediaCounts.video, 1);
});

test('批量压缩只压图片：视频 / 语音 / 文件跳过', async () => {
  const db = stubDb();
  await db.addGreetingImage({ kind: 'both', path: '/greetings/0123456789abcdef.mp4', mediaType: 'video' });
  const result = await handleGreetingApi({
    method: 'POST', pathname: '/api/greeting/compress', query: new URLSearchParams(),
    body: {}, bot: {} as any, db, log: logger,
  });
  const report = (result!.data as any).report;
  assert.equal(report.compressed, 0);
  assert.equal(report.skipped, 1);
  assert.equal(report.failed, 0, '不该去读视频文件');
});

test('静态出口白名单：图片 / 视频 / 语音 / 文件后缀能取，怪名字取不到', () => {
  assert.equal(greetingFilePath('../../.env'), null);
  assert.equal(greetingFilePath('nothex.mp4'), null);
  assert.equal(greetingFilePath('0123456789abcdef.exe'), null);
});
test('图库批量删除：去重、逐条删记录、不存在的条目记失败', async () => {
  const db = stubDb();
  const link = await handleGreetingApi({
    method: 'POST', pathname: '/api/greeting/add', query: new URLSearchParams(),
    body: { url: 'https://cdn.example.com/a.png', kind: 'both' },
    bot: {} as any, db, log: logger,
  });
  const link2 = await handleGreetingApi({
    method: 'POST', pathname: '/api/greeting/add', query: new URLSearchParams(),
    body: { url: 'https://cdn.example.com/b.png', kind: 'both' },
    bot: {} as any, db, log: logger,
  });
  const id1 = (link!.data as any).image.id;
  const id2 = (link2!.data as any).image.id;
  db.deleteGreetingImage = async (id: number) => {
    const index = db.rows.findIndex((row: any) => row.id === id);
    if (index < 0) return null;
    return db.rows.splice(index, 1)[0];
  };
  const res = await handleGreetingApi({
    method: 'POST', pathname: '/api/greeting/delete-batch', query: new URLSearchParams(),
    body: { ids: [id1, id2, id1, 99999] },
    bot: {} as any, db, log: logger,
  });
  assert.equal(res!.status, 200);
  const payload = res!.data as any;
  assert.equal(payload.deleted, 2, '重复 id 不重复删');
  assert.equal(payload.failed.length, 1);
  assert.equal(payload.failed[0].id, 99999);
  assert.equal(db.rows.length, 0);
});
