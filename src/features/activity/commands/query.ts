import type { Router } from '../../../router';
import type { BotDatabase, ActivityStatus } from '../../../db';

import type { ButtonSpec } from '../../../messages';

import { humanTime, toMysqlDate } from '../../../timeutil';
import { parseActivityDraft } from '../parse';
import { ACTIVITY_STATUS_LABEL, STATUS_ICON, activityResult, capacityText, startOf } from '../message';
import { planActivityReminders, scheduleActivityReminders } from '../reminder';
import { alreadyDone, pickActivity, usage } from '../helpers';
import { enabledOptions, normalizeSignupOptions, parseSignupOptionText } from '../../../activityOptions';
export function registerQueryCommands(router: Router, db: BotDatabase): void {
  router.register({
    name: '活动',
    aliases: ['活动列表', 'events'],
    description: '看本群活动列表：/活动',
    cooldownMs: 800,
    handler: async ({ ctx }) => {
      const rows = await db.listActivities(ctx.targetOpenid, [], 12);
      if (rows.length === 0) {
        return '本群还没有活动。\n用 /活动发起 标题 | 时间 | 名额 | 说明 开一场，例如：\n/活动发起 周六副本团 | 12-12 20:00 | 20 | 带钻石剑';
      }
      const counts = new Map<ActivityStatus, number>();
      const lines: string[] = [];
      for (const row of rows) {
        const stats = await db.activityStats(row);
        counts.set(row.status, (counts.get(row.status) ?? 0) + 1);
        const when = humanTime(startOf(row));
        const flag = row.status === 'canceled' ? '~' : '';
        lines.push(
          `${flag}${STATUS_ICON[row.status]} #${row.id} **${row.title}** \`${when}\` `
          + `\`报名 ${capacityText(row, stats.signed)}${stats.waitlist ? ` +${stats.waitlist} 候补` : ''}\``,
        );
      }
      const summary = (['open', 'closed', 'ongoing', 'finished'] as ActivityStatus[])
        .filter((status) => counts.has(status))
        .map((status) => `${ACTIVITY_STATUS_LABEL[status]} ${counts.get(status)}`)
        .join(' · ');
      const latest = rows.find((row) => row.status === 'open' || row.status === 'ongoing' || row.status === 'closed');
      const buttons: ButtonSpec[][] = [];
      if (latest) {
        buttons.push([
          { id: 'list_join', label: '🎟报名', actionType: 2, data: `/报名 ${latest.id}`, enter: true, reply: true, style: 1 },
          { id: 'list_detail', label: '📋名单', actionType: 2, data: `/名单 ${latest.id}`, enter: true, reply: true, style: 4 },
          { id: 'list_stat', label: '📊统计', actionType: 2, data: `/活动统计 ${latest.id}`, enter: true, reply: true, style: 4 },
        ]);
      }
      buttons.push([
        { id: 'list_new', label: '➕发起', actionType: 2, data: '/活动发起 ', enter: true, reply: true, style: 1 },
      ]);
      return {
        markdown: ['# 📅 本群活动', '', `> ${summary || '暂无'}`, '', ...lines, '', '---', '', '> 点按钮报名 / 看名单 / 发起新活动 👇'].join('\n'),
        plain: ['本群活动', summary, ...lines.map((line) => line.replace(/[*`#]/g, '')), '', '点按钮报名 / 看名单 / 发起新活动'].join('\n'),
        buttons,
      };
    },
  });

  router.register({
    name: '活动发起',
    aliases: ['发起活动', 'events-new'],
    description: '发起活动：/活动发起 标题 | 12-12 20:00 | 20 | 说明（管理员，自动群发通知并排提醒）',
    adminOnly: true,
    cooldownMs: 1500,
    handler: async ({ ctx, rawArgs }) => {
      if (ctx.scene !== 'group') return '活动只能在群里发起';
      const parsed = parseActivityDraft(rawArgs);
      if (!parsed.ok) return `${parsed.message}\n\n${usage()}`;
      const { draft } = parsed;
      if (draft.startAt <= Date.now() + 60_000) return '开始时间至少要比现在晚 1 分钟，改一下时间再来';

      const activity = await db.createActivity({
        groupOpenid: ctx.targetOpenid,
        title: draft.title,
        description: draft.description,
        startAt: toMysqlDate(draft.startAt),
        endAt: toMysqlDate(draft.endAt),
        signupUntil: toMysqlDate(draft.signupUntil),
        capacity: draft.capacity,
        remindBefore: draft.remindBefore.join(','),
        mentionAll: draft.mentionAll ? 1 : 0,
        createdBy: ctx.userOpenid,
      });
      await scheduleActivityReminders(db, activity);
      await db.bumpActivityNotify(activity.id);
      const stats = await db.activityStats(activity);
      const plan = planActivityReminders(activity);
      const next = plan[0];
      return {
        ...activityResult(activity, stats, {
          notice: `> 由 ${ctx.authorName || '管理员'} 发起 · 活动 #${activity.id}`
            + (draft.mentionAll ? ' · 已 @全体成员' : '')
            + (next ? ` · 最近一次提醒 ${humanTime(next.at)}（${next.label}）` : ''),
        }),
      };
    },
  });

  router.register({
    name: '报名',
    aliases: ['join'],
    description: '报名活动：/报名 [编号] [选项...] [备注]（可多选，如 /报名 参赛 评委）',
    cooldownMs: 800,
    handler: async ({ ctx, args }) => {
      if (ctx.scene !== 'group') return '活动报名在群里用，私聊报名管理员看不到';
      const token = args[0] && /^#?\d+$/.test(args[0]) ? args[0] : '';
      const rest = (token ? args.slice(1) : args).join(' ').trim();
      const { activity, error } = await pickActivity(db, ctx, token);
      if (!activity) return error!;
      const done = alreadyDone(activity);
      if (done) return done;
      const configured = enabledOptions(normalizeSignupOptions(activity.signupOptions?.trim() || '').options);

      // 从输入里贪心挑出所有启用的选项（支持多选 / 逗号 / 加号 / 空格分隔），其余当备注
      const tokens = rest.split(/[,，、;；|+\/\s]+/).map((s) => s.trim()).filter(Boolean);
      const labels: string[] = [];
      const noteTokens: string[] = [];
      for (const word of tokens) {
        const parsed = parseSignupOptionText(word, configured);
        if (parsed.labels.length && !parsed.unknown.length) {
          for (const label of parsed.labels) if (!labels.includes(label)) labels.push(label);
        } else {
          noteTokens.push(word);
        }
      }
      const note = noteTokens.join(' ').slice(0, 100);

      // 有多个选项但没指定 → 给一排选项按钮，并提示可多选
      if (configured.length > 1 && !labels.length) {
        const icons: Record<string, string> = { player: '🎟', spectator: '👀', judge: '⚖️' };
        const optionButtons: ButtonSpec[][] = [configured.slice(0, 5).map((opt, i) => ({
          id: `pick_${opt.id}_${activity.id}`,
          label: `${icons[opt.id] ?? '▫️'}${opt.label}`,
          actionType: 2,
          data: `/报名 ${activity.id} ${opt.label}`,
          enter: true,
          reply: true,
          style: i === 0 ? 1 : 0,
        }))];
        return {
          markdown: [
            `# 🎭 ${activity.title} · 选报名身份`,
            '',
            `可选：${configured.map((o) => o.label).join(' / ')}`,
            '点下面按钮选一项，也可以直接打字**多选**，例如：',
            '`/报名 ' + activity.id + ' 参赛 评委`',
            '`/报名 ' + activity.id + ' 旁观 看戏两小时`',
          ].join('\n'),
          plain: `${activity.title} · 选报名身份\n可选：${configured.map((o) => o.label).join(' / ')}\n可多选，如 /报名 ${activity.id} 参赛 评委`,
          buttons: optionButtons,
        };
      }

      if (labels.length) {
        const unknown = labels.filter((label) => !configured.some((o) => o.label === label));
        if (unknown.length) return `本场活动没有启用「${unknown.join('、')}」，可选：${configured.map((o) => o.label).join(' / ')}`;
      }
      const chosen = labels.length ? labels : (configured[0] ? [configured[0].label] : []);
      const result = await db.signupActivity({
        activityId: activity.id,
        groupOpenid: activity.groupOpenid,
        openid: ctx.userOpenid,
        name: ctx.authorName || ctx.userOpenid.slice(0, 8),
        note,
        options: chosen,
      });
      const stats = await db.activityStats(activity);
      return [
        result.ok ? `✅ ${result.message}` : `❌ ${result.message}`,
        `报名身份：${chosen.join(' / ') || '参赛'}${note ? ` · 备注：${note}` : ''}`,
        `活动 #${activity.id}「${activity.title}」· ${humanTime(startOf(activity))} 开始 · 已报名 ${capacityText(activity, stats.signed)}`,
        '',
        '到场记得发 /活动签到，名单用 /名单 看。',
      ].join('\n');
    },
  });

  router.register({
    name: '退报名',
    aliases: ['quit', '取消报名'],
    description: '退出活动报名：/退报名 [编号]（候补会自动补位）',
    cooldownMs: 800,
    handler: async ({ ctx, rawArgs }) => {
      const { activity, error } = await pickActivity(db, ctx, rawArgs.trim());
      if (!activity) return error!;
      const result = await db.cancelActivitySignup(activity.id, ctx.userOpenid);
      if (!result.ok) return '你还没报名这个活动（或者已经退过了）';
      const stats = await db.activityStats(activity);
      const lines = [
        `已退出「${activity.title}」的报名，当前已报名 ${capacityText(activity, stats.signed)}${stats.waitlist ? `，候补 ${stats.waitlist}` : ''}`,
      ];
      if (result.promoted) {
        lines.push('', `🔼 候补「${result.promoted.name || result.promoted.openid.slice(0, 8)}」自动补进正选。`);
      }
      return lines.join('\n');
    },
  });

}



