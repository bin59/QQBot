import assert from 'node:assert/strict';
import test from 'node:test';
import { loadConfig } from '../src/config';
import { Logger } from '../src/logger';
import { QQBot } from '../src/bot';
import { LocalHttpServer } from '../src/http';
import { NullDatabase } from '../src/db';
import { isOfficialMembersDenied, pullMembersViaQun } from '../src/features/membersync';
import type { QunFetch } from '../src/qun';
import { waitPort } from './support';

const logger = new Logger('error');

test('官方「群成员列表」没权限的报错识别', () => {
  assert.equal(isOfficialMembersDenied('OpenAPI 调用失败 code=40012010: 应用无接口访问权限'), true);
  assert.equal(isOfficialMembersDenied('code=11253 需要平台白名单'), true);
  assert.equal(isOfficialMembersDenied('no permission for this api'), true);
  assert.equal(isOfficialMembersDenied('OpenAPI 调用失败 code=500: 服务异常'), false);
  assert.equal(isOfficialMembersDenied(''), false);
});

function fakeQunFetch(rows: Array<{ uin: string; card?: string; nick?: string; role?: number }>) {
  const calls: Array<{ body: string; cookie: string }> = [];
  const impl: QunFetch = async (_url, init) => {
    const body = String(init.body ?? '');
    const headers = (init.headers ?? {}) as Record<string, string>;
    calls.push({ body, cookie: headers.Cookie ?? '' });
    const st = Number(new URLSearchParams(body).get('st') ?? '0');
    const payload = st === 0
      ? { ec: 0, count: rows.length, members: rows.map((row) => ({ uin: Number(row.uin), card: row.card ?? '', nick: row.nick ?? '', role: row.role ?? 0, join_time: 0, last_speak_time: 0, level: 1, point: 0 })) }
      : { ec: 0, count: 0, members: [] };
    return { ok: true, status: 200, text: async () => JSON.stringify(payload) };
  };
  return { impl, calls };
}

test('官方没权限时走 Q群管家：按群号逐群拉全员并 importQunMembers（完整名单才标退群）', async () => {
  const imported: any[] = [];
  const db: any = new NullDatabase();
  db.getGroups = async () => [
    { groupOpenid: 'G1', groupCode: '123456' },
    { groupOpenid: 'G2', groupCode: '' },
  ];
  db.importQunMembers = async (input: any) => {
    imported.push(input);
    return { fetched: input.rows.length, added: 1, updated: 2, claimed: 0, rejoined: 0, left: 0, samples: [], dryRun: false };
  };
  const { impl, calls } = fakeQunFetch([{ uin: '10001', card: '南瓜' }, { uin: '10002', card: '鱼片' }]);
  const result = await pullMembersViaQun(db, { groups: ['G1', 'G2'], cookie: 'uin=o123; skey=@abc', fetchImpl: impl });
  assert.equal(result.via, 'qun');
  assert.equal(result.fetched, 2);
  assert.equal(result.added, 1);
  assert.equal(result.updated, 2);
  assert.deepEqual(result.succeeded, ['G1']);
  assert.equal(result.failed.length, 1);
  assert.equal(result.failed[0]!.groupOpenid, 'G2');
  assert.match(result.failed[0]!.error, /群号/);
  assert.equal(imported.length, 1);
  assert.equal(imported[0].groupOpenid, 'G1');
  assert.equal(imported[0].groupCode, '123456');
  assert.equal(imported[0].rows.length, 2);
  assert.equal(imported[0].markLeft, true, '名单完整（2/2）才允许对账标退群');
  assert.ok(calls.every((call) => call.cookie.includes('skey=@abc')), 'Cookie 只用于这次请求，不带别的');
  assert.match(calls[0]!.body, /gc=123456/);
});

test('Q群管家 半截名单不标退群；Cookie 无效的错带回结果', async () => {
  const imported: any[] = [];
  const db: any = new NullDatabase();
  db.getGroups = async () => [{ groupOpenid: 'G1', groupCode: '123456' }];
  db.importQunMembers = async (input: any) => {
    imported.push(input);
    return { fetched: input.rows.length, added: 0, updated: 0, claimed: 0, rejoined: 0, left: 0, samples: [], dryRun: false };
  };
  // 接口自称 5 人、只给了 2 条 → 不完整，不标退群
  const partial: QunFetch = async (_url, init) => {
    const body = String(init.body ?? '');
    const st = Number(new URLSearchParams(body).get('st') ?? '0');
    const payload = st === 0
      ? { ec: 0, count: 5, members: [{ uin: 10001 }, { uin: 10002 }] }
      : { ec: 0, count: 0, members: [] };
    return { ok: true, status: 200, text: async () => JSON.stringify(payload) };
  };
  const half = await pullMembersViaQun(db, { groups: ['G1'], cookie: 'uin=o123; skey=@abc', fetchImpl: partial });
  assert.equal(half.fetched, 2);
  assert.equal(imported[0].markLeft, false, '2 < 5，不完整 → 不能标退群');

  // Cookie 失效（ec=1000）
  const expired: QunFetch = async () => ({ ok: true, status: 200, text: async () => JSON.stringify({ ec: 1000 }) });
  const bad = await pullMembersViaQun(db, { groups: ['G1'], cookie: 'uin=o123; skey=@bad', fetchImpl: expired });
  assert.equal(bad.succeeded.length, 0);
  assert.equal(bad.failed.length, 1);
  assert.match(bad.failed[0]!.error, /Cookie/);
});

test('接口：官方没权限且没带 Q群 Cookie → 502 并给出「白名单」提示（permissionDenied）', async () => {
  const env = { ...process.env, QQBOT_HTTP_PORT: '0', QQBOT_HTTP_TOKEN: 't', QQBOT_DB_ENABLED: 'false' };
  const config = loadConfig({ dryRun: true }, env);
  const bot = new QQBot(config, logger);
  bot.logger = logger;
  const db: any = new NullDatabase();
  db.getGroups = async () => [{ groupOpenid: 'G1', groupCode: '' }];
  db.getLatestGroupOpenid = async () => 'G1';
  bot.db = db;
  // 官方接口直接抛「应用无接口访问权限」
  (bot as any).syncRoster = async () => {
    throw new Error('OpenAPI 调用失败 code=40012010: 应用无接口访问权限');
  };
  const server = new LocalHttpServer(bot, logger);
  server.start();
  const base = `http://127.0.0.1:${await waitPort(server)}`;
  const headers = { 'X-Local-Token': 't', 'Content-Type': 'application/json' };
  try {
    const res = await fetch(`${base}/api/members/sync`, { method: 'POST', headers, body: JSON.stringify({ allGroups: true }) });
    assert.equal(res.status, 502);
    const data = await res.json();
    assert.equal(data.ok, false);
    assert.equal(data.permissionDenied, true);
    assert.match(data.error, /40012010/);
    assert.match(data.error, /白名单/);
    assert.match(data.error, /Q群管家/);
  } finally {
    server.stop();
  }
});