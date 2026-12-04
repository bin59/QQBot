import assert from 'node:assert/strict';
import test from 'node:test';
import { createKeywordPlugin, invalidateKeywords } from '../src/features/keywords';
import { createModerationPlugin } from '../src/features/moderation';
import { askWithHistory } from '../src/features/ai';
import { NullDatabase, type BotDatabase, type KeywordRow, type ModSettingRow } from '../src/db';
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

test('关键词：精确/包含/正则命中并消费消息，命令不拦截', async () => {
  const rows: KeywordRow[] = [
    { id: 1, scope: 'all', groupOpenid: '', matchType: 'exact', keyword: '你好', reply: '嗨', enabled: true, hitCount: 0, createdAt: '' },
    { id: 2, scope: 'group', groupOpenid: 'G1', matchType: 'regex', keyword: '^抽.*', reply: '抽卡', enabled: true, hitCount: 0, createdAt: '' },
    // 故意放一个「包含 签到」的词条：@机器人 /签到 若没被拦住，这条会抢着回
    { id: 3, scope: 'all', groupOpenid: '', matchType: 'contains', keyword: '签到', reply: '词条命中签到', enabled: true, hitCount: 0, createdAt: '' },
  ];
  const db = {
    ...new NullDatabase(),
    getKeywords: async () => rows,
    hitKeyword: async () => {},
  } as unknown as BotDatabase;
  invalidateKeywords();
  const plugin = createKeywordPlugin(db, logger);
  const replies: string[] = [];
  const bot = fakeBot(replies);

  assert.equal(await plugin.onMessage!(ctx('你好'), bot), true);
  assert.equal(replies[0], '嗨');
  assert.equal(await plugin.onMessage!(ctx('抽卡吗'), bot), true);
  assert.equal(replies[1], '抽卡');
  assert.equal(await plugin.onMessage!(ctx('/签到'), bot), false);
  // 群里常见写法：@机器人 /签到 —— 剥掉 @ 之后仍是命令，词条不能抢一条
  const before = replies.length;
  assert.equal(await plugin.onMessage!(ctx('<@A9CD3F0B12B54836D213AECAF34CBAD1> /签到'), bot), false);
  assert.equal(replies.length, before);
  // 但正文里只是提到「签到」两个字，属于正常聊天，词条该回
  assert.equal(await plugin.onMessage!(ctx('今天签到了吗'), bot), true);
  assert.equal(replies.at(-1), '词条命中签到');
  assert.equal(await plugin.onMessage!(ctx('Random'), bot), false);
});

test('关键词：全局与群词条按场景合并', async () => {
  let requested = '';
  const db = {
    ...new NullDatabase(),
    getKeywords: async (group?: string) => { requested = group ?? ''; return []; },
  } as unknown as BotDatabase;
  invalidateKeywords();
  const plugin = createKeywordPlugin(db, logger);
  await plugin.onMessage!(ctx('hi', { scene: 'c2c', targetOpenid: 'U9' }), fakeBot([]));
  assert.equal(requested, '');
  await plugin.onMessage!(ctx('hi'), fakeBot([]));
  assert.equal(requested, 'G1');
});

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
