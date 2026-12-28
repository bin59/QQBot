/**
 * QQ 官方「素材管理」（20261021 新增）纯规则层：
 * 图片预上传到平台，拿到 `qqbot-media://image/v1/<token>` 引用写进 Markdown，
 * 无需公网媒体基址，发送时平台自动转存、每次引用顺延 90 天滑动有效期。
 *
 * 官方文档：https://bot.q.qq.com/wiki/develop/api-v2/server-inter/message/material-management.html
 */
import { createHash } from 'node:crypto';
import { toMysqlDate } from './timeutil';

/** 单张上限 10MB；支持 png / jpeg / gif / webp，扩展名须与 Content-Type 一致。 */
export const OFFICIAL_MATERIAL_MAX_BYTES = 10 * 1024 * 1024;
/** 单机器人默认上限 100 张（删除可释放）。 */
export const OFFICIAL_MATERIAL_MAX_COUNT = 100;
/** 滑动有效期：最后一次被消息引用起 90 天（7776000 秒）。 */
export const OFFICIAL_MATERIAL_TTL_SEC = 7_776_000;

export const OFFICIAL_MATERIAL_EXT_BY_MIME: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/gif': 'gif',
  'image/webp': 'webp',
};

export const OFFICIAL_MATERIAL_MIME_BY_EXT: Record<string, string> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  gif: 'image/gif',
  webp: 'image/webp',
};

/** prepare 需要的 MD5（32 位）与 SHA1（40 位）。 */
export function officialMaterialHashes(buffer: Buffer): { md5: string; sha1: string } {
  return {
    md5: createHash('md5').update(buffer).digest('hex'),
    sha1: createHash('sha1').update(buffer).digest('hex'),
  };
}

/** 官方使用流程（后台图库「素材管理」卡片直接展示）。 */
export const OFFICIAL_MATERIAL_STEPS = [
  'POST /v2/media-images/prepare 申请上传，获得预签名 URL',
  'PUT <presigned_url> 使用返回的预签名 URL 直传图片二进制',
  'POST /v2/media-images/complete 完成上传，获得图片引用与 image_id',
  '在 Markdown 中引用：![说明 #宽px #高px](qqbot-media://image/v1/<token>)',
];

/** 是不是官方素材引用链接（不是普通 http(s) 外链）。 */
export function isOfficialMaterialUrl(url: unknown): boolean {
  return /^qqbot-media:\/\/image\/v1\/[A-Za-z0-9_-]+/i.test(String(url ?? '').trim());
}

/**
 * 校验上传文件的后缀 / MIME / 大小，返回 prepare 需要的 fileName 与 contentType。
 * 非法返回错误信息，绝不猜着改后缀（官方会回 40035001）。
 */
export function normalizeOfficialMaterialFile(
  fileName: string,
  contentType: string,
  fileSize: number,
): { fileName: string; contentType: string } | { error: string } {
  const name = String(fileName ?? '').trim();
  const mime = String(contentType ?? '').trim().toLowerCase();
  const ext = /\.([A-Za-z0-9]+)$/.exec(name)?.[1]?.toLowerCase() ?? '';
  if (!OFFICIAL_MATERIAL_MIME_BY_EXT[ext]) return { error: '只支持 png / jpg / jpeg / gif / webp 图片' };
  const expected = OFFICIAL_MATERIAL_MIME_BY_EXT[ext]!;
  if (mime && mime !== expected && !(mime === 'image/jpg' && expected === 'image/jpeg')) {
    return { error: `后缀 .${ext} 与 Content-Type ${mime} 不一致（应为 ${expected}）` };
  }
  const size = Math.trunc(Number(fileSize));
  if (!Number.isFinite(size) || size <= 0) return { error: '文件内容为空' };
  if (size > OFFICIAL_MATERIAL_MAX_BYTES) return { error: '单张图片不能超过 10MB' };
  return { fileName: name, contentType: expected };
}

/** 官方 Markdown 插图语法；宽高可选，给了就按 `#宽px #高px` 写。 */
export function officialMaterialMarkdown(url: string, alt = '图片', width?: number, height?: number): string {
  const label = String(alt ?? '').replace(/[[\]]/g, '').slice(0, 20) || '图片';
  const size = width && height ? ` #${Math.max(1, Math.trunc(width))}px #${Math.max(1, Math.trunc(height))}px` : '';
  return `![${label}${size}](${String(url ?? '').trim()})`;
}

/** Unix 秒 → 本地 MySQL DATETIME 字符串（与图库 expires_at 同格式）。 */
export function officialExpiresAt(seconds: unknown): string {
  const num = Number(seconds);
  if (!Number.isFinite(num) || num <= 0) return '';
  return toMysqlDate(num * 1000);
}

export interface OfficialMaterialImage {
  imageId: string;
  url: string;
  fileName: string;
  /** 临时预览链接，短时效，仅供预览，绝不能落库 */
  previewUrl: string;
  createdAt: number;
  expiresAt: number;
  expiresAtText: string;
}

/** 解析 GET /v2/media-images 的返回（兼容空列表 / 缺字段）。 */
export function parseOfficialMaterialList(raw: unknown): {
  images: OfficialMaterialImage[];
  total: number;
  nextCursor: string;
} {
  const data = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const list = Array.isArray(data.images) ? data.images : [];
  const images: OfficialMaterialImage[] = [];
  for (const item of list) {
    const row = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
    const url = String(row.url ?? '').trim();
    if (!isOfficialMaterialUrl(url)) continue;
    const expiresAt = Number(row.expires_at ?? 0) || 0;
    images.push({
      imageId: String(row.image_id ?? '').trim(),
      url,
      fileName: String(row.file_name ?? '').trim(),
      previewUrl: String(row.preview_url ?? '').trim(),
      createdAt: Number(row.created_at ?? 0) || 0,
      expiresAt,
      expiresAtText: officialExpiresAt(expiresAt),
    });
  }
  return {
    images,
    total: Number(data.total ?? images.length) || 0,
    nextCursor: String(data.next_cursor ?? '').trim(),
  };
}
