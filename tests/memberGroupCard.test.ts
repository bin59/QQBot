import assert from 'node:assert/strict';
import test from 'node:test';
import { loadConfig } from '../src/config';
import { Logger } from '../src/logger';
import { Database } from '../src/db';

/** 用一个假的 q() 捕获 SQL，不连真实数据库。 */
function fakeDatabase() {
  const env = { ...process.env, QQBOT_DB_ENABLED: 'false' };
  const config = loadConfig({ dryRun: true }, env);
  const logger = new Logger('error', undefined, 20);
  const db = new Database(config, logger);
  const calls: Array<{ sql: string; params: any[] }> = [];
  let handler: (sql: string, params: any[]) => any = () => [];
  (db as any).q = async (sql: string, params: any[] = []) => {
    calls.push({ sql, params });
    return handler(sql, params);
  };
  return {
    db,
    calls,
    setHandler(fn: (sql: string, params: any[]) => any) { handler = fn; },
    async close() { await (db as any).pool.end(); },
  };
}

test('群名片按群单独记：选了具体群时列表展示名用本群群名片', async () => {
  const harness = fakeDatabase();
  try {
    harness.setHandler((sql) => {
      if (sql.includes('AS `card`')) {
        return [{ openid: 'U1', card: 'A群名片' }, { openid: 'U2', card: '' }];
      }
      return [
        { openid: 'U1', name: '全局名1', groupName: '全局名1', groupList: '+A群', groupIds: 'G1' },
        { openid: 'U2', name: '全局名2', groupName: '全局名2', groupList: '+B群', groupIds: 'G2' },
      ];
    });
    const rows = await (harness.db as any).getMembers(0, 'messages', { group: 'G1' });
    assert.equal(rows[0].groupName, 'A群名片', '有本群群名片就用本群的');
    assert.equal(rows[1].groupName, '全局名2', '本群没记到名片就保留原展示名');
    const cardCall = harness.calls.find((c) => c.sql.includes('AS `card`'));
    assert.ok(cardCall);
    assert.deepEqual(cardCall!.params, ['G1', 'U1', 'U2']);
  } finally {
    await harness.close();
  }
});

test('群名片按群单独记：发言时写进本群 group_card，并且改名按本群旧名片比', async () => {
  const harness = fakeDatabase();
  try {
    harness.setHandler((sql) => {
      if (sql.includes('AS `groupCard`') && sql.includes('FROM')) return [{ groupCard: '旧群名片' }];
      if (sql.includes('`last_group_openid` AS `lastGroup`')) {
        return [{ groupName: '别的群的名字', c2cName: '', lastGroup: 'G2' }];
      }
      return [];
    });
    await (harness.db as any).upsertMember({
      userOpenid: 'U1', authorName: '新群名片', scene: 'group', targetOpenid: 'G1',
    });
    const upsert = harness.calls.find((c) => c.sql.includes('INSERT INTO') && c.sql.includes('member_groups'));
    assert.ok(upsert, '应写 member_groups');
    assert.ok(upsert!.sql.includes('`group_card`'), 'member_groups 的写入要带上 group_card');
    assert.ok(upsert!.params.includes('新群名片'));
    const rename = harness.calls.find((c) => c.sql.includes('member_names'));
    assert.ok(rename, '本群旧名片变了应记一条改名');
    assert.ok(rename!.params.includes('旧群名片'), '旧名应是本群的上一次名片，而不是别的群的全局名');
    assert.ok(!rename!.params.includes('别的群的名字'));
  } finally {
    await harness.close();
  }
});

test('群名片按群单独记：档案详情的所在群每条带该群群名片', async () => {
  const harness = fakeDatabase();
  try {
    harness.setHandler(() => [
      { groupOpenid: 'G1', groupName: 'A群', card: 'A群名片', messageCount: 3, inGroup: 1, lastSeen: '2026-12-25 10:00:00' },
      { groupOpenid: 'G2', groupName: 'B群', card: '', messageCount: 1, inGroup: 0, lastSeen: '2026-12-20 10:00:00' },
    ]);
    const groups = await harness.db.getMemberGroups('U1');
    assert.equal(groups[0].card, 'A群名片');
    assert.equal(groups[1].card, '');
    const sql = harness.calls[0]!.sql;
    assert.ok(sql.includes('group_card'), '所在群查询要取出 group_card');
  } finally {
    await harness.close();
  }
});