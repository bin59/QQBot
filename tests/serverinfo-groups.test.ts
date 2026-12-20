import assert from 'node:assert/strict';
import test from 'node:test';
import { Router } from '../src/router';
import { NullDatabase, type BotDatabase } from '../src/db';
import { Logger } from '../src/logger';
import { loadConfig } from '../src/config';
import { applySettingsPatch, defaultSettings, SettingsStore } from '../src/settings';
import { registerServerInfoCommands } from '../src/features/serverinfo';
import type { PlanLookup, PlanSummary } from '../src/plan';
import type { MessageContext } from '../src/types';
import type { QQBot } from '../src/bot';

const logger = new Logger('error');
const config = loadConfig({ dryRun: true });

function ctx(content: string, scene: 'group' | 'c2c' = 'group', target = 'G1', user = 'U1'): MessageContext {
  return {
    scene, eventId: 'e1', msgId: 'm1', targetOpenid: target, userOpenid: user,
    authorName: '鱼片', content, rawContent: content, timestamp: '',
    attachments: [], isBot: false, dedupeKey: 'k', payload: { op: 0 },
  };
}

async function makeSettings(initial: Record<string, string> = {}): Promise<SettingsStore> {
  const values = new Map(Object.entries(initial));
  const db = new NullDatabase() as any;
  db.persistent = true;
  db.getSetting = async (key: string) => values.has(key)
    ? { value: values.get(key)!, updatedAt: '2026-12-18 10:00:00' }
    : null;
  db.saveSetting = async (key: string, value: string) => {
    values.set(key, value);
    return '2026-12-18 12:00:00';
  };
  const settings = new SettingsStore(config);
  await settings.load(db as BotDatabase, logger);
  return settings;
}

const summary: PlanSummary = {
  serverName: '南瓜生存服', version: '5.9', players: 100, online: 7, todayActive: 12, weekNew: 3,
  tps: 19.8, mspt: 8.2, cpu: 12.5, ramMb: 4096, entities: 300, chunks: 120,
};

function makeBot(settings: SettingsStore, replies: string[]): QQBot {
  const plan = { summary: async () => summary } as unknown as PlanLookup;
  return {
    config,
    db: { recordCommand: async () => {} },
    settings,
    plan,
    reply: async (_c: MessageContext, text: string) => { replies.push(text); return {}; },
  } as unknown as QQBot;
}

test('服务器信息命令一共 9 条，全部带展示范围标记', () => {
  const router = new Router(config, logger);
  registerServerInfoCommands(router, new NullDatabase(), {});
  const marked = router.list().filter((command) => command.visibility === 'serverinfo');
  assert.equal(router.list().length, 9);
  assert.equal(marked.length, 9);
  assert.deepEqual(marked.map((command) => command.name).sort(), [
    '在线', '在线榜', '玩家', '玩家列表', '服务器', '我的南瓜币', '南瓜币', '阵亡榜', '击杀榜',
  ].sort());
});

test('没勾展示群时所有群和私聊照常能查', async () => {
  const settings = await makeSettings();
  const router = new Router(config, logger);
  registerServerInfoCommands(router, new NullDatabase(), {});
  const replies: string[] = [];
  const bot = makeBot(settings, replies);

  assert.equal(await router.handle(ctx('/服务器', 'group', 'G1', 'A'), bot), true);
  assert.equal(await router.handle(ctx('/服务器', 'group', 'G2', 'B'), bot), true);
  assert.equal(await router.handle(ctx('/服务器', 'c2c', 'C1', 'C'), bot), true);
  assert.equal(replies.length, 3);
  for (const text of replies) assert.match(text, /服务器概况/);
});

test('勾了展示群后，只有名单里的群能查，别的群和私聊被挡', async () => {
  const settings = await makeSettings();
  const result = await settings.update({ serverInfo: { groups: ['G1'] } }, '测试');
  assert.equal(result.ok, true);

  const router = new Router(config, logger);
  registerServerInfoCommands(router, new NullDatabase(), {});
  const replies: string[] = [];
  const bot = makeBot(settings, replies);

  assert.equal(await router.handle(ctx('/服务器', 'group', 'G1', 'A'), bot), true);
  assert.match(replies.at(-1)!, /服务器概况/);

  assert.equal(await router.handle(ctx('/服务器', 'group', 'G2', 'B'), bot), true);
  assert.match(replies.at(-1)!, /只在指定的群里展示/);
  assert.equal(await router.handle(ctx('/在线', 'group', 'G2', 'B'), bot), true);
  assert.match(replies.at(-1)!, /只在指定的群里展示/);
  assert.equal(await router.handle(ctx('/服务器', 'c2c', 'C1', 'C'), bot), true);
  assert.match(replies.at(-1)!, /只在指定的群里展示/);
  assert.equal(replies.length, 4, '被挡时不该再走命令本身');
});

test('展示群名单去空去重，留空即恢复全部可见；旧配置无字段按全部处理', async () => {
  const patched = applySettingsPatch(defaultSettings(config), {
    serverInfo: { groups: 'G1, G2\nG1, , G3' },
  });
  assert.deepEqual(patched.value.serverInfo.groups, ['G1', 'G2', 'G3']);

  const cleared = applySettingsPatch(patched.value, { serverInfo: { groups: [] } });
  assert.deepEqual(cleared.value.serverInfo.groups, []);

  const legacy = await makeSettings({ runtime: JSON.stringify({ chat: { enabled: false } }) });
  assert.deepEqual(legacy.get().serverInfo.groups, []);
});
