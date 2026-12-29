import assert from 'node:assert/strict';
import test from 'node:test';
import { loadConfig } from '../src/config';
import { Logger } from '../src/logger';
import { Database } from '../src/db';
import { handlePumpkinApi } from '../src/features/pumpkinapi';

const logger = new Logger('error');

/** 最小内存假库：只实现 auditCheckinGaps / repairCheckinGaps 用到的 q / pool / t。 */
function fakeDb(rows: Array<{ key: string; name: string; points: number; spent_points: number; fish_points: number }>) {
  const db: any = {
    t: (name: string) => 'bot_' + name,
    q: async (sql: string, params: unknown[] = []) => {
      if (/COUNT\(\*\)/i.test(sql)) return [{ n: rows.length }];
      if (/SUM\(/i.test(sql)) {
        const sum = (field: string) => rows.reduce((acc, row) => acc + (Number((row as any)[field]) || 0), 0);
        return [{ points: sum('points'), spentPoints: sum('spent_points'), fishPoints: sum('fish_points') }];
      }
      if (/WHERE/i.test(sql) && /fish_points/.test(sql)) {
        return rows.filter((row) => row.fish_points > row.points + row.spent_points)
          .map((row) => ({ key: row.key, name: row.name, points: row.points, spentPoints: row.spent_points, fishPoints: row.fish_points }));
      }
      return rows;
    },
    pool: {
      getConnection: async () => ({
        beginTransaction: async () => {},
        commit: async () => {},
        rollback: async () => {},
        release: () => {},
        query: async (sql: string, params: unknown[] = []) => {
          const delta = Number(params[0]);
          const key = String(params[1]);
          const row = rows.find((item) => item.key === key);
          if (row) row.points += delta;
          return [];
        },
      }),
    },
    getPumpkinExchangeConfig: async () => ({}),
    listPumpkinExchanges: async () => [],
    countPumpkinExchanges: async () => 0,
    getMcBindings: async () => [],
  };
  db.auditCheckinGaps = Database.prototype.auditCheckinGaps.bind(db);
  db.repairCheckinGaps = Database.prototype.repairCheckinGaps.bind(db);
  return db;
}

test('积分自检：找出 fish_points 未计入账户的漏算差额，并原子补回 points', async () => {
  const rows = [
    { key: 'group:U1', name: 'PumpkinVegetable', points: 12, spent_points: 60, fish_points: 333 },
    { key: 'c2c:U1', name: 'PumpkinVegetable', points: 12, spent_points: 0, fish_points: 0 },
    { key: 'group:U2', name: 'Gitforhon', points: 86, spent_points: 0, fish_points: 86 },
    { key: 'group:U3', name: '妲妲好可爱', points: 405, spent_points: 90, fish_points: 408 },
  ];
  const db = fakeDb(rows);
  const before = await db.auditCheckinGaps();
  assert.equal(before.rows.length, 1);
  assert.equal(before.rows[0].key, 'group:U1');
  assert.equal(before.rows[0].gap, 261);
  assert.equal(before.totalGap, 261);
  assert.equal(before.totals.earnedPoints, before.totals.points + before.totals.spentPoints);

  const fixed = await db.repairCheckinGaps();
  assert.equal(fixed.repaired.length, 1);
  assert.equal(fixed.totalGap, 261);
  assert.equal(rows[0]!.points, 273);

  const after = await db.auditCheckinGaps();
  assert.equal(after.rows.length, 0);
  assert.equal(after.totalGap, 0);
  assert.equal(await db.repairCheckinGaps().then((r) => r.totalGap), 0);
});

test('接口：/api/pumpkin/audit 与 /api/pumpkin/repair', async () => {
  const rows = [
    { key: 'group:U1', name: 'PumpkinVegetable', points: 12, spent_points: 60, fish_points: 333 },
    { key: 'group:U2', name: '正常玩家', points: 50, spent_points: 0, fish_points: 20 },
  ];
  const db = fakeDb(rows);
  const bot: any = { settings: { get: () => ({ mcBridge: { servers: [] } }) }, mcBridgeHub: null };
  const call = (method: string, action: string, body: Record<string, unknown> = {}) =>
    handlePumpkinApi({ method, pathname: '/api/pumpkin/' + action, query: new URLSearchParams(), body, bot, db, log: logger });

  const audit = await call('GET', 'audit');
  assert.equal(audit!.status, 200);
  const auditData = audit!.data as any;
  assert.equal(auditData.ok, true);
  assert.equal(auditData.audit.totalGap, 261);

  const repair = await call('POST', 'repair');
  assert.equal(repair!.status, 200);
  assert.equal((repair!.data as any).result.totalGap, 261);
  assert.equal(rows[0]!.points, 273);
  assert.equal((repair!.data as any).audit.totalGap, 0);

  assert.equal((await call('POST', 'nope'))!.status, 404);
  assert.ok(loadConfig);
});
