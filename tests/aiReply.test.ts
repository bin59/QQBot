import assert from 'node:assert/strict';
import test from 'node:test';
import { loadConfig, type Config } from '../src/config';
import { Logger } from '../src/logger';
import type { BotDatabase } from '../src/db';
import type { MessageContext } from '../src/types';
import type { QQBot } from '../src/bot';
import { createAiPlugin } from '../src/features/ai';

const base = loadConfig({ dryRun: true });
const logger = new Logger('error');

function aiConfig(): Config {
  return {
    ...base,
    commandPrefix: '/',
    ai: {
      ...base.ai,
      enabled: true,
      autoReply: true,
      apiKey: 'test-key',
      baseUrl: 'https://example.invalid/v1',
      model: 'test-model',
    },
  };
}

function context(patch: Partial<MessageContext> = {}): MessageContext {
  return {
    scene: 'group', eventId: 'e1', msgId: 'm1', targetOpenid: 'G1', userOpenid: 'U1',
    authorName: '鱼片', content: '今天谁在线', rawContent: '今天谁在线', timestamp: '',
    attachments: [], isBot: false, dedupeKey: 'k1',
    payload: { op: 0, t: 'GROUP_MESSAGE_CREATE', d: { mentions: [] } },
    ...patch,
  };
}

/** 只统计「AI 有没有真的去回」，网络层用假 fetch，绝不真的发请求。 */
function makeBot(config: Config): { bot: QQBot; sent: string[]; calls: string[] } {
  const sent: string[] = [];
  const calls: string[] = [];
  const db = {
    getAiHistory: async (openid: string) => { calls.push(`history:${openid}`); return null; },
    setAiHistory: async () => {},
    insertAiLog: async () => {},
  } as unknown as BotDatabase;
  const bot = {
    config,
    db,
    settings: { get: () => ({ ai: config.ai }) },
    reply: async (_ctx: MessageContext, text: string) => { sent.push(text); return {}; },
  } as unknown as QQBot;
  return { bot, sent, calls };
}

test('AI 自动回复不跟命令：@机器人 发命令也不回', async () => {
  const config = aiConfig();
  const plugin = createAiPlugin(config, { getAiHistory: async () => null } as unknown as BotDatabase, logger);

  // 群里最常见的写法：@机器人 /签到 —— 原文以 <@ 开头，不是以 / 开头
  for (const content of ['<@!BOT1> /签到', '/签到', '<@BOT1>\r\n/抽卡 10', '/ai 你好']) {
    const { bot, sent, calls } = makeBot(config);
    const handled = await plugin.onMessage?.(context({ content }), bot);
    assert.equal(handled, false, `${content} 不该被 AI 接走`);
    assert.equal(sent.length, 0, `${content} 不该让 AI 回话`);
    assert.equal(calls.length, 0, `${content} 不该读会话历史（说明根本没调 AI）`);
  }
});

test('AI 自动回复仍然接普通聊天', async () => {
  const config = aiConfig();
  const db = {
    getAiHistory: async () => null,
    setAiHistory: async () => {},
    insertAiLog: async () => {},
  } as unknown as BotDatabase;
  const plugin = createAiPlugin(config, db, logger);
  const { bot, sent } = makeBot(config);

  const realFetch = globalThis.fetch;
  globalThis.fetch = (async () => new Response(
    JSON.stringify({ choices: [{ message: { content: '本鱼在。' } }] }),
    { status: 200, headers: { 'content-type': 'application/json' } },
  )) as typeof fetch;
  try {
    const handled = await plugin.onMessage?.(context({ content: '今天谁在线' }), bot);
    assert.equal(handled, true);
    assert.deepEqual(sent, ['本鱼在。']);
  } finally {
    globalThis.fetch = realFetch;
  }
});

test('没开自动回复时一律不接', async () => {
  const config = aiConfig();
  config.ai.autoReply = false;
  const plugin = createAiPlugin(config, { getAiHistory: async () => null } as unknown as BotDatabase, logger);
  const { bot, sent } = makeBot(config);
  const handled = await plugin.onMessage?.(context({ content: '今天谁在线' }), bot);
  assert.equal(handled, false);
  assert.equal(sent.length, 0);
});
