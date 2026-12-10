import assert from 'node:assert/strict';
import test from 'node:test';
import { loadConfig } from '../src/config';
import { Logger } from '../src/logger';
import { QQBot } from '../src/bot';
import { Router } from '../src/router';
import { registerMorningCommands, MORNING_LINES, MORNING_PREFIX, morningMessage, pickMorningLine, sendMorning } from '../src/features/morning';
import { Scheduler } from '../src/features/scheduler';
import type { BotDatabase, ScheduleRow } from '../src/db';
import type { MessageContext, OutgoingMessage } from '../src/types';

const logger = new Logger('error');
const now = new Date('2026-12-10T01:00:00Z'); // 北京时间 09:00

function makeCtx(content: string, user = 'U1'): MessageContext {
  return {
    scene: 'group', eventId: 'e1', msgId: `in-${content}-${user}`, targetOpenid: 'G1',
    userOpenid: user, authorName: '鱼片', content, rawContent: content,
    timestamp: '', attachments: [], isBot: false, dedupeKey: `kb-${content}-${user}`, payload: { op: 0 },
  };
}

class MemDb {
  rows: ScheduleRow[] = [];
  async getSchedules(): Promise<ScheduleRow[]> { return this.rows; }
  async getDueSchedules(): Promise<ScheduleRow[]> { return this.rows.filter((row) => row.enabled && row.nextRun <= '2026-12-10 08:00:00'); }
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
  // 图库：默认空池，早安退纯文案（有专门用例验证带图那条）
  async getSetting(): Promise<{ value: string; updatedAt: string } | null> { return null; }
  async getGreetingImages(): Promise<any[]> { return []; }
  async listGreetingImages(): Promise<any[]> { return []; }
  async pickGreetingImage(): Promise<any> { return null; }
  async greetingImageStats(): Promise<any> {
    return { total: 0, enabled: 0, morning: 0, night: 0, both: 0, used: 0 };
  }
}

function setup(opts: { failMarkdown?: boolean } = {}) {
  const config = loadConfig({ dryRun: true }, {
    ...process.env, QQBOT_HTTP_PORT: '0', QQBOT_HTTP_TOKEN: '', QQBOT_DB_ENABLED: 'false',
  });
  for (const user of ['U1', 'U2', 'U3', 'U4']) config.adminUsers.add(user);
  const db = new MemDb();
  const bot = new QQBot(config, logger);
  const router = new Router(config, logger);
  registerMorningCommands(router, db as unknown as BotDatabase);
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

test('早安文案库：40+ 条、至少 5 类，同一天同群选同一条', () => {
  assert.ok(MORNING_LINES.length >= 40);
  assert.ok(new Set(MORNING_LINES.map((line) => line.kind)).size >= 5);
  const a = pickMorningLine('G1', now);
  assert.deepEqual(a, pickMorningLine('G1', now));
  const tomorrow = new Date(now.getTime() + 86_400_000);
  assert.notDeepEqual(pickMorningLine('G1', tomorrow), a);
});

test('早安消息：有配图走 markdown 内嵌图片，纯文本不带图片', () => {
  const withImage = morningMessage(
    `${MORNING_PREFIX}|https://example.com/a.png,https://example.com/b.jpg`, 'G1', now,
  );
  assert.match(withImage.markdown, /^# ☀️ 早安/);
  assert.match(withImage.markdown, /!\[晨光 #600px #340px\]\(https:\/\/example\.com\/(a\.png|b\.jpg)\)/);
  assert.match(withImage.markdown, /---/);
  assert.doesNotMatch(withImage.plain, /!\[/);
  assert.doesNotMatch(withImage.plain, /example\.com/);
  const textOnly = morningMessage(MORNING_PREFIX, 'G1', now);
  assert.doesNotMatch(textOnly.markdown, /!\[/);
});

test('早安开：每天 08:00 写入本群任务', async () => {
  const { db, bot, router, replies } = setup();
  await router.handle(makeCtx('/早安开'), bot);
  assert.equal(db.rows.length, 1);
  assert.equal(db.rows[0]!.spec, '08:00');
  assert.equal(db.rows[0]!.content, MORNING_PREFIX);
  assert.match(replies[0] ?? '', /每天早上 08:00/);
});

test('早安图 / 早安关：更新与删除本群任务', async () => {
  const { db, bot, router } = setup();
  await router.handle(makeCtx('/早安开', 'U1'), bot);
  await router.handle(makeCtx('/早安图 https://example.com/morning.png', 'U2'), bot);
  assert.equal(db.rows[0]!.content, `${MORNING_PREFIX}|https://example.com/morning.png`);
  await router.handle(makeCtx('/早安图 off', 'U3'), bot);
  assert.equal(db.rows[0]!.content, MORNING_PREFIX);
  await router.handle(makeCtx('/早安关', 'U4'), bot);
  assert.equal(db.rows.length, 0);
});

test('Scheduler 识别 morning: 任务；markdown 失败自动退纯文本', async () => {
  const fail = setup({ failMarkdown: true });
  const result = await sendMorning(fail.bot, fail.db as unknown as BotDatabase, 'group', 'G1', MORNING_PREFIX, now);
  assert.equal(result, 'plain');
  assert.equal(fail.sent.length, 1);
  assert.equal(fail.sent[0]!.msg_type, 0);
  assert.match(String(fail.sent[0]!.content), /早安/);

  const ok = setup();
  await ok.router.handle(makeCtx('/早安开'), ok.bot);
  const scheduler = new Scheduler(ok.bot, ok.db as unknown as BotDatabase, logger);
  ok.db.rows[0]!.nextRun = '2026-12-10 07:59:00';
  await scheduler.tick();
  assert.equal(ok.sent.length, 1);
  assert.equal(ok.sent[0]!.msg_type, 2);
  assert.equal(ok.db.rows[0]!.enabled, true);
  assert.ok(ok.db.rows[0]!.nextRun > '2026-12-10 08:00:00');
});
