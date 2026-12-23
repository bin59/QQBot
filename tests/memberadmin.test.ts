import assert from 'node:assert/strict';
import test from 'node:test';
import { loadConfig } from '../src/config';
import { Logger } from '../src/logger';
import { QQBot } from '../src/bot';
import { LocalHttpServer } from '../src/http';
import type { MemberGroupProfileRow } from '../src/db';
import type { PlanLookup } from '../src/plan';
import {
  findKickCandidates, hasKickFilter, normalizeKickCriteria, parseLocalTime,
} from '../src/features/memberkick';
import { waitPort } from './support';

const logger = new Logger('error');
const NOW = Date.parse('2026-12-23T12:00:00+08:00');

function profile(patch: Partial<MemberGroupProfileRow> & { openid: string; name?: string }): MemberGroupProfileRow {
  return {
    openid: patch.openid,
    name: patch.name ?? patch.openid,
    qqUin: patch.qqUin ?? '',
    messageCount: patch.messageCount ?? 0,
    inGroup: patch.inGroup ?? true,
    leaveKind: patch.leaveKind ?? '',
    lastSeen: patch.lastSeen ?? '',
    lastSpeakAt: patch.lastSpeakAt ?? '',
    joinAt: patch.joinAt ?? '',
    qunRole: patch.qunRole ?? 0,
    points: patch.points ?? 0,
    gameNames: patch.gameNames ?? '',
  };
}

const ROWS: MemberGroupProfileRow[] = [
  // A：从没发过言，很久没活跃，入群很久，没绑 MC，没报名活动
  profile({
    openid: 'A', name: '老潜水', messageCount: 0, points: 0,
    lastSeen: '2026-09-01 10:00:00', joinAt: '2026-01-05 09:00:00',
  }),
  // B：管理员（很久没来，但默认受保护）
  profile({
    openid: 'B', name: '管理', messageCount: 3, points: 5, qunRole: 1,
    lastSeen: '2026-08-01 10:00:00', joinAt: '2026-01-01 09:00:00',
  }),
  // C：最近还活跃，绑定了 MC 最近上线，报名了活动 5
  profile({
    openid: 'C', name: '活跃', messageCount: 50, points: 120, qqUin: '1234567',
    lastSeen: '2026-12-22 10:00:00', lastSpeakAt: '2026-12-22 09:00:00',
    joinAt: '2026-11-01 09:00:00', gameNames: 'Steve', qqUin: '1234567',
  }),
  // D：已被踢出（已不在群）
  profile({
    openid: 'D', name: '被踢的人', messageCount: 8, inGroup: false, leaveKind: 'kicked',
    lastSeen: '2026-10-01 10:00:00', joinAt: '2026-02-01 09:00:00',
  }),
  // E：绑定的 MC 角色很久没上线，也没报名活动
  profile({
    openid: 'E', name: '老玩家', messageCount: 2, points: 3,
    lastSeen: '2026-12-20 10:00:00', joinAt: '2026-10-01 09:00:00', gameNames: 'Alex',
  }),
];

function fakeDb() {
  return {
    listGroupMemberProfiles: async () => ROWS.map((row) => ({ ...row })),
    listActivities: async () => [
      { id: 5, title: '周末副本', status: 'open', startAt: '2026-12-26 20:00:00' },
    ],
    listActivitySignups: async (_id: number, statuses: string[]) => ([
      { id: 1, activityId: 5, openid: 'C', name: '活跃', note: '', status: 'signed', signedAt: '2026-12-20 10:00:00' },
    ]).filter((row) => statuses.includes(row.status)),
  } as any;
}

function fakePlan(lastSeen: Record<string, number>): PlanLookup {
  return {
    lastSeenByNames: async (names: string[]) => {
      const out: Record<string, number> = {};
      for (const name of names) {
        const key = name.trim().toLowerCase();
        if (key in lastSeen) out[key] = lastSeen[key]!;
      }
      return out;
    },
  } as unknown as PlanLookup;
}

test('筛人条件解析：数字归一 / 活动要 id+模式 / 没填条件时 filterApplied=false', () => {
  const criteria = normalizeKickCriteria({
    lastSpeakDays: '30', maxMessages: 5, protectAdmins: false, activityId: 5, activityMode: 'signed',
  });
  assert.equal(criteria.lastSpeakDays, 30);
  assert.equal(criteria.maxMessages, 5);
  assert.equal(criteria.protectAdmins, false);
  assert.equal(criteria.activityId, 5);
  assert.equal(criteria.activityMode, 'signed');
  assert.equal(hasKickFilter(criteria), true);
  assert.equal(hasKickFilter(normalizeKickCriteria({})), false);
  // 非法数字 / 只有活动 id 没模式 → 当没填
  const bad = normalizeKickCriteria({ lastSeenDays: 'abc', activityId: 5 });
  assert.equal(bad.lastSeenDays, undefined);
  assert.equal(bad.activityId, undefined);
  assert.equal(normalizeKickCriteria({}).protectAdmins, true);
  assert.equal(parseLocalTime('2026-12-23 12:00:00'), NOW);
  assert.equal(parseLocalTime(''), null);
});

test('按维度筛人：从未发言 / 最后发言天数 / 最近活跃 / 入群天数 / 发言数 / 积分 / 管理员保护 / 已退群', async () => {
  const db = fakeDb();
  const base = await findKickCandidates(db, null, 'G1', {}, NOW);
  assert.deepEqual(base.rows.map((r) => r.openid).sort(), ['A', 'C', 'E'], '默认只列在群成员，管理员被保护排除');
  assert.equal(base.protectedCount, 1, 'B 是管理员，被保护');
  assert.equal(base.activities[0]!.title, '周末副本');

  const neverSpoke = await findKickCandidates(db, null, 'G1', { neverSpoke: true }, NOW);
  assert.deepEqual(neverSpoke.rows.map((r) => r.openid), ['A']);

  // 最近活跃早于 30 天：A（9-1）符合；C（12-22）不符合；E（12-20）不符合
  const idle = await findKickCandidates(db, null, 'G1', { lastSeenDays: 30 }, NOW);
  assert.deepEqual(idle.rows.map((r) => r.openid), ['A']);

  // 最后发言早于 30 天：E 的最近发言（12-20）不够老；A 符合
  const noSpeak = await findKickCandidates(db, null, 'G1', { lastSpeakDays: 30 }, NOW);
  assert.deepEqual(noSpeak.rows.map((r) => r.openid), ['A']);

  // 入群早于 90 天（2026-09-24 前）：A(01-05) 符合；E(10-01) 不符合
  const oldJoiner = await findKickCandidates(db, null, 'G1', { joinedBeforeDays: 90 }, NOW);
  assert.deepEqual(oldJoiner.rows.map((r) => r.openid), ['A']);

  const quiet = await findKickCandidates(db, null, 'G1', { maxMessages: 2 }, NOW);
  assert.deepEqual(quiet.rows.map((r) => r.openid).sort(), ['A', 'E']);

  const poor = await findKickCandidates(db, null, 'G1', { maxPoints: 10 }, NOW);
  assert.deepEqual(poor.rows.map((r) => r.openid).sort(), ['A', 'E']);

  // 关掉管理员保护：管理员 B 也出来了
  const noProtect = await findKickCandidates(db, null, 'G1', { protectAdmins: false }, NOW);
  assert.ok(noProtect.rows.some((r) => r.openid === 'B'));

  // 把已退群 / 已被踢的也算进来
  const withLeft = await findKickCandidates(db, null, 'G1', { includeLeft: true, protectAdmins: false }, NOW);
  assert.ok(withLeft.rows.some((r) => r.openid === 'D' && r.leaveKind === 'kicked'));
});

test('按活动报名筛人：报名了 / 没报名 → 行里带 activitySigned', async () => {
  const db = fakeDb();
  const signed = await findKickCandidates(db, null, 'G1', { activityId: 5, activityMode: 'signed' }, NOW);
  assert.deepEqual(signed.rows.map((r) => r.openid), ['C']);
  assert.equal(signed.rows[0]!.activitySigned, true);

  const notSigned = await findKickCandidates(db, null, 'G1', { activityId: 5, activityMode: 'notSigned' }, NOW);
  assert.deepEqual(notSigned.rows.map((r) => r.openid).sort(), ['A', 'E']);
  assert.ok(notSigned.rows.every((r) => r.activitySigned === false));
});

test('按 MC 最后上线筛人：只筛有绑定的；很久没上 / 从未上线算符合；Plan 不可用时跳过该维度并给提示', async () => {
  const db = fakeDb();
  const plan = fakePlan({ steve: NOW - 3600_000, alex: NOW - 100 * 86_400_000 });
  const old = await findKickCandidates(db, plan, 'G1', { lastMcOnlineDays: 30 }, NOW);
  assert.deepEqual(old.rows.map((r) => r.openid), ['E'], 'C 最近上线过 → 不符合；没绑定的 A 不参与');
  assert.equal(old.rows[0]!.lastMcOnline, NOW - 100 * 86_400_000);
  assert.deepEqual(old.warnings, []);

  const none = await findKickCandidates(db, null, 'G1', { lastMcOnlineDays: 30 }, NOW);
  assert.equal(none.rows.length, 0);
  assert.ok(none.warnings.some((w) => w.includes('Plan')));
});

async function withServer(db: any, plan: any, run: (base: string, headers: Record<string, string>, bot: QQBot) => Promise<void>) {
  const env = { ...process.env, QQBOT_HTTP_PORT: '0', QQBOT_HTTP_TOKEN: 'kick-token', QQBOT_DB_ENABLED: 'false' };
  const cfg = loadConfig({ dryRun: true }, env);
  const bot = new QQBot(cfg, logger);
  bot.logger = logger;
  bot.db = db;
  if (plan) bot.plan = plan;
  const server = new LocalHttpServer(bot, logger);
  server.start();
  const base = `http://127.0.0.1:${await waitPort(server)}`;
  try {
    await run(base, { 'X-Local-Token': 'kick-token', 'Content-Type': 'application/json' }, bot);
  } finally {
    server.stop();
  }
}

test('接口：候选筛选 / 二次确认 + 密码校验 / 分批踢出（成功记「已被踢出」、失败带原因）', async () => {
  const db = fakeDb();
  await withServer(db, fakePlan({ steve: NOW - 3600_000 }), async (base, headers, bot) => {
    const post = async (path: string, body: unknown) => {
      const res = await fetch(`${base}${path}`, { method: 'POST', headers, body: JSON.stringify(body) });
      return { status: res.status, data: await res.json() };
    };

    // 筛选：没设置密码
    const cand = await post('/api/members/kick/candidates', { groupOpenid: 'G1', criteria: { lastSeenDays: 30 } });
    assert.equal(cand.status, 200);
    assert.equal(cand.data.ok, true);
    assert.equal(cand.data.passwordRequired, false);
    assert.equal(cand.data.confirmText, '确认踢出');
    assert.equal(cand.data.officialBatchSize, 20);
    assert.deepEqual(cand.data.rows.map((r: any) => r.openid), ['A']);
    assert.equal(cand.data.filterApplied, true);

    const noGroup = await post('/api/members/kick/candidates', {});
    assert.equal(noGroup.status, 400);

    // 设置密码后 candidates 说 passwordRequired=true
    await bot.settings.update({ memberAdmin: { kickPassword: 'pw-123' } });
    const cand2 = await post('/api/members/kick/candidates', { groupOpenid: 'G1', criteria: {} });
    assert.equal(cand2.data.passwordRequired, true);

    const calls: any[] = [];
    (bot as any).kickGroupMembers = async (group: string, openids: string[], by: string) => {
      calls.push({ group, openids, by });
      return { removed: openids.filter((id) => id !== 'X'), failed: openids.includes('X') ? [{ openid: 'X', error: '没权限' }] : [], batches: 1 };
    };

    // 没二次确认文字 → 400
    const noConfirm = await post('/api/members/kick', { groupOpenid: 'G1', openids: ['A'], confirm: '', password: 'pw-123' });
    assert.equal(noConfirm.status, 400);
    assert.match(noConfirm.data.error, /二次确认/);
    // 密码不对 → 403
    const badPw = await post('/api/members/kick', { groupOpenid: 'G1', openids: ['A'], confirm: '确认踢出', password: 'nope' });
    assert.equal(badPw.status, 403);
    assert.match(badPw.data.error, /密码/);
    // 没选人 → 400
    const empty = await post('/api/members/kick', { groupOpenid: 'G1', openids: [], confirm: '确认踢出', password: 'pw-123' });
    assert.equal(empty.status, 400);
    // 正确 → 走 bot.kickGroupMembers，返回 removed / failed
    const ok = await post('/api/members/kick', { groupOpenid: 'G1', openids: ['A', 'A', 'X'], confirm: '确认踢出', password: 'pw-123' });
    assert.equal(ok.status, 200);
    assert.deepEqual(ok.data.removed, ['A']);
    assert.equal(ok.data.failed[0].openid, 'X');
    assert.deepEqual(calls[0].openids, ['A', 'X'], '重复 openid 去重');
    assert.equal(calls[0].group, 'G1');
    // 清掉密码：不用密码也能踢
    await bot.settings.update({ memberAdmin: { kickPassword: '' } });
    const ok2 = await post('/api/members/kick', { groupOpenid: 'G1', openids: ['A'], confirm: '确认踢出' });
    assert.equal(ok2.status, 200);
  });
});