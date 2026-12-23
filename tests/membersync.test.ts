import assert from 'node:assert/strict';
import test from 'node:test';
import { loadConfig } from '../src/config';
import { Logger } from '../src/logger';
import { QQBot } from '../src/bot';
import { LocalHttpServer } from '../src/http';
import { NullDatabase } from '../src/db';
import { isOfficialMembersDenied, OFFICIAL_MEMBERS_DENIED_HINT } from '../src/features/membersync';
import { rfc3339ToLocal, type OfficialGroupMember } from '../src/api';
import { waitPort } from './support';

const logger = new Logger('error');

test('官方「群成员列表」没权限的报错识别 + 提示文案（只指路，不改用 Q群管家）', () => {
  assert.equal(isOfficialMembersDenied('OpenAPI 调用失败 code=40012010: 应用无接口访问权限'), true);
  assert.equal(isOfficialMembersDenied('code=11253 需要平台白名单'), true);
  assert.equal(isOfficialMembersDenied('no permission for this api'), true);
  assert.equal(isOfficialMembersDenied('OpenAPI 调用失败 code=500: 服务异常'), false);
  assert.equal(isOfficialMembersDenied(''), false);

  assert.match(OFFICIAL_MEMBERS_DENIED_HINT, /GET \/v2\/groups\/\{group_openid\}\/members/);
  assert.match(OFFICIAL_MEMBERS_DENIED_HINT, /40012010/);
  assert.match(OFFICIAL_MEMBERS_DENIED_HINT, /白名单/);
  assert.match(OFFICIAL_MEMBERS_DENIED_HINT, /从 Q群 导入/);
});

test('官方成员列表字段映射：member_role → 0/1/2、joined_at(RFC3339) → 东八区时间；按 next_cursor 翻页', async () => {
  assert.equal(rfc3339ToLocal('2025-08-20T09:15:00+08:00'), '2025-08-20 09:15:00');
  assert.equal(rfc3339ToLocal('2025-08-20T01:15:00Z'), '2025-08-20 09:15:00');
  assert.equal(rfc3339ToLocal(''), '');
  assert.equal(rfc3339ToLocal('不是时间'), '');

  const env = { ...process.env, QQBOT_HTTP_PORT: '0', QQBOT_DB_ENABLED: 'false' };
  const config = loadConfig({ dryRun: true }, env);
  const bot = new QQBot(config, logger);
  const cursors: string[] = [];
  const members = [
    { member_openid: 'U1', username: '南瓜', member_role: 'owner', joined_at: '2025-08-20T09:15:00+08:00', union_openid: 'X1' },
    { member_openid: 'U2', username: '鱼片', member_role: 'admin', joined_at: '2025-07-01T10:30:00+08:00', bot: false },
    { member_openid: 'BOT9', username: '机器人', member_role: 'member', bot: true },
    { member_openid: 'U3', username: '潜水鱼', member_role: 'member' },
  ];
  (bot.api as any).getGroupMembers = async (groupOpenid: string, cursor?: string) => {
    assert.equal(groupOpenid, 'G1');
    cursors.push(String(cursor ?? ''));
    if (!cursor) return { members: members.slice(0, 2), next_cursor: 'c2' };
    return { members: members.slice(2), next_cursor: '' };
  };
  const list: OfficialGroupMember[] = await bot.api.listGroupMembers('G1');
  assert.deepEqual(cursors, ['', 'c2']);
  assert.equal(list.length, 4);
  assert.deepEqual(
    list.map((m) => [m.openid, m.name, m.role, m.joinedAt, m.bot]),
    [
      ['U1', '南瓜', 2, '2025-08-20 09:15:00', false],
      ['U2', '鱼片', 1, '2025-07-01 10:30:00', false],
      ['BOT9', '机器人', 0, '', true],
      ['U3', '潜水鱼', 0, '', false],
    ],
  );
  assert.equal(list[0]!.unionOpenid, 'X1');
});

test('同步群成员：官方 member_role / joined_at 随名单交给 ensureMembers（写回群身份 + 入群时间）', async () => {
  const config = loadConfig({ dryRun: true });
  const bot = new QQBot(config, logger);
  let captured: Array<Record<string, unknown>> = [];
  const db: any = new NullDatabase();
  db.ensureMembers = async (list: any[]) => {
    captured = list;
    return 1;
  };
  db.markMissingMembers = async () => 0;
  bot.db = db;
  (bot as any).api = {
    listGroupMembers: async () => [
      { openid: 'U1', name: '南瓜', role: 2, joinedAt: '2025-08-20 09:15:00', unionOpenid: '', bot: false },
      { openid: 'U2', name: '鱼片', role: 1, joinedAt: '2025-07-01 10:30:00', unionOpenid: '', bot: false },
    ],
  };
  const result = await bot.syncRoster('G1');
  assert.deepEqual(result, { fetched: 2, added: 1, left: 0 });
  assert.deepEqual(captured, [
    { openid: 'U1', name: '南瓜', role: 2, joinedAt: '2025-08-20 09:15:00' },
    { openid: 'U2', name: '鱼片', role: 1, joinedAt: '2025-07-01 10:30:00' },
  ]);
});

test('接口：官方 40012010 无权限 → 502 permissionDenied + 白名单提示，带 qunCookie 也不改用 Q群管家', async () => {
  const env = { ...process.env, QQBOT_HTTP_PORT: '0', QQBOT_HTTP_TOKEN: 't', QQBOT_DB_ENABLED: 'false' };
  const config = loadConfig({ dryRun: true }, env);
  const bot = new QQBot(config, logger);
  bot.logger = logger;
  const db: any = new NullDatabase();
  db.getGroups = async () => [{ groupOpenid: 'G1', groupCode: '123456' }];
  db.getLatestGroupOpenid = async () => 'G1';
  let imported = false;
  db.importQunMembers = async () => { imported = true; return {}; };
  bot.db = db;
  (bot as any).syncRoster = async () => {
    throw new Error('OpenAPI 调用失败 code=40012010: 应用无接口访问权限');
  };
  const server = new LocalHttpServer(bot, logger);
  server.start();
  const base = `http://127.0.0.1:${await waitPort(server)}`;
  const headers = { 'X-Local-Token': 't', 'Content-Type': 'application/json' };
  try {
    // 就算请求里带 qunCookie，也只走官方接口、失败就如实报 502
    const res = await fetch(`${base}/api/members/sync`, {
      method: 'POST', headers,
      body: JSON.stringify({ allGroups: true, qunCookie: 'uin=o123; skey=@abc' }),
    });
    assert.equal(res.status, 502);
    const data = await res.json();
    assert.equal(data.ok, false);
    assert.equal(data.permissionDenied, true);
    assert.match(data.error, /40012010/);
    assert.match(data.error, /白名单/);
    assert.match(data.error, /申请/);
    assert.equal(imported, false, '不会偷偷改用 Q群管家');
    assert.equal(data.via, undefined);
  } finally {
    server.stop();
  }
});