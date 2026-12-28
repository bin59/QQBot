import type { Router } from '../../../router';
import type { BotDatabase } from '../../../db';

import { humanTime, parseRemindMinutes, toMysqlDate } from '../../../timeutil';
import { extractMentionAll, parseActivityRange, parseActivityTime } from '../parse';
import { activityResult, parseShowDetail, startOf } from '../message';
import { clearActivitySchedules, planActivityReminders, scheduleActivityReminders } from '../reminder';
import { alreadyDone, pickActivity } from '../helpers';
export function registerManageCommands(router: Router, db: BotDatabase): void {
  router.register({
    name: '活动通知',
    aliases: ['通知活动'],
    description: '手动群发活动通知：/活动通知 [编号] [公告内容]（管理员）',
    adminOnly: true,
    cooldownMs: 1500,
    handler: async ({ ctx, rawArgs }) => {
      const token = rawArgs.trim().split(/\s+/)[0] ?? '';
      const useToken = /^#?\d+$/.test(token) ? token : '';
      const rawNotice = (useToken ? rawArgs.trim().slice(token.length) : rawArgs).trim();
      // 公告里写 @全体 只对这一次生效，不改活动本身的配置
      const { text: notice, mentionAll: forceAt } = extractMentionAll(rawNotice);
      const { activity, error } = await pickActivity(db, ctx, useToken);
      if (!activity) return error!;
      const done = alreadyDone(activity);
      if (done) return done;
      const stats = await db.activityStats(activity);
      await db.bumpActivityNotify(activity.id);
      const body = notice.trim();
      return activityResult(activity, stats, {
        notice: body ? `**📣 公告**：${body}` : `> 由 ${ctx.authorName || '管理员'} 再通知一次`,
        mentionAll: forceAt ? true : undefined,
      });
    },
  });

  router.register({
    name: '活动提醒',
    aliases: ['提醒活动'],
    description: '设置提前提醒：/活动提醒 [编号] 60,30,10（分钟，0 表示只在开始时提醒）',
    adminOnly: true,
    cooldownMs: 1000,
    handler: async ({ ctx, args }) => {
      const token = args[0] && /^#?\d+$/.test(args[0]) ? args[0] : '';
      const spec = token ? args.slice(1).join(' ') : args.join(' ');
      const { activity, error } = await pickActivity(db, ctx, token);
      if (!activity) return error!;
      const done = alreadyDone(activity);
      if (done) return done;
      if (!spec.trim()) {
        const current = parseRemindMinutes(activity.remindBefore);
        return `当前提醒：开始前 ${current.join(' / ')} 分钟\n改法：/活动提醒 ${activity.id} 60,30,10`;
      }
      const minutes = parseRemindMinutes(spec);
      if (minutes.length === 0) return '提醒分钟数要写成数字，例如 /活动提醒 3 60,30,10';
      await db.updateActivity(activity.id, { remindBefore: minutes.join(',') });
      const fresh = await db.getActivity(activity.id);
      if (!fresh) return '活动读取失败';
      const count = await scheduleActivityReminders(db, fresh);
      const plan = planActivityReminders(fresh);
      return [
        `已设置提醒：开始前 ${minutes.join(' / ')} 分钟（共排了 ${count} 个提醒）`,
        plan.length ? `接下来：${plan.map((item) => `${humanTime(item.at)} ${item.label}`).join('；')}` : '当前没有未来可排的提醒',
      ].join('\n');
    },
  });

  router.register({
    name: '活动改',
    aliases: ['改活动'],
    description: '改活动：/活动改 [编号] 标题|时间|名额|说明|截止|显示 新值（管理员）',
    adminOnly: true,
    cooldownMs: 1000,
    handler: async ({ ctx, args }) => {
      const token = args[0] && /^#?\d+$/.test(args[0]) ? args[0] : '';
      const rest = (token ? args.slice(1) : args).join(' ');
      const { activity, error } = await pickActivity(db, ctx, token);
      if (!activity) return error!;
      const done = alreadyDone(activity);
      if (done) return done;
      const match = /^(标题|时间|名额|说明|截止|显示)\s*[:：]?\s*([\s\S]+)$/.exec(rest);
      if (!match) {
        return [
          '用法：/活动改 ' + activity.id + ' 时间 12-12 21:00',
          '可改：标题 / 时间 / 名额 / 说明 / 截止 / 显示（开始,结束,截止；全部 / 无 / 101）',
        ].join('\n');
      }
      const field = match[1]!;
      const value = match[2]!.trim();
      const patch: Parameters<BotDatabase['updateActivity']>[1] = {};
      let rebuilt = false;

      if (field === '标题') patch.title = value;
      else if (field === '说明') patch.description = value;
      else if (field === '名额') {
        if (!/^\d{1,4}$/.test(value)) return '名额写数字，0 表示不限';
        patch.capacity = Number(value);
      } else if (field === '时间') {
        const range = parseActivityRange(value);
        if (!range) return `时间「${value}」看不懂，试试 12-12 21:00 或 明天 20:00`;
        patch.startAt = toMysqlDate(range.start);
        patch.endAt = toMysqlDate(range.end);
        patch.signupUntil = toMysqlDate(range.start);
        rebuilt = true;
      } else if (field === '截止') {
        const at = value === '不限' ? 0 : parseActivityTime(value);
        if (at === null) return `截止时间「${value}」看不懂`;
        patch.signupUntil = at ? toMysqlDate(at) : '';
        rebuilt = true;
      } else if (field === '显示') {
        const flags = parseShowDetail(value);
        if (!flags) return '用法：/活动改 ' + activity.id + ' 显示 开始,结束,截止（也支持 全部 / 无 / 101）';
        patch.showDetail = flags;
      }

      await db.updateActivity(activity.id, patch);
      const fresh = await db.getActivity(activity.id);
      if (!fresh) return '改完读取失败，去后台看看吧';
      if (rebuilt) await scheduleActivityReminders(db, fresh);
      const stats = await db.activityStats(fresh);
      return activityResult(fresh, stats, { notice: `> 已更新${field}${rebuilt ? '，提醒时间也跟着重排了' : ''}` });
    },
  });

  router.register({
    name: '活动结束',
    aliases: ['结束活动'],
    description: '提前结束活动并出统计：/活动结束 [编号]（管理员）',
    adminOnly: true,
    cooldownMs: 1000,
    handler: async ({ ctx, rawArgs }) => {
      const { activity, error } = await pickActivity(db, ctx, rawArgs.trim());
      if (!activity) return error!;
      if (activity.status === 'finished') return '这个活动已经结束了';
      if (activity.status === 'canceled') return '这个活动已经取消了';
      await db.updateActivity(activity.id, { status: 'finished' });
      await clearActivitySchedules(db, activity.id);
      const fresh = await db.getActivity(activity.id);
      if (!fresh) return '结束失败，活动读取不到了';
      const stats = await db.activityStats(fresh);
      const rows = await db.listActivitySignups(fresh.id, ['signed', 'waitlist'], 1000);
      const lines = [
        `# 🏁 ${fresh.title} · 已结束`, '',
        `> 报名 ${stats.signed} · 到场 ${stats.present} · 出勤率 ${(stats.rate * 100).toFixed(0)}%`, '',
        rows.length
          ? `还没签到：${rows.map((row) => row.name || row.openid.slice(0, 8)).join('、')}\n（要记缺席用 /活动统计 ${fresh.id} 看明细）`
          : '所有人都签到啦，收工 🎉',
        '', '---', '', '> /活动统计 ' + fresh.id + ' 看完整名单',
      ];
      return {
        markdown: lines.join('\n'),
        plain: lines.map((line) => line.replace(/[*`#]/g, '')).join('\n'),
        buttons: [[
          { id: 'fin_stat', label: '📊统计', actionType: 2, data: `/活动统计 ${fresh.id}`, enter: true, reply: true, style: 1 },
          { id: 'fin_list', label: '📅活动', actionType: 2, data: '/活动', enter: true, reply: true, style: 4 },
        ]],
      };
    },
  });

  router.register({
    name: '活动取消',
    aliases: ['取消活动'],
    description: '取消活动：/活动取消 [编号] [原因]（管理员，通知已报名的人）',
    adminOnly: true,
    cooldownMs: 1000,
    handler: async ({ ctx, bot, args }) => {
      const token = args[0] && /^#?\d+$/.test(args[0]) ? args[0] : '';
      const reason = (token ? args.slice(1) : args).join(' ').trim();
      const { activity, error } = await pickActivity(db, ctx, token);
      if (!activity) return error!;
      if (activity.status === 'canceled') return '这个活动已经取消了';
      await db.updateActivity(activity.id, { status: 'canceled' });
      await clearActivitySchedules(db, activity.id);

      // 报名的人尽量私聊通知一声；拉不到就只在群里说
      const rows = await db.listActivitySignups(activity.id, ['signed', 'waitlist', 'present'], 200);
      let notified = 0;
      for (const row of rows) {
        try {
          await bot.sendTo('c2c', row.openid, {
            msg_type: 0,
            content: `活动「${activity.title}」（${humanTime(startOf(activity))}）已取消${reason ? `：${reason}` : ''}`,
          });
          notified += 1;
        } catch {
          // 私聊需要主动消息权限，发不出去就算了
        }
      }
      return [
        `🚫 活动 #${activity.id}「${activity.title}」已取消`,
        reason ? `原因：${reason}` : '',
        `已报名 ${rows.length} 人${notified ? `，其中 ${notified} 人已私聊通知` : '（私聊通知没发出去，建议群里再说一句）'}`,
      ].filter(Boolean).join('\n');
    },
  });

}



