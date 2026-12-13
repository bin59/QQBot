import assert from 'node:assert/strict';
import test from 'node:test';
import { loadConfig } from '../src/config';
import { Logger } from '../src/logger';
import { Router, type Command } from '../src/router';
import { NullDatabase, type BotDatabase } from '../src/db';
import { DEFAULT_WORDCLOUD_BLOCKED, SettingsStore } from '../src/settings';
import { registerToolCommands, wordFrequency } from '../src/features/tools';
import type { MessageContext } from '../src/types';

const logger = new Logger('error');

function ctx(content: string): MessageContext {
  return {
    scene: 'group', eventId: 'e1', msgId: 'm1', targetOpenid: 'G1', userOpenid: 'U1',
    authorName: '鱼片', content, rawContent: content, timestamp: '',
    attachments: [], isBot: false, dedupeKey: 'k', payload: {} as MessageContext['payload'],
  };
}

/** 只实现设置读写的内存库，让 SettingsStore 的改动真能落盘并被下一轮读到。 */
async function makeSettings(initial: Record<string, string> = {}) {
  const values = new Map(Object.entries(initial));
  const db = new NullDatabase() as any;
  db.persistent = true;
  db.getSetting = async (key: string) => values.has(key)
    ? { value: values.get(key)!, updatedAt: '2026-12-13 10:00:00' }
    : null;
  db.saveSetting = async (key: string, value: string) => {
    values.set(key, value);
    return '2026-12-13 12:00:00';
  };
  const settings = new SettingsStore(loadConfig({ dryRun: true }));
  await settings.load(db as BotDatabase, logger);
  return { settings, values, db: db as BotDatabase };
}

function command(router: Router, name: string): Command {
  const found = router.list().find((item) => item.name === name);
  assert.ok(found, `没找到命令 /${name}`);
  return found;
}

async function call(cmd: Command, rawArgs = '', db: BotDatabase = new NullDatabase()) {
  return cmd.handler({ ctx: ctx(`/${cmd.name} ${rawArgs}`.trim()), bot: { db } as any,
    rawArgs, args: [], reply: async () => ({}) } as any);
}

test('词云屏蔽词：相同、互相包含、大小写都挡掉，没屏蔽的照常上榜', () => {
  const texts = ['南瓜南瓜 南瓜生存服', 'PUMPKIN pumpkin 欢迎欢迎'];
  const all = wordFrequency(texts);
  assert.ok(all.some(([word]) => word === '南瓜'));
  assert.ok(all.some(([word]) => word === 'pumpkin'));

  const blocked = wordFrequency(texts, ['南瓜', 'PUMPKIN']);
  assert.ok(!blocked.some(([word]) => word.includes('南瓜')), '屏蔽「南瓜」后相关双字片段都要消失');
  assert.ok(!blocked.some(([word]) => word === 'pumpkin'), '英文屏蔽词不分大小写');
  assert.equal(blocked.find(([word]) => word === '欢迎')?.[1], 2);

  // 长屏蔽词把拆出来的双字片段也一起挡掉
  const long = wordFrequency(['南瓜生存服 南瓜生存服 哈哈哈哈'], ['南瓜生存服']);
  assert.ok(!long.some(([word]) => word === '南瓜' || word === '瓜生' || word === '存服'));
  assert.ok(long.some(([word]) => word === '哈哈'));
});

test('默认屏蔽词把口水词挡在榜外', () => {
  const texts = Array.from({ length: 3 }, () => '我们 你们 这个 南瓜 南瓜 南瓜');
  const words = wordFrequency(texts, DEFAULT_WORDCLOUD_BLOCKED).map(([word]) => word);
  assert.ok(words.includes('南瓜'));
  assert.ok(!['我们', '你们', '这个'].some((word) => words.includes(word)), '口水词不能上榜');
});

test('管理员命令 /词云屏蔽：列表、加、删、重置、清空都持久化', async () => {
  const { settings, values, db } = await makeSettings();
  const router = new Router(loadConfig({ dryRun: true }), logger);
  registerToolCommands(router, loadConfig({ dryRun: true }), db, settings);
  const cmd = command(router, '词云屏蔽');
  assert.equal(cmd.adminOnly, true, '这条命令只有管理员能用');

  const original = settings.get().wordcloud.blocked.length;
  assert.ok(original > 0, '默认有一批口水词');
  assert.ok(String(await call(cmd, '列表')).includes(`${original}`));

  assert.match(String(await call(cmd, '加 南瓜 苦力怕')), new RegExp(`屏蔽 ${original + 2} 个词`));
  const withAdded = settings.get().wordcloud.blocked;
  assert.ok(withAdded.includes('南瓜') && withAdded.includes('苦力怕'));
  assert.equal(values.size, 1, '改动已写进库');

  assert.match(String(await call(cmd, '删 南瓜,苦力怕')), new RegExp(`屏蔽 ${original} 个词`));
  assert.deepEqual(settings.get().wordcloud.blocked, settings.defaults.wordcloud.blocked);

  assert.match(String(await call(cmd, '重置')), new RegExp(`屏蔽 ${original} 个词`));
  assert.deepEqual(settings.get().wordcloud.blocked, settings.defaults.wordcloud.blocked);

  assert.match(String(await call(cmd, '清空')), /屏蔽 0 个词/);
  assert.deepEqual(settings.get().wordcloud.blocked, []);
  assert.match(String(await call(cmd, '删 没加过的词')), /没在屏蔽列表里/);
  assert.match(String(await call(cmd, '随便输')), /用法/);
});

test('/词云 用当前屏蔽词，并在结尾给出屏蔽数量', async () => {
  const state = await makeSettings();
  const config = loadConfig({ dryRun: true });
  const router = new Router(config, logger);
  const db = {
    ...new NullDatabase(),
    getMessages: async () => [
      { groupOpenid: 'G1', content: '南瓜南瓜南瓜 欢迎欢迎' },
      { groupOpenid: 'G1', content: '我们我们 南瓜南瓜' },
      { groupOpenid: 'G2', content: '别的群' },
    ],
  } as unknown as BotDatabase;
  registerToolCommands(router, config, db, state.settings);

  const before = String(await call(command(router, '词云')));
  assert.match(before, /南瓜/);
  assert.match(before, /已屏蔽 \d+ 个词/);
  assert.ok(!before.includes('我们'), '默认屏蔽口水词');

  await state.settings.update({ wordcloud: { blocked: ['南瓜'] } });
  const after = String(await call(command(router, '词云')));
  assert.ok(!after.includes('南瓜'), '改完屏蔽词立即生效');
  assert.match(after, /已屏蔽 1 个词/);
});

test('旧配置没有 wordcloud 字段时按默认屏蔽词启动，不会炸', async () => {
  const legacy = JSON.stringify({ chat: { enabled: false } });
  const { settings } = await makeSettings({ runtime: legacy });
  assert.deepEqual(settings.get().wordcloud.blocked, settings.defaults.wordcloud.blocked);
});

test('屏蔽词数量不限：120 个 + 超长词都能保存，重复自动去重', async () => {
  const { settings } = await makeSettings();
  const longWord = `超长${'词'.repeat(80)}`;
  const words = Array.from({ length: 120 }, (_, index) => `屏蔽词${index}`);
  const result = await settings.update(
    { wordcloud: { blocked: [...words, ...words.slice(0, 5), longWord, '', '   '] } },
    '测试',
  );
  assert.equal(result.ok, true, result.errors.join('；'));
  assert.equal(result.value.wordcloud.blocked.length, 121);
  assert.equal(settings.get().wordcloud.blocked.length, 121);
  assert.deepEqual(result.value.wordcloud.blocked.slice(0, 120), words);
  assert.ok(result.value.wordcloud.blocked.includes(longWord), '单个词长度也不限');
});

test('/词云屏蔽 加：一次加 60 个词也不吃旧上限', async () => {
  const { settings, db } = await makeSettings();
  const config = loadConfig({ dryRun: true });
  const router = new Router(config, logger);
  registerToolCommands(router, config, db, settings);
  const cmd = command(router, '词云屏蔽');
  const added = Array.from({ length: 60 }, (_, index) => `新词${index}`);
  const result = String(await call(cmd, `加 ${added.join(' ')}`));
  assert.match(result, /已保存，当前屏蔽 \d+ 个词/);
  assert.equal(settings.get().wordcloud.blocked.length, settings.defaults.wordcloud.blocked.length + 60);
  for (const word of added) assert.ok(settings.get().wordcloud.blocked.includes(word));
});

test('触发关键词仍保持 50 个上限（不受屏蔽词放开影响）', async () => {
  const { settings } = await makeSettings();
  const tooMany = Array.from({ length: 51 }, (_, index) => `关键词${index}`);
  const result = await settings.update({ repeat: { keywords: tooMany } }, '测试');
  assert.equal(result.ok, false);
  assert.match(result.errors.join('；'), /触发关键词最多 50 个/);
});
