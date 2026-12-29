import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEFAULT_SIGNUP_OPTIONS, MAX_SIGNUP_OPTIONS, normalizeSignupOptions,
  enabledOptions, optionLabelList, parseSignupOptionText,
  signupOptionLabelsOf, selectedCountsCapacity, optionBreakdown,
} from '../src/activityOptions';
import { handleActivityApi } from '../src/features/activityapi';
import { toMysqlDate } from '../src/timeutil';

test('报名选项纯规则：默认参赛 / 旁观 / 评委，可自由添加、启停与占名额控制', () => {
  assert.deepEqual(optionLabelList(DEFAULT_SIGNUP_OPTIONS), ['参赛']);
  assert.equal(enabledOptions(DEFAULT_SIGNUP_OPTIONS).length, 1);
  assert.equal(DEFAULT_SIGNUP_OPTIONS.length, 3, '内置提供 参赛 / 旁观 / 评委 三项，默认只启用参赛');
  assert.equal(selectedCountsCapacity(['参赛'], DEFAULT_SIGNUP_OPTIONS), true);
  assert.equal(selectedCountsCapacity(['旁观', '评委'], DEFAULT_SIGNUP_OPTIONS), false);
  assert.equal(selectedCountsCapacity(['参赛', '评委'], DEFAULT_SIGNUP_OPTIONS), true);

  const custom = normalizeSignupOptions([
    { id: 'player', label: '参赛', enabled: false, countsCapacity: true },
    { id: 'spectator', label: '旁观', enabled: true, countsCapacity: false },
    { id: 'judge', label: '评委', enabled: true, countsCapacity: false },
    { id: 'custom_1', label: '主持', enabled: true, countsCapacity: false },
    { label: '主持', enabled: true }, // 去重
  ]);
  assert.equal(custom.options.length, 4);
  assert.deepEqual(optionLabelList(custom.options), ['旁观', '评委', '主持']);
  assert.equal(enabledOptions(custom.options).length, 3);

  // 全停用 → 至少留一个启用，避免活动没人能报
  const allOff = normalizeSignupOptions([{ label: '参赛', enabled: false }]);
  assert.equal(allOff.options[0]!.enabled, true);

  // 最多 12 个选项
  const many = normalizeSignupOptions(Array.from({ length: 20 }, (_, i) => ({ label: '选项' + i })));
  assert.equal(many.options.length, MAX_SIGNUP_OPTIONS);

  // JSON 字符串 round-trip
  assert.deepEqual(normalizeSignupOptions(custom.json).options.map((o) => o.label), ['参赛', '旁观', '评委', '主持']);
});

test('报名多选解析：支持空格 / 逗号 / 加号 / 别名，老数据按参赛处理', () => {
  const opts = normalizeSignupOptions(JSON.stringify([
    { id: 'player', label: '参赛', enabled: true, countsCapacity: true },
    { id: 'spectator', label: '旁观', enabled: true, countsCapacity: false },
    { id: 'judge', label: '评委', enabled: true, countsCapacity: false },
    { id: 'custom_1', label: '主持', enabled: true, countsCapacity: false },
    { id: 'custom_2', label: '摄影', enabled: false, countsCapacity: false },
  ])).options;
  assert.deepEqual(parseSignupOptionText('参赛,评委', opts).labels, ['参赛', '评委']);
  assert.deepEqual(parseSignupOptionText('裁判 + 观众', opts).labels, ['评委', '旁观']);
  assert.deepEqual(parseSignupOptionText('主持 摄影', opts), { labels: ['主持'], unknown: ['摄影'] });
  assert.deepEqual(signupOptionLabelsOf('', opts), ['参赛']);
  assert.deepEqual(signupOptionLabelsOf('评委,主持', opts), ['评委', '主持']);
  assert.deepEqual(signupOptionLabelsOf('评委,已停用', opts), ['评委']);

  const breakdown = optionBreakdown([
    { options: '参赛,评委', status: 'signed' },
    { options: '旁观', status: 'present' },
    { options: '参赛', status: 'canceled' },
  ], opts);
  assert.deepEqual(breakdown, { 参赛: 1, 旁观: 1, 评委: 1, 主持: 0, 摄影: 0 });
});

test('群多选筛选：group_openid 逗号分隔走 IN 查询，不漏也不串', async () => {
  const { groupFilterSql } = await import('../src/db/activity/activities');
  assert.deepEqual(groupFilterSql(''), { clause: '', params: [] });
  assert.deepEqual(groupFilterSql('G1'), { clause: '`group_openid` = ?', params: ['G1'] });
  assert.deepEqual(groupFilterSql('G1, G2, G1'), { clause: '`group_openid` IN (?, ?)', params: ['G1', 'G2'] });
});

test('接口：/api/activity/create 支持多选群与报名选项配置', async () => {
  const created: any[] = [];
  const db: any = {
    persistent: true,
    async createActivity(input: any) {
      const row = { id: created.length + 1, ...input, status: 'open', mentionAll: input.mentionAll ? 1 : 0, notifyCount: 0 };
      created.push(row);
      return row;
    },
    async getActivity(id: number) { return created.find((r) => r.id === id) ?? null; },
    async getSchedules() { return []; },
    async addSchedule() { return { id: 1 }; },
  };
  const bot: any = { db, logger: { warn() {} } };
  const result = await handleActivityApi({
    method: 'POST', pathname: '/api/activity/create', query: new URLSearchParams(),
    body: {
      groupOpenids: ['G1', 'G2'],
      title: '多选测试',
      startAt: toMysqlDate(Date.now() + 7200_000),
      signupOptions: JSON.stringify([
        { id: 'player', label: '参赛', enabled: true, countsCapacity: true },
        { id: 'spectator', label: '旁观', enabled: true, countsCapacity: false },
        { id: 'custom_1', label: '主持', enabled: true, countsCapacity: false },
      ]),
      notify: false,
    },
    bot, db, log: { warn() {} } as any,
  });
  assert.equal(result!.status, 200, JSON.stringify(result));
  const data = result!.data as any;
  assert.ok(data.ok, JSON.stringify(data));
  assert.equal(data.activities.length, 2);
  assert.deepEqual(data.activities.map((a: any) => a.groupOpenid), ['G1', 'G2']);
  const options = normalizeSignupOptions(data.activity.signupOptions).options;
  assert.deepEqual(optionLabelList(options), ['参赛', '旁观', '主持']);
});
