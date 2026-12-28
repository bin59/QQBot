import fs from 'node:fs';
import path from 'node:path';
import type { OutgoingMessage } from './types';

/** 官方 base64 直传(file_data)上限 5MB；更大的文件请改用公网 URL。 */
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
/** 语义别名：图片和视频共用同一个直传上限。 */
export const MAX_MEDIA_BYTES = MAX_IMAGE_BYTES;

/** 官方 file_type：1 图片、2 视频、3 语音、4 文件。 */
export const FILE_TYPE_IMAGE = 1;
export const FILE_TYPE_VIDEO = 2;
export const FILE_TYPE_AUDIO = 3;
export const FILE_TYPE_FILE = 4;

const IMAGE_EXT = new Set(['.png', '.jpg', '.jpeg', '.gif', '.webp', '.bmp', '.avif', '.tiff', '.tif']);
const VIDEO_EXT = new Set(['.mp4', '.mov', '.m4v', '.webm', '.mkv', '.avi', '.flv', '.wmv', '.mpeg', '.mpg', '.3gp']);
const AUDIO_EXT = new Set(['.silk', '.mp3', '.wav', '.ogg', '.m4a', '.aac', '.flac', '.amr']);

/** 官方 file_type：1 图片 / 2 视频 / 3 语音 / 4 文件。 */
export type MediaKind = 'image' | 'video' | 'audio' | 'file';

export interface ImageSource {
  kind: 'url' | 'base64' | 'path';
  value: string;
  fileName?: string;
}

export interface PreparedImage {
  base64?: string;
  url?: string;
  fileName: string;
  mediaKind: MediaKind;
  fileType: number;
}

/** 按扩展名判断媒体类型；判断不了用 fallback（默认图片，兼容旧行为）。 */
export function mediaKindOf(input: string, fallback: MediaKind = 'image'): MediaKind {
  const clean = input.split(/[?#]/)[0] ?? input;
  const ext = path.extname(clean).toLowerCase();
  if (VIDEO_EXT.has(ext)) return 'video';
  if (AUDIO_EXT.has(ext)) return 'audio';
  if (IMAGE_EXT.has(ext)) return 'image';
  return fallback;
}

export function fileTypeOf(kind: MediaKind): number {
  switch (kind) {
    case 'video': return FILE_TYPE_VIDEO;
    case 'audio': return FILE_TYPE_AUDIO;
    case 'file': return FILE_TYPE_FILE;
    default: return FILE_TYPE_IMAGE;
  }
}

/** 判断输入是公网 URL、base64 数据还是本地路径。 */
export function detectImageSource(input: string): ImageSource {
  const value = input.trim();
  if (/^https?:\/\//i.test(value)) return { kind: 'url', value };
  if (/^data:[a-z0-9.+-]+\/[a-z0-9.+-]+;base64,/i.test(value) || isBase64Like(value)) {
    const base64 = value.replace(/^data:[a-z0-9.+-]+\/[a-z0-9.+-]+;base64,/i, '').replace(/\s/g, '');
    return { kind: 'base64', value: base64 };
  }
  return { kind: 'path', value };
}

function isBase64Like(value: string): boolean {
  // 无空格、仅 base64 字符，且足够长或带标准填充/4 的倍数，才当作 base64；否则按路径处理
  const compact = value.replace(/\s/g, '');
  if (compact.length < 40 || !/^[A-Za-z0-9+/]+={0,2}$/.test(compact)) return false;
  return compact.endsWith('=') || compact.length % 4 === 0;
}

/** 读取并校验本地媒体，返回 base64（不含 data: 前缀）。declared='file' 时允许任意扩展名。 */
export function prepareLocalMedia(inputPath: string, declared?: MediaKind): PreparedImage {
  const filePath = path.resolve(inputPath);
  if (!fs.existsSync(filePath)) throw new Error(`媒体文件不存在: ${filePath}`);
  if (!fs.statSync(filePath).isFile()) throw new Error(`不是文件: ${filePath}`);
  const ext = path.extname(filePath).toLowerCase();
  const kind: MediaKind = declared ?? mediaKindOf(filePath, IMAGE_EXT.has(ext) || !ext ? 'image' : 'file');
  if (!declared && kind !== 'image' && kind !== 'video' && kind !== 'audio') {
    throw new Error(`不支持的文件类型: ${ext || '(无扩展名)'}，图片支持 ${[...IMAGE_EXT].join('/')}，视频支持 ${[...VIDEO_EXT].join('/')}，语音支持 ${[...AUDIO_EXT].join('/')}`);
  }
  const buffer = fs.readFileSync(filePath);
  if (buffer.length === 0) throw new Error('媒体文件为空');
  if (buffer.length > MAX_MEDIA_BYTES) {
    throw new Error(
      `文件 ${(buffer.length / 1024 / 1024).toFixed(1)}MB 超过 ${Math.round(MAX_MEDIA_BYTES / 1024 / 1024)}MB 直传上限，请压缩或改用公网 URL`,
    );
  }
  return {
    base64: buffer.toString('base64'),
    fileName: path.basename(filePath),
    mediaKind: kind,
    fileType: fileTypeOf(kind),
  };
}

/** 旧名保留：等价于 prepareLocalMedia，行为已扩展到图片 + 视频。 */
export const prepareLocalImage = prepareLocalMedia;

/** 从 base64 魔数推断文件名（含视频），推断不出按 png。 */
export function fileNameFromBase64(base64: string): string {
  const head = base64.slice(0, 64);
  const buffer = Buffer.from(head.slice(0, Math.floor(head.length / 4) * 4), 'base64');
  const ascii = (start: number, end: number): string => buffer.toString('ascii', start, end);

  if (buffer.length >= 12 && ascii(4, 8) === 'ftyp') {
    const brand = ascii(8, 12).trim();
    // avif/heic 也用 ftyp 容器，别当成 mp4 发成视频
    if (/^(avif|avis|heic|heix|heim|heis|mif1|msf1)$/.test(brand)) return 'image.avif';
    return brand.startsWith('qt') ? 'video.mov' : 'video.mp4';
  }
  if (buffer[0] === 0x1a && buffer[1] === 0x45 && buffer[2] === 0xdf && buffer[3] === 0xa3) return 'video.webm';
  if (ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'AVI ') return 'video.avi';
  if (ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WAVE') return 'audio.wav';
  if (ascii(0, 4) === 'OggS') return 'audio.ogg';
  if (ascii(0, 3) === 'ID3' || (buffer[0] === 0xff && (buffer[1] & 0xe0) === 0xe0)) return 'audio.mp3';
  if (ascii(0, 10) === '\x02#!SILK_V3') return 'audio.silk';

  if (head.startsWith('/9j/')) return 'image.jpg';
  if (head.startsWith('iVBOR')) return 'image.png';
  if (head.startsWith('R0lGOD')) return 'image.gif';
  if (head.startsWith('UklGR')) return 'image.webp';
  if (head.startsWith('Qk')) return 'image.bmp';
  return 'image.png';
}

/** base64 对应的媒体类型：按文件名推断。 */
export function mediaKindFromBase64(base64: string): MediaKind {
  const name = fileNameFromBase64(base64);
  if (name.startsWith('video.')) return 'video';
  if (name.startsWith('audio.')) return 'audio';
  return 'image';
}

/** 用 file_info 构造 msg_type=7 富媒体消息，可附带被动回复字段。 */
export function buildMediaMessage(
  fileInfo: string,
  reply?: { msgId?: string; eventId?: string; msgSeq?: number },
): OutgoingMessage {
  if (!fileInfo) throw new Error('file_info 为空，媒体上传可能失败');
  const message: OutgoingMessage = { msg_type: 7, media: { file_info: fileInfo } };
  if (reply?.msgId) message.msg_id = reply.msgId;
  if (reply?.eventId) message.event_id = reply.eventId;
  if (reply?.msgSeq !== undefined) message.msg_seq = reply.msgSeq;
  return message;
}

/** 旧名保留：图片与视频的消息结构相同。 */
export const buildImageMessage = buildMediaMessage;
