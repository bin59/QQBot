
export function qunBkn(skey: string): number {
  let hash = 5381;
  for (let i = 0; i < skey.length; i += 1) {
    hash += (hash << 5) + skey.charCodeAt(i);
    hash &= 0xffffffff;
  }
  return hash & 0x7fffffff;
}

/**
 * skey 带不带前导 `@`、Cookie 里是不是被转义过（`%40`），算出来的 bkn 都不一样。
 * 浏览器算 bkn 用的是解码后的值，所以这几种写法都试一遍，省得用户自己判断。
 */
export function qunBknVariants(skey: string): number[] {
  const raw = String(skey || '').trim();
  if (!raw) return [];
  const decode = (value: string): string => {
    try { return decodeURIComponent(value); } catch { return value; }
  };
  const candidates = [
    raw.replace(/^@+/, ''),
    raw,
    decode(raw).replace(/^@+/, ''),
    decode(raw),
  ];
  const list = candidates.map((value) => qunBkn(value));
  return list.filter((value, index) => list.indexOf(value) === index);
}

/** 从 Cookie 字符串里取某个键（同名取第一个）。 */
export function cookieValue(cookie: string, key: string): string {
  for (const part of String(cookie || '').split(';')) {
    const [name, ...rest] = part.split('=');
    if (name.trim().toLowerCase() === key.toLowerCase()) return rest.join('=').trim();
  }
  return '';
}

export interface QunCookieInfo {
  /** 归一后的 Cookie 请求头，直接塞给 fetch */
  cookie: string;
  /** 纯数字 QQ 号，抽不到是空串 */
  uin: string;
  /** skey 原样（可能带前导 @） */
  skey: string;
  /** 缺哪些关键项：'uin' / 'skey' */
  missing: string[];
}

/**
 * 用户粘贴的可能是：
 *   `Cookie: uin=o0123456789; skey=@AbCdEf`
 *   F12 里整段 Request Headers（好几行，Cookie 只是其中一行）
 *   只给了 `skey=@xxx`（uin 从 p_uin 里推）
 * 这里统一归一：去前缀 / 去引号 / 多行合并 / 抽出 uin 与 skey。
 */
export function parseCookieInput(input: string): QunCookieInfo {
  const raw = String(input ?? '')
    .replace(/\r/g, '\n')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .join('\n')
    .replace(/^[`"']+|[`"']+$/g, '')
    .trim();

  const lines = raw ? raw.split('\n') : [];
  // 整段请求头里挑出 Cookie 那一行；没有就全拼起来（用户可能只贴了键值对）
  const cookieLine = lines.find((line) => /^cookie\s*:/i.test(line));
  const joined = (cookieLine
    ? cookieLine.replace(/^cookie\s*:\s*/i, '')
    : lines.join('; ')).replace(/^[`"']+|[`"']+$/g, '').trim();

  const pairs: Array<{ name: string; value: string }> = [];
  for (const part of joined.split(';')) {
    const text = part.trim();
    if (!text) continue;
    const at = text.indexOf('=');
    if (at <= 0) continue;
    pairs.push({ name: text.slice(0, at).trim(), value: text.slice(at + 1).trim() });
  }
  const get = (key: string): string => {
    const hit = pairs.find((pair) => pair.name.toLowerCase() === key);
    return hit ? hit.value : '';
  };

  const uinRaw = get('uin') || get('o_uin') || get('p_uin') || get('uin2');
  const uin = uinRaw.replace(/^o/i, '').replace(/\D/g, '');
  const skey = get('skey') || get('p_skey') || get('skey2') || get('p_skey2');
  // skey 常以 @ 开头，但不是所有浏览器都存 @，两种写法都要留着
  const missing: string[] = [];
  if (!/^\d{5,12}$/.test(uin)) missing.push('uin');
  if (!skey) missing.push('skey');

  // uin 只给了 p_uin = 数字 时，补一条标准写法；skey 用的 p_skey 时也补一条
  if (!get('uin') && /^\d{5,12}$/.test(uin)) pairs.unshift({ name: 'uin', value: `o${uin}` });
  if (!get('skey') && skey) pairs.unshift({ name: 'skey', value: skey });

  return {
    cookie: pairs.map((pair) => `${pair.name}=${pair.value}`).join('; '),
    uin: /^\d{5,12}$/.test(uin) ? uin : '',
    skey,
    missing,
  };
}

export interface QunCurl {
  url: string;
  headers: Record<string, string>;
  form: Record<string, string>;
}

/**
 * 浏览器 F12 → 右键请求 → Copy as cURL (bash)，整段粘进来。
 * 这样 Cookie / bkn / 各种风控头都是浏览器原样的，服务端照着发一遍，
 * 免得我们猜它到底缺了哪个头。
 */
export function parseCurl(text: string): QunCurl | null {
  const raw = String(text ?? '')
    .replace(/\\\r?\n/g, ' ')     // 换行续行符
    .replace(/\r?\n/g, ' ')
    .trim()
    .replace(/^\$\s+/, '');       // 有的终端复制会带 $ 前缀
  if (!raw || !/\bcurl\b/i.test(raw)) return null;
  const url = /https?:\/\/[^\s'"]+/.exec(raw)?.[0] ?? '';
  if (!url) return null;

  const headers: Record<string, string> = {};
  const headerRe = /(?:-H|--header)\s+(['"])([\s\S]*?)\1/g;
  let match: RegExpExecArray | null;
  while ((match = headerRe.exec(raw))) {
    const line = match[2] ?? '';
    const at = line.indexOf(':');
    if (at <= 0) continue;
    const name = line.slice(0, at).trim();
    const value = line.slice(at + 1).trim();
    // 这几个交给 fetch 自己算，照抄反而会出问题
    if (/^(host|content-length|:authority|:method|:path|:scheme)$/i.test(name)) continue;
    headers[name] = value;
  }

  let data = '';
  const dataRe = /(?:--data-raw|--data-binary|--data|-d)\s+(['"])([\s\S]*?)\1/g;
  while ((match = dataRe.exec(raw))) {
    data += (data ? '&' : '') + (match[2] ?? '');
  }
  const form: Record<string, string> = {};
  new URLSearchParams(data).forEach((value, key) => { form[key] = value; });
  if (!Object.keys(form).length) return null;
  return { url, headers, form };
}

