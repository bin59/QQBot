import assert from 'node:assert/strict';
import test from 'node:test';
import type { Config } from '../src/config';
import { Logger } from '../src/logger';
import { Router } from '../src/router';
import type { MessageContext } from '../src/types';

const config = { commandPrefix: '/', adminUsers: new Set<string>() } as unknown as Config;
const ctx = {
  scene: 'group',
  targetOpenid: 'group-1',
  userOpenid: 'user-1',
  authorName: '南瓜',
  content: '/卡',
  msgId: 'm-1',
} as unknown as MessageContext;

function makeBot(onMarkdown: (content: string) => Promise<void>) {
  const calls: string[] = [];
  const bot = {
    config,
    db: { recordCommand: async () => {} },
    isAdmin: () => false,
    replyMarkdown: async (_ctx: MessageContext, content: string) => {
      await onMarkdown(content);
      calls.push('markdown');
    },
    reply: async (_ctx: MessageContext, text: string) => {
      calls.push(`text:${text}`);
      return {};
    },
  };
  return { bot, calls };
}

test('markdown 命令的字符串结果走 markdown 消息', async () => {
  const router = new Router(config, new Logger('error'));
  router.register({ name: '卡', markdown: true, description: 'x', handler: () => '# 标题' });
  const { bot, calls } = makeBot(async () => {});
  await router.handle(ctx, bot as never);
  assert.deepEqual(calls, ['markdown']);
});

test('markdown 发送失败时降级为纯文本', async () => {
  const router = new Router(config, new Logger('error'));
  router.register({ name: '卡', markdown: true, description: 'x', handler: () => '# 标题' });
  const { bot, calls } = makeBot(async () => {
    throw new Error('no permission');
  });
  await router.handle(ctx, bot as never);
  assert.deepEqual(calls, ['text:# 标题']);
});

test('普通命令不受影响', async () => {
  const router = new Router(config, new Logger('error'));
  router.register({ name: '卡', description: 'x', handler: () => '纯文本' });
  const { bot, calls } = makeBot(async () => {});
  await router.handle(ctx, bot as never);
  assert.deepEqual(calls, ['text:纯文本']);
});
