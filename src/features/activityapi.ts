/**
 * 网页后台的活动接口：列表 / 详情 / 新建 / 改 / 通知 / 名单操作 / 模板。
 *
 * 都挂在 `/api/activity...` 下，由 http.ts 统一拦截后交给这里，避免主文件继续膨胀。
 * 全部返回「纯数据」，发群消息仍然走 bot.sendTo，跟群内命令用的是同一套文案。
 */
import type { QQBot } from '../bot';
import type { Logger } from '../logger';
import type {
  ActivityRow, ActivitySignupStatus, ActivityStatus, ActivityTemplateRow, BotDatabase,
} from '../db';
import type { ButtonSpec } from '../messages';
import type { OutgoingMessage, Scene } from '../types';
import { withKeyboard } from '../messages';
import { normalizeSignupOptions, optionBreakdown, parseSignupOptionText, signupOptionLabelsOf } from '../activityOptions';
import { parseLocal, parseRemindMinutes, toMysqlDate } from '../timeutil';
import {
  BUILTIN_TEMPLATES,
  DEFAULT_DURATION,
  activityButtons,
  activityMessage,
  clearActivitySchedules,
  findBuiltinTemplate,
  parseActivityTime,
  parseShowDetail,
  planActivityReminders,
  scheduleActivityReminders,
  templateSummary,
} from './activity';

export interface ActivityApiInput {
  method: string;
  pathname: string;
  query: URLSearchParams;
  body: Record<string, unknown>;
  bot: QQBot;
  db: BotDatabase;
  log: Logger;
}

export interface ActivityApiResult {
  status: number;
  data: unknown;
}

const STATUSES: ActivityStatus[] = ['open', 'closed', 'ongoing', 'finished', 'canceled'];
const SIGNUP_STATUSES: ActivitySignupStatus[] = ['signed', 'waitlist', 'present', 'absent', 'canceled'];

const SIGNUP_LABEL: Record<ActivitySignupStatus, string> = {
  signed: '已报名',
  waitlist: '候补',
  present: '已签到',
  absent: '缺席',
  canceled: '已取消',
};

function ok(data: Record<string, unknown>): ActivityApiResult {
  return { status: 200, data: { ok: true, ...data } };
}

function fail(status: number, error: string): ActivityApiResult {
  return { status, data: { ok: false, error } };
}

/** 'datetime-local' 值 → 'YYYY-MM-DD HH:mm:ss'（东八区墙上时间）。 */
function sqlTime(value: unknown): string | null {
  const text = String(value ?? '').trim();
  if (!text) return null;
  const ms = parseLocal(text);
  return ms === null ? null : toMysqlDate(ms);
}

function parseId(value: unknown): number {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : 0;
}

/** 后台发出的一条活动消息：markdown + 按钮，失败退纯文本 + 按钮。 */
async function pushActivity(
  bot: QQBot,
  groupOpenid: string,
  activity: ActivityRow,
  stats: Awaited<ReturnType<BotDatabase['activityStats']>>,
  options: { notice?: string; mentionAll?: boolean },
): Promise<'markdown' | 'plain'> {
  const message = activityMessage(activity, stats, options);
  const buttons: ButtonSpec[][] = activityButtons(activity);
  try {
    const rich: OutgoingMessage = withKeyboard(message.markdown, buttons, { markdown: true });
    await bot.sendTo('group' as Scene, groupOpenid, rich);
    return 'markdown';
  } catch {
    await bot.sendTo('group' as Scene, groupOpenid, withKeyboard(message.plain, buttons, { markdown: false }));
    return 'plain';
  }
}

function templateOut(row: ActivityTemplateRow): Record<string, unknown> {
  return {
    ...row,
    remindList: parseRemindMinutes(row.remindBefore),
    summary: templateSummary({
      durationMin: row.durationMin,
      capacity: row.capacity,
      remindBefore: parseRemindMinutes(row.remindBefore),
      mentionAll: row.mentionAll === 1,
    }),
  };
}

export async function handleActivityApi(input: ActivityApiInput): Promise<ActivityApiResult | null> {
  const { method, pathname, query, body, bot, db, log } = input;
  const path = pathname.replace(/\/+$/, '');
  if (!path.startsWith('/api/activit')) return null;

  try {
    // ---------- 列表 ----------
    if (method === 'GET' && (path === '/api/activities' || path === '/api/activity/list')) {
      const groupOpenid = String(query.get('groupOpenid') ?? '').trim();
      const statusText = String(query.get('status') ?? '').trim();
      const statuses = statusText
        ? statusText.split(',').map((item) => item.trim()).filter((item): item is ActivityStatus => STATUSES.includes(item as ActivityStatus))
        : [];
      const limit = Math.max(1, Math.min(200, Number(query.get('limit') ?? 60) || 60));
      const offset = Math.max(0, Number(query.get('offset') ?? 0) || 0);

      const rows = await db.listAllActivities(statuses, limit, offset, groupOpenid);
      const total = await db.countAllActivities(statuses, groupOpenid);
      const overview = await db.activityOverview(groupOpenid);
      const groups = await db.getGroups();
      const stats = await Promise.all(rows.map((row) => db.activityStats(row)));
      return ok({
        total,
        overview,
        groups: groups.map((group) => ({
          groupOpenid: group.groupOpenid,
          name: group.name || '',
          groupCode: group.groupCode || '',
          memberCount: group.memberCount ?? 0,
        })),
        activities: rows.map((row, index) => ({
          ...row,
          stats: stats[index],
        })),
      });
    }

    // ---------- 详情 ----------
    if (method === 'GET' && path === '/api/activity/detail') {
      const id = parseId(query.get('id'));
      if (!id) return fail(400, '需要有效的 id');
      const activity = await db.getActivity(id);
      if (!activity) return fail(404, '没找到这个活动');
      const stats = await db.activityStats(activity);
      const signups = await db.listActivitySignups(id, [], 1000);
      const options = normalizeSignupOptions(activity.signupOptions?.trim() || '').options;
      return ok({
        activity,
        stats,
        signupOptions: options,
        optionStats: optionBreakdown(signups, options),
        signups: signups.map((row) => ({
          ...row,
          optionLabels: signupOptionLabelsOf(row.options ?? '', options),
          statusLabel: SIGNUP_LABEL[row.status] ?? row.status,
        })),
        plan: planActivityReminders(activity).map((item) => ({ stage: item.stage, label: item.label, at: toMysqlDate(item.at) })),
        templates: (await db.listActivityTemplates(activity.groupOpenid, 50)).map(templateOut),
      });
    }

    // ---------- 新建 ----------
    if (method === 'POST' && path === '/api/activity/create') {
      const groupList = Array.isArray(body.groupOpenids)
        ? body.groupOpenids.map((v) => String(v ?? '').trim()).filter(Boolean)
        : String(body.groupOpenid ?? '').split(',').map((v) => v.trim()).filter(Boolean);
      if (!groupList.length) return fail(400, '需要至少选一个群');
      const groupOpenid = groupList[0]!;
      const title = String(body.title ?? '').trim();
      if (!title) return fail(400, '活动要有标题');

      const startAt = sqlTime(body.startAt) ?? sqlTime(body.time);
      if (!startAt) return fail(400, '开始时间看不懂，格式 2026-12-12T20:00');
      const startMs = parseLocal(startAt)!;
      if (startMs <= Date.now() + 60_000) return fail(400, '开始时间至少要比现在晚 1 分钟');

      const durationMin = Math.max(15, Math.min(24 * 60, Number(body.durationMin ?? 120) || 120));
      const endAt = sqlTime(body.endAt) ?? toMysqlDate(startMs + durationMin * 60_000);
      const signupUntil = sqlTime(body.signupUntil) ?? startAt;
      const capacity = Math.max(0, Math.min(10_000, Number(body.capacity ?? 0) || 0));
      const remind = parseRemindMinutes(String(body.remindBefore ?? '30,5'));
      const mentionAll = body.mentionAll ? 1 : 0;
      const showDetail = parseShowDetail(body.showDetail)
        ?? parseShowDetail({ showStart: body.showStart, showEnd: body.showEnd, showSignup: body.showSignup })
        ?? '111';

      const signupOptions = normalizeSignupOptions(body.signupOptions).json;
      const created: ActivityRow[] = [];
      let scheduled = 0;
      let pushed: 'markdown' | 'plain' | 'skipped' = 'skipped';
      for (const gid of [...new Set(groupList)].slice(0, 20)) {
        const activity = await db.createActivity({
          groupOpenid: gid,
          title,
          description: String(body.description ?? '').slice(0, 500),
          startAt,
          endAt,
          signupUntil,
          capacity,
          remindBefore: (remind.length > 0 ? remind : [30, 5]).join(','),
          mentionAll,
          showDetail,
          signupOptions,
          createdBy: String(body.createdBy ?? 'web'),
        });
        created.push(activity);
        scheduled += await scheduleActivityReminders(db, activity);
        if (body.notify) {
          try {
            await db.bumpActivityNotify(activity.id);
            const result = await pushActivity(bot, gid, activity, await db.activityStats(activity), {
              notice: '> 由管理后台发起 · 点下面按钮报名',
            });
            if (pushed === 'skipped') pushed = result;
          } catch (error) {
            log.warn('后台发起活动群发失败', { id: activity.id, error: String(error) });
          }
        }
      }
      return ok({ activity: created[0], activities: created, scheduled, pushed });
    }

    // ---------- 修改 ----------
    if (method === 'POST' && path === '/api/activity/update') {
      const id = parseId(body.id);
      if (!id) return fail(400, '需要有效的 id');
      const activity = await db.getActivity(id);
      if (!activity) return fail(404, '没找到这个活动');

      const patch: Parameters<BotDatabase['updateActivity']>[1] = {};
      let rebuilt = false;
      if (body.title !== undefined) patch.title = String(body.title).slice(0, 120);
      if (body.description !== undefined) patch.description = String(body.description).slice(0, 1000);
      if (body.capacity !== undefined) patch.capacity = Math.max(0, Math.min(10_000, Number(body.capacity) || 0));
      if (body.remindBefore !== undefined) {
        const remind = parseRemindMinutes(String(body.remindBefore));
        if (remind.length > 0) {
          patch.remindBefore = remind.join(',');
          rebuilt = true;
        }
      }
      if (body.mentionAll !== undefined) patch.mentionAll = body.mentionAll ? 1 : 0;
      if (body.signupOptions !== undefined) patch.signupOptions = normalizeSignupOptions(body.signupOptions).json;
      const showDetail = parseShowDetail(body.showDetail)
        ?? parseShowDetail({ showStart: body.showStart, showEnd: body.showEnd, showSignup: body.showSignup });
      if (showDetail !== null) patch.showDetail = showDetail;
      if (body.startAt !== undefined) {
        const startAt = sqlTime(body.startAt);
        if (!startAt) return fail(400, '开始时间看不懂');
        const startMs = parseLocal(startAt)!;
        const durationMin = Math.max(15, Math.min(24 * 60, Number(body.durationMin ?? 120) || 120));
        patch.startAt = startAt;
        patch.endAt = sqlTime(body.endAt) ?? toMysqlDate(startMs + durationMin * 60_000);
        patch.signupUntil = sqlTime(body.signupUntil) ?? startAt;
        rebuilt = true;
      } else if (body.endAt !== undefined) {
        patch.endAt = sqlTime(body.endAt);
        rebuilt = true;
      }
      if (body.status !== undefined && STATUSES.includes(body.status as ActivityStatus)) {
        patch.status = body.status as ActivityStatus;
      }

      await db.updateActivity(id, patch);
      const fresh = await db.getActivity(id);
      if (!fresh) return fail(500, '改完读取失败');
      if (rebuilt) await scheduleActivityReminders(db, fresh);
      if (patch.status === 'finished' || patch.status === 'canceled') await clearActivitySchedules(db, id);
      return ok({ activity: fresh, rebuilt });
    }

    // ---------- 通知 ----------
    if (method === 'POST' && path === '/api/activity/notify') {
      const id = parseId(body.id);
      if (!id) return fail(400, '需要有效的 id');
      const activity = await db.getActivity(id);
      if (!activity) return fail(404, '没找到这个活动');
      if (activity.status === 'canceled' || activity.status === 'finished') return fail(400, '活动已结束或已取消，发通知没意义');
      const notice = String(body.notice ?? '').trim().slice(0, 300);
      await db.bumpActivityNotify(id);
      const pushed = await pushActivity(bot, activity.groupOpenid, activity, await db.activityStats(activity), {
        notice: notice ? `**📣 公告**：${notice}` : undefined,
        mentionAll: body.mentionAll ? true : undefined,
      });
      return ok({ pushed });
    }

    // ---------- 名单：加人 / 改状态 / 移除 ----------
    if (method === 'POST' && path === '/api/activity/signup/add') {
      const id = parseId(body.id);
      const openid = String(body.openid ?? '').trim();
      if (!id || !openid) return fail(400, '需要 id 与 openid');
      const activity = await db.getActivity(id);
      if (!activity) return fail(404, '没找到这个活动');
      const configured = normalizeSignupOptions(activity.signupOptions?.trim() || '').options;
      const rawOptions = Array.isArray(body.options)
        ? body.options.join(',')
        : String(body.options ?? body.optionText ?? '');
      let selected: string[] = [];
      if (rawOptions.trim()) {
        const parsed = parseSignupOptionText(rawOptions, configured);
        if (parsed.unknown.length || !parsed.labels.length) {
          return fail(400, `报名选项不对：${parsed.unknown.join('、') || '未选择'}；可选 ${configured.filter((o) => o.enabled).map((o) => o.label).join(' / ')}`);
        }
        selected = parsed.labels;
      }
      const result = await db.signupActivity({
        activityId: id,
        groupOpenid: activity.groupOpenid,
        openid,
        name: String(body.name ?? '').slice(0, 32) || openid.slice(0, 8),
        note: String(body.note ?? '').slice(0, 100),
        options: selected,
      });
      return result.ok ? ok({ result, stats: await db.activityStats(activity) }) : fail(400, result.message);
    }

    if (method === 'POST' && path === '/api/activity/signup/options') {
      const id = parseId(body.id);
      const openid = String(body.openid ?? '').trim();
      if (!id || !openid) return fail(400, '需要 id 与 openid');
      const activity = await db.getActivity(id);
      if (!activity) return fail(404, '没找到这个活动');
      const configured = normalizeSignupOptions(activity.signupOptions?.trim() || '').options;
      const raw = Array.isArray(body.options) ? body.options.map(String).join(',') : String(body.options ?? '');
      const parsed = parseSignupOptionText(raw, configured);
      if (parsed.unknown.length || !parsed.labels.length) {
        return fail(400, `报名选项不对：${parsed.unknown.join('、') || '未选择'}；可选 ${configured.filter((o) => o.enabled).map((o) => o.label).join(' / ')}`);
      }
      const changed = await db.setActivitySignupOptions(id, openid, parsed.labels);
      if (!changed) return fail(404, '这个人不在名单里');
      return ok({ changed, options: parsed.labels });
    }

    if (method === 'POST' && path === '/api/activity/signup/status') {
      const id = parseId(body.id);
      const openid = String(body.openid ?? '').trim();
      const status = String(body.status ?? '') as ActivitySignupStatus;
      if (!id || !openid) return fail(400, '需要 id 与 openid');
      if (!SIGNUP_STATUSES.includes(status)) return fail(400, '状态只能是 signed / waitlist / present / absent / canceled');
      const changed = await db.setActivitySignupStatus(id, openid, status);
      if (changed === 0) return fail(404, '这个人不在名单里');
      const activity = await db.getActivity(id);
      if (!activity) return fail(404, '没找到这个活动');
      return ok({ changed, stats: await db.activityStats(activity) });
    }

    if (method === 'POST' && path === '/api/activity/signup/remove') {
      const id = parseId(body.id);
      const openid = String(body.openid ?? '').trim();
      if (!id || !openid) return fail(400, '需要 id 与 openid');
      const result = await db.cancelActivitySignup(id, openid);
      const activity = await db.getActivity(id);
      return ok({
        result,
        stats: activity ? await db.activityStats(activity) : null,
      });
    }

    // ---------- 结束 / 取消 / 删除 ----------
    if (method === 'POST' && path === '/api/activity/finish') {
      const id = parseId(body.id);
      if (!id) return fail(400, '需要有效的 id');
      const activity = await db.getActivity(id);
      if (!activity) return fail(404, '没找到这个活动');
      await db.updateActivity(id, { status: 'finished' });
      await clearActivitySchedules(db, id);
      const fresh = await db.getActivity(id);
      return ok({ activity: fresh, stats: fresh ? await db.activityStats(fresh) : null });
    }

    if (method === 'POST' && path === '/api/activity/cancel') {
      const id = parseId(body.id);
      if (!id) return fail(400, '需要有效的 id');
      const activity = await db.getActivity(id);
      if (!activity) return fail(404, '没找到这个活动');
      const reason = String(body.reason ?? '').trim();
      await db.updateActivity(id, { status: 'canceled' });
      await clearActivitySchedules(db, id);

      // 群里说一声；私聊通知在后台手动控制（默认只发群）
      let pushed = false;
      if (body.notifyGroup !== false) {
        try {
          await pushActivity(bot, activity.groupOpenid, activity, await db.activityStats(activity), {
            notice: `> 🚫 活动已取消${reason ? `：${reason}` : ''}`,
          });
          pushed = true;
        } catch (error) {
          log.warn('取消活动群发失败', { id, error: String(error) });
        }
      }
      const fresh = await db.getActivity(id);
      return ok({ activity: fresh, pushed });
    }

    if (method === 'POST' && path === '/api/activity/delete') {
      const id = parseId(body.id);
      if (!id) return fail(400, '需要有效的 id');
      await clearActivitySchedules(db, id);
      const removedSignups = await db.deleteActivity(id);
      return ok({ removedSignups });
    }

    // ---------- 模板 ----------
    if (method === 'GET' && path === '/api/activity/templates') {
      const groupOpenid = String(query.get('groupOpenid') ?? '').trim();
      const customs = groupOpenid ? await db.listActivityTemplates(groupOpenid, 50) : [];
      return ok({
        builtin: BUILTIN_TEMPLATES.map((item) => ({
          ...item,
          summary: templateSummary(item),
        })),
        custom: customs.map(templateOut),
      });
    }

    if (method === 'POST' && path === '/api/activity/template/save') {
      const id = parseId(body.id);
      const name = String(body.name ?? '').trim();
      if (!id) return fail(400, '需要一个活动 id 来生成模板');
      if (!name) return fail(400, '模板要有名字');
      const activity = await db.getActivity(id);
      if (!activity) return fail(404, '没找到这个活动');
      const start = parseLocal(activity.startAt) ?? Date.now();
      const end = parseLocal(activity.endAt) || start + DEFAULT_DURATION;
      const row = await db.saveActivityTemplate({
        groupOpenid: activity.groupOpenid,
        name: name.slice(0, 60),
        title: activity.title,
        description: activity.description,
        durationMin: Math.max(15, Math.round((end - start) / 60_000)),
        capacity: activity.capacity,
        remindBefore: activity.remindBefore,
        mentionAll: activity.mentionAll,
        signupOptions: activity.signupOptions ?? '',
        createdBy: String(body.createdBy ?? 'web'),
      });
      return ok({ template: templateOut(row) });
    }

    if (method === 'POST' && path === '/api/activity/template/delete') {
      const id = parseId(body.id);
      const groupOpenid = String(body.groupOpenid ?? '').trim();
      if (!id || !groupOpenid) return fail(400, '需要 id 与 groupOpenid');
      return ok({ removed: await db.deleteActivityTemplate(id, groupOpenid) });
    }

    if (method === 'POST' && path === '/api/activity/template/use') {
      const groupOpenid = String(body.groupOpenid ?? '').trim();
      const key = String(body.key ?? '').trim();
      if (!groupOpenid) return fail(400, '需要 groupOpenid');
      if (!key) return fail(400, '需要模板名或编号');

      const custom = await db.getActivityTemplate(groupOpenid, key);
      const preset = custom ? null : findBuiltinTemplate(key);
      if (!custom && !preset) return fail(404, `没找到模板「${key}」`);

      const customAt = sqlTime(body.startAt);
      const startMs = customAt ? parseLocal(customAt)! : parseActivityTime('明天 20:00');
      if (!startMs) return fail(400, '时间看不懂');
      if (startMs <= Date.now() + 60_000) return fail(400, '开始时间至少要比现在晚 1 分钟');

      const durationMin = Math.max(15, custom ? custom.durationMin : preset!.durationMin);
      const remind = parseRemindMinutes(custom ? custom.remindBefore : preset!.remindBefore.join(','));
      const mentionAll = custom ? custom.mentionAll === 1 : preset!.mentionAll;
      const activity = await db.createActivity({
        groupOpenid,
        title: custom ? custom.title : preset!.title,
        description: custom ? custom.description : preset!.description,
        startAt: toMysqlDate(startMs),
        endAt: toMysqlDate(startMs + durationMin * 60_000),
        signupUntil: toMysqlDate(startMs),
        capacity: custom ? custom.capacity : preset!.capacity,
        remindBefore: (remind.length > 0 ? remind : [30, 5]).join(','),
        mentionAll: mentionAll ? 1 : 0,
        signupOptions: custom?.signupOptions ?? '',
        createdBy: String(body.createdBy ?? 'web'),
      });
      const scheduled = await scheduleActivityReminders(db, activity);
      if (custom) await db.bumpActivityTemplateUse(custom.id);

      let pushed: 'markdown' | 'plain' | 'skipped' = 'skipped';
      if (body.notify) {
        try {
          await db.bumpActivityNotify(activity.id);
          pushed = await pushActivity(bot, groupOpenid, activity, await db.activityStats(activity), {
            notice: `> 用模板「${custom ? custom.name : preset!.name}」一键发起`,
          });
        } catch (error) {
          log.warn('模板发起群发失败', { id: activity.id, error: String(error) });
        }
      }
      return ok({ activity, scheduled, pushed });
    }

    return fail(404, '未知的活动接口');
  } catch (error) {
    log.warn('活动接口处理失败', { path, error: String(error) });
    return { status: 500, data: { ok: false, error: String(error instanceof Error ? error.message : error) } };
  }
}
