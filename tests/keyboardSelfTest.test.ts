import assert from 'node:assert/strict';
import test from 'node:test';
import { loadConfig } from '../src/config';
import { Logger } from '../src/logger';
import { QQBot } from '../src/bot';
import { Router } from '../src/router';
import { registerBuiltinCommands } from '../src/commands';
import { ApiError } from '../src/api';
import type { MessageContext, OutgoingMessage } from '../src/types';

const logger = new Logger('error');

function makeCtx(content: string, overrides: Partial<MessageContext> = {}): MessageContext {
  return {
    scene: 'group', eventId: 'e1', msgId: 'in-kb', targetOpenid: 'G1',
    userOpenid: 'U1', authorName: '鱼片', content, rawContent: content,
    timestamp: '', attachments: [], isBot: false, dedupeKey: 'kb', payload: { op: 0 },
    ...overrides,
  };
}

function setup(fail: (message: OutgoingMessage) => Error | null) {
  const config = loadConfig({ dryRun: true }, {
    ...process.env, QQBOT_HTTP_PORT: '0', QQBOT_HTTP_TOKEN: '', QQBOT_DB_ENABLED: 'false',
  });
  const bot = new QQBot(config, logger);
  const router = new Router(config, logger);
  registerBuiltinCommands(router);
  const sent: OutgoingMessage[] = [];
  const replies: string[] = [];

  (bot.api as any).sendGroupMessage = async (_openid: string, message: OutgoingMessage) => {
    const error = fail(message);
    if (error) throw error;
    sent.push(message);
    return { id: `M${sent.length}` };
  };
  (bot.api as any).sendC2CMessage = (bot.api as any).sendGroupMessage;
  (bot as any).reply = async (_ctx: MessageContext, text: string) => {
    replies.push(text);
    return { id: 'R' };
  };
  return { bot, router, sent, replies };
}

test('按钮自检：四种组合全成功，诊断回显 4 个 ✅', async () => {
  const { bot, router, replies } = setup(() => null);
  await router.handle(makeCtx('/按钮自检', { userOpenid: 'U1', msgId: 'm1' }), bot);
  assert.equal(replies.length, 1);
  assert.match(replies[0]!, /按钮诊断结果/);
  assert.equal((replies[0]!.match(/：成功/g) ?? []).length, 4);
});

test('按钮自检：多行按钮被拒时回显官方错误码', async () => {
  const { bot, router, replies } = setup((message) => {
    const rows = message.keyboard?.content?.rows ?? [];
    if (rows.length > 1) return new ApiError('内联键盘行/列超限', 40034029);
    return null;
  });
  await router.handle(makeCtx('/按钮自检', { userOpenid: 'U2', msgId: 'm2' }), bot);
  assert.equal((replies[0]!.match(/：成功/g) ?? []).length, 2);
  assert.equal((replies[0]!.match(/\n❌/g) ?? []).length, 2);
  assert.match(replies[0]!, /code=40034029/);
});

test('按钮自检：Markdown 没权限时纯文本两条仍成功', async () => {
  const { bot, router, replies } = setup((message) =>
    message.msg_type === 2 ? new ApiError('无markdown模板权限', 40034127) : null);
  await router.handle(makeCtx('/按钮自检', { userOpenid: 'U3', msgId: 'm3' }), bot);
  assert.match(replies[0]!, /❌ 简单按钮 \+ Markdown：code=40034127/);
  assert.match(replies[0]!, /✅ 榜单按钮 \+ 纯文本：成功/);
});

