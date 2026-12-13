import assert from 'node:assert/strict';
import test from 'node:test';
import { Logger } from '../src/logger';
import type { BotDatabase, ScheduleOverview, ScheduleRow } from '../src/db';
import type { QQBot } from '../src/bot';
import type { OutgoingMessage, Scene } from '../src/types';
import { describeContent, handleScheduleApi, normalizeSpec } from '../src/features/scheduleapi';
import { toMysqlDate } from '../src/timeutil';

const logger = new Logger('error');
const FROM = Date.parse('2026-12-10T13:30:00+08:00'); // 北京时间 21:30

function row(patch: Partial<ScheduleRow> = {}): ScheduleRow {
  return {
    id: 1,
    scene: 'group' as Scene,
    openid: 'G1',
    kind: 'daily',
    spec: '08:00',
    content: '早安',
    enabled: true,
    nextRun: '2026-12-11 08:00:00',
    lastRun: '',
    createdBy: 'U1',
    createdAt: '2026-12-10 12:00:00',
    ...patch,
  };
}

function makeDb(seed: ScheduleRow[] = []) {
  const rows: ScheduleRow[] = seed.map((item) => ({ ...item }));
  const sent: Array<{ scene: string; openid: string; message: OutgoingMessage }> = [];
  let seq = seed.reduce((max, item) => Math.max(max, item.id), 0);

  const db = {
    rows,
    sent,
    async listSchedules(filter: any = {}, limit = 50, offset = 0): Promise<ScheduleRow[]> {
      const hit = rows
        .filter((item) => !filter.scene || item.scene === filter.scene)
        .filter((item) => !filter.kind || item.kind === filter.kind)
        .filter((item) => filter.enabled === true ? item.enabled : filter.enabled === false ? !item.enabled : true)
        .filter((item) => !filter.contentType || (
          filter.contentType === 'text'
            ? !/^(activity|morning|night):/.test(item.content)
            : item.content.startsWith(`${filter.contentType}:`)
        ))
        .filter((item) => !filter.activityId || item.content.startsWith(`activity:${filter.activityId}:`))
        .filter((item) => !filter.keyword || item.content.includes(filter.keyword) || item.openid.includes(filter.keyword));
      return hit.slice(offset, offset + limit);
    },
    async listAllActivities(): Promise<any[]> {
      return [
        { id: 12, title: '周末挖矿比赛', status: 'open' },
        { id: 9, title: '建筑大赛', status: 'ended' },
      ];
    },
    async countSchedules(filter: any = {}): Promise<number> {
      return (await db.listSchedules(filter, 1000, 0)).length;
    },
    async getSchedule(id: number): Promise<ScheduleRow | null> {
      return rows.find((item) => item.id === id) ?? null;
    },
    async addSchedule(input: any): Promise<ScheduleRow> {
      seq += 1;
      const created = row({ ...input, id: seq, lastRun: '', createdAt: '2026-12-10 21:30:00' });
      rows.push(created);
      return created;
    },
    async updateSchedule(id: number, patch: any): Promise<number> {
      const target = rows.find((item) => item.id === id);
      if (!target) return 0;
      Object.assign(target, patch);
      return 1;
    },
    async updateScheduleRun(id: number, nextRun: string | null, enabled = true): Promise<void> {
      const target = rows.find((item) => item.id === id);
      if (!target) return;
      target.nextRun = nextRun ?? '';
      target.enabled = enabled;
      target.lastRun = '2026-12-10 21:31:00';
    },
    async deleteSchedule(id: number): Promise<number> {
      const before = rows.length;
      const index = rows.findIndex((item) => item.id === id);
      if (index >= 0) rows.splice(index, 1);
      return before - rows.length;
    },
    async scheduleOverview(): Promise<ScheduleOverview> {
      return {
        total: rows.length,
        enabled: rows.filter((item) => item.enabled).length,
        disabled: rows.filter((item) => !item.enabled).length,
        atCount: rows.filter((item) => item.kind === 'at').length,
        dailyCount: rows.filter((item) => item.kind === 'daily').length,
        everyCount: rows.filter((item) => item.kind === 'every').length,
        soon: rows.filter((item) => item.enabled && item.nextRun.startsWith('2026-12-11')).length,
        nextAt: '2026-12-11 08:00:00',
      };
    },
  };
  return db;
}

/** 只会用 sendTo 的假 bot。 */
function makeBot() {
  const sent: OutgoingMessage[] = [];
  const bot = {
    sent,
    async sendTo(scene: string, openid: string, message: OutgoingMessage): Promise<void> {
      sent.push(message);
    },
    async reply(): Promise<void> {},
  };
  return bot;
}

function call(db: any, bot: any, pathname: string, options: {
  method?: string; query?: Record<string, string>; body?: Record<string, any>;
} = {}) {
  const query = new URLSearchParams(options.query ?? {});
  return handleScheduleApi({
    method: options.method ?? 'GET',
    pathname,
    query,
    body: options.body ?? {},
    bot: bot as unknown as QQBot,
    db: db as unknown as BotDatabase,
    log: logger,
  });
}

// ---------- 内容识别 ----------

test('内容识别：早安 / 晚安 / 活动提醒 / 普通文本', () => {
  assert.equal(describeContent('morning:daily').kind, 'morning');
  assert.match(describeContent('morning:daily').label, /走图库/);
  assert.match(describeContent('morning:daily|https://a.png').label, /自定义配图/);
  assert.equal(describeContent('night:daily').kind, 'night');
  assert.equal(describeContent('activity:12:start').label, '📅 活动 #12 · 开始');
  assert.equal(describeContent('activity:12:signup').label, '📅 活动 #12 · 报名截止');
  assert.equal(describeContent('activity:12:before:30').label, '📅 活动 #12 · 开始前 30 分钟');
  // preview 要说人话，不能把 morning:daily 这种内部串直接甩给用户
  assert.match(describeContent('morning:daily').preview, /图库/);
  assert.match(describeContent('morning:daily|https://a.png').preview, /写死的链接/);
  assert.match(describeContent('night:daily').preview, /图库/);
  assert.match(describeContent('activity:12:start').preview, /活动 #12/);
  assert.equal(describeContent('今晚八点开黑').preview, '今晚八点开黑');
  const text = describeContent('今晚八点开黑');
  assert.equal(text.kind, 'text');
  assert.equal(text.label, '💬 普通消息');
});

test('内容识别：长文本截断到 60 字，不撑破卡片', () => {
  const long = 'x'.repeat(120);
  assert.equal(describeContent(long).preview.length, 61);
});

// ---------- 时间校验 ----------

test('时间校验：每天 / 每隔 / 一次性', () => {
  const daily = normalizeSpec('daily', '08:00', FROM);
  assert.ok(daily.ok);
  if (daily.ok) {
    assert.equal(daily.spec, '08:00');
    assert.equal(daily.next, '2026-12-11 08:00:00');
  }

  // 21:30 时写 22:00 就是今天
  const today = normalizeSpec('daily', '22:00', FROM);
  assert.ok(today.ok);
  if (today.ok) assert.equal(today.next, '2026-12-10 22:00:00');

  const every = normalizeSpec('every', '30', FROM);
  assert.ok(every.ok);
  if (every.ok) {
    assert.equal(every.spec, '30');
    assert.equal(every.next, toMysqlDate(FROM + 30 * 60_000));
  }

  const at = normalizeSpec('at', '2026-12-12T20:00', FROM);
  assert.ok(at.ok);
  if (at.ok) assert.equal(at.next, '2026-12-12 20:00:00');
});

test('时间校验：非法值全部挡住，别写出跑不起来的任务', () => {
  assert.equal(normalizeSpec('daily', '25:00', FROM).ok, false);
  assert.equal(normalizeSpec('daily', '8', FROM).ok, false);
  assert.equal(normalizeSpec('every', '0', FROM).ok, false);
  assert.equal(normalizeSpec('every', 'abc', FROM).ok, false);
  assert.equal(normalizeSpec('every', '99999', FROM).ok, false);
  // 一次性必须是未来
  assert.equal(normalizeSpec('at', '2026-12-01T10:00', FROM).ok, false);
  assert.equal(normalizeSpec('at', '不是时间', FROM).ok, false);
});

// ---------- 接口 ----------

test('列表：分页、筛选、视图字段都在', async () => {
  const db = makeDb([
    row({ id: 1, content: 'morning:daily', nextRun: '2026-12-11 08:00:00' }),
    row({ id: 2, content: 'night:daily', spec: '23:30', nextRun: '2026-12-10 23:30:00' }),
    row({ id: 3, scene: 'c2c', content: '记得喝水', kind: 'every', spec: '120', enabled: false }),
  ]);
  const bot = makeBot();

  const all = await call(db, bot, '/api/schedule/list', { query: { page: '1', size: '2' } });
  assert.equal(all!.status, 200);
  const data = all!.data as any;
  assert.equal(data.total, 3);
  assert.equal(data.pages, 2);
  assert.equal(data.items.length, 2);
  assert.ok(data.items[0].contentLabel);
  assert.equal(typeof data.items[0].untilNext, 'number');

  const group = await call(db, bot, '/api/schedule/list', { query: { scene: 'group' } });
  assert.equal((group!.data as any).total, 2);

  const off = await call(db, bot, '/api/schedule/list', { query: { enabled: '0' } });
  assert.equal((off!.data as any).total, 1);
  assert.equal((off!.data as any).items[0].id, 3);

  const kw = await call(db, bot, '/api/schedule/list', { query: { keyword: 'night' } });
  assert.equal((kw!.data as any).total, 1);
});

test('概况：类型拆分与启用数', async () => {
  const db = makeDb([
    row({ id: 1, kind: 'daily' }),
    row({ id: 2, kind: 'at', enabled: false }),
    row({ id: 3, kind: 'every' }),
  ]);
  const result = await call(db, makeBot(), '/api/schedule/overview');
  const o = (result!.data as any).overview;
  assert.equal(o.total, 3);
  assert.equal(o.enabled, 2);
  assert.equal(o.disabled, 1);
  assert.equal(o.atCount, 1);
  assert.equal(o.dailyCount, 1);
  assert.equal(o.everyCount, 1);
});

test('新建：缺字段报错，正常则落库并算出下次执行', async () => {
  const db = makeDb();
  const bot = makeBot();

  const noOpenid = await call(db, bot, '/api/schedule/create', {
    method: 'POST', body: { scene: 'group', kind: 'daily', spec: '08:00', content: '早安' },
  });
  assert.equal(noOpenid!.status, 400);

  const badKind = await call(db, bot, '/api/schedule/create', {
    method: 'POST', body: { scene: 'group', openid: 'G1', kind: 'weekly', spec: '08:00', content: '早安' },
  });
  assert.equal(badKind!.status, 400);

  const ok = await call(db, bot, '/api/schedule/create', {
    method: 'POST',
    body: { scene: 'group', openid: 'G1', kind: 'daily', spec: '08:00', content: 'morning:daily' },
  });
  assert.equal(ok!.status, 200);
  const item = (ok!.data as any).item;
  assert.equal(item.contentType, 'morning');
  assert.equal(item.enabled, true);
  assert.ok(item.nextRun);
  assert.equal(db.rows.length, 1);
});

test('新建：可以建一条停用的草稿', async () => {
  const db = makeDb();
  const result = await call(db, makeBot(), '/api/schedule/create', {
    method: 'POST',
    body: { scene: 'group', openid: 'G1', kind: 'every', spec: '60', content: '提醒喝水', enabled: false },
  });
  assert.equal((result!.data as any).item.enabled, false);
});

test('修改：改内容不动时间，改时间会重算下次执行', async () => {
  const db = makeDb([row({ id: 7, content: '早安', spec: '08:00' })]);
  const bot = makeBot();

  const content = await call(db, bot, '/api/schedule/update', {
    method: 'POST', body: { id: 7, content: 'morning:daily' },
  });
  assert.equal(content!.status, 200);
  assert.equal((content!.data as any).item.content, 'morning:daily');
  assert.equal(db.rows[0]!.spec, '08:00');

  const spec = await call(db, bot, '/api/schedule/update', {
    method: 'POST', body: { id: 7, kind: 'daily', spec: '07:30' },
  });
  assert.equal(spec!.status, 200);
  assert.equal(db.rows[0]!.spec, '07:30');
  assert.equal(db.rows[0]!.nextRun, normalizeSpec('daily', '07:30').next);

  const bad = await call(db, bot, '/api/schedule/update', {
    method: 'POST', body: { id: 7, kind: 'daily', spec: '99:99' },
  });
  assert.equal(bad!.status, 400);

  const missing = await call(db, bot, '/api/schedule/update', {
    method: 'POST', body: { id: 999, content: 'x' },
  });
  assert.equal(missing!.status, 404);
});

test('开关：重新启用时，过点的任务会自动往后推', async () => {
  const db = makeDb([row({ id: 5, spec: '08:00', enabled: false, nextRun: '2026-01-01 08:00:00' })]);
  const result = await call(db, makeBot(), '/api/schedule/toggle', {
    method: 'POST', body: { id: 5, enabled: true },
  });
  assert.equal(result!.status, 200);
  assert.equal(db.rows[0]!.enabled, true);
  // 不能还停在 1 月，必须重算到未来
  assert.ok(db.rows[0]!.nextRun > '2026-12-10 21:30:00');
});

test('立即执行：真发一条，然后按类型算下次', async () => {
  const db = makeDb([row({ id: 9, content: '今晚八点开黑', kind: 'every', spec: '60' })]);
  const bot = makeBot();
  const result = await call(db, bot, '/api/schedule/run', { method: 'POST', body: { id: 9 } });
  assert.equal(result!.status, 200);
  assert.equal(bot.sent.length, 1);
  assert.equal(bot.sent[0]!.content, '今晚八点开黑');
  assert.equal((result!.data as any).sent, 'text');
  // 跑完要记 last_run 并排下次
  assert.equal(db.rows[0]!.lastRun, '2026-12-10 21:31:00');
  assert.ok(db.rows[0]!.nextRun);
});

test('立即执行：发不出去时返回 500 并带原因', async () => {
  const db = makeDb([row({ id: 3, content: '会失败的' })]);
  const bot = {
    async sendTo(): Promise<void> { throw new Error('群里被禁言了'); },
  };
  const result = await call(db, bot, '/api/schedule/run', { method: 'POST', body: { id: 3 } });
  assert.equal(result!.status, 500);
  assert.match((result!.data as any).error, /群里被禁言了/);
});

test('删除：删得掉，删不存在的报 404', async () => {
  const db = makeDb([row({ id: 4 })]);
  const first = await call(db, makeBot(), '/api/schedule/delete', { method: 'POST', body: { id: 4 } });
  assert.equal(first!.status, 200);
  assert.equal(db.rows.length, 0);

  const again = await call(db, makeBot(), '/api/schedule/delete', { method: 'POST', body: { id: 4 } });
  assert.equal(again!.status, 404);
});

test('不认识的路径交给主流程，不吞请求', async () => {
  const result = await call(makeDb(), makeBot(), '/api/something-else');
  assert.equal(result, null);
});

// ---------- 类型 / 活动分类 ----------

test('分类筛选：contentType 按 content 前缀过滤，分页总数跟着变', async () => {
  const db = makeDb([
    row({ id: 1, kind: 'daily', content: 'morning:daily' }),
    row({ id: 2, kind: 'daily', content: 'night:daily' }),
    row({ id: 3, kind: 'at', content: 'activity:12:start' }),
    row({ id: 4, kind: 'every', content: 'activity:9:before:30' }),
    row({ id: 5, kind: 'at', content: '今晚八点开黑' }),
  ]);
  const bot = makeBot();

  const morning = await call(db, bot, '/api/schedule/list', { query: { contentType: 'morning' } });
  assert.equal((morning!.data as any).total, 1);
  assert.equal((morning!.data as any).items[0].contentType, 'morning');

  const night = await call(db, bot, '/api/schedule/list', { query: { contentType: 'night' } });
  assert.equal((night!.data as any).total, 1);

  const activity = await call(db, bot, '/api/schedule/list', { query: { contentType: 'activity' } });
  assert.equal((activity!.data as any).total, 2);

  const text = await call(db, bot, '/api/schedule/list', { query: { contentType: 'text' } });
  assert.equal((text!.data as any).total, 1);
  assert.equal((text!.data as any).items[0].id, 5);

  // 类型和内容分类可以叠加
  const dailyActivity = await call(db, bot, '/api/schedule/list', {
    query: { kind: 'daily', contentType: 'activity' },
  });
  assert.equal((dailyActivity!.data as any).total, 0);
});

test('活动分类：activityId 只挑该活动的提醒，不认非法值', async () => {
  const db = makeDb([
    row({ id: 1, content: 'activity:12:start' }),
    row({ id: 2, content: 'activity:12:before:30' }),
    row({ id: 3, content: 'activity:9:end' }),
    row({ id: 4, content: 'morning:daily' }),
  ]);
  const twelve = await call(db, makeBot(), '/api/schedule/list', { query: { activityId: '12' } });
  assert.equal((twelve!.data as any).total, 2);
  assert.deepEqual((twelve!.data as any).items.map((item: any) => item.id), [1, 2]);

  // 非数字 / 0 都当没传，不能把全部任务筛没
  const bad = await call(db, makeBot(), '/api/schedule/list', { query: { activityId: 'abc' } });
  assert.equal((bad!.data as any).total, 4);
});

test('分类计数：类型 / 内容 / 每个活动都带数量，活动名取活动表', async () => {
  const db = makeDb([
    row({ id: 1, kind: 'daily', content: 'morning:daily' }),
    row({ id: 2, kind: 'daily', content: 'night:daily' }),
    row({ id: 3, kind: 'at', content: 'activity:12:start' }),
    row({ id: 4, kind: 'every', content: 'activity:12:before:30' }),
    row({ id: 5, kind: 'at', content: 'activity:9:end' }),
    row({ id: 6, kind: 'at', content: '开黑' }),
  ]);
  const result = await call(db, makeBot(), '/api/schedule/categories');
  assert.equal(result!.status, 200);
  const c = (result!.data as any).categories;
  assert.deepEqual(c.kinds, { at: 3, daily: 2, every: 1 });
  assert.deepEqual(c.contentTypes, { morning: 1, night: 1, activity: 3, text: 1 });
  assert.equal(c.total, 6);
  // 12 有两条提醒排在前，且带上活动标题
  assert.equal(c.activities[0].id, 12);
  assert.equal(c.activities[0].title, '周末挖矿比赛');
  assert.equal(c.activities[0].count, 2);
  assert.equal(c.activities[1].count, 1);
});

test('分类计数：活动已被删掉也仍能按 id 筛，标题给出提示', async () => {
  const db = makeDb([row({ id: 1, content: 'activity:77:start' })]);
  const result = await call(db, makeBot(), '/api/schedule/categories');
  const c = (result!.data as any).categories;
  // 夹具里还有两个没提醒的活动，它们也照常列出来（点进去是空列表）
  assert.equal(c.activities.length, 3);
  assert.equal(c.activities[0].id, 77);
  assert.match(c.activities[0].title, /已删除/);
});
