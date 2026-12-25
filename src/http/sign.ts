/**
 * 媒体查看 / 下载链接的短时 HMAC 签名：
 * 新窗口打开媒体带不了 X-Local-Token，以前把长期 Token 放 ?token= 会落进浏览器历史和代理日志。
 * 现在改为 10 分钟有效、与路径和查询参数绑定的 ?exp=&sig= 签名（密钥仍是 QQBOT_HTTP_TOKEN），
 * 签名不能拿去调用任何管理 API，过期或改一个参数就失效。
 * 前端 public/js/hmac.js 实现同一套 HMAC-SHA256，用本地保存的 Token 同步生成链接。
 */
import { createHmac, timingSafeEqual } from 'node:crypto';

export const MEDIA_SIGN_TTL_SECONDS = 600;
/** 后端允许的最大有效期（防止签发超长有效的链接） */
export const MEDIA_SIGN_MAX_TTL_SECONDS = 900;
const EXP_PARAM = 'exp';
const SIG_PARAM = 'sig';

/** 参与签名的查询串：排除签名自身与旧 token 参数，按 key 排序后编码。 */
export function canonicalMediaQuery(params: URLSearchParams): string {
  const entries: Array<[string, string]> = [];
  for (const [key, value] of params) {
    if (key === EXP_PARAM || key === SIG_PARAM || key === 'token') continue;
    entries.push([key, value]);
  }
  entries.sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
  return entries.map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(value)}`).join('&');
}

/** 计算签名：把过期时间、路径、规范化查询串一起绑进 HMAC。 */
export function mediaSignature(pathname: string, canonical: string, exp: number, token: string): string {
  return createHmac('sha256', token).update(`${exp}\n${pathname}\n${canonical}`).digest('hex');
}

/** 生成签名后的媒体 URL（token 为空表示未启用鉴权，无需签名）。 */
export function signMediaUrl(
  pathname: string,
  params: Record<string, string | number>,
  token: string,
  ttlSeconds = MEDIA_SIGN_TTL_SECONDS,
  nowSeconds = Math.floor(Date.now() / 1000),
): string {
  const entries = Object.keys(params).sort().map((key) => [key, String(params[key] ?? '')] as const);
  const canonical = entries.map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(value)}`).join('&');
  const qs = canonical ? `?${canonical}` : '';
  if (!token) return `${pathname}${qs}`;
  const ttl = Math.min(MEDIA_SIGN_MAX_TTL_SECONDS, Math.max(1, Math.trunc(ttlSeconds)));
  const exp = nowSeconds + ttl;
  const sig = mediaSignature(pathname, canonical, exp, token);
  return `${pathname}${qs}${canonical ? '&' : '?'}${EXP_PARAM}=${exp}&${SIG_PARAM}=${sig}`;
}

/** 校验签名：过期、篡改路径 / 参数 / exp 或不带签名都拒绝。 */
export function verifyMediaSignature(
  pathname: string,
  query: URLSearchParams,
  token: string,
  nowSeconds = Math.floor(Date.now() / 1000),
): boolean {
  if (!token) return true;
  const expRaw = query.get(EXP_PARAM);
  const sig = query.get(SIG_PARAM);
  if (!expRaw || !sig || !/^\d+$/.test(expRaw) || !/^[a-f0-9]{64}$/i.test(sig)) return false;
  const exp = Number(expRaw);
  if (!Number.isSafeInteger(exp) || exp < nowSeconds || exp > nowSeconds + MEDIA_SIGN_MAX_TTL_SECONDS) return false;
  const expected = mediaSignature(pathname, canonicalMediaQuery(query), exp, token);
  const a = Buffer.from(expected, 'hex');
  const b = Buffer.from(sig.toLowerCase(), 'hex');
  return a.length === b.length && timingSafeEqual(a, b);
}
