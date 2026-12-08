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
    assert.ok((await page.text()).includes('管理后台'));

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
  db.counts = async () => ({ guild_announcements: 3 });
  let memberScene = '';
  db.getMember = async (_openid: string, scene: string) => {
    memberScene = scene;
    return { name: '狂笑南瓜切蔬菜', groupName: 'PumpkinVegetable' };
  };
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
    assert.equal(memberScene, 'group');
    assert.equal(list.guilds[0].pending, 1);
    assert.equal(list.guilds[0].announcementCount, 2);
    assert.deepEqual(list.totals, { guilds: 1, members: 2, contribution: 120, announcements: 3 });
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
