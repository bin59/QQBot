import assert from 'node:assert/strict';
import test from 'node:test';
import { NullDatabase, type CheckinRow } from '../src/db';
import { MARKDOWN_TEMPLATES, findTemplate, templateCatalog } from '../src/features/markdown';

const ctx = { name: '南瓜', key: 'group:openid', now: new Date('2026-12-02T12:00:00+08:00'), db: new NullDatabase() };

test('模板键与别名都能找到', () => {
  assert.equal(findTemplate('show')?.key, 'show');
  assert.equal(findTemplate('签到')?.key, 'checkin');
  assert.equal(findTemplate(' CHECKIN ')?.key, 'checkin');
  assert.equal(findTemplate('不存在'), null);
  assert.equal(findTemplate(''), null);
});

test('目录列出全部模板', () => {
  const catalog = templateCatalog();
  for (const item of MARKDOWN_TEMPLATES) {
    assert.ok(catalog.includes(item.key), `目录缺少 ${item.key}`);
  }
});

test('每个模板都能产出非空 markdown，且带标题', async () => {
  for (const item of MARKDOWN_TEMPLATES) {
    const content = await item.build(ctx);
    assert.ok(content.trim().length > 0, `${item.key} 为空`);
    assert.ok(content.startsWith('#'), `${item.key} 缺少标题`);
  }
});

test('运势同一人同一天稳定', async () => {
  const first = await findTemplate('luck')!.build(ctx);
  const second = await findTemplate('luck')!.build({ ...ctx });
  assert.equal(first, second);
  const other = await findTemplate('luck')!.build({ ...ctx, name: '鱼片' });
  assert.notEqual(first, other);
});

test('签到卡没记录时提示先签到', async () => {
  const content = await findTemplate('checkin')!.build(ctx);
  assert.ok(content.includes('/签到'));
});

test('签到卡有记录时展示真实积分', async () => {
  const row: CheckinRow = { key: ctx.key, name: '南瓜', last: '2026-12-02', streak: 3, total: 9, points: 120 };
  const db = {
    getCheckin: async () => row,
    getCheckins: async () => [row],
  } as unknown as NullDatabase;
  const content = await findTemplate('checkin')!.build({ ...ctx, db });
  assert.ok(content.includes('120'));
  assert.ok(content.includes('3'));
});

test('积分榜没数据时给出引导', async () => {
  const content = await findTemplate('rank')!.build(ctx);
  assert.ok(content.includes('还没有人签到'));
});
