import assert from 'node:assert/strict';
import test from 'node:test';
import { createModerationPlugin, invalidateModCache } from '../src/features/moderation';
import { askWithHistory } from '../src/features/ai';
import { NullDatabase, type BotDatabase, type ModSettingRow } from '../src/db';
import { loadConfig } from '../src/config';
import { Logger } from '../src/logger';
import type { MessageContext } from '../src/types';
import type { QQBot } from '../src/bot';

const logger = new Logger('error');

function ctx(content: string, overrides: Partial<MessageContext> = {}): MessageContext {
  return {
    scene: 'group', eventId: 'e1', msgId: 'm1', targetOpenid: 'G1',
    userOpenid: 'U1', authorName: '鱼片', content, rawContent: content,
    timestamp: '', attachments: [], isBot: false, dedupeKey: 'k', payload: { op: 0 },
    ...overrides,
  };
}

function fakeBot(replies: string[]): QQBot {
  return {
    config: { commandPrefix: '/' },
    reply: async (_ctx: MessageContext, text: string) => { replies.push(text); return {}; },
    api: { setGroupMemberMute: async () => ({}) },
  } as unknown as QQBot;
}

test('防刷屏：超频率时告警并记录违规', async () => {
  const setting: ModSettingRow = {
    groupOpenid: 'G1', enabled: true, rateLimit: 2, repeatLimit: 5,
    action: 'warn', muteSeconds: 60, blacklistJson: '["广告"]', updatedAt: '',
  };
  const violations: string[] = [];
  const db = {
    ...new NullDatabase(),
    getModSetting: async () => setting,
    insertViolation: async (entry: any) => { violations.push(entry.reason); },
  } as unknown as BotDatabase;
  const plugin = createModerationPlugin(db, logger);
  const replies: string[] = [];
  const bot = fakeBot(replies);

  assert.equal(await plugin.onMessage!(ctx('第一条'), bot), false);
  assert.equal(await plugin.onMessage!(ctx('第二条'), bot), false);
  assert.equal(await plugin.onMessage!(ctx('第三条'), bot), false);
  assert.ok(violations.some((reason) => reason.includes('1 分钟发')));

  const other = ctx('广告内容', { userOpenid: 'U2' });
  await plugin.onMessage!(other, bot);
  assert.ok(violations.some((reason) => reason.includes('黑名单词')));
});

test('连续重复 5 次：按网页参数禁言 5 分钟，不受 /防刷 的 warn 影响', async () => {
  const setting: ModSettingRow = {
    groupOpenid: 'G-REPEAT', enabled: true, rateLimit: 99, repeatLimit: 50,
    action: 'warn', muteSeconds: 60, blacklistJson: '[]', updatedAt: '',
  };
  const apiCalls: any[] = [];
  const audits: Array<Record<string, unknown>> = [];
  const db = {
    ...new NullDatabase(),
    getModSetting: async () => setting,
    insertViolation: async () => {},
    insertMute: async (entry: Record<string, unknown>) => { audits.push(entry); },
  } as unknown as BotDatabase;
  const replies: string[] = [];
  const bot = {
    ...fakeBot(replies),
    settings: {
      get: () => ({ repeat: { enabled: true, repeatCount: 5, muteSeconds: 300 } }),
    },
    api: {
      setGroupMemberMute: async (_group: string, members: any[]) => { apiCalls.push(...members); return {}; },
    },
  } as unknown as QQBot;
  const plugin = createModerationPlugin(db, logger);
  const spam = () => ctx('刷屏内容', { targetOpenid: 'G-REPEAT' });

  for (let i = 0; i < 4; i += 1) assert.equal(await plugin.onMessage!(spam(), bot), false);
  assert.equal(await plugin.onMessage!(spam(), bot), true);
  assert.match(replies[0]!, /连续重复 5 次/);
  assert.match(replies[0]!, /禁言 300 秒/);
  assert.equal(apiCalls.length, 1);
  assert.equal(audits.length, 1);
  assert.equal(audits[0]!.seconds, 300);
  assert.match(String(audits[0]!.reason), /连续重复 5 次/);

  // 关掉后只剩原 /防刷 的重复告警（repeatLimit=50），不再禁言
  const offBot = {
    ...bot,
    settings: { get: () => ({ repeat: { enabled: false, repeatCount: 5, muteSeconds: 300 } }) },
  } as unknown as QQBot;
  for (let i = 0; i < 5; i += 1) assert.equal(await plugin.onMessage!(spam(), offBot), false);
  assert.equal(apiCalls.length, 1);
});

test('自动禁言：命中任一关键词就按全局秒数禁言，关掉后失效', async () => {
  const setting: ModSettingRow = {
    groupOpenid: 'G1', enabled: true, rateLimit: 99, repeatLimit: 50,
    action: 'warn', muteSeconds: 60, blacklistJson: '[]', updatedAt: '',
  };
  const apiCalls: any[] = [];
  const audits: Array<Record<string, unknown>> = [];
  const db = {
    ...new NullDatabase(),
    getModSetting: async () => setting,
    insertViolation: async () => {},
    insertMute: async (entry: Record<string, unknown>) => { audits.push(entry); },
  } as unknown as BotDatabase;
  const replies: string[] = [];
  const bot = {
    ...fakeBot(replies),
    settings: {
      get: () => ({ repeat: { enabled: true, repeatCount: 5, keywords: ['广告', 'SPAM'], muteSeconds: 120 } }),
    },
    api: {
      setGroupMemberMute: async (_group: string, members: any[]) => { apiCalls.push(...members); return {}; },
    },
  } as unknown as QQBot;
  const plugin = createModerationPlugin(db, logger);
  invalidateModCache();

  assert.equal(await plugin.onMessage!(ctx('这是一条广告'), bot), true);
  assert.match(replies[0]!, /触发关键词「广告」/);
  assert.match(replies[0]!, /禁言 120 秒/);
  assert.equal(apiCalls.length, 1);
  assert.equal(audits.length, 1);
  assert.equal(audits[0]!.seconds, 120);
  assert.match(String(audits[0]!.reason), /触发关键词「广告」/);

  // 英文关键词不分大小写；命令和普通聊天不误伤
  assert.equal(await plugin.onMessage!(ctx('buy spam now'), bot), true);
  assert.equal(apiCalls.length, 2);
  assert.equal(await plugin.onMessage!(ctx('/广告'), bot), false);
  assert.equal(await plugin.onMessage!(ctx('今天天气不错'), bot), false);
  assert.equal(apiCalls.length, 2);

  const offBot = {
    ...bot,
    settings: { get: () => ({ repeat: { enabled: false, repeatCount: 5, keywords: ['广告'], muteSeconds: 120 } }) },
  } as unknown as QQBot;
  assert.equal(await plugin.onMessage!(ctx('又见广告'), offBot), false);
  assert.equal(apiCalls.length, 2);
});

test('AI：带上下文提问并写回历史', async () => {
  const originalFetch = globalThis.fetch;
  const calls: any[] = [];
  globalThis.fetch = (async (_url: any, init: any) => {
    calls.push(JSON.parse(init.body));
    return {
      ok: true,
      text: async () => JSON.stringify({ choices: [{ message: { content: '咕，收到' } }] }),
    } as Response;
  }) as typeof fetch;
  try {
    const config = loadConfig({ dryRun: true }, {
      QQBOT_AI_ENABLED: 'true', QQBOT_AI_API_KEY: 'test-key',
      QQBOT_AI_BASE_URL: 'https://example.com/v1', QQBOT_AI_MODEL: 'test-model',
    });
    let history = '';
    const db = {
      ...new NullDatabase(),
      getAiHistory: async () => (history ? { userOpenid: 'U1', historyJson: history, updatedAt: '' } : null),
      setAiHistory: async (_user: string, json: string) => { history = json; },
    } as unknown as BotDatabase;
    const answer = await askWithHistory(config, db, 'U1', '你好', logger);
    assert.equal(answer, '咕，收到');
    assert.equal(calls[0].model, 'test-model');
    assert.equal(calls[0].messages[0].role, 'system');
    assert.equal(JSON.parse(history).length, 2);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
