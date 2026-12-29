import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEFAULT_FLOOD_TIERS, MAX_FLOOD_TIERS, formatFloodTier,
  matchFloodTier, normalizeFloodTiers,
} from '../src/floodTiers';
import { applySettingsPatch, defaultSettings } from '../src/settings';
import { loadConfig } from '../src/config';
import { createModerationPlugin, invalidateModCache } from '../src/features/moderation';
import { Logger } from '../src/logger';
import type { MessageContext } from '../src/types';

test('分段连续刷屏纯规则：默认 4条/3分、6条/10分，多段命中取最长窗口', () => {
  assert.deepEqual(DEFAULT_FLOOD_TIERS, [
    { minutes: 3, count: 4, muteSeconds: 60 },
    { minutes: 10, count: 6, muteSeconds: 300 },
  ]);
  assert.equal(formatFloodTier(DEFAULT_FLOOD_TIERS[0]!), '3 分钟发 4 条');

  const now = 1_700_000_000_000;
  const times = (offsetsMin: number[]) => offsetsMin.map((m) => now - m * 60_000);
  assert.equal(matchFloodTier(times([0, 0.5, 1, 1.5]), DEFAULT_FLOOD_TIERS, now)?.muteSeconds, 60);
  assert.equal(matchFloodTier(times([0, 1, 2, 4, 5, 6]), DEFAULT_FLOOD_TIERS, now)?.muteSeconds, 300);
  assert.equal(matchFloodTier(times([0, 0.5, 1]), DEFAULT_FLOOD_TIERS, now), null);
  // 超过 10 分钟的老消息不算
  assert.equal(matchFloodTier(times([0, 0.5, 1, 1.5, 11, 12, 13]), DEFAULT_FLOOD_TIERS, now)?.muteSeconds, 60);
});

test('分段配置解析：数组 / JSON / 每行文本、排序与非法值整批拒绝', () => {
  const fromText = normalizeFloodTiers('3分钟 4条 60秒\n10分钟 6条 300秒');
  assert.deepEqual(fromText.tiers, DEFAULT_FLOOD_TIERS);
  assert.deepEqual(fromText.errors, []);

  const fromJson = normalizeFloodTiers(JSON.stringify([
    { minutes: 10, count: 6, muteSeconds: 600 },
    { minutes: 3, count: 4, muteSeconds: 60 },
  ]));
  assert.deepEqual(fromJson.tiers.map((t) => t.minutes), [3, 10]);
  assert.deepEqual(normalizeFloodTiers([{ minutes: 5, count: 3 }], 120).tiers, [{ minutes: 5, count: 3, muteSeconds: 120 }]);
  assert.deepEqual(normalizeFloodTiers([]).tiers, []);
  assert.equal(normalizeFloodTiers(Array.from({ length: MAX_FLOOD_TIERS + 1 }, () => ({ minutes: 1, count: 2, muteSeconds: 60 }))).errors.length, 1);

  const bad = normalizeFloodTiers([{ minutes: 0, count: 1, muteSeconds: 99999999 }]);
  assert.ok(bad.errors.length >= 3);
});

test('参数保存：repeat.floodTiers 支持自定义多段，非法值整批拒绝不落库', () => {
  const config = loadConfig({ dryRun: true });
  const defaults = defaultSettings(config);
  const tiers = [
    { minutes: 2, count: 3, muteSeconds: 30 },
    { minutes: 5, count: 5, muteSeconds: 120 },
    { minutes: 20, count: 10, muteSeconds: 600 },
  ];
  const good = applySettingsPatch(defaults, { repeat: { floodTiers: tiers } });
  assert.deepEqual(good.errors, []);
  assert.deepEqual(good.value.repeat.floodTiers, tiers);

  const bad = applySettingsPatch(defaults, { repeat: { floodTiers: [{ minutes: 3, count: 1, muteSeconds: 60 }] } });
  assert.ok(bad.errors.length > 0);
  assert.deepEqual(bad.value.repeat.floodTiers, defaults.repeat.floodTiers);
});

test('防刷屏插件：连发 4 条（3 分钟段）触发禁言 60 秒，命令不计入', async () => {
  invalidateModCache();
  const logger = new Logger('error');
  const mutes: any[] = [];
  const replies: string[] = [];
  const db: any = {
    async getModSetting() { return { enabled: true, rateLimit: 200, repeatLimit: 50, action: 'warn', muteSeconds: 60, blacklistJson: '[]', groupOpenid: 'G1', updatedAt: '' }; },
    async insertViolation() {},
    async insertMute(row: any) { mutes.push(row); },
  };
  const cfg = loadConfig({ dryRun: true });
  const defaults = defaultSettings(cfg);
  const bot: any = {
    config: cfg,
    settings: { get: () => defaults },
    api: { setGroupMemberMute: async (_g: string, items: any[]) => { mutes.push(...items); } },
    reply: async (_ctx: any, text: string) => { replies.push(text); },
  };
  const plugin = createModerationPlugin(db, logger);
  const ctx = (content: string, i: number): MessageContext => ({
    scene: 'group', eventId: 'e' + i, msgId: 'm' + i, targetOpenid: 'G1', userOpenid: 'U1',
    authorName: '鱼片', content, rawContent: content, timestamp: '', attachments: [],
    isBot: false, dedupeKey: 'k' + i, payload: {} as MessageContext['payload'],
  });
  for (let i = 0; i < 3; i += 1) assert.equal(await plugin.onMessage!(ctx('消息' + i, i), bot), false);
  assert.equal(await plugin.onMessage!(ctx('/签到', 3), bot), false, '命令不算刷屏');
  assert.equal(await plugin.onMessage!(ctx('消息4', 4), bot), true);
  assert.ok(replies.some((text) => text.includes('分段刷屏') && text.includes('3 分钟发 4 条') && text.includes('禁言 60 秒')),
    `实际回复：${replies.join(' | ')}`);
});
