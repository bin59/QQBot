import assert from 'node:assert/strict';
import test from 'node:test';
import { Logger } from '../src/logger';
import type {
  ActivityRow, ActivitySignupRow, ActivityStats, ActivityTemplateRow, ScheduleRow,
} from '../src/db';
import type { BotDatabase } from '../src/db';
import type { QQBot } from '../src/bot';
import type { OutgoingMessage } from '../src/types';
import { handleActivityApi } from '../src/features/activityapi';
import { toMysqlDate } from '../src/timeutil';

const logger = new Logger('error');

function activity(patch: Partial<ActivityRow> = {}): ActivityRow {
  return {
    id: 1,
    groupOpenid: 'G1',
    title: '周六副本团',
    description: '带钻石剑',
    // 动态取三天后的日期，免得测试跑到今天之后提醒计划全被判成过期
    startAt: `${toMysqlDate(Date.now() + 3 * 86_400_000).slice(0, 10)} 20:00:00`,
    endAt: `${toMysqlDate(Date.now() + 3 * 86_400_000).slice(0, 10)} 22:00:00`,
    signupUntil: `${toMysqlDate(Date.now() + 3 * 86_400_000).slice(0, 10)} 20:00:00`,
    capacity: 20,
    status: 'open',
    remindBefore: '30,5',
    mentionAll: 0,
    createdBy: 'web',
    notifyCount: 0,
    createdAt: '2026-12-10 12:00:00',
    ...patch,
  };
}

/** 只实现接口会用到的那些方法，够跑就行。 */
function makeDb() {
  const activities: ActivityRow[] = [];
  const signups: ActivitySignupRow[] = [];
  const templates: ActivityTemplateRow[] = [];
  const schedules: ScheduleRow[] = [];
  let seq = 0;

  const db = {
    activities,
    signups,
    templates,
    schedules,
    async createActivity(input: any): Promise<ActivityRow> {
      seq += 1;
      const row = activity({
        id: seq,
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
      });
      activities.push(row);
      return row;
    },
    async getActivity(id: number): Promise<ActivityRow | null> {
      return activities.find((row) => row.id === id) ?? null;
    },
    async listAllActivities(statuses: string[] = [], limit = 100, offset = 0, groupOpenid = ''): Promise<ActivityRow[]> {
      const rows = activities
        .filter((row) => !groupOpenid || row.groupOpenid === groupOpenid)
        .filter((row) => statuses.length === 0 || statuses.includes(row.status));
      return rows.slice(offset, offset + limit);
    },
    async countAllActivities(): Promise<number> { return activities.length; },
    async activityOverview(): Promise<any> {
      const out = { open: 0, closed: 0, ongoing: 0, finished: 0, canceled: 0, signups: 0, present: 0, rate: 0 };
      for (const row of activities) (out as any)[row.status] = ((out as any)[row.status] ?? 0) + 1;
      out.signups = signups.filter((row) => row.status !== 'canceled' && row.status !== 'waitlist').length;
      out.present = signups.filter((row) => row.status === 'present').length;
      out.rate = out.signups > 0 ? out.present / out.signups : 0;
      return out;
    },
    async getGroups(): Promise<any[]> {
      return [{ groupOpenid: 'G1', name: '南瓜生存服群', groupCode: '1105621074', memberCount: 42 }];
    },
    async activityStats(row: ActivityRow): Promise<ActivityStats> {
      const mine = signups.filter((item) => item.activityId === row.id);
      const counts = (status: string) => mine.filter((item) => item.status === status).length;
      const signed = counts('signed') + counts('present') + counts('absent');
      return {
        activity: row,
        signed,
        waitlist: counts('waitlist'),
        present: counts('present'),
        absent: counts('absent'),
        canceled: counts('canceled'),
        rate: signed > 0 ? counts('present') / signed : 0,
      };
    },
    async listActivitySignups(activityId: number): Promise<ActivitySignupRow[]> {
      return signups.filter((row) => row.activityId === activityId);
    },
    async updateActivity(id: number, patch: Partial<ActivityRow>): Promise<number> {
      const row = activities.find((item) => item.id === id);
      if (!row) return 0;
      Object.assign(row, patch);
      return 1;
    },
    async deleteActivity(id: number): Promise<number> {
      const before = signups.length;
      const index = activities.findIndex((row) => row.id === id);
      if (index >= 0) activities.splice(index, 1);
      return before - signups.filter((row) => row.activityId !== id).length;
    },
    async saveActivityTemplate(input: any): Promise<ActivityTemplateRow> {
      const exists = templates.find((row) => row.groupOpenid === input.groupOpenid && row.name === input.name);
      if (exists) { Object.assign(exists, input); return exists; }
      const row: ActivityTemplateRow = { ...input, id: templates.length + 1, useCount: 0, createdAt: '' };
      templates.push(row);
      return row;
    },
    async listActivityTemplates(groupOpenid: string): Promise<ActivityTemplateRow[]> {
      return templates.filter((row) => row.groupOpenid === groupOpenid);
    },
    async getActivityTemplate(groupOpenid: string, key: number | string): Promise<ActivityTemplateRow | null> {
      const id = Number(key);
      if (Number.isInteger(id) && id > 0) {
        return templates.find((row) => row.id === id && row.groupOpenid === groupOpenid) ?? null;
      }
      return templates.find(
        (row) => row.groupOpenid === groupOpenid && row.name.toLowerCase() === String(key).toLowerCase(),
      ) ?? null;
    },
    async deleteActivityTemplate(id: number, groupOpenid: string): Promise<number> {
      const before = templates.length;
      const index = templates.findIndex((row) => row.id === id && row.groupOpenid === groupOpenid);
      if (index >= 0) templates.splice(index, 1);
      return before - templates.length;
    },
    async bumpActivityTemplateUse(id: number): Promise<void> {
      const row = templates.find((item) => item.id === id);
      if (row) row.useCount += 1;
    },
    async bumpActivityNotify(id: number): Promise<void> {
      const row = activities.find((item) => item.id === id);
      if (row) row.notifyCount += 1;
    },
    async signupActivity(input: any): Promise<any> {
      const exists = signups.find((row) => row.activityId === input.activityId && row.openid === input.openid);
      if (exists && exists.status !== 'canceled') return { ok: true, message: '已经报名过了' };
      signups.push({
        id: signups.length + 1, activityId: input.activityId, openid: input.openid,
        name: input.name, note: input.note, status: 'signed', signedAt: '',
      });
      return { ok: true, message: '报名成功' };
    },
    async cancelActivitySignup(activityId: number, openid: string): Promise<any> {
      const row = signups.find((item) => item.activityId === activityId && item.openid === openid);
      if (!row) return { ok: false };
      row.status = 'canceled';
      return { ok: true };
    },
    async setActivitySignupStatus(activityId: number, openid: string, status: any): Promise<number> {
      const row = signups.find((item) => item.activityId === activityId && item.openid === openid);
      if (!row) return 0;
      row.status = status;
      return 1;
    },
    async getSchedules(): Promise<ScheduleRow[]> { return schedules; },
    async addSchedule(input: Omit<ScheduleRow, 'id' | 'lastRun' | 'createdAt'>): Promise<ScheduleRow> {
      const row: ScheduleRow = { ...input, id: schedules.length + 1, lastRun: '', createdAt: '' };
      schedules.push(row);
      return row;
    },
    async deleteSchedule(id: number): Promise<number> {
      const before = schedules.length;
      const index = schedules.findIndex((row) => row.id === id);
      if (index >= 0) schedules.splice(index, 1);
      return before - schedules.length;
    },
  };
  return db;
}

function makeBot() {
  const sent: OutgoingMessage[] = [];
  const bot = {
    async sendTo(_scene: string, _openid: string, message: OutgoingMessage) {
      sent.push(message);
      return { id: `M${sent.length}` };
    },
  } as unknown as QQBot;
  return { bot, sent };
}

async function call(
  db: ReturnType<typeof makeDb>,
  bot: QQBot,
  patch: Partial<Parameters<typeof handleActivityApi>[0]>,
) {
  return handleActivityApi({
    method: 'GET',
    pathname: '/api/activities',
    query: new URLSearchParams(),
    body: {},
    bot,
    db: db as unknown as BotDatabase,
    log: logger,
    ...patch,
  });
}

test('后台列表：活动带统计、概览与群列表', async () => {
  const db = makeDb();
  const { bot } = makeBot();
  db.activities.push(activity({ id: 7, mentionAll: 1 }));
  db.signups.push({
    id: 1, activityId: 7, openid: 'u1', name: '甲', note: '', status: 'present', signedAt: '2026-12-10 12:00:00',
  });

  const result = await call(db, bot, {});
  assert.ok(result);
  assert.equal(result!.status, 200);
  const data = result!.data as any;
  assert.equal(data.ok, true);
  assert.equal(data.activities.length, 1);
  assert.equal(data.activities[0].mentionAll, 1);
  assert.equal(data.activities[0].stats.present, 1);
  assert.equal(data.overview.open, 1);
  assert.equal(data.overview.rate, 1);
  assert.equal(data.groups[0].name, '南瓜生存服群');
});

test('后台详情：不存在的编号回 404，正常编号带名单与提醒计划', async () => {
  const db = makeDb();
  const { bot } = makeBot();
  assert.equal((await call(db, bot, { pathname: '/api/activity/detail', query: new URLSearchParams('id=99') }))!.status, 404);

  db.activities.push(activity({ id: 5 }));
  const result = await call(db, bot, { pathname: '/api/activity/detail', query: new URLSearchParams('id=5') });
  const data = result!.data as any;
  assert.equal(data.activity.id, 5);
  assert.equal(data.plan.length, 5);
  assert.ok(data.templates.length === 0);
});

test('后台新建：校验时间、落库、排提醒、群发带 @全体', async () => {
  const db = makeDb();
  const { bot, sent } = makeBot();
  const startAt = toMysqlDate(Date.now() + 3 * 3_600_000).replace(' ', 'T').slice(0, 16);

  const bad = await call(db, bot, {
    method: 'POST',
    pathname: '/api/activity/create',
    body: { groupOpenid: 'G1', title: '后台团', startAt: '昨天 20:00' },
  });
  assert.equal(bad!.status, 400);

  const result = await call(db, bot, {
    method: 'POST',
    pathname: '/api/activity/create',
    body: {
      groupOpenid: 'G1', title: '后台团', startAt, durationMin: 90, capacity: 12,
      remindBefore: '30,5', mentionAll: true, notify: true, description: '后台开的',
    },
  });
  assert.equal(result!.status, 200);
  const data = result!.data as any;
  assert.equal(data.activity.title, '后台团');
  assert.equal(data.activity.capacity, 12);
  assert.equal(data.activity.mentionAll, 1);
  assert.equal(data.scheduled, 5);
  assert.equal(db.schedules.length, 5);
  assert.equal(sent.length, 1);
  assert.match(sent[0]!.markdown?.content ?? '', /qqbot-at-everyone/);
  assert.match(sent[0]!.markdown?.content ?? '', /后台团/);
});

test('后台名单：补录 / 签到 / 移除都会回统计', async () => {
  const db = makeDb();
  const { bot } = makeBot();
  db.activities.push(activity({ id: 3 }));

  db.signups.push({
    id: 1, activityId: 3, openid: 'u1', name: '甲', note: '', status: 'signed', signedAt: '',
  });
  const marked = await call(db, bot, {
    method: 'POST',
    pathname: '/api/activity/signup/status',
    body: { id: 3, openid: 'u1', status: 'present' },
  });
  assert.equal((marked!.data as any).stats.present, 1);

  const badStatus = await call(db, bot, {
    method: 'POST',
    pathname: '/api/activity/signup/status',
    body: { id: 3, openid: 'u1', status: '乱写' },
  });
  assert.equal(badStatus!.status, 400);

  const removed = await call(db, bot, {
    method: 'POST',
    pathname: '/api/activity/signup/remove',
    body: { id: 3, openid: 'u1' },
  });
  assert.equal(removed!.status, 200);
});

test('后台模板：列表带内置，一键开按模板参数落库并群发', async () => {
  const db = makeDb();
  const { bot, sent } = makeBot();

  const listed = await call(db, bot, {
    pathname: '/api/activity/templates',
    query: new URLSearchParams('groupOpenid=G1'),
  });
  const listData = listed!.data as any;
  assert.equal(listData.builtin.length, 6);
  assert.equal(listData.custom.length, 0);

  const used = await call(db, bot, {
    method: 'POST',
    pathname: '/api/activity/template/use',
    body: { groupOpenid: 'G1', key: '副本团', notify: true },
  });
  assert.equal(used!.status, 200);
  const usedData = used!.data as any;
  assert.equal(usedData.activity.title, '副本团');
  assert.equal(usedData.activity.capacity, 20);
  assert.equal(usedData.scheduled, 6);
  assert.equal(sent.length, 1);

  const missing = await call(db, bot, {
    method: 'POST',
    pathname: '/api/activity/template/use',
    body: { groupOpenid: 'G1', key: '不存在的模板' },
  });
  assert.equal(missing!.status, 404);
});

test('后台：非活动路径不接管', async () => {
  const db = makeDb();
  const { bot } = makeBot();
  assert.equal(await call(db, bot, { pathname: '/api/settings' }), null);
});
