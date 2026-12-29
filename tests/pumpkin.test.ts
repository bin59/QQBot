import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadConfig } from '../src/config';
import { Logger } from '../src/logger';
import { Database } from '../src/db';
import { exchangeSinglePumpkin, pumpkinBoard, runPumpkinExchange, runPumpkinExchangeTick, stripScenePrefix } from '../src/features/pumpkin';
import { handlePumpkinApi } from '../src/features/pumpkinapi';

function fixture(overrides: Record<string, unknown> = {}) {
  const config = {
    enabled: true, rate: 2, serverId: 'S1', minPoints: 1,
    dailyEnabled: false, dailyTime: '20:00', intervalEnabled: false, intervalMin: 60,
    groupId: '', pushEnabled: true, pushGroups: ['G1'],
    lastAt: '', lastSummary: '',
    ...overrides,
  };
  const checkins = [
    { key: 'U1', name: '南瓜', points: 10, streak: 3, total: 5 },
    { key: 'U2', name: '鱼片', points: 6, streak: 1, total: 2 },
    { key: 'U3', name: '未绑定', points: 4, streak: 1, total: 1 },
  ];
  const bindings = [
    { qqOpenid: 'U1', platform: 'java', playerName: 'PumpkinKing' },
    { qqOpenid: 'U2', platform: 'bedrock', playerName: '.Fish' },
  ];
  const balances = new Map<string, number>([['U1', 10], ['U2', 6], ['U3', 4]]);
  const commands: string[] = [];
  const records: Array<Record<string, unknown>> = [];
  const pushes: Array<{ scene: string; openid: string; message: any }> = [];
  let failCommand = false;

  const db: any = {
    getPumpkinExchangeConfig: async () => ({ ...config }),
    savePumpkinExchangeConfig: async (patch: Record<string, unknown>) => Object.assign(config, patch, { ...config, ...patch }),
    getCheckins: async () => checkins.map((c) => ({ ...c })),
    getMcBindings: async () => bindings.map((b) => ({ ...b })),
    spendCheckinPoints: async (key: string, amount: number) => {
      const cur = balances.get(key) ?? 0;
      if (cur < amount) return false;
      balances.set(key, cur - amount);
      return true;
    },
    addCheckinPoints: async (key: string, _name: string, amount: number) => {
      balances.set(key, (balances.get(key) ?? 0) + amount);
      return balances.get(key);
    },
    addPumpkinExchange: async (row: Record<string, unknown>) => { records.push(row); return records.length; },
    listPumpkinExchanges: async () => records,
    countPumpkinExchanges: async () => records.length,
  };
  const bot: any = {
    settings: { get: () => ({ mcBridge: { servers: [{ id: 'S1', name: '无规则', enabled: true }] } }) },
    mcBridgeHub: {
      isConnected: (id: string) => id === 'S1',
      state: () => [{ id: 'S1', name: '无规则', connected: true }],
      runCommand: async (serverId: string, command: string) => {
        commands.push(`${serverId}:${command}`);
        if (failCommand) return { success: true, text: 'Unknown command: eco' };
        return { success: true, text: 'Gave coins' };
      },
    },
    sendTo: async (scene: string, openid: string, message: any) => {
      pushes.push({ scene, openid, message });
      return { id: `m${pushes.length}` };
    },
  };
  return {
    config, db, bot, balances, commands, records, pushes,
    setFailCommand(value: boolean) { failCommand = value; },
  };
}

test('积分榜按 1:2 折算南瓜币并识别未绑定玩家', async () => {
  const f = fixture();
  const board = await pumpkinBoard(f.db, f.config);
  assert.equal(board.length, 3);
  assert.equal(board[0]!.coins, 20);
  assert.equal(board[0]!.playerName, 'PumpkinKing');
  assert.equal(board[0]!.canExchange, true);
  assert.equal(board[2]!.canExchange, false);
  assert.ok(board[2]!.reason.includes('未绑定'));
});

test('手动转换：扣除积分、执行 eco give、写成功流水', async () => {
  const f = fixture();
  const result = await runPumpkinExchange(f.bot, f.db, 'manual');
  assert.equal(result.ran, true);
  assert.equal(result.succeeded, 2);
  assert.equal(result.coins, 32);
  assert.deepEqual(f.commands, ['S1:eco give PumpkinKing 20', 'S1:eco give .Fish 12']);
  assert.equal(f.balances.get('U1'), 0);
  assert.equal(f.balances.get('U2'), 0);
  assert.equal(f.balances.get('U3'), 4);
  assert.equal(f.records.length, 2);
  assert.equal(f.records[0]!.status, 'success');
  assert.equal(f.records[0]!.mode, 'manual');
});

test('eco give 失败时回滚积分并记失败流水', async () => {
  const f = fixture();
  f.setFailCommand(true);
  const result = await runPumpkinExchange(f.bot, f.db, 'manual');
  assert.equal(result.succeeded, 0);
  assert.equal(result.failed, 2);
  assert.equal(f.balances.get('U1'), 10);
  assert.equal(f.balances.get('U2'), 6);
  assert.equal(f.records.length, 2);
  assert.equal(f.records[0]!.status, 'failed');
});

test('每日定时与周期定时默认不触发，手动开启后到点执行', async () => {
  const f = fixture();
  const idle = await runPumpkinExchangeTick(f.bot, f.db, undefined, Date.parse('2026-12-28T20:01:00+08:00'));
  assert.equal(idle.ran, false);
  assert.equal(idle.reason, 'not-due');

  f.config.dailyEnabled = true;
  f.config.dailyTime = '20:00';
  const daily = await runPumpkinExchangeTick(f.bot, f.db, undefined, Date.parse('2026-12-28T20:01:00+08:00'));
  assert.equal(daily.ran, true);
  assert.equal(daily.mode, 'daily');

  // 同一天不再重复
  const again = await runPumpkinExchangeTick(f.bot, f.db, undefined, Date.parse('2026-12-28T20:05:00+08:00'));
  assert.equal(again.ran, false);

  // 周期定时：间隔到了再跑一轮
  f.config.dailyEnabled = false;
  f.config.intervalEnabled = true;
  f.config.intervalMin = 60;
  f.config.lastAt = '2026-12-28 19:00:00';
  const interval = await runPumpkinExchangeTick(f.bot, f.db, undefined, Date.parse('2026-12-28T20:05:00+08:00'));
  assert.equal(interval.ran, true);
  assert.equal(interval.mode, 'interval');
});

test('积分 key 带 group: 前缀时仍能匹配绑定，且不重复出两行', async () => {
  const f = fixture();
  f.db.getCheckins = async () => [
    { key: 'group:U1', name: '南瓜', points: 10, streak: 3, total: 5 },
    { key: 'c2c:U1', name: '南瓜', points: 8, streak: 1, total: 1 },
  ];
  const board = await pumpkinBoard(f.db, f.config);
  assert.equal(board.length, 1);
  assert.equal(board[0]!.key, 'group:U1');
  assert.equal(board[0]!.openid, 'U1');
  assert.equal(board[0]!.playerName, 'PumpkinKing');
  assert.equal(board[0]!.canExchange, true);
});

test('选择群后只取群内有角色绑定的玩家并择优绑定，旧 qun 绑定也生效', async () => {
  const f = fixture({ groupId: 'G1' });
  f.db.listPumpkinGroupBindings = async () => [
    { openid: 'U1', name: '南瓜', qqUin: '10001', points: 10, checkinKey: 'group:U1', platform: 'bedrock', playerName: '.old', uuid: '', boundAt: '2026-12-01 10:00:00', isDirect: 1 },
    { openid: 'U1', name: '南瓜', qqUin: '10001', points: 10, checkinKey: 'group:U1', platform: 'java', playerName: 'PumpkinKing', uuid: '', boundAt: '2026-12-02 10:00:00', isDirect: 1 },
    { openid: 'U2', name: '鱼片', qqUin: '10002', points: 0, checkinKey: '', platform: 'bedrock', playerName: '.Fish', uuid: '', boundAt: '2026-08-01 10:00:00', isDirect: 0 },
  ];
  const board = await pumpkinBoard(f.db, f.config);
  assert.equal(board.length, 2);
  const u1 = board.find((r) => r.openid === 'U1')!;
  assert.equal(u1.playerName, 'PumpkinKing');
  assert.equal(u1.platform, 'java');
  assert.equal(u1.canExchange, true);
  const u2 = board.find((r) => r.openid === 'U2')!;
  assert.equal(u2.points, 0);
  assert.equal(u2.canExchange, false);
  assert.ok(u2.reason.includes('积分不足'));

  f.db.spendCheckinPoints = async (key: string, amount: number) => {
    const flat = key.includes(':') ? key.slice(key.indexOf(':') + 1) : key;
    const cur = f.balances.get(flat) ?? 0;
    if (cur < amount) return false;
    f.balances.set(flat, cur - amount);
    return true;
  };
  const result = await runPumpkinExchange(f.bot, f.db, 'manual');
  assert.equal(result.succeeded, 1);
  assert.deepEqual(f.commands, ['S1:eco give PumpkinKing 20']);
  assert.equal(f.pushes.length, 1);
  assert.ok(String(f.pushes[0]!.message.markdown.content).includes('<qqbot-at-user id="U1" />'));
});

test('兑换后群推送：多人只发汇总不 @，单人 @ 本人', async () => {
  const f = fixture();
  const result = await runPumpkinExchange(f.bot, f.db, 'manual');
  assert.equal(result.succeeded, 2);
  assert.equal(f.pushes.length, 1);
  assert.equal(f.pushes[0]!.scene, 'group');
  assert.equal(f.pushes[0]!.openid, 'G1');
  assert.equal(f.pushes[0]!.message.msg_type, 0);
  assert.ok(!String(f.pushes[0]!.message.content).includes('qqbot-at-user'));
  assert.ok(String(f.pushes[0]!.message.content).includes('2 人'));

  const single = fixture();
  single.db.getCheckins = async () => [{ key: 'U1', name: '南瓜', points: 10, streak: 3, total: 5 }];
  await runPumpkinExchange(single.bot, single.db, 'manual');
  assert.equal(single.pushes.length, 1);
  assert.equal(single.pushes[0]!.message.msg_type, 2);
  assert.ok(String(single.pushes[0]!.message.markdown.content).includes('<qqbot-at-user id="U1" />'));
  assert.ok(String(single.pushes[0]!.message.markdown.content).includes('20 南瓜币'));
});

test('未配置推送群或关闭推送时不发群消息', async () => {
  const noGroup = fixture({ pushGroups: [] });
  await runPumpkinExchange(noGroup.bot, noGroup.db, 'manual');
  assert.equal(noGroup.pushes.length, 0);

  const disabled = fixture({ pushEnabled: false });
  await runPumpkinExchange(disabled.bot, disabled.db, 'manual');
  assert.equal(disabled.pushes.length, 0);
});

test('HTTP 接口：配置读写与概览', async () => {
  const f = fixture();
  const log: any = { warn() {}, info() {}, debug() {}, error() {} };
  const overview = await handlePumpkinApi({
    method: 'GET', pathname: '/api/pumpkin/overview', query: new URLSearchParams({ limit: '20' }),
    body: {}, bot: f.bot, db: f.db, log,
  });
  assert.equal(overview!.status, 200);
  const payload = overview!.data as any;
  assert.equal(payload.config.rate, 2);
  assert.equal(payload.config.dailyEnabled, false);
  assert.equal(payload.config.intervalEnabled, false);
  assert.equal(payload.board.length, 3);
  assert.equal(payload.servers[0].connected, true);

  const saved = await handlePumpkinApi({
    method: 'POST', pathname: '/api/pumpkin/settings', query: new URLSearchParams(),
    body: { rate: 3, dailyEnabled: true, dailyTime: '21:30', pushEnabled: true, pushGroups: ['G1', 'G2'] },
    bot: f.bot, db: f.db, log,
  });
  assert.equal(saved!.status, 200);
  assert.equal((saved!.data as any).config.rate, 3);
  assert.equal((saved!.data as any).config.dailyTime, '21:30');
  assert.deepEqual((saved!.data as any).config.pushGroups, ['G1', 'G2']);
});

test('总积分跨群聊与私聊账户累加，兑换时多个账户一起扣完', async () => {
  const f = fixture();
  f.db.getCheckins = async () => [
    { key: 'group:U1', name: '南瓜', points: 10, streak: 3, total: 5 },
    { key: 'c2c:U1', name: '南瓜', points: 8, streak: 1, total: 1 },
    { key: 'group:U2', name: '鱼片', points: 6, streak: 1, total: 2 },
  ];
  f.balances.set('group:U1', 10);
  f.balances.set('c2c:U1', 8);
  f.balances.set('group:U2', 6);
  f.db.spendCheckinPoints = async (key: string, amount: number) => {
    const cur = f.balances.get(key) ?? 0;
    if (cur < amount) return false;
    f.balances.set(key, cur - amount);
    return true;
  };
  const board = await pumpkinBoard(f.db, f.config);
  assert.equal(board.length, 2);
  assert.equal(board[0]!.openid, 'U1');
  assert.equal(board[0]!.points, 18);
  assert.equal(board[0]!.coins, 36);
  assert.deepEqual(board[0]!.entries.map((e) => e.key), ['group:U1', 'c2c:U1']);

  const result = await runPumpkinExchange(f.bot, f.db, 'manual');
  assert.equal(result.succeeded, 2);
  assert.deepEqual(f.commands, ['S1:eco give PumpkinKing 36', 'S1:eco give .Fish 12']);
  assert.equal(f.balances.get('group:U1'), 0);
  assert.equal(f.balances.get('c2c:U1'), 0);
  assert.equal(f.balances.get('group:U2'), 0);
});

test('选择群模式也按总积分汇总，且单人兑换 @ 通知本人', async () => {
  const f = fixture({ groupId: 'G1', pushEnabled: false, pushGroups: [] });
  f.db.listPumpkinGroupBindings = async () => [
    { openid: 'U1', name: '南瓜', qqUin: '10001', points: 18, checkinKey: 'group:U1', checkinKeys: 'group:U1=10,c2c:U1=8', platform: 'java', playerName: 'PumpkinKing', uuid: '', boundAt: '2026-12-02 10:00:00', isDirect: 1 },
  ];
  f.balances.set('group:U1', 10);
  f.balances.set('c2c:U1', 8);
  f.db.spendCheckinPoints = async (key: string, amount: number) => {
    const cur = f.balances.get(key) ?? 0;
    if (cur < amount) return false;
    f.balances.set(key, cur - amount);
    return true;
  };
  f.db.getMemberGroups = async () => [
    { groupOpenid: 'G1', inGroup: 1, lastSeen: '2026-12-29 15:00:00' },
  ];
  const board = await pumpkinBoard(f.db, f.config);
  assert.equal(board[0]!.points, 18);
  assert.equal(board[0]!.coins, 36);

  const res = await exchangeSinglePumpkin(f.bot, f.db, { openid: 'U1' });
  assert.equal(res.ok, true);
  assert.equal(res.coins, 36);
  assert.equal(res.notified, 1);
  assert.deepEqual(f.commands, ['S1:eco give PumpkinKing 36']);
  assert.equal(f.balances.get('group:U1'), 0);
  assert.equal(f.balances.get('c2c:U1'), 0);
  assert.equal(f.records.length, 1);
  assert.equal(f.records[0]!.mode, 'single');
  assert.equal(f.pushes.length, 1);
  assert.ok(String(f.pushes[0]!.message.markdown.content).includes('<qqbot-at-user id="U1" />'));
});

test('单人兑换接口：成功 @ 通知，失败回滚积分且不 @，未绑定拒绝', async () => {
  const f = fixture();
  const log: any = { warn() {}, info() {}, debug() {}, error() {} };
  const one = await handlePumpkinApi({
    method: 'POST', pathname: '/api/pumpkin/exchange-one', query: new URLSearchParams(),
    body: { openid: 'U1' }, bot: f.bot, db: f.db, log,
  });
  assert.equal(one!.status, 200);
  assert.equal((one!.data as any).result.ok, true);
  assert.equal((one!.data as any).result.coins, 20);
  assert.equal(f.balances.get('U1'), 0);
  assert.equal(f.balances.get('U2'), 6);
  assert.equal(f.pushes.length, 1);
  assert.ok(String(f.pushes[0]!.message.markdown.content).includes('<qqbot-at-user id="U1" />'));

  const unbound = await handlePumpkinApi({
    method: 'POST', pathname: '/api/pumpkin/exchange-one', query: new URLSearchParams(),
    body: { openid: 'U3' }, bot: f.bot, db: f.db, log,
  });
  assert.equal(unbound!.status, 400);
  assert.ok(String((unbound!.data as any).error).includes('未绑定'));

  f.setFailCommand(true);
  const failed = await handlePumpkinApi({
    method: 'POST', pathname: '/api/pumpkin/exchange-one', query: new URLSearchParams(),
    body: { openid: 'U2' }, bot: f.bot, db: f.db, log,
  });
  assert.equal(failed!.status, 400);
  assert.equal(f.balances.get('U2'), 6);
  assert.equal(f.records[f.records.length - 1]!.status, 'failed');
  assert.equal(f.pushes.length, 1);
});

test('数据库原子扣多账户总积分：任一账户不足则整体回滚，足额时全部扣完', async () => {
  const config = loadConfig({ dryRun: true }, { ...process.env, QQBOT_DB_ENABLED: 'false' });
  const db = new Database(config, new Logger('error'));
  const balances = new Map<string, number>([['group:U1', 10], ['c2c:U1', 8]]);
  let committed = 0;
  let rolled = 0;
  (db as any).q = async (sql: string, params: any[] = []) => (
    [...balances.entries()].filter(([key]) => params.includes(key)).map(([key, points]) => ({ key, points }))
  );
  (db as any).pool.getConnection = async () => ({
    beginTransaction: async () => {},
    query: async (sql: string, params: any[] = []) => {
      if (sql.includes('FOR UPDATE')) {
        return [[...balances.entries()].filter(([key]) => params.includes(key)).map(([key, points]) => ({ key, points })), []];
      }
      if (sql.includes('UPDATE')) {
        balances.set(String(params[2]), (balances.get(String(params[2])) ?? 0) - Number(params[0]));
        return [{ affectedRows: 1 }, []];
      }
      return [[], []];
    },
    commit: async () => { committed += 1; },
    rollback: async () => { rolled += 1; },
    release: () => {},
  });
  try {
    const unified = await db.getUnifiedPoints('U1');
    assert.equal(unified.points, 18);
    assert.equal(unified.entries.length, 2);

    const insufficient = await db.spendUnifiedPoints([{ key: 'group:U1', points: 12 }, { key: 'c2c:U1', points: 8 }]);
    assert.equal(insufficient, false);
    assert.equal(rolled, 1);
    assert.equal(committed, 0);
    assert.equal(balances.get('group:U1'), 10);
    assert.equal(balances.get('c2c:U1'), 8);

    const ok = await db.spendUnifiedPoints([{ key: 'group:U1', points: 10 }, { key: 'c2c:U1', points: 8 }]);
    assert.equal(ok, true);
    assert.equal(committed, 1);
    assert.equal(balances.get('group:U1'), 0);
    assert.equal(balances.get('c2c:U1'), 0);
  } finally {
    await (db as any).pool.end();
  }
});

test('总积分档案与排行榜按 openid 汇总所有账户（含钓鱼积分），并自动分摊扣分', async () => {
  const config = loadConfig({ dryRun: true }, { ...process.env, QQBOT_DB_ENABLED: 'false' });
  const db = new Database(config, new Logger('error'));
  const balances = new Map<string, { key: string; name: string; points: number; spent_points: number; fish_points: number; streak: number; total: number; last_date: string }>([
    ['group:U1', { key: 'group:U1', name: '南瓜', points: 20, spent_points: 0, fish_points: 12, streak: 3, total: 5, last_date: '2026-12-28' }],
    ['c2c:U1', { key: 'c2c:U1', name: '南瓜', points: 8, spent_points: 2, fish_points: 5, streak: 1, total: 2, last_date: '2026-12-29' }],
  ]);
  const unifiedRow = {
    openid: 'U1', name: '南瓜', points: 28, spentPoints: 2, fishPoints: 17,
    streak: 3, total: 7, last: '2026-12-29',
  };
  (db as any).q = async (sql: string, params: any[] = []) => {
    if (sql.includes('COUNT(*)')) return [{ count: 1 }];
    if (sql.includes('GROUP BY')) return [unifiedRow];
    if (sql.includes('IN (?, ?, ?)')) {
      return [...balances.values()].filter((row) => params.includes(row.key));
    }
    return [];
  };
  (db as any).pool.getConnection = async () => ({
    beginTransaction: async () => {},
    query: async (sql: string, params: any[] = []) => {
      if (sql.includes('FOR UPDATE')) {
        return [[...balances.values()].filter((row) => params.includes(row.key)).map((row) => ({ key: row.key, points: row.points })), []];
      }
      if (sql.includes('UPDATE')) {
        const row = balances.get(String(params[2]));
        if (row) row.points -= Number(params[0]);
        return [{ affectedRows: 1 }, []];
      }
      return [[], []];
    },
    commit: async () => {},
    rollback: async () => {},
    release: () => {},
  });
  try {
    const profile = await db.getUnifiedCheckin('U1');
    assert.equal(profile?.points, 28);
    assert.equal(profile?.fishPoints, 17);
    assert.equal(profile?.streak, 3);
    assert.equal(profile?.total, 7);
    assert.equal(profile?.last, '2026-12-29');

    const board = await db.listUnifiedCheckins(10);
    assert.equal(board.length, 1);
    assert.equal(board[0]!.points, 28);
    assert.equal(await db.countUnifiedCheckins(), 1);

    // 总积分 28：扣 25 分时跨 group:/c2c: 两个账户自动分摊（20 + 5）
    assert.equal(await db.spendTotalPoints('U1', 25), true);
    assert.equal(balances.get('group:U1')!.points, 0);
    assert.equal(balances.get('c2c:U1')!.points, 3);
    assert.equal(await db.spendTotalPoints('U1', 10), false);
    assert.equal(balances.get('c2c:U1')!.points, 3);
  } finally {
    await (db as any).pool.end();
  }
});

test('全表总积分明细按 openid 汇总所有账户（含钓鱼来源）且不作行数截断', async () => {
  const config = loadConfig({ dryRun: true }, { ...process.env, QQBOT_DB_ENABLED: 'false' });
  const db = new Database(config, new Logger('error'));
  const rows: Array<Record<string, unknown>> = [
    { key: 'group:U1', name: '南瓜', points: 20, fish_points: 12 },
    { key: 'c2c:U1', name: '南瓜', points: 8, fish_points: 5 },
  ];
  // 额外造 250 个账户，验证不像旧 getCheckins(8000) 那样按行数截断漏算私聊账户
  for (let i = 0; i < 250; i++) {
    rows.push({ key: `group:N${i}`, name: `玩家${i}`, points: 100 + i, fish_points: 0 });
    rows.push({ key: `c2c:N${i}`, name: `玩家${i}`, points: 1, fish_points: 1 });
  }
  // 未知前缀账户：只应留在自己的 key 下，不能并进 N0 的总积分
  rows.push({ key: 'guild:N0', name: '玩家0', points: 999, fish_points: 0 });
  const exactOpenid = (key: string): string => {
    if (key.startsWith('group:')) return key.slice(6);
    if (key.startsWith('c2c:')) return key.slice(4);
    return key;
  };
  (db as any).q = async (sql: string) => {
    if (sql.includes('GROUP BY')) {
      return [{
        openid: 'U1', name: '南瓜', points: 28, spentPoints: 0, fishPoints: 17,
        streak: 3, total: 7, last: '2026-12-29',
      }];
    }
    return rows.map((row) => ({
      ...row,
      fishPoints: row.fish_points,
      openid: exactOpenid(String(row.key)),
    }));
  };
  try {
    const accounts = await db.listUnifiedPointAccounts();
    assert.equal(accounts.length, 252);
    const u1 = accounts.find((item) => item.openid === 'U1');
    assert.equal(u1?.points, 28);
    assert.equal(u1?.fishPoints, 17);
    assert.deepEqual(u1?.entries.map((e) => e.key), ['group:U1', 'c2c:U1']);
    const n249 = accounts.find((item) => item.openid === 'N249');
    assert.equal(n249?.points, 350); // 349 + 1，末尾私聊账户没有被截断
    const n0 = accounts.find((item) => item.openid === 'N0');
    assert.equal(n0?.points, 101); // 100 + 1，不能把 guild:N0 的 999 误并进来
    assert.ok(accounts.some((item) => item.openid === 'guild:N0'));
  } finally {
    await (db as any).pool.end();
  }
});

test('场景前缀只剥离 group:/c2c:，其他前缀原样保留（与 /我的积分 口径一致）', () => {
  assert.equal(stripScenePrefix('group:U1'), 'U1');
  assert.equal(stripScenePrefix('c2c:U1'), 'U1');
  assert.equal(stripScenePrefix('U1'), 'U1');
  assert.equal(stripScenePrefix('qun:U1'), 'qun:U1');
  assert.equal(stripScenePrefix('guild:U1'), 'guild:U1');
});

test('兑换南瓜币榜在全部群与选群模式都显示统一总积分（即使绑定行只带签到账户）', async () => {
  const accounts = [
    { openid: 'U1', name: '南瓜', points: 50, fishPoints: 30, entries: [{ key: 'group:U1', points: 20 }, { key: 'c2c:U1', points: 30 }] },
    { openid: 'U2', name: '鱼片', points: 6, fishPoints: 0, entries: [{ key: 'group:U2', points: 6 }] },
  ];
  const f = fixture();
  f.db.listUnifiedPointAccounts = async () => accounts.map((item) => ({ ...item, entries: item.entries.map((e) => ({ ...e })) }));
  // 模拟绑定子查询只含签到账户（漏掉 c2c 钓鱼账户）时，榜单仍应取统一总积分 50
  f.db.getCheckins = async () => [{ key: 'group:U1', name: '南瓜', points: 20, streak: 1, total: 1 }];
  const all = await pumpkinBoard(f.db, f.config);
  assert.equal(all[0]!.points, 50);
  assert.equal(all[0]!.coins, 100);
  assert.deepEqual(all[0]!.entries.map((e) => e.key), ['group:U1', 'c2c:U1']);

  f.config.groupId = 'G1';
  f.db.listPumpkinGroupBindings = async () => [
    { openid: 'U1', name: '南瓜', qqUin: '10001', points: 20, checkinKey: 'group:U1', checkinKeys: 'group:U1=20', platform: 'java', playerName: 'PumpkinKing', uuid: '', boundAt: '2026-12-02 10:00:00', isDirect: 1 },
  ];
  const grouped = await pumpkinBoard(f.db, f.config);
  assert.equal(grouped.length, 1);
  assert.equal(grouped[0]!.points, 50);
  assert.equal(grouped[0]!.coins, 100);
  assert.deepEqual(grouped[0]!.entries.map((e) => e.key), ['group:U1', 'c2c:U1']);
});
