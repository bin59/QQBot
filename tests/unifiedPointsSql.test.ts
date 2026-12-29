import assert from 'node:assert/strict';
import test from 'node:test';
import { unifiedCheckinSql } from '../src/db/fun/checkin';
import { memberSelectSql } from '../src/db/members/select';
import { listGroupMemberProfiles } from '../src/db/members/list';

/** 构造只提供表名解析与查询拦截的最小 DB 上下文，用于静态校验 SQL 列引用。 */
function fakeDb(capture?: (sql: string) => void): any {
  const ctx: any = {
    t: (name: string) => `\`qqbot_${name}\``,
    unifiedCheckinSql() { return unifiedCheckinSql.call(this); },
    q: async (sql: string) => {
      capture?.(sql);
      return [];
    },
  };
  return ctx;
}

function joinedColumns(sql: string): string[] {
  return Array.from(sql.matchAll(/\bc\.`([^`]+)`/g), (m) => m[1]!);
}

test('总积分只剥离 group:/c2c: 前缀，其他前缀账户不误并入 openid', () => {
  const ctx = fakeDb();
  const sub = unifiedCheckinSql.call(ctx);
  assert.ok(!sub.includes("LOCATE(':')"), '不应再用通用冒号截断所有前缀');
  assert.ok(sub.includes("LIKE 'group:%'"));
  assert.ok(sub.includes("LIKE 'c2c:%'"));
});

test('JOIN 总积分子查询时引用的别名列必须存在（防止 Unknown column）', () => {
  const ctx = fakeDb();
  const sub = unifiedCheckinSql.call(ctx);
  const available = new Set(Array.from(sub.matchAll(/AS `([^`]+)`/g), (m) => m[1]!));
  assert.ok(available.has('openid'));
  assert.ok(available.has('points'));
  assert.ok(available.has('spentPoints'));
  assert.ok(available.has('fishPoints'));

  const refs = [
    ...joinedColumns(memberSelectSql.call(ctx)),
  ];
  let profileSql = '';
  return listGroupMemberProfiles.call(fakeDb((sql) => { profileSql = sql; }), 'G1').then(() => {
    refs.push(...joinedColumns(profileSql));
    assert.ok(refs.length > 0);
    for (const col of refs) {
      assert.ok(available.has(col), `c.\`${col}\` 不在 unifiedCheckinSql 输出列中`);
    }
  });
});
