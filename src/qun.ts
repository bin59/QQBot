/**
 * Q 群成员名单拉取（qun.qq.com/member.html 那一套接口）。
 *
 * 机器人自己的库只认 OpenID，官方消息事件里也拿不到 QQ 号；而 Q 群管家（qun.qq.com）
 * 的成员管理页是登录态下的网页接口，能给出 **QQ 号 + 群名片 + 入群时间 + 最后发言 + 身份**，
 * 正好补上档案缺的那半截。这里只做「取数 + 解析 + 归一」，不碰数据库、不碰页面。
 *
 * 两条取数路径：
 *   1. 服务端直连：把浏览器里 qun.qq.com 的 Cookie 贴进来，按群号分页拉全员（最省事）。
 *   2. 页面粘贴：把成员页「全选复制」得到的表格文本 / 导出的 CSV / 控制台里 JSON.stringify 的结果贴进来。
 *
 * 接口：POST https://qun.qq.com/cgi-bin/qun_mgr/search_group_members
 *   form: gc=群号&st=起始&end=结束&sort=0&bkn=bkn
 *   Cookie 里要有 uin / skey（p_skey 有更好），bkn 由 skey 算出来。
 */

export interface QunMember {
  /** QQ 号 */
  uin: string;
  /** QQ 昵称 */
  nickname: string;
  /** 群名片（没设就是空） */
  card: string;
  /** 0 成员 / 1 管理员 / 2 群主 */
  role: number;
  /** 入群时间 'YYYY-MM-DD HH:mm:ss'，未知为 null */
  joinAt: string | null;
  /** 群内最后发言时间，未知为 null */
  lastSpeakAt: string | null;
  /** 群等级（活跃等级） */
  level: number;
  /** 群积分 */
  points: number;
}

export interface QunPullResult {
  total: number;
  members: QunMember[];
  /** 群号，回显用 */
  groupCode: string;
  /** 结果为 0 或不完整时，接口原话（ec / count / keys / body 片段） */
  debug: string;
}

export type QunFetch = (input: string, init: Record<string, unknown>) => Promise<{
  ok: boolean;
  status: number;
  text: () => Promise<string>;
}>;

const ENDPOINT = 'https://qun.qq.com/cgi-bin/qun_mgr/search_group_members';
/** 网页端一页的条数：`st=0&end=40` 是**闭区间**，一次正好 41 个人 */
export const PAGE_SIZE = 41;
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36';

/** skey → bkn（QQ 网页接口那套老算法：djb2 变种，最后抹掉符号位）。 */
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

function toTime(value: unknown): string | null {
  const raw = String(value ?? '').trim();
  if (!raw) return null;
  const num = Number(raw);
  let date: Date;
  if (Number.isFinite(num) && num > 0) {
    date = new Date(num > 1e12 ? num : num * 1000);
  } else {
    // 粘贴进来的表格多半是 '2024-03-01 12:00:00' / '2024/3/1 12:00'
    const normalized = raw.replace(/\./g, '-').replace(/\//g, '-');
    date = new Date(normalized);
    if (Number.isNaN(date.getTime())) return null;
  }
  if (Number.isNaN(date.getTime())) return null;
  const pad = (n: number): string => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ` +
    `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

/** 把接口 / 粘贴的任意一行归一成 QunMember；没有 QQ 号就返回 null。 */
export function normalizeQunMember(raw: Record<string, unknown>): QunMember | null {
  if (!raw || typeof raw !== 'object') return null;
  const pick = (...keys: string[]): unknown => {
    for (const key of keys) {
      if (raw[key] !== undefined && raw[key] !== null && raw[key] !== '') return raw[key];
    }
    return '';
  };
  const uin = String(pick('uin', 'qq', 'QQ', 'QQ号', 'qq号', 'uin_str')).trim().replace(/^o/, '');
  if (!/^\d{4,12}$/.test(uin)) return null;
  const roleRaw = pick('role', '身份', '角色');
  const role = /群主|owner/i.test(String(roleRaw)) ? 2
    : /管理|admin/i.test(String(roleRaw)) ? 1
      : Number.isFinite(Number(roleRaw)) ? Number(roleRaw) : 0;
  const level = Number(pick('level', '群等级', 'lvl'));
  const points = Number(pick('point', 'points', '积分', '群积分'));
  return {
    uin,
    nickname: String(pick('nick', 'nickname', 'name', '昵称', 'QQ昵称')).trim().slice(0, 120),
    card: String(pick('card', 'group_name', '群名片', '名片')).trim().slice(0, 120),
    role: role === 2 ? 2 : role === 1 ? 1 : 0,
    joinAt: toTime(pick('join_time', 'jointime', '入群时间', 'joinAt')),
    lastSpeakAt: toTime(pick('last_speak_time', 'lastmsgtime', '最后发言', 'lastSpeakAt')),
    level: Number.isFinite(level) ? Math.max(0, Math.trunc(level)) : 0,
    points: Number.isFinite(points) ? Math.max(0, Math.trunc(points)) : 0,
  };
}

interface QunResponse {
  ec?: number;
  count?: number;
  /** 标准字段；有的版本叫 mems / member_list，也见过包一层 data 的 */
  members?: Array<Record<string, unknown>>;
  mems?: Array<Record<string, unknown>>;
  member_list?: Array<Record<string, unknown>>;
  data?: { count?: number; members?: Array<Record<string, unknown>> };
  errmsg?: string;
  msg?: string;
  [key: string]: unknown;
}

/** 解析一次接口返回：统一成 { ec, total, members, error }。 */
export interface QunPage {
  ec: number;
  total: number;
  members: QunMember[];
  error: string;
  /** 诊断：接口到底回了什么（ec / count / 有哪些 key）。排「拉取全是 0」用 */
  debug: string;
}

/** 把接口原文缩成一句人话：ec=0 count=0 keys=[…] body={…} */
export function describeQunPayload(payload: unknown, bodyText = ''): string {
  const data = (payload ?? {}) as QunResponse;
  const nested = (data.data ?? {}) as Record<string, unknown>;
  const rows = Array.isArray(data.members) ? data.members
    : Array.isArray(data.mems) ? data.mems
      : Array.isArray(data.member_list) ? data.member_list
        : Array.isArray(nested.members) ? nested.members as Array<Record<string, unknown>>
          : [];
  const keys = Object.keys(data).slice(0, 12).join(',');
  const head = `ec=${Number(data.ec ?? 0)} count=${Number(data.count ?? nested.count ?? 0)} 成员=${rows.length} keys=[${keys}]`;
  const body = String(bodyText || '').replace(/\s+/g, ' ').slice(0, 300);
  return body ? `${head} body=${body}` : head;
}

export function parseQunResponse(payload: unknown, bodyText = ''): QunPage {
  const data = (payload ?? {}) as QunResponse;
  const nested = (data.data ?? {}) as { count?: number; members?: Array<Record<string, unknown>> };
  const ec = Number(data.ec ?? 0);
  const rows = Array.isArray(data.members) ? data.members
    : Array.isArray(data.mems) ? data.mems
      : Array.isArray(data.member_list) ? data.member_list
        : Array.isArray(nested.members) ? nested.members
          : [];
  const members: QunMember[] = [];
  for (const row of rows) {
    const member = normalizeQunMember(row);
    if (member) members.push(member);
  }
  const rawCount = Number(data.count ?? nested.count ?? (data as { total?: unknown }).total ?? 0);
  const total = Number.isFinite(rawCount) && rawCount > 0 ? rawCount : members.length;
  const error = ec === 0 ? ''
    : ec === 1000 ? 'Cookie 无效或已过期（qq.com 那边认为没登录），重新复制一次'
      : ec === 1001 ? '当前 QQ 没有这个群的管理权限，或者群号填错了'
        : ec === 1002 ? '调用太频繁，等几分钟再试'
          : ec === 4 ? '请求被拒（ec=4）：这份 Cookie 的 skey 和 bkn 对不上，重抄一次整行；还可以把网页请求里的 bkn 填进「bkn（可选）」'
            : `qun 接口返回 ec=${ec}${data.errmsg || data.msg ? `（${data.errmsg || data.msg}）` : ''}`;
  return { ec, total, members, error, debug: describeQunPayload(payload, bodyText) };
}

/**
 * 按群号分页拉全员。
 * bkn 先按去掉 `@` 的 skey 算，失败（ec≠0）再换一种写法重试一次。
 */
export async function fetchQunMembers(options: {
  groupCode: string | number;
  /** 直接贴的 Cookie 整行（走 curl 时可以空） */
  cookie: string;
  pageSize?: number;
  max?: number;
  /** 手填 bkn（网页请求里那个数字），填了就不再自己算 */
  bkn?: number | string;
  /** 浏览器「Copy as cURL」整段，给了就照它原样发 */
  curl?: string;
  fetchImpl?: QunFetch;
  endpoint?: string;
}): Promise<QunPullResult> {
  // 优先按「粘贴的 cURL」原样重放：Cookie / bkn / 风控头全是浏览器原样的，最不容易被拒
  const curl = options.curl ? parseCurl(options.curl) : null;
  const groupCode = String(options.groupCode ?? '').trim() || curl?.form.gc || '';
  if (!/^\d{5,12}$/.test(groupCode)) throw new Error('群号不对：只填数字（qun.qq.com 地址里 #gid= 后面那串）');

  const doFetch = (options.fetchImpl ?? (globalThis.fetch as unknown as QunFetch));
  if (typeof doFetch !== 'function') throw new Error('当前 Node 没有 fetch，需要 Node 18+');
  const pageSize = Math.max(10, Math.min(100, Math.trunc(options.pageSize ?? PAGE_SIZE)));
  const max = Math.max(pageSize, Math.trunc(options.max ?? 5000));

  if (curl) return pullViaCurl({ curl, groupCode, pageSize, max, doFetch });

  const info = parseCookieInput(String(options.cookie ?? ''));
  if (!info.cookie) throw new Error('要先粘贴 qun.qq.com 的 Cookie');
  const cookie = info.cookie;
  const skey = info.skey;
  if (!skey) throw new Error('Cookie 里没有 skey，复制的时候要带上 skey / uin（F12 → Network → 任一 qun.qq.com 请求 → 请求头 Cookie 整行）');

  const endpoint = options.endpoint || ENDPOINT;
  // qun.qq.com 网页自己是 st=0&end=40 一页 41 个，跨度再大接口会直接返回空列表。
  // 所以默认就按网页的来，别自作聪明放大。
  const manualBkn = Math.trunc(Number(options.bkn));
  const bkns = Number.isFinite(manualBkn) && manualBkn > 0 ? [manualBkn] : qunBknVariants(skey);

  const request = async (bkn: number, start: number, size = pageSize): Promise<QunPage> => {
    // st/end 两头都算，所以 size 个人对应 end = start + size - 1（0..40 就是 41 个）
    const body = new URLSearchParams({
      gc: groupCode,
      st: String(start),
      end: String(start + size - 1),
      sort: '0',
      bkn: String(bkn),
    }).toString();
    const response = await doFetch(endpoint, {
      method: 'POST',
      headers: {
        Accept: '*/*',
        'Accept-Language': 'zh-CN,zh;q=0.9',
        'Content-Type': 'application/x-www-form-urlencoded',
        Cookie: cookie,
        // 浏览器发 Referer 不会带 #fragment，这里也别带
        Referer: 'https://qun.qq.com/member.html',
        Origin: 'https://qun.qq.com',
        'X-Requested-With': 'XMLHttpRequest',
        'Sec-Fetch-Site': 'same-origin',
        'Sec-Fetch-Mode': 'cors',
        'Sec-Fetch-Dest': 'empty',
        'User-Agent': UA,
      },
      body,
    });
    const text = await response.text();
    if (!response.ok) {
      throw new Error(`qun 接口 HTTP ${response.status}，可能被风控拦了：${text.slice(0, 200)}`);
    }
    let payload: unknown;
    try {
      payload = JSON.parse(text);
    } catch {
      throw new Error(`qun 接口返回的不是 JSON（多半是登录页 / 风控页），Cookie 可能失效：${text.slice(0, 200)}`);
    }
    const page = parseQunResponse(payload, text);
    // 诊断串里带上实际发的参数，用户一贴就能看出是跨度、bkn 还是权限的问题
    page.debug = page.debug
      ? `请求 gc=${groupCode}&st=${start}&end=${start + size - 1}&bkn=${bkn} · ${page.debug}`
      : '';
    return page;
  };

  // 第一页：先按请求的页大小；如果接口「说有人但一条没给」，降档再试 20 / 10
  // （有些群对 st/end 的跨度敏感，100 条一页会返回空列表）
  const sizes = [...new Set([pageSize, 20, 10].map((n) => Math.max(10, Math.min(100, n))))];
  let first: QunPage | null = null;
  let activeSize = pageSize;
  // 第一页试出来的「能用的 bkn」要记住：带不带 @ 算出来的 bkn 不一样，写错就 ec=4 空页；
  // 以前翻页固定用 bkns[0]，第一页靠后面的 bkn 才过的话第二页就全空 → 永远只有第一页。
  let activeBkn = bkns[0]!;
  let lastError = '';
  let lastDebug = '';
  for (const size of sizes) {
    for (const bkn of bkns) {
      const attempt = await request(bkn, 0, size);
      if (attempt.ec !== 0) {
        lastError = attempt.error || `ec=${attempt.ec}`;
        lastDebug = lastDebug || attempt.debug || '';   // 失败也要把接口原话带出去（留第一次的，更贴近网页行为）
        continue;
      }
      if (attempt.members.length || attempt.total === 0) {
        first = attempt;
        activeSize = size;
        activeBkn = bkn;
        break;
      }
      // 记下「有人却没给成员」的那一页，后面好把接口原话带出去
      if (!first) first = attempt;
    }
    if (first && (first.members.length || first.total === 0)) break;
  }
  if (!first) {
    const failure = new Error(lastError || '拉取失败') as Error & { debug?: string };
    failure.debug = lastDebug;
    throw failure;
  }

  const members = [...(first.members ?? [])];
  const reportedTotal = Number(first.total) || 0;   // 接口自称人数，只用于展示，不拿来当终点
  const seen = new Set<string>();                   // 边拉边按 QQ 号去重，重复页才认得出来
  for (const member of members) seen.add(member.uin);
  let start = members.length;
  let pages = 1;
  let barren = 0;
  // 一直要到底：**只认空页**。接口的 count 有时是当前页条数（41），
  // 拿它当总数会第一页就收工——正是「只拉前 41 个」的原因。
  while (members.length < max) {
    let page = await request(activeBkn, start, activeSize);
    if (!page.members.length) {
      // 这一页空了：先换别的 bkn 写法试（带不带 @ 的 bkn 不一样），再换小一点的跨度
      for (const bkn of bkns) {
        if (bkn === activeBkn) continue;
        const retry = await request(bkn, start, activeSize);
        if (retry.members.length) { page = retry; activeBkn = bkn; break; }
      }
    }
    if (!page.members.length) {
      for (const size of sizes) {
        if (size >= activeSize) continue;
        const retry = await request(activeBkn, start, size);
        if (retry.members.length) { page = retry; activeSize = size; break; }
      }
    }
    const rows = page.members ?? [];
    if (!rows.length) break;   // 真空了才收工
    const fresh = rows.filter((member) => {
      if (seen.has(member.uin)) return false;
      seen.add(member.uin);
      return true;
    });
    members.push(...fresh);
    start += rows.length;   // 按接口给的条数往前走，少给也不漏人
    // 接口对越界 st 反复回同一页时，连续两页全是熟人就停，别转圈
    barren = fresh.length === 0 ? barren + 1 : 0;
    if (barren >= 2 || (pages += 1) > 600) break;
    // 一页一请求，页多了容易被判「调用太频繁」（ec=1002），每页之间歇一下
    await new Promise((resolve) => setTimeout(resolve, 120));
  }

  const debug = members.length < max ? first.debug : '';
  return { total: Math.max(reportedTotal, members.length), members, groupCode, debug };
}

/**
 * 用浏览器复制出来的 cURL 原样重放：URL / 请求头 / 表单都照抄，
 * 只把每页的 st/end 换掉，其余（Cookie、bkn、各种风控头）一个字不动。
 */
async function pullViaCurl(args: {
  curl: QunCurl;
  groupCode: string;
  pageSize: number;
  max: number;
  doFetch: QunFetch;
}): Promise<QunPullResult> {
  const { curl, groupCode, pageSize, max, doFetch } = args;
  if (!Object.keys(curl.headers).some((key) => key.toLowerCase() === 'cookie')) {
    throw new Error('这段 cURL 里没有 Cookie 头：F12 → Network → 右键该请求 → Copy → Copy as cURL (bash)，整段粘进来');
  }
  const baseForm: Record<string, string> = { ...curl.form, gc: groupCode };
  delete baseForm.st;
  delete baseForm.end;
  if (!baseForm.sort) baseForm.sort = '0';

  const request = async (start: number, size: number): Promise<QunPage> => {
    const body = new URLSearchParams({ ...baseForm, st: String(start), end: String(start + size - 1) }).toString();
    const response = await doFetch(curl.url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        ...curl.headers,
      },
      body,
    });
    const text = await response.text();
    if (!response.ok) throw new Error(`qun 接口 HTTP ${response.status}：${text.slice(0, 200)}`);
    let payload: unknown;
    try {
      payload = JSON.parse(text);
    } catch {
      throw new Error(`qun 接口返回的不是 JSON（多半是登录页 / 风控页）：${text.slice(0, 200)}`);
    }
    const page = parseQunResponse(payload, text);
    page.debug = page.debug ? `请求 cURL gc=${groupCode}&st=${start}&end=${start + size - 1} · ${page.debug}` : '';
    return page;
  };

  const sizes = [...new Set([pageSize, 20, 10].map((n) => Math.max(10, Math.min(100, n))))];
  let first: QunPage | null = null;
  let activeSize = pageSize;
  let lastError = '';
  let lastDebug = '';
  for (const size of sizes) {
    const attempt = await request(0, size);
    if (attempt.ec !== 0) {
      lastError = attempt.error || `ec=${attempt.ec}`;
      lastDebug = lastDebug || attempt.debug || '';
      continue;
    }
    if (attempt.members.length || attempt.total === 0) { first = attempt; activeSize = size; break; }
    if (!first) first = attempt;
  }
  if (!first) {
    const failure = new Error(lastError || '拉取失败') as Error & { debug?: string };
    failure.debug = lastDebug;
    throw failure;
  }

  const members = [...first.members];
  const reportedTotal = Number(first.total) || 0;   // count 可能是当前页条数，不能当终点
  const seen = new Set<string>();
  for (const member of members) seen.add(member.uin);
  let start = members.length;
  let pages = 1;
  let barren = 0;
  while (members.length < max) {
    let page = await request(start, activeSize);
    if (!page.members.length) {
      for (const size of sizes) {
        if (size >= activeSize) continue;
        const retry = await request(start, size);
        if (retry.members.length) { page = retry; activeSize = size; break; }
      }
    }
    const rows = page.members;
    if (!rows.length) break;
    const fresh = rows.filter((member) => {
      if (seen.has(member.uin)) return false;
      seen.add(member.uin);
      return true;
    });
    members.push(...fresh);
    start += rows.length;
    barren = fresh.length === 0 ? barren + 1 : 0;
    if (barren >= 2 || (pages += 1) > 600) break;
    await new Promise((resolve) => setTimeout(resolve, 120));
  }

  const debug = members.length < max ? first.debug : '';
  return { total: Math.max(reportedTotal, members.length), members, groupCode, debug };
}

/** 把 uin 列表切成服务端批量查询用的块，导入时按块查已有档案。 */
export function chunkUins(uins: string[], size = 200): string[][] {
  const chunks: string[][] = [];
  for (let i = 0; i < uins.length; i += size) chunks.push(uins.slice(i, i + size));
  return chunks;
}

/**
 * 解析粘贴进来的成员列表：JSON（数组 / {members:[...]}）或 CSV / TSV 文本。
 * CSV 认表头（QQ号 / 群名片 / 昵称 / 身份 / 入群时间 / 最后发言），没表头就按这个顺序读。
 */
export function parseQunText(text: string): QunMember[] {
  const raw = String(text ?? '').trim();
  if (!raw) return [];
  if (raw.startsWith('[') || raw.startsWith('{')) {
    try {
      const payload = JSON.parse(raw) as unknown;
      const box = (payload ?? {}) as QunResponse;
      const rows = Array.isArray(payload) ? payload
        : Array.isArray(box.members) ? box.members
          : Array.isArray(box.mems) ? box.mems
            : Array.isArray(box.member_list) ? box.member_list
              : Array.isArray(box.data?.members) ? box.data.members
                : null;
      if (Array.isArray(rows)) {
        return rows.map((row) => normalizeQunMember(row as Record<string, unknown>)).filter((row): row is QunMember => !!row);
      }
    } catch {
      /* 落到文本解析 */
    }
  }

  const lines = raw.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  if (!lines.length) return [];
  const delimiter = lines[0]!.includes('\t') ? '\t' : lines[0]!.includes(',') ? ',' : /\s{2,}/;
  const split = (line: string): string[] => (typeof delimiter === 'string'
    ? line.split(delimiter).map((cell) => cell.trim().replace(/^"|"$/g, ''))
    : line.split(delimiter).map((cell) => cell.trim()));

  const head = split(lines[0]!).map((cell) => cell.toLowerCase());
  const hasHeader = head.some((cell) => /uin|qq|群名片|昵称|身份|入群/.test(cell));
  const indexOf = (...keys: string[]): number => {
    for (const key of keys) {
      const index = head.findIndex((cell) => cell.includes(key.toLowerCase()));
      if (index >= 0) return index;
    }
    return -1;
  };
  const cols = hasHeader
    ? {
      uin: indexOf('uin', 'qq号', 'qq'),
      card: indexOf('群名片', 'card', '名片'),
      nick: indexOf('昵称', 'nick', 'name'),
      role: indexOf('身份', '角色', 'role'),
      join: indexOf('入群', 'join'),
      last: indexOf('最后发言', 'last'),
    }
    : { uin: 0, card: 1, nick: 2, role: 3, join: 4, last: 5 };

  const out: QunMember[] = [];
  for (const line of (hasHeader ? lines.slice(1) : lines)) {
    const cells = split(line);
    const row: Record<string, unknown> = {};
    if (cols.uin >= 0) row.uin = cells[cols.uin];
    if (cols.card >= 0) row.card = cells[cols.card];
    if (cols.nick >= 0) row.nickname = cells[cols.nick];
    if (cols.role >= 0) row.role = cells[cols.role];
    if (cols.join >= 0) row.joinAt = cells[cols.join];
    if (cols.last >= 0) row.lastSpeakAt = cells[cols.last];
    const member = normalizeQunMember(row);
    if (member) out.push(member);
  }
  return out;
}
