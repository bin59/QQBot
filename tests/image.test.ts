import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {
  detectImageSource,
  prepareLocalImage,
  prepareLocalMedia,
  fileNameFromBase64,
  buildImageMessage,
  buildMediaMessage,
  mediaKindOf,
  mediaKindFromBase64,
  fileTypeOf,
  MAX_IMAGE_BYTES,
} from '../src/image';

const PNG_BASE64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFAAH/q842iQAAAABJRU5ErkJggg==';

test('识别公网 URL 来源', () => {
  assert.deepEqual(detectImageSource('  https://example.com/a.png '), {
    kind: 'url',
    value: 'https://example.com/a.png',
  });
  assert.equal(detectImageSource('http://x/y.jpg').kind, 'url');
});

test('识别 data URI 与纯 base64', () => {
  const dataUri = detectImageSource(`data:image/png;base64,${PNG_BASE64}`);
  assert.equal(dataUri.kind, 'base64');
  assert.equal(dataUri.value, PNG_BASE64);
  assert.equal(detectImageSource(PNG_BASE64).kind, 'base64');
});

test('短文本按本地路径处理', () => {
  assert.deepEqual(detectImageSource('./pics/cat.png'), { kind: 'path', value: './pics/cat.png' });
});

test('读取本地 PNG 并返回 base64', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'qqbot-img-'));
  const file = path.join(dir, 'cat.png');
  fs.writeFileSync(file, Buffer.from(PNG_BASE64, 'base64'));
  const prepared = prepareLocalImage(file);
  assert.equal(prepared.base64, PNG_BASE64);
  assert.equal(prepared.fileName, 'cat.png');
  fs.rmSync(dir, { recursive: true, force: true });
});

test('拒绝不存在的文件与不支持的格式', () => {
  assert.throws(() => prepareLocalImage('/definitely/not/here.png'), /不存在/);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'qqbot-img-'));
  const file = path.join(dir, 'a.exe');
  fs.writeFileSync(file, Buffer.from('MZ', 'utf8'));
  assert.throws(() => prepareLocalMedia(file), /不支持的文件类型/);
  fs.rmSync(dir, { recursive: true, force: true });
});

test('GIF/WebP/BMP 都按图片接受', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'qqbot-img-'));
  for (const [name, head] of [['a.gif', 'GIF89a'], ['b.webp', 'RIFF'], ['c.bmp', 'BM']] as const) {
    const file = path.join(dir, name);
    fs.writeFileSync(file, Buffer.from(head, 'utf8'));
    const prepared = prepareLocalMedia(file);
    assert.equal(prepared.mediaKind, 'image', name);
    assert.equal(prepared.fileType, 1, name);
    assert.equal(prepared.fileName, name);
  }
  fs.rmSync(dir, { recursive: true, force: true });
});

test('视频按扩展名识别并给 file_type=2', () => {
  assert.equal(mediaKindOf('https://x/a.mp4'), 'video');
  assert.equal(mediaKindOf('https://x/a.MOV?token=1'), 'video');
  assert.equal(mediaKindOf('D:/v/clip.webm'), 'video');
  assert.equal(mediaKindOf('https://x/a.gif'), 'image');
  assert.equal(mediaKindOf('https://x/no-ext'), 'image');
  assert.equal(fileTypeOf('video'), 2);
  assert.equal(fileTypeOf('image'), 1);

  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'qqbot-vid-'));
  const file = path.join(dir, 'clip.mp4');
  fs.writeFileSync(file, Buffer.alloc(1024, 1));
  const prepared = prepareLocalMedia(file);
  assert.equal(prepared.mediaKind, 'video');
  assert.equal(prepared.fileType, 2);
  assert.ok(prepared.base64 && prepared.base64.length > 0);
  fs.rmSync(dir, { recursive: true, force: true });
});

test('拒绝超过 5MB 的图片', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'qqbot-img-'));
  const file = path.join(dir, 'big.png');
  fs.writeFileSync(file, Buffer.alloc(MAX_IMAGE_BYTES + 1, 1));
  assert.throws(() => prepareLocalImage(file), /超过.*MB/);
  fs.rmSync(dir, { recursive: true, force: true });
});

test('从 base64 推断文件名', () => {
  assert.equal(fileNameFromBase64(PNG_BASE64), 'image.png');
  assert.equal(fileNameFromBase64('/9j/4AAQSkZJRgABAQ=='), 'image.jpg');
  assert.equal(fileNameFromBase64('R0lGODlhAQABAAAAACw='), 'image.gif');
});

test('从 base64 魔数识别视频', () => {
  // MP4: 00 00 00 18 'ftyp' 'isom'
  const mp4Head = Buffer.from('000000186674797069736f6d', 'hex');
  assert.equal(fileNameFromBase64(mp4Head.toString('base64')), 'video.mp4');
  assert.equal(mediaKindFromBase64(mp4Head.toString('base64')), 'video');
  // WebM: 1A 45 DF A3
  const webmHead = Buffer.from('1a45dfa300000000', 'hex');
  assert.equal(fileNameFromBase64(webmHead.toString('base64')), 'video.webm');
  assert.equal(mediaKindFromBase64(PNG_BASE64), 'image');
});

test('AVIF/HEIC 的 ftyp 容器不会被误判成视频', () => {
  const avifHead = Buffer.from('0000001c6674797061766966', 'hex'); // ftypavif
  assert.equal(fileNameFromBase64(avifHead.toString('base64')), 'image.avif');
  assert.equal(mediaKindFromBase64(avifHead.toString('base64')), 'image');
});

test('图片与视频共用富媒体消息结构', () => {
  assert.deepEqual(buildMediaMessage('FILE_INFO_V'), {
    msg_type: 7,
    media: { file_info: 'FILE_INFO_V' },
  });
  assert.equal(buildImageMessage, buildMediaMessage);
});

test('data:video URI 也识别为 base64', () => {
  const source = detectImageSource(`data:video/mp4;base64,${'A'.repeat(60)}`);
  assert.equal(source.kind, 'base64');
  assert.equal(source.value, 'A'.repeat(60));
});

test('构造富媒体消息，带被动回复字段', () => {
  const message = buildImageMessage('FILE_INFO_X', { msgId: 'm1', eventId: 'e1', msgSeq: 2 });
  assert.deepEqual(message, {
    msg_type: 7,
    media: { file_info: 'FILE_INFO_X' },
    msg_id: 'm1',
    event_id: 'e1',
    msg_seq: 2,
  });
  assert.deepEqual(buildImageMessage('FILE_INFO_Y'), {
    msg_type: 7,
    media: { file_info: 'FILE_INFO_Y' },
  });
  assert.throws(() => buildImageMessage(''), /file_info 为空/);
});
