import assert from 'node:assert/strict';
import test from 'node:test';
import { loadConfig } from '../src/config';
import { Logger } from '../src/logger';
import { QQBot } from '../src/bot';
import { Router } from '../src/router';
import { registerBuiltinCommands } from '../src/commands';
import type { MessageContext } from '../src/types';

const logger = new Logger('error');

function makeCtx(content: string, overrides: Partial<MessageContext> = {}): MessageContext {
  return {
    scene: 'group', eventId: 'e1', msgId: 'in-1', targetOpenid: 'G1',
    userOpenid: 'U1', authorName: '测试', content, rawContent: content,
    timestamp: '', attachments: [], isBot: false, dedupeKey: 'k', payload: { op: 0 },
    ...overrides,
  };
}

function makeBot(): { bot: QQBot; router: Router; recalled: string[]; replies: string[] } {
  const config = loadConfig({ dryRun: true }, {
    ...process.env,
    QQBOT_HTTP_PORT: '0',
    QQBOT_HTTP_TOKEN: '',
    QQBOT_DB_ENABLED: 'false',
  });
  const bot = new QQBot(config, logger);
  const recalled: string[] = [];
  const replies: string[] = [];
  let seq = 0;

  // 只替换网络出口，sentLog 的行为走真实实现
  (bot.api as any).sendGroupMessage = async () => {
    seq += 1;
    return { id: `MID${seq}`, ext_info: { ref_idx: `REF${seq}` } };
  };
  (bot.api as any).sendC2CMessage = (bot.api as any).sendGroupMessage;
  (bot.api as any).recallGroupMessage = async (_group: string, id: string) => {
    recalled.push(id);
    return {};
  };
  (bot.api as any).recallC2CMessage = async (_user: string, id: string) => {
    recalled.push(id);
    return {};
  };
  // 命令回复本身不进 sentLog，避免干扰「最近一条」的判定
  (bot as any).reply = async (_ctx: MessageContext, text: string) => {
    replies.push(text);
    return { id: 'reply-self' };
  };

  const router = new Router(config, logger);
  registerBuiltinCommands(router);
  return { bot, router, recalled, replies };
}

async function seed(bot: QQBot): Promise<void> {
  await bot.sendTo('group', 'G1', { msg_type: 0, content: '第一条消息' });
  await bot.sendTo('group', 'G1', { msg_type: 0, content: '第二条消息' });
  await bot.sendTo('group', 'G1', { msg_type: 0, content: '第三条消息' });
}

test('已发消息留底：最新在前，摘要取正文', async () => {
  const { bot } = makeBot();
  await seed(bot);
  const list = bot.recentSent('group', 'G1', 10);
  assert.deepEqual(list.map((item) => item.summary), ['第三条消息', '第二条消息', '第一条消息']);
  assert.deepEqual(list.map((item) => item.id), ['MID3', 'MID2', 'MID1']);
  // 换个会话互不影响
  assert.equal(bot.recentSent('group', 'G2', 10).length, 0);
});

test('/撤回 不带参数：撤回最近一条，无需知道消息 ID', async () => {
  const { bot, router, recalled, replies } = makeBot();
  await seed(bot);

  await router.handle(makeCtx('/撤回'), bot);
  assert.deepEqual(recalled, ['MID3']);
  assert.match(replies.at(-1)!, /已撤回「第三条消息」/);
  // 撤过的从留底里移除，再撤就是第二条
  await router.handle(makeCtx('/撤回', { userOpenid: 'U2' }), bot);
  assert.deepEqual(recalled, ['MID3', 'MID2']);
});

test('/撤回 序号：1 是最近一条，也支持倒着挑', async () => {
  const { bot, router, recalled, replies } = makeBot();
  await seed(bot);

  await router.handle(makeCtx('/撤回 2', { userOpenid: 'U3' }), bot);
  assert.deepEqual(recalled, ['MID2']);
  assert.match(replies.at(-1)!, /第 2 条「第二条消息」/);
});

test('/撤回 序号越界给出提示，不乱调接口', async () => {
  const { bot, router, recalled, replies } = makeBot();
  await seed(bot);

  await router.handle(makeCtx('/撤回 9', { userOpenid: 'U4' }), bot);
  assert.deepEqual(recalled, []);
  assert.match(replies.at(-1)!, /没有第 9 条/);
});

test('引用机器人消息再 /撤回：按 ref_idx 找回被引用的那条', async () => {
  const { bot, router, recalled, replies } = makeBot();
  await seed(bot);

  await router.handle(makeCtx('/撤回', { userOpenid: 'U5', quotedRefIdx: 'REF2' }), bot);
  assert.deepEqual(recalled, ['MID2']);
  assert.match(replies.at(-1)!, /第二条消息/);

  // 引用别人的消息（ref_idx 对不上）不误撤
  await router.handle(makeCtx('/撤回', { userOpenid: 'U6', quotedRefIdx: 'REF-OTHER' }), bot);
  assert.deepEqual(recalled, ['MID2']);
  assert.match(replies.at(-1)!, /不在机器人的发送记录里/);
});

test('/撤回列表：列出序号、时间与摘要；没消息时提示', async () => {
  const { bot, router, replies } = makeBot();
  await router.handle(makeCtx('/撤回列表'), bot);
  assert.match(replies.at(-1)!, /还没有机器人发过的消息/);

  await seed(bot);
  await router.handle(makeCtx('/撤回列表', { userOpenid: 'U7' }), bot);
  const text = replies.at(-1)!;
  assert.match(text, /最近 3 条/);
  assert.match(text, /1\. \d{2}:\d{2}:\d{2} 第三条消息/);
  assert.match(text, /3\. \d{2}:\d{2}:\d{2} 第一条消息/);
});

test('/撤回 <消息ID> 仍可用', async () => {
  const { bot, router, recalled } = makeBot();
  await seed(bot);

  await router.handle(makeCtx('/撤回 MID1', { userOpenid: 'U8' }), bot);
  assert.deepEqual(recalled, ['MID1']);
});
