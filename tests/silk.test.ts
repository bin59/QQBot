import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isSilk, silkFileName, toSilk } from '../src/silk';
import { ffmpegAvailable } from '../src/imagecompress';
import { mediaKindOf, fileNameFromBase64 } from '../src/image';

/** 造一个 0.2 秒的 16kHz 单声道静音 WAV（44 字节头 + PCM），当作“任意音频”输入 */
function tinyWav(seconds = 0.2): Buffer {
  const sampleRate = 16000;
  const samples = Math.floor(sampleRate * seconds);
  const dataSize = samples * 2;
  const buf = Buffer.alloc(44 + dataSize);
  buf.write('RIFF', 0, 'latin1');
  buf.writeUInt32LE(36 + dataSize, 4);
  buf.write('WAVE', 8, 'latin1');
  buf.write('fmt ', 12, 'latin1');
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(sampleRate, 24);
  buf.writeUInt32LE(sampleRate * 2, 28);
  buf.writeUInt16LE(2, 32);
  buf.writeUInt16LE(16, 34);
  buf.write('data', 36, 'latin1');
  buf.writeUInt32LE(dataSize, 40);
  return buf;
}

test('isSilk 识别 SILK 头（带不带 0x02 前缀都算），其它格式返回 false', () => {
  assert.equal(isSilk(Buffer.from('\x02#!SILK_V3rest', 'latin1')), true);
  assert.equal(isSilk(Buffer.from('#!SILK_V3rest', 'latin1')), true);
  assert.equal(isSilk(tinyWav()), false);
  assert.equal(isSilk(Buffer.from('ID3mp3mp3mp3mp3', 'latin1')), false);
  assert.equal(isSilk(Buffer.alloc(0)), false);
});

test('silkFileName 改成 .silk 后缀，无扩展名也补上', () => {
  assert.equal(silkFileName('whale-ping.mp3'), 'whale-ping.silk');
  assert.equal(silkFileName('a.b.wav'), 'a.b.silk');
  assert.equal(silkFileName('voice'), 'voice.silk');
  assert.equal(silkFileName(''), 'voice.silk');
});

test('mediaKindOf / fileNameFromBase64 能识别语音与 SILK 头', () => {
  assert.equal(mediaKindOf('https://x.com/a.mp3?sign=1'), 'audio');
  assert.equal(mediaKindOf('C:/a/voice.silk'), 'audio');
  const head = Buffer.concat([Buffer.from([0x02]), Buffer.from('#!SILK_V3', 'latin1'), Buffer.alloc(16)]);
  assert.equal(fileNameFromBase64(head.toString('base64')), 'audio.silk');
});

test('toSilk：已是 SILK 原样返回；普通音频转成带 SILK 头的语音', async (t) => {
  const pass = await toSilk(Buffer.from('#!SILK_V3raw', 'latin1'));
  assert.equal(pass.passthrough, true);
  assert.equal(pass.data.toString('latin1'), '#!SILK_V3raw');

  if (!ffmpegAvailable()) {
    t.skip('本机没有 ffmpeg，跳过转码用例');
    return;
  }
  const result = await toSilk(tinyWav(0.3));
  assert.equal(result.passthrough, false);
  assert.equal(result.truncated, false);
  assert.equal(isSilk(result.data), true);
  assert.ok(result.data.length > 20);
  // 结尾必须带 0xFF 0xFF 结束标记，QQ/微信客户端靠它判断语音结束
  assert.equal(result.data[result.data.length - 2], 0xff);
  assert.equal(result.data[result.data.length - 1], 0xff);
  // 转出来的数据再丢回去必须原样识别，不会二次转码
  const again = await toSilk(result.data);
  assert.equal(again.passthrough, true);
});

test('toSilk：超过 59 秒的音频自动截断，不顶到 60 秒上限', async (t) => {
  if (!ffmpegAvailable()) {
    t.skip('本机没有 ffmpeg，跳过转码用例');
    return;
  }
  const result = await toSilk(tinyWav(61));
  assert.equal(result.passthrough, false);
  assert.equal(result.truncated, true);
  assert.equal(isSilk(result.data), true);
  assert.ok(result.durationMs <= 59020, `时长 ${result.durationMs}ms 应不超过 59 秒`);
  assert.ok(result.durationMs >= 58000, `时长 ${result.durationMs}ms 不应被截得过短`);
});
