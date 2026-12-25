/**
 * 消息附件本地缓存：QQ 官方给的附件链接（multimedia.nt.qq.com.cn …）带签名 rkey，过一会儿就失效，
 * 网页里直接拿原链接渲染就会裂图。所以在收到消息时（和页面发现裂图时）把图片下载到
 * `public/msg-media/<sha1>.<ext>`，附件 JSON 里回写一个 `local` 相对路径，页面优先用它。
 *
 * 只缓存图片（体积小，最常裂）；视频 / 语音 / 文件继续用官方链接，链接失效就只能看看文件名。
 * 文件名用内容 sha1：同一张图重复收到只留一份；静态出口 `/msg-media/` 只认白名单文件名。
 */
import type { BotDatabase } from '../db';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

/** 单张图片下载上限（原图一般几百 KB，给点余量；再大就不下了） */
const MAX_IMG_BYTES = 15 * 1024 * 1024;
/** 下载超时（毫秒） */
const DOWNLOAD_TIMEOUT_MS = 20000;

/** 缓存目录：优先已存在的 public，其次 dist 同级（打包后 __dirname 在 dist/features）。 */
export function msgMediaDir(): string {
  const candidates = [
    path.resolve(process.cwd(), 'public', 'msg-media'),
    path.resolve(__dirname, '..', '..', 'public', 'msg-media'),
  ];
  const existing = candidates.find((dir) => fs.existsSync(path.dirname(dir)));
  const dir = existing ?? candidates[0]!;
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

/** 静态出口的白名单：16~40 位十六进制 sha1 + 图片后缀（只有图片进缓存）。 */
export function msgMediaFilePath(name: string): string | null {
  if (!/^[a-f0-9]{16,40}\.(png|jpg|jpeg|gif|webp|bmp|avif)$/i.test(name)) return null;
  const file = path.join(msgMediaDir(), name);
  return fs.existsSync(file) ? file : null;
}

/** content-type / 文件名 → 图片后缀；不是图片返回空串。 */
export function imageExtOf(contentType: string, filename = ''): string {
  const type = String(contentType ?? '').toLowerCase();
  if (type.startsWith('image/')) {
    const sub = type.slice('image/'.length).split(';')[0]!.trim();
    if (sub === 'jpeg' || sub === 'jpg') return 'jpg';
    if (/^(png|gif|webp|bmp|avif)$/.test(sub)) return sub;
  }
  const ext = path.extname(String(filename ?? '')).slice(1).toLowerCase();
  if (/^(png|jpe?g|gif|webp|bmp|avif)$/.test(ext)) return ext === 'jpeg' ? 'jpg' : ext;
  return '';
}

/** 附件是不是图片（给预下载用）。 */
export function isImageAttachment(item: { contentType?: string; filename?: string }): boolean {
  return imageExtOf(String(item.contentType ?? ''), String(item.filename ?? '')) !== '';
}

/** 下载一个远程图片并落盘（内容 sha1 命名），返回 `/msg-media/xxx.ext`；失败返回 null。 */
export async function cacheRemoteImage(url: string, contentType = '', filename = ''): Promise<string | null> {
  const link = String(url ?? '').trim();
  if (!/^https?:\/\//i.test(link)) return null;
  const ext = imageExtOf(contentType, filename) || 'jpg';
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), DOWNLOAD_TIMEOUT_MS);
    const response = await fetch(link, { signal: controller.signal });
    if (!response.ok || !response.body) {
      clearTimeout(timer);
      return null;
    }
    const reader = response.body.getReader();
    const chunks: Buffer[] = [];
    let total = 0;
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      const chunk = Buffer.from(value);
      total += chunk.length;
      if (total > MAX_IMG_BYTES) {
        clearTimeout(timer);
        void reader.cancel().catch(() => undefined);
        return null;
      }
      chunks.push(chunk);
    }
    clearTimeout(timer);
    if (total <= 0) return null;
    const buffer = Buffer.concat(chunks);
    const name = `${createHash('sha1').update(buffer).digest('hex')}.${ext}`;
    const file = path.join(msgMediaDir(), name);
    if (!fs.existsSync(file)) fs.writeFileSync(file, buffer);
    return `/msg-media/${name}`;
  } catch {
    return null;
  }
}

interface CachedAttachment {
  url?: string;
  contentType?: string;
  filename?: string;
  size?: number;
  width?: number;
  height?: number;
  voiceWav?: string;
  asr?: string;
  /** 本地缓存相对路径（/msg-media/xxx.jpg）；已缓存才有 */
  local?: string;
  [key: string]: unknown;
}

/** 把一条消息的 attachments JSON 解析成数组（坏 JSON 给空数组）。 */
export function parseAttachmentsJson(json: string): CachedAttachment[] {
  try {
    const list = JSON.parse(String(json ?? '') || '[]');
    return Array.isArray(list) ? (list as CachedAttachment[]) : [];
  } catch {
    return [];
  }
}

/**
 * 确保某条消息的第 index 个附件（图片）已有本地缓存：
 * 有 `local` 且文件在 → 直接用；否则下载 → 存盘 → 回写 attachments JSON 的 `local`。
 * 返回本地路径（/msg-media/…）或 null（不是图片 / 下载失败）。
 */
export async function ensureAttachmentLocal(
  db: BotDatabase,
  messageId: string,
  index: number,
): Promise<string | null> {
  const id = String(messageId ?? '').trim();
  if (!id) return null;
  const json = await (db.getMessageAttachments ? db.getMessageAttachments(id) : Promise.resolve(''));
  const list = parseAttachmentsJson(json);
  const item = list[index];
  if (!item) return null;
  if (item.local && msgMediaFilePath(path.basename(String(item.local)))) return String(item.local);
  if (!isImageAttachment(item)) return null;
  const local = await cacheRemoteImage(String(item.url ?? ''), String(item.contentType ?? ''), String(item.filename ?? ''));
  if (!local) return null;
  item.local = local;
  // 只改写这一条：其它附件原样保留
  if (typeof db.updateMessageAttachments === 'function') {
    await db.updateMessageAttachments(id, JSON.stringify(list).slice(0, 60000));
  }
  return local;
}

/** 收到消息后预下载：把这条消息里还没本地缓存的图片存下来（失败静默）。 */
export async function prefetchMessageAttachments(db: BotDatabase, messageId: string): Promise<number> {
  const id = String(messageId ?? '').trim();
  if (!id) return 0;
  const json = await (db.getMessageAttachments ? db.getMessageAttachments(id) : Promise.resolve(''));
  const list = parseAttachmentsJson(json);
  let added = 0;
  for (let i = 0; i < list.length; i += 1) {
    const item = list[i]!;
    if (!item.url || !isImageAttachment(item)) continue;
    if (item.local && msgMediaFilePath(path.basename(String(item.local)))) continue;
    const local = await ensureAttachmentLocal(db, id, i);
    if (local) added += 1;
  }
  return added;
}