/**
 * 消息附件本地缓存：QQ 官方给的附件链接（multimedia.nt.qq.com.cn …）带签名 rkey，过一会儿就失效，
 * 网页里直接拿原链接渲染就会裂图。所以在收到消息时（和页面发现裂图时）把图片下载到
 * `public/msg-media/<sha1>.<ext>`，附件 JSON 里回写一个 `local` 相对路径，页面优先用它。
 *
 * 只缓存图片（体积小，最常裂）；视频 / 语音 / 文件继续用官方链接，链接失效就只能看看文件名。
 * 文件名用内容 sha1：同一张图重复收到只留一份；静态出口 `/msg-media/` 只认白名单文件名。
 */
import type { BotDatabase, GreetingKind } from '../db';
import type { GreetingImageInput } from '../db/greeting';
import { historyMediaType } from '../db';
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

/** QQ 官方附件链接（rkey 签名）常见有效期约 2 小时（NapCat / QQ 社区实测），过期就会 400 invalid url。 */
export const ATTACHMENT_TTL_MINUTES = 120;
/** 自动清理媒体库外链的最小间隔：避免每条消息都做一次行数统计。 */
const AUTO_PRUNE_INTERVAL_MS = 5 * 60 * 1000;
let lastAutoPruneAt = 0;

function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

/** Date → 'YYYY-MM-DD HH:mm:ss'（本地时间，跟库里其它时间一致）。 */
export function formatLocalTime(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())} `
    + `${pad2(date.getHours())}:${pad2(date.getMinutes())}:${pad2(date.getSeconds())}`;
}

/**
 * 附件链接的「预计过期时间」：rkey 是不透明的签名，解不出准确时间，
 * 按收到消息的时间 + 2 小时估算（界面上会说明是估算）。
 * receivedAt 形如 'YYYY-MM-DD HH:mm:ss(.SSS)'（库里存的都是本地时间）；解析不了就返回空串。
 */
export function attachmentExpiresAt(receivedAt: string): string {
  const text = String(receivedAt ?? '').trim().replace(' ', 'T');
  const ms = Date.parse(text);
  if (!Number.isFinite(ms)) return '';
  return formatLocalTime(new Date(ms + ATTACHMENT_TTL_MINUTES * 60 * 1000));
}

/**
 * 把一条消息的附件都登记进图库（`kind='media'`，只记链接不下载）：
 * 不管会不会过期，收到就先入档，界面上每个显示「预计过期时间」；
 * 想留到本地时再在图库里勾选「缓存到磁盘」。
 * 返回成功登记（含已在库）的条数。
 *
 * 批量走 db.addGreetingImages（整条消息 2 次 SQL），旧桩只实现单条时退回逐条登记。
 */
export async function registerAttachmentLinks(
  db: BotDatabase,
  attachments: Array<{ url?: string; contentType?: string; filename?: string; size?: number; width?: number; height?: number }> | undefined,
  receivedAt: string,
): Promise<number> {
  if (!attachments || attachments.length === 0) return 0;
  const canBatch = typeof db.addGreetingImages === 'function';
  if (!canBatch && typeof db.addGreetingImage !== 'function') return 0;
  const expiresAt = attachmentExpiresAt(receivedAt);
  const rows: GreetingImageInput[] = [];
  for (const item of attachments) {
    const url = String(item.url ?? '').trim();
    if (!/^https?:\/\//i.test(url)) continue;
    const contentType = String(item.contentType ?? '');
    const filename = String(item.filename ?? '');
    rows.push({
      kind: 'media' as GreetingKind,
      path: url.slice(0, 500),
      width: Number(item.width ?? 0) || 0,
      height: Number(item.height ?? 0) || 0,
      bytes: Number(item.size ?? 0) || 0,
      createdBy: 'message:attach',
      mediaType: historyMediaType(contentType, filename || url),
      name: filename.slice(0, 255),
      expiresAt,
    });
  }
  if (rows.length === 0) return 0;

  let count = 0;
  if (canBatch) {
    try {
      await db.addGreetingImages(rows);
      count = rows.length;
    } catch {
      // 登记失败不影响收消息
    }
  } else {
    for (const row of rows) {
      try {
        await db.addGreetingImage(row);
        count += 1;
      } catch {
        // 登记失败不影响收消息
      }
    }
  }
  // 媒体库外链只增不删会无限膨胀：按节流触发一次保留策略清理（只删外链记录，不动本地文件）
  if (count > 0 && Date.now() - lastAutoPruneAt >= AUTO_PRUNE_INTERVAL_MS
      && typeof db.pruneMediaLinks === 'function') {
    lastAutoPruneAt = Date.now();
    await db.pruneMediaLinks().catch(() => undefined);
  }
  return count;
}

/** 把 Content-Type 变成扩展名（链接本身往往没有后缀，比如 /download?…）。 */
export function extFromContentType(contentType: string): string {
  const subtype = String(contentType ?? '').split('/')[1]?.split(';')[0]?.trim().toLowerCase() ?? '';
  if (!subtype) return '';
  const map: Record<string, string> = {
    jpeg: 'jpg', jpg: 'jpg', png: 'png', gif: 'gif', webp: 'webp', bmp: 'bmp', avif: 'avif',
    mp4: 'mp4', quicktime: 'mov', webm: 'webm', 'x-matroska': 'mkv', 'x-msvideo': 'avi',
    mpeg: 'mp3', wav: 'wav', ogg: 'ogg', m4a: 'm4a', aac: 'aac', amr: 'amr',
    pdf: 'pdf', zip: 'zip', plain: 'txt',
  };
  if (subtype.includes('.')) return subtype.replace('x-', '').replace('.', '');
  return map[subtype] ?? subtype;
}

/** 链接型附件的文件名：优先原名；没有就用 content-type 猜一个名字（至少带对后缀）。 */
export function attachmentFileName(filename: string, contentType: string): string {
  const raw = path.basename(String(filename ?? '').split(/[?#]/)[0] ?? '').trim();
  if (raw && /\.[a-z0-9]{2,5}$/i.test(raw)) return raw.slice(0, 180);
  const ext = extFromContentType(contentType);
  return `attachment${ext ? '.' + ext : ''}`;
}

/** Content-Disposition 里安全文件名：ASCII 兜底 + RFC5987 的 UTF-8 版本。 */
function dispositionHeader(disposition: string, filename: string): string {
  const ascii = filename.replace(/[^\x20-\x7e]/g, '_').replace(/["\\]/g, '_') || 'file';
  return `${disposition}; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(filename)}`;
}

export interface ProxyMediaSource {
  /** 远程地址（QQ 附件链接） */
  url?: string;
  /** 本地文件（已经缓存到磁盘的用这个） */
  filePath?: string;
  /** 下载 / 内联展示用的文件名 */
  filename?: string;
  contentType?: string;
}

/**
 * 把附件流式转发给浏览器：
 * - mode 'inline'：新窗口直接看（视频能播、图片能看），不会被 QQ 的 Content-Disposition 逼着下载；
 * - mode 'attachment'：下载，文件名用原名（带对后缀），不会再下成「download」。
 * 支持 Range（视频拖进度条）。
 */
export async function proxyMedia(
  req: import('node:http').IncomingMessage,
  res: import('node:http').ServerResponse,
  source: ProxyMediaSource,
  mode: 'inline' | 'attachment',
): Promise<void> {
  const name = attachmentFileName(String(source.filename ?? ''), String(source.contentType ?? ''));
  const rangeHeader = String(req.headers.range ?? '');

  const sendLocal = (file: string): void => {
    const ext = path.extname(file).slice(1);
    const mime = String(source.contentType || '').split(';')[0] || mediaMimeByExt(ext);
    const size = fs.statSync(file).size;
    const base: Record<string, string> = {
      'Content-Type': mime || 'application/octet-stream',
      'Content-Disposition': dispositionHeader(mode, name),
      'Accept-Ranges': 'bytes',
      'Cache-Control': 'private, max-age=600',
    };
    const range = rangeHeader.match(/^bytes=(\d*)-(\d*)$/);
    if (range && (range[1] || range[2])) {
      let start = range[1] ? Number(range[1]) : Math.max(0, size - Number(range[2]));
      let end = range[1] && range[2] ? Number(range[2]) : size - 1;
      if (!Number.isFinite(start) || start < 0) start = 0;
      if (!Number.isFinite(end) || end >= size) end = size - 1;
      if (start > end) {
        res.writeHead(416, { 'Content-Range': `bytes */${size}` });
        res.end();
        return;
      }
      res.writeHead(206, { ...base, 'Content-Range': `bytes ${start}-${end}/${size}`, 'Content-Length': String(end - start + 1) });
      fs.createReadStream(file, { start, end }).pipe(res);
      return;
    }
    res.writeHead(200, { ...base, 'Content-Length': String(size) });
    fs.createReadStream(file).pipe(res);
  };

  if (source.filePath && fs.existsSync(source.filePath)) {
    sendLocal(source.filePath);
    return;
  }

  const link = String(source.url ?? '').trim();
  if (!/^https?:\/\//i.test(link)) {
    res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ ok: false, error: '没有可用的媒体地址（链接可能已失效）' }));
    return;
  }
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 30000);
    const headers: Record<string, string> = {};
    if (rangeHeader) headers.Range = rangeHeader;
    // 不带 Referer：QQ 的 CDN 见到 Referer 会直接 400 invalid url（这也是之前图片裂图的原因）
    const upstream = await fetch(link, { headers, signal: controller.signal, redirect: 'follow' });
    clearTimeout(timer);
    const type = String(source.contentType || '').split(';')[0] || upstream.headers.get('content-type') || mediaMimeByExt(extFromContentType(String(source.contentType ?? '')));
    const outHeaders: Record<string, string> = {
      'Content-Type': type || 'application/octet-stream',
      'Content-Disposition': dispositionHeader(mode, name),
      'Accept-Ranges': 'bytes',
      'Cache-Control': 'private, max-age=600',
    };
    const length = upstream.headers.get('content-length');
    if (length) outHeaders['Content-Length'] = length;
    const contentRange = upstream.headers.get('content-range');
    if (contentRange) outHeaders['Content-Range'] = contentRange;
    if (!upstream.ok && upstream.status !== 206) {
      const text = await upstream.text().catch(() => '');
      res.writeHead(upstream.status === 400 || upstream.status === 403 ? 410 : 502, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({
        ok: false,
        error: upstream.status === 400 || upstream.status === 403
          ? '链接已过期或失效（QQ 附件链接约 2 小时过期）；过期前可在图库勾选「缓存到磁盘」'
          : `上游返回 ${upstream.status}${text ? '：' + text.slice(0, 120) : ''}`,
      }));
      return;
    }
    res.writeHead(upstream.status === 206 ? 206 : 200, outHeaders);
    if (!upstream.body) { res.end(); return; }
    const { Readable } = await import('node:stream');
    Readable.fromWeb(upstream.body as unknown as import('node:stream/web').ReadableStream).pipe(res);
  } catch (error) {
    res.writeHead(502, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ ok: false, error: '媒体转发失败：' + String((error as Error)?.message ?? error) }));
  }
}

function mediaMimeByExt(ext: string): string {
  const e = ext.toLowerCase();
  const map: Record<string, string> = {
    jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', gif: 'image/gif', webp: 'image/webp', bmp: 'image/bmp',
    mp4: 'video/mp4', m4v: 'video/mp4', mov: 'video/quicktime', webm: 'video/webm', mkv: 'video/x-matroska', avi: 'video/x-msvideo',
    mp3: 'audio/mpeg', wav: 'audio/wav', ogg: 'audio/ogg', m4a: 'audio/mp4', aac: 'audio/aac', amr: 'audio/amr', silk: 'audio/silk',
    pdf: 'application/pdf', zip: 'application/zip', txt: 'text/plain; charset=utf-8',
  };
  return map[e] ?? 'application/octet-stream';
}
