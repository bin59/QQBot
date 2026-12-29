/**
 * QQ 群友头像代理与缓存（纯规则层，不碰数据库 / 不联网）。
 *
 * 官方事件 `author.avatar` / `mentions[].avatar` 与 `GET /v2/users/{openid}/info`
 * 返回的是 `thirdqq.qlogo.cn` 外链，可能过期或带防盗链；后台展示时统一走本地
 * `/api/member/avatar?openid=…`（短时签名），首次访问抓取并落盘缓存，避免裂图。
 */
import { createHash } from 'node:crypto';

/** 只允许 QQ 官方头像域名，防止 SSRF 打内网。 */
export const AVATAR_HOST_SUFFIXES = ['.qlogo.cn', '.qq.com'];

export function isValidAvatarUrl(value: unknown): value is string {
  const raw = String(value ?? '').trim();
  if (!/^https:\/\//i.test(raw) || raw.length > 1000) return false;
  try {
    const host = new URL(raw).hostname.toLowerCase();
    return AVATAR_HOST_SUFFIXES.some((suffix) => host === suffix.slice(1) || host.endsWith(suffix));
  } catch {
    return false;
  }
}

/** 手工上传头像的本地引用前缀：local:/avatars/manual/<sha1(openid)>.<ext> */
export const LOCAL_AVATAR_PREFIX = 'local:/avatars/manual/';

/** 合法的本地手工头像引用（严格白名单文件名，防路径穿越）。 */
export function isLocalAvatarRef(value: unknown): value is string {
  const raw = String(value ?? '').trim();
  if (!raw.startsWith(LOCAL_AVATAR_PREFIX)) return false;
  return /^local:\/avatars\/manual\/[a-f0-9]{40}\.(png|jpg|gif|webp)$/.test(raw);
}

/** 把本地引用转成 public 目录下的相对文件路径。 */
export function localAvatarFilePath(ref: string): string {
  return isLocalAvatarRef(ref) ? ref.slice('local:'.length) : '';
}

/** 合法的头像来源：官方 qq 外链或本地手工上传。 */
export function isValidAvatarRef(value: unknown): value is string {
  return isLocalAvatarRef(value) || isValidAvatarUrl(value);
}

/** 按 openid 生成稳定的本地头像文件名（不含后缀）。 */
export function localAvatarBaseName(openid: string): string {
  return createHash('sha1').update(String(openid ?? '')).digest('hex');
}

export interface AvatarCacheFile {
  filename: string;
  ext: string;
  contentType: string;
}

/** 按 URL 哈希确定本地缓存文件名（不信任外链后缀，按 Content-Type / 文件头定 ext）。 */
export function avatarCacheFile(url: string, contentType = ''): AvatarCacheFile {
  const hash = createHash('sha1').update(url).digest('hex').slice(0, 24);
  const type = String(contentType ?? '').split(';')[0].trim().toLowerCase();
  const ext = type === 'image/png' ? 'png'
    : type === 'image/gif' ? 'gif'
      : type === 'image/webp' ? 'webp'
        : type === 'image/jpeg' || type === 'image/jpg' ? 'jpg'
          : '';
  return {
    filename: ext ? `${hash}.${ext}` : hash,
    ext,
    contentType: type || 'image/jpeg',
  };
}

/** 从文件头识别头像真实格式（png / jpg / gif / webp），认不出返回空串。 */
export function avatarMimeFromBuffer(buffer: Buffer): string {
  if (buffer.length < 12) return '';
  if (buffer.readUInt32BE(0) === 0x89504e47 && buffer.slice(12, 16).toString('ascii') === 'IHDR') return 'image/png';
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return 'image/jpeg';
  if (buffer.slice(0, 6).toString('ascii').startsWith('GIF8')) return 'image/gif';
  if (buffer.slice(0, 4).toString('ascii') === 'RIFF' && buffer.slice(8, 12).toString('ascii') === 'WEBP') return 'image/webp';
  return '';
}

export function avatarExtFromMime(mime: string): string {
  return mime === 'image/png' ? 'png'
    : mime === 'image/gif' ? 'gif'
      : mime === 'image/webp' ? 'webp'
        : mime === 'image/jpeg' ? 'jpg' : '';
}
