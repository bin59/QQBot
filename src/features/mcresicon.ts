/**
 * 「MC工具与资源 · 资源导航」图标缓存：
 * 资源没手填 emoji 时，按站点地址自动拉 favicon（先 /favicon.ico，再解析页面 <link rel="icon">），
 * 存到 `public/mcres-icons/<id>.<ext>`，之后走本地文件，不重复请求外网。
 * 拉不到 / 超时 / 不是图片 → 记 10 分钟冷却，前端用「首字母色块」兜底。
 */
import fs from 'node:fs';
import path from 'node:path';
import type { BotDatabase } from '../db';

const ICON_EXTS = ['ico', 'png', 'jpg', 'jpeg', 'gif', 'webp', 'svg'];
const CONTENT_TYPES: Record<string, string> = {
  ico: 'image/x-icon',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  gif: 'image/gif',
  webp: 'image/webp',
  svg: 'image/svg+xml',
};
const MAX_ICON_BYTES = 512 * 1024;
const FETCH_TIMEOUT_MS = 8000;
const FAIL_TTL_MS = 10 * 60 * 1000;
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';

/** 图标缓存目录：优先已存在的 public，其次 dist 同级（打包后 __dirname 在 dist/features）。 */
export function mcresIconDir(): string {
  const candidates = [
    path.resolve(process.cwd(), 'public', 'mcres-icons'),
    path.resolve(__dirname, '..', '..', 'public', 'mcres-icons'),
  ];
  const existing = candidates.find((dir) => fs.existsSync(path.dirname(dir)));
  const dir = existing ?? candidates[0]!;
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

/** 已经缓存好的图标文件（按 id 找任意后缀）。 */
export function findMcresIconFile(id: number): string | null {
  const dir = mcresIconDir();
  for (const ext of ICON_EXTS) {
    const file = path.join(dir, `${id}.${ext}`);
    if (fs.existsSync(file)) return file;
  }
  return null;
}

function contentTypeFor(file: string): string {
  const ext = path.extname(file).slice(1).toLowerCase();
  return CONTENT_TYPES[ext] ?? 'application/octet-stream';
}

/** 清掉图标缓存（不传 ids 就是全清），下次访问重新拉。 */
export function clearMcresIcons(ids?: number[]): number {
  const dir = mcresIconDir();
  let removed = 0;
  for (const name of fs.readdirSync(dir)) {
    const m = /^(\d+)\.(ico|png|jpe?g|gif|webp|svg)$/i.exec(name);
    if (!m) continue;
    if (ids && ids.length > 0 && !ids.includes(Number(m[1]))) continue;
    try {
      fs.unlinkSync(path.join(dir, name));
      removed += 1;
    } catch {
      // 删不掉就算了
    }
  }
  failed.clear();
  return removed;
}

const failed = new Map<number, number>();
const inflight = new Map<number, Promise<{ file: string; contentType: string } | null>>();

function extFromContentType(ct: string): string | null {
  const type = ct.split(';')[0].trim().toLowerCase();
  if (type === 'image/x-icon' || type === 'image/vnd.microsoft.icon' || type === 'image/ico') return 'ico';
  if (type === 'image/png') return 'png';
  if (type === 'image/jpeg' || type === 'image/jpg') return 'jpg';
  if (type === 'image/gif') return 'gif';
  if (type === 'image/webp') return 'webp';
  if (type === 'image/svg+xml') return 'svg';
  return null;
}

function sniffExt(buf: Buffer): string | null {
  if (buf.length >= 4) {
    if (buf[0] === 0x00 && buf[1] === 0x00 && buf[2] === 0x01 && buf[3] === 0x00) return 'ico';
    if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return 'png';
    if (buf[0] === 0x47 && buf[1] === 0x49 && buf[2] === 0x46) return 'gif';
    if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'jpg';
    if (buf.slice(0, 4).toString('ascii') === 'RIFF' && buf.slice(8, 12).toString('ascii') === 'WEBP') return 'webp';
  }
  const head = buf.slice(0, 512).toString('utf8').trim().toLowerCase();
  if (head.startsWith('<svg') || (head.startsWith('<?xml') && head.includes('<svg'))) return 'svg';
  return null;
}

async function download(url: string): Promise<{ buf: Buffer; ext: string } | null> {
  try {
    const res = await fetch(url, {
      redirect: 'follow',
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      headers: { 'user-agent': UA, accept: 'image/*,*/*;q=0.8' },
    });
    if (!res.ok) return null;
    const ct = res.headers.get('content-type') ?? '';
    const declared = Number(res.headers.get('content-length') ?? 0);
    if (declared && declared > MAX_ICON_BYTES) return null;
    const buf = Buffer.from(await res.arrayBuffer());
    if (!buf.length || buf.length > MAX_ICON_BYTES) return null;
    const ext = extFromContentType(ct) ?? sniffExt(buf);
    if (!ext) return null;
    return { buf, ext };
  } catch {
    return null;
  }
}

/** 从页面 HTML 里挑 <link rel="...icon..."> 的 href。 */
function iconHrefs(html: string, base: string): string[] {
  const out: string[] = [];
  const re = /<link\b[^>]*>/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html)) !== null) {
    const tag = m[0];
    if (!/rel\s*=\s*["'][^"']*icon[^"']*["']/i.test(tag)) continue;
    const href = /href\s*=\s*["']([^"']+)["']/i.exec(tag);
    if (!href) continue;
    try {
      out.push(new URL(href[1], base).toString());
    } catch {
      // 忽略解析不了的 href
    }
  }
  return out;
}

async function fetchSiteIcon(siteUrl: string): Promise<{ buf: Buffer; ext: string } | null> {
  let origin = '';
  try {
    origin = new URL(siteUrl).origin;
  } catch {
    return null;
  }
  // 1) 最常见：根目录 /favicon.ico
  const root = await download(`${origin}/favicon.ico`);
  if (root) return root;

  // 2) 读首页 HTML，找 <link rel="icon" href="...">
  try {
    const res = await fetch(siteUrl, {
      redirect: 'follow',
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      headers: { 'user-agent': UA, accept: 'text/html,application/xhtml+xml' },
    });
    if (res.ok) {
      const html = (await res.text()).slice(0, 200 * 1024);
      const hrefs = iconHrefs(html, res.url || siteUrl).slice(0, 4);
      for (const href of hrefs) {
        const got = await download(href);
        if (got) return got;
      }
    }
  } catch {
    // 页面读不到就放弃
  }
  return null;
}

/** 拿到某条资源的图标文件；没有就现拉一次并缓存。 */
export async function ensureMcresIcon(
  db: BotDatabase,
  id: number,
): Promise<{ file: string; contentType: string } | null> {
  const existing = findMcresIconFile(id);
  if (existing) return { file: existing, contentType: contentTypeFor(existing) };

  const failedAt = failed.get(id);
  if (failedAt && Date.now() - failedAt < FAIL_TTL_MS) return null;

  const pending = inflight.get(id);
  if (pending) return pending;

  const task = (async () => {
    let row = null;
    try {
      row = await db.getMcResource(id);
    } catch {
      return null;
    }
    if (!row || !row.url) {
      failed.set(id, Date.now());
      return null;
    }
    const got = await fetchSiteIcon(row.url);
    if (!got) {
      failed.set(id, Date.now());
      return null;
    }
    const file = path.join(mcresIconDir(), `${id}.${got.ext}`);
    try {
      fs.writeFileSync(file, got.buf);
    } catch {
      failed.set(id, Date.now());
      return null;
    }
    failed.delete(id);
    return { file, contentType: contentTypeFor(file) };
  })().finally(() => {
    inflight.delete(id);
  });

  inflight.set(id, task);
  return task;
}
