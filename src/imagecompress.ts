/**
 * 配图瘦身：超过 500KB 的图自动压到 500KB 以内。
 *
 * 为什么要有这一步：QQ 的 markdown 插图是「腾讯服务器自己去下载这个 URL」，
 * 图越大，群里转圈越久，流量也白烧。1.6MB 的相机原图压成 webp 只要 50KB 左右，
 * 手机上看不出区别。
 *
 * 实现走本机 ffmpeg（libwebp / libwebp_anim / gif），零 npm 依赖：
 * - 静态图 → webp（保留 alpha，png 透明背景不会变黑），一档一档往下试：
 *   先缩到 1600 宽 q82，不够小再 1280 q78 / 1080 q72 / 900 q66 / 720 q60 / 600 q55；
 * - 动图 gif → 还是 gif，只按宽度 640→280 往下缩，重新编码会掉帧所以不换格式；
 * - 动图 webp → webp_anim，同宽度阶梯 + q70。
 *
 * 找不到 ffmpeg 不算错：原样返回，上传照常，只在界面上提示一句。
 * 想指定二进制就设环境变量 FFMPEG_PATH。
 */
import { execFile, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { imageSize } from './imageSize';

/** 默认阈值：500KB，超了就压。 */
export const COMPRESS_LIMIT_BYTES = 500 * 1024;

export type ImageFormat = 'png' | 'jpg' | 'gif' | 'webp';

export interface CompressResult {
  /** 处理后的字节；没压就是原 buffer */
  buffer: Buffer;
  /** 处理后的真实格式（压过的大概率是 webp） */
  format: ImageFormat;
  width: number;
  height: number;
  bytes: number;
  originalBytes: number;
  /** 真的变小了才是 true */
  compressed: boolean;
  /** 给界面看的一句人话 */
  note: string;
}

/** 1536 → 1.5KB / 1608134 → 1.53MB */
export function formatBytes(bytes: number): string {
  const n = Number(bytes) || 0;
  if (n <= 0) return '0B';
  if (n < 1024) return `${n}B`;
  if (n < 1024 * 1024) {
    const kb = n / 1024;
    return `${kb < 10 ? kb.toFixed(1) : Math.round(kb)}KB`;
  }
  return `${(n / 1024 / 1024).toFixed(2)}MB`;
}

let ffmpegCache: string | null | undefined;

function probe(bin: string): boolean {
  try {
    const result = spawnSync(bin, ['-version'], { timeout: 8000, windowsHide: true, stdio: 'ignore' });
    return result.status === 0;
  } catch {
    return false;
  }
}

/**
 * 找 ffmpeg：环境变量 → PATH → 常见安装位置。
 * 结果缓存，别每次上传都 spawn 一遍。
 */
export function findFfmpeg(): string | null {
  if (ffmpegCache !== undefined) return ffmpegCache;
  const win = process.platform === 'win32';
  const env = [process.env.FFMPEG_PATH, process.env.FFMPEG_BIN]
    .map((item) => String(item ?? '').trim())
    .filter(Boolean);
  const fixed = [
    path.join(os.homedir(), 'ffmpeg', 'bin', win ? 'ffmpeg.exe' : 'ffmpeg'),
    win ? 'C:\\ffmpeg\\bin\\ffmpeg.exe' : '/usr/local/bin/ffmpeg',
    win ? 'C:\\Program Files\\ffmpeg\\bin\\ffmpeg.exe' : '/usr/bin/ffmpeg',
  ];
  for (const bin of [...env, 'ffmpeg', ...fixed]) {
    if (bin !== 'ffmpeg' && !fs.existsSync(bin)) continue;
    if (probe(bin)) {
      ffmpegCache = bin;
      return bin;
    }
  }
  ffmpegCache = null;
  return null;
}

export function ffmpegAvailable(): boolean {
  return findFfmpeg() !== null;
}

type EncodeMode = 'webp' | 'webp-anim' | 'gif';

interface Attempt {
  width: number;
  quality?: number;
  mode: EncodeMode;
}

/** 逐档往下试的阶梯：越靠后越小越糊，先试好的。 */
function planSteps(animated: boolean, format: ImageFormat): Attempt[] {
  if (animated && format === 'gif') {
    return [640, 560, 480, 420, 360, 320, 280].map((width) => ({ width, mode: 'gif' as EncodeMode }));
  }
  if (animated) {
    return [640, 520, 440, 360, 300].map((width) => ({ width, quality: 70, mode: 'webp-anim' as EncodeMode }));
  }
  return [
    { width: 1600, quality: 82 },
    { width: 1280, quality: 78 },
    { width: 1080, quality: 72 },
    { width: 900, quality: 66 },
    { width: 720, quality: 60 },
    { width: 600, quality: 55 },
  ].map((step) => ({ ...step, mode: 'webp' as EncodeMode }));
}

function encodeArgs(input: string, output: string, step: Attempt): string[] {
  // 注意 `min(1280\,iw)` 里的反斜杠：execFile 不过 shell，逗号得自己转义，
  // 否则 ffmpeg 的 filter 解析器会把 iw 当成下一个滤镜。
  const args = [
    '-hide_banner', '-loglevel', 'error', '-nostdin', '-y',
    '-i', input,
    '-vf', `scale=min(${step.width}\\,iw):-1:flags=lanczos`,
  ];
  if (step.mode === 'webp') {
    args.push('-c:v', 'libwebp', '-quality', String(step.quality ?? 80), '-compression_level', '5', '-frames:v', '1', '-f', 'webp');
  } else if (step.mode === 'webp-anim') {
    args.push('-c:v', 'libwebp_anim', '-quality', String(step.quality ?? 70), '-loop', '0', '-f', 'webp');
  } else {
    args.push('-f', 'gif');
  }
  args.push(output);
  return args;
}

function runEncode(ffmpeg: string, input: string, output: string, step: Attempt): Promise<boolean> {
  return new Promise((resolve) => {
    execFile(ffmpeg, encodeArgs(input, output, step), { timeout: 60000, windowsHide: true, maxBuffer: 8 * 1024 * 1024 }, (error) => {
      if (error) {
        resolve(false);
        return;
      }
      try {
        resolve(fs.existsSync(output) && fs.statSync(output).size > 0);
      } catch {
        resolve(false);
      }
    });
  });
}

export interface CompressOptions {
  limitBytes?: number;
  /** 测试用：显式传 null 表示「当作没有 ffmpeg」 */
  ffmpeg?: string | null;
}

/**
 * 压一张图。不超阈值 / 认不出格式 / 没 ffmpeg / 压完没变小，都原样返回，绝不丢图。
 */
export async function compressImage(input: Buffer, options: CompressOptions = {}): Promise<CompressResult> {
  const limit = options.limitBytes && options.limitBytes > 0 ? options.limitBytes : COMPRESS_LIMIT_BYTES;
  const size = imageSize(input);
  const originalBytes = input.length;
  const fallback: CompressResult = {
    buffer: input,
    format: 'png',
    width: 0,
    height: 0,
    bytes: originalBytes,
    originalBytes,
    compressed: false,
    note: '',
  };
  if (!size || !size.format || size.format === 'unknown') {
    return { ...fallback, note: '认不出这张图，原样保留' };
  }
  const format = size.format as ImageFormat;
  const base: CompressResult = { ...fallback, format, width: size.width, height: size.height };
  if (originalBytes <= limit) {
    return { ...base, note: `没超 ${formatBytes(limit)}，不用压` };
  }
  const ffmpeg = options.ffmpeg === undefined ? findFfmpeg() : options.ffmpeg;
  if (!ffmpeg) {
    return { ...base, note: '本机没找到 ffmpeg，大图暂时压不了（装好或配 FFMPEG_PATH 后自动生效）' };
  }

  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'qqbot-img-'));
  const inputFile = path.join(dir, `in.${format}`);
  let best: { buffer: Buffer; format: ImageFormat } | null = null;
  try {
    fs.writeFileSync(inputFile, input);
    const steps = planSteps(Boolean(size.animated), format);
    for (let i = 0; i < steps.length; i += 1) {
      const step = steps[i]!;
      const outFormat: ImageFormat = step.mode === 'gif' ? 'gif' : 'webp';
      const outputFile = path.join(dir, `out-${i}.${outFormat}`);
      const done = await runEncode(ffmpeg, inputFile, outputFile, step);
      if (!done) continue;
      const buffer = fs.readFileSync(outputFile);
      if (buffer.length >= originalBytes) continue;
      if (!best || buffer.length < best.buffer.length) best = { buffer, format: outFormat };
      if (buffer.length <= limit) break;
    }
  } finally {
    try { fs.rmSync(dir, { recursive: true, force: true }); } catch { /* 临时目录清不掉不影响结果 */ }
  }

  if (!best) return { ...base, note: '试了几档都压不小，保留原图' };

  const outSize = imageSize(best.buffer);
  const result: CompressResult = {
    buffer: best.buffer,
    format: best.format,
    width: outSize?.width ?? base.width,
    height: outSize?.height ?? base.height,
    bytes: best.buffer.length,
    originalBytes,
    compressed: true,
    note: `${formatBytes(originalBytes)} → ${formatBytes(best.buffer.length)}（${best.format}）`,
  };
  if (result.bytes > limit) result.note += `，仍超 ${formatBytes(limit)}`;
  return result;
}
