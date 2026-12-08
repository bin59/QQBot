import assert from 'node:assert/strict';
import test from 'node:test';
import { loadConfig, type Config } from '../src/config';
import { Logger } from '../src/logger';
import type { BotDatabase } from '../src/db';
import type { MessageContext } from '../src/types';
import type { QQBot } from '../src/bot';
import {
  callsName, chatCorpus, createChatPlugin, decideTrigger, fallbackReply,
  isMentioned, normalizeText, ruleReply, shouldIgnore,
} from '../src/features/chat';

const base = loadConfig({ dryRun: true });
const logger = new Logger('error');

function configWith(chat: Partial<Config['chat']> = {}): Config {
  return { ...base, chat: { ...base.chat, ...chat } };
}

function context(patch: Partial<MessageContext> = {}): MessageContext {
  return {
    scene: 'group', eventId: 'e1', msgId: 'm1', targetOpenid: 'G1', userOpenid: 'U1',
    authorName: '鱼片', content: '今天谁在线', rawContent: '今天谁在线', timestamp: '',
    attachments: [], isBot: false, dedupeKey: 'k1',
    payload: { op: 0, t: 'GROUP_MESSAGE_CREATE', d: { mentions: [] } },
    ...patch,
  };
}

function mentioned(text: string): MessageContext {
  return context({
    content: text,
    rawContent: `<@!BOT123> ${text}`,
    payload: { op: 0, t: 'GROUP_AT_MESSAGE_CREATE', d: { mentions: [{ is_you: true }] } },
  });
}

function fakeBot(config: Config, db: Partial<BotDatabase> = {}): { bot: QQBot; sent: string[] } {
  const sent: string[] = [];
  const bot = {
    config,
    db: { getGroupConfig: async () => null, ...db } as unknown as BotDatabase,
    reply: async (_ctx: MessageContext, text: string) => { sent.push(text); return {}; },
  } as unknown as QQBot;
  return { bot, sent };
}

test('不接的消息：命令、控制台指令、服务器播报、空文本、超长文本', () => {
  assert.equal(shouldIgnore(context({ content: '/抽卡' }), '/'), true);
  assert.equal(shouldIgnore(context({ content: '.list' }), '/'), true);
  assert.equal(shouldIgnore(context({ content: '🖥 鱼片 进入南瓜生存服' }), '/'), true);
  assert.equal(shouldIgnore(context({ content: '[系统] 某人 退出 服务器' }), '/'), true);
  assert.equal(shouldIgnore(context({ content: '' }), '/'), true);
  assert.equal(shouldIgnore(context({ content: 'x'.repeat(400) }), '/'), true);
  assert.equal(shouldIgnore(context({ content: '今晚几点开荒' }), '/'), false);
});

test('去掉 @ 之后还是命令，也不接（群里常见「@机器人 /签到」）', () => {
  assert.equal(shouldIgnore(context({ content: '<@A9CD3F0B12B54836D213AECAF34CBAD1> /签到' }), '/'), true);
  assert.equal(shouldIgnore(context({ content: '<@!BOT1>\r\n/list' }), '/'), true);
  // 纯 @ 没有正文，等于没内容
  assert.equal(shouldIgnore(context({ content: '<@A9CD3F0B12B54836D213AECAF34CBAD1>' }), '/'), true);
  // 卡片消息是 QQ 渲染出来的多行文本，不要拿去做闲聊素材
  assert.equal(shouldIgnore(context({ content: '[卡片消息] 小程序\n摘要: [QQ小程序]酒狐' }), '/'), true);
});

test('@ 判定：只认官方 is_you 与 @机器人专用事件，@别人不算', () => {
  assert.equal(isMentioned(mentioned('在吗')), true);
  // 全量消息里 @ 别人也是 <@openid> 文本，不能据此判定在叫本鱼
  assert.equal(isMentioned(context({ rawContent: '<@A1B2C3D4E5F6> 你说呢' })), false);
  assert.equal(isMentioned(context({
    rawContent: '<@A1B2C3D4E5F6> 在吗',
    payload: { op: 0, t: 'GROUP_MESSAGE_CREATE', d: { mentions: [{ is_you: false }] } },
  })), false);
  assert.equal(isMentioned(context()), false);
});

test('@ 标记会被清掉，台词仍能命中', () => {
  assert.equal(normalizeText('<@C76CA16F7650D73819EFF3A4AB1F8070>\r\n在吗'), '在吗');
  assert.equal(normalizeText('  大肥鱼   出来  '), '大肥鱼 出来');
  assert.match(String(ruleReply(normalizeText('<@!BOT1> 在吗'), 0)), /在|咕|说|醒/);
});

test('叫名字才算，普通群友昵称不误触发', () => {
  assert.equal(callsName('大肥鱼在吗', '大肥鱼'), true);
  assert.equal(callsName('本鱼今天不上班', '大肥鱼'), true);
  assert.equal(callsName('鱼片今天上线吗', '大肥鱼'), false);
  assert.equal(callsName('随便聊聊', '大肥鱼'), false);
});

test('触发优先级：被 @ 一定接，其次叫名字，最后才轮到概率', () => {
  const options = { nickname: '大肥鱼', rate: 0.08, commandPrefix: '/' };
  assert.equal(decideTrigger(mentioned('在吗'), options, 0.99), 'mention');
  assert.equal(decideTrigger(context({ content: '大肥鱼呢' }), options, 0.99), 'name');
  assert.equal(decideTrigger(context({ content: '今晚谁在线' }), options, 0.01), 'chance');
  assert.equal(decideTrigger(context({ content: '今晚谁在线' }), options, 0.9), null);
  assert.equal(decideTrigger(mentioned('/抽卡'), options, 0.01), null, '@ 了但内容是命令，仍交给命令处理');
  // 全量消息里 @ 机器人 + 命令，也必须是命令优先，不能被闲聊截胡
  assert.equal(decideTrigger(context({
    content: '<@BOT1> /抽卡', rawContent: '<@BOT1> /抽卡',
    payload: { op: 0, t: 'GROUP_MESSAGE_CREATE', d: { mentions: [{ is_you: true }] } },
  }), options, 0.01), null);
});

test('台词表按意图命中，命不中就交给兜底池', () => {
  assert.match(String(ruleReply('你好', 0)), /在|咕|说|醒/);
  assert.match(String(ruleReply('哈哈哈哈', 0)), /笑|开心|没好事/);
  assert.match(String(ruleReply('你是谁啊', 0)), /大肥鱼|鲸鱼娘|你爹/);
  assert.match(String(ruleReply('好累啊不想动', 0)), /歇|撑|本鱼在/);
  assert.equal(ruleReply('这个区块怎么挖', 0), null);
  assert.equal(ruleReply('这个区块怎么挖'), null);
  assert.ok(chatCorpus().includes(fallbackReply(0)));
});

test('网页配的台词规则生效：自定义正则、停用与顺序', () => {
  const rules = [
    { name: 'custom', pattern: '^喵', replies: ['汪'], enabled: true },
    { name: 'off', pattern: '喵', replies: ['不该出现'], enabled: false },
  ];
  assert.equal(ruleReply('喵一下', 0, rules), '汪');
  assert.equal(ruleReply('你好', 0, rules), null);
  assert.equal(ruleReply('喵一下', 0, []), null);
  assert.ok(chatCorpus(rules).includes('汪'));
  assert.ok(!chatCorpus(rules).includes('不该出现'));
});

test('台词表里的句子都短、不冒充真人、不报内部信息', () => {
  const corpus = chatCorpus();
  assert.ok(corpus.length >= 12);
  for (const line of corpus) {
    assert.ok(line.length > 0 && line.length <= 40, `太长或为空: ${line}`);
    assert.ok(!/AI|人工智能|模型|系统提示|token/i.test(line), `不该出现的词: ${line}`);
    assert.ok(!/傻逼|妈的|草泥马/.test(line), `脏话: ${line}`);
  }
});

test('插件：被 @ 会回一句，命令不抢', async () => {
  const config = configWith({ useAi: false, userCooldownMs: 0 });
  const { bot, sent } = fakeBot(config);
  const plugin = createChatPlugin(config, bot.db, logger);

  assert.equal(await plugin.onMessage(mentioned('在吗'), bot), true);
  assert.equal(sent.length, 1);
  assert.ok(chatCorpus().includes(sent[0]!));

  assert.equal(await plugin.onMessage(context({ content: '/抽卡' }), bot), false);
  assert.equal(sent.length, 1, '命令不该被闲聊插件处理');
});

test('插件：同一个人冷却内只回一次', async () => {
  const config = configWith({ useAi: false, userCooldownMs: 60_000 });
  const { bot, sent } = fakeBot(config);
  const plugin = createChatPlugin(config, bot.db, logger);

  assert.equal(await plugin.onMessage(mentioned('在吗'), bot), true);
  assert.equal(await plugin.onMessage(mentioned('在吗在吗'), bot), false);
  assert.equal(sent.length, 1);
});

test('插件：群配置关掉闲聊就不接话', async () => {
  const config = configWith({ useAi: false, userCooldownMs: 0 });
  const { bot, sent } = fakeBot(config, {
    getGroupConfig: async () => ({
      groupOpenid: 'G1', welcomeEnabled: true, welcomeText: '', note: '',
      chatEnabled: false, updatedAt: '',
    }),
  });
  const plugin = createChatPlugin(config, bot.db, logger);

  assert.equal(await plugin.onMessage(mentioned('在吗'), bot), false);
  assert.equal(sent.length, 0);
});

test('插件：AI 未配置时用本地台词，不会因为缺密钥而沉默', async () => {
  const config = configWith({ useAi: true, userCooldownMs: 0 });
  // base 配置里 ai.enabled 默认 false / 无密钥，应直接走本地台词
  const { bot, sent } = fakeBot(config);
  const plugin = createChatPlugin(config, bot.db, logger);

  assert.equal(await plugin.onMessage(mentioned('你好'), bot), true);
  assert.equal(sent.length, 1);
});

test('插件：全局关掉后完全不接话', async () => {
  const config = configWith({ enabled: false, userCooldownMs: 0 });
  const { bot, sent } = fakeBot(config);
  const plugin = createChatPlugin(config, bot.db, logger);
  assert.equal(await plugin.onMessage(mentioned('在吗'), bot), false);
  assert.equal(sent.length, 0);
});
