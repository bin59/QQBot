import zlib from 'node:zlib';
import { Logger } from './logger';
import { asObj } from './types';

/**
 * 玩家皮肤：从皮肤站（LittleSkin）/ Mojang 查皮肤纹理，本地渲染成正视图 PNG。
 *
 * 不依赖任何外部渲染服务、不引第三方图片库：PNG 解码/编码用内置 zlib 手写，
 * 渲染是「正面纸片人」——头、身体、手臂、腿按皮肤纹理的标准 UV 区域贴上去，
 * 第二层（帽子/外套/袖子/裤腿）按 alpha 叠在基础层上。
 */

export type SkinModel = 'classic' | 'slim';

export interface SkinTexture {
  /** 64×64 或 64×32 的皮肤材质 PNG */
  png: Buffer;
  model: SkinModel;
  /** 哪来的：little / mojang，仅用于日志 */
  source: string;
  /** 材质地址（皮肤站按内容哈希命名，地址不变即内容不变） */
  url: string;
  /** 材质响应的 ETag，用于条件请求 */
  etag?: string;
}

export interface RgbaImage {
  width: number;
  height: number;
  /** RGBA，每像素 4 字节 */
  data: Buffer;
}

const PNG_SIG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
/** 基岩版 Floodgate 虚拟 UUID 前缀（去横线后）：服务器端拿不到客户端皮肤 */
const FLOODGATE_PREFIX = '00000000000000000009';
const MAX_TEXTURE_BYTES = 1024 * 1024;
const DEFAULT_API = 'https://littleskin.cn';
const DEFAULT_TIMEOUT = 6000;
const TEXTURE_TTL = 30 * 60_000;
const NEGATIVE_TTL = 10 * 60_000;

// ---------------------------------------------------------------- PNG 解码

const CRC_TABLE = (() => {
  const table = new Int32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c;
  }
  return table;
})();

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]!) & 0xff]! ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

/** 解码 8 位非隔行 PNG（支持灰度 / RGB / 调色板 / RGBA），统一转成 RGBA。 */
export function decodePng(input: Buffer): RgbaImage {
  if (input.length < 8 || !input.subarray(0, 8).equals(PNG_SIG)) throw new Error('不是 PNG 图片');
  let offset = 8;
  let ihdr: { width: number; height: number; bitDepth: number; colorType: number; interlace: number } | null = null;
  const idat: Buffer[] = [];
  let palette: Buffer | null = null;
  let alphaTable: Buffer | null = null;

  while (offset + 8 <= input.length) {
    const length = input.readUInt32BE(offset);
    const type = input.toString('ascii', offset + 4, offset + 8);
    const body = input.subarray(offset + 8, offset + 8 + length);
    offset += 12 + length;
    if (type === 'IHDR') {
      ihdr = {
        width: body.readUInt32BE(0),
        height: body.readUInt32BE(4),
        bitDepth: body[8] ?? 0,
        colorType: body[9] ?? 0,
        interlace: body[12] ?? 0,
      };
    } else if (type === 'PLTE') {
      palette = body;
    } else if (type === 'tRNS') {
      alphaTable = body;
    } else if (type === 'IDAT') {
      idat.push(body);
    } else if (type === 'IEND') {
      break;
    }
  }

  if (!ihdr) throw new Error('PNG 缺少 IHDR');
  if (ihdr.bitDepth !== 8) throw new Error(`不支持的 PNG 位深 ${ihdr.bitDepth}`);
  if (ihdr.interlace !== 0) throw new Error('不支持隔行扫描的 PNG');
  if (idat.length === 0) throw new Error('PNG 缺少 IDAT');

  const channels = ({ 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 } as Record<number, number>)[ihdr.colorType];
  if (!channels) throw new Error(`不支持的 PNG 颜色类型 ${ihdr.colorType}`);

  const { width, height } = ihdr;
  const stride = width * channels;
  const raw = zlib.inflateSync(Buffer.concat(idat));
  if (raw.length < (stride + 1) * height) throw new Error('PNG 数据不完整');

  const pixels = Buffer.alloc(stride * height);
  let pos = 0;
  for (let y = 0; y < height; y++) {
    const filter = raw[pos++]!;
    const line = raw.subarray(pos, pos + stride);
    pos += stride;
    const row = pixels.subarray(y * stride, (y + 1) * stride);
    const prev = y > 0 ? pixels.subarray((y - 1) * stride, y * stride) : null;
    for (let x = 0; x < stride; x++) {
      const a = x >= channels ? row[x - channels]! : 0;
      const b = prev ? prev[x]! : 0;
      const c = prev && x >= channels ? prev[x - channels]! : 0;
      let value = line[x]!;
      switch (filter) {
        case 0: break;
        case 1: value = (value + a) & 0xff; break;
        case 2: value = (value + b) & 0xff; break;
        case 3: value = (value + ((a + b) >> 1)) & 0xff; break;
        case 4: {
          const p = a + b - c;
          const pa = Math.abs(p - a);
          const pb = Math.abs(p - b);
          const pc = Math.abs(p - c);
          value = (value + (pa <= pb && pa <= pc ? a : pb <= pc ? b : c)) & 0xff;
          break;
        }
        default: throw new Error(`PNG 过滤类型异常 ${filter}`);
      }
      row[x] = value;
    }
  }

  const data = Buffer.alloc(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    const out = i * 4;
    if (ihdr.colorType === 6) {
      pixels.copy(data, out, i * 4, i * 4 + 4);
    } else if (ihdr.colorType === 2) {
      data[out] = pixels[i * 3]!;
      data[out + 1] = pixels[i * 3 + 1]!;
      data[out + 2] = pixels[i * 3 + 2]!;
      data[out + 3] = 255;
    } else if (ihdr.colorType === 4) {
      data[out] = pixels[i * 2]!;
      data[out + 1] = pixels[i * 2]!;
      data[out + 2] = pixels[i * 2]!;
      data[out + 3] = pixels[i * 2 + 1]!;
    } else if (ihdr.colorType === 0) {
      data[out] = pixels[i]!;
      data[out + 1] = pixels[i]!;
      data[out + 2] = pixels[i]!;
      data[out + 3] = 255;
    } else {
      const index = pixels[i]!;
      const rgb = palette ? palette.subarray(index * 3, index * 3 + 3) : Buffer.alloc(0);
      data[out] = rgb[0] ?? 0;
      data[out + 1] = rgb[1] ?? 0;
      data[out + 2] = rgb[2] ?? 0;
      data[out + 3] = alphaTable && index < alphaTable.length ? alphaTable[index]! : 255;
    }
  }
  return { width, height, data };
}

function pngChunk(type: string, body: Buffer): Buffer {
  const head = Buffer.alloc(8);
  head.writeUInt32BE(body.length, 0);
  head.write(type, 4, 'ascii');
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([head.subarray(4, 8), body])), 0);
  return Buffer.concat([head, body, crc]);
}

/** 编码成 8 位 RGBA PNG（每行 filter 0，够用且兼容性最好）。 */
export function encodePng(image: RgbaImage): Buffer {
  const { width, height, data } = image;
  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0;
    data.copy(raw, y * (stride + 1) + 1, y * stride, y * stride + stride);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  return Buffer.concat([
    PNG_SIG,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

// ---------------------------------------------------------------- 皮肤渲染

interface Piece {
  /** 纹理坐标 x, y */
  tx: number;
  ty: number;
  /** 尺寸（纹理像素） */
  w: number;
  h: number;
  /** 画布坐标（以 1 纹理像素为单位） */
  dx: number;
  dy: number;
  /** 水平镜像（64×32 老皮肤的左手/左腿） */
  mirror?: boolean;
}

/** 把一块纹理放大贴到画布上，alpha 混合；越界自动跳过。 */
function blit(dst: RgbaImage, src: RgbaImage, piece: Piece, scale: number): void {
  const { tx, ty, w, h, dx, dy, mirror } = piece;
  if (tx < 0 || ty < 0 || tx + w > src.width || ty + h > src.height) return;
  const ox = dx * scale;
  const oy = dy * scale;
  for (let y = 0; y < h * scale; y++) {
    const sy = ty + Math.floor(y / scale);
    const cy = oy + y;
    if (cy < 0 || cy >= dst.height) continue;
    for (let x = 0; x < w * scale; x++) {
      const col = Math.floor(x / scale);
      const sx = tx + (mirror ? w - 1 - col : col);
      const si = (sy * src.width + sx) * 4;
      const alpha = src.data[si + 3]!;
      if (alpha === 0) continue;
      const cx = ox + x;
      if (cx < 0 || cx >= dst.width) continue;
      const di = (cy * dst.width + cx) * 4;
      if (alpha === 255) {
        dst.data[di] = src.data[si]!;
        dst.data[di + 1] = src.data[si + 1]!;
        dst.data[di + 2] = src.data[si + 2]!;
        dst.data[di + 3] = 255;
        continue;
      }
      const ratio = alpha / 255;
      const rest = 1 - ratio;
      dst.data[di] = Math.round(src.data[si]! * ratio + dst.data[di]! * rest);
      dst.data[di + 1] = Math.round(src.data[si + 1]! * ratio + dst.data[di + 1]! * rest);
      dst.data[di + 2] = Math.round(src.data[si + 2]! * ratio + dst.data[di + 2]! * rest);
      dst.data[di + 3] = Math.round(alpha + dst.data[di + 3]! * rest);
    }
  }
}

/** 描边：不透明像素外扩一圈半透明深色，让纸片人在浅色背景下也立得住。 */
function outline(dst: RgbaImage, thickness: number): void {
  const source = Buffer.from(dst.data);
  const solid = (x: number, y: number): boolean =>
    x >= 0 && y >= 0 && x < dst.width && y < dst.height && source[(y * dst.width + x) * 4 + 3]! > 32;
  for (let y = 0; y < dst.height; y++) {
    for (let x = 0; x < dst.width; x++) {
      const di = (y * dst.width + x) * 4;
      if (source[di + 3]! > 32) continue;
      let near = false;
      for (let r = 1; r <= thickness && !near; r++) {
        near = solid(x - r, y) || solid(x + r, y) || solid(x, y - r) || solid(x, y + r);
      }
      if (!near) continue;
      dst.data[di] = 24;
      dst.data[di + 1] = 20;
      dst.data[di + 2] = 28;
      dst.data[di + 3] = 110;
    }
  }
}

/** 脚下的椭圆阴影，给一点落地感（纯像素画，不用模糊）。 */
function shadow(dst: RgbaImage, cx: number, cy: number, rx: number, ry: number): void {
  for (let y = Math.max(0, cy - ry); y <= Math.min(dst.height - 1, cy + ry); y++) {
    for (let x = Math.max(0, cx - rx); x <= Math.min(dst.width - 1, cx + rx); x++) {
      const nx = (x - cx) / rx;
      const ny = (y - cy) / ry;
      const d = nx * nx + ny * ny;
      if (d > 1) continue;
      const alpha = Math.round(70 * (1 - d * d));
      const di = (y * dst.width + x) * 4;
      const rest = 1 - alpha / 255;
      dst.data[di] = Math.round(dst.data[di]! * rest);
      dst.data[di + 1] = Math.round(dst.data[di + 1]! * rest);
      dst.data[di + 2] = Math.round(dst.data[di + 2]! * rest);
      dst.data[di + 3] = Math.min(255, Math.round(alpha + dst.data[di + 3]! * rest));
    }
  }
}

/**
 * 渲染正视图人体：宽 = 手臂 ×2 + 身体 8，高 = 头 8 + 身体 12 + 腿 12。
 * scale 是每个纹理像素放大的倍数（默认 12 → 192×384）。
 */
export function renderSkin(texture: Buffer, model: SkinModel = 'classic', scale = 12): Buffer {
  const src = decodePng(texture);
  const legacy = src.height <= 32;
  const armW = model === 'slim' && !legacy ? 3 : 4;
  const unitW = armW * 2 + 8;
  const unitH = 32;
  const canvas: RgbaImage = {
    width: unitW * scale,
    height: unitH * scale,
    data: Buffer.alloc(unitW * scale * unitH * scale * 4),
  };

  const bodyX = armW;
  const leftArmX = armW + 8;

  shadow(canvas, Math.round(canvas.width / 2), canvas.height - Math.round(scale * 0.5), Math.round(canvas.width * 0.33), Math.max(3, Math.round(scale * 0.7)));

  const pieces: Piece[] = [
    // 腿（先画，身体压在上面）
    { tx: 4, ty: 20, w: 4, h: 12, dx: bodyX, dy: 20 },
    { tx: 4, ty: 36, w: 4, h: 12, dx: bodyX, dy: 20 },
    legacy
      ? { tx: 4, ty: 20, w: 4, h: 12, dx: bodyX + 4, dy: 20, mirror: true }
      : { tx: 20, ty: 52, w: 4, h: 12, dx: bodyX + 4, dy: 20 },
    legacy ? null : { tx: 4, ty: 52, w: 4, h: 12, dx: bodyX + 4, dy: 20 },
    // 身体
    { tx: 20, ty: 20, w: 8, h: 12, dx: bodyX, dy: 8 },
    { tx: 20, ty: 36, w: 8, h: 12, dx: bodyX, dy: 8 },
    // 手臂
    { tx: 44, ty: 20, w: armW, h: 12, dx: 0, dy: 8 },
    { tx: 44, ty: 36, w: armW, h: 12, dx: 0, dy: 8 },
    legacy
      ? { tx: 44, ty: 20, w: armW, h: 12, dx: leftArmX, dy: 8, mirror: true }
      : { tx: 36, ty: 52, w: armW, h: 12, dx: leftArmX, dy: 8 },
    legacy ? null : { tx: 52, ty: 52, w: armW, h: 12, dx: leftArmX, dy: 8 },
    // 头
    { tx: 8, ty: 8, w: 8, h: 8, dx: bodyX, dy: 0 },
    { tx: 40, ty: 8, w: 8, h: 8, dx: bodyX, dy: 0 },
  ].filter((piece): piece is Piece => piece !== null);

  for (const piece of pieces) blit(canvas, src, piece, scale);
  outline(canvas, Math.max(2, Math.round(scale / 4)));
  return encodePng(canvas);
}

// ---------------------------------------------------------------- 拉取皮肤

export interface SkinFetchOptions {
  apiBase?: string;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
  scale?: number;
  /** 内存缓存开关，测试里可关掉 */
  cache?: boolean;
  /** 多久回皮肤站校验一次（毫秒）；默认有皮肤 30 分钟、没皮肤 10 分钟 */
  ttlMs?: number;
}

interface SkinCacheEntry {
  /** 上次校验时间 */
  at: number;
  /** 皮肤；null 表示确认这个账号没皮肤 */
  skin: SkinTexture | null;
  /** 上次从哪个源拿到的，用来只对同一个源发条件请求 */
  source?: string;
  /** profile 接口的 ETag */
  profileEtag?: string;
  /** scale → 渲染好的 PNG，皮肤没换就一直复用 */
  rendered: Map<number, Buffer>;
}

const skinCache = new Map<string, SkinCacheEntry>();

/** LittleSkin / Mojang 的会话接口都认不带横线的 UUID，统一去掉。 */
function normalizeUuid(uuid: string): string {
  return uuid.trim().toLowerCase().replace(/[^0-9a-f]/g, '');
}

/** 从 yggdrasil profile 的 properties 里解出皮肤地址与模型。 */
export function parseSkinProperty(properties: unknown): { url: string; model: SkinModel } | null {
  if (!Array.isArray(properties)) return null;
  const entry = properties.find((item) => (item as { name?: string })?.name === 'textures') as
    | { value?: string }
    | undefined;
  if (!entry?.value) return null;
  let decoded: unknown;
  try {
    decoded = JSON.parse(Buffer.from(entry.value, 'base64').toString('utf8'));
  } catch {
    return null;
  }
  const skin = asObj(asObj(decoded).textures).SKIN;
  if (!asObj(skin).url) return null;
  const model = String(asObj(asObj(skin).metadata).model ?? '').toLowerCase() === 'slim' ? 'slim' : 'classic';
  return { url: String(asObj(skin).url), model };
}

function statusOf(res: { status?: number; ok?: boolean }): number {
  if (typeof res.status === 'number') return res.status;
  return res.ok === false ? 500 : 200;
}

function headerOf(res: unknown, name: string): string | undefined {
  const headers = (res as { headers?: { get?: (key: string) => string | null } })?.headers;
  if (!headers || typeof headers.get !== 'function') return undefined;
  return headers.get(name) ?? undefined;
}

/** 带 ETag 条件请求；304 表示没变，调用方直接复用缓存。 */
async function requestJson(
  url: string,
  opts: SkinFetchOptions,
  etag?: string,
): Promise<{ status: number; json?: unknown; etag?: string }> {
  const doFetch = opts.fetchImpl ?? fetch;
  const headers: Record<string, string> = { accept: 'application/json' };
  if (etag) headers['if-none-match'] = etag;
  const res = await doFetch(url, { headers, signal: AbortSignal.timeout(opts.timeoutMs ?? DEFAULT_TIMEOUT) });
  const status = statusOf(res);
  if (status === 304) return { status, etag: headerOf(res, 'etag') ?? etag };
  if (status !== 200) return { status };
  const text = await res.text();
  let json: unknown = null;
  try {
    json = JSON.parse(text);
  } catch {
    json = null;
  }
  return { status, json, etag: headerOf(res, 'etag') };
}

/** 下载材质，同样走条件请求，避免每次校验都重拉 5KB 图片。 */
async function requestTexture(
  url: string,
  opts: SkinFetchOptions,
  etag?: string,
): Promise<{ status: number; png?: Buffer; etag?: string }> {
  if (!/^https?:\/\//i.test(url)) return { status: 0 };
  const doFetch = opts.fetchImpl ?? fetch;
  const headers: Record<string, string> = {};
  if (etag) headers['if-none-match'] = etag;
  const res = await doFetch(url, { headers, signal: AbortSignal.timeout(opts.timeoutMs ?? DEFAULT_TIMEOUT) });
  const status = statusOf(res);
  if (status === 304) return { status, etag: headerOf(res, 'etag') ?? etag };
  if (status !== 200) return { status };
  const buffer = Buffer.from(await res.arrayBuffer());
  if (buffer.length < 8 || buffer.length > MAX_TEXTURE_BYTES) return { status };
  if (!buffer.subarray(0, 8).equals(PNG_SIG)) return { status };
  return { status, png: buffer, etag: headerOf(res, 'etag') };
}

/**
 * 取（或校验）某个 UUID 的皮肤。
 *
 * 缓存策略：命中后 30 分钟内直接用，不再联网；过期后只做**校验**——
 * 带 `If-None-Match` 问皮肤站有没有变。304、或皮肤地址（内容哈希）+ 模型都没变时，
 * 纹理和渲染结果原样复用，不重新下载、不重新渲染；只有地址真的变了才重拉重画。
 */
async function loadSkin(id: string, opts: SkinFetchOptions): Promise<SkinCacheEntry | null> {
  // 基岩版 Floodgate 虚拟 UUID：服务端没有材质，直接短路，别浪费请求
  if (!id || id.startsWith(FLOODGATE_PREFIX)) return null;
  const useCache = opts.cache !== false;
  const prev = useCache ? skinCache.get(id) ?? null : null;
  if (prev) {
    const ttl = opts.ttlMs ?? (prev.skin ? TEXTURE_TTL : NEGATIVE_TTL);
    if (Date.now() - prev.at < ttl) return prev;
  }

  const apiBase = (opts.apiBase ?? DEFAULT_API).replace(/\/+$/, '');
  const endpoints = [
    { source: 'little', url: `${apiBase}/api/yggdrasil/sessionserver/session/minecraft/profile/${id}?unsigned=false` },
    { source: 'mojang', url: `https://sessionserver.mojang.com/session/minecraft/profile/${id}` },
  ];

  let next: SkinCacheEntry | null = null;
  let answered = false;

  for (const endpoint of endpoints) {
    const conditional = prev?.skin && prev.source === endpoint.source ? prev.profileEtag : undefined;
    try {
      const res = await requestJson(endpoint.url, opts, conditional);
      // 只有明确的「有 / 没变 / 没这个人」才算答复；5xx 当网络失败处理，别把旧皮肤冲掉
      if (res.status === 200 || res.status === 304 || res.status === 404) answered = true;
      if (res.status === 304 && conditional && prev?.skin) {
        next = { ...prev, at: Date.now(), profileEtag: res.etag ?? prev.profileEtag };
        break;
      }
      if (res.status !== 200) continue;

      const info = parseSkinProperty(asObj(res.json).properties);
      if (!info) continue;

      // 地址带内容哈希：地址 + 模型都没变 = 皮肤没换，纹理和已渲染的图继续用
      if (prev?.skin && prev.skin.url === info.url && prev.skin.model === info.model) {
        next = {
          at: Date.now(),
          skin: prev.skin,
          source: endpoint.source,
          profileEtag: res.etag ?? prev.profileEtag,
          rendered: prev.rendered,
        };
        break;
      }

      const sameUrl = prev?.skin?.url === info.url;
      const tex = await requestTexture(info.url, opts, sameUrl ? prev?.skin?.etag : undefined);
      const png = tex.status === 304 ? prev?.skin?.png : tex.png;
      if (!png) continue;
      next = {
        at: Date.now(),
        skin: {
          png,
          model: info.model,
          source: endpoint.source,
          url: info.url,
          etag: tex.etag ?? (sameUrl ? prev?.skin?.etag : undefined),
        },
        source: endpoint.source,
        profileEtag: res.etag,
        rendered: new Map(),
      };
      break;
    } catch (error) {
      // 网络失败就换下一个源；全都失败时保留旧缓存，别让一次超时把皮肤清掉
      if (process.env.QQBOT_SKIN_DEBUG) {
        new Logger('warn').warn('皮肤源请求失败', {
          source: endpoint.source,
          error: error instanceof Error ? error.message : String(error),
        });
      }
    }
  }

  if (!next) {
    if (!answered && prev) return prev;
    next = { at: Date.now(), skin: null, rendered: new Map() };
  }

  if (useCache) {
    if (skinCache.size > 300) skinCache.clear();
    skinCache.set(id, next);
  }
  return next;
}

/**
 * 查皮肤纹理：先 LittleSkin（服务器就是拿它做外置登录），再 Mojang 官方。
 * 基岩版虚拟 UUID、查不到、网络失败都返回 null；结果按 UUID 缓存，只在皮肤真的变了时更新。
 */
export async function fetchSkinTexture(uuid: string, opts: SkinFetchOptions = {}): Promise<SkinTexture | null> {
  const id = normalizeUuid(uuid);
  if (!id || id.startsWith(FLOODGATE_PREFIX)) return null;
  try {
    return (await loadSkin(id, opts))?.skin ?? null;
  } catch {
    return null;
  }
}

/** 查皮肤并渲染成可直接发送的 PNG；皮肤没变时直接返回上次渲染的图。 */
export async function skinPngFor(uuid: string, opts: SkinFetchOptions = {}): Promise<Buffer | null> {
  const id = normalizeUuid(uuid);
  if (!id) return null;
  try {
    const entry = await loadSkin(id, opts);
    if (!entry?.skin) return null;
    const scale = opts.scale ?? 12;
    const rendered = entry.rendered.get(scale);
    if (rendered) return rendered;

    const png = renderSkin(entry.skin.png, entry.skin.model, scale);
    if (entry.rendered.size >= 3) entry.rendered.clear();
    entry.rendered.set(scale, png);
    if (opts.cache !== false) skinCache.set(id, entry);
    return png;
  } catch {
    return null;
  }
}

/** 清掉某个 UUID 的缓存（皮肤站改了皮肤但还没过校验期时用得上）。 */
export function forgetSkin(uuid: string): void {
  skinCache.delete(normalizeUuid(uuid));
}

/** 缓存规模，测试与运维用。 */
export function skinCacheSize(): number {
  return skinCache.size;
}
