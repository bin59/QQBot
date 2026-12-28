import assert from 'node:assert/strict';
import test from 'node:test';
import { Router } from '../src/router';
import { Logger } from '../src/logger';
import { loadConfig } from '../src/config';
import { NullDatabase } from '../src/db';
import { registerServerInfoCommands } from '../src/features/serverinfo';
import { clearBridgeCache, handleServerApi, type ServerApiInput } from '../src/features/serverapi';
import type { PlanLookup } from '../src/plan';
import type { QQBot } from '../src/bot';

const logger = new Logger('error');
const config = loadConfig({ dryRun: true });

function fakePlan(calls: Record<string, unknown> = {}): PlanLookup {
  return {
    search: async () => [],
    topBalances: async (limit: number) => {
      calls.balanceLimit = limit;
      return [{ uuid: 'u1', name: 'Pumpkin', platform: 'java' as const, balance: 1234.5 }];
    },
    balanceCount: async () => 1,
    profile: async (keyword: string) => ({
      uuid: 'u1', name: keyword, nickname: '南瓜', platform: 'java' as const,
      balance: 1234.5, balanceRank: 2, registered: 1, lastSeen: 2, online: false,
      totalSeconds: 3600, sessions: 3, mobKills: 10, deaths: 4, pvpKills: 2, pvpDeaths: 1,
      avgPing: 30, banned: false, opped: false,
    }),
    topPlaytime: async () => [{ uuid: 'u2', name: 'Steve', platform: 'bedrock' as const, value: 7200, extra: 5 }],
    topDeaths: async () => [],
    topKills: async () => [],
    rankCount: async (kind: string) => (kind === 'playtime' ? 7 : 0),
    listPlayers: async (limit: number, offset: number) => {
      calls.page = [limit, offset];
      return [{ uuid: 'u1', name: 'Pumpkin', platform: 'java' as const, lastSeen: 3, online: true, totalSeconds: 60, sessions: 2 }];
    },
    playerCount: async () => 42,
    onlinePlayers: async () => [{ name: 'Pumpkin', platform: 'java' as const, since: 1, seconds: 60, ping: 22 }],
    summary: async () => ({
      serverName: '南瓜生存服', version: '5.9', players: 42, online: 1, todayActive: 6, weekNew: 2,
      tps: 19.9, mspt: 7.4, cpu: 12, ramMb: 2048, entities: 200, chunks: 30,
    }),
    close: async () => {},
  };
}

function call(
  pathname: string,
  query = new URLSearchParams(),
  options: { method?: string; plan?: PlanLookup | null; withCommands?: boolean; hub?: any } = {},
) {
  const router = new Router(config, logger);
  router.register({ name: '测试用', description: '不是服务器命令', handler: () => '' });
  if (options.withCommands) registerServerInfoCommands(router, new NullDatabase(), {});
  const bot = {
    router,
    plan: options.plan === null ? undefined : (options.plan ?? fakePlan()),
    mcBridgeHub: options.hub,
    settings: { get: () => ({ mcBridge: { enabled: true, servers: options.hub ? [{ id: 'survival' }] : [] } }) },
  } as unknown as QQBot;
  const input: ServerApiInput = {
    method: options.method ?? 'GET',
    pathname,
    query,
    body: {},
    bot,
    db: new NullDatabase(),
    log: logger,
  };
  return handleServerApi(input);
}

test('概况：Plan 连上时给出摘要与在线数', async () => {
  const result = await call('/api/server/overview');
  const data = result!.data as any;
  assert.equal(result!.status, 200);
  assert.equal(data.available, true);
  assert.equal(data.summary.serverName, '南瓜生存服');
  assert.equal(data.onlineCount, 1);
  assert.equal(data.online[0].name, 'Pumpkin');
});

test('Plan 没连上时每个数据接口都说清原因，不返回空的假数据', async () => {
  for (const path of ['/api/server/overview', '/api/server/players', '/api/server/ranks', '/api/server/player']) {
    const result = await call(path, new URLSearchParams({ keyword: 'x' }), { plan: null });
    const data = result!.data as any;
    assert.equal(data.available, false, path);
    assert.match(data.reason, /Plan 只读库未启用/);
  }
});

test('玩家列表分页参数有边界，总数用 playerCount', async () => {
  const calls: Record<string, unknown> = {};
  const result = await call('/api/server/players', new URLSearchParams({ limit: '999', offset: '-5' }), { plan: fakePlan(calls) });
  const data = result!.data as any;
  assert.deepEqual(calls.page, [50, 0], 'limit 夹到 50，offset 不许为负');
  assert.equal(data.total, 42);
  assert.equal(data.onlineCount, 1);
});

test('排行榜：南瓜币走 balanceCount，其它榜走 rankCount', async () => {
  const balance = await call('/api/server/ranks', new URLSearchParams({ kind: 'balance' }));
  assert.equal((balance!.data as any).kind, 'balance');
  assert.equal((balance!.data as any).total, 1);

  const playtime = await call('/api/server/ranks', new URLSearchParams({ kind: 'playtime' }));
  assert.equal((playtime!.data as any).total, 7);
  assert.equal((playtime!.data as any).rows[0].name, 'Steve');

  const fallback = await call('/api/server/ranks', new URLSearchParams({ kind: '瞎写' }));
  assert.equal((fallback!.data as any).kind, 'balance', '非法榜单回落到南瓜币');
});

test('查玩家要填关键词；群内命令清单只挑带标记的 9 条', async () => {
  const empty = await call('/api/server/player');
  assert.equal(empty!.status, 400);
  const found = await call('/api/server/player', new URLSearchParams({ keyword: 'Steve' }));
  assert.equal((found!.data as any).profile.name, 'Steve');

  const commands = await call('/api/server/commands', new URLSearchParams(), { withCommands: true });
  const list = (commands!.data as any).commands;
  assert.equal(list.length, 9);
  assert.ok(list.some((item: any) => item.name === '服务器'));
  assert.ok(!list.some((item: any) => item.name === '测试用'));
});

test('玩家搜索 /api/server/psearch：按关键词给候选（后台玩家名输入框用），空词返回空、Plan 没开也说清', async () => {
  const base = fakePlan();
  const plan: PlanLookup = {
    ...base,
    search: async (keyword: string) => keyword
      ? [{ uuid: 'u1', name: 'Pumpkin', nickname: '南瓜', platform: 'java' as const }]
      : [],
  };
  const hit = await call('/api/server/psearch', new URLSearchParams({ q: 'Pum' }), { plan });
  assert.equal(hit!.status, 200);
  assert.equal((hit!.data as any).available, true);
  assert.equal((hit!.data as any).rows[0].name, 'Pumpkin');
  assert.equal((hit!.data as any).rows[0].nickname, '南瓜');

  const empty = await call('/api/server/psearch', new URLSearchParams({ q: '' }), { plan });
  assert.equal((empty!.data as any).rows.length, 0);

  const off = await call('/api/server/psearch', new URLSearchParams({ q: 'P' }), { plan: null });
  assert.equal((off!.data as any).available, false);
  assert.equal((off!.data as any).rows.length, 0);
});

test('未知路径交给后续路由，非 GET 明确拒绝', async () => {
  assert.equal(await call('/api/server/whatever'), null);
  const post = await call('/api/server/overview', new URLSearchParams(), { method: 'POST' });
  assert.equal(post!.status, 405);
});

test('概况：多服务器 —— 每台服务器一张卡（在线名单 / 今日活跃 / 总玩家 / 采样指标）', async () => {
  const plan: PlanLookup = {
    ...fakePlan(),
    summary: async () => ({
      serverName: '生存服', version: '5.9', players: 333, online: 3, todayActive: 9, weekNew: 2,
      serverCount: 2, tps: 19.9, mspt: 7.4, cpu: 12, ramMb: 2048, entities: 200, chunks: 30,
    }),
    serverOverviews: async () => [
      {
        id: 1, name: '生存服', webAddress: 'http://plan.example:8804', version: '5.8',
        lastSampleAt: Date.now() - 10_000, live: true, online: 2,
        onlinePlayers: [
          { name: 'Pumpkin', platform: 'java', since: 1, seconds: 60, ping: 22 },
          { name: '.Bedrock', platform: 'bedrock', since: 2, seconds: 30, ping: null },
        ],
        todayActive: 5, todayPlayers: ['Pumpkin', 'Alex'], totalPlayers: 300,
        tps: 19.8, mspt: 7.7, cpu: 11, ramMb: 2048, entities: 100, chunks: 20, sampledOnline: 2,
      },
      {
        id: 2, name: '空岛服', webAddress: 'http://sky.example:8804', version: '5.9',
        lastSampleAt: 0, live: false, online: 0, onlinePlayers: [],
        todayActive: 0, todayPlayers: [], totalPlayers: 20,
        tps: null, mspt: null, cpu: null, ramMb: null, entities: null, chunks: null, sampledOnline: null,
      },
    ],
  };
  const result = await call('/api/server/overview', new URLSearchParams(), { plan });
  const data = result!.data as any;
  assert.equal(result!.status, 200);
  assert.equal(data.available, true);
  assert.equal(data.serverCount, 2);
  assert.equal(data.servers.length, 2);
  assert.equal(data.servers[0].name, '生存服');
  assert.equal(data.servers[0].online, 2);
  assert.equal(data.servers[0].todayActive, 5);
  assert.equal(data.servers[0].totalPlayers, 300);
  assert.equal(data.servers[1].live, false);
  assert.equal(data.summary.players, 333);
  assert.equal(data.summary.online, 3);
  assert.equal(data.summary.todayActive, 9);
  assert.equal(data.onlineCount, 3);
  assert.deepEqual(data.online.map((p: any) => p.name), ['Pumpkin', '.Bedrock']);
  assert.equal(data.online[1].serverName, '生存服');
  assert.equal(data.online[0].serverId, 1);
});

test('概况：群服互通（MCQQBotBridge）在线优先 —— 插件 PLAYER_LIST 实时名单顶替 Plan 采样', async () => {
  clearBridgeCache();
  const hub: any = {
    state: () => [
      {
        id: 'survival', name: '生存服', connected: true, pluginVersion: '2.4.0',
        serverDescription: 'survival@cloud', players: ['Steve'], lastSeen: 1700000000000, pendingBinds: 0,
      },
      { id: 'minigames', name: '小游戏服', connected: false, pluginVersion: '', serverDescription: '', players: [], lastSeen: 0, pendingBinds: 0 },
    ],
    queryPlayers: async (id: string) => (id === 'survival'
      ? [{ name: 'Steve', uuid: 'uuid-steve', bedrock: false }, { name: '.BedrockKid', uuid: 'uuid-kid', bedrock: true }]
      : null),
    queryServerInfo: async () => ({ serverName: '南瓜生存服', serverVersion: '1.21.4', pluginVersion: '2.4.0', hasGeyser: true, onlineMode: true }),
    playerUuid: () => 'uuid-steve',
  };
  const result = await call('/api/server/overview', new URLSearchParams(), { hub });
  const data = result!.data as any;
  assert.equal(data.available, true);
  assert.equal(data.onlineSource, 'bridge');
  assert.equal(data.onlineCount, 2, '两台在线玩家（Steve + 基岩玩家）');
  assert.equal(data.planOnlineCount, 1, 'Plan 采样在线照旧回传，方便对照');
  assert.equal(data.online.length, 2);
  assert.equal(data.online[1].platform, 'bedrock');
  assert.equal(data.online[0].serverName, '生存服');
  assert.equal(data.bridge.connected, 1);
  assert.equal(data.bridge.total, 2);
  assert.equal(data.bridge.servers[0].source, 'live');
  assert.equal(data.bridge.servers[0].serverInfo.hasGeyser, true);
  assert.equal(data.bridge.servers[1].source, 'none');

  // 玩家列表也带 onlineNames（状态列显示在线）
  const players = await call('/api/server/players', new URLSearchParams(), { hub });
  const pdata = players!.data as any;
  assert.equal(pdata.onlineSource, 'bridge');
  assert.equal(pdata.onlineCount, 2);
  assert.deepEqual(pdata.onlineNames, ['Steve', '.BedrockKid']);

  // 没配服务器 / 没连接 → 退回 Plan 采样
  clearBridgeCache();
  const none = await call('/api/server/overview', new URLSearchParams(), { hub: { state: () => [] } });
  assert.equal((none!.data as any).onlineSource, 'plan');
  assert.equal((none!.data as any).onlineCount, 1);
  clearBridgeCache();
});
