/**
 * QQ 语音条（富媒体 file_type=3）只认 SILK v3 格式，mp3 / wav / ogg 直接上传会被官方
 * 拒掉（code=40034002 富媒体文件格式不支持）。这里统一把任意音频转成 SILK：
 *   ffmpeg 解成 24kHz 单声道 s16le PCM → silk-wasm 编码（输出自带 0x02 + "#!SILK_V3" 头）
 *
 * silk-wasm 通过 vendor 单文件加载（dist/vendor/silk-wasm.cjs + silk.wasm，由 copy-data.mjs 拷），
 * 线上增量包只带 dist 也能跑，不依赖目标机额外 npm install。
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { findFfmpeg } from './imagecompress';

const run = promisify(execFile);

const SILK_MARK = '#!SILK_V3';
/**
 * QQ 语音条上限 60 秒；这里只取 59 秒，避免正好顶到 60.00 秒时客户端进度条卡在末尾不出声。
 */
export const MAX_SILK_SECONDS = 59;
/** SILK 流结束标记：微信/QQ 客户端靠它判断语音结束，缺了会进度条卡住不出声（转文字仍可用）。 */
const SILK_TAIL = Buffer.from([0xff, 0xff]);
const SAMPLE_RATE = 24000;

export interface SilkResult {
  /** SILK 数据（含 0x02#!SILK_V3 头） */
  data: Buffer;
  durationMs: number;
  /** 入参本来就是 SILK，没转码 */
  passthrough: boolean;
  /** 因超过 59 秒上限被截断 */
  truncated: boolean;
}

interface SilkEncoder {
  encode: (pcm: Uint8Array, sampleRate: number) => Promise<{ data: Uint8Array; duration: number }>;
}

let encoderCache: SilkEncoder | null = null;

function loadSilkWasm(): SilkEncoder {
  if (encoderCache) return encoderCache;
  const candidates = [
    path.join(__dirname, 'vendor', 'silk-wasm.cjs'),
    path.join(__dirname, '..', 'node_modules', 'silk-wasm', 'lib', 'index.cjs'),
  ];
  for (const file of candidates) {
    if (!fs.existsSync(file)) continue;
    encoderCache = require(file) as SilkEncoder;
    return encoderCache;
  }
  encoderCache = require('silk-wasm') as SilkEncoder;
  return encoderCache;
}

/** 文件头是不是 SILK v3（带 0x02 前缀或不带都算）。 */
export function isSilk(data: Buffer): boolean {
  if (!data || data.length < SILK_MARK.length) return false;
  return data.subarray(0, 16).toString('latin1').includes(SILK_MARK);
}

/** 任意音频 Buffer → SILK Buffer。已是 SILK 则原样返回。 */
export async function toSilk(input: Buffer): Promise<SilkResult> {
  if (isSilk(input)) {
    return { data: input, durationMs: 0, passthrough: true, truncated: false };
  }
  if (!input || input.length === 0) throw new Error('音频数据为空');
  const ffmpeg = findFfmpeg();
  if (!ffmpeg) throw new Error('服务器缺少 ffmpeg，无法把音频转成 QQ 语音条格式（SILK），请安装 ffmpeg 或配置 FFMPEG_PATH');

  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'qqbot-silk-'));
  try {
    const inputFile = path.join(tmp, 'in.audio');
    const pcmFile = path.join(tmp, 'out.pcm');
    fs.writeFileSync(inputFile, input);
    await run(
      ffmpeg,
      ['-y', '-v', 'error', '-i', inputFile, '-vn', '-f', 's16le', '-acodec', 'pcm_s16le', '-ac', '1', '-ar', String(SAMPLE_RATE), pcmFile],
      { timeout: 60000, windowsHide: true, maxBuffer: 8 * 1024 * 1024 },
    );
    const pcmAll = fs.readFileSync(pcmFile);
    if (pcmAll.length < 2) throw new Error('音频解码后为空，不是有效的音频文件');

    const maxBytes = SAMPLE_RATE * 2 * MAX_SILK_SECONDS;
    const truncated = pcmAll.length > maxBytes;
    const pcm = truncated ? pcmAll.subarray(0, maxBytes) : pcmAll;
    const encoded = await loadSilkWasm().encode(new Uint8Array(pcm), SAMPLE_RATE);
    let data = Buffer.from(encoded.data);
    if (!isSilk(data)) data = Buffer.concat([Buffer.from([0x02]), Buffer.from(SILK_MARK, 'latin1'), data]);
    if (!(data.length >= 2 && data[data.length - 2] === 0xff && data[data.length - 1] === 0xff)) {
      data = Buffer.concat([data, SILK_TAIL]);
    }
    return { data, durationMs: encoded.duration, passthrough: false, truncated };
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}

/** 文件名改成 .silk（没有扩展名就追加）。 */
export function silkFileName(name: string): string {
  const base = (name || 'voice').replace(/\.[^./\\]+$/, '');
  return `${base || 'voice'}.silk`;
}
