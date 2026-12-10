import assert from 'node:assert/strict';
import test from 'node:test';
import type { Config } from '../src/config';
import { Logger } from '../src/logger';
import { Router } from '../src/router';
import { buildRankResult, rankButtons, rankLine, rankMarkdown, RANK_JUMPS } from '../src/features/rankview';
import type { MessageContext } from '../src/types';

const config = { commandPrefix: '/', adminUsers: new Set<string>() } as unknown as Config;
const ctx = { scene: 'group', targetOpenid: 'G1', userOpenid: 'U1', msgId: 'm1', content: '/测试榜' } as unknown as MessageContext;

test('榜单按钮：首页只有下一页 / 末页，中间页四键齐全', () => {
  const first = rankButtons({ command: '南瓜币', page: 1, pages: 3 });
  assert.equal(first.length, 3);  // 翻页行 + 两行跳转
  assert.deepEqual(first[0]!.map((b) => b.label), ['1/3', '下页›', '末页»']);
  assert.equal(first[0]![1]!.data, '/南瓜币 2');
  assert.equal(first[0]![1]!.enter, true);
  assert.equal(first[0]![1]!.actionType, 2);  // 指令按钮

  const middle = rankButtons({ command: '南瓜币', page: 2, pages: 3 });
  assert.deepEqual(middle[0]!.map((b) => b.label), ['«首页', '‹上页', '2/3', '下页›', '末页»']);
  assert.equal(middle[0]![1]!.data, '/南瓜币 1');
  assert.equal(middle[0]![3]!.data, '/南瓜币 3');

  const last = rankButtons({ command: '南瓜币', page: 3, pages: 3 });
  assert.deepEqual(last[0]!.map((b) => b.label), ['«首页', '‹上页', '3/3']);
});

test('跨榜跳转走指令按钮，一行最多 4 个、点击直接发命令', () => {
  const rows = rankButtons({ command: '积分榜', page: 1, pages: 1 });
  assert.equal(rows.length, 2);  // 单页不显示翻页行
  assert.equal(rows[0]!.length, 4);
  assert.equal(rows[1]!.length, 4);
  assert.equal(RANK_JUMPS.length, 8);
  const first = rows[0]![0]!;
  assert.equal(first.actionType, 2);
  assert.equal(first.data, '/南瓜币');
  assert.equal(first.enter, true);
  assert.equal(first.label, '🎃南瓜');
});

test('markdown 正文与纯文本降级都带榜单信息', () => {
  const md = rankMarkdown('🎃 南瓜币排行榜', '共 15 人 · 第 1/2 页', [rankLine('🥇', '鱼片', '10,000')]);
  assert.match(md, /^# 🎃 南瓜币排行榜/);
  assert.match(md, /> 共 15 人 · 第 1\/2 页/);
  assert.match(md, /🥇 \*\*鱼片\*\* `10,000`/);
  assert.match(md, /点下方按钮翻页/);

  const view = buildRankResult({
    title: '🏆 积分榜', meta: '共 3 人', lines: ['1. **鱼片** 10 分'],
    plain: '🏆 积分榜 · 共 3 人', nav: { command: '积分榜', page: 1, pages: 1 },
  });
  assert.equal(view.plain, '🏆 积分榜 · 共 3 人');
  assert.equal(view.buttons.length, 2);
  assert.match(view.markdown, /🏆 积分榜/);
});

test('router 发富榜单：走 markdown + 按钮，失败降级纯文本', async () => {
  const calls: string[] = [];
  const router = new Router(config, new Logger('error'));
  router.register({
    name: '测试榜', description: 'x',
    handler: () => buildRankResult({
      title: '榜', meta: '共 1 人', lines: ['1. 鱼片'], plain: '纯文本榜',
      nav: { command: '测试榜', page: 1, pages: 1 },
    }),
  });

  const richBot = {
    config, db: { recordCommand: async () => {} },
    replyWithButtons: async (_ctx: MessageContext, content: string, rows: unknown[], options?: { markdown?: boolean }) => {
      calls.push(`${options?.markdown ? 'md' : 'txt'}:${content}:${rows.length}行`);
      return {};
    },
  };
  await router.handle(ctx, richBot as never);
  assert.deepEqual(calls, ['md:# 榜\n\n> 共 1 人\n\n1. 鱼片\n\n---\n\n> 点下方按钮翻页 / 跳转榜单 👇:2行']);

  const failBot = {
    config, db: { recordCommand: async () => {} },
    replyWithButtons: async () => { throw new Error('no permission'); },
    reply: async (_ctx: MessageContext, text: string) => { calls.push(`fallback:${text}`); return {}; },
  };
  await router.handle({ ...ctx, userOpenid: 'U2', msgId: 'm2' }, failBot as never);
  assert.equal(calls[1], 'fallback:纯文本榜');

  const plainBot = {
    config, db: { recordCommand: async () => {} },
    reply: async (_ctx: MessageContext, text: string) => { calls.push(`plain:${text}`); return {}; },
  };
  await router.handle({ ...ctx, userOpenid: 'U3', msgId: 'm3' }, plainBot as never);
  assert.equal(calls[2], 'plain:纯文本榜');
});

test('富消息三级降级：Markdown 失败时保留按钮，按钮再失败才退回纯文本', async () => {
  const calls: string[] = [];
  const router = new Router(config, new Logger('error'));
  router.register({
    name: '榜二', description: 'x',
    handler: () => buildRankResult({
      title: '榜', meta: '共 1 人', lines: ['1. 鱼片'], plain: '纯文本榜',
      nav: { command: '榜二', page: 1, pages: 1 },
    }),
  });

  // 第一级 Markdown 失败 → 第二级纯文本+按钮成功：按钮要留下
  const textBot = {
    config, db: { recordCommand: async () => {} },
    replyWithButtons: async (_ctx: MessageContext, content: string, rows: unknown[], options?: { markdown?: boolean }) => {
      calls.push(`${options?.markdown ? 'md' : 'txt'}:${content}:${rows.length}行`);
      if (options?.markdown) throw new Error('no markdown permission');
      return {};
    },
    reply: async (_ctx: MessageContext, text: string) => { calls.push(`fallback:${text}`); return {}; },
  };
  await router.handle({ ...ctx, content: '/榜二', userOpenid: 'U4', msgId: 'm4' }, textBot as never);
  // 先试 Markdown（记录后抛错），再退纯文本+按钮——按钮保住了
  assert.equal(calls.length, 2);
  assert.match(calls[0]!, /^md:/);
  assert.equal(calls[1], 'txt:纯文本榜:2行');

  // 两级都失败 → 才退回纯文本
  calls.length = 0;
  const failBot = {
    config, db: { recordCommand: async () => {} },
    replyWithButtons: async () => { throw new Error('no keyboard'); },
    reply: async (_ctx: MessageContext, text: string) => { calls.push(`fallback:${text}`); return {}; },
  };
  await router.handle({ ...ctx, content: '/榜二', userOpenid: 'U5', msgId: 'm5' }, failBot as never);
  assert.deepEqual(calls, ['fallback:纯文本榜']);
});
