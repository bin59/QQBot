import assert from 'node:assert/strict';
import test from 'node:test';
import { mentionIds, renameInScene, replaceMentions, shouldRecordRename } from '../src/db';

test('改名判定：首次出现、空昵称、同名都不留痕', () => {
  assert.equal(shouldRecordRename('', '鱼片', null), false, '首次出现没有旧名');
  assert.equal(shouldRecordRename('鱼片', '', null), false, '昵称取不到时不覆盖旧名');
  assert.equal(shouldRecordRename('鱼片', '鱼片', null), false, '同名不算改名');
});

test('改名判定：真实改名记录一次，来回切不刷屏', () => {
  assert.equal(shouldRecordRename('鱼片', '咸鱼片', null), true, '第一次改名');
  const latest = { oldName: '鱼片', newName: '咸鱼片' };
  assert.equal(shouldRecordRename('咸鱼片', '鱼片', latest), false, '改回原名（群名片/私聊昵称切换）不再记');
  assert.equal(shouldRecordRename('鱼片', '咸鱼片', latest), false, '重复上一次的新名字也不记');
  assert.equal(shouldRecordRename('鱼片', '南瓜鱼', latest), true, '换成第三个名字要记');
});

test('群名片和 QQ 名字分开：来回切不算改名，同一种名字真变了才记', () => {
  const state = { groupName: 'PumpkinVegetable', c2cName: '狂笑南瓜切蔬菜', lastGroupOpenid: 'G1' };
  // 私聊里 QQ 名字没变 → 不留痕（旧版就是这里被误记成「PumpkinVegetable → 狂笑南瓜切蔬菜」）
  assert.equal(renameInScene('c2c', 'G1', '狂笑南瓜切蔬菜', state), '');
  // 回群里，群名片也没变 → 不留痕
  assert.equal(renameInScene('group', 'G1', 'PumpkinVegetable', state), '');
  // 群名片真的改了 → 记一条，旧名取群名片
  assert.equal(renameInScene('group', 'G1', '南瓜头', state), 'PumpkinVegetable');
  // QQ 名字真的改了 → 记一条，旧名取 QQ 名字
  assert.equal(renameInScene('c2c', 'G1', '南瓜王', state), '狂笑南瓜切蔬菜');
  // 换了个群，卡片同名不同也是正常现象，不记
  assert.equal(renameInScene('group', 'G2', '南瓜头', state), '');
  // 第一次见到这个人，没有旧名可比
  assert.equal(renameInScene('group', 'G1', 'PumpkinVegetable', null), '');
});

test('@ 提及：抽出 OpenID，展示时换成昵称不露 ID', () => {
  const text = '<@C76CA16F7650D73819EFF3A4AB1F8070> 抽卡，还有 <@!A9CD3F0B12B54836D213AECAF34CBAD1>';
  assert.deepEqual(mentionIds(text), ['C76CA16F7650D73819EFF3A4AB1F8070', 'A9CD3F0B12B54836D213AECAF34CBAD1']);

  const names = new Map([['C76CA16F7650D73819EFF3A4AB1F8070', '.fish9445']]);
  const shown = replaceMentions(text, names);
  assert.equal(shown, '@.fish9445 抽卡，还有 @群友');
  assert.ok(!/[0-9A-F]{32}/.test(shown), '展示文本里不能再有 32 位 OpenID');
  assert.equal(replaceMentions('普通消息', names), '普通消息');
});
