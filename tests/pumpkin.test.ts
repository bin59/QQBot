import assert from 'node:assert/strict';
import { test } from 'node:test';
import { pumpkinBoard, runPumpkinExchange, runPumpkinExchangeTick } from '../src/features/pumpkin';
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
