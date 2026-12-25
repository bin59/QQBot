/**
 * 轻量图片尺寸解析：只读文件头，不依赖任何三方库。
 * 支持 PNG / JPEG / GIF / WebP（含 VP8、VP8L、VP8X 三种 WebP 子格式），
 * 解析不出来就返回 null，调用方按默认比例兜底。
 *
 * QQ markdown 插图语法是 `![alt #宽 #高](url)`，两个尺寸都得给，
 * 给错了就会把图压扁，所以必须先拿到真实宽高再等比缩放。
 */

export interface ImageSize {
  width: number;
  height: number;
  /** 动图（GIF / 动画 WebP）标记，仅用于界面提示，不影响发送 */
  animated?: boolean;
  /** 识别出的格式，用于挑 Content-Type 与后缀 */
  format?: 'png' | 'jpg' | 'gif' | 'webp' | 'unknown';
}

function be16(buf: Buffer, offset: number): number {
  return buf.readUInt16BE(offset);
}

function be32(buf: Buffer, offset: number): number {
  return buf.readUInt32BE(offset);
}

function le24(buf: Buffer, offset: number): number {
  return buf[offset]! | (buf[offset + 1]! << 8) | (buf[offset + 2]! << 16);
}

function pngSize(buf: Buffer): ImageSize | null {
  // 8 字节签名 + 4 字节长度 + 'IHDR'，宽高在 16 / 20
  if (buf.length < 24) return null;
  if (buf.readUInt32BE(0) !== 0x89504e47) return null;
  return { width: be32(buf, 16), height: be32(buf, 20), format: 'png' };
}

function gifSize(buf: Buffer): ImageSize | null {
  // GIF87a / GIF89a，逻辑屏幕宽高是小端 u16
  if (buf.length < 10) return null;
  const magic = buf.toString('ascii', 0, 6);
  if (magic !== 'GIF87a' && magic !== 'GIF89a') return null;
  return { width: buf.readUInt16LE(6), height: buf.readUInt16LE(8), animated: true, format: 'gif' };
}

/** JPEG：顺着段找 SOFn（0xC0-C3 / C5-C7 / C9-CB / CD-CF），宽高在那里。 */
function jpegSize(buf: Buffer): ImageSize | null {
  if (buf.length < 4 || buf[0] !== 0xff || buf[1] !== 0xd8) return null;
  let offset = 2;
  while (offset + 9 < buf.length) {
    if (buf[offset] !== 0xff) {
      offset += 1;
      continue;
    }
    const marker = buf[offset + 1]!;
    // 填充字节
    if (marker === 0xff) {
      offset += 1;
      continue;
    }
    // 无长度的段
    if (marker === 0xd8 || marker === 0xd9 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      offset += 2;
      continue;
    }
    const length = be16(buf, offset + 2);
    if (length < 2) return null;
    const isSof = marker >= 0xc0 && marker <= 0xcf
      && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc;
    if (isSof) {
      if (offset + 9 > buf.length) return null;
      return { width: be16(buf, offset + 7), height: be16(buf, offset + 5), format: 'jpg' };
    }
    offset += 2 + length;
  }
  return null;
}

function webpSize(buf: Buffer): ImageSize | null {
  if (buf.length < 30) return null;
  if (buf.toString('ascii', 0, 4) !== 'RIFF') return null;
  if (buf.toString('ascii', 8, 12) !== 'WEBP') return null;
  const chunk = buf.toString('ascii', 12, 16);

  // 有损：'VP8 ' 关键帧，宽高在 26 / 28，低 14 位有效
  if (chunk === 'VP8 ') {
    if (buf.length < 30) return null;
    const width = buf.readUInt16LE(26) & 0x3fff;
    const height = buf.readUInt16LE(28) & 0x3fff;
    return { width, height, format: 'webp' };
  }

  // 无损：'VP8L'，14 bit / 14 bit 位打包
  if (chunk === 'VP8L') {
    if (buf.length < 25) return null;
    const b0 = buf[21]!;
    const b1 = buf[22]!;
    const b2 = buf[23]!;
    const b3 = buf[24]!;
    const width = 1 + (((b1 & 0x3f) << 8) | b0);
    const height = 1 + (((b3 & 0x0f) << 10) | (b2 << 2) | ((b1 & 0xc0) >> 6));
    return { width, height, format: 'webp' };
  }

  // 扩展：'VP8X'，画布宽高各 24 位，存的是减一后的值
  if (chunk === 'VP8X') {
    if (buf.length < 30) return null;
    const flags = buf[20]!;
    const width = 1 + le24(buf, 24);
    const height = 1 + le24(buf, 27);
    // flags 第 2 位（0x02）是动画标记
    return { width, height, animated: Boolean(flags & 0x02), format: 'webp' };
  }

  return null;
}

/** 从文件头解析尺寸；不认识就返回 null。 */
export function imageSize(buf: Buffer): ImageSize | null {
  if (!buf || buf.length < 10) return null;
  return pngSize(buf) ?? jpegSize(buf) ?? gifSize(buf) ?? webpSize(buf);
}

/**
 * markdown 插图尺寸：等比缩放到框内，不放大小图。
 * 宽度上限 600px、高度上限 800px —— 手机端卡片里 600 宽刚好铺满，
 * 竖图顶到 800 高就不会把消息撑成一屏。
 */
export function fitImageSize(
  width: number,
  height: number,
  maxWidth = 600,
  maxHeight = 800,
): { width: number; height: number } {
  const w = Math.trunc(width);
  const h = Math.trunc(height);
  if (!Number.isFinite(w) || !Number.isFinite(h) || w <= 0 || h <= 0) {
    // 拿不到真实尺寸时的兜底，宁可比例差一点也不要发不出去
    return { width: 600, height: 340 };
  }
  const scale = Math.min(maxWidth / w, maxHeight / h, 1);
  return {
    width: Math.max(1, Math.round(w * scale)),
    height: Math.max(1, Math.round(h * scale)),
  };
}

/** 按后缀 → Content-Type，静态服务与上传校验都用。 */
export const IMAGE_MIME: Record<string, string> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  gif: 'image/gif',
  webp: 'image/webp',
};

export function imageMime(ext: string): string {
  return IMAGE_MIME[ext.toLowerCase()] ?? 'application/octet-stream';
}

/** 图库不止存图片：视频 / 语音 / 常见文档的 Content-Type（静态服务用）。 */
export const MEDIA_MIME: Record<string, string> = {
  ...IMAGE_MIME,
  bmp: 'image/bmp',
  avif: 'image/avif',
  mp4: 'video/mp4',
  m4v: 'video/mp4',
  mov: 'video/quicktime',
  webm: 'video/webm',
  mkv: 'video/x-matroska',
  avi: 'video/x-msvideo',
  mp3: 'audio/mpeg',
  wav: 'audio/wav',
  ogg: 'audio/ogg',
  m4a: 'audio/mp4',
  aac: 'audio/aac',
  flac: 'audio/flac',
  amr: 'audio/amr',
  pdf: 'application/pdf',
  txt: 'text/plain; charset=utf-8',
  json: 'application/json; charset=utf-8',
  csv: 'text/csv; charset=utf-8',
  zip: 'application/zip',
};

/** 按后缀取 Content-Type，认不得的统一 application/octet-stream。 */
export function mediaMime(ext: string): string {
  return MEDIA_MIME[String(ext ?? '').toLowerCase()] ?? 'application/octet-stream';
}
