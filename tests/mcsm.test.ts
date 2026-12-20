import assert from 'node:assert/strict';
import test from 'node:test';
import { loadConfig } from '../src/config';
import { applySettingsPatch, defaultSettings } from '../src/settings';

const config = loadConfig({ dryRun: true });

test('MCSM 面板地址：合法 http(s) 地址保存并去掉结尾斜杠，清空恢复空串', () => {
  const patched = applySettingsPatch(defaultSettings(config), {
    serverInfo: { mcsmUrl: '  https://mcsm.mchappyhut.club///  ' },
  });
  assert.deepEqual(patched.errors, []);
  assert.equal(patched.value.serverInfo.mcsmUrl, 'https://mcsm.mchappyhut.club');

  const cleared = applySettingsPatch(patched.value, { serverInfo: { mcsmUrl: '   ' } });
  assert.deepEqual(cleared.errors, []);
  assert.equal(cleared.value.serverInfo.mcsmUrl, '');

  const plain = applySettingsPatch(patched.value, { serverInfo: { mcsmUrl: 'http://1.2.3.4:23333' } });
  assert.deepEqual(plain.errors, []);
  assert.equal(plain.value.serverInfo.mcsmUrl, 'http://1.2.3.4:23333');
});

test('MCSM 面板地址：非 http(s) / 带空格 / 过长报错，且不动其他设置', () => {
  const base = applySettingsPatch(defaultSettings(config), {
    serverInfo: { groups: ['G1'], mcsmUrl: 'https://mcsm.mchappyhut.club' },
  }).value;
  const bads = [
    'mcsm.mchappyhut.club',
    'ftp://mcsm.example.com',
    'javascript:alert(1)',
    'https://mcsm example.com',
    'https://' + 'a'.repeat(500),
  ];
  for (const bad of bads) {
    const res = applySettingsPatch(base, { serverInfo: { mcsmUrl: bad } });
    assert.ok(res.errors.some((e) => e.includes('MCSM 面板地址')), 'should reject ' + bad);
    assert.equal(res.value.serverInfo.mcsmUrl, 'https://mcsm.mchappyhut.club');
  }

  const keep = applySettingsPatch(base, { chat: { enabled: false } });
  assert.deepEqual(keep.errors, []);
  assert.deepEqual(keep.value.serverInfo.groups, ['G1']);
  assert.equal(keep.value.serverInfo.mcsmUrl, 'https://mcsm.mchappyhut.club');

  const legacy = applySettingsPatch(defaultSettings(config), { serverInfo: { groups: ['G1'] } });
  assert.equal(legacy.value.serverInfo.mcsmUrl, '');
});
