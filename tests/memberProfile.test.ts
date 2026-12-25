import assert from 'node:assert/strict';
import test from 'node:test';
import { loadConfig } from '../src/config';
import { Logger } from '../src/logger';
import { QQBot } from '../src/bot';
import { NullDatabase, memberLevel, type MemberRow } from '../src/db';
import { LocalHttpServer } from '../src/http';
import { waitPort } from './support';

const member: MemberRow = {
  openid: 'U1', name: '鱼片', groupName: '鱼片', c2cName: '咸鱼片', scene: 'group', messageCount: 42,
  firstSeen: '2026-12-01T00:00:00.000Z', lastSeen: '2026-12-03T00:00:00.000Z',
  points: 88, streak: 5, bindingCount: 2, commandCount: 9, violationCount: 0, nameChanges: 2,
  note: '服主', tagsJson: '["服主","建筑党"]', favorite: true,
};

test('等级按经验平方根增长，名称分段正确', () => {
  assert.deepEqual(memberLevel(0), { level: 1, name: '潜水', current: 0, next: 10 });
  assert.deepEqual(memberLevel(10), { level: 2, name: '萌新', current: 10, next: 40 });
  assert.deepEqual(memberLevel(250), { level: 6, name: '活跃', current: 250, next: 360 });
  assert.equal(memberLevel(99999).name, '传说');
});

test('档案接口：列表排序、详情、备注写入与 CSV 导出', async () => {
  const env = {
    ...process.env,
    QQBOT_HTTP_PORT: '0',
    QQBOT_HTTP_TOKEN: 'profile-token',
    QQBOT_DB_ENABLED: 'false',
  };
  const config = loadConfig({ dryRun: true }, env);
  const logger = new Logger('error', undefined, 20);
  const bot = new QQBot(config, logger);
  bot.logger = logger;

  let saved: Record<string, unknown> | undefined;
  let requestedSort = '';
  const db: any = new NullDatabase();
  db.getMembers = async (limit: number, sort: string) => {
    requestedSort = sort;
    assert.ok(limit === 500 || limit === 0, `unexpected limit ${limit}`);
    return [member];
  };
  db.getMemberDetail = async (openid: string, scene: string) => ({
    member, scene, openid,
    profile: { openid, scene, note: member.note, tagsJson: member.tagsJson, favorite: true, updatedAt: '' },
    level: 3, levelName: '常客', exp: 100, expCurrent: 40, expNext: 90,
    activity: [{ date: '2026-12-03', count: 7 }], weekMessages: 7, monthMessages: 20, activeDays: 4,
    checkin: { key: 'group:U1', name: '鱼片', last: '2026-12-03', streak: 5, total: 12, points: 88 },
    checkinRank: 2, commands: [{ command: '签到', count: 9, lastUsed: '2026-12-03' }],
    bindings: [], violations: [], events: [], gameStats: {}, recentMessages: [],
    nameHistory: [{ id: 2, scene: 'group', oldName: '小鱼片', newName: '鱼片', changedAt: '2026-12-03 10:00:00' }],
  });
  db.saveMemberProfile = async (openid: string, scene: string, input: Record<string, unknown>) => {
    saved = { openid, scene, ...input };
    return { openid, scene, note: String(input.note ?? ''), tagsJson: '[]', favorite: true, updatedAt: '' };
  };
  bot.db = db;

  const server = new LocalHttpServer(bot, logger);
  server.start();
  const base = `http://127.0.0.1:${await waitPort(server)}`;
  const headers = { 'X-Local-Token': 'profile-token', 'Content-Type': 'application/json' };

  try {
    const list = await (await fetch(`${base}/api/members?limit=500&sort=points`, { headers })).json();
    assert.equal(list.ok, true);
    assert.equal(list.members[0].name, '鱼片');
    assert.equal(requestedSort, 'points');

    assert.equal((await fetch(`${base}/api/member/detail`, { headers })).status, 400);
    const detail = await (await fetch(`${base}/api/member/detail?openid=U1&scene=group`, { headers })).json();
    assert.equal(detail.ok, true);
    assert.equal(detail.detail.checkinRank, 2);
    assert.equal(detail.detail.activity[0].count, 7);
    assert.equal(detail.detail.nameHistory[0].oldName, '小鱼片');
    assert.equal(detail.detail.nameHistory[0].newName, '鱼片');

    const post = await (await fetch(`${base}/api/member/profile`, {
      method: 'POST', headers,
      body: JSON.stringify({ openid: 'U1', scene: 'c2c', note: '新备注', tags: 'A, B', favorite: true }),
    })).json();
    assert.equal(post.ok, true);
    assert.deepEqual(saved, { openid: 'U1', scene: 'c2c', note: '新备注', tags: ['A', 'B'], favorite: true });

    const csv = await fetch(`${base}/api/member/export.csv`, { headers });
    assert.equal(csv.status, 200);
    const bytes = new Uint8Array(await csv.arrayBuffer());
    assert.deepEqual(Array.from(bytes.slice(0, 3)), [0xEF, 0xBB, 0xBF]); // Excel 中文不乱码
    const text = new TextDecoder().decode(bytes);
    assert.ok(text.startsWith('群昵称,QQ号,QQ名字,场景,所在群,群数,在群数,已退群数,状态,消息数'));
    assert.ok(text.includes('鱼片,,咸鱼片,group,,0,0,0,仅私聊,42,88'));
    assert.ok(!text.includes('U1'), 'CSV 不应导出 OpenID');
    assert.ok(text.includes('服主|建筑党'));
  } finally {
    server.stop();
  }
});

test('档案接口：limit=all 与 CSV 导出不再被 500 条截断', async () => {
  const env = {
    ...process.env,
    QQBOT_HTTP_PORT: '0',
    QQBOT_HTTP_TOKEN: 'profile-token',
    QQBOT_DB_ENABLED: 'false',
  };
  const config = loadConfig({ dryRun: true }, env);
  const logger = new Logger('error', undefined, 20);
  const bot = new QQBot(config, logger);
  bot.logger = logger;

  const allMembers = Array.from({ length: 600 }, (_, i) => ({ ...member, openid: `U${i}` }));
  const limits: number[] = [];
  const db: any = new NullDatabase();
  db.getMembers = async (limit: number) => {
    limits.push(limit);
    return limit <= 0 ? allMembers : allMembers.slice(0, limit);
  };
  bot.db = db;

  const server = new LocalHttpServer(bot, logger);
  server.start();
  const base = `http://127.0.0.1:${await waitPort(server)}`;
  const headers = { 'X-Local-Token': 'profile-token', 'Content-Type': 'application/json' };

  try {
    const all = await (await fetch(`${base}/api/members?limit=all`, { headers })).json();
    assert.equal(all.ok, true);
    assert.equal(limits[0], 0);
    assert.equal(all.members.length, 600);

    const big = await (await fetch(`${base}/api/members?limit=800`, { headers })).json();
    assert.equal(limits[1], 800);
    assert.equal(big.members.length, 600);

    const csv = await (await fetch(`${base}/api/member/export.csv`, { headers })).text();
    assert.equal(limits[2], 0);
    assert.equal(csv.trim().split('\r\n').length, 601); // 表头 + 600 人
  } finally {
    server.stop();
  }
});
