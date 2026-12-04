import assert from 'node:assert/strict';
import test from 'node:test';
import { nextDaily, parseAt, parseFeed, scheduleNext, toMysqlDate } from '../src/features/scheduler';
import { wordFrequency } from '../src/features/tools';
import type { ScheduleRow } from '../src/db';

test('东八区时间转换与解析', () => {
  const ms = Date.parse('2026-12-04T10:00:00+08:00');
  assert.equal(toMysqlDate(ms), '2026-12-04 10:00:00');
  assert.equal(parseAt('2026-12-04T10:00'), ms);
  assert.equal(parseAt('不是时间'), null);
});

test('每天任务算下一次执行时间', () => {
  const from = Date.parse('2026-12-03T23:00:00+08:00');
  const tomorrow = nextDaily('09:00', from);
  assert.equal(toMysqlDate(tomorrow!), '2026-12-04 09:00:00');
  assert.equal(nextDaily('25:00', from), null);
});

test('任务下次执行：at 一次性任务执行后停用', () => {
  const base = {
    id: 1, scene: 'group' as const, openid: 'G1', kind: 'at' as const,
    spec: 'x', content: 'hi', enabled: true, nextRun: '', lastRun: '',
    createdBy: 'U1', createdAt: '',
  };
  assert.deepEqual(scheduleNext(base as ScheduleRow), { nextRun: null, enabled: false });
  const every = { ...base, kind: 'every' as const, spec: '30' } as ScheduleRow;
  assert.ok(scheduleNext(every)?.nextRun);
});

test('RSS/Atom 极简解析', () => {
  const xml = `<?xml version="1.0"?><rss><channel>
    <item><title>第一条</title><link>https://a.com/1</link><guid>1</guid></item>
    <item><title>第二条</title><link>https://a.com/2</link><guid>2</guid></item>
  </channel></rss>`;
  const items = parseFeed(xml);
  assert.equal(items.length, 2);
  assert.deepEqual(items[0], { guid: '1', title: '第一条', link: 'https://a.com/1' });
});

test('中文按双字组合、英文按单词计词频', () => {
  const words = wordFrequency(['南瓜生存服 南瓜南瓜 欢迎', 'pumpkin pumpkin server']);
  assert.equal(words[0]?.[0], '南瓜');
  assert.equal(words.find(([word]) => word === 'pumpkin')?.[1], 2);
});
