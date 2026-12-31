import assert from 'node:assert/strict';
import test from 'node:test';
import { loadConfig } from '../src/config';
import { Logger } from '../src/logger';
import { QQBot } from '../src/bot';
import { NullDatabase } from '../src/db';
import { LocalHttpServer } from '../src/http';
import { registerBuiltinCommands } from '../src/commands';
import { waitPort } from './support';

test('网页管理：页面、鉴权、概览、日志与数据接口', async () => {
  const env = {
    ...process.env,
    QQBOT_HTTP_PORT: '0',
    QQBOT_HTTP_TOKEN: 'test-token',
    QQBOT_DB_ENABLED: 'false',
  };
  const config = loadConfig({ dryRun: true }, env);
  const logger = new Logger('info', undefined, 50);
  const bot = new QQBot(config, logger);
  bot.logger = logger;

  let checkins: any[] = [{ key: 'u', name: '测试鱼', last: '2026-12-01', streak: 1, total: 1, points: 12 }];
  let countdowns: any[] = [{ id: 'cd1', name: '测试', target: '2027-01-01', owner: 'u1', createdAt: '2026-12-01' }];
  const db: any = new NullDatabase();
  db.getCheckins = async () => checkins;
  db.getCountdowns = async () => countdowns;
  db.deleteCountdown = async (id: string) => {
    const before = countdowns.length;
    countdowns = countdowns.filter((item) => item.id !== id);
    return before - countdowns.length;
  };
  db.resetCheckins = async () => { checkins = []; };
  db.resetCountdowns = async () => { countdowns = []; };
  db.counts = async () => ({ checkins: checkins.length, countdowns: countdowns.length });
  bot.db = db;
  registerBuiltinCommands(bot.router);
  logger.info('测试日志', { secret: 'hidden-value' });

  const server = new LocalHttpServer(bot, logger);
  server.start();
  const base = `http://127.0.0.1:${await waitPort(server)}`;
  const headers = { 'X-Local-Token': 'test-token' };

  try {
    const page = await fetch(`${base}/`);
    assert.equal(page.status, 200);
    const html = await page.text();
    assert.ok(html.includes('管理后台'));
    assert.ok(html.includes('/app/style.css') && html.includes('/app/vue-app.js'));

    const css = await fetch(`${base}/app/style.css`);
    assert.equal(css.status, 200);
    assert.ok(css.headers.get('content-type')?.includes('text/css'));
    const adminFallback = await fetch(`${base}/admin.css`);
    assert.equal(adminFallback.status, 200);
    assert.ok(adminFallback.headers.get('content-type')?.includes('text/css'));
    const js = await fetch(`${base}/app/vue-app.js`);
    assert.equal(js.status, 200);
    assert.ok(js.headers.get('content-type')?.includes('javascript'));
    assert.equal((await fetch(`${base}/js/nonexistent.js`)).status, 404);

    assert.equal((await fetch(`${base}/api/overview`)).status, 401);

    const overview = await (await fetch(`${base}/api/overview`, { headers })).json();
    assert.equal(overview.ok, true);
    assert.ok(overview.commandCount >= 7);
    assert.equal(overview.checkinCount, 1);
    assert.equal(overview.config.authEnabled, true);
    assert.ok(!JSON.stringify(overview).includes('clientSecret'));

    const logs = await (await fetch(`${base}/api/logs`, { headers })).json();
    assert.ok(logs.entries.length >= 2);
    assert.ok(!JSON.stringify(logs.entries).includes('hidden-value'));

    const data = await (await fetch(`${base}/api/data`, { headers })).json();
    assert.equal(data.checkins.length, 1);
    assert.equal(data.countdowns.length, 1);

    assert.equal(
      (await fetch(`${base}/api/data/reset`, { method: 'POST', headers, body: JSON.stringify({}) })).status,
      400,
    );
    const removed = await (
      await fetch(`${base}/api/data/countdown/delete`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ id: 'cd1' }),
      })
    ).json();
    assert.equal(removed.removed, 1);

    const reset = await (
      await fetch(`${base}/api/data/reset`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ confirm: 'RESET' }),
      })
    ).json();
    assert.equal(reset.ok, true);

    const empty = await (await fetch(`${base}/api/data`, { headers })).json();
    assert.equal(empty.checkins.length, 0);
    assert.equal(empty.countdowns.length, 0);
  } finally {
    server.stop();
  }
});

test('网页管理：公会总览与详情接口', async () => {
  const env = {
    ...process.env,
    QQBOT_HTTP_PORT: '0',
    QQBOT_HTTP_TOKEN: 'test-token',
    QQBOT_DB_ENABLED: 'false',
  };
  const config = loadConfig({ dryRun: true }, env);
  const logger = new Logger('info', undefined, 50);
  const bot = new QQBot(config, logger);
  bot.logger = logger;

  const guild = {
    id: 7, name: '南瓜派', notice: '今晚团本', description: '休闲公会，欢迎养老玩家', ownerOpenid: 'O1', joinMode: 'approve' as const,
    createdAt: '2026-12-08 21:00:00', memberCount: 2, contribution: 120,
  };
  let capturedSort = '';
  const db: any = new NullDatabase();
  db.listGuilds = async (_limit: number, _offset: number, sort: string) => { capturedSort = sort; return [guild]; };
  db.counts = async (_only?: string[]) => ({ guild_announcements: 3 });
  db.getGuildOwnerNames = async (_openids: string[]) => new Map([['O1', 'PumpkinVegetable']]);
  db.countGuildRequestsByGuild = async (_ids: number[]) => new Map([[7, 1]]);
  db.countGuildAnnouncementsByGuild = async (_ids: number[]) => new Map([[7, 2]]);
  db.getMember = async () => ({ name: '狂笑南瓜切蔬菜', groupName: 'PumpkinVegetable' });
  db.countGuildRequests = async () => 1;
  db.countGuildAnnouncements = async () => 2;
  db.getGuildById = async (id: number) => (id === 7 ? guild : null);
  db.listGuildMembers = async () => [{
    guildId: 7, openid: 'O1', displayName: '南瓜', role: 'leader', contribution: 100,
    chatPoints: 60, donatedPoints: 40, joinedAt: '2026-12-08 21:00:00', lastActive: '',
  }];
  db.listGuildAnnouncements = async () => [{
    id: 1, guildId: 7, authorOpenid: 'O1', authorName: '南瓜',
    content: '集合', atAll: true, createdAt: '2026-12-08 22:15',
  }];
  db.listGuildRequests = async () => [{
    guildId: 7, openid: 'O2', displayName: '鱼片', createdAt: '2026-12-08 22:10',
  }];
  db.getGuildPlayerNames = async () => new Map([['O1', 'PumpkinVegetable']]);
  bot.db = db;
  registerBuiltinCommands(bot.router);

  const server = new LocalHttpServer(bot, logger);
  server.start();
  const base = `http://127.0.0.1:${await waitPort(server)}`;
  const headers = { 'X-Local-Token': 'test-token' };

  try {
    assert.equal((await fetch(`${base}/api/guilds`)).status, 401);

    const list = await (await fetch(`${base}/api/guilds?sort=contribution`, { headers })).json();
    assert.equal(list.guilds.length, 1);
    assert.equal(list.guilds[0].ownerName, 'PumpkinVegetable');
    assert.equal(list.guilds[0].description, '休闲公会，欢迎养老玩家');
    assert.equal(list.guilds[0].pending, 1);
    assert.equal(list.guilds[0].announcementCount, 2);
    assert.deepEqual(list.totals, { guilds: 1, members: 2, contribution: 120, announcements: 3, wars: 0, liveWars: 0 });
    assert.equal(capturedSort, 'contribution');

    const detail = await (await fetch(`${base}/api/guild/detail?id=7`, { headers })).json();
    assert.equal(detail.guild.name, '南瓜派');
    assert.equal(detail.ownerName, 'PumpkinVegetable');
    assert.equal(detail.members[0].gameName, 'PumpkinVegetable');
    assert.equal(detail.announcements[0].atAll, true);
    assert.equal(detail.requests[0].displayName, '鱼片');

    assert.equal((await fetch(`${base}/api/guild/detail?id=abc`, { headers })).status, 400);
    assert.equal((await fetch(`${base}/api/guild/detail?id=99`, { headers })).status, 404);
  } finally {
    server.stop();
  }
});

test('网页管理：改公会资料、成员身份与解散', async () => {
  const env = {
    ...process.env,
    QQBOT_HTTP_PORT: '0',
    QQBOT_HTTP_TOKEN: 'test-token',
    QQBOT_DB_ENABLED: 'false',
  };
  const config = loadConfig({ dryRun: true }, env);
  const logger = new Logger('info', undefined, 50);
  const bot = new QQBot(config, logger);
  bot.logger = logger;

  let guild: any = {
    id: 7, name: '南瓜派', notice: '旧公告', description: '旧介绍', ownerOpenid: 'O1',
    joinMode: 'approve' as const, createdAt: '2026-12-08 21:00:00', memberCount: 3, contribution: 120,
  };
  const calls: string[] = [];
  let lastPatch: any = null;
  const members = new Map<string, any>([
    ['O1', { guildId: 7, openid: 'O1', displayName: '南瓜', role: 'leader', contribution: 100, chatPoints: 60, donatedPoints: 40 }],
    ['O2', { guildId: 7, openid: 'O2', displayName: '鱼片', role: 'member', contribution: 20, chatPoints: 20, donatedPoints: 0 }],
    ['O3', { guildId: 7, openid: 'O3', displayName: '甲', role: 'vice', contribution: 0, chatPoints: 0, donatedPoints: 0 }],
  ]);

  const db: any = new NullDatabase();
  db.getGuildById = async (id: number) => (id === guild.id ? guild : null);
  db.getGuildByName = async (name: string) => (name === '鱼塘' ? { ...guild, id: 9, name: '鱼塘' } : null);
  db.renameGuild = async (_id: number, name: string) => {
    calls.push(`rename:${name}`);
    if (name === '鱼塘') return { ok: false, message: '被占了' };
    guild = { ...guild, name };
    return { ok: true, message: '改好了' };
  };
  db.updateGuildSettings = async (_id: number, patch: any) => {
    lastPatch = patch;
    guild = { ...guild, ...patch };
    calls.push('update');
  };
  db.addGuildAnnouncement = async (_id: number, _o: string, _n: string, content: string, atAll: boolean) => {
    calls.push(`ann:${content}:${atAll}`);
    return 1;
  };
  db.getGuildMember = async (_id: number, openid: string) => members.get(openid) ?? null;
  db.countGuildVices = async () => 3;
  db.setGuildRole = async (_id: number, openid: string, role: string) => { calls.push(`role:${openid}:${role}`); return 1; };
  db.removeGuildMember = async (_id: number, openid: string) => { calls.push(`remove:${openid}`); return 1; };
  db.transferGuild = async (_id: number, openid: string) => { calls.push(`transfer:${openid}`); };
  db.listGuildRequests = async () => [{ guildId: 7, openid: 'O4', displayName: '新鱼', createdAt: '2026-12-09 10:00' }];
  db.removeGuildRequest = async (_id: number, openid: string) => { calls.push(`reject:${openid}`); return 1; };
  db.addGuildMember = async (_id: number, openid: string) => { calls.push(`accept:${openid}`); return { ok: true, message: '已加入' }; };
  db.deleteGuild = async (_id: number) => { calls.push('delete'); };
  bot.db = db;
  registerBuiltinCommands(bot.router);

  const server = new LocalHttpServer(bot, logger);
  server.start();
  const base = `http://127.0.0.1:${await waitPort(server)}`;
  const headers = { 'X-Local-Token': 'test-token', 'Content-Type': 'application/json' };
  const post = (path: string, body: unknown) => fetch(`${base}${path}`, { method: 'POST', headers, body: JSON.stringify(body) });

  try {
    // 没 token 一律挡住
    assert.equal((await fetch(`${base}/api/guild/update`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: 7 }),
    })).status, 401);

    // 正常改：改名 + 介绍 + 公告 + 加入方式，公告同时留底
    const updated = await post('/api/guild/update', {
      id: 7, name: '南瓜派二号', description: '休闲养老', notice: '周六团本',
      joinMode: 'open', publishNotice: true, atAll: true,
    });
    assert.equal(updated.status, 200);
    assert.deepEqual(lastPatch, { notice: '周六团本', description: '休闲养老', joinMode: 'open' });
    assert.ok(calls.includes('rename:南瓜派二号'));
    assert.ok(calls.includes('ann:周六团本:true'));

    // 名字被占 / 加入方式非法 / 公告太长
    assert.equal((await post('/api/guild/update', { id: 7, name: '鱼塘' })).status, 400);
    assert.equal((await post('/api/guild/update', { id: 7, joinMode: 'whatever' })).status, 400);
    assert.equal((await post('/api/guild/update', { id: 7, notice: '长'.repeat(501) })).status, 400);
    assert.equal((await post('/api/guild/update', { id: 99, notice: 'x' })).status, 404);

    // 成员身份：会长不能改、副会长满 3 个不能加、普通成员可升
    assert.equal((await post('/api/guild/member/role', { id: 7, openid: 'O1', role: 'vice' })).status, 400);
    assert.equal((await post('/api/guild/member/role', { id: 7, openid: 'O2', role: 'vice' })).status, 400);
    const demoted = await post('/api/guild/member/role', { id: 7, openid: 'O3', role: 'member' });
    assert.equal(demoted.status, 200);
    assert.ok(calls.includes('role:O3:member'));
    assert.equal((await post('/api/guild/member/role', { id: 7, openid: 'O9', role: 'vice' })).status, 404);

    // 移出：会长拦，普通成员放行
    assert.equal((await post('/api/guild/member/remove', { id: 7, openid: 'O1' })).status, 400);
    assert.equal((await post('/api/guild/member/remove', { id: 7, openid: 'O2' })).status, 200);
    assert.ok(calls.includes('remove:O2'));

    // 转让会长
    assert.equal((await post('/api/guild/member/transfer', { id: 7, openid: 'O1' })).status, 400);
    assert.equal((await post('/api/guild/member/transfer', { id: 7, openid: 'O2' })).status, 200);
    assert.ok(calls.includes('transfer:O2'));

    // 审批：同意入会、拒绝申请、查无记录
    const accepted = await post('/api/guild/request/handle', { id: 7, openid: 'O4', approve: true });
    assert.equal(accepted.status, 200);
    assert.ok(calls.includes('accept:O4'));
    assert.equal((await post('/api/guild/request/handle', { id: 7, openid: 'O4', approve: false })).status, 200);
    assert.ok(calls.includes('reject:O4'));
    assert.equal((await post('/api/guild/request/handle', { id: 7, openid: 'O8', approve: true })).status, 404);

    // 解散：名字不对不给删
    assert.equal((await post('/api/guild/delete', { id: 7, confirm: '南瓜' })).status, 400);
    assert.ok(!calls.includes('delete'));
    assert.equal((await post('/api/guild/delete', { id: 7, confirm: guild.name })).status, 200);
    assert.ok(calls.includes('delete'));
  } finally {
    server.stop();
  }
});

test('选群友：模糊搜索、官方成员同步与网页拉人', async () => {
  const env = {
    ...process.env,
    QQBOT_HTTP_PORT: '0',
    QQBOT_HTTP_TOKEN: 'test-token',
    QQBOT_DB_ENABLED: 'false',
  };
  const config = loadConfig({ dryRun: true }, env);
  const logger = new Logger('info', undefined, 50);
  const bot = new QQBot(config, logger);
  bot.logger = logger;

  const calls: string[] = [];
  let lastSearch = '';
  const db: any = new NullDatabase();
  db.searchMemberPicks = async (q: string, limit: number) => {
    lastSearch = `${q}|${limit}`;
    return [
      { openid: 'O1', name: '南瓜', groupName: '南瓜', gameName: 'Pumpkin', messageCount: 12, lastSeen: '2026-12-09 10:00:00', guildId: 0, guildName: '' },
      { openid: 'O2', name: '鱼片', groupName: '鱼片', gameName: '', messageCount: 0, lastSeen: '', guildId: 3, guildName: '鱼塘' },
    ];
  };
  db.getLatestGroupOpenid = async () => 'G1';
  db.ensureMembers = async (list: any[]) => { calls.push(`ensure:${list.length}`); return 2; };
  db.getGuildById = async (id: number) => (id === 7 ? { id: 7, name: '南瓜派' } : null);
  db.getMember = async (openid: string) => (openid === 'O1' ? { name: '南瓜', groupName: '南瓜' } : null);
  db.addGuildMember = async (id: number, openid: string, role: string, name: string) => {
    calls.push(`add:${id}:${openid}:${role}:${name}`);
    return openid === 'O2'
      ? { ok: false, message: 'TA 已经在「鱼塘」了' }
      : { ok: true, message: '已加入' };
  };
  bot.db = db;
  const apiMock: any = {
    getGroupMembers: async (groupOpenid: string, cursor: string, limit: number) => {
      calls.push(`official:${groupOpenid}:${cursor || '-'}:${limit}`);
      return cursor
        ? { list: [{ member_openid: 'O9', nickname: '潜水鱼' }] }
        : { list: [{ member_openid: 'O1', nickname: '南瓜' }], next_cursor: 'c2' };
    },
  };
  // 真实 listGroupMembers 走 getGroupMembers 翻页，这里用同一个假接口拼出来
  apiMock.listGroupMembers = async (groupOpenid: string) => {
    const out: Array<{ openid: string; name: string }> = [];
    let cursor = '';
    for (let page = 0; page < 5; page += 1) {
      const data = await apiMock.getGroupMembers(groupOpenid, cursor || undefined, 100);
      const list = (data.list ?? data.members ?? []) as Array<Record<string, any>>;
      for (const item of list) out.push({ openid: String(item.member_openid ?? ''), name: String(item.nickname ?? '') });
      cursor = String(data.next_cursor ?? '');
      if (!cursor || list.length === 0) break;
    }
    return out;
  };
  bot.api = apiMock;
  registerBuiltinCommands(bot.router);

  const server = new LocalHttpServer(bot, logger);
  server.start();
  const base = `http://127.0.0.1:${await waitPort(server)}`;
  const headers = { 'X-Local-Token': 'test-token', 'Content-Type': 'application/json' };
  const post = (path: string, body: unknown) => fetch(`${base}${path}`, { method: 'POST', headers, body: JSON.stringify(body) });

  try {
    // 搜索：关键词与 limit 都要透传给数据库
    const found = await (await fetch(`${base}/api/members/search?q=${encodeURIComponent('南')}&limit=5`, { headers })).json();
    assert.equal(found.ok, true);
    assert.equal(found.members.length, 2);
    assert.equal(lastSearch, '南|5');
    assert.equal(found.members[1].guildName, '鱼塘');

    // 没 token 挡住
    assert.equal((await fetch(`${base}/api/members/search?q=南`)).status, 401);

    // 官方同步：两页拉完，写库一次
    const synced = await (await post('/api/members/sync', {})).json();
    assert.equal(synced.ok, true);
    assert.equal(synced.fetched, 2);
    assert.equal(synced.added, 2);
    assert.ok(calls.includes('ensure:2'));
    assert.ok(calls.includes('official:G1:-:100'));
    assert.ok(calls.includes('official:G1:c2:100'));

    // 网页拉人：普通群友能拉，已在别的公会的拦下
    const added = await (await post('/api/guild/member/add', { id: 7, openid: 'O1' })).json();
    assert.equal(added.ok, true);
    assert.match(added.message, /南瓜/);
    assert.ok(calls.includes('add:7:O1:member:南瓜'));
    assert.equal((await post('/api/guild/member/add', { id: 7, openid: 'O2' })).status, 400);
    assert.equal((await post('/api/guild/member/add', { id: 7 })).status, 400);
    assert.equal((await post('/api/guild/member/add', { id: 99, openid: 'O1' })).status, 404);
  } finally {
    server.stop();
  }
});

test('群友分类：按群 / 私聊筛选，群名刷新与档案里的所在群', async () => {
  const env = {
    ...process.env,
    QQBOT_HTTP_PORT: '0',
    QQBOT_HTTP_TOKEN: 'test-token',
    QQBOT_DB_ENABLED: 'false',
  };
  const config = loadConfig({ dryRun: true }, env);
  const logger = new Logger('info', undefined, 50);
  const bot = new QQBot(config, logger);
  bot.logger = logger;

  const calls: string[] = [];
  const db: any = new NullDatabase();
  db.getGroups = async () => [
    { groupOpenid: 'G1AAAAAA', name: '南瓜群', memberCount: 2, messageCount: 30, lastSeen: '2026-12-09 10:00:00' },
    { groupOpenid: 'G2BBBBBB', name: '', memberCount: 1, messageCount: 4, lastSeen: '2026-12-08 09:00:00' },
  ];
  db.saveGroupName = async (openid: string, name: string) => { calls.push(`name:${openid}:${name}`); };
  db.getMembers = async (limit: number, sort: string, filter: any) => {
    calls.push(`members:${limit}:${sort}:${JSON.stringify(filter)}`);
    return [{
      openid: 'O1', name: '南瓜', groupName: '南瓜', c2cName: '狂笑南瓜切蔬菜', scene: 'group',
      messageCount: 12, points: 3, streak: 1, bindingCount: 0, commandCount: 2, violationCount: 0,
      firstSeen: '2026-12-01 10:00:00', lastSeen: '2026-12-09 10:00:00', nameChanges: 0,
      spentPoints: 0, fishPoints: 0, exp: 20, note: '', tagsJson: '[]', favorite: false,
      groupCount: 2, groupNames: '南瓜群|群 BBBBBB', groupList: '+南瓜群|-群 BBBBBB',
      groupIds: 'G1AAAAAA|G2BBBBBB', activeGroups: 1, leftGroups: 1,
    }];
  };
  db.searchMemberPicks = async (q: string, limit: number, filter: any, offset: number) => {
    calls.push(`search:${q}:${limit}:${JSON.stringify(filter)}:${offset}`);
    return [{
      openid: 'O1', name: '南瓜', groupName: '南瓜', gameName: '', messageCount: 12,
      lastSeen: '2026-12-09 10:00:00', guildId: 0, guildName: '',
      groupCount: 1, groupNames: '南瓜群', groupList: '+南瓜群', groupIds: 'G1AAAAAA',
      activeGroups: 1, leftGroups: 0,
    }];
  };
  db.countMemberPicks = async (q: string, filter: any) => {
    calls.push(`count:${q}:${JSON.stringify(filter)}`);
    return 1;
  };
  db.getMemberGroup = async () => 'G1AAAAAA';
  bot.db = db;
  bot.api = {
    getGroupInfo: async (groupOpenid: string) => {
      calls.push(`info:${groupOpenid}`);
      return { group_openid: groupOpenid, group_name: '南瓜大群' };
    },
  } as any;

  const server = new LocalHttpServer(bot, logger);
  server.start();
  const base = `http://127.0.0.1:${await waitPort(server)}`;
  const headers = { 'X-Local-Token': 'test-token', 'Content-Type': 'application/json' };

  try {
    // 群目录：没名字的群用尾号兜底成 displayName
    const groups = await (await fetch(`${base}/api/groups`, { headers })).json();
    assert.equal(groups.ok, true);
    assert.equal(groups.groups[0].displayName, '南瓜群');
    assert.equal(groups.groups[1].displayName, '群 BBBBBB');

    // 档案列表：群 + 场景一起透传，返回里带所在群
    const members = await (await fetch(`${base}/api/members?limit=50&group=G1AAAAAA&scene=c2c`, { headers })).json();
    assert.equal(members.ok, true);
    assert.equal(members.members[0].groupNames, '南瓜群|群 BBBBBB');
    assert.ok(calls.includes('members:50:messages:{"scene":"c2c","group":"G1AAAAAA","status":""}'));

    // 选人组件：搜索范围也要跟着群走
    const found = await (await fetch(`${base}/api/members/search?q=${encodeURIComponent('南')}&group=G2BBBBBB&scene=c2c`, { headers })).json();
    assert.equal(found.members.length, 1);
    assert.ok(calls.includes('search:南:20:{"group":"G2BBBBBB","scene":"c2c","status":""}:0'));
    assert.ok(calls.includes('count:南:{"group":"G2BBBBBB","scene":"c2c","status":""}'));
    assert.equal(found.total, 1);
    assert.equal(found.hasMore, false);

    // 刷新群名：两个群各调一次官方接口，拿到的名字写库
    const refreshed = await (await fetch(`${base}/api/groups/refresh`, { method: 'POST', headers, body: '{}' })).json();
    assert.equal(refreshed.ok, true);
    assert.equal(refreshed.updated.length, 2);
    assert.ok(calls.includes('info:G1AAAAAA'));
    assert.ok(calls.includes('name:G2BBBBBB:南瓜大群'));

    // 从某个群的筛选点进档案：禁言目标群用筛的那个，而不是「最近说话的群」
    const detail = await (await fetch(`${base}/api/member/detail?openid=O1&scene=group&group=G2BBBBBB`, { headers })).json();
    assert.equal(detail.groupOpenid, 'G2BBBBBB');

    // 导出的表头多了所在群 / 群数
    const csv = await (await fetch(`${base}/api/member/export.csv`, { headers })).text();
    assert.match(csv, /所在群/);
    assert.match(csv, /南瓜群 \/ 群 BBBBBB/);
  } finally {
    server.stop();
  }
});
