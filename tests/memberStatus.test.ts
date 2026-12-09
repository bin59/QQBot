import assert from 'node:assert/strict';
import test from 'node:test';
import { QQBot } from '../src/bot';
import { loadConfig } from '../src/config';
import { NullDatabase } from '../src/db';
import { LocalHttpServer } from '../src/http';
import { Logger } from '../src/logger';
import { waitPort } from './support';

function makeBot() {
  const env = {
    ...process.env,
    QQBOT_HTTP_PORT: '0',
    QQBOT_HTTP_TOKEN: 'status-token',
    QQBOT_DB_ENABLED: 'false',
  };
  const config = loadConfig({ dryRun: true }, env);
  const logger = new Logger('error', undefined, 20);
  const bot = new QQBot(config, logger);
  bot.logger = logger;
  return bot;
}

test('进群 / 退群事件：写进群友档案（在群 → 已退群）', async () => {
  const bot = makeBot();
  const calls: string[] = [];
  const db: any = new NullDatabase();
  db.insertEvent = async (event: { eventType: string }) => { calls.push(`event:${event.eventType}`); };
  db.markMemberJoined = async (openid: string, group: string, name: string) => {
    calls.push(`join:${openid}:${group}:${name}`);
  };
  db.markMemberLeft = async (openid: string, group: string) => {
    calls.push(`left:${openid}:${group}`);
    return true;
  };
  bot.db = db;

  // 私有调度入口：网页/网关都走这里，直接调能验证「事件 → 档案」这条链
  await (bot as any).onDispatch({
    id: 'e1',
    t: 'GROUP_MEMBER_ADD',
    d: { group_openid: 'G1AAAAAA', member_openid: 'U9', nickname: '新来的鱼' },
  });
  await (bot as any).onDispatch({
    id: 'e2',
    t: 'GROUP_MEMBER_REMOVE',
    d: { group_openid: 'G1AAAAAA', member_openid: 'U9' },
  });

  assert.deepEqual(calls, [
    'event:GROUP_MEMBER_ADD',
    'join:U9:G1AAAAAA:新来的鱼',
    'event:GROUP_MEMBER_REMOVE',
    'left:U9:G1AAAAAA',
  ]);
});

test('同步群成员：新人补档 + 官方没有的人标记退群', async () => {
  const bot = makeBot();
  const calls: string[] = [];
  const db: any = new NullDatabase();
  db.ensureMembers = async (list: any[], group: string) => {
    calls.push(`ensure:${list.length}:${group}`);
    return 1;
  };
  db.markMissingMembers = async (group: string, ids: string[]) => {
    calls.push(`missing:${group}:${ids.join(',')}`);
    return 3;
  };
  bot.db = db;
  bot.api = {
    listGroupMembers: async (group: string) => {
      calls.push(`list:${group}`);
      return [{ openid: 'U1', name: '南瓜' }, { openid: 'U2', name: '鱼片' }];
    },
  } as any;

  const result = await bot.syncRoster('G1AAAAAA', true);
  assert.deepEqual(result, { fetched: 2, added: 1, left: 3 });
  assert.deepEqual(calls, [
    'list:G1AAAAAA',
    'ensure:2:G1AAAAAA',
    'missing:G1AAAAAA:U1,U2',
  ]);

  // 5 分钟内重复调不重复打接口（force 才会真拉）
  const again = await bot.syncRoster('G1AAAAAA');
  assert.deepEqual(again, { fetched: 0, added: 0, left: 0 });
  assert.equal(calls.filter((item) => item.startsWith('list:')).length, 1);
});

test('群友档案接口：状态筛选透传、选人组件分页与总数、群目录带在群 / 退群人数', async () => {
  const bot = makeBot();
  const calls: string[] = [];
  const db: any = new NullDatabase();
  db.getMembers = async (limit: number, sort: string, filter: any) => {
    calls.push(`members:${limit}:${sort}:${JSON.stringify(filter)}`);
    return [];
  };
  db.searchMemberPicks = async (q: string, limit: number, filter: any, offset: number) => {
    calls.push(`search:${q}:${limit}:${JSON.stringify(filter)}:${offset}`);
    return Array.from({ length: 2 }, (_, i) => ({
      openid: `O${offset + i}`, name: `群友${offset + i}`, groupName: '', gameName: '',
      messageCount: 1, lastSeen: '', guildId: 0, guildName: '',
      groupCount: 1, groupNames: '南瓜群', groupList: '+南瓜群', groupIds: 'G1',
      activeGroups: 1, leftGroups: 0,
    }));
  };
  db.countMemberPicks = async (q: string, filter: any) => {
    calls.push(`count:${q}:${JSON.stringify(filter)}`);
    return 5;
  };
  db.getGroups = async () => [
    { groupOpenid: 'G1', name: '南瓜群', memberCount: 20, leftCount: 3, knownCount: 23, messageCount: 100, lastSeen: '' },
  ];
  bot.db = db;

  const server = new LocalHttpServer(bot, new Logger('error', undefined, 20));
  server.start();
  const base = `http://127.0.0.1:${await waitPort(server)}`;
  const headers = { 'X-Local-Token': 'status-token' };

  try {
    await fetch(`${base}/api/members?limit=100&status=left`, { headers });
    assert.ok(calls.includes('members:100:messages:{"scene":"","group":"","status":"left"}'));

    const page = await (await fetch(`${base}/api/members/search?q=&limit=2&offset=2&status=all`, { headers })).json();
    assert.equal(page.ok, true);
    assert.equal(page.total, 5);
    assert.equal(page.hasMore, true);
    assert.equal(page.members.length, 2);
    assert.ok(calls.includes('search::2:{"group":"","scene":"","status":"all"}:2'));

    const groups = await (await fetch(`${base}/api/groups`, { headers })).json();
    assert.equal(groups.groups[0].displayName, '南瓜群');
    assert.equal(groups.groups[0].memberCount, 20);
    assert.equal(groups.groups[0].leftCount, 3);
  } finally {
    server.stop();
  }
});
