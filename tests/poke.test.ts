import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEFAULT_POKE_SETTINGS, PokeResponder, activePokeLines, normalizePokeSettings,
  pickPokeLine, pickPokeStreakText, pokeLines, pokeStats, renderPokeText,
} from '../src/poke';
import { POKE_BUILTIN_LINES, POKE_CATEGORIES, POKE_STREAK_LINES } from '../src/poke-corpus';
import { Router } from '../src/router';
import { createPokePlugin, registerPokeCommands } from '../src/features/poke';
import { createMcBridgePlugin } from '../src/features/mcbridge';
import { DEFAULT_POKE_SETTINGS, normalizePokeSettings } from '../src/poke';

test('内置语料规模与分类：334 条常规 + 20 条连戳彩蛋，12 个分类', () => {
  assert.equal(POKE_BUILTIN_LINES.length, 334);
  assert.equal(POKE_STREAK_LINES.length, 20);
  assert.equal(POKE_CATEGORIES.length, 12);
  const ids = new Set(POKE_BUILTIN_LINES.map((line) => line.id));
  const texts = new Set(POKE_BUILTIN_LINES.map((line) => line.text));
  assert.equal(ids.size, POKE_BUILTIN_LINES.length, '编号不重复');
  assert.equal(texts.size, POKE_BUILTIN_LINES.length, '文案不重复');
  assert.ok(POKE_BUILTIN_LINES.every((line) => POKE_CATEGORIES.some((cat) => cat.key === line.category)));
});

test('占位符与权重去重抽取', () => {
  assert.equal(renderPokeText('{name} 戳了我 {count} 下', { name: '小华', count: 3 }), '小华 戳了我 3 下');
  assert.equal(renderPokeText('{name} 你好', {}), '群友 你好');
  const lines = activePokeLines(DEFAULT_POKE_SETTINGS);
  let n = 0;
  const picked = pickPokeLine(lines, { random: () => { n += 0.01; return n; }, recentTexts: [lines[0]!.text] });
  assert.ok(picked && picked.id !== lines[0]!.id, '避开最近发过的那一句');
  assert.equal(pickPokeLine([], {}), null);
});

test('分类停用 / 自定义 / 屏蔽 / 稀有彩蛋开关', () => {
  const settings = normalizePokeSettings({
    disabledCategories: ['mc'],
    customLines: ['{name} 的专属彩蛋'],
    blockedLines: [POKE_BUILTIN_LINES[0]!.text],
  });
  const all = pokeLines(settings);
  assert.ok(all.every((line) => line.category !== 'mc'));
  assert.equal(all.filter((line) => line.category === 'custom').length, 1);
  assert.equal(all.filter((line) => line.blocked).length, 1);
  assert.ok(!activePokeLines(settings).some((line) => line.text === POKE_BUILTIN_LINES[0]!.text));

  const withoutRare = activePokeLines(normalizePokeSettings({ rareEnabled: false }));
  assert.ok(!withoutRare.some((line) => line.category === 'rare'));
  const stats = pokeStats(settings);
  assert.equal(stats.custom, 1);
  assert.equal(stats.blocked, 1);
  assert.equal(stats.byCategory.length, 12);
});

test('连戳递进彩蛋命中精确档位与通用句', () => {
  assert.equal(pickPokeStreakText(1, { random: () => 0 }), null);
  const fifth = pickPokeStreakText(5, { random: () => 0 });
  assert.ok(fifth && fifth.includes('记仇'));
  const tenth = pickPokeStreakText(10, { random: () => 0, name: '阿鱼' });
  assert.ok(tenth && tenth.includes('十连戳'));
  const generic = pickPokeStreakText(77, { random: () => 0, name: '阿鱼' });
  assert.ok(generic && generic.length > 0);
  assert.equal(renderPokeText('连戳第 {count} 下，{name} 太闲啦', { name: '阿鱼', count: 77 }), '连戳第 77 下，阿鱼 太闲啦');
});

test('状态机：冷却、连戳窗口、群限流、生效群、force', () => {
  const responder = new PokeResponder({
    ...DEFAULT_POKE_SETTINGS,
    cooldownSec: 5,
    streakWindowSec: 30,
    groupRateLimit: 2,
    groups: ['G1'],
  }, () => 1000);
  const first = responder.react({ userOpenid: 'U1', groupOpenid: 'G1', name: '小华', now: 1000 });
  assert.equal(first.ok, true);
  assert.equal(first.streak, 1);
  assert.equal(responder.react({ userOpenid: 'U1', groupOpenid: 'G1', now: 2000 }).reason, 'cooldown');
  const second = responder.react({ userOpenid: 'U1', groupOpenid: 'G1', name: '小华', now: 6000, force: true });
  assert.equal(second.ok, true);
  assert.equal(second.streak, 2);
  // 每群 60 秒最多 2 条（first + second）
  assert.equal(responder.react({ userOpenid: 'U2', groupOpenid: 'G1', name: '阿鱼', now: 7000 }).reason, 'rate');
  // 不在生效群的静默
  assert.equal(responder.react({ userOpenid: 'U3', groupOpenid: 'G2', name: '南瓜', now: 7000, force: true }).reason, 'group');
  // 关闭时静默
  responder.setSettings({ ...DEFAULT_POKE_SETTINGS, enabled: false, groups: [] });
  assert.equal(responder.react({ userOpenid: 'U1', groupOpenid: 'G1', now: 10_000, force: true }).reason, 'disabled');
});

test('预览不触发状态变化，停用全部分类时给出空池提示', () => {
  const responder = new PokeResponder(DEFAULT_POKE_SETTINGS, () => 1000);
  const preview = responder.preview({ name: '小华', count: 3 });
  assert.equal(preview.ok, true);
  assert.match(preview.text, /小华|三连|戳/);
  assert.equal(responder.react({ userOpenid: 'U1', name: '小华', now: 1000 }).streak, 1);

  const empty = new PokeResponder({ ...DEFAULT_POKE_SETTINGS, disabledCategories: POKE_CATEGORIES.map((c) => c.key) });
  assert.equal(empty.preview().reason, 'empty');
});

test('命令与插件：/戳一戳 与官方 nudge 事件都能抽回应，且只回戳自己的', async () => {
  const router = new Router();
  registerPokeCommands(router);
  const cmd = router.list().find((item) => item.name === '戳一戳');
  assert.ok(cmd);
  assert.ok(cmd.aliases.includes('戳戳') && cmd.aliases.includes('poke'));

  const sent: string[] = [];
  const settings = { get: () => ({ poke: DEFAULT_POKE_SETTINGS }), update: async () => ({ ok: true, errors: [], value: {} }) };
  const bot: any = {
    settings,
    isAdmin: () => false,
    logger: { warn: () => {} },
    reply: async (_ctx: any, text: string) => { sent.push(text); return { ok: true }; },
  };
  const ctx: any = {
    scene: 'group', targetOpenid: 'G1', userOpenid: 'U1', authorName: '小华',
    payload: { d: { message_type: 104, nudge: { from: { member_openid: 'U1', member_nickname: '小华' }, to: { is_you: true, bot: true } } } },
    nudge: { from: { member_openid: 'U1', member_nickname: '小华' }, to: { is_you: true, bot: true } },
  };
  const plugin = createPokePlugin();
  assert.equal(await plugin.onMessage!(ctx, bot), true);
  assert.equal(sent.length, 1);
  assert.ok(sent[0]!.length > 0);

  // 戳别人的事件不回应，但吃掉消息避免闲聊抢答
  const otherCtx = { ...ctx, payload: { d: { message_type: 104, nudge: { to: { is_you: false, bot: false } } } }, nudge: undefined };
  assert.equal(await plugin.onMessage!(otherCtx, bot), true);
  assert.equal(sent.length, 1);

  // 普通消息不接管
  assert.equal(await plugin.onMessage!({ ...ctx, payload: { d: { message_type: 0 } } }, bot), false);

  // 命令：状态 / 测试 / 随机
  const status = await cmd.handler({ ctx, bot, rawArgs: '状态' } as any);
  assert.ok(String(status).includes('戳一戳'));
  assert.ok(String(status).includes('334'));
  const test = await cmd.handler({ ctx, bot, rawArgs: '测试' } as any);
  assert.ok(String(test).includes('测试模式'));
  const cooldown = await cmd.handler({ ctx, bot, rawArgs: '' } as any);
  assert.ok(String(cooldown).includes('刚回过你啦'));
});

test('真实 nudge 不被群服互通误判成 .前缀群指令（基岩昵称 .Dsy2333520）', async () => {
  const data = {
    message_type: 104,
    content: '.Dsy2333520戳了戳你',
    nudge: {
      from: { member_openid: 'U1', member_nickname: '.Dsy2333520' },
      to: { is_you: true, bot: true },
      action: '戳一戳',
    },
  };
  const ctx: any = {
    scene: 'group', targetOpenid: 'G9', userOpenid: 'U9', authorName: '.Dsy2333520',
    content: data.content, rawContent: data.content,
    payload: { d: data }, nudge: data.nudge,
  };
  const sent: string[] = [];
  const logger: any = { warn() {}, info() {}, debug() {}, error() {} };
  const bot: any = {
    settings: {
      get: () => ({
        poke: DEFAULT_POKE_SETTINGS,
        mcBridge: {
          servers: [{ id: 'S1', name: '无规则', groupOpenid: 'G9', enabled: true, mcCommandsEnabled: true, mcCommandPrefix: '.' }],
        },
      }),
    },
    isAdmin: () => false,
    logger,
    reply: async (_c: any, text: string) => { sent.push(text); return { ok: true }; },
  };
  const hub: any = {
    setEventHandler() {},
    runCommand() { throw new Error('nudge 不应触发 MC 指令'); },
  };
  // 即使插件顺序反了，群服互通也必须显式跳过 nudge
  const mc = createMcBridgePlugin(hub, {} as any, logger);
  mc.setup?.(bot);
  assert.equal(await mc.onMessage!(ctx, bot), false);
  const poke = createPokePlugin();
  assert.equal(await poke.onMessage!(ctx, bot), true);
  assert.equal(sent.length, 1);
  assert.ok(!sent[0]!.includes('没有自定义指令'));
});
