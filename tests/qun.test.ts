import assert from 'node:assert/strict';
import test from 'node:test';
import {
  cookieValue, fetchQunMembers, normalizeQunMember, parseCookieInput, parseCurl, parseQunResponse, parseQunText, qunBkn, qunBknVariants,
} from '../src/qun';

function fakeFetch(handler: (body: string, headers: Record<string, string>) => unknown) {
  const calls: Array<{ body: string; headers: Record<string, string> }> = [];
  const impl = async (_url: string, init: Record<string, unknown>) => {
    const body = String(init.body ?? '');
    const headers = (init.headers ?? {}) as Record<string, string>;
    calls.push({ body, headers });
    const payload = handler(body, headers);
    return {
      ok: true,
      status: 200,
      text: async () => (typeof payload === 'string' ? payload : JSON.stringify(payload)),
    };
  };
  return { impl: impl as never, calls };
}

test('Q 群管家：bkn 算法、变体与 Cookie 取值', () => {
  assert.equal(qunBkn(''), 5381 & 0x7fffffff);
  assert.equal(qunBkn('abc'), qunBkn('abc'));
  assert.ok(qunBkn('abc') > 0 && qunBkn('abc') <= 0x7fffffff);
  const variants = qunBknVariants('@abc');
  assert.equal(variants.length, 2);
  assert.notEqual(variants[0], variants[1]);
  assert.deepEqual(qunBknVariants('   '), []);

  const cookie = 'pgv_pvid=123; uin=o0123456789; skey=@AbCdEf; p_skey=xyz==; ';
  assert.equal(cookieValue(cookie, 'skey'), '@AbCdEf');
  assert.equal(cookieValue(cookie, 'uin'), 'o0123456789');
  assert.equal(cookieValue(cookie, 'missing'), '');
});

test('Q 群管家：单行归一（身份、时间、非法值）', () => {
  const row = normalizeQunMember({
    uin: '10001', nick: '南瓜头', card: '南瓜', role: 1,
    join_time: 1700000000, last_speak_time: 1765000000, level: 3, point: '12',
  });
  assert.ok(row);
  assert.equal(row!.uin, '10001');
  assert.equal(row!.nickname, '南瓜头');
  assert.equal(row!.card, '南瓜');
  assert.equal(row!.role, 1);
  assert.match(row!.joinAt ?? '', /^2023-11-1[45] \d{2}:\d{2}:\d{2}$/);
  assert.equal(row!.level, 3);
  assert.equal(row!.points, 12);

  const owner = normalizeQunMember({ uin: 10042, role: '群主', card: '' });
  assert.equal(owner!.role, 2);
  assert.equal(owner!.joinAt, null);

  const fromText = normalizeQunMember({ 'QQ号': '20002', '群名片': '鱼片', '身份': '管理员', '入群时间': '2024-03-01 12:00:00' });
  assert.equal(fromText!.uin, '20002');
  assert.equal(fromText!.role, 1);
  assert.equal(fromText!.joinAt, '2024-03-01 12:00:00');

  assert.equal(normalizeQunMember({ uin: 'abc' }), null);
  assert.equal(normalizeQunMember({ uin: 12 }), null);
  assert.equal(normalizeQunMember({} as Record<string, unknown>), null);
});

test('Q 群管家：接口返回解析与错误提示', () => {
  const ok = parseQunResponse({ ec: 0, count: 2, members: [{ uin: 10001 }, { uin: 10002 }, { uin: 'x' }] });
  assert.equal(ok.ec, 0);
  assert.equal(ok.total, 2);
  assert.equal(ok.members.length, 2);
  assert.equal(ok.error, '');

  const expired = parseQunResponse({ ec: 1000 });
  assert.match(expired.error, /Cookie 无效/);
  const denied = parseQunResponse({ ec: 1001 });
  assert.match(denied.error, /管理权限/);
});

test('Q 群管家：粘贴文本解析（JSON / CSV / TSV / 无表头）', () => {
  const json = JSON.stringify([{ uin: 10001, card: '南瓜', nick: '南瓜头', role: 2 }]);
  assert.equal(parseQunText(json).length, 1);
  assert.equal(parseQunText(json)[0]!.role, 2);

  const wrapped = JSON.stringify({ ec: 0, members: [{ uin: 10002, card: '鱼片' }, { uin: 'bad' }] });
  assert.equal(parseQunText(wrapped).length, 1);

  const withHeader = [
    'QQ号,群名片,昵称,身份,入群时间,最后发言',
    '10001,南瓜,南瓜头,群主,2024-03-01 12:00:00,2026-12-09 20:00:00',
    '10002,鱼片,小鱼,成员,2024-05-01 08:00:00,',
    '---,不该被认成QQ号,,成员,,',
  ].join('\n');
  const rows = parseQunText(withHeader);
  assert.equal(rows.length, 2);
  assert.equal(rows[0]!.card, '南瓜');
  assert.equal(rows[0]!.role, 2);
  assert.equal(rows[1]!.lastSpeakAt, null);

  const noHeader = '10003\t小虾\t虾米\t0\n10004\t蟹黄\t蟹\t1';
  const plain = parseQunText(noHeader);
  assert.equal(plain.length, 2);
  assert.equal(plain[0]!.card, '小虾');
  assert.equal(plain[1]!.role, 1);
  assert.equal(parseQunText('').length, 0);
});

test('Q 群管家：分页拉取、bkn 重试与 Cookie 校验', async () => {
  const page = fakeFetch(() => ({
    ec: 0,
    count: 2,
    members: [{ uin: 10001, card: '南瓜' }, { uin: 10002, card: '鱼片' }],
  }));
  const pulled = await fetchQunMembers({
    groupCode: '1105621074',
    cookie: 'uin=o0123; skey=@abc',
    pageSize: 10,
    fetchImpl: page.impl,
  });
  assert.equal(pulled.total, 2);
  assert.equal(pulled.members.length, 2);
  assert.equal(pulled.groupCode, '1105621074');
  assert.equal(page.calls.length, 3);  // 拿满后再撞一次空页确认，才肯收工
  assert.match(page.calls[0]!.body, /gc=1105621074/);
  assert.match(page.calls[0]!.body, new RegExp(`bkn=${qunBkn('abc')}`));
  assert.match(page.calls[0]!.headers.Cookie, /skey=@abc/);

  // 第一种 bkn 写法被拒（ec=1000），换带 @ 的再试一次
  let attempt = 0;
  const retry = fakeFetch(() => {
    attempt += 1;
    return attempt === 1 ? { ec: 1000 } : { ec: 0, count: 1, members: [{ uin: 10003, card: '阿三' }] };
  });
  const second = await fetchQunMembers({
    groupCode: '1105621074', cookie: 'skey=@abc', pageSize: 10, fetchImpl: retry.impl,
  });
  assert.equal(second.members.length, 1);
  assert.equal(retry.calls.length, 4);   // 首页换 bkn 重试 + 后续两页全是熟人就停

  // 多页：第一页 2 人、总数 3 → 还要再拉一页；第三页空了才收工
  let round = 0;
  const paged = fakeFetch(() => {
    round += 1;
    return round === 1
      ? { ec: 0, count: 3, members: [{ uin: 20001 }, { uin: 20002 }] }
      : round === 2
        ? { ec: 0, count: 3, members: [{ uin: 20003 }] }
        : { ec: 0, count: 3, members: [] };
  });
  const many = await fetchQunMembers({
    groupCode: '1105621074', cookie: 'skey=abc', pageSize: 2, fetchImpl: paged.impl,
  });
  assert.equal(many.members.length, 3);
  assert.equal(paged.calls.length, 3);
  assert.match(paged.calls[1]!.body, /st=2/);

  await assert.rejects(() => fetchQunMembers({ groupCode: '1105621074', cookie: '' }), /Cookie/);
  await assert.rejects(() => fetchQunMembers({ groupCode: '1105621074', cookie: 'uin=1' }), /skey/);
  await assert.rejects(() => fetchQunMembers({ groupCode: 'abc', cookie: 'skey=abc' }), /群号/);
});

test('Q 群管家：Cookie 整行容错解析', () => {
  // 标准写法
  const plain = parseCookieInput('uin=o0123456789; skey=@AbCdEf');
  assert.equal(plain.uin, '0123456789');
  assert.equal(plain.skey, '@AbCdEf');
  assert.deepEqual(plain.missing, []);

  // 带 `Cookie:` 前缀、引号、多行（整段 Request Headers）
  const messy = parseCookieInput(
    'Cookie: uin=o0123456789; skey=@AbCdEf; p_skey=xyz==; pgv_pvid=1\n' +
    'Referer: https://qun.qq.com/member.html#gid=1105621074\n' +
    'User-Agent: Chrome',
  );
  assert.equal(messy.uin, '0123456789');
  assert.equal(messy.skey, '@AbCdEf');
  assert.match(messy.cookie, /skey=@AbCdEf/);
  assert.ok(!/Referer/.test(messy.cookie));

  // 只给 p_uin / p_skey 时补标准键
  const derived = parseCookieInput('p_uin=o123456; p_skey=@Zz9');
  assert.equal(derived.uin, '123456');
  assert.equal(derived.skey, '@Zz9');
  assert.match(derived.cookie, /uin=o123456/);

  // 缺 skey 要报出来，而不是拿一串没用的键去请求
  const bad = parseCookieInput('uin=o0123456789; pgv_pvid=1');
  assert.equal(bad.skey, '');
  assert.deepEqual(bad.missing, ['skey']);

  assert.equal(parseCookieInput('').cookie, '');
  assert.deepEqual(parseCookieInput('').missing, ['uin', 'skey']);
});

test('Q 群管家：页大小被拒时自动降档，并带上接口原话', async () => {
  const spans: number[] = [];
  const page = fakeFetch((body) => {
    const st = Number(/st=(\d+)/.exec(body)?.[1] ?? 0);
    const end = Number(/end=(\d+)/.exec(body)?.[1] ?? 0);
    spans.push(end - st + 1);  // st/end 是闭区间，覆盖条数 = end - st + 1
    if (end - st + 1 > 20) return { ec: 0, count: 3, members: [] };  // 跨度太大 → 空列表
    if (st >= 3) return { ec: 0, count: 3, members: [] };             // 拉完了，空页才停
    return { ec: 0, count: 3, members: [{ uin: 30001 }, { uin: 30002 }, { uin: 30003 }] };
  });
  const pulled = await fetchQunMembers({
    groupCode: '1105621074', cookie: 'uin=o1; skey=abc', pageSize: 100, fetchImpl: page.impl,
  });
  assert.deepEqual(spans.slice(0, 2), [100, 20]);
  assert.equal(pulled.members.length, 3);
  assert.equal(pulled.total, 3);

  // 全空的时候要把 ec / count / keys / body 带回去，别只回 0 条让人猜
  const empty = fakeFetch(() => ({ ec: 0, count: 0, members: [], unknown_field: 1 }));
  const none = await fetchQunMembers({
    groupCode: '1105621074', cookie: 'skey=@abc', pageSize: 100, fetchImpl: empty.impl,
  });
  assert.equal(none.members.length, 0);
  assert.match(none.debug, /ec=0 count=0 成员=0/);
  assert.match(none.debug, /unknown_field/);

  // mems / 包一层 data 的返回也要认
  const alt = fakeFetch(() => ({ ec: 0, count: 2, mems: [{ uin: 40001 }, { uin: 40002 }] }));
  const altPulled = await fetchQunMembers({
    groupCode: '1105621074', cookie: 'skey=@abc', fetchImpl: alt.impl,
  });
  assert.equal(altPulled.members.length, 2);
});

test('Q 群管家：一页 41 个（st=0&end=40），循环拉到拿满为止', async () => {
  const total = 100;
  const bodies: string[] = [];
  const impl = fakeFetch((body) => {
    bodies.push(body);
    const st = Number(/st=(\d+)/.exec(body)?.[1] ?? 0);
    const end = Number(/end=(\d+)/.exec(body)?.[1] ?? 0);
    const members = [];
    for (let i = st; i <= Math.min(end, total - 1); i += 1) members.push({ uin: 60000 + i });
    return { ec: 0, count: total, members };
  });
  const pulled = await fetchQunMembers({
    groupCode: '1105621074', cookie: 'uin=o1; skey=abc', max: 100, fetchImpl: impl.impl,
  });
  assert.equal(pulled.members.length, 100);
  assert.equal(pulled.total, 100);
  assert.equal(bodies.length, 3);
  assert.match(bodies[0]!, /st=0&end=40/);
  assert.match(bodies[1]!, /st=41&end=81/);
  assert.match(bodies[2]!, /st=82&end=122/);
});

test('Q 群管家：全失败时错误里带实际请求参数与接口原话', async () => {
  const impl = fakeFetch(() => ({ ec: 1000, errmsg: '未登录' }));
  await assert.rejects(
    () => fetchQunMembers({ groupCode: '1105621074', cookie: 'uin=o1; skey=abc', fetchImpl: impl.impl }),
    (error: Error & { debug?: string }) => {
      assert.match(error.message, /Cookie 无效或已过期/);
      assert.match(error.debug || '', /请求 gc=1105621074&st=0&end=40&bkn=\d+/);
      assert.match(error.debug || '', /ec=1000/);
      return true;
    },
  );
});

test('Q 群管家：默认按网页的 41 一页，手填 bkn 优先用', async () => {
  const bodies: string[] = [];
  const impl = fakeFetch((body) => {
    bodies.push(body);
    return { ec: 0, count: 1, members: [{ uin: 50001 }] };
  });
  await fetchQunMembers({ groupCode: '1105621074', cookie: 'uin=o1; skey=abc', fetchImpl: impl.impl });
  assert.match(bodies[0]!, /st=0&end=40&sort=0/);

  // 手填 bkn（网页请求里那个数）时不再自己算，第一个请求就带它
  const manual = fakeFetch((body) => {
    bodies.push(body);
    return { ec: 0, count: 1, members: [{ uin: 50002 }] };
  });
  await fetchQunMembers({
    groupCode: '1105621074', cookie: 'uin=o1; skey=abc', bkn: 1564303409, fetchImpl: manual.impl,
  });
  assert.match(bodies[bodies.length - 1]!, /bkn=1564303409/);
});

test('Q 群管家：粘贴 cURL 原样重放（只换 st/end）', async () => {
  const sample = "curl 'https://qun.qq.com/cgi-bin/qun_mgr/search_group_members' \\\n" +
    "  -H 'accept: */*' \\\n" +
    "  -H 'cookie: uin=o0123456789; skey=@AbCdEf; p_skey=xyz' \\\n" +
    "  -H 'referer: https://qun.qq.com/member.html' \\\n" +
    "  -H 'content-length: 46' \\\n" +
    "  --data-raw 'gc=1105621074&st=0&end=40&sort=0&bkn=1564303409'";

  const parsed = parseCurl(sample)!;
  assert.equal(parsed.url, 'https://qun.qq.com/cgi-bin/qun_mgr/search_group_members');
  assert.match(parsed.headers.cookie!, /skey=@AbCdEf/);
  assert.equal(parsed.form.bkn, '1564303409');
  assert.equal(parsed.form.gc, '1105621074');
  // content-length 交给 fetch 自己算，不能照抄
  assert.equal(Object.keys(parsed.headers).some((key) => /^content-length$/i.test(key)), false);
  assert.equal(parseCurl('not a curl'), null);

  const seen: Array<{ url: string; body: string; headers: Record<string, string> }> = [];
  const impl = (async (url: string, init: Record<string, unknown>) => {
    seen.push({ url, body: String(init.body ?? ''), headers: (init.headers ?? {}) as Record<string, string> });
    return {
      ok: true,
      status: 200,
      text: async () => JSON.stringify({ ec: 0, count: 2, members: [{ uin: 70001 }, { uin: 70002 }] }),
    };
  }) as never;

  const pulled = await fetchQunMembers({ groupCode: '1105621074', cookie: '', curl: sample, fetchImpl: impl });
  assert.equal(pulled.members.length, 2);
  assert.equal(seen.length, 3);   // 第一页 + 连续两页重复确认
  assert.equal(seen[0]!.url, parsed.url);
  assert.match(seen[0]!.headers.cookie!, /skey=@AbCdEf/);
  assert.match(seen[0]!.body, /gc=1105621074/);
  assert.match(seen[0]!.body, /st=0&end=40/);
  assert.match(seen[0]!.body, /bkn=1564303409/);
});

test('Q 群管家：接口 count 只报当前页条数时也要一直拉到底', async () => {
  const total = 120;
  const bodies: string[] = [];
  const impl = fakeFetch((body) => {
    bodies.push(body);
    const st = Number(/st=(\d+)/.exec(body)?.[1] ?? 0);
    const end = Number(/end=(\d+)/.exec(body)?.[1] ?? 0);
    const members = [];
    for (let i = st; i <= Math.min(end, total - 1); i += 1) members.push({ uin: 80000 + i });
    // 真实接口踩过的坑：count 是当前页条数（41），不是全群总数
    return { ec: 0, count: members.length, members };
  });
  const pulled = await fetchQunMembers({
    groupCode: '1105621074', cookie: 'uin=o1; skey=abc', max: 200, fetchImpl: impl.impl,
  });
  assert.equal(pulled.members.length, 120);
  assert.equal(pulled.total, 120);
  // 41 + 41 + 38 拿满，再撞一次空页 + 两次降档确认，才肯收工
  assert.equal(bodies.length, 6);
  assert.match(bodies[3]!, /st=120&end=160/);
});

test('Q 群管家：第一页靠「带 @ 的 bkn」才过时，翻页继续用它（不再永远只有第一页）', async () => {
  const goodBkn = qunBkn('@abc');
  const badBkn = qunBkn('abc');
  assert.notEqual(goodBkn, badBkn);
  const log: string[] = [];
  const impl = fakeFetch((body) => {
    const bkn = Number(/bkn=(\d+)/.exec(body)?.[1] ?? 0);
    const st = Number(/st=(\d+)/.exec(body)?.[1] ?? 0);
    const end = Number(/end=(\d+)/.exec(body)?.[1] ?? 0);
    const kind = bkn === goodBkn ? 'good' : (bkn === badBkn ? 'bad' : `other:${bkn}`);
    log.push(`${st}|${kind}`);
    if (bkn !== goodBkn) return { ec: 4 };  // 不带 @ 的 bkn 被接口拒
    const members = [];
    for (let i = st; i <= Math.min(end, 24); i += 1) members.push({ uin: 80000 + i });
    return { ec: 0, count: 25, members };
  });
  const pulled = await fetchQunMembers({
    groupCode: '1105621074', cookie: 'uin=o1; skey=@abc', pageSize: 10, fetchImpl: impl.impl,
  });
  assert.equal(pulled.members.length, 25, '后面几页都要拉回来');
  // 第一页试过 bad → good；之后真正拉到人的页（st=10、20）只能是 good
  // （以前固定用 bkns[0]=bad，第二页拿到 ec=4 空页就收工，永远只出第一页）
  const later = log.filter((item) => item.startsWith('10|') || item.startsWith('20|'));
  assert.equal(later.length, 2);
  assert.ok(later.every((item) => item.endsWith('|good')), '翻页沿用第一页试出来的 bkn：' + log.join(','));
});

test('Q 群导入写库的 SQL 里不能残留 @@ 占位符（否则 MySQL 报 Unknown system variable）', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const src = fs.readFileSync(path.resolve(process.cwd(), 'src/db.ts'), 'utf8');
  const leftovers = src.split('\n').map((line, i) => ({ line: i + 1, text: line })).filter((item) => item.text.includes('@@'));
  assert.deepEqual(leftovers.slice(0, 3), [], '还有 @@ 占位符没换成反引号：' + leftovers.slice(0, 3).map((x) => x.line).join(','));
});
