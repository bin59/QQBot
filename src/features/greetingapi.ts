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
import type { QQBot } from '../bot';
import type { Logger } from '../logger';
import type { BotDatabase, GreetingImageRow, GreetingKind } from '../db';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { imageSize } from '../imageSize';
import { COMPRESS_LIMIT_BYTES, compressImage, ffmpegAvailable, formatBytes } from '../imagecompress';
import { MEDIA_BASE_SETTING, getMediaBase, resolveMediaUrl, setMediaBase } from './greeting';

export interface GreetingApiInput {
  method: string;
  pathname: string;
  query: URLSearchParams;
  body: Record<string, any>;
  bot: QQBot;
  db: BotDatabase;
  log: Logger;
}

export interface GreetingApiResult {
  status: number;
  data: unknown;
}

const KINDS: GreetingKind[] = ['morning', 'night', 'both'];
const MAX_UPLOAD_BYTES = 8 * 1024 * 1024;
const FALLBACK_EXT: Record<string, string> = { png: 'png', jpg: 'jpg', gif: 'gif', webp: 'webp' };

function ok(data: Record<string, unknown>): GreetingApiResult {
  return { status: 200, data: { ok: true, ...data } };
}

function fail(status: number, error: string): GreetingApiResult {
  return { status, data: { ok: false, error } };
}

function asKind(value: unknown, fallback: GreetingKind = 'both'): GreetingKind {
  const text = String(value ?? '').trim().toLowerCase();
  return (KINDS as string[]).includes(text) ? (text as GreetingKind) : fallback;
}

/** 上传目录：优先已存在的 public，其次 dist 同级（打包后 __dirname 在 dist/）。 */
function greetingDir(): string {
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
function decodeBase64(raw: unknown): { base64: string; bytes: number } | null {
  const text = String(raw ?? '').trim();
  if (!text) return null;
  const pure = text.replace(/^data:[^;]+;base64,/i, '').replace(/\s+/g, '');
  if (!/^[A-Za-z0-9+/=]+$/.test(pure)) return null;
  const bytes = Buffer.byteLength(pure, 'base64');
  if (bytes <= 0 || bytes > MAX_UPLOAD_BYTES) return null;
  return { base64: pure, bytes };
}

/** 落盘 + 入库：文件名取内容 sha1，同图只留一份。 */
async function storeImage(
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

/** 外链探测尺寸：只读前 64KB，失败就返回 0（发送时按默认比例）。 */
async function probeRemote(url: string): Promise<{ width: number; height: number; bytes: number } | null> {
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
async function downloadRemote(url: string): Promise<Buffer | null> {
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
    while (total <= MAX_UPLOAD_BYTES) {
      const { value, done } = await reader.read();
      if (done) break;
      const chunk = Buffer.from(value);
      chunks.push(chunk);
      total += chunk.length;
    }
    clearTimeout(timer);
    void reader.cancel().catch(() => undefined);
    if (total > MAX_UPLOAD_BYTES) return null;
    return Buffer.concat(chunks);
  } catch {
    return null;
  }
}

function publicView(row: GreetingImageRow, base: string): Record<string, unknown> {
  const url = resolveMediaUrl(row.path, base);
  return {
    ...row,
    url,
    sizeText: formatBytes(row.bytes),
    /** 超过 500KB 的在界面上标个黄标，方便点「压缩大图」 */
    oversized: row.bytes > COMPRESS_LIMIT_BYTES,
    /** 相对路径 + 没配基址 = 前端要显示「发不出去」的警告 */
    warning: url ? '' : '还没配媒体基址，这张图发不出去',
  };
}

export async function handleGreetingApi(input: GreetingApiInput): Promise<GreetingApiResult | null> {
  const { method, pathname, body, db } = input;
  const base = await getMediaBase(db);

  if (method === 'GET' && pathname === '/api/greeting/list') {
    const kindParam = input.query.get('kind');
    // 选「早安」时顺带把「通用」也列出来，因为发送时两者都会用到
    const filter = kindParam ? asKind(kindParam, 'both') : '';
    const images = await db.listGreetingImages(filter, 500);
    const stats = await db.greetingImageStats();
    const totalBytes = images.reduce((sum, row) => sum + (row.bytes || 0), 0);
    return ok({
      images: images.map((row) => publicView(row, base)),
      stats,
      mediaBase: base,
      configKey: MEDIA_BASE_SETTING,
      maxUploadBytes: MAX_UPLOAD_BYTES,
      compressLimit: COMPRESS_LIMIT_BYTES,
      compressLimitText: formatBytes(COMPRESS_LIMIT_BYTES),
      ffmpeg: ffmpegAvailable(),
      totalBytes,
      totalBytesText: formatBytes(totalBytes),
      oversizedCount: images.filter((row) => row.bytes > COMPRESS_LIMIT_BYTES).length,
    });
  }

  if (method === 'GET' && pathname === '/api/greeting/history') {
    // 图库「历史资源」：消息记录里收到过的图片附件（官方 url），可一键导入图库
    const limitRaw = Number(input.query.get('limit') ?? 60);
    const limit = Number.isFinite(limitRaw) && limitRaw > 0 ? Math.min(500, Math.trunc(limitRaw)) : 60;
    let items: Awaited<ReturnType<BotDatabase['listHistoryImageAttachments']>> = [];
    try {
      items = typeof db.listHistoryImageAttachments === 'function'
        ? await db.listHistoryImageAttachments(limit)
        : [];
    } catch (error) {
      input.log.warn('历史图片读取失败', { error: String(error) });
    }
    const gallery = await db.listGreetingImages('', 2000);
    const known = new Set(gallery.map((row) => row.path));
    return ok({
      items: items.map((item) => ({
        ...item,
        sizeText: formatBytes(item.size),
        /** 外链型图库图如果就是这个 url，算已在图库 */
        inGallery: known.has(item.url),
      })),
      total: items.length,
      limit,
    });
  }

  if (method === 'POST' && pathname === '/api/greeting/upload') {
    const kind = asKind(body.kind, 'both');
    const decoded = decodeBase64(body.data);
    if (!decoded) {
      return fail(400, `图片数据不合法，或超过 ${Math.round(MAX_UPLOAD_BYTES / 1024 / 1024)}MB`);
    }
    const raw = Buffer.from(decoded.base64, 'base64');
    if (!imageSize(raw)) {
      return fail(400, '认不出这张图，支持 jpg / png / webp / gif');
    }
    // 超过 500KB 先压，再落盘 —— 文件名是压缩后的内容 sha1，同一张原图重复传也不会留两份
    const packed = await compressImage(raw);
    const row = await storeImage(db, packed.buffer, kind, 'web');
    if (!row) return fail(400, '这张图存不下来，换一张试试');
    input.log.info('图库新增图片', {
      id: row.id, file: path.basename(row.path), size: `${packed.width}x${packed.height}`,
      bytes: packed.bytes, before: packed.originalBytes, compressed: packed.compressed,
    });
    return ok({
      image: publicView(row, base),
      extracted: true,
      compressed: packed.compressed,
      note: packed.note,
      savedBytes: Math.max(0, packed.originalBytes - packed.bytes),
    });
  }

  if (method === 'POST' && pathname === '/api/greeting/add') {
    const raw = String(body.url ?? '').trim();
    if (!/^https?:\/\//i.test(raw)) return fail(400, '外链要用 http:// 或 https:// 开头');
    const kind = asKind(body.kind, 'both');

    // 先试着把图整个拉下来：能拉就转存本地 + 压到 500KB 以内，这样外链也能瘦身，
    // 而且以后对方服务器挂了图还在。拉不动（防盗链/超时/超过 8MB）就退回只存链接。
    const downloaded = await downloadRemote(raw);
    if (downloaded && imageSize(downloaded)) {
      const packed = await compressImage(downloaded);
      const createdBy = String(body.from ?? '') === 'history' ? 'web:history' : 'web:url';
      const row = await storeImage(db, packed.buffer, kind, createdBy);
      if (row) {
        input.log.info('图库转存外链', {
          id: row.id, file: path.basename(row.path), bytes: packed.bytes, before: packed.originalBytes,
        });
        return ok({
          image: publicView(row, base),
          extracted: true,
          stored: 'local',
          compressed: packed.compressed,
          note: packed.note,
          savedBytes: Math.max(0, packed.originalBytes - packed.bytes),
        });
      }
    }

    const probed = await probeRemote(raw);
    const row = await db.addGreetingImage({
      kind, path: raw.slice(0, 500),
      width: probed?.width ?? 0, height: probed?.height ?? 0, bytes: probed?.bytes ?? 0,
      createdBy: 'web',
    });
    return ok({
      image: publicView(row, base),
      extracted: Boolean(probed),
      stored: 'link',
      compressed: false,
      note: probed ? '下载不下来，先存成外链（外链图压不了，建议本地上传）' : '外链没读出尺寸，按 16:9 兜底',
    });
  }

  if (method === 'POST' && pathname === '/api/greeting/enable') {
    const id = Number(body.id);
    if (!Number.isFinite(id)) return fail(400, '缺少图片 id');
    const affected = await db.setGreetingImageEnabled(id, Boolean(body.enabled));
    return affected ? ok({ affected }) : fail(404, '图片不存在');
  }

  if (method === 'POST' && pathname === '/api/greeting/kind') {
    const id = Number(body.id);
    if (!Number.isFinite(id)) return fail(400, '缺少图片 id');
    const affected = await db.setGreetingImageKind(id, asKind(body.kind, 'both'));
    return affected ? ok({ affected }) : fail(404, '图片不存在');
  }

  if (method === 'POST' && pathname === '/api/greeting/delete') {
    const id = Number(body.id);
    if (!Number.isFinite(id)) return fail(400, '缺少图片 id');
    const row = await db.deleteGreetingImage(id);
    if (!row) return fail(404, '图片不存在');
    // 只删本地上传的文件；外链不动别人服务器
    if (row.path.startsWith('/greetings/')) {
      const file = path.join(greetingDir(), path.basename(row.path));
      try { if (fs.existsSync(file)) fs.unlinkSync(file); } catch { /* 文件没了不影响记录 */ }
    }
    return ok({ deleted: row.id });
  }

  if (method === 'POST' && pathname === '/api/greeting/compress') {
    const limitRaw = Number(body.limit);
    const limit = Number.isFinite(limitRaw) && limitRaw > 0 ? Math.trunc(limitRaw) : COMPRESS_LIMIT_BYTES;
    const rows = await db.listGreetingImages('', 2000);
    const details: Array<{ id: number; note: string }> = [];
    let checked = 0;
    let compressed = 0;
    let skipped = 0;
    let failed = 0;
    let savedBytes = 0;

    for (const row of rows) {
      // 外链不归我们管，也动不了
      if (!row.path.startsWith('/greetings/')) {
        skipped += 1;
        continue;
      }
      const file = path.join(greetingDir(), path.basename(row.path));
      if (!fs.existsSync(file)) {
        failed += 1;
        if (details.length < 30) details.push({ id: row.id, note: '文件不见了，跳过' });
        continue;
      }
      const buffer = fs.readFileSync(file);
      checked += 1;
      if (buffer.length <= limit) {
        skipped += 1;
        continue;
      }
      const packed = await compressImage(buffer, { limitBytes: limit });
      if (!packed.compressed) {
        skipped += 1;
        if (details.length < 30) details.push({ id: row.id, note: packed.note });
        continue;
      }
      const ext = FALLBACK_EXT[packed.format] ?? 'webp';
      const digest = createHash('sha1').update(packed.buffer).digest('hex').slice(0, 16);
      const fileName = `${digest}.${ext}`;
      const newPath = `/greetings/${fileName}`;
      const newFile = path.join(greetingDir(), fileName);

      if (newPath !== row.path) {
        const clash = await db.getGreetingImageByPath(newPath);
        if (clash && clash.id !== row.id) {
          // 压完和库里已有的某张一模一样 → 合并，删掉当前这条
          await db.deleteGreetingImage(row.id);
          try { fs.unlinkSync(file); } catch { /* 忽略 */ }
          compressed += 1;
          savedBytes += Math.max(0, buffer.length - packed.bytes);
          if (details.length < 30) details.push({ id: row.id, note: `压完和 #${clash.id} 重复，已合并` });
          continue;
        }
        if (!fs.existsSync(newFile)) fs.writeFileSync(newFile, packed.buffer);
        await db.updateGreetingImageFile(row.id, {
          path: newPath, width: packed.width, height: packed.height, bytes: packed.bytes,
        });
        try { fs.unlinkSync(file); } catch { /* 忽略 */ }
      } else {
        fs.writeFileSync(file, packed.buffer);
        await db.updateGreetingImageFile(row.id, {
          width: packed.width, height: packed.height, bytes: packed.bytes,
        });
      }
      compressed += 1;
      savedBytes += Math.max(0, buffer.length - packed.bytes);
      if (details.length < 30) details.push({ id: row.id, note: packed.note });
    }

    input.log.info('图库批量压缩', { checked, compressed, skipped, failed, savedBytes });
    return ok({
      report: {
        checked, compressed, skipped, failed, savedBytes,
        savedText: formatBytes(savedBytes),
        limitText: formatBytes(limit),
        ffmpeg: ffmpegAvailable(),
        details,
      },
    });
  }

  if (method === 'POST' && pathname === '/api/greeting/reset') {
    const affected = await db.resetGreetingUsage();
    return ok({ affected });
  }

  if (method === 'POST' && pathname === '/api/greeting/base') {
    try {
      const saved = await setMediaBase(db, String(body.base ?? ''));
      return ok({ mediaBase: saved });
    } catch (error) {
      return fail(400, String((error as Error).message ?? error));
    }
  }

  return null;
}

/** 静态图片出口用的：只允许 greetings 目录下的白名单文件名。 */
export function greetingFilePath(name: string): string | null {
  if (!/^[a-f0-9]{8,40}\.(png|jpg|jpeg|gif|webp)$/i.test(name)) return null;
  const file = path.join(greetingDir(), name);
  return fs.existsSync(file) ? file : null;
}

/**
 * 发消息时「从图库选择」：把图库里的这张图变成 uploadMedia 能用的来源。
 * 本地图（/greetings/xxx）给文件路径（本机直接读，不靠公网基址）；外链图给 URL。
 * 找不到图 / 文件丢了返回 null。
 */
export async function greetingSendSource(db: BotDatabase, id: number): Promise<string | null> {
  if (!Number.isFinite(id)) return null;
  const row = await db.getGreetingImageById(Math.trunc(id));
  if (!row) return null;
  if (row.path.startsWith('/greetings/')) {
    const file = path.join(greetingDir(), path.basename(row.path));
    return fs.existsSync(file) ? file : null;
  }
  return row.path;
}
