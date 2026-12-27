import assert from 'node:assert/strict';
import test from 'node:test';
import { loadConfig } from '../src/config';
import { Logger } from '../src/logger';
import { QQBot } from '../src/bot';
import { Router } from '../src/router';
import {
  ACTIVITY_PREFIX,
  BUILTIN_TEMPLATES,
  activityButtons,
  activityMessage,
  defaultTemplateStart,
  extractMentionAll,
  findBuiltinTemplate,
  isActivitySchedule,
  parseActivityDraft,
  parseActivityRange,
  parseActivityTime,
  parseShowDetail,
  planActivityReminders,
  registerActivityCommands,
  sendActivityReminder,
} from '../src/features/activity';
import type {
  ActivityRow, ActivitySignupRow, ActivityStats, ActivityTemplateRow, BotDatabase, ScheduleRow,
} from '../src/db';
import type { MessageContext, OutgoingMessage } from '../src/types';
import { labelWidth } from '../src/messages';
import { toMysqlDate } from '../src/timeutil';

const logger = new Logger('error');
const FROM = Date.parse('2026-12-10T12:00:00+08:00');

function activity(patch: Partial<ActivityRow> = {}): ActivityRow {
  return {
    id: 3,
    groupOpenid: 'G1',
    title: '周六副本团',
    description: '带钻石剑，别空手来',
    startAt: '2026-12-12 20:00:00',
    endAt: '2026-12-12 22:00:00',
    signupUntil: '2026-12-12 20:00:00',
    capacity: 20,
    status: 'open',
    remindBefore: '30,5',
    mentionAll: 0,
    createdBy: 'U1',
    notifyCount: 1,
    createdAt: '2026-12-10 12:00:00',
    ...patch,
  };
}

test('活动时间：绝对 / 短日期 / 今天明天 / 只写时分 / 相对分钟', () => {
  assert.equal(toMysqlDate(parseActivityTime('2026-12-12 20:00', FROM)!), '2026-12-12 20:00:00');
  assert.equal(toMysqlDate(parseActivityTime('12-12 20:00', FROM)!), '2026-12-12 20:00:00');
  assert.equal(toMysqlDate(parseActivityTime('12-12', FROM)!), '2026-12-12 20:00:00');
  assert.equal(toMysqlDate(parseActivityTime('今天 21:30', FROM)!), '2026-12-10 21:30:00');
  assert.equal(toMysqlDate(parseActivityTime('明天 09:00', FROM)!), '2026-12-11 09:00:00');
  assert.equal(toMysqlDate(parseActivityTime('后天 09:00', FROM)!), '2026-12-12 09:00:00');
  // 只写时分：还没到就是今天，过了就明天
  assert.equal(toMysqlDate(parseActivityTime('20:00', FROM)!), '2026-12-10 20:00:00');
  assert.equal(toMysqlDate(parseActivityTime('09:00', FROM)!), '2026-12-11 09:00:00');
  assert.equal(parseActivityTime('+90', FROM), FROM + 90 * 60_000);
  assert.equal(parseActivityTime('+2h', FROM), FROM + 2 * 3_600_000);
  assert.equal(parseActivityTime('随便写点什么', FROM), null);
  assert.equal(parseActivityTime('25:00', FROM), null);
});

test('活动时间：只写月日且已过 → 顺延到明年', () => {
  const from = Date.parse('2026-12-20T12:00:00+08:00');
  assert.equal(toMysqlDate(parseActivityTime('01-05 20:00', from)!), '2027-01-05 20:00:00');
  assert.equal(toMysqlDate(parseActivityTime('12-25 20:00', from)!), '2026-12-25 20:00:00');
});

test('活动时段：结束只写时分能跨天，不写结束默认 2 小时', () => {
  const sameDay = parseActivityRange('12-12 20:00~22:00', FROM)!;
  assert.equal(toMysqlDate(sameDay.start), '2026-12-12 20:00:00');
  assert.equal(toMysqlDate(sameDay.end), '2026-12-12 22:00:00');

  const crossDay = parseActivityRange('12-12 23:00~01:00', FROM)!;
  assert.equal(toMysqlDate(crossDay.end), '2026-12-13 01:00:00');

  const fallback = parseActivityRange('12-12 20:00', FROM)!;
  assert.equal(toMysqlDate(fallback.end), '2026-12-12 22:00:00');
});

test('活动草稿：竖线格式带名额与说明', () => {
  const parsed = parseActivityDraft('周六副本团 | 12-12 20:00 | 20 | 带钻石剑', FROM);
  assert.ok(parsed.ok);
  if (!parsed.ok) return;
  assert.equal(parsed.draft.title, '周六副本团');
  assert.equal(parsed.draft.capacity, 20);
  assert.equal(parsed.draft.description, '带钻石剑');
  assert.equal(toMysqlDate(parsed.draft.startAt), '2026-12-12 20:00:00');
  assert.equal(toMysqlDate(parsed.draft.endAt), '2026-12-12 22:00:00');
  assert.deepEqual(parsed.draft.remindBefore, [30, 5]);
});

test('活动草稿：不写竖线也能从正文里认出时间和名额', () => {
  const parsed = parseActivityDraft('周六副本团 12-12 20:00 10 带钻石剑', FROM);
  assert.ok(parsed.ok);
  if (!parsed.ok) return;
  assert.equal(parsed.draft.title, '周六副本团');
  assert.equal(parsed.draft.capacity, 10);
  assert.equal(parsed.draft.description, '带钻石剑');
});

test('活动草稿：名额不限 / 自定义提醒 / 换行写法', () => {
  const parsed = parseActivityDraft('观影会\n今晚 20:30\n不限\n爆米花自备\n提醒:60,10', FROM);
  assert.ok(parsed.ok);
  if (!parsed.ok) return;
  assert.equal(parsed.draft.title, '观影会');
  assert.equal(parsed.draft.capacity, 0);
  assert.equal(parsed.draft.description, '爆米花自备');
  assert.deepEqual(parsed.draft.remindBefore, [60, 10]);
  assert.equal(toMysqlDate(parsed.draft.startAt), '2026-12-10 20:30:00');
});

test('活动草稿：缺标题或时间看不懂要报错', () => {
  assert.equal(parseActivityDraft('', FROM).ok, false);
  const bad = parseActivityDraft('周六副本团 | 明天晚上吧', FROM);
  assert.equal(bad.ok, false);
  if (!bad.ok) assert.match(bad.message, /没识别出时间|看不懂/);
});

test('提醒计划：报名截止前 1 小时 + 提前 N 分 + 开始 + 结束', () => {
  const plan = planActivityReminders(activity(), FROM);
  assert.deepEqual(plan.map((item) => item.stage), ['signup', 'before:30', 'before:5', 'start', 'end']);
  assert.equal(toMysqlDate(plan[0]!.at), '2026-12-12 19:00:00');
  assert.equal(toMysqlDate(plan[1]!.at), '2026-12-12 19:30:00');
  assert.equal(toMysqlDate(plan[2]!.at), '2026-12-12 19:55:00');
  assert.equal(toMysqlDate(plan[3]!.at), '2026-12-12 20:00:00');
  assert.equal(toMysqlDate(plan[4]!.at), '2026-12-12 22:00:00');
});

test('提醒计划：已经过去的时间点不再排', () => {
  const late = Date.parse('2026-12-12T19:40:00+08:00');
  const plan = planActivityReminders(activity(), late);
  assert.deepEqual(plan.map((item) => item.stage), ['before:5', 'start', 'end']);
});

test('提醒计划：截止时间晚于开始时不排「截止提醒」，避免和开始撞车', () => {
  const plan = planActivityReminders(activity({
    startAt: '2026-12-12 20:00:00',
    signupUntil: '2026-12-12 21:00:00',
  }), FROM);
  assert.deepEqual(plan.map((item) => item.stage), ['before:30', 'before:5', 'start', 'end']);
  assert.equal(toMysqlDate(plan[0]!.at), '2026-12-12 19:30:00');
});

test('活动文案：markdown 带状态/时间/人数，纯文本没有 markdown 符号', () => {
  const stats: ActivityStats = {
    activity: activity(), signed: 8, waitlist: 2, present: 0, absent: 0, canceled: 1, rate: 0,
  };
  const message = activityMessage(activity(), stats);
  assert.match(message.markdown, /^# 🎉 周六副本团/);
  assert.match(message.markdown, /🟢 报名中 · 已报名 8\/20 · 候补 2/);
  assert.match(message.markdown, /12-12 20:00/);
  assert.match(message.markdown, /开始前 30 \/ 5 分钟/);
  assert.match(message.markdown, /带钻石剑/);
  assert.match(message.markdown, /点下面的按钮报名/);
  assert.doesNotMatch(message.plain, /[*#`]/);
});

test('活动文案：三项时间可独立配置显示/隐藏（markdown 与纯文本同步）', () => {
  assert.equal(parseShowDetail('开始,截止'), '101');
  assert.equal(parseShowDetail('全部'), '111');
  assert.equal(parseShowDetail('无'), '000');
  assert.equal(parseShowDetail({ showStart: true, showEnd: false, showSignup: true }), '101');
  assert.equal(parseShowDetail('随便'), null);

  const msg = activityMessage(activity({ showDetail: '101' }), null);
  assert.match(msg.markdown, /\*\*🕗 开始\*\*/);
  assert.doesNotMatch(msg.markdown, /\*\*🏁 结束\*\*/);
  assert.match(msg.markdown, /\*\*⏳ 截止\*\*/);
  assert.match(msg.plain, /开始：/);
  assert.doesNotMatch(msg.plain, /结束：/);
  assert.match(msg.plain, /截止：/);

  const none = activityMessage(activity({ showDetail: '000' }), null);
  assert.doesNotMatch(none.markdown, /🕗 开始|🏁 结束|⏳ 截止/);
  assert.doesNotMatch(none.plain, /开始：|结束：|截止：/);
  assert.match(none.markdown, /🔔 提醒/);
});

test('活动文案：开始/结束提醒的标题与文案', () => {
  const startMsg = activityMessage(activity({ status: 'ongoing' }), null, { stage: 'start' });
  assert.match(startMsg.markdown, /^# 🎬 周六副本团/);
  assert.match(startMsg.markdown, /活动开始啦/);

  const beforeMsg = activityMessage(activity(), null, { stage: 'before:5' });
  assert.match(beforeMsg.markdown, /^# ⏰ 周六副本团/);
  assert.match(beforeMsg.markdown, /还有 5 分钟开始/);

  const endMsg = activityMessage(activity({ status: 'finished' }), null, { stage: 'end' });
  assert.match(endMsg.markdown, /^# 🏁 周六副本团/);
});

test('活动按钮：两行八键、标签不超宽、都带活动编号', () => {
  const rows = activityButtons(activity());
  assert.equal(rows.length, 2);
  assert.equal(rows[0]!.length, 4);
  assert.deepEqual(rows[0]!.map((button) => button.data), [
    '/报名 3', '/退报名 3', '/活动签到 3', '/名单 3',
  ]);
  assert.deepEqual(rows[1]!.map((button) => button.data), [
    '/活动通知 3', '/活动提醒 3', '/活动结束 3', '/活动取消 3',
  ]);
  for (const button of rows.flat()) {
    assert.equal(button.actionType, 2);
    assert.equal(button.enter, true);
    assert.ok(labelWidth(button.label) <= 8, `按钮标签太宽：${button.label}`);
  }
});

test('定时任务内容：认得出活动提醒', () => {
  assert.equal(isActivitySchedule(`${ACTIVITY_PREFIX}:3:before:5`), true);
  assert.equal(isActivitySchedule('morning:daily'), false);
  assert.equal(isActivitySchedule('普通文本'), false);
});

// ---------- 命令联调（内存库） ----------

class MemDb {
  activities: ActivityRow[] = [];
  signups: ActivitySignupRow[] = [];
  schedules: ScheduleRow[] = [];
  templates: ActivityTemplateRow[] = [];
  private seq = 0;

  private nextId(): number { this.seq += 1; return this.seq; }

  async createActivity(input: {
    groupOpenid: string; title: string; description: string; startAt: string;
    endAt?: string; signupUntil?: string; capacity: number; remindBefore: string;
    mentionAll?: number; createdBy: string;
  }): Promise<ActivityRow> {
    const row = activity({
      id: this.nextId(),
      groupOpenid: input.groupOpenid,
      title: input.title,
      description: input.description,
      startAt: input.startAt,
      endAt: input.endAt ?? '',
      signupUntil: input.signupUntil ?? '',
      capacity: input.capacity,
      remindBefore: input.remindBefore,
      mentionAll: input.mentionAll ? 1 : 0,
      createdBy: input.createdBy,
      notifyCount: 0,
    });
    this.activities.push(row);
    return row;
  }

  async getActivity(id: number): Promise<ActivityRow | null> {
    return this.activities.find((row) => row.id === id) ?? null;
  }

  async getGroupActivity(id: number, groupOpenid: string): Promise<ActivityRow | null> {
    return this.activities.find((row) => row.id === id && row.groupOpenid === groupOpenid) ?? null;
  }

  async getLatestActivity(groupOpenid: string): Promise<ActivityRow | null> {
    return this.activities.find((row) => row.groupOpenid === groupOpenid) ?? null;
  }

  async listActivities(groupOpenid: string): Promise<ActivityRow[]> {
    return this.activities.filter((row) => row.groupOpenid === groupOpenid);
  }

  async updateActivity(id: number, patch: Partial<ActivityRow>): Promise<number> {
    const row = this.activities.find((item) => item.id === id);
    if (!row) return 0;
    Object.assign(row, patch);
    return 1;
  }

  async bumpActivityNotify(id: number): Promise<void> {
    const row = this.activities.find((item) => item.id === id);
    if (row) row.notifyCount += 1;
  }

  async getActivitySignup(activityId: number, openid: string): Promise<ActivitySignupRow | null> {
    return this.signups.find((row) => row.activityId === activityId && row.openid === openid) ?? null;
  }

  async listActivitySignups(activityId: number): Promise<ActivitySignupRow[]> {
    return this.signups.filter((row) => row.activityId === activityId);
  }

  async countActivitySignups(activityId: number): Promise<Record<string, number>> {
    const counts: Record<string, number> = { signed: 0, waitlist: 0, present: 0, absent: 0, canceled: 0 };
    for (const row of this.signups) {
      if (row.activityId !== activityId) continue;
      counts[row.status] = (counts[row.status] ?? 0) + 1;
    }
    return counts;
  }

  async activityStats(row: ActivityRow): Promise<ActivityStats> {
    const counts = await this.countActivitySignups(row.id);
    const signed = counts.signed! + counts.present! + counts.absent!;
    return {
      activity: row, signed, waitlist: counts.waitlist!, present: counts.present!,
      absent: counts.absent!, canceled: counts.canceled!,
      rate: signed > 0 ? counts.present! / signed : 0,
    };
  }

  async listActivityStats(groupOpenid: string): Promise<ActivityStats[]> {
    const rows = await this.listActivities(groupOpenid);
    const out: ActivityStats[] = [];
    for (const row of rows) out.push(await this.activityStats(row));
    return out;
  }

  async signupActivity(input: {
    activityId: number; groupOpenid: string; openid: string; name: string; note: string;
  }): Promise<{ ok: boolean; message: string }> {
    const row = this.activities.find((item) => item.id === input.activityId);
    if (!row) return { ok: false, message: '没找到这个活动' };
    const exists = await this.getActivitySignup(input.activityId, input.openid);
    if (exists && exists.status !== 'canceled') return { ok: true, message: '你已经报名过了' };
    this.signups.push({
      id: this.nextId(), activityId: input.activityId, openid: input.openid,
      name: input.name, note: input.note, status: 'signed', signedAt: '',
    });
    return { ok: true, message: '报名成功' };
  }

  async cancelActivitySignup(activityId: number, openid: string): Promise<{ ok: boolean }> {
    const row = this.signups.find((item) => item.activityId === activityId && item.openid === openid);
    if (!row) return { ok: false };
    row.status = 'canceled';
    return { ok: true };
  }

  async setActivitySignupStatus(activityId: number, openid: string, status: ActivitySignupRow['status']): Promise<number> {
    const row = this.signups.find((item) => item.activityId === activityId && item.openid === openid);
    if (!row) return 0;
    row.status = status;
    return 1;
  }

  async getSchedules(): Promise<ScheduleRow[]> { return this.schedules; }

  async addSchedule(input: Omit<ScheduleRow, 'id' | 'lastRun' | 'createdAt'>): Promise<ScheduleRow> {
    const row: ScheduleRow = { ...input, id: this.nextId(), lastRun: '', createdAt: '' };
    this.schedules.push(row);
    return row;
  }

  async deleteSchedule(id: number): Promise<number> {
    const before = this.schedules.length;
    this.schedules = this.schedules.filter((row) => row.id !== id);
    return before - this.schedules.length;
  }

  async saveActivityTemplate(input: {
    groupOpenid: string; name: string; title: string; description: string; durationMin: number;
    capacity: number; remindBefore: string; mentionAll: number; createdBy: string;
  }): Promise<ActivityTemplateRow> {
    const exists = this.templates.find((row) => row.groupOpenid === input.groupOpenid && row.name === input.name);
    if (exists) {
      Object.assign(exists, input);
      return exists;
    }
    const row: ActivityTemplateRow = { ...input, id: this.nextId(), useCount: 0, createdAt: '' };
    this.templates.push(row);
    return row;
  }

  async listActivityTemplates(groupOpenid: string): Promise<ActivityTemplateRow[]> {
    return this.templates.filter((row) => row.groupOpenid === groupOpenid);
  }

  async getActivityTemplate(groupOpenid: string, key: number | string): Promise<ActivityTemplateRow | null> {
    const id = Number(key);
    if (Number.isInteger(id) && id > 0) {
      return this.templates.find((row) => row.id === id && row.groupOpenid === groupOpenid) ?? null;
    }
    return this.templates.find(
      (row) => row.groupOpenid === groupOpenid && row.name.toLowerCase() === String(key).toLowerCase(),
    ) ?? null;
  }

  async deleteActivityTemplate(id: number, groupOpenid: string): Promise<number> {
    const before = this.templates.length;
    this.templates = this.templates.filter((row) => !(row.id === id && row.groupOpenid === groupOpenid));
    return before - this.templates.length;
  }

  async bumpActivityTemplateUse(id: number): Promise<void> {
    const row = this.templates.find((item) => item.id === id);
    if (row) row.useCount += 1;
  }

  async recordCommand(): Promise<void> {}
}

function makeCtx(content: string, user = 'U1'): MessageContext {
  return {
    scene: 'group', eventId: 'e1', msgId: `in-${content}-${user}`, targetOpenid: 'G1',
    userOpenid: user, authorName: '南瓜', content, rawContent: content,
    timestamp: '', attachments: [], isBot: false, dedupeKey: `act-${content}-${user}`, payload: { op: 0 },
  };
}

function setup() {
  const config = loadConfig({ dryRun: true }, {
    ...process.env, QQBOT_HTTP_PORT: '0', QQBOT_HTTP_TOKEN: '', QQBOT_DB_ENABLED: 'false',
  });
  config.adminUsers.add('U1');
  config.adminUsers.add('U2');
  config.adminUsers.add('U3');
  const db = new MemDb();
  const bot = new QQBot(config, logger);
  const router = new Router(config, logger);
  registerActivityCommands(router, db as unknown as BotDatabase);
  const sent: OutgoingMessage[] = [];
  const replies: string[] = [];
  (bot.api as any).sendGroupMessage = async (_openid: string, message: OutgoingMessage) => {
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

test('活动发起：落库 + 自动排 5 个提醒 + 群发带按钮的通知', async () => {
  const { db, bot, router, sent } = setup();
  await router.handle(makeCtx('/活动发起 周六副本团 | +120 | 20 | 带钻石剑'), bot);

  assert.equal(db.activities.length, 1);
  const created = db.activities[0]!;
  assert.equal(created.title, '周六副本团');
  assert.equal(created.capacity, 20);
  assert.equal(created.status, 'open');

  assert.equal(db.schedules.length, 5);
  assert.deepEqual(
    db.schedules.map((row) => row.content.split(':').slice(2).join(':')),
    ['signup', 'before:30', 'before:5', 'start', 'end'],
  );
  for (const row of db.schedules) {
    assert.equal(row.scene, 'group');
    assert.equal(row.openid, 'G1');
    assert.equal(row.kind, 'at');
  }

  const message = sent.at(-1)!;
  assert.equal(message.msg_type, 2);
  assert.match(message.markdown?.content ?? '', /周六副本团/);
  const rows = message.keyboard?.content?.rows ?? [];
  assert.equal(rows.length, 2);
  assert.equal(rows[0]?.buttons.length, 4);
});

test('活动发起：非管理员会被挡住', async () => {
  const { db, bot, router, replies } = setup();
  await router.handle(makeCtx('/活动发起 偷偷开团 | +120', 'U9'), bot);
  assert.equal(db.activities.length, 0);
  assert.match(replies[0] ?? '', /管理员/);
});

test('报名：不写编号自动认最新活动，重复报名有提示', async () => {
  const { db, bot, router, replies } = setup();
  await router.handle(makeCtx('/活动发起 周六副本团 | +120 | 20'), bot);
  await router.handle(makeCtx('/报名', 'U2'), bot);
  await router.handle(makeCtx('/报名', 'U3'), bot);
  assert.equal(db.signups.length, 2);
  assert.equal(db.signups[0]!.openid, 'U2');

  await router.handle(makeCtx('/报名', 'U2'), bot);
  assert.match(replies.at(-1) ?? '', /已经报名过|报名成功/);
  assert.equal(db.signups.length, 2);
});

test('名单：按状态分组展示，人数统计正确', async () => {
  const { db, bot, router, sent } = setup();
  await router.handle(makeCtx('/活动发起 周六副本团 | +120 | 20'), bot);
  await router.handle(makeCtx('/报名 1', 'U2'), bot);
  await router.handle(makeCtx('/报名 1', 'U3'), bot);
  await router.handle(makeCtx('/活动签到 1', 'U2'), bot);

  await router.handle(makeCtx('/名单 1', 'U2'), bot);
  const message = sent.at(-1)!;
  const text = message.markdown?.content ?? '';
  assert.match(text, /已报名 2\/20/);
  assert.match(text, /签到 1/);
  assert.match(text, /✅ 1\. \*\*南瓜\*\*/);
  assert.match(text, /🎟 2\. \*\*南瓜\*\*/);
});

test('活动取消：状态变 canceled，并清掉所有提醒', async () => {
  const { db, bot, router } = setup();
  await router.handle(makeCtx('/活动发起 周六副本团 | +120'), bot);
  assert.equal(db.schedules.length, 5);
  await router.handle(makeCtx('/活动取消 1 临时有事'), bot);
  assert.equal(db.activities[0]!.status, 'canceled');
  assert.equal(db.schedules.length, 0);
});

test('活动结束：状态变 finished，并清掉未触发的提醒', async () => {
  const { db, bot, router } = setup();
  await router.handle(makeCtx('/活动发起 周六副本团 | +120'), bot);
  await router.handle(makeCtx('/活动结束 1'), bot);
  assert.equal(db.activities[0]!.status, 'finished');
  assert.equal(db.schedules.length, 0);
});

test('活动提醒：重设分钟数会重建提醒', async () => {
  const { db, bot, router } = setup();
  await router.handle(makeCtx('/活动发起 周六副本团 | +180'), bot);
  await router.handle(makeCtx('/活动提醒 1 60,10'), bot);
  assert.equal(db.activities[0]!.remindBefore, '60,10');
  const stages = db.schedules.map((row) => row.content.split(':').slice(2).join(':'));
  assert.deepEqual(stages, ['signup', 'before:60', 'before:10', 'start', 'end']);
});

test('定时提醒：活动已结束时跳过，不再发送', async () => {
  const db = new MemDb();
  db.activities.push(activity({ id: 9, status: 'finished' }));
  let called = 0;
  const bot = { sendTo: async () => { called += 1; return {}; } } as unknown as QQBot;
  const row: ScheduleRow = {
    id: 1, scene: 'group', openid: 'G1', kind: 'at', spec: '',
    content: 'activity:9:before:5', enabled: true, nextRun: '', lastRun: '', createdBy: '', createdAt: '',
  };
  assert.equal(await sendActivityReminder(bot, db as unknown as BotDatabase, row), 'skip');
  assert.equal(called, 0);
});

// ---------- @全体成员 / 模板 ----------

test('@全体成员：从标题和说明里抠出来，不污染标题', () => {
  const stripped = extractMentionAll('周六副本团 @全体 | 明天 20:00');
  assert.equal(stripped.mentionAll, true);
  assert.doesNotMatch(stripped.text, /@全体/);

  const parsed = parseActivityDraft('周六副本团 @全体 | 明天 20:00 | 20 | 别迟到', FROM);
  assert.ok(parsed.ok);
  if (!parsed.ok) return;
  assert.equal(parsed.draft.mentionAll, true);
  assert.equal(parsed.draft.title, '周六副本团');
  assert.equal(parsed.draft.capacity, 20);
  assert.equal(parsed.draft.description, '别迟到');
});

test('@全体成员：发起通知带标签，只有「开始」提醒才 at', () => {
  const row = activity({ mentionAll: 1 });
  assert.match(activityMessage(row, null).markdown, /^<qqbot-at-everyone \/>/);
  assert.match(activityMessage(row, null, { stage: 'start' }).markdown, /<qqbot-at-everyone \/>/);
  assert.doesNotMatch(activityMessage(row, null, { stage: 'before:5' }).markdown, /qqbot-at-everyone/);
  assert.doesNotMatch(activityMessage(row, null, { stage: 'end' }).markdown, /qqbot-at-everyone/);
  // 没配就不 at；通知可以临时强制 at
  assert.doesNotMatch(activityMessage(activity(), null).markdown, /qqbot-at-everyone/);
  assert.match(activityMessage(activity(), null, { mentionAll: true }).markdown, /qqbot-at-everyone/);
});

test('模板默认时间：19:00 用今天 20:00，太靠近就顺到明天', () => {
  assert.equal(toMysqlDate(defaultTemplateStart(Date.parse('2026-12-10T19:00:00+08:00'))), '2026-12-10 20:00:00');
  assert.equal(toMysqlDate(defaultTemplateStart(Date.parse('2026-12-10T19:50:00+08:00'))), '2026-12-11 20:00:00');
  assert.equal(toMysqlDate(defaultTemplateStart(Date.parse('2026-12-10T20:10:00+08:00'))), '2026-12-11 20:00:00');
});

test('内置模板：名字和 key 都能找', () => {
  assert.equal(BUILTIN_TEMPLATES.length, 6);
  assert.equal(findBuiltinTemplate('副本团')?.key, 'dungeon');
  assert.equal(findBuiltinTemplate('DUNGEON')?.name, '副本团');
  assert.equal(findBuiltinTemplate('不存在的模板'), null);
});

test('模板列表：内置全在，按钮指向 /活动模板用', async () => {
  const { bot, router, sent } = setup();
  await router.handle(makeCtx('/活动模板'), bot);
  const message = sent.at(-1)!;
  const text = message.markdown?.content ?? '';
  for (const item of BUILTIN_TEMPLATES) assert.ok(text.includes(item.name), `模板列表缺 ${item.name}`);
  const rows = message.keyboard?.content?.rows ?? [];
  assert.equal(rows.length, 2);
  assert.equal(rows[0]?.buttons.length, 3);
  assert.match(rows[0]!.buttons[0]!.action.data ?? '', /^\/活动模板用 /);
});

test('模板用：一键创建 + 排提醒 + 按模板带 @全体', async () => {
  const { db, bot, router, sent } = setup();
  await router.handle(makeCtx('/活动模板用 周末比赛 明天 20:00'), bot);

  assert.equal(db.activities.length, 1);
  const created = db.activities[0]!;
  assert.equal(created.title, '周末 PVP 比赛');
  assert.equal(created.capacity, 32);
  assert.equal(created.mentionAll, 1);
  assert.equal(created.status, 'open');
  assert.equal(db.schedules.length, 6);

  const message = sent.at(-1)!;
  assert.match(message.markdown?.content ?? '', /模板「周末比赛」一键发起/);
  assert.match(message.markdown?.content ?? '', /<qqbot-at-everyone \/>/);
});

test('模板用：本群自存模板优先，用过会计数', async () => {
  const { db, bot, router, replies } = setup();
  await router.handle(makeCtx('/活动发起 自存团 | 明天 20:00~23:00 | 10 | 自带装备'), bot);
  await router.handle(makeCtx('/活动模板存 自个团 1', 'U2'), bot);
  assert.equal(db.templates.length, 1);
  assert.equal(db.templates[0]!.durationMin, 180);
  assert.match(replies.at(-1) ?? '', /已存为模板/);

  await router.handle(makeCtx('/活动模板用 自个团 明天 21:00', 'U3'), bot);
  assert.equal(db.activities.length, 2);
  assert.equal(db.activities[1]!.title, '自存团');
  assert.equal(db.activities[1]!.capacity, 10);
  assert.equal(db.templates[0]!.useCount, 1);
});

test('模板删：内置删不掉，自存能删', async () => {
  const { db, bot, router, replies } = setup();
  await router.handle(makeCtx('/活动模板删 副本团'), bot);
  assert.match(replies.at(-1) ?? '', /内置模板删不掉/);

  await router.handle(makeCtx('/活动发起 自存团 | +180', 'U2'), bot);
  await router.handle(makeCtx('/活动模板存 临时团 1', 'U3'), bot);
  await router.handle(makeCtx('/活动模板删 临时团', 'U2'), bot);
  assert.equal(db.templates.length, 0);
  assert.match(replies.at(-1) ?? '', /已删除模板/);
});
