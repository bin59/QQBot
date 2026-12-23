import assert from 'node:assert/strict';
import test from 'node:test';
import { loadConfig } from '../src/config';
import { Logger } from '../src/logger';
import { Router } from '../src/router';
import { QQBot } from '../src/bot';
import { LocalHttpServer } from '../src/http';
import { applySettingsPatch, defaultSettings, type WelcomeSettings } from '../src/settings';
import type { MessageContext } from '../src/types';
import {
  DEFAULT_WELCOME_GREETING, DEFAULT_WELCOME_IMAGE, DEFAULT_WELCOME_NOTES, DEFAULT_WELCOME_TITLE,
  buildWelcomeButtons, buildWelcomeMarkdown, buildWelcomePlain, pickWelcomeName, resolveWelcomeImage,
  welcomeActiveFor,
} from '../src/welcome';
import {
  buildMemberWelcome, createWelcomePlugin, registerWelcomeCommands, sendMemberWelcome, welcomeImageUrl,
} from '../src/features/welcome';
import { waitPort } from './support';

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

/** 假 settings：内存里存 welcome，update 走真实的 applySettingsPatch 校验。 */
function settingsStub(initial: Partial<WelcomeSettings> = {}) {
  let value = defaultSettings(config);
  value = { ...value, welcome: { ...value.welcome, ...initial } };
  return {
    get: () => value,
    async update(patch: unknown) {
      const result = applySettingsPatch(value, patch);
      if (result.errors.length) return { ok: false, errors: result.errors, value };
      value = result.value;
      return { ok: true, errors: [], value };
    },
    peek: () => value.welcome,
  };
}

function botStub(settings: ReturnType<typeof settingsStub>, opts: { failMarkdown?: boolean; failPlainButtons?: boolean; allowed?: string[] } = {}) {
  const sent: Array<{ scene: string; openid: string; message: any }> = [];
  const bot = {
    config: { ...config, allowedGroups: new Set(opts.allowed ?? []) },
    settings,
    sendTo: async (scene: string, openid: string, message: any) => {
      if (opts.failMarkdown && message.msg_type === 2) throw new Error('markdown 不可用');
      if (opts.failPlainButtons && message.msg_type === 0 && message.keyboard) throw new Error('keyboard 不可用');
      sent.push({ scene, openid, message });
      return {};
    },
    reply: async () => ({}),
  };
  return { bot: bot as unknown as QQBot, raw: bot, sent };
}

/** 假库：只实现欢迎/后台会用到的方法。 */
function welcomeDb(opts: { mediaBase?: string; members?: Record<string, string> } = {}) {
  const settingsMap = new Map<string, string>();
  if (opts.mediaBase) settingsMap.set('media_base', opts.mediaBase);
  const members = opts.members ?? { U9: '新来的鱼' };
  const db = {
    persistent: true,
    async getSetting(key: string) {
      return settingsMap.has(key) ? { value: settingsMap.get(key)!, updatedAt: '' } : null;
    },
    async getMember(openid: string) {
      return members[openid] ? { openid, name: members[openid], groupName: members[openid], c2cName: '' } : null;
    },
    async getGroups() {
      return [
        { groupOpenid: 'G1', name: '秘密基地', groupCode: '', memberCount: 12 },
        { groupOpenid: 'G2', name: '南瓜国际服', groupCode: '', memberCount: 30 },
      ];
    },
    async queryEvents(query: { eventType?: string; from?: string; limit?: number } = {}) {
      // 「今天入群」按东八区当天算：第一条用当天日期，不然过了这天测试会失准
      const today = new Date(Date.now() + 8 * 3600_000).toISOString().slice(0, 10);
      const rows = [
        {
          id: 2, eventType: 'GROUP_MEMBER_ADD', scene: 'group', groupOpenid: 'G1', userOpenid: 'U9',
          summary: '新来的鱼 加入群聊', rawJson: JSON.stringify({ group_openid: 'G1', member_openid: 'U9', nickname: '新来的鱼' }),
          receivedAt: `${today} 15:22:03`,
        },
        {
          id: 1, eventType: 'GROUP_MEMBER_ADD', scene: 'group', groupOpenid: 'G2', userOpenid: 'U10',
          summary: '小南瓜 加入群聊', rawJson: JSON.stringify({ group_openid: 'G2', member_openid: 'U10', nickname: '小南瓜' }),
          receivedAt: '2026-12-19 09:00:00',
        },
      ];
      const filtered = query.from ? rows.filter((row) => row.receivedAt >= query.from!) : rows;
      return { total: filtered.length, rows: filtered.slice(0, query.limit ?? 50) };
    },
    settingsMap,
  };
  return db as any;
}

function joinEvent(groupOpenid = 'G1', memberOpenid = 'U9', nickname = '新来的鱼') {
  return { op: 0, t: 'GROUP_MEMBER_ADD', id: 'evt-1', d: { group_openid: groupOpenid, member_openid: memberOpenid, nickname } };
}

// ---------------------------------------------------------------------------
// 纯规则
// ---------------------------------------------------------------------------

test('欢迎卡 Markdown / 纯文本：标题、@新人、提示行、配图、入群时间与引导语', () => {
  const input = {
    name: '新来的鱼', openid: 'U9', time: '2026-12-20 15:22', groupName: '秘密基地',
    imageUrl: 'https://bot.example.com/welcome-card.png', config: {},
  };
  const markdown = buildWelcomeMarkdown(input);
  assert.match(markdown, /^# 🎉 欢迎入群$/m);
  assert.match(markdown, /<qqbot-at-user id="U9" \/> 欢迎加入本群～/);
  assert.ok(markdown.includes('🎉 欢迎加入本群'));
  assert.ok(markdown.includes('💬 请遵守本群规则，玩得开心～'));
  assert.ok(markdown.includes('![🎉 欢迎入群 #640px #320px](https://bot.example.com/welcome-card.png)'));
  assert.ok(markdown.includes('🕒 2026-12-20 15:22 入群'));
  assert.ok(markdown.includes('`/玩法`'));

  const plain = buildWelcomePlain(input);
  assert.ok(plain.startsWith('🎉 欢迎入群'));
  assert.ok(plain.includes('@新来的鱼 欢迎加入本群～'), '纯文本没有 @ 标签，退回 @昵称');
  assert.ok(plain.includes('🎉 欢迎加入本群'));
  assert.ok(plain.includes('🕒 2026-12-20 15:22 入群'));
  assert.ok(!plain.includes('qqbot-at-user'));

  // 没图（媒体基址没配 / 配图留空）就不带图片块
  const noImage = buildWelcomeMarkdown({ ...input, imageUrl: '' });
  assert.ok(!noImage.includes('!['));
  // 没 openid（测试/示例）时 {at} 也是 @昵称
  const noOpenid = buildWelcomeMarkdown({ ...input, openid: undefined });
  assert.ok(noOpenid.includes('@新来的鱼 欢迎加入本群～'));

  // 自定义文案 + 占位符
  const custom = buildWelcomeMarkdown({
    ...input,
    config: { title: '欢迎新人', greeting: '{name} 来到 {group}（{time}）', notes: '第一条\n第二条', image: '' },
  });
  assert.match(custom, /^# 欢迎新人$/m);
  assert.ok(custom.includes('新来的鱼 来到 秘密基地（2026-12-20 15:22）'));
  assert.ok(custom.includes('第一条'));
  assert.ok(custom.includes('第二条'));
  // notes 留空 = 不写提示行
  const noNotes = buildWelcomeMarkdown({ ...input, config: { notes: '' } });
  assert.ok(!noNotes.includes('请遵守本群规则'));
});

test('欢迎卡按钮：第一行菜单 / 今日运势 / 猫咪指南，第二行关闭入群提示；可整体关闭', () => {
  const rows = buildWelcomeButtons();
  assert.equal(rows.length, 2);
  assert.equal(rows[0]!.length, 3);
  assert.deepEqual(rows[0]!.map((b) => b.label), ['菜单', '今日运势', '猫咪指南']);
  assert.deepEqual(rows[0]!.map((b) => b.data), ['/menu', '/运势', '/玩法']);
  assert.ok(rows[0]!.every((b) => b.actionType === 2), '都是指令按钮（点一下自动发命令）');
  assert.deepEqual(rows[1]!.map((b) => b.label), ['关闭提示']);
  assert.equal(rows[1]![0]!.data, '/入群欢迎 关');
  // 按钮 id 唯一
  const ids = rows.flat().map((b) => b.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.deepEqual(buildWelcomeButtons({ buttons: false }), []);
});

test('生效范围：总开关、开启群名单、机器人群白名单；配图解析与默认配置', () => {
  const on = { enabled: true, groups: [] as string[] };
  assert.equal(welcomeActiveFor(on, 'G1'), true, '名单空 = 所有群');
  assert.equal(welcomeActiveFor({ ...on, enabled: false }, 'G1'), false);
  assert.equal(welcomeActiveFor(on, ''), false);
  assert.equal(welcomeActiveFor({ enabled: true, groups: ['G2'] }, 'G1'), false);
  assert.equal(welcomeActiveFor({ enabled: true, groups: ['G2'] }, 'G2'), true);
  assert.equal(welcomeActiveFor(on, 'G9', new Set(['G1'])), false, '机器人自己的群白名单也要遵守');
  assert.equal(welcomeActiveFor(on, 'G1', new Set(['G1'])), true);
  assert.equal(welcomeActiveFor(undefined, 'G1'), false);

  assert.equal(resolveWelcomeImage('', 'https://x.example.com'), '');
  assert.equal(resolveWelcomeImage('/welcome-card.png', 'https://x.example.com/'), 'https://x.example.com/welcome-card.png');
  assert.equal(resolveWelcomeImage('welcome-card.png', 'https://x.example.com'), 'https://x.example.com/welcome-card.png');
  assert.equal(resolveWelcomeImage('https://cdn.example.com/a.png', 'https://x.example.com'), 'https://cdn.example.com/a.png');
  assert.equal(resolveWelcomeImage('/welcome-card.png', ''), '', '没配媒体基址 → 空（不发图，不出裂图）');

  assert.equal(pickWelcomeName('  ', null, '鱼片'), '鱼片');
  assert.equal(pickWelcomeName('', undefined), '新朋友');

  const start = defaultSettings(config);
  assert.equal(start.welcome.enabled, true, '默认开启');
  assert.equal(start.welcome.title, DEFAULT_WELCOME_TITLE);
  assert.equal(start.welcome.greeting, DEFAULT_WELCOME_GREETING);
  assert.equal(start.welcome.notes, DEFAULT_WELCOME_NOTES);
  assert.equal(start.welcome.image, DEFAULT_WELCOME_IMAGE);
  assert.equal(start.welcome.buttons, true);
  assert.deepEqual(start.welcome.groups, []);
});

test('参数校验：welcome 标题 / 欢迎语 / 提示 / 配图 / 群名单 / 开关', () => {
  const start = defaultSettings(config);
  const ok = applySettingsPatch(start, {
    welcome: { enabled: true, title: '欢迎新人', greeting: '{name} 好～', notes: '', image: '/welcome-card.png', buttons: false, groups: ['G1', 'G2', 'G1'] },
  });
  assert.deepEqual(ok.errors, []);
  assert.equal(ok.value.welcome.title, '欢迎新人');
  assert.equal(ok.value.welcome.notes, '');
  assert.equal(ok.value.welcome.buttons, false);
  assert.deepEqual(ok.value.welcome.groups, ['G1', 'G2'], '群名单去重');
  // 只改一个字段，其它保持
  const partial = applySettingsPatch(ok.value, { welcome: { title: '再改一下' } });
  assert.equal(partial.value.welcome.title, '再改一下');
  assert.equal(partial.value.welcome.greeting, '{name} 好～');
  assert.equal(partial.value.welcome.buttons, false);
  // 清空配图 = 不发图
  const cleared = applySettingsPatch(ok.value, { welcome: { image: '' } });
  assert.equal(cleared.errors.length, 0);
  assert.equal(cleared.value.welcome.image, '');

  assert.ok(applySettingsPatch(start, { welcome: { title: '  ' } }).errors.some((e) => /标题不能为空/.test(e)));
  assert.ok(applySettingsPatch(start, { welcome: { title: 'x'.repeat(41) } }).errors.some((e) => /最多 40/.test(e)));
  assert.ok(applySettingsPatch(start, { welcome: { greeting: 'x'.repeat(201) } }).errors.some((e) => /最多 200/.test(e)));
  assert.ok(applySettingsPatch(start, { welcome: { notes: 'x'.repeat(401) } }).errors.some((e) => /最多 400/.test(e)));
  assert.ok(applySettingsPatch(start, { welcome: { image: 'ftp://a/b.png' } }).errors.some((e) => /配图/.test(e)));
  assert.ok(applySettingsPatch(start, { welcome: { image: 'https://a.example.com/a b.png' } }).errors.some((e) => /空格/.test(e)));
  // 旧配置没有 welcome 段：默认全开、文案默认值
  const legacy = applySettingsPatch(start, {});
  assert.equal(legacy.value.welcome.enabled, true);
  assert.equal(legacy.value.welcome.title, DEFAULT_WELCOME_TITLE);
});

// ---------------------------------------------------------------------------
// 插件：GROUP_MEMBER_ADD → 发欢迎卡
// ---------------------------------------------------------------------------

test('插件：新人进群发 Markdown 欢迎卡 + 按钮，60 秒内同人同群不重发；退群事件不管', async () => {
  const db = welcomeDb({ mediaBase: 'https://bot.example.com' });
  const settings = settingsStub();
  const { bot, sent } = botStub(settings);
  const plugin = createWelcomePlugin(db, logger);

  await plugin.onEvent!(joinEvent('G1', 'U9', '新来的鱼') as any, bot);
  assert.equal(sent.length, 1);
  assert.equal(sent[0]!.scene, 'group');
  assert.equal(sent[0]!.openid, 'G1');
  const message = sent[0]!.message;
  assert.equal(message.msg_type, 2, 'Markdown 消息');
  assert.match(message.markdown.content, /^# 🎉 欢迎入群$/m);
  assert.ok(message.markdown.content.includes('<qqbot-at-user id="U9" /> 欢迎加入本群～'));
  assert.ok(message.markdown.content.includes('![🎉 欢迎入群 #640px #320px](https://bot.example.com/welcome-card.png)'));
  assert.ok(message.markdown.content.includes('🕒 '), '带入群时间');
  assert.ok(message.keyboard, '带按钮');
  assert.equal(message.keyboard.content.rows.length, 2);
  assert.deepEqual(message.keyboard.content.rows[0].buttons.map((b: any) => b.render_data.label), ['菜单', '今日运势', '猫咪指南']);
  assert.deepEqual(message.keyboard.content.rows[1].buttons.map((b: any) => b.render_data.label), ['关闭提示']);
  assert.equal(message.keyboard.content.rows[0].buttons[0].action.data, '/menu');

  // 60 秒内重投同一事件 → 不重发
  await plugin.onEvent!(joinEvent('G1', 'U9', '新来的鱼') as any, bot);
  assert.equal(sent.length, 1);

  // 退群 / 别的群事件都不算
  await plugin.onEvent!({ op: 0, t: 'GROUP_MEMBER_REMOVE', d: { group_openid: 'G1', member_openid: 'U1' } } as any, bot);
  assert.equal(sent.length, 1);

  // 换个人进群 → 照常发（Markdown 里用 <qqbot-at-user> 真 @ 新人）
  await plugin.onEvent!(joinEvent('G1', 'U10', '小南瓜') as any, bot);
  assert.equal(sent.length, 2);
  assert.ok(sent[1]!.message.markdown.content.includes('<qqbot-at-user id="U10" /> 欢迎加入本群～'));

  // 事件没带名字 → 回档案查（U9 → 新来的鱼）：纯文本降级里能看到名字，纯文本没 @ 标签
  const lookup = await buildMemberWelcome(db, { groupOpenid: 'G2', memberOpenid: 'U9', name: '' });
  assert.equal(lookup.name, '新来的鱼');
  assert.ok(lookup.plain.includes('@新来的鱼 欢迎加入本群～'));
  // 档案里也查不到 → 「新朋友」
  const unknown = await buildMemberWelcome(db, { groupOpenid: 'G2', memberOpenid: 'UNKNOWN' });
  assert.equal(unknown.name, '新朋友');
});

test('插件：关掉 / 不在白名单 / 机器人自己群白名单不含它 → 不发；配图没媒体基址就不带图；按钮可关', async () => {
  const db = welcomeDb(); // 没配 media_base
  const settings = settingsStub();
  const plugin = createWelcomePlugin(db, logger);

  // 总开关关
  const off = botStub(settingsStub({ enabled: false }));
  await createWelcomePlugin(db, logger).onEvent!(joinEvent() as any, off.bot);
  assert.equal(off.sent.length, 0);

  // 开启群名单不含本群
  const whitelist = botStub(settingsStub({ groups: ['G2'] }));
  const wlPlugin = createWelcomePlugin(db, logger);
  await wlPlugin.onEvent!(joinEvent('G1', 'U1') as any, whitelist.bot);
  assert.equal(whitelist.sent.length, 0);
  await wlPlugin.onEvent!(joinEvent('G2', 'U1') as any, whitelist.bot);
  assert.equal(whitelist.sent.length, 1, '名单里的群照常发');

  // 机器人只有白名单里的群才处理
  const allowed = botStub(settings, { allowed: ['G2'] });
  const allowedPlugin = createWelcomePlugin(db, logger);
  await allowedPlugin.onEvent!(joinEvent('G1', 'U2') as any, allowed.bot);
  assert.equal(allowed.sent.length, 0);
  await allowedPlugin.onEvent!(joinEvent('G2', 'U2') as any, allowed.bot);
  assert.equal(allowed.sent.length, 1);

  // 没媒体基址 → 仍然发，但内容里不带图片块
  assert.ok(!allowed.sent[0]!.message.markdown.content.includes('!['));

  // 按钮关掉 → 消息没有 keyboard
  const noButtons = botStub(settingsStub({ buttons: false }));
  await createWelcomePlugin(db, logger).onEvent!(joinEvent('G2', 'U7', '无按钮') as any, noButtons.bot);
  assert.equal(noButtons.sent.length, 1);
  assert.equal(noButtons.sent[0]!.message.keyboard, undefined);
  assert.equal(noButtons.sent[0]!.message.msg_type, 2);
});

test('发送降级：Markdown 不可用 → 纯文本 + 按钮 → 连按钮也不可用 → 只剩纯文本', async () => {
  const db = welcomeDb();
  const settings = settingsStub();

  const mdFail = botStub(settings, { failMarkdown: true });
  const first = await sendMemberWelcome(mdFail.bot, db, { groupOpenid: 'G1', memberOpenid: 'U9' });
  assert.equal(first.mode, 'plain');
  assert.equal(mdFail.sent.length, 1);
  assert.equal(mdFail.sent[0]!.message.msg_type, 0);
  assert.ok(mdFail.sent[0]!.message.keyboard, '纯文本仍带按钮');
  assert.ok(mdFail.sent[0]!.message.content.includes('@新来的鱼 欢迎加入本群～'));

  const bothFail = botStub(settings, { failMarkdown: true, failPlainButtons: true });
  const second = await sendMemberWelcome(bothFail.bot, db, { groupOpenid: 'G1', memberOpenid: 'U9' });
  assert.equal(second.mode, 'plain');
  assert.equal(bothFail.sent.length, 1);
  assert.equal(bothFail.sent[0]!.message.keyboard, undefined);
  assert.equal(bothFail.sent[0]!.message.msg_type, 0);
});

// ---------------------------------------------------------------------------
// /入群欢迎 命令
// ---------------------------------------------------------------------------

test('/入群欢迎：状态、关（把「所有群」改成指定群）、开、测试、私聊提示', async () => {
  const db = welcomeDb({ mediaBase: 'https://bot.example.com' });
  const settings = settingsStub();
  const { bot, sent } = botStub(settings);
  const router = new Router(config, logger);
  registerWelcomeCommands(router, db);
  const command = router.list().find((item) => item.name === '入群欢迎')!;
  assert.ok(command, '注册了 /入群欢迎');
  assert.equal(command.adminOnly, true);

  const run = async (rawArgs: string, ctx = context(`/入群欢迎 ${rawArgs}`)) => String(await command.handler({
    ctx, bot, args: [], rawArgs, reply: async () => ({}),
  }));

  const status = await run('');
  assert.match(status, /新人入群欢迎：已开启/);
  assert.match(status, /本群：会发（开启范围：所有群）/);
  assert.match(status, /标题：🎉 欢迎入群/);
  assert.match(status, /按钮：带/);

  // 关：原本所有群 → 变成「指定群」（G2）
  const closed = await run('关');
  assert.match(closed, /已关闭本群的新人欢迎/);
  assert.deepEqual(settings.peek().groups, ['G2']);
  assert.equal(welcomeActiveFor(settings.peek(), 'G1'), false);
  assert.equal(welcomeActiveFor(settings.peek(), 'G2'), true);
  // 已关的群再关：提示本来就关着
  assert.match(await run('关'), /本来就不会发/);

  // 开：把 G1 加回名单
  const opened = await run('开');
  assert.match(opened, /已开启本群的新人欢迎/);
  assert.deepEqual(settings.peek().groups.sort(), ['G1', 'G2']);

  // 总开关关着时「开」也能重新打开
  await settings.update({ welcome: { enabled: false } });
  await run('开');
  assert.equal(settings.peek().enabled, true);

  // 测试：立刻给本群发一张示例欢迎卡（@ 自己）
  const testOut = await run('测试');
  assert.match(testOut, /已发一张示例欢迎卡/);
  assert.equal(sent.length, 1);
  assert.equal(sent[0]!.openid, 'G1');
  assert.ok(sent[0]!.message.markdown.content.includes('<qqbot-at-user id="U1" /> 欢迎加入本群～'));

  // 私聊里不能开/关/测试
  assert.match(await run('开', context('/入群欢迎 开', { scene: 'c2c', targetOpenid: 'U1' })), /请在要开启的那个群里/);
  assert.match(await run('关', context('/入群欢迎 关', { scene: 'c2c', targetOpenid: 'U1' })), /请在要关闭的那个群里/);
  assert.match(await run('测试', context('/入群欢迎 测试', { scene: 'c2c', targetOpenid: 'U1' })), /要发到群里/);
  // 看不懂的参数 → 给用法
  assert.match(await run('??'), /用法/);
});

// ---------------------------------------------------------------------------
// 后台接口
// ---------------------------------------------------------------------------

async function withServer(db: any, settings: ReturnType<typeof settingsStub>, run: (base: string, headers: Record<string, string>, sent: any[], bot: QQBot) => Promise<void>) {
  const env = { ...process.env, QQBOT_HTTP_PORT: '0', QQBOT_HTTP_TOKEN: 'welcome-token', QQBOT_DB_ENABLED: 'false' };
  const cfg = loadConfig({ dryRun: true }, env);
  const bot = new QQBot(cfg, logger);
  bot.logger = logger;
  bot.db = db;
  const sent: any[] = [];
  (bot as any).sendTo = async (scene: string, openid: string, message: any) => {
    sent.push({ scene, openid, message });
    return {};
  };
  (bot.settings as any).get = () => settings.get();
  const server = new LocalHttpServer(bot, logger);
  server.start();
  const base = `http://127.0.0.1:${await waitPort(server)}`;
  try {
    await run(base, { 'X-Local-Token': 'welcome-token', 'Content-Type': 'application/json' }, sent, bot);
  } finally {
    server.stop();
  }
}

test('接口：欢迎概览 —— 配置、开启群状态、预览、今日/累计入群与最近入群', async () => {
  const db = welcomeDb({ mediaBase: 'https://bot.example.com' });
  const settings = settingsStub({ groups: ['G1'] });
  await withServer(db, settings, async (base, headers) => {
    const data = await (await fetch(`${base}/api/welcome/overview`, { headers })).json();
    assert.equal(data.ok, true);
    assert.equal(data.settings.enabled, true);
    assert.equal(data.settings.groups[0], 'G1');
    assert.deepEqual(data.groups.map((g: any) => [g.groupOpenid, g.active]), [['G1', true], ['G2', false]]);
    assert.equal(data.stats.scopeAll, false);
    assert.equal(data.stats.groups, 2);
    assert.equal(data.stats.activeGroups, 1);
    assert.equal(data.stats.todayJoins, 1, '今天 1 人入群');
    assert.equal(data.stats.totalJoins, 2);
    assert.equal(data.recent.length, 2);
    assert.equal(data.recent[0].name, '新来的鱼');
    assert.equal(data.recent[0].groupName, '秘密基地');
    assert.equal(data.stats.todayJoins <= data.stats.totalJoins, true);
    // 预览（默认文案 + 媒体基址拼好的配图）
    assert.match(data.preview.markdown, /^# 🎉 欢迎入群$/m);
    assert.ok(data.preview.markdown.includes('https://bot.example.com/welcome-card.png'));
    assert.ok(data.preview.markdown.includes('@新来的鱼 欢迎加入本群～'));
    assert.equal(data.preview.buttons, 2, '两行按钮');
    assert.equal(data.preview.imageNeedsBase, false);
  });
});

test('接口：预览（按请求体改文案不保存）、测试发送到指定群、未启数据库 503', async () => {
  const db = welcomeDb({ mediaBase: 'https://bot.example.com' });
  const settings = settingsStub();
  await withServer(db, settings, async (base, headers, sent) => {
    const preview = await (await fetch(`${base}/api/welcome/preview`, {
      method: 'POST', headers,
      body: JSON.stringify({ welcome: { title: '欢迎新人', greeting: '{name} 来啦～', notes: '', buttons: false } }),
    })).json();
    assert.equal(preview.ok, true);
    assert.match(preview.markdown, /^# 欢迎新人$/m);
    assert.ok(preview.markdown.includes('新来的鱼 来啦～'));
    assert.equal(preview.buttons, 0);
    assert.equal(settings.peek().title, '🎉 欢迎入群', '预览不改已保存配置');

    const test = await (await fetch(`${base}/api/welcome/test`, {
      method: 'POST', headers, body: JSON.stringify({ groupOpenid: 'G2' }),
    })).json();
    assert.equal(test.ok, true);
    assert.equal(sent.length, 1);
    assert.equal(sent[0].scene, 'group');
    assert.equal(sent[0].openid, 'G2');
    assert.match(sent[0].message.markdown.content, /^# 🎉 欢迎入群$/m);

    const missing = await fetch(`${base}/api/welcome/test`, { method: 'POST', headers, body: JSON.stringify({}) });
    assert.equal(missing.status, 400);

    const recent = await (await fetch(`${base}/api/welcome/recent?limit=1`, { headers })).json();
    assert.equal(recent.total, 2);
    assert.equal(recent.rows.length, 1);
    assert.equal(recent.rows[0].name, '新来的鱼');
  });

  const offDb = welcomeDb();
  offDb.persistent = false;
  await withServer(offDb, settings, async (base, headers) => {
    const res = await fetch(`${base}/api/welcome/overview`, { headers });
    assert.equal(res.status, 503);
    const data = await res.json();
    assert.match(data.error, /数据库未启用/);
  });
});

test('welcomeImageUrl：https 原样、本站路径拼媒体基址、没基址给空；默认欢迎卡文件找得到', async () => {
  const withBase = welcomeDb({ mediaBase: 'https://bot.example.com/' });
  assert.equal(await welcomeImageUrl(withBase, '/welcome-card.png'), 'https://bot.example.com/welcome-card.png');
  assert.equal(await welcomeImageUrl(withBase, 'https://cdn.example.com/x.png'), 'https://cdn.example.com/x.png');
  assert.equal(await welcomeImageUrl(withBase, ''), '');
  const noBase = welcomeDb();
  assert.equal(await welcomeImageUrl(noBase, '/welcome-card.png'), '');
});