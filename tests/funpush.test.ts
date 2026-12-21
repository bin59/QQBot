import assert from 'node:assert/strict';
import test from 'node:test';
import { loadConfig } from '../src/config';
import { Logger } from '../src/logger';
import { Router } from '../src/router';
import type { QQBot } from '../src/bot';
import type { BotDatabase } from '../src/db';
import type { MessageContext } from '../src/types';
import { applySettingsPatch, defaultSettings, type FunDigestSettings } from '../src/settings';
import {
  FUN_DIGEST_LAST_KEY, buildFunDigest, funDigestState, pickDigestFeatures, registerFunPushCommands, runFunDigestTick,
} from '../src/features/funpush';

const logger = new Logger('error');
const config = loadConfig({ dryRun: true });

function context(content: string, patch: Partial<MessageContext> = {}): MessageContext {
  return {
    scene: 'group', eventId: 'e1', msgId: 'm1', targetOpenid: 'G1', userOpenid: 'U1',
    authorName: '鱼片', content, rawContent: content, timestamp: '',
    attachments: [], isBot: false, dedupeKey: `k-${content}`, payload: { op: 0, d: {} },
    ...patch,
  };
}

/** 假 settings：内存里存 funDigest，update 用真实的 applySettingsPatch 校验。 */
function settingsStub(initial: Partial<FunDigestSettings> = {}) {
  let value = {
    ...defaultSettings(config),
    funDigest: { enabled: false, time: '12:00', groups: [] as string[], ...initial },
  };
  return {
    get: () => value,
    async update(patch: unknown) {
      const result = applySettingsPatch(value, patch);
      if (result.errors.length) return { ok: false, errors: result.errors, value };
      value = result.value;
      return { ok: true, errors: [], value };
    },
    peek: () => value.funDigest,
  };
}

/** 假库：只实现播报要用的 getSetting / saveSetting / getGroups。 */
function pushDb() {
  const settings = new Map<string, string>();
  return {
    persistent: true,
    async getSetting(key: string) {
      return settings.has(key) ? { value: settings.get(key)!, updatedAt: '' } : null;
    },
    async saveSetting(key: string, value: string) { settings.set(key, value); return ''; },
    async getGroups() {
      return [
        { groupOpenid: 'G1', name: '秘密基地', groupCode: '' },
        { groupOpenid: 'G2', name: '南瓜国际服', groupCode: '' },
      ];
    },
    settings,
  };
}

function botStub(settings: ReturnType<typeof settingsStub>) {
  const sent: Array<{ scene: string; openid: string; message: any }> = [];
  const bot = {
    logger,
    isAdmin: () => false,
    settings,
    sendTo: async (scene: string, openid: string, message: any) => {
      sent.push({ scene, openid, message });
      return {};
    },
    reply: async () => ({}),
  } as unknown as QQBot;
  return { bot, sent };
}

const NOON = Date.parse('2026-12-19T12:30:00+08:00');
const MORNING = Date.parse('2026-12-19T09:00:00+08:00');

test('播报状态机：关 / 没选群 / 待发 / 到点 / 当天已发 / 时间格式错', () => {
  const base = { enabled: true, time: '12:00', groups: ['G1'] };
  assert.equal(funDigestState({ ...base, enabled: false }, '', NOON).status, 'disabled');
  assert.equal(funDigestState({ ...base, groups: [] }, '', NOON).status, 'no-groups');
  assert.equal(funDigestState({ ...base, time: '25:99' }, '', NOON).status, 'bad-time');

  const morning = funDigestState(base, '', MORNING);
  assert.equal(morning.status, 'waiting');
  assert.match(morning.label, /今天 12:00/);
  assert.match(morning.label, /还有 3 小时 0 分/);

  const due = funDigestState(base, '', NOON);
  assert.equal(due.status, 'due');
  assert.equal(due.date, '2026-12-19');
  assert.match(due.label, /马上发送/);

  const sent = funDigestState(base, '2026-12-19', NOON);
  assert.equal(sent.status, 'sent');
  assert.equal(sent.nextAt, '明天 12:00');

  // 新值带真实发送时刻：日期比对不受影响，label 显示真实时刻而非配置时间
  const sentWithTime = funDigestState(base, '2026-12-19 11:02:33', NOON);
  assert.equal(sentWithTime.status, 'sent');
  assert.match(sentWithTime.label, /今天 11:02 已发送/);
  assert.doesNotMatch(sentWithTime.label, /今天 12:00 已发送/);

  // 昨天发过不算今天发过
  assert.equal(funDigestState(base, '2026-12-18', NOON).status, 'due');
});

test('播报内容：每天 3 个推荐按日期轮换，同一天固定；带标题、赛马与分类按钮', () => {
  const first = pickDigestFeatures('2026-12-19');
  assert.equal(first.length, 3);
  assert.equal(new Set(first.map((f) => f.name)).size, 3);
  assert.deepEqual(pickDigestFeatures('2026-12-19').map((f) => f.name), first.map((f) => f.name));

  const digest = buildFunDigest('2026-12-19', 'https://bot.example.com/bot-card.png');
  assert.match(digest.markdown, /# 🎮 今日玩法速报 · 12-19/);
  assert.match(digest.markdown, /今日推荐/);
  assert.match(digest.markdown, /今日赛马/);
  assert.match(digest.markdown, /!\[🎃猫娘机器人 #640px #320px\]\(https:\/\/bot\.example\.com\/bot-card\.png\)/);
  assert.equal(digest.markdown.includes('![', 0), true);
  assert.doesNotMatch(buildFunDigest('2026-12-19').markdown, /!\[/, '没图时不带图片块');
  assert.match(digest.plain, /今日玩法速报/);
});

test('回归：pickDigestFeatures 步长与池大小不互素时不死循环（2026-12-21 step=5/total=10）', () => {
  // 原实现 step=5、total=10，gcd=5，只能访问 2 个下标，凑不够 3 个 → while 永不退出。
  // 这里若仍死循环，整个测试进程会挂住；能跑完即证明循环有界。
  for (const date of ['2026-12-18', '2026-12-21', '2027-01-01', '2026-02-29', '2030-12-31']) {
    const picked = pickDigestFeatures(date);
    assert.equal(picked.length, 3, `${date} 应取满 3 个`);
    assert.equal(new Set(picked.map((f) => f.name)).size, 3, `${date} 不应重复`);
  }
  // 覆盖一整年：任何一天都必须取满且不重复
  const start = Date.UTC(2026, 0, 1);
  for (let d = 0; d < 366; d += 1) {
    const date = new Date(start + d * 86400_000).toISOString().slice(0, 10);
    const picked = pickDigestFeatures(date);
    assert.equal(picked.length, 3, `${date} 应取满 3 个`);
    assert.equal(new Set(picked.map((f) => f.name)).size, 3, `${date} 不应重复`);
  }
});

test('定时 tick：到点发给每个勾选的群并记日期，同一天不重发；没到点 / 关闭 / 没群都不发', async () => {
  const db = pushDb();
  const settings = settingsStub({ enabled: true, time: '12:00', groups: ['G1', 'G2'] });
  const { bot, sent } = botStub(settings);

  assert.equal(await runFunDigestTick(bot, db as unknown as BotDatabase, logger, MORNING), 0);
  assert.equal(sent.length, 0);

  // 到点：两个群各发一条
  assert.equal(await runFunDigestTick(bot, db as unknown as BotDatabase, logger, NOON), 2);
  assert.equal(sent.length, 2);
  assert.deepEqual(sent.map((item) => item.openid), ['G1', 'G2']);
  assert.equal(sent[0]!.scene, 'group');
  assert.match(sent[0]!.message.markdown.content, /今日玩法速报/);
  assert.ok(sent[0]!.message.keyboard, '带分类按钮');
  assert.equal(db.settings.get(FUN_DIGEST_LAST_KEY), '2026-12-19 12:30:00');

  // 同一天再 tick 不重发
  assert.equal(await runFunDigestTick(bot, db as unknown as BotDatabase, logger, NOON + 60_000), 0);
  assert.equal(sent.length, 2);

  // 第二天到点再发
  const nextDay = Date.parse('2026-12-20T12:05:00+08:00');
  assert.equal(await runFunDigestTick(bot, db as unknown as BotDatabase, logger, nextDay), 2);
  assert.equal(sent.length, 4);

  // 关闭 / 没群 / 时间非法
  settings.peek().enabled = false;
  const db2 = pushDb();
  assert.equal(await runFunDigestTick(bot, db2 as unknown as BotDatabase, logger, NOON), 0);
  settings.peek().enabled = true;
  settings.peek().groups = [];
  assert.equal(await runFunDigestTick(bot, db2 as unknown as BotDatabase, logger, NOON), 0);
  settings.peek().groups = ['G1'];
  settings.peek().time = '99:99';
  assert.equal(await runFunDigestTick(bot, db2 as unknown as BotDatabase, logger, NOON), 0);
});

test('回归：全部群发送失败时不记日期，下个 tick 会重试直到成功才记', async () => {
  const db = pushDb();
  const settings = settingsStub({ enabled: true, time: '12:00', groups: ['G1', 'G2'] });
  const { bot, sent } = botStub(settings);
  // 让 sendTo 抛错，模拟机器人被移出群 / API 失败
  (bot as any).sendTo = async () => { throw new Error('mock api error'); };

  assert.equal(await runFunDigestTick(bot, db as unknown as BotDatabase, logger, NOON), 0);
  assert.equal(sent.length, 0);
  assert.equal(db.settings.get(FUN_DIGEST_LAST_KEY), undefined, '全失败不能记「今天已发」');
  // 状态仍是 due，而不是 sent
  assert.equal(funDigestState(settings.peek(), db.settings.get(FUN_DIGEST_LAST_KEY) ?? '', NOON).status, 'due');

  // 恢复发送后，同一天再 tick 能补发成功并记日期
  (bot as any).sendTo = async (scene: string, openid: string, message: any) => {
    sent.push({ scene, openid, message });
    return {};
  };
  assert.equal(await runFunDigestTick(bot, db as unknown as BotDatabase, logger, NOON + 60_000), 2);
  assert.equal(sent.length, 2);
  assert.equal(db.settings.get(FUN_DIGEST_LAST_KEY), '2026-12-19 12:31:00');
});

test('参数校验：funDigest 时间 / 群名单、guide 标题 / 介绍（空与超长拒绝）', () => {
  const start = defaultSettings(config);
  assert.equal(start.funDigest.enabled, false);
  assert.equal(start.funDigest.groups.length, 0);
  assert.equal(start.guide.title, '🎃猫娘机器人');
  assert.match(start.guide.intro, /南瓜国际服ai助手/);

  const ok = applySettingsPatch(start, {
    funDigest: { enabled: true, time: '9:05', groups: ['G1', 'G2', 'G1'] },
    guide: { title: '🎃猫娘机器人', intro: '南瓜国际服ai助手，陪你玩转群聊的猫娘助手～' },
  });
  assert.deepEqual(ok.errors, []);
  assert.equal(ok.value.funDigest.time, '09:05', '时间格式归一化');
  assert.deepEqual(ok.value.funDigest.groups, ['G1', 'G2'], '群名单去重');
  assert.equal(ok.value.funDigest.enabled, true);
  assert.equal(ok.value.guide.intro, '南瓜国际服ai助手，陪你玩转群聊的猫娘助手～');

  const badTime = applySettingsPatch(start, { funDigest: { time: '25:00' } });
  assert.ok(badTime.errors.some((error) => /HH:MM/.test(error)));
  const badTitle = applySettingsPatch(start, { guide: { title: '  ' } });
  assert.ok(badTitle.errors.some((error) => /标题不能为空/.test(error)));
  const longIntro = applySettingsPatch(start, { guide: { intro: 'x'.repeat(301) } });
  assert.ok(longIntro.errors.some((error) => /最多 300/.test(error)));
});

test('/玩法播报：开（加入本群+设时间）、状态、关（移出本群）、现在', async () => {
  const db = pushDb();
  const settings = settingsStub();
  const { bot, sent } = botStub(settings);
  const router = new Router(config, logger);
  registerFunPushCommands(router, db as unknown as BotDatabase);
  const command = router.list().find((item) => item.name === '玩法播报')!;
  assert.ok(command, '注册了 /玩法播报');
  assert.equal(command.adminOnly, true);

  const run = async (rawArgs: string, ctx = context(`/玩法播报 ${rawArgs}`)) => String(await command.handler({
    ctx, bot, args: [], rawArgs, reply: async () => ({}),
  }));

  const opened = await run('开 09:30');
  assert.match(opened, /已开启每日玩法播报/);
  assert.match(opened, /每天 09:30/);
  assert.match(opened, /秘密基地/);
  assert.equal(settings.peek().enabled, true);
  assert.equal(settings.peek().time, '09:30');
  assert.deepEqual(settings.peek().groups, ['G1']);

  // 另一个群也开 → 名单累加
  await run('开', context('/玩法播报 开', { targetOpenid: 'G2' }));
  assert.deepEqual(settings.peek().groups, ['G1', 'G2']);
  assert.equal(settings.peek().time, '09:30');

  const status = await run('');
  assert.match(status, /每天 09:30 · 发到 2 个群/);
  assert.match(status, /本群：在名单里/);

  // 现在：立刻给本群发一条
  const now = await run('现在');
  assert.match(now, /已发送今日玩法速报/);
  assert.equal(sent.length, 1);
  assert.equal(sent[0]!.openid, 'G1');
  assert.match(sent[0]!.message.markdown.content, /今日玩法速报/);

  // 重置：清掉"今天已发"记录，让定时播报能重新发
  db.settings.set(FUN_DIGEST_LAST_KEY, '2026-12-19 09:30:00');
  const reset = await run('重置');
  assert.match(reset, /已清除今天的发送记录/);
  assert.equal(db.settings.get(FUN_DIGEST_LAST_KEY), '');

  // 关：移出本群；最后一个关掉后自动关闭开关
  const closed = await run('关');
  assert.match(closed, /已把本群移出播报名单/);
  assert.deepEqual(settings.peek().groups, ['G2']);
  assert.equal(settings.peek().enabled, true);
  await run('关', context('/玩法播报 关', { targetOpenid: 'G2' }));
  assert.deepEqual(settings.peek().groups, []);
  assert.equal(settings.peek().enabled, false);

  // 私聊里不能开
  const c2c = await run('开', context('/玩法播报 开', { scene: 'c2c', targetOpenid: 'U1' }));
  assert.match(c2c, /只能发到群里/);
  // 时间格式错
  assert.match(await run('开 99:99'), /时间格式不对/);
});