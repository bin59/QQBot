import { parseCookieInput, parseCurl, qunBknVariants } from './auth';
import type { QunCurl } from './auth';
import { parseQunResponse } from './parse';
import type { QunPage } from './parse';
import { ENDPOINT, UA } from './types';
import type { QunFetch, QunPullResult } from './types';
import { PAGE_SIZE } from './types';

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

