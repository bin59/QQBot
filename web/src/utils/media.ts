/**
 * 新窗口媒体查看 / 下载链接：带 10 分钟短时签名，不把长期 Token 放进 URL。
 * 签名算法与后端 src/http/sign.ts 一致。
 */
import { hmacSha256Hex } from './hmac';
import { session } from '@/stores/session';

export function mediaSignUrl(path: string, params: Record<string, unknown>): string {
  const keys = Object.keys(params || {}).sort();
  const pairs = keys.map((k) => `${encodeURIComponent(k)}=${encodeURIComponent(String(params[k]))}`);
  const canonical = pairs.join('&');
  if (!session.token) return path + (canonical ? `?${canonical}` : '');
  const exp = Math.floor(Date.now() / 1000) + 600;
  const sig = hmacSha256Hex(session.token, `${exp}\n${path}\n${canonical}`);
  return `${path}${canonical ? `?${canonical}&` : '?'}exp=${exp}&sig=${sig}`;
}
