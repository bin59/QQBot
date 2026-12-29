import assert from 'node:assert/strict';
import test from 'node:test';
import { markMissingQunUins } from '../src/db/membergroups/qunimport';
import type { Database } from '../src/db';
import { addQunImportBatch, clearQunImportSession, getQunImportSession } from '../src/features/qunImportSession';

/** 假库：表名/行按 (group_openid, openid) 存，模拟本群独立状态。 */
function fakeDb(rows: Array<{ openid: string; group: string; qqUin: string; inGroup: number; messageCount?: number }>) {
  const state = rows.map((r) => ({ ...r }));
  const changes: Array<{ openid: string; group: string }> = [];
  const db: any = {
    t: (name: string) => `bot_${name}`,
    async q(sql: string, params: any[]) {
      if (/SELECT [\s\S]*qqUin/.test(sql)) {
        return state.filter((r) => r.group === params[0] && r.inGroup === 1)
          .map((r) => ({ openid: r.openid, qqUin: r.qqUin, messageCount: r.messageCount ?? 0, lastSpeakAt: '', lastSeen: '' }));
      }
      if (/UPDATE [\s\S]*SET mg/.test(sql)) {
        const group = params[0];
        const uinOf = new Map<string, string>();
        for (const r of state) if (r.qqUin) uinOf.set(r.openid, r.qqUin);
        for (const r of state) {
          if (r.group === group && r.inGroup === 1 && !r.qqUin && uinOf.has(r.openid)) r.qqUin = uinOf.get(r.openid)!;
        }
        return { affectedRows: 0 };
      }
      if (/UPDATE [\s\S]*in_group/.test(sql)) {
        const group = params[0];
        const ids = new Set(params.slice(1).map(String));
        let n = 0;
        for (const r of state) {
          if (r.group === group && r.inGroup === 1 && ids.has(r.openid)) {
            r.inGroup = 0;
            n += 1;
          }
        }
        return { affectedRows: n };
      }
      throw new Error('unexpected SQL: ' + sql);
    },
    async recordMemberChanges(list: Array<{ openid: string; groupOpenid: string }>) {
      for (const item of list) changes.push({ openid: item.openid, group: item.groupOpenid });
    },
  };
  return { db: db as Database, state, changes };
}

test('Q群分批导入：累积全部名单后才统一对账，只标本群缺席者', async () => {
  clearQunImportSession('G1');
  const uins = Array.from({ length: 82 }, (_, i) => String(10000 + i));
  // 第 1 次 41 人，第 2 次 41 人；另有 1 人在群里但不在名单里
  addQunImportBatch('G1', { uins: uins.slice(0, 41), openids: uins.slice(0, 41).map((u) => `qun:${u}`) });
  assert.equal(getQunImportSession('G1').uins.length, 41);
  addQunImportBatch('G1', { uins: uins.slice(41), openids: uins.slice(41).map((u) => `qun:${u}`) });
  const session = getQunImportSession('G1');
  assert.equal(session.batches, 2);
  assert.equal(session.uins.length, 82);

  const rows = [
    ...uins.map((u) => ({ openid: `qun:${u}`, group: 'G1', qqUin: u, inGroup: 1 })),
    { openid: 'GONE1', group: 'G1', qqUin: '99999', inGroup: 1 },
    // 另一个群的人不受本次对账影响
    { openid: 'OTHER_G', group: 'G2', qqUin: '99999', inGroup: 1 },
  ];
  const { db, state, changes } = fakeDb(rows);
  const out = await markMissingQunUins.call(db, 'G1', session.uins, session.openids);
  assert.equal(out.left, 1);
  assert.equal(state.find((r) => r.openid === 'GONE1')!.inGroup, 0);
  assert.equal(state.find((r) => r.openid === 'OTHER_G')!.inGroup, 1);
  assert.equal(state.filter((r) => r.group === 'G1' && r.inGroup === 0).length, 1, '82 人都在群，只有 1 人被标退群');
  assert.deepEqual(changes, [{ openid: 'GONE1', group: 'G1' }]);
  clearQunImportSession('G1');
});

test('同一 QQ 号 / 同一个人按 QQ 号认，不被标成已退群；名单太少时跳过对账', async () => {
  const { db, state } = fakeDb([
    { openid: 'REAL_OPENID', group: 'G1', qqUin: '88888', inGroup: 1 },
    { openid: 'qun:88888', group: 'G1', qqUin: '88888', inGroup: 1 },
  ]);
  const many = Array.from({ length: 12 }, (_, i) => String(20000 + i));
  const out = await markMissingQunUins.call(db, 'G1', many, []);
  assert.equal(out.left, 2, '名单里没有 88888，两个档案都被判缺席');
  assert.ok(state.every((r) => r.inGroup === 0));

  const withOwner = [...many, '88888'];
  const { db: db2, state: state2 } = fakeDb([
    { openid: 'REAL_OPENID', group: 'G1', qqUin: '88888', inGroup: 1 },
  ]);
  const out2 = await markMissingQunUins.call(db2, 'G1', withOwner, []);
  assert.equal(out2.left, 0, '名单里有 QQ 号 88888，按 QQ 号认出不标退群');
  assert.equal(state2[0]!.inGroup, 1);

  const tiny = await markMissingQunUins.call(db2, 'G1', ['88888'], []);
  assert.equal(tiny.left, 0);
  assert.match(tiny.skipped, /不足 10 人/);
});

test('跨群同人不同昵称：认领按本群群名片，对账按 QQ 号认人不会误标', async () => {
  // 静态守门：Q群导入认领候选必须用本群 group_card，不能拿全局 group_name 跨群比
  const src = (await import('node:fs')).readFileSync('src/db/membergroups/qunimport.ts', 'utf8');
  assert.ok(src.includes('NULLIF(mg.') && src.includes('group_card'), '认领候选应以本群 group_card 优先');

  const { db, state } = fakeDb([
    { openid: 'SAME_OPENID', group: 'G1', qqUin: '77777', inGroup: 1 },
    { openid: 'SAME_OPENID', group: 'G2', qqUin: '', inGroup: 1 },
  ]);
  const many = Array.from({ length: 12 }, (_, i) => String(30000 + i));
  // 名单里有 77777（同一个人在 G1 的昵称与 G2 不同），G2 那行靠回填后的 QQ 号认出
  const out = await markMissingQunUins.call(db, 'G2', [...many, '77777'], []);
  assert.equal(out.left, 0);
  assert.equal(state.find((r) => r.group === 'G2')!.inGroup, 1);
});

test('明明在群且在本群发过言（如 werqa）：名单里没对上也不标退群；跨群名片认领已启用', async () => {
  const src = (await import('node:fs')).readFileSync('src/db/membergroups/qunimport.ts', 'utf8');
  assert.ok(src.includes('claim(byOtherCard'), '应支持按同 openid 其他群的群名片认领');

  const many = Array.from({ length: 12 }, (_, i) => String(40000 + i));
  const { db, state } = fakeDb([
    { openid: 'WERQA_OPENID', group: 'G1', qqUin: '', inGroup: 1, messageCount: 354 },
    { openid: 'WERQA_OPENID', group: 'G2', qqUin: '', inGroup: 1, messageCount: 72 },
    { openid: 'NO_MSG_MEMBER', group: 'G1', qqUin: '', inGroup: 1, messageCount: 0 },
  ]);
  const out = await markMissingQunUins.call(db, 'G1', many, []);
  assert.equal(out.left, 1, '只标没发言且不在名单的，绝不碰有发言记录的 werqa');
  assert.equal(state.find((r) => r.openid === 'WERQA_OPENID')!.inGroup, 1);
  assert.equal(state.find((r) => r.openid === 'NO_MSG_MEMBER')!.inGroup, 0);
});
