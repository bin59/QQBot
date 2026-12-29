import assert from 'node:assert/strict';
import test from 'node:test';
import { repairGroupMemberProfiles } from '../src/db/membergroups/repair';
import type { Database } from '../src/db';

interface Row {
  openid: string;
  name: string;
  qqUin: string;
  groupOpenid?: string;
  card?: string;
  inGroup: number;
  messageCount: number;
  lastSpeakAt: string;
}

function fakeDb(members: Row[], groups: Row[]) {
  const mem = members.map((r) => ({ ...r }));
  const grp = groups.map((r) => ({ ...r }));
  const db: any = {
    t: (name: string) => `bot_${name}`,
    async q(sql: string, params: any[]) {
      const flat = sql.replace(/\s+/g, ' ');
      const bt = String.fromCharCode(96);
      if (flat.includes(`${bt}in_group${bt} = 0`) && flat.includes('SELECT mg.')) {
        return grp.filter((r) => r.inGroup === 0 && (r.messageCount > 0 || r.lastSpeakAt))
          .map((r) => ({ openid: r.openid, name: mem.find((m) => m.openid === r.openid)?.name || '', messageCount: r.messageCount }));
      }
      if (flat.includes('UPDATE bot_member_groups') && flat.includes(`${bt}in_group${bt} = 1`) && !flat.includes(`${bt}qun_role${bt}`)) {
        const [group, openid] = params;
        const r = grp.find((x) => x.openid === openid && x.groupOpenid === group);
        if (r) { r.inGroup = 1; r.lastSpeakAt = ''; }
        return { affectedRows: r ? 1 : 0 };
      }
      if (flat.includes('SELECT mg.') && flat.includes("NOT LIKE 'qun:%'")) {
        const [group] = params;
        return grp.filter((r) => r.groupOpenid === group && !r.openid.startsWith('qun:'))
          .map((r) => ({
            openid: r.openid,
            groupUin: r.qqUin,
            memberUin: mem.find((m) => m.openid === r.openid)?.qqUin || '',
            card: r.card || '',
            name: mem.find((m) => m.openid === r.openid)?.name || '',
            otherUin: grp.filter((x) => x.openid === r.openid && x.qqUin).map((x) => x.qqUin)[0] || '',
            otherCards: [...new Set(grp.filter((x) => x.openid === r.openid && x.card).map((x) => x.card))].join(','),
          }));
      }
      if (flat.includes('SELECT mg.') && flat.includes("LIKE 'qun:%'")) {
        const [group] = params;
        return grp.filter((r) => r.groupOpenid === group && r.openid.startsWith('qun:'))
          .map((r) => ({
            openid: r.openid,
            card: r.card || '',
            name: mem.find((m) => m.openid === r.openid)?.name || '',
            joinAt: '',
            lastSpeakAt: '',
            qunRole: 0,
          }));
      }
      if (flat.startsWith('UPDATE bot_members SET')) {
        const [uin, openid] = params;
        const r = mem.find((m) => m.openid === openid);
        if (r && (!r.qqUin || !flat.includes('AND ('))) r.qqUin = uin;
        return { affectedRows: r ? 1 : 0 };
      }
      if (flat.startsWith('UPDATE bot_member_groups SET') && flat.includes('AND (')) {
        const [uin, group, openid] = params;
        const r = grp.find((x) => x.openid === openid && x.groupOpenid === group);
        if (r && !r.qqUin) r.qqUin = uin;
        return { affectedRows: r ? 1 : 0 };
      }
      if (flat.startsWith('UPDATE bot_member_groups SET') && flat.includes('qun_role')) {
        const [uin, , , , , group, openid] = params;
        const r = grp.find((x) => x.openid === openid && x.groupOpenid === group);
        if (r) { r.qqUin = uin; r.inGroup = 1; }
        return { affectedRows: r ? 1 : 0 };
      }
      if (flat.startsWith('UPDATE IGNORE bot_mc_')) return { affectedRows: 0 };
      if (flat.startsWith('SELECT COUNT(*)') && flat.includes('bot_mc_')) return [{ n: 0 }];
      if (flat.startsWith('DELETE FROM bot_member_groups')) {
        const [group, openid] = params;
        const i = grp.findIndex((x) => x.openid === openid && x.groupOpenid === group);
        if (i >= 0) grp.splice(i, 1);
        return { affectedRows: i >= 0 ? 1 : 0 };
      }
      if (flat.startsWith('DELETE FROM bot_members')) {
        const [openid] = params;
        const i = mem.findIndex((x) => x.openid === openid);
        if (i >= 0) mem.splice(i, 1);
        return { affectedRows: i >= 0 ? 1 : 0 };
      }
      throw new Error('unexpected SQL: ' + flat);
    },
  };
  return { db: db as Database, mem, grp };
}

test('一键修复：恢复在群、跨群回填 QQ 号、迁移 MC 绑定并合并 qun:QQ号 占位同人', async () => {
  const { db, mem, grp } = fakeDb(
    [
      { openid: 'WERQA', name: 'werqa', qqUin: '', inGroup: 1, messageCount: 0, lastSpeakAt: '' },
      { openid: 'qun:3977922656', name: '秋末', qqUin: '3977922656', inGroup: 1, messageCount: 0, lastSpeakAt: '' },
    ],
    [
      { openid: 'WERQA', name: 'werqa', qqUin: '', groupOpenid: 'G1', card: 'werqa', inGroup: 0, messageCount: 354, lastSpeakAt: '' },
      { openid: 'WERQA', name: 'werqa', qqUin: '', groupOpenid: 'G2', card: '秋末', inGroup: 1, messageCount: 72, lastSpeakAt: '' },
      { openid: 'qun:3977922656', name: '秋末', qqUin: '3977922656', groupOpenid: 'G1', card: '秋末', inGroup: 1, messageCount: 0, lastSpeakAt: '' },
    ],
  );
  const out = await repairGroupMemberProfiles.call(db, 'G1');
  assert.ok(out.rejoined >= 1, '恢复在群');
  assert.ok(out.qqBackfilled >= 1, '回填 QQ 号');
  assert.equal(out.placeholdersMerged, 1, '合并 qun: 占位');
  assert.equal(mem.find((r) => r.openid === 'WERQA')!.qqUin, '3977922656');
  assert.equal(grp.find((r) => r.openid === 'WERQA' && r.card === 'werqa')!.inGroup, 1);
  assert.equal(grp.some((r) => r.openid === 'qun:3977922656'), false);
});
