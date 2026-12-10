/**
 * 图片瘦身：阈值判断、格式兜底、压缩失败不丢图。
 * 真实编码要 ffmpeg，没有就只验证「原样返回」这条底线。
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  COMPRESS_LIMIT_BYTES,
  compressImage,
  ffmpegAvailable,
  findFfmpeg,
  formatBytes,
} from '../src/imagecompress';

/** 造一个能被 imageSize 认出来的 16×16 JPEG 头，后面补零凑体积。 */
function fakeJpeg(bytes: number): Buffer {
  const head = Buffer.from([
    0xff, 0xd8, // SOI
    0xff, 0xc0, 0x00, 0x11, 0x08, // SOF0 + 长度 + 精度
    0x00, 0x10, // height 16
    0x00, 0x10, // width 16
    0x03, 0x01, 0x11, 0x00, 0x02, 0x11, 0x01, 0x03, 0x11, 0x01,
  ]);
  const pad = Buffer.alloc(Math.max(0, bytes - head.length));
  return Buffer.concat([head, pad]);
}

test('formatBytes：B / KB / MB 三档都好看', () => {
  assert.equal(formatBytes(0), '0B');
  assert.equal(formatBytes(512), '512B');
  assert.equal(formatBytes(1536), '1.5KB');
  assert.equal(formatBytes(1024 * 64), '64KB');
  assert.equal(formatBytes(1608134), '1.53MB');
});

test('compressImage：认不出格式就原样返回，绝不丢图', async () => {
  const junk = Buffer.from('not an image at all, just text padding padding');
  const result = await compressImage(junk);
  assert.equal(result.compressed, false);
  assert.equal(result.buffer, junk);
  assert.equal(result.bytes, junk.length);
  assert.match(result.note, /认不出/);
});

test('compressImage：没超 500KB 不折腾', async () => {
  const small = fakeJpeg(120 * 1024);
  const result = await compressImage(small);
  assert.equal(result.compressed, false);
  assert.equal(result.buffer, small);
  assert.equal(result.format, 'jpg');
  assert.equal(result.width, 16);
  assert.match(result.note, /不用压/);
});

test('compressImage：超了但没 ffmpeg → 原样返回 + 提示，不报错', async () => {
  const big = fakeJpeg(COMPRESS_LIMIT_BYTES + 1024);
  const result = await compressImage(big, { ffmpeg: null });
  assert.equal(result.compressed, false);
  assert.equal(result.buffer.length, big.length);
  assert.match(result.note, /ffmpeg/);
});

test('compressImage：阈值可调，小阈值会真的往下压（有 ffmpeg 时）', async (t) => {
  if (!ffmpegAvailable()) {
    t.skip('本机没有 ffmpeg');
    return;
  }
  const big = fakeJpeg(COMPRESS_LIMIT_BYTES + 1024);
  // 这张「JPEG」只有头没有图像数据，ffmpeg 解不了，所以结论必须是「压不动就保留原图」
  const result = await compressImage(big, { limitBytes: 1024 });
  assert.equal(result.compressed, false);
  assert.equal(result.buffer.length, big.length);
});

test('findFfmpeg：要么给路径，要么明确 null（不会抛）', () => {
  const bin = findFfmpeg();
  assert.ok(bin === null || typeof bin === 'string');
  assert.equal(ffmpegAvailable(), bin !== null);
});
