import assert from 'node:assert/strict';
import test from 'node:test';
import { loadConfig } from '../src/config';
import { Logger } from '../src/logger';
import { NullDatabase } from '../src/db';
import { Router } from '../src/router';
import type { QQBot } from '../src/bot';
import type { MessageContext } from '../src/types';
import { registerPopularFeatures } from '../src/features/popular';
import { findTemplate } from '../src/features/markdown';
import {
  FORTUNE_LIBRARY_STATS, buildDailyFortune, drawRandomSaying, drawRandomSign,
  formatDailyFortuneMarkdown, formatSignText,
} from '../src/fortune';

const logger = new Logger('error');
const config = loadConfig({ dryRun: true });

function ctx(content: string, user = 'U1'): MessageContext {
  return {
    scene: 'group', eventId: 'e1', msgId: `m-${content}-${user}`, targetOpenid: 'G1',
    userOpenid: user, authorName: '鱼片', content, rawContent: content, timestamp: '',
    attachments: [], isBot: false, dedupeKey: `k-${content}-${user}`, payload: { op: 0 },
  };
}

function makeBot() {
  const sent: Array<{ kind: string; text: string }> = [];
  const db = new NullDatabase() as unknown as { recordCommand: () => Promise<void> } & NullDatabase;
  db.recordCommand = async () => {};
  const bot = {
    config: { commandPrefix: '/', adminUsers: new Set<string>() },
    db,
    settings: undefined,
    reply: async (_c: MessageContext, text: string) => { sent.push({ kind: 'text', text }); return {}; },
    replyMarkdown: async (_c: MessageContext, text: string) => { sent.push({ kind: 'md', text }); return {}; },
    isAdmin: () => false,
  } as unknown as QQBot;
  return { bot, sent, db };
}

function setup() {
  const router = new Router(config, logger);
  const made = makeBot();
  registerPopularFeatures(router, made.db as never);
  return { router, ...made };
}

test('运势语料规模：金句近两万、签文 700、分项四千多、宜忌数百', () => {
  assert.ok(FORTUNE_LIBRARY_STATS.sayings >= 19000, `金句 ${FORTUNE_LIBRARY_STATS.sayings}`);
  assert.equal(FORTUNE_LIBRARY_STATS.guanyinSigns, 100);
  assert.equal(FORTUNE_LIBRARY_STATS.dailySigns, 600);
  assert.ok(FORTUNE_LIBRARY_STATS.dailyCatTexts >= 4000, `分项 ${FORTUNE_LIBRARY_STATS.dailyCatTexts}`);
  assert.ok(FORTUNE_LIBRARY_STATS.almanacYi >= 100);
  assert.ok(FORTUNE_LIBRARY_STATS.almanacJi >= 80);
  assert.ok(FORTUNE_LIBRARY_STATS.modernYi >= 100);
  assert.ok(FORTUNE_LIBRARY_STATS.advices >= 100);
  assert.ok(FORTUNE_LIBRARY_STATS.colors >= 40);
  assert.ok(FORTUNE_LIBRARY_STATS.items >= 60);
  assert.equal(FORTUNE_LIBRARY_STATS.levels, 6);
});

test('运势：同一人同一天固定，换人 / 换天就变', () => {
  const a = buildDailyFortune({ key: 'U1', name: '鱼片', date: '2026-12-19' });
  const b = buildDailyFortune({ key: 'U1', name: '鱼片', date: '2026-12-19' });
  assert.deepEqual(a, b);
  const otherUser = buildDailyFortune({ key: 'U2', name: '阿鱼', date: '2026-12-19' });
  const otherDay = buildDailyFortune({ key: 'U1', name: '鱼片', date: '2026-12-20' });
  assert.notDeepEqual(a, otherUser);
  assert.notDeepEqual(a, otherDay);
});

test('运势结构完整：签文匹配等级、宜忌非空且不重复、7 项运势有分有文', () => {
  for (let day = 1; day <= 28; day += 1) {
    const result = buildDailyFortune({ key: 'U1', name: '鱼片', date: `2026-12-${String(day).padStart(2, '0')}` });
    assert.ok(result.score >= 0 && result.score <= 100);
    assert.ok(['大吉', '中吉', '小吉', '平', '小凶', '大凶'].includes(result.level));
    assert.ok(result.levelComment.length > 5);
    assert.ok(result.sign && ['guanyin', 'daily'].includes(result.sign.kind));
    assert.ok(result.sign.poem.length > 5);
    assert.ok(result.sign.gist.length > 0);
    if (result.sign.kind === 'guanyin') {
      assert.ok(['上签', '中签', '下签'].includes(result.sign.grade));
      assert.ok(result.sign.title.includes('第'));
    } else {
      assert.ok(['大吉', '中吉', '小吉', '平', '凶'].includes(result.sign.grade));
    }
    assert.equal(result.yi.length, 2);
    assert.equal(result.ji.length, 2);
    assert.ok(result.yi.every((item) => item && item.length > 0));
    assert.ok(result.ji.every((item) => item && item.length > 0));
    assert.equal(result.cats.length, 7, '分项运势应该有 7 项');
    assert.deepEqual(result.cats.map((cat) => cat.name), ['恋爱', '事业', '财运', '健康', '人际', '干饭', '摸鱼']);
    assert.ok(result.cats.every((cat) => cat.score >= 1 && cat.score <= 5 && cat.text.length > 3));
    assert.ok(result.lucky.number >= 1 && result.lucky.number <= 99);
    assert.ok(result.lucky.color && result.lucky.direction && result.lucky.item && result.lucky.action && result.lucky.hour);
    assert.ok(result.advice.length > 0);
    assert.ok(result.saying.text.length >= 4);
  }
});

test('运势文案 Markdown：包含评分、签文、宜忌、分项、幸运与今日一句', () => {
  const result = buildDailyFortune({ key: 'U1', name: '鱼片', date: '2026-12-19' });
  const text = formatDailyFortuneMarkdown('鱼片', result);
  assert.ok(text.startsWith(`# 今日运势 · ${result.level}`));
  assert.match(text, /\*\*鱼片\*\* 的运势评分：\*\*\d+ \/ 100\*\*/);
  assert.match(text, /## 📜 今日签文/);
  assert.match(text, /## ✅ 今日宜/);
  assert.match(text, /## ⛔ 今日忌/);
  assert.match(text, /## 🔮 分项运势/);
  assert.match(text, /## 🍀 幸运锦囊/);
  assert.match(text, /## ✨ 今日一句/);
  assert.match(text, /`/); // 有反引号进度条
  assert.ok(text.includes(result.sign.poem));
  assert.ok(text.includes(result.yi[0]));
  assert.ok(text.includes(result.ji[0]));
  assert.ok(text.includes(result.saying.text));
  assert.ok(text.length > 500);
});

test('/运势 命令：走 markdown 回复，同一天同一人固定', async () => {
  const first = setup();
  await first.router.handle(ctx('/运势'), first.bot);
  assert.equal(first.sent.length, 1);
  assert.equal(first.sent[0]!.kind, 'md');
  assert.match(first.sent[0]!.text, /今日运势/);
  assert.match(first.sent[0]!.text, /今日签文/);

  const second = setup();
  await second.router.handle(ctx('/运势', 'U1'), second.bot);
  assert.equal(second.sent[0]!.text, first.sent[0]!.text);

  const other = setup();
  await other.router.handle(ctx('/运势', 'U2'), other.bot);
  assert.notEqual(other.sent[0]!.text, first.sent[0]!.text);
});

test('/抽签 与 /一言 用新语料库', async () => {
  const sign = drawRandomSign(0.17);
  assert.equal(sign.kind, 'guanyin');
  assert.ok(formatSignText(sign).includes('🔖'));
  assert.ok(formatSignText(sign).includes('签意'));

  const daily = drawRandomSign(0.8);
  assert.equal(daily.kind, 'daily');
  assert.ok(daily.title.includes('签'));

  const saying = drawRandomSaying(0.42);
  assert.ok(saying.text.length >= 4);
  assert.ok(typeof saying.source === 'string');

  const { router, bot, sent } = setup();
  await router.handle(ctx('/抽签'), bot);
  assert.match(sent[0]!.text, /🔖/);
  assert.match(sent[0]!.text, /签意/);

  const again = setup();
  await again.router.handle(ctx('/一言'), again.bot);
  assert.ok(again.sent[0]!.text.length >= 4);
});

test('/md模板 运势 与 /运势 同一套语料，且同一天稳定', async () => {
  const now = new Date('2026-12-19T12:00:00+08:00');
  const first = await findTemplate('luck')!.build({ name: '鱼片', key: 'U1', now, db: new NullDatabase() });
  const second = await findTemplate('luck')!.build({ name: '鱼片', key: 'U1', now, db: new NullDatabase() });
  assert.equal(first, second);
  assert.ok(first.startsWith('# 今日运势 · '));
  assert.match(first, /今日签文/);
  assert.match(first, /幸运锦囊/);

  const expected = formatDailyFortuneMarkdown('鱼片', buildDailyFortune({ key: 'U1', name: '鱼片', date: '2026-12-19' }));
  assert.equal(first, expected);
});