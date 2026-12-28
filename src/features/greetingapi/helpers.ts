/**
 * 网页后台的图库接口：列表 / 上传 / 外链添加 / 启停 / 改用途 / 删除 / 用量清零 / 媒体基址 / 批量压缩。
 *
 * 都挂在 `/api/greeting...` 下，由 http.ts 拦截后交给这里。
 *
 * 三条硬规矩：
 * 1. 后缀不听客户端的，按真实文件头识别（webp/jpg/png/gif），防止传个 .webp 实际是别的；
 * 2. 文件名用内容 sha1，同一张图重复上传只留一份，DB 里也按 path 去重；
 * 3. 超过 500KB 的图一律先压（webp / 动图缩宽），QQ 服务器要来下载，图越小群里出图越快。
 */
import type { QQBot } from '../../bot';
import type { Logger } from '../../logger';
import type { BotDatabase, GreetingImageRow, GreetingKind } from '../../db';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { imageSize } from '../../imageSize';

import { COMPRESS_LIMIT_BYTES, formatBytes } from '../../imagecompress';
import { resolveMediaUrl } from '../greeting';
import { isOfficialMaterialUrl } from '../../materials';

export interface GreetingApiInput {
  method: string;
  pathname: string;
  query: URLSearchParams;
  body: Record<string, unknown>;
  bot: QQBot;
  db: BotDatabase;
  log: Logger;
}

export interface GreetingApiResult {
  status: number;
  data: unknown;
}

const KINDS: GreetingKind[] = ['morning', 'night', 'both', 'media'];
export const MAX_UPLOAD_BYTES = 8 * 1024 * 1024;
/** 视频 / 语音 / 文件可以更大一些（图片仍走 8MB + 压缩） */
export const MAX_MEDIA_UPLOAD_BYTES = 32 * 1024 * 1024;
export const MEDIA_LABELS: Record<string, string> = { image: '图片', video: '视频', audio: '语音', file: '文件' };
export const FALLBACK_EXT: Record<string, string> = { png: 'png', jpg: 'jpg', gif: 'gif', webp: 'webp' };

export function ok(data: Record<string, unknown>): GreetingApiResult {
  return { status: 200, data: { ok: true, ...data } };
}

export function fail(status: number, error: string): GreetingApiResult {
  return { status, data: { ok: false, error } };
}

export function asKind(value: unknown, fallback: GreetingKind = 'both'): GreetingKind {
  const text = String(value ?? '').trim().toLowerCase();
  return (KINDS as string[]).includes(text) ? (text as GreetingKind) : fallback;
}

/** 上传目录：优先已存在的 public，其次 dist 同级（打包后 __dirname 在 dist/）。 */
export function greetingDir(): string {
  const candidates = [
    path.resolve(process.cwd(), 'public', 'greetings'),
    path.resolve(__dirname, '..', '..', 'public', 'greetings'),
  ];
  const existing = candidates.find((dir) => fs.existsSync(path.dirname(dir)));
  const dir = existing ?? candidates[0]!;
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

/** 去掉 data: 前缀，返回纯 base64 与原始字节数。 */
export function decodeBase64(raw: unknown, maxBytes = MAX_UPLOAD_BYTES): { base64: string; bytes: number } | null {
  const text = String(raw ?? '').trim();
  if (!text) return null;
  const pure = text.replace(/^data:[^;]+;base64,/i, '').replace(/\s+/g, '');
  if (!/^[A-Za-z0-9+/=]+$/.test(pure)) return null;
  const bytes = Buffer.byteLength(pure, 'base64');
  if (bytes <= 0 || bytes > maxBytes) return null;
  return { base64: pure, bytes };
}

/** 落盘 + 入库：文件名取内容 sha1，同图只留一份。 */
export async function storeImage(
  db: BotDatabase,
  buffer: Buffer,
  kind: GreetingKind,
  createdBy: string,
): Promise<GreetingImageRow | null> {
  const size = imageSize(buffer);
  if (!size || !size.format) return null;
  const ext = FALLBACK_EXT[size.format] ?? 'png';
  const digest = createHash('sha1').update(buffer).digest('hex').slice(0, 16);
  const fileName = `${digest}.${ext}`;
  const file = path.join(greetingDir(), fileName);
  if (!fs.existsSync(file)) fs.writeFileSync(file, buffer);
  return db.addGreetingImage({
    kind,
    path: `/greetings/${fileName}`,
    width: size.width,
    height: size.height,
    bytes: buffer.length,
    createdBy,
  });
}

/** 非图片媒体（视频 / 语音 / 文件）落盘 + 入库：文件名取内容 sha1 + 原后缀，不压缩。 */
export async function storeMediaFile(
  db: BotDatabase,
  buffer: Buffer,
  input: { kind: GreetingKind; createdBy: string; mediaType: string; name: string },
): Promise<GreetingImageRow | null> {
  const mediaType = input.mediaType === 'video' || input.mediaType === 'audio' ? input.mediaType : 'file';
  const rawExt = /\.([A-Za-z0-9]{2,5})$/.exec(String(input.name ?? '').split(/[?#]/)[0] ?? '');
  const ext = (rawExt ? rawExt[1] : (mediaType === 'video' ? 'mp4' : mediaType === 'audio' ? 'mp3' : 'bin')).toLowerCase();
  const digest = createHash('sha1').update(buffer).digest('hex').slice(0, 16);
  const fileName = `${digest}.${ext}`;
  const file = path.join(greetingDir(), fileName);
  if (!fs.existsSync(file)) fs.writeFileSync(file, buffer);
  return db.addGreetingImage({
    kind: input.kind,
    path: `/greetings/${fileName}`,
    width: 0,
    height: 0,
    bytes: buffer.length,
    createdBy: input.createdBy,
    mediaType,
    name: String(input.name ?? '').slice(0, 255),
  });
}

/** 外链探测尺寸：只读前 64KB，失败就返回 0（发送时按默认比例）。 */
export async function probeRemote(url: string): Promise<{ width: number; height: number; bytes: number } | null> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6000);
    const response = await fetch(url, { signal: controller.signal });
    clearTimeout(timer);
    if (!response.ok || !response.body) return null;
    const reader = response.body.getReader();
    let buffer = Buffer.alloc(0);
    while (buffer.length < 64 * 1024) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer = Buffer.concat([buffer, Buffer.from(value)]);
    }
    void reader.cancel().catch(() => undefined);
    const size = imageSize(buffer);
    if (!size) return null;
    return { width: size.width, height: size.height, bytes: Number(response.headers.get('content-length') ?? 0) || 0 };
  } catch {
    return null;
  }
}

/** 把外链整个下载下来（上限 8MB），失败返回 null —— 失败就退回「只存外链」。 */
export async function downloadRemote(url: string, limit = MAX_UPLOAD_BYTES): Promise<Buffer | null> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 20000);
    const response = await fetch(url, { signal: controller.signal });
    if (!response.ok || !response.body) {
      clearTimeout(timer);
      return null;
    }
    const reader = response.body.getReader();
    const chunks: Buffer[] = [];
    let total = 0;
    while (total <= limit) {
      const { value, done } = await reader.read();
      if (done) break;
      const chunk = Buffer.from(value);
      chunks.push(chunk);
      total += chunk.length;
    }
    clearTimeout(timer);
    void reader.cancel().catch(() => undefined);
    if (total > limit) return null;
    return Buffer.concat(chunks);
  } catch {
    return null;
  }
}

/** 官方素材的临时预览链接（短时效，仅内存缓存 10 分钟，绝不落库）。 */
const officialPreviewCache = new Map<string, { previewUrl: string; expiresAt: number }>();

export function rememberOfficialPreview(url: string, previewUrl: string): void {
  if (!url || !previewUrl) return;
  officialPreviewCache.set(url, { previewUrl, expiresAt: Date.now() + 10 * 60_000 });
  if (officialPreviewCache.size > 300) {
    for (const [key, value] of officialPreviewCache) if (value.expiresAt < Date.now()) officialPreviewCache.delete(key);
  }
}

export function officialPreviewOf(url: string): string {
  const hit = officialPreviewCache.get(url);
  if (!hit || hit.expiresAt < Date.now()) return '';
  return hit.previewUrl;
}

export function clearOfficialPreviews(): void {
  officialPreviewCache.clear();
}

export function publicView(row: GreetingImageRow, base: string): Record<string, unknown> {
  const url = resolveMediaUrl(row.path, base);
  const isOfficial = isOfficialMaterialUrl(row.path);
  const isLocal = String(row.path || '').startsWith('/greetings/');
  const expiresAt = String(row.expiresAt || '');
  const expired = Boolean(expiresAt) && Date.parse(expiresAt.replace(' ', 'T')) < Date.now();
  return {
    ...row,
    url,
    /** 链接型（只记链接、还没缓存到磁盘） vs 本地文件 */
    isLink: !isLocal,
    isLocal,
    isOfficial,
    /** 官方素材临时预览地址（仅内存、短时效），前端展示缩略图用 */
    previewUrl: isOfficial ? officialPreviewOf(row.path) : '',
    expiresAt,
    /** 按估算的过期时间算，已过就是 true（过期后 QQ 链接会打不开，得在过期前缓存到磁盘） */
    linkExpired: expired,
    sizeText: formatBytes(row.bytes),
    /** 超过 500KB 的在界面上标个黄标，方便点「压缩大图」 */
    oversized: row.bytes > COMPRESS_LIMIT_BYTES,
    /** 相对路径 + 没配基址 = 前端要显示「发不出去」的警告 */
    warning: url ? '' : (String(row.mediaType || 'image') === 'image' ? '还没配媒体基址，这张图发不出去' : '还没配媒体基址，这个媒体的链接发不出去'),
    mediaType: String(row.mediaType || 'image'),
    mediaLabel: MEDIA_LABELS[String(row.mediaType || 'image')] || '图片',
  };
}

/** 自动清除设置（老库 / 测试桩没有 getGalleryAutoPrune 时给默认值）。 */
export async function readAutoPrune(db: BotDatabase): Promise<{ enabled: boolean; intervalMin: number; lastAt: string; lastDeleted: number }> {
  if (typeof db.getGalleryAutoPrune === 'function') return db.getGalleryAutoPrune();
  return { enabled: true, intervalMin: 30, lastAt: '', lastDeleted: 0 };
}



