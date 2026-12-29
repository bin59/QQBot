import assert from 'node:assert/strict';
import test from 'node:test';
import { loadConfig } from '../src/config';
import { Logger } from '../src/logger';
import { NullDatabase, type BotDatabase } from '../src/db';
import { QQBot } from '../src/bot';
import { Router } from '../src/router';
import { LocalHttpServer } from '../src/http';
import { applySettingsPatch, defaultSettings, maskApiKey, SETTINGS_KEY, SettingsStore } from '../src/settings';
import {
  FISH_DAILY_LIMIT, GACHA_COST, GACHA_DAILY_LIMIT, registerGameCommands,
} from '../src/features/games';
import type { MessageContext } from '../src/types';
import { waitPort } from './support';

const logger = new Logger('error');

/** 内存版参数表：只实现 getSetting / saveSetting。 */
function settingsDb(initial: Record<string, string> = {}): { db: BotDatabase; store: Map<string, string> } {
  const store = new Map(Object.entries(initial));
  let stamp = '2026-12-04 10:00:00';
  const db = new NullDatabase() as any;
  // 这个假库是真能落盘的，告诉 SettingsStore「改了会保留」
  db.persistent = true;
  db.getSetting = async (key: string) => (store.has(key)
    ? { value: store.get(key)!, updatedAt: stamp }
    : null);
  db.saveSetting = async (key: string, value: string) => {
    store.set(key, value);
    stamp = '2026-12-04 12:00:00';
    return stamp;
  };
  return { db: db as BotDatabase, store };
}

function context(): MessageContext {
  return {
    scene: 'group', eventId: 'e1', msgId: 'm1', targetOpenid: 'G1', userOpenid: 'U1',
    authorName: '鱼片', content: '/抽卡', rawContent: '/抽卡', timestamp: '',
    attachments: [], isBot: false, dedupeKey: 'k1', payload: {} as MessageContext['payload'],
  };
}

test('默认值：闲聊取 .env，小游戏取代码常量', () => {
  const config = loadConfig({ dryRun: true }, { ...process.env, QQBOT_CHAT_NICKNAME: '测试鱼' });
  const defaults = defaultSettings(config);
  assert.equal(defaults.chat.nickname, '测试鱼');
  assert.equal(defaults.games.gachaCost, GACHA_COST);
  assert.equal(defaults.games.gachaDailyLimit, GACHA_DAILY_LIMIT);
  assert.equal(defaults.games.fishDailyLimit, FISH_DAILY_LIMIT);
  assert.equal(defaults.ai.model, config.ai.model);
  assert.equal(defaults.ai.baseUrl, config.ai.baseUrl);
  assert.ok(defaults.chat.rules.length >= 10, '内置台词表作为默认值');
});

test('本地台词可存库并读回，非法正则/空回复整批拒绝', async () => {
  const config = loadConfig({ dryRun: true });
  const defaults = defaultSettings(config);
  const rules = [
    { name: '喵', pattern: '^喵', replies: ['汪'], enabled: true },
    { name: '停用', pattern: '喵', replies: ['不回'], enabled: false },
  ];

  const changed = applySettingsPatch(defaults, { chat: { rules } });
  assert.deepEqual(changed.errors, []);
  assert.deepEqual(changed.value.chat.rules, rules);

  const badRegex = applySettingsPatch(defaults, {
    chat: { rules: [{ name: '坏正则', pattern: '(', replies: ['回'], enabled: true }] },
  });
  assert.ok(badRegex.errors.some((text) => text.includes('正则写错了')));
  const badReplies = applySettingsPatch(defaults, {
    chat: { rules: [{ name: '空回复', pattern: '喵', replies: [], enabled: true }] },
  });
  assert.ok(badReplies.errors.some((text) => text.includes('回复要 1~20 条')));

  const { db, store: table } = settingsDb();
  const store = new SettingsStore(config);
  await store.load(db, logger);
  await store.update({ chat: { rules } });
  const reader = new SettingsStore(config);
  await reader.load(db, logger);
  assert.deepEqual(reader.get().chat.rules, rules);
  assert.equal(JSON.parse(table.get(SETTINGS_KEY)!).chat.rules.length, 2);
});

test('连续重复禁言：默认 5 次 / 300 秒，参数可改且越界拒绝', () => {
  const config = loadConfig({ dryRun: true });
  const defaults = defaultSettings(config);
  assert.deepEqual(defaults.repeat, {
    enabled: true, repeatCount: 5, keywords: [], muteSeconds: 300,
    floodTiers: [
      { minutes: 3, count: 4, muteSeconds: 60 },
      { minutes: 10, count: 6, muteSeconds: 300 },
    ],
  });

  const changed = applySettingsPatch(defaults, {
    repeat: { repeatCount: 3, keywords: '广告, 加群\n刷单，广告', muteSeconds: 600 },
  });
  assert.deepEqual(changed.errors, []);
  assert.equal(changed.value.repeat.repeatCount, 3);
  assert.deepEqual(changed.value.repeat.keywords, ['广告', '加群', '刷单']);
  assert.equal(changed.value.repeat.muteSeconds, 600);
  assert.equal(changed.value.repeat.enabled, true, '没传的开关保持原值');

  const bad = applySettingsPatch(defaults, {
    repeat: { repeatCount: 1, muteSeconds: 2592001, keywords: ['x'.repeat(51)] },
  });
  assert.ok(bad.errors.some((text) => text.includes('连续重复次数')));
  assert.ok(bad.errors.some((text) => text.includes('重复禁言秒数')));
  assert.ok(bad.errors.some((text) => text.includes('触发关键词每个最多')));
});

test('补丁只改传上来的字段，其余保持原值', () => {
  const config = loadConfig({ dryRun: true });
  const current = defaultSettings(config);
  const { value, errors } = applySettingsPatch(current, {
    chat: { nickname: '阿鱼', rate: 0.2 },
    games: { gachaCost: 25 },
  });
  assert.deepEqual(errors, []);
  assert.equal(value.chat.nickname, '阿鱼');
  assert.equal(value.chat.rate, 0.2);
  assert.equal(value.chat.cooldownMs, current.chat.cooldownMs, '没传的字段不该被覆盖');
  assert.equal(value.games.gachaCost, 25);
  assert.equal(value.games.fishDailyLimit, current.games.fishDailyLimit);
});

test('非法值整批拒绝，不会写一半', async () => {
  const config = loadConfig({ dryRun: true });
  const store = new SettingsStore(config);
  const before = store.get();
  const result = await store.update({ chat: { nickname: '  ', rate: 2 }, games: { gachaCost: 5 } });
  assert.equal(result.ok, false);
  assert.equal(result.errors.length, 2);
  assert.match(result.errors.join('；'), /名字不能为空/);
  assert.match(result.errors.join('；'), /随机接话概率/);
  // 整批失败：连合法的 gachaCost 也不该改
  assert.deepEqual(store.get(), before);
});

test('大模型参数：密钥只写不改，清空要用 clearApiKey', async () => {
  const config = loadConfig({ dryRun: true }, { ...process.env, QQBOT_AI_API_KEY: '' });
  const store = new SettingsStore(config);
  await store.update({ ai: { apiKey: 'sk-test-1234567890', model: 'deepseek-chat', timeoutMs: 5000 } });
  assert.equal(store.get().ai.apiKey, 'sk-test-1234567890');

  // 只改别的字段：密钥必须留着，地址末尾的斜杠顺手去掉
  await store.update({ ai: { baseUrl: 'https://api.example.com/v1/', maxHistory: 4 } });
  assert.equal(store.get().ai.apiKey, 'sk-test-1234567890');
  assert.equal(store.get().ai.baseUrl, 'https://api.example.com/v1');
  assert.equal(store.get().ai.maxHistory, 4);

  await store.update({ ai: { apiKey: '   ' } });
  assert.equal(store.get().ai.apiKey, 'sk-test-1234567890', '空白密钥视为不修改');

  await store.update({ ai: { clearApiKey: true } });
  assert.equal(store.get().ai.apiKey, '');
});

test('大模型非法配置整批拒绝', async () => {
  const config = loadConfig({ dryRun: true }, { ...process.env, QQBOT_AI_API_KEY: '' });
  const store = new SettingsStore(config);
  const before = store.get();
  const result = await store.update({
    ai: { baseUrl: 'api.deepseek.com', timeoutMs: 10, maxHistory: 99, enabled: true, model: '' },
  });
  assert.equal(result.ok, false);
  const text = result.errors.join('；');
  assert.match(text, /http:\/\/ 或 https:\/\//);
  assert.match(text, /AI 超时/);
  assert.match(text, /上下文轮数/);
  assert.match(text, /模型名不能为空/);
  assert.match(text, /API Key/);
  assert.deepEqual(store.get(), before);
});

test('API Key 掩码只露头尾', () => {
  assert.equal(maskApiKey(''), '');
  assert.equal(maskApiKey('short'), '****');
  assert.equal(maskApiKey('sk-1234567890abcd'), 'sk-****abcd');
});

test('保存后重启能从库里读回，最后修改时间也带回来', async () => {
  const config = loadConfig({ dryRun: true });
  const { db, store: table } = settingsDb();
  const writer = new SettingsStore(config);
  await writer.load(db, logger);
  await writer.update({ chat: { nickname: '阿鱼', cooldownMs: 5000 }, games: { gachaCost: 20, fishDailyLimit: 2 } });
  assert.ok(table.has(SETTINGS_KEY));

  const reader = new SettingsStore(config);
  await reader.load(db, logger);
  assert.equal(reader.get().chat.nickname, '阿鱼');
  assert.equal(reader.get().chat.cooldownMs, 5000);
  assert.equal(reader.get().games.gachaCost, 20);
  assert.equal(reader.get().games.fishDailyLimit, 2);
  assert.equal(reader.updatedAt, '2026-12-04 12:00:00');
  assert.equal(reader.customized, true);
});

test('库里的值非法或坏 JSON 都退回 .env 默认值，不会带着脏数据跑', async () => {
  const config = loadConfig({ dryRun: true });
  const bad = settingsDb({ [SETTINGS_KEY]: '{"chat":{"rate":9},"games":{"gachaCost":-1}}' });
  const store = new SettingsStore(config);
  await store.load(bad.db, logger);
  assert.equal(store.get().chat.rate, config.chat.rate);
  assert.equal(store.get().games.gachaCost, GACHA_COST);

  const broken = settingsDb({ [SETTINGS_KEY]: 'not-json' });
  const store2 = new SettingsStore(config);
  await store2.load(broken.db, logger);
  assert.deepEqual(store2.get(), defaultSettings(config));
});

test('恢复默认：内存与库里都回到 .env 值', async () => {
  const config = loadConfig({ dryRun: true });
  const { db, store: table } = settingsDb();
  const store = new SettingsStore(config);
  await store.load(db, logger);
  await store.update({ games: { gachaCost: 99 } });
  await store.reset();
  assert.deepEqual(store.get(), defaultSettings(config));
  const saved = JSON.parse(table.get(SETTINGS_KEY)!);
  assert.equal(saved.games.gachaCost, GACHA_COST);
});

test('网页改小游戏参数后立即生效：抽卡扣 20 分、每天 1 次', async () => {
  const config = loadConfig({ dryRun: true });
  const store = new SettingsStore(config);
  await store.update({ games: { gachaCost: 20, gachaDailyLimit: 1 } });

  let points = 100;
  let gameJson: string | null = null;
  const db: any = new NullDatabase();
  db.getGameData = async () => (gameJson === null
    ? null
    : { userOpenid: 'U1', dataJson: gameJson, updatedAt: '' });
  db.setGameData = async (_openid: string, json: string) => { gameJson = json; };
  db.insertGachaLog = async () => {};
  db.getCheckin = async (key: string) => ({
    key, name: '鱼片', last: null, streak: 0, total: 0, points, spentPoints: 0, fishPoints: 0,
  });
  db.spendCheckinPoints = async (_key: string, amount: number) => {
    if (points < amount) return false;
    points -= amount;
    return true;
  };
  const bot = {
    settings: store,
    db: db as BotDatabase,
    logger: { warn: () => {} },
    replyImage: async () => ({}),
  } as unknown as QQBot;

  const router = new Router(config, logger);
  registerGameCommands(router, db as BotDatabase);
  const command = router.list().find((item) => item.name === '抽卡')!;
  const ctx = context();
  const run = () => command.handler({ ctx, bot, args: [], rawArgs: '', reply: async () => ({}) });

  const first = String(await run());
  assert.match(first, /-20 积分，剩余 80 分 · 今日 1\/1 次/);
  const second = String(await run());
  assert.match(second, /今天的 1 次抽卡机会已经用完了/);
  assert.equal(points, 80, '次数用尽后不该再扣分');
});

test('网页接口：读取、保存、非法值 400、恢复默认', async () => {
  const env = {
    ...process.env,
    QQBOT_HTTP_PORT: '0',
    QQBOT_HTTP_TOKEN: 'test-token',
    QQBOT_AI_API_KEY: '',
  };
  const config = loadConfig({ dryRun: true }, env);
  const bot = new QQBot(config, logger);
  const { db } = settingsDb();
  bot.db = db;
  await bot.settings.load(db, logger);

  const server = new LocalHttpServer(bot, logger);
  server.start();
  const base = `http://127.0.0.1:${await waitPort(server)}`;
  const headers = { 'X-Local-Token': 'test-token', 'Content-Type': 'application/json' };

  try {
    const initial = await (await fetch(`${base}/api/settings`, { headers })).json();
    assert.equal(initial.ok, true);
    assert.equal(initial.customized, false);
    assert.equal(initial.settings.games.gachaCost, GACHA_COST);
    assert.equal(initial.settings.ai.apiKey, '', '明文密钥不该回给前端');
    assert.equal(initial.settings.ai.apiKeySet, false);

    const saved = await (await fetch(`${base}/api/settings`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        chat: { nickname: '阿鱼' },
        ai: { apiKey: 'sk-live-abcdef123456', enabled: true },
        games: { gachaCost: 30, fishDailyLimit: 8 },
      }),
    })).json();
    assert.equal(saved.ok, true);
    assert.equal(saved.settings.chat.nickname, '阿鱼');
    assert.equal(saved.settings.games.gachaCost, 30);
    assert.equal(saved.settings.ai.apiKey, '', '保存响应也不回明文');
    assert.equal(saved.settings.ai.apiKeySet, true);
    assert.equal(saved.settings.ai.apiKeyHint, 'sk-****3456');
    assert.ok(!JSON.stringify(saved).includes('sk-live-abcdef123456'), '响应里不能出现明文 Key');
    assert.equal(bot.settings.get().games.fishDailyLimit, 8, '接口写完后插件读到的应该是新值');
    assert.equal(bot.settings.get().ai.apiKey, 'sk-live-abcdef123456', '后端内存里要有真 Key 才能调模型');

    const invalid = await fetch(`${base}/api/settings`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ chat: { rate: 5 } }),
    });
    assert.equal(invalid.status, 400);
    assert.match(String((await invalid.json()).error), /随机接话概率/);
    assert.equal(bot.settings.get().chat.rate, config.chat.rate);

    const reset = await (await fetch(`${base}/api/settings/reset`, { method: 'POST', headers })).json();
    assert.equal(reset.settings.chat.nickname, config.chat.nickname);
    assert.equal(reset.settings.games.gachaCost, GACHA_COST);
    assert.equal(reset.settings.ai.apiKeySet, false, '恢复默认后 .env 里没密钥就该显示未配置');
    assert.equal(bot.settings.get().ai.apiKey, '');
  } finally {
    server.stop();
  }
});
