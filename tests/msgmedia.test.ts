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
