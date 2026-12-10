import assert from 'node:assert/strict';
import test from 'node:test';
import { loadConfig } from '../src/config';
import { Logger } from '../src/logger';
import { QQBot } from '../src/bot';
import { Router } from '../src/router';
import { fitImageSize, imageSize, imageMime } from '../src/imageSize';
import {
  MEDIA_BASE_SETTING, imageMarkdown, peekGreeting, pickGreeting, resolveMediaUrl, setMediaBase,
} from '../src/features/greeting';
import {
  NIGHT_LINES, NIGHT_PREFIX, nightMessage, pickNightLine, registerNightCommands, sendNight,
} from '../src/features/night';
import { registerGreetingCommands } from '../src/features/greeting';
import { Scheduler } from '../src/features/scheduler';
import type { BotDatabase, GreetingImageRow, ScheduleRow } from '../src/db';
import type { MessageContext, OutgoingMessage } from '../src/types';

const logger = new Logger('error');
const now = new Date('2026-12-10T13:30:00Z'); // 北京时间 21:30

// ---------- 文件头构造 ----------

function pngBuffer(width: number, height: number): Buffer {
  const buf = Buffer.alloc(33);
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(buf, 0);
  buf.writeUInt32BE(13, 8);
  buf.write('IHDR', 12, 'ascii');
  buf.writeUInt32BE(width, 16);
  buf.writeUInt32BE(height, 20);
  return buf;
}

function gifBuffer(width: number, height: number): Buffer {
  const buf = Buffer.alloc(16);
  buf.write('GIF89a', 0, 'ascii');
  buf.writeUInt16LE(width, 6);
  buf.writeUInt16LE(height, 8);
  return buf;
}

function jpegBuffer(width: number, height: number): Buffer {
  // SOI + SOF0（长度 0x11，精度 8，高 2 字节，宽 2 字节）+ 少量填充
  const buf = Buffer.alloc(24);
  buf.writeUInt16BE(0xffd8, 0);
  buf.writeUInt16BE(0xffc0, 2);
  buf.writeUInt16BE(0x0011, 4);
  buf[6] = 0x08;
  buf.writeUInt16BE(height, 7);
  buf.writeUInt16BE(width, 9);
  buf[11] = 0x03;
  return buf;
}

function webpVp8xBuffer(width: number, height: number, animated = false): Buffer {
  const buf = Buffer.alloc(40);
  buf.write('RIFF', 0, 'ascii');
  buf.writeUInt32BE(32, 4);
  buf.write('WEBP', 8, 'ascii');
  buf.write('VP8X', 12, 'ascii');
  buf.writeUInt32BE(10, 16);
  buf[20] = animated ? 0x02 : 0x00;
  const w = width - 1;
  const h = height - 1;
  buf[24] = w & 0xff;
  buf[25] = (w >> 8) & 0xff;
  buf[26] = (w >> 16) & 0xff;
  buf[27] = h & 0xff;
  buf[28] = (h >> 8) & 0xff;
  buf[29] = (h >> 16) & 0xff;
  return buf;
}

// ---------- 尺寸解析 ----------

test('尺寸解析：png / gif / jpeg / webp 都能读出真实宽高', () => {
  assert.deepEqual(
    { w: imageSize(pngBuffer(1920, 1080))?.width, h: imageSize(pngBuffer(1920, 1080))?.height },
    { w: 1920, h: 1080 },
  );
  const gif = imageSize(gifBuffer(480, 270));
  assert.equal(gif?.width, 480);
  assert.equal(gif?.height, 270);
  assert.equal(gif?.animated, true);

  const jpg = imageSize(jpegBuffer(800, 600));
  assert.equal(jpg?.width, 800);
  assert.equal(jpg?.height, 600);

  const webp = imageSize(webpVp8xBuffer(1080, 2160));
  assert.equal(webp?.width, 1080);
  assert.equal(webp?.height, 2160);
  assert.equal(webp?.format, 'webp');
  assert.equal(imageSize(webpVp8xBuffer(720, 720, true))?.animated, true);

  assert.equal(imageSize(Buffer.from('not an image at all')), null);
});

test('尺寸适配：竖图压高度、横图压宽度、小图不放大、认不出给兜底', () => {
  // 竖图 1080×2160 → 高度卡 800，宽度等比缩到 400
  assert.deepEqual(fitImageSize(1080, 2160), { width: 400, height: 800 });
  // 横图 1920×1080 → 宽度卡 600，高度 338
  assert.deepEqual(fitImageSize(1920, 1080), { width: 600, height: 338 });
  // 方图 1080×1080 → 600×600（不触高度上限）
  assert.deepEqual(fitImageSize(1080, 1080), { width: 600, height: 600 });
  // 小图不放大
  assert.deepEqual(fitImageSize(300, 200), { width: 300, height: 200 });
  // 认不出尺寸
  assert.deepEqual(fitImageSize(0, 0), { width: 600, height: 340 });
});

test('后缀 → Content-Type：四种都认得', () => {
  assert.equal(imageMime('webp'), 'image/webp');
  assert.equal(imageMime('JPG'), 'image/jpeg');
  assert.equal(imageMime('gif'), 'image/gif');
  assert.equal(imageMime('png'), 'image/png');
});

// ---------- 图库 ----------

function imageRow(over: Partial<GreetingImageRow> = {}): GreetingImageRow {
  return {
    id: 1, kind: 'both', path: '/greetings/abc12345.webp',
    width: 1080, height: 2160, bytes: 1000, enabled: 1, useCount: 0,
    lastUsedAt: '', createdBy: 'web', createdAt: '2026-12-10 20:00:00',
    ...over,
  };
}

class MemDb {
  rows: ScheduleRow[] = [];
  images: GreetingImageRow[] = [];
  settings = new Map<string, string>();

  async getSetting(key: string): Promise<{ value: string; updatedAt: string } | null> {
    const value = this.settings.get(key);
    return value === undefined ? null : { value, updatedAt: '2026-12-10 20:00:00' };
  }
  async saveSetting(key: string, value: string): Promise<string> {
    this.settings.set(key, value);
    return '2026-12-10 20:00:00';
  }

  async listGreetingImages(): Promise<GreetingImageRow[]> { return this.images; }
  async pickGreetingImage(): Promise<GreetingImageRow | null> {
    const next = this.images.find((row) => row.enabled === 1);
    if (!next) return null;
    next.useCount += 1;
    next.lastUsedAt = '2026-12-10 21:00:00';
    return next;
  }
  async greetingImageStats() {
    return {
      total: this.images.length,
      enabled: this.images.filter((row) => row.enabled === 1).length,
      morning: this.images.filter((row) => row.kind === 'morning').length,
      night: this.images.filter((row) => row.kind === 'night').length,
      both: this.images.filter((row) => row.kind === 'both').length,
      used: this.images.filter((row) => row.useCount > 0).length,
    };
  }

  async getSchedules(): Promise<ScheduleRow[]> { return this.rows; }
  async getDueSchedules(): Promise<ScheduleRow[]> {
    return this.rows.filter((row) => row.enabled && row.nextRun <= '2026-12-10 23:30:00');
  }
  async addSchedule(input: Omit<ScheduleRow, 'id' | 'lastRun' | 'createdAt'>): Promise<ScheduleRow> {
    const row: ScheduleRow = { ...input, id: this.rows.length + 1, lastRun: '', createdAt: '' };
    this.rows.push(row);
    return row;
  }
  async updateScheduleRun(id: number, nextRun: string | null, enabled = true): Promise<void> {
    const row = this.rows.find((item) => item.id === id);
    if (row) { row.nextRun = nextRun ?? ''; row.enabled = enabled; }
  }
  async updateScheduleContent(id: number, content: string): Promise<number> {
    const row = this.rows.find((item) => item.id === id);
    if (!row) return 0;
    row.content = content;
    return 1;
  }
  async deleteSchedule(id: number): Promise<number> {
    const before = this.rows.length;
    this.rows = this.rows.filter((row) => row.id !== id);
    return before - this.rows.length;
  }
  async recordCommand(): Promise<void> {}
}

function makeCtx(content: string, user = 'U1'): MessageContext {
  return {
    scene: 'group', eventId: 'e1', msgId: `in-${content}-${user}`, targetOpenid: 'G1',
    userOpenid: user, authorName: '鱼片', content, rawContent: content,
    timestamp: '', attachments: [], isBot: false, dedupeKey: `kb-${content}-${user}`, payload: { op: 0 },
  };
}

function setup(opts: { failMarkdown?: boolean } = {}) {
  const config = loadConfig({ dryRun: true }, {
    ...process.env, QQBOT_HTTP_PORT: '0', QQBOT_HTTP_TOKEN: '', QQBOT_DB_ENABLED: 'false',
  });
  for (const user of ['U1', 'U2', 'U3', 'U4']) config.adminUsers.add(user);
  const db = new MemDb();
  const bot = new QQBot(config, logger);
  const router = new Router(config, logger);
  registerNightCommands(router, db as unknown as BotDatabase);
  registerGreetingCommands(router, db as unknown as BotDatabase);
  const sent: OutgoingMessage[] = [];
  const replies: string[] = [];
  (bot.api as any).sendGroupMessage = async (_openid: string, message: OutgoingMessage) => {
    if (opts.failMarkdown && message.msg_type === 2) throw new Error('no markdown permission');
    sent.push(message);
    return { id: `M${sent.length}` };
  };
  (bot.api as any).sendC2CMessage = (bot.api as any).sendGroupMessage;
  (bot as any).reply = async (_ctx: MessageContext, text: string) => {
    replies.push(text);
    return { id: `R${replies.length}` };
  };
  return { db, bot, router, sent, replies };
}

test('URL 解析：外链直接用，相对路径拼基址，没基址就空串', () => {
  assert.equal(resolveMediaUrl('https://cdn.example.com/a.png', ''), 'https://cdn.example.com/a.png');
  assert.equal(resolveMediaUrl('/greetings/a.webp', 'https://bot.example.com'), 'https://bot.example.com/greetings/a.webp');
  assert.equal(resolveMediaUrl('/greetings/a.webp', 'https://bot.example.com/'), 'https://bot.example.com/greetings/a.webp');
  assert.equal(resolveMediaUrl('/greetings/a.webp', ''), '');
});

test('媒体基址：只收 http(s)，末尾斜杠自动去掉', async () => {
  const db = new MemDb();
  assert.equal(await setMediaBase(db as unknown as BotDatabase, 'https://bot.example.com/'), 'https://bot.example.com');
  assert.equal(db.settings.get(MEDIA_BASE_SETTING), 'https://bot.example.com');
  await assert.rejects(() => setMediaBase(db as unknown as BotDatabase, 'bot.example.com'));
});

test('取图：按真实宽高算 markdown 尺寸，带宽高两个数字', async () => {
  const db = new MemDb();
  db.settings.set(MEDIA_BASE_SETTING, 'https://bot.example.com');
  db.images.push(imageRow());
  const pick = await pickGreeting(db as unknown as BotDatabase, 'morning');
  assert.ok(pick);
  assert.equal(pick!.url, 'https://bot.example.com/greetings/abc12345.webp');
  assert.equal(pick!.markdownWidth, 400);
  assert.equal(pick!.markdownHeight, 800);
  assert.equal(
    imageMarkdown('晨光', pick!),
    '![晨光 #400px #800px](https://bot.example.com/greetings/abc12345.webp)',
  );
});

test('取图：没配基址就返回 null（图发不出去，宁可不带图）', async () => {
  const db = new MemDb();
  db.images.push(imageRow());
  assert.equal(await pickGreeting(db as unknown as BotDatabase, 'night'), null);
});

test('取图：外链图不依赖基址；peek 只看不记账', async () => {
  const db = new MemDb();
  db.images.push(imageRow({ path: 'https://cdn.example.com/x.png', width: 600, height: 400 }));
  const peek = await peekGreeting(db as unknown as BotDatabase, 'night', 'G1');
  assert.ok(peek);
  assert.equal(peek!.url, 'https://cdn.example.com/x.png');
  assert.equal(peek!.markdownWidth, 600);
  assert.equal(peek!.markdownHeight, 400);
  // peek 不推进轮转
  assert.equal(db.images[0]!.useCount, 0);
});

// ---------- 晚安 ----------

test('晚安文案库：40+ 条、至少 5 类，同一天同群选同一条', () => {
  assert.ok(NIGHT_LINES.length >= 40);
  assert.ok(new Set(NIGHT_LINES.map((line) => line.kind)).size >= 5);
  const a = pickNightLine('G1', now);
  assert.deepEqual(a, pickNightLine('G1', now));
  const tomorrow = new Date(now.getTime() + 86_400_000);
  assert.notDeepEqual(pickNightLine('G1', tomorrow), a);
  // 早安晚安不共用种子，别每天两条撞同一类
  assert.ok(NIGHT_LINES.length === 48);
});

test('晚安消息：标题带日期星期，带图时插图在文案后面', () => {
  const textOnly = nightMessage('G1', now);
  assert.match(textOnly.markdown, /^# 🌙 晚安 · 星期四/);
  assert.match(textOnly.markdown, /2026-12-10/);
  assert.doesNotMatch(textOnly.markdown, /!\[/);
  assert.doesNotMatch(textOnly.plain, /!\[/);

  const withImage = nightMessage('G1', now, {
    id: 1, url: 'https://bot.example.com/greetings/a.webp', width: 1080, height: 2160,
    markdownWidth: 400, markdownHeight: 800,
  });
  assert.match(withImage.markdown, /!\[夜色 #400px #800px\]\(https:\/\/bot\.example\.com\/greetings\/a\.webp\)/);
  assert.match(withImage.markdown, /早点睡，明天见/);
});

test('晚安开：默认 23:30 写入本群任务，图库有图会报张数', async () => {
  const { db, bot, router, replies } = setup();
  db.images.push(imageRow());
  await router.handle(makeCtx('/晚安开'), bot);
  assert.equal(db.rows.length, 1);
  assert.equal(db.rows[0]!.spec, '23:30');
  assert.equal(db.rows[0]!.kind, 'daily');
  assert.equal(db.rows[0]!.content, NIGHT_PREFIX);
  assert.match(replies.at(-1) ?? '', /每天 23:30 发一条晚安/);
  assert.match(replies.at(-1) ?? '', /图库现有 1 张可用/);
});

test('晚安关：删掉本群晚安任务；没开过会说清楚', async () => {
  const { db, bot, router, replies } = setup();
  await router.handle(makeCtx('/晚安关'), bot);
  assert.match(replies.at(-1) ?? '', /没有开启每日晚安/);
  await router.handle(makeCtx('/晚安开 23:00', 'U2'), bot);
  assert.equal(db.rows[0]!.spec, '23:00');
  await router.handle(makeCtx('/晚安关', 'U3'), bot);
  assert.equal(db.rows.length, 0);
});

test('晚安：立刻发一条，带图库图时走 markdown', async () => {
  const { db, bot, router, sent } = setup();
  db.settings.set(MEDIA_BASE_SETTING, 'https://bot.example.com');
  db.images.push(imageRow({ kind: 'night' }));
  await router.handle(makeCtx('/晚安'), bot);
  assert.equal(sent.length, 1);
  assert.equal(sent[0]!.msg_type, 2);
  assert.match(sent[0]!.markdown!.content, /晚安/);
  assert.match(sent[0]!.markdown!.content, /bot\.example\.com\/greetings/);
});

test('Scheduler 识别 night: 任务并发出晚安', async () => {
  const { db, bot } = setup();
  db.rows.push({
    id: 1, scene: 'group', openid: 'G1', kind: 'daily', spec: '23:30',
    content: NIGHT_PREFIX, enabled: true, nextRun: '2026-12-10 23:29:00',
    lastRun: '', createdBy: 'U1', createdAt: '',
  });
  const scheduler = new Scheduler(bot, db as unknown as BotDatabase, logger);
  await scheduler.tick();
  // 发出后要推进下一次（今天 23:30 未到就是今天，过了就明天，所以只校验时间点）
  assert.notEqual(db.rows[0]!.nextRun, '2026-12-10 23:29:00');
  assert.match(db.rows[0]!.nextRun, /^\d{4}-\d{2}-\d{2} 23:30:00$/);
});

test('sendNight：markdown 失败退纯文本，照样发得出去', async () => {
  const fail = setup({ failMarkdown: true });
  const result = await sendNight(fail.bot, fail.db as unknown as BotDatabase, 'group', 'G1', NIGHT_PREFIX, now);
  assert.equal(result, 'plain');
  assert.equal(fail.sent.length, 1);
  assert.equal(fail.sent[0]!.msg_type, 0);
  assert.match(String(fail.sent[0]!.content), /晚安/);
});

// ---------- /图库 ----------

test('/图库：空池提示去后台，有图报分布；没配基址会警告', async () => {
  const empty = setup();
  await empty.router.handle(makeCtx('/图库'), empty.bot);
  assert.match(empty.replies.at(-1) ?? '', /图库还是空的/);

  const one = setup();
  one.db.images.push(imageRow(), imageRow({ id: 2, kind: 'morning' }));
  await one.router.handle(makeCtx('/图库', 'U2'), one.bot);
  const text = one.replies.at(-1) ?? '';
  assert.match(text, /图库共 2 张/);
  assert.match(text, /通用 1 · 早安 1 · 晚安 0/);
  assert.match(text, /还没配媒体基址/);

  const ready = setup();
  ready.db.settings.set(MEDIA_BASE_SETTING, 'https://bot.example.com');
  ready.db.images.push(imageRow());
  await ready.router.handle(makeCtx('/图库', 'U3'), ready.bot);
  assert.match(ready.replies.at(-1) ?? '', /媒体基址：https:\/\/bot\.example\.com/);
});
