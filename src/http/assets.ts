import * as fs from 'node:fs';
import * as zlib from 'node:zlib';
import { createHash } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';

/** 内存里的文本资源缓存：原文 + gzip + ETag；按 mtime/size 失效。 */
export interface TextAsset {
  mtimeMs: number;
  size: number;
  raw: Buffer;
  gz: Buffer | null;
  etag: string;
}

const GZIP_MIN_BYTES = 1024;
const MAX_CACHED_FILES = 128;
const fileCache = new Map<string, TextAsset>();

function buildAsset(raw: Buffer, mtimeMs: number): TextAsset {
  const etag = `"${raw.length.toString(16)}-${createHash('sha1').update(raw).digest('hex').slice(0, 10)}"`;
  return {
    mtimeMs,
    size: raw.length,
    raw,
    gz: raw.length >= GZIP_MIN_BYTES ? zlib.gzipSync(raw, { level: 6 }) : null,
    etag,
  };
}

/** 读磁盘文本文件并缓存压缩结果；文件改过（mtime/size 变化）自动重建。 */
export function assetFromFile(file: string): TextAsset | null {
  let stat: fs.Stats;
  try {
    stat = fs.statSync(file);
  } catch {
    return null;
  }
  const cached = fileCache.get(file);
  if (cached && cached.mtimeMs === stat.mtimeMs && cached.size === stat.size) return cached;
  const asset = buildAsset(fs.readFileSync(file), stat.mtimeMs);
  fileCache.set(file, asset);
  if (fileCache.size > MAX_CACHED_FILES) {
    const oldest = fileCache.keys().next().value;
    if (oldest !== undefined) fileCache.delete(oldest);
  }
  return asset;
}

export function assetFromText(text: string): TextAsset {
  return buildAsset(Buffer.from(text, 'utf8'), 0);
}

function acceptsGzip(req: IncomingMessage): boolean {
  return /\bgzip\b/i.test(String(req.headers['accept-encoding'] ?? ''));
}

function matchesEtag(req: IncomingMessage, etag: string): boolean {
  const header = req.headers['if-none-match'];
  if (!header) return false;
  return String(header).split(',').some((item) => item.trim() === etag || item.trim() === '*');
}

/** 发送文本资源：协商 gzip，支持 ETag / 304，HEAD 不带响应体。 */
export function sendTextAsset(
  req: IncomingMessage,
  res: ServerResponse,
  asset: TextAsset,
  contentType: string,
  cacheControl: string,
): void {
  const base: Record<string, string> = {
    'Content-Type': contentType,
    'Cache-Control': cacheControl,
    ETag: asset.etag,
    Vary: 'Accept-Encoding',
  };
  if (matchesEtag(req, asset.etag)) {
    res.writeHead(304, base);
    res.end();
    return;
  }
  const useGzip = Boolean(asset.gz) && acceptsGzip(req);
  const body = useGzip ? asset.gz! : asset.raw;
  res.writeHead(200, {
    ...base,
    ...(useGzip ? { 'Content-Encoding': 'gzip' } : {}),
    'Content-Length': String(body.length),
  });
  if (req.method === 'HEAD') res.end();
  else res.end(body);
}
