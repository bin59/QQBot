import assert from 'node:assert/strict';
import test from 'node:test';
import { runConsoleCommand } from '../src/console';
import { Router } from '../src/router';
import { Logger } from '../src/logger';
import type { MessageContext } from '../src/types';
import type { QQBot } from '../src/bot';

const logger = new Logger('error');

function makeBot(): { bot: QQBot; sent: any[] } {
  const sent: any[] = [];
  const router = new Router({ commandPrefix: '/' } as any, logger);
  router.register({
    name: '签到',
    description: '签到',
    handler: ({ ctx }) => `已签到：${ctx.userOpenid}`,
  });
  router.register({
    name: '打卡',
    description: '按钮',
    handler: async ({ bot }) => {
      await bot.replyWithButtons({} as MessageContext, '带按钮的回复', [[{ id: 'a', render_data: { label: '按钮' }, action: { type: 2, data: 'x' } }]]);
    },
  });
  router.register({
    name: '喊话',
    description: '主动发送',
    handler: async ({ bot }) => {
      await bot.sendTo('group', 'G1', { msg_type: 0, content: '真的发出去' });
    },
  });
  router.register({
    name: '管理',
    description: '管理员命令',
    adminOnly: true,
    handler: () => '管理员你好',
  });
  const bot = {
    config: { commandPrefix: '/' },
    router,
    db: { recordCommand: async () => {} },
    isAdmin: (ctx: MessageContext) => ctx.role === 'owner',
    reply: async (_ctx: MessageContext, text: string) => { sent.push({ kind: 'reply', text }); return {}; },
    // 和真实 QQBot 一样：按钮/卡片最终都走 replyWith，才能被控制台截流
    replyWithButtons: async function (this: any, ctx: MessageContext, content: string) {
      return this.replyWith(ctx, { msg_type: 2, markdown: { content } });
    },
    sendTo: async (scene: string, openid: string, message: any) => {
      sent.push({ kind: 'send', scene, openid, message });
      return {};
    },
  } as unknown as QQBot;
  return { bot, sent };
}

test('控制台执行命令：回复被截流，不往群里发', async () => {
  const { bot, sent } = makeBot();
  const result = await runConsoleCommand(bot, ' /签到 ', { scene: 'group', targetOpenid: 'G1' });
  assert.equal(result.ok, true);
  assert.equal(result.handled, true);
  assert.match(result.output, /已签到：console/);
  assert.equal(sent.length, 0);
});

test('控制台：管理员命令默认可执行（本地即管理员）', async () => {
  const { bot } = makeBot();
  const result = await runConsoleCommand(bot, '/管理', { scene: 'group', targetOpenid: 'G1' });
  assert.equal(result.ok, true);
  assert.match(result.output, /管理员你好/);
});

test('控制台：按钮/卡片类回复降级成文字，不丢输出', async () => {
  const { bot } = makeBot();
  const result = await runConsoleCommand(bot, '/打卡', { scene: 'group', targetOpenid: 'G1' });
  assert.equal(result.ok, true);
  assert.match(result.output, /带按钮的回复/);
});

test('控制台：主动发送类命令仍然真的发送', async () => {
  const { bot, sent } = makeBot();
  const result = await runConsoleCommand(bot, '/喊话', { scene: 'group', targetOpenid: 'G1' });
  assert.equal(result.ok, true);
  assert.equal(sent.length, 1);
  assert.equal(sent[0].kind, 'send');
  assert.equal(sent[0].openid, 'G1');
});

test('控制台：非命令 / 空命令 / 未知命令给出明确提示', async () => {
  const { bot } = makeBot();
  const plain = await runConsoleCommand(bot, '你好', { scene: 'group', targetOpenid: 'G1' });
  assert.equal(plain.ok, false);
  assert.match(plain.error ?? '', /要以 \//);

  const empty = await runConsoleCommand(bot, '   ', { scene: 'group', targetOpenid: 'G1' });
  assert.equal(empty.ok, false);
  assert.match(empty.error ?? '', /不能为空/);

  const unknown = await runConsoleCommand(bot, '/不存在的命令', { scene: 'group', targetOpenid: 'G1' });
  assert.equal(unknown.ok, false);
  assert.equal(unknown.handled, false);
  assert.match(unknown.error ?? '', /没有这条命令/);
  assert.match(unknown.hint ?? '', /\/help/);
});

test('控制台：群聊命令必须给目标群，私聊可省略', async () => {
  const { bot } = makeBot();
  const noTarget = await runConsoleCommand(bot, '/签到', { scene: 'group' });
  assert.equal(noTarget.ok, false);
  assert.match(noTarget.error ?? '', /群 OpenID/);

  const c2c = await runConsoleCommand(bot, '/签到', { scene: 'c2c' });
  assert.equal(c2c.ok, true);
  assert.match(c2c.output, /已签到：console/);
});
