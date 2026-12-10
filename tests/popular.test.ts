import assert from 'node:assert/strict';
import test from 'node:test';
import { loadConfig } from '../src/config';
import { Logger } from '../src/logger';
import { QQBot } from '../src/bot';
import { Router } from '../src/router';
import { registerPopularFeatures } from '../src/features/popular';
import type { BotDatabase, CheckinRow } from '../src/db';
import type { MessageContext } from '../src/types';

const logger = new Logger('error');

function makeCtx(content: string, user = 'U1'): MessageContext {
  return {
    scene: 'group', eventId: 'e1', msgId: `m-${content}-${user}`, targetOpenid: 'G1',
    userOpenid: user, authorName: '鱼片', content, rawContent: content,
    timestamp: '', attachments: [], isBot: false, dedupeKey: `kb-${content}-${user}`, payload: { op: 0 },
  };
}

/** 15 个签到的假库：getCheckins 按 offset 切片，countCheckins 报总数。 */
function fakeDb(total = 15) {
  const rows: CheckinRow[] = Array.from({ length: total }, (_, index) => ({
    key: `k${index}`, name: `玩家${index + 1}`, last: '2026-12-10',
    streak: index + 1, total: index + 1, points: 1000 - index * 10,
    spentPoints: 0, fishPoints: 0,
  }));
  return {
    getCheckins: async (limit = 100, offset = 0) => rows.slice(offset, offset + limit),
    countCheckins: async () => rows.length,
  } as unknown as BotDatabase;
}

function setup(total = 15) {
  const config = loadConfig({ dryRun: true }, {
    ...process.env, QQBOT_HTTP_PORT: '0', QQBOT_HTTP_TOKEN: '', QQBOT_DB_ENABLED: 'false',
  });
  const bot = new QQBot(config, logger);
  const router = new Router(config, logger);
  registerPopularFeatures(router, fakeDb(total));
  const replies: string[] = [];
  (bot as any).reply = async (_ctx: MessageContext, text: string) => {
    replies.push(text);
    return { id: `R${replies.length}` };
  };
  return { bot, router, replies };
}

test('/积分榜：15 人分两页，第 2 页接着 11-15 名，不再只出前 10', async () => {
  const { bot, router, replies } = setup();
  await router.handle(makeCtx('/积分榜'), bot);
  assert.match(replies[0]!, /积分榜/);
  assert.match(replies[0]!, /玩家1/);
  assert.match(replies[0]!, /玩家10/);
  assert.doesNotMatch(replies[0]!, /玩家11/);

  const second = setup();
  await second.router.handle(makeCtx('/积分榜 2', 'U2'), second.bot);
  assert.match(second.replies[0]!, /11\. \*\*玩家11\*\*|11\. 玩家11/);
  assert.match(second.replies[0]!, /玩家15/);
  assert.doesNotMatch(second.replies[0]!, /玩家10/);
});

test('/积分榜：空表和翻过头都有明确提示', async () => {
  const empty = setup(0);
  await empty.router.handle(makeCtx('/积分榜'), empty.bot);
  assert.match(empty.replies[0]!, /还没有人签到/);

  const over = setup(15);
  await over.router.handle(makeCtx('/积分榜 9', 'U3'), over.bot);
  assert.match(over.replies[0]!, /没有第 9 页了，一共 2 页/);
});
