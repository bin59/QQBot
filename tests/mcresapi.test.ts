import test from 'node:test';
import assert from 'node:assert/strict';
import { handleMcresApi } from '../src/features/mcresapi';
import type { McResourceInput, McResourceRow } from '../src/db';
import type { Logger } from '../src/logger';

/** 内存假库：只实现资源导航用到的几个方法。 */
class FakeDb {
  rows: McResourceRow[] = [];
  nextId = 1;

  async listMcResources(includeDisabled = false): Promise<McResourceRow[]> {
    return this.rows.filter((row) => includeDisabled || row.enabled);
  }
  async getMcResource(id: number): Promise<McResourceRow | null> {
    return this.rows.find((row) => row.id === id) ?? null;
  }
  async addMcResource(input: McResourceInput): Promise<McResourceRow> {
    const row: McResourceRow = { ...input, id: this.nextId++, createdAt: '', updatedAt: '' };
    this.rows.push(row);
    return row;
  }
  async updateMcResource(id: number, input: McResourceInput): Promise<number> {
    const i = this.rows.findIndex((row) => row.id === id);
    if (i < 0) return 0;
    this.rows[i] = { ...this.rows[i], ...input };
    return 1;
  }
  async deleteMcResource(id: number): Promise<number> {
    const i = this.rows.findIndex((row) => row.id === id);
    if (i < 0) return 0;
    this.rows.splice(i, 1);
    return 1;
  }
  async setMcResourceEnabled(id: number, enabled: boolean): Promise<number> {
    const row = this.rows.find((item) => item.id === id);
    if (!row) return 0;
    row.enabled = enabled;
    return 1;
  }
}

const log = { info() {}, warn() {}, error() {}, debug() {} } as unknown as Logger;

function call(db: FakeDb, method: string, pathname: string, body: Record<string, unknown> = {}, query = '') {
  return handleMcresApi({
    method,
    pathname,
    query: new URLSearchParams(query),
    body,
    db: db as never,
    log,
  });
}

const sample = {
  title: 'PaperMC', url: 'https://papermc.io', description: '高性能服务端', category: '服务端核心',
  tags: '服务端', icon: '', oss: true, sort: 10, enabled: true,
};

test('mcres: 新增 + 列表 + 重复链接拒绝', async () => {
  const db = new FakeDb();
  const added = await call(db, 'POST', '/api/mcres/add', sample);
  assert.equal(added?.status, 200);
  assert.equal(db.rows.length, 1);

  const dup = await call(db, 'POST', '/api/mcres/add', { ...sample, title: '另一个名字' });
  assert.equal(dup?.status, 400);

  const list = await call(db, 'GET', '/api/mcres/list');
  const data = list?.data as { ok: boolean; items: McResourceRow[]; categories: string[] };
  assert.equal(data.ok, true);
  assert.equal(data.items.length, 1);
  assert.deepEqual(data.categories, ['服务端核心']);
});

test('mcres: 校验非法输入', async () => {
  const db = new FakeDb();
  assert.equal((await call(db, 'POST', '/api/mcres/add', { ...sample, title: '' }))?.status, 400);
  assert.equal((await call(db, 'POST', '/api/mcres/add', { ...sample, url: 'not a url' }))?.status, 400);
  assert.equal((await call(db, 'POST', '/api/mcres/add', { ...sample, url: 'ftp://x.com' }))?.status, 400);
  assert.equal(db.rows.length, 0);
});

test('mcres: 停用后列表默认不含（all=1 才含）', async () => {
  const db = new FakeDb();
  await call(db, 'POST', '/api/mcres/add', sample);
  const toggled = await call(db, 'POST', '/api/mcres/toggle', { id: 1, enabled: false });
  assert.equal(toggled?.status, 200);

  const normal = (await call(db, 'GET', '/api/mcres/list'))?.data as { items: McResourceRow[] };
  assert.equal(normal.items.length, 0);
  const all = (await call(db, 'GET', '/api/mcres/list', {}, 'all=1'))?.data as { items: McResourceRow[] };
  assert.equal(all.items.length, 1);
});

test('mcres: 修改 / 删除 / 找不到', async () => {
  const db = new FakeDb();
  await call(db, 'POST', '/api/mcres/add', sample);
  const upd = await call(db, 'POST', '/api/mcres/update', { id: 1, ...sample, title: 'PaperMC 2' });
  assert.equal(upd?.status, 200);
  assert.equal(db.rows[0].title, 'PaperMC 2');

  assert.equal((await call(db, 'POST', '/api/mcres/update', { id: 99, ...sample, url: 'https://other.example' }))?.status, 404);
  assert.equal((await call(db, 'POST', '/api/mcres/delete', { id: 1 }))?.status, 200);
  assert.equal(db.rows.length, 0);
  assert.equal((await call(db, 'POST', '/api/mcres/delete', { id: 1 }))?.status, 200);
});

test('mcres: 未知路由返回 null', async () => {
  const db = new FakeDb();
  assert.equal(await call(db, 'POST', '/api/mcres/whatever', {}), null);
});
