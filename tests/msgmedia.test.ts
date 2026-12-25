import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import test from 'node:test';
import { loadConfig } from '../src/config';
import { Logger } from '../src/logger';
import { QQBot } from '../src/bot';
import { LocalHttpServer } from '../src/http';
import { waitPort } from './support';
import {
  ensureAttachmentLocal, imageExtOf, isImageAttachment, msgMediaDir, msgMediaFilePath,
  parseAttachmentsJson, prefetchMessageAttachments,
} from '../src/features/msgmedia';

const logger = new Logger('error');

test('附件类型判断：content-type 或文件名里认图片后缀', () => {
  assert.equal(imageExtOf('image/jpeg'), 'jpg');
  assert.equal(imageExtOf('image/png; charset=binary'), 'png');
  assert.equal(imageExtOf('', 'E08B09BA.jpg'), 'jpg');
  assert.equal(imageExtOf('image/webp'), 'webp');
  assert.equal(imageExtOf('video/mp4', 'clip.mp4'), '');
  assert.equal(imageExtOf('', 'readme.pdf'), '');
  assert.equal(isImageAttachment({ contentType: 'image/jpeg' }), true);
  assert.equal(isImageAttachment({ contentType: 'video/mp4', filename: 'a.mp4' }), false);
});

test('附件 JSON 解析：坏 JSON / 非数组给空数组', () => {
  assert.deepEqual(parseAttachmentsJson('[]'), []);
  assert.deepEqual(parseAttachmentsJson(''), []);
  assert.deepEqual(parseAttachmentsJson('not-json'), []);
  assert.deepEqual(parseAttachmentsJson('{"a":1}'), []);
  assert.equal(parseAttachmentsJson('[{"url":"https://x/a.jpg"}]').length, 1);
});

test('图片附件下载缓存：落盘 sha1 文件名，回写 attachments.local；再来一次不重复下载', async () => {
  const hits: string[] = [];
  const srv = http.createServer((req, res) => {
    hits.push(String(req.url));
    res.writeHead(200, { 'Content-Type': 'image/jpeg' });
    res.end(Buffer.from('fake-jpeg-bytes-1234567890'));
  });
  await new Promise<void>((resolve) => srv.listen(0, '127.0.0.1', () => resolve()));
  const port = (srv.address() as any).port;
  try {
    let attachmentsJson = JSON.stringify([{ url: `http://127.0.0.1:${port}/download?fileid=abc`, contentType: 'image/jpeg', filename: 'a.jpg' }]);
    const db: any = {
      getMessageAttachments: async () => attachmentsJson,
      updateMessageAttachments: async (_id: string, json: string) => { attachmentsJson = json; },
    };
    const first = await ensureAttachmentLocal(db, 'M1', 0);
    assert.ok(first && first.startsWith('/msg-media/'), '返回 /msg-media/ 本地路径');
    assert.ok(first!.endsWith('.jpg'), '后缀按 content-type 来');
    const saved = parseAttachmentsJson(attachmentsJson)[0]!;
    assert.equal(saved.local, first, 'attachments JSON 里回写 local');
    const file = msgMediaFilePath(first!.slice('/msg-media/'.length));
    assert.ok(file && fs.existsSync(file), '文件真的落到 public/msg-media');
    const second = await ensureAttachmentLocal(db, 'M1', 0);
    assert.equal(second, first);
    assert.equal(hits.length, 1, '已经缓存过就不再下载');
    fs.unlinkSync(file!);
  } finally {
    srv.close();
  }
});

test('图片链接打不开（过期 / 404）：返回 null，不改 attachments', async () => {
  const srv = http.createServer((_req, res) => { res.writeHead(404); res.end('gone'); });
  await new Promise<void>((resolve) => srv.listen(0, '127.0.0.1', () => resolve()));
  const port = (srv.address() as any).port;
  const original = JSON.stringify([{ url: `http://127.0.0.1:${port}/x.jpg`, contentType: 'image/jpeg' }]);
  let current = original;
  try {
    const db: any = {
      getMessageAttachments: async () => current,
      updateMessageAttachments: async (_id: string, json: string) => { current = json; },
    };
    const local = await ensureAttachmentLocal(db, 'M2', 0);
    assert.equal(local, null);
    assert.equal(current, original, '下载失败不写库');
  } finally {
    srv.close();
  }
});

test('收到消息后预下载：只挑图片附件，非图片跳过', async () => {
  const srv = http.createServer((_req, res) => {
    res.writeHead(200, { 'Content-Type': 'image/png' });
    res.end(Buffer.from('fake-png-bytes-abcdef'));
  });
  await new Promise<void>((resolve) => srv.listen(0, '127.0.0.1', () => resolve()));
  const port = (srv.address() as any).port;
  try {
    let attachmentsJson = JSON.stringify([
      { url: `http://127.0.0.1:${port}/a.png`, contentType: 'image/png', filename: 'a.png' },
      { url: `http://127.0.0.1:${port}/v.mp4`, contentType: 'video/mp4', filename: 'v.mp4' },
    ]);
    const db: any = {
      getMessageAttachments: async () => attachmentsJson,
      updateMessageAttachments: async (_id: string, json: string) => { attachmentsJson = json; },
    };
    const added = await prefetchMessageAttachments(db, 'M3');
    assert.equal(added, 1, '只下载了那张图片');
    const list = parseAttachmentsJson(attachmentsJson);
    assert.ok(list[0]!.local && list[0]!.local!.startsWith('/msg-media/'));
    assert.equal(list[1]!.local, undefined, '视频不被缓存');
    const file = msgMediaFilePath(String(list[0]!.local).slice('/msg-media/'.length));
    if (file) fs.unlinkSync(file);
  } finally {
    srv.close();
  }
});

test('静态出口 /msg-media/：只认白名单文件名，带正确的 Content-Type（免 Token）', async () => {
  const env = { ...process.env, QQBOT_HTTP_PORT: '0', QQBOT_DB_ENABLED: 'false' };
  delete (env as any).QQBOT_HTTP_TOKEN;
  const config = loadConfig({ dryRun: true }, env);
  const bot = new QQBot(config, logger);
  bot.logger = logger;
  bot.db = new (await import('../src/db')).NullDatabase() as any;
  const server = new LocalHttpServer(bot, logger);
  server.start();
  const base = `http://127.0.0.1:${await waitPort(server)}`;
  const name = `${'a'.repeat(40)}.jpg`;
  const file = `${msgMediaDir()}/${name}`;
  fs.writeFileSync(file, Buffer.from('jpeg-data'));
  try {
    const okRes = await fetch(`${base}/msg-media/${name}`);
    assert.equal(okRes.status, 200);
    assert.equal(okRes.headers.get('content-type'), 'image/jpeg');
    const bad = await fetch(`${base}/msg-media/../secret.txt`);
    assert.equal(bad.status, 404, '路径穿越 / 非白名单文件名不给取');
    const api404 = await fetch(`${base}/api/messages/media/cache`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: 'not-exist', index: 0 }),
    });
    assert.equal(api404.status, 404, '不存在的消息缓存失败给 404');
  } finally {
    server.stop();
    fs.unlinkSync(file);
  }
});

test('附件过期时间：收到时间 + 2 小时（本地时间格式）', async () => {
  const { attachmentExpiresAt, ATTACHMENT_TTL_MINUTES } = await import('../src/features/msgmedia');
  assert.equal(ATTACHMENT_TTL_MINUTES, 120);
  assert.equal(attachmentExpiresAt('2026-12-25 13:55:00'), '2026-12-25 15:55:00');
  assert.equal(attachmentExpiresAt('2026-12-25 23:30:00'), '2026-12-26 01:30:00');
  assert.equal(attachmentExpiresAt('not-a-date'), '');
  assert.equal(attachmentExpiresAt(''), '');
});

test('附件收到就登记进图库：kind=media、只记链接（不下载）、带预计过期时间', async () => {
  const { registerAttachmentLinks } = await import('../src/features/msgmedia');
  const added: any[] = [];
  const db: any = { addGreetingImage: async (input: any) => { added.push(input); return { id: added.length }; } };
  const count = await registerAttachmentLinks(db, [
    { url: 'https://multimedia.nt.qq.com.cn/download?fileid=a', contentType: 'image/jpeg', filename: 'a.jpg', size: 100, width: 10, height: 20 },
    { url: 'https://multimedia.nt.qq.com.cn/download?fileid=v', contentType: 'video/mp4', filename: 'v.mp4', size: 999 },
    { url: 'https://multimedia.nt.qq.com.cn/download?fileid=f', contentType: 'application/pdf', filename: 'doc.pdf' },
    { url: '', filename: 'no-url.bin' },
  ], '2026-12-25 13:55:00');
  assert.equal(count, 3, '有 url 的三条都登记了');
  assert.equal(added.length, 3);
  assert.ok(added.every((row) => row.kind === 'media'), '统一归到媒体库，不进早安/晚安轮转');
  assert.equal(added[0]!.mediaType, 'image');
  assert.equal(added[1]!.mediaType, 'video');
  assert.equal(added[2]!.mediaType, 'file');
  assert.equal(added[0]!.expiresAt, '2026-12-25 15:55:00');
  assert.equal(added[0]!.createdBy, 'message:attach');
});

test('附件批量登记：db 有 addGreetingImages 时整条消息一次交给批量方法', async () => {
  const { registerAttachmentLinks } = await import('../src/features/msgmedia');
  const batches: any[][] = [];
  const db: any = {
    addGreetingImages: async (items: any[]) => { batches.push(items); return items.length; },
    // 有批量方法就不该再走逐条
    addGreetingImage: async () => { throw new Error('不应逐条登记'); },
  };
  const count = await registerAttachmentLinks(db, [
    { url: 'https://multimedia.nt.qq.com.cn/download?fileid=a', contentType: 'image/jpeg', filename: 'a.jpg', size: 100, width: 10, height: 20 },
    { url: 'https://multimedia.nt.qq.com.cn/download?fileid=v', contentType: 'video/mp4', filename: 'v.mp4', size: 999 },
    { url: '', filename: 'no-url.bin' },
  ], '2026-12-25 13:55:00');
  assert.equal(count, 2);
  assert.equal(batches.length, 1, '只调用一次批量方法');
  assert.equal(batches[0]!.length, 2, '没有 url 的附件不入库');
  assert.ok(batches[0]!.every((row) => row.kind === 'media' && row.createdBy === 'message:attach'));
  assert.equal(batches[0]![0]!.expiresAt, '2026-12-25 15:55:00');
  assert.equal(batches[0]![1]!.mediaType, 'video');
});

test('附件批量登记失败不影响收消息：返回 0 且不抛错', async () => {
  const { registerAttachmentLinks } = await import('../src/features/msgmedia');
  const db: any = { addGreetingImages: async () => { throw new Error('db down'); } };
  const count = await registerAttachmentLinks(db, [
    { url: 'https://multimedia.nt.qq.com.cn/download?fileid=a', contentType: 'image/jpeg' },
  ], '2026-12-25 13:55:00');
  assert.equal(count, 0);
});

test('消息附件代理：新窗口查看用 inline + 正确文件名，下载用 attachment（不再下成 download）', async () => {
  const { default: http } = await import('node:http');
  const { proxyMedia } = await import('../src/features/msgmedia');
  const upstream = http.createServer((_req, res) => {
    res.writeHead(200, { 'Content-Type': 'video/mp4', 'Content-Length': '9' });
    res.end(Buffer.from('fake-mp4!'));
  });
  await new Promise<void>((resolve) => upstream.listen(0, '127.0.0.1', () => resolve()));
  const port = (upstream.address() as any).port;
  const srv = http.createServer((req, res) => {
    const mode = String(req.url).includes('mode=download') ? 'attachment' : 'inline';
    void proxyMedia(req, res, {
      url: `http://127.0.0.1:${port}/download?fileid=v`,
      filename: 'VIDEO_20261225.mp4',
      contentType: 'video/mp4',
    }, mode as 'inline' | 'attachment');
  });
  await new Promise<void>((resolve) => srv.listen(0, '127.0.0.1', () => resolve()));
  const base = `http://127.0.0.1:${(srv.address() as any).port}`;
  try {
    const view = await fetch(`${base}/view`);
    assert.equal(view.status, 200);
    assert.equal(view.headers.get('content-type'), 'video/mp4');
    const inline = String(view.headers.get('content-disposition') ?? '');
    assert.ok(inline.startsWith('inline'), '查看是内联，不逼着下载');
    assert.ok(inline.includes('VIDEO_20261225.mp4'), '文件名带原名和 .mp4 后缀');
    const down = await fetch(`${base}/dl?mode=download`);
    const attach = String(down.headers.get('content-disposition') ?? '');
    assert.ok(attach.startsWith('attachment'), '下载用 attachment');
    assert.ok(attach.includes('VIDEO_20261225.mp4'), '下载也不会变成 download（无后缀）');
  } finally {
    srv.close();
    upstream.close();
  }
});

test('图库「缓存到磁盘」批量：把链接型条目下载落盘并原地改成本地路径', async () => {
  const { handleGreetingApi } = await import('../src/features/greetingapi');
  const PNG_BASE64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFAAH/q842iQAAAABJRU5ErkJggg==';
  const srv = http.createServer((_req, res) => {
    res.writeHead(200, { 'Content-Type': 'image/png' });
    res.end(Buffer.from(PNG_BASE64, 'base64'));
  });
  await new Promise<void>((resolve) => srv.listen(0, '127.0.0.1', () => resolve()));
  const port = (srv.address() as any).port;
  const url = `http://127.0.0.1:${port}/download?fileid=x`;
  const rows: any[] = [
    { id: 1, kind: 'media', path: url, mediaType: 'image', name: 'a.png', expiresAt: '2026-12-25 15:55:00' },
    { id: 2, kind: 'media', path: '/greetings/already.webp', mediaType: 'image', name: 'b.webp', expiresAt: '' },
  ];
  const patches: any[] = [];
  const db: any = {
    getGreetingImageById: async (id: number) => rows.find((r) => r.id === id) || null,
    updateGreetingImageFile: async (id: number, patch: any) => { patches.push({ id, patch }); return 1; },
    listGreetingImages: async () => rows,
    greetingImageStats: async () => ({ total: rows.length, enabled: 2, morning: 0, night: 0, both: 0, used: 0 }),
    getSetting: async () => null,
    saveSetting: async () => '',
  };
  try {
    const result = await handleGreetingApi({
      method: 'POST', pathname: '/api/greeting/cache', query: new URLSearchParams(),
      body: { ids: [1, 2] }, bot: {} as any, db, log: logger,
    });
    assert.equal(result?.status, 200);
    const data = result!.data as any;
    assert.equal(data.cached, 1, '链接型那条缓存成功');
    assert.equal(data.skipped, 1, '已经在本地的跳过');
    assert.equal(patches.length, 1);
    assert.ok(String(patches[0].patch.path).startsWith('/greetings/'), '原地换成 /greetings/ 本地路径');
    assert.ok(patches[0].patch.bytes > 0 && patches[0].patch.width >= 1);
    const name = String(patches[0].patch.path).split('/').pop()!;
    const saved = `${(await import('../src/features/greetingapi')).greetingFilePath(name)}`;
    assert.ok(fs.existsSync(saved), '文件真的落到 public/greetings');
    fs.unlinkSync(saved);
  } finally {
    srv.close();
  }
});

test('接口 /api/messages/attachment：inline 查看 + 正确文件名（带后缀）', async () => {
  const env = { ...process.env, QQBOT_HTTP_PORT: '0', QQBOT_DB_ENABLED: 'false', QQBOT_HTTP_TOKEN: 'tk' };
  const config = loadConfig({ dryRun: true }, env);
  const bot = new QQBot(config, logger);
  bot.logger = logger;
  bot.db = new (await import('../src/db')).NullDatabase() as any;
  (bot.db as any).getMessageAttachments = async () => JSON.stringify([
    { url: `http://127.0.0.1:${upPort}/download?fileid=v`, contentType: 'video/mp4', filename: 'clip.mp4' },
  ]);
  const server = new LocalHttpServer(bot, logger);
  server.start();
  const base = `http://127.0.0.1:${await waitPort(server)}`;
  try {
    const { signMediaUrl } = await import('../src/http/sign');
    const signed = signMediaUrl('/api/messages/attachment', { id: 'M1', index: 0, mode: 'view' }, 'tk');
    const res = await fetch(`${base}${signed}`);
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('content-type'), 'video/mp4');
    assert.ok(String(res.headers.get('content-disposition') ?? '').includes('clip.mp4'));
    const noToken = await fetch(`${base}/api/messages/attachment?id=M1&index=0&mode=view`);
    assert.equal(noToken.status, 401, '没有签名不放行');
    const legacy = await fetch(`${base}/api/messages/attachment?id=M1&index=0&mode=view&token=tk`);
    assert.equal(legacy.status, 401, '不再接受把长期 token 放 URL');
  } finally {
    server.stop();
  }
});

const upSrv = http.createServer((_req, res) => { res.writeHead(200, { 'Content-Type': 'video/mp4' }); res.end(Buffer.from('fake-mp4')); });
let upPort = 0;
test.before(async () => {
  await new Promise<void>((resolve) => upSrv.listen(0, '127.0.0.1', () => resolve()));
  upPort = (upSrv.address() as any).port;
});
test.after(() => { upSrv.close(); });
