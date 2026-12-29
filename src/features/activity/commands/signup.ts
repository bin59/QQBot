import type { Router } from '../../../router';
import type { BotDatabase } from '../../../db';

import type { ButtonSpec } from '../../../messages';

import { resolveSceneTarget } from '../../../target';
import { humanTime } from '../../../timeutil';
import { ACTIVITY_STATUS_LABEL, STATUS_ICON, capacityText, startOf } from '../message';
import { pickActivity } from '../helpers';
import { normalizeSignupOptions, optionBreakdown, signupOptionLabelsOf } from '../../../activityOptions';
export function registerSignupCommands(router: Router, db: BotDatabase): void {
  router.register({
    name: '名单',
    aliases: ['报名名单'],
    description: '活动名单：/名单 [编号] [页码]（报名 / 候补 / 签到）',
    cooldownMs: 800,
    handler: async ({ ctx, args }) => {
      const token = args[0] && /^#?\d+$/.test(args[0]) ? args[0] : '';
      const pageArg = token ? args[1] : args[0];
      const page = Math.max(1, Number(pageArg ?? 1) || 1);
      const { activity, error } = await pickActivity(db, ctx, token);
      if (!activity) return error!;

      const rows = await db.listActivitySignups(activity.id, [], 1000);
      const active = rows.filter((row) => row.status !== 'canceled');
      const options = normalizeSignupOptions(activity.signupOptions?.trim() || '').options;
      const breakdown = optionBreakdown(rows, options);
      const signed = active.filter((row) => row.status === 'signed' || row.status === 'present' || row.status === 'absent');
      const waitlist = active.filter((row) => row.status === 'waitlist');
      const present = active.filter((row) => row.status === 'present');

      const size = 20;
      const pages = Math.max(1, Math.ceil(active.length / size));
      const current = Math.min(page, pages);
      const slice = active.slice((current - 1) * size, current * size);

      const lines = slice.map((row, index) => {
        const no = (current - 1) * size + index + 1;
        const badge = row.status === 'present' ? '✅' : row.status === 'waitlist' ? '⏳' : row.status === 'absent' ? '❌' : '🎟';
        const note = row.note ? ` · ${row.note}` : '';
        const optText = signupOptionLabelsOf(row.options ?? '', options).join(' / ');
        return `${badge} ${no}. **${row.name || row.openid.slice(0, 8)}**${optText ? ` [${optText}]` : ''}${note}`;
      });
      const optionSummary = Object.entries(breakdown).filter(([, n]) => n > 0).map(([label, n]) => `${label} ${n}`).join(' · ');
      const meta = [
        `已报名 ${capacityText(activity, signed.length)}`,
        `签到 ${present.length}`,
        waitlist.length ? `候补 ${waitlist.length}` : '',
        optionSummary,
        active.length > size ? `第 ${current}/${pages} 页` : '',
      ].filter(Boolean).join(' · ');
      const buttons: ButtonSpec[][] = [];
      if (pages > 1) {
        const nav: ButtonSpec[] = [];
        if (current > 1) nav.push({ id: 'list_prev', label: '‹上页', actionType: 2, data: `/名单 ${activity.id} ${current - 1}`, enter: true, reply: true, style: 3 });
        nav.push({ id: 'list_page', label: `${current}/${pages}`, actionType: 2, data: `/名单 ${activity.id} ${current}`, enter: true, reply: true, style: 0 });
        if (current < pages) nav.push({ id: 'list_next', label: '下页›', actionType: 2, data: `/名单 ${activity.id} ${current + 1}`, enter: true, reply: true, style: 3 });
        buttons.push(nav);
      }
      buttons.push([
        { id: 'list_join2', label: '🎟报名', actionType: 2, data: `/报名 ${activity.id}`, enter: true, reply: true, style: 1 },
        { id: 'list_check2', label: '✅签到', actionType: 2, data: `/活动签到 ${activity.id}`, enter: true, reply: true, style: 1 },
        { id: 'list_stat2', label: '📊统计', actionType: 2, data: `/活动统计 ${activity.id}`, enter: true, reply: true, style: 4 },
      ]);

      if (active.length === 0) {
        return `「${activity.title}」还没有人报名，点下面按钮抢第一个 🎟`;
      }
      return {
        markdown: [`# 📋 ${activity.title} · 名单`, '', `> ${meta}`, '', ...lines, '', '---', '', '> ✅ 已签到 · 🎟 已报名 · ⏳ 候补'].join('\n'),
        plain: [`${activity.title} · 名单`, meta, ...lines.map((line) => line.replace(/[*`#]/g, '')), '✅ 已签到 · 🎟 已报名 · ⏳ 候补'].join('\n'),
        buttons,
      };
    },
  });

  router.register({
    name: '活动签到',
    aliases: ['现场签到'],
    description: '到场签到：/活动签到 [编号] [@某人]（管理员可代签）',
    cooldownMs: 800,
    handler: async ({ ctx, bot, args }) => {
      const token = args[0] && /^#?\d+$/.test(args[0]) ? args[0] : '';
      const targetToken = token ? args.slice(1).join(' ') : args.join(' ');
      const { activity, error } = await pickActivity(db, ctx, token);
      if (!activity) return error!;
      if (activity.status === 'canceled') return '这个活动已经取消了';

      let openid = ctx.userOpenid;
      let label = ctx.authorName || '你';
      if (targetToken.trim()) {
        if (!bot.isAdmin(ctx)) return '只有管理员能帮别人签到';
        const target = await resolveSceneTarget(ctx, db, 'c2c', targetToken.trim());
        if (target.error || !target.openid) return target.error ?? '没找到要代签的人';
        openid = target.openid;
        label = target.label;
      }

      const existing = await db.getActivitySignup(activity.id, openid);
      if (!existing || existing.status === 'canceled') {
        return `${openid === ctx.userOpenid ? '你' : label}还没报名这个活动，先 /报名 ${activity.id} 再来签到`;
      }
      if (existing.status === 'present') return `${label}已经签到过了 ✅`;
      await db.setActivitySignupStatus(activity.id, openid, 'present');
      const stats = await db.activityStats(activity);
      const lines = [
        `✅ ${label} 签到成功`,
        `「${activity.title}」已到场 ${stats.present}/${stats.signed} 人`,
      ];
      if (existing.status === 'waitlist') lines.push('（你原本在候补，签到后直接转正）');
      return lines.join('\n');
    },
  });

  router.register({
    name: '活动统计',
    aliases: ['统计活动'],
    description: '活动出勤统计：/活动统计 [编号]（不带编号看最近历史）',
    cooldownMs: 1000,
    handler: async ({ ctx, rawArgs }) => {
      const token = rawArgs.trim();
      if (token) {
        const { activity, error } = await pickActivity(db, ctx, token);
        if (!activity) return error!;
        const stats = await db.activityStats(activity);
        const rows = await db.listActivitySignups(activity.id, [], 1000);
        const present = rows.filter((row) => row.status === 'present');
        const absent = rows.filter((row) => row.status === 'absent' || (row.status === 'signed' && activity.status === 'finished'));
        const waitlist = rows.filter((row) => row.status === 'waitlist');
        const lines = [
          `# 📊 ${activity.title}`,
          '',
          `> ${ACTIVITY_STATUS_LABEL[activity.status]} · ${humanTime(startOf(activity))}`,
          '',
          `**报名** ${stats.signed} 人${waitlist.length ? `（候补 ${waitlist.length}）` : ''}`,
          `**到场** ${stats.present} 人`,
          `**未到** ${absent.length} 人`,
          `**出勤率** ${(stats.rate * 100).toFixed(0)}%`,
          '',
          '---',
          '',
          `✅ 到场：${present.length ? present.map((row) => row.name || row.openid.slice(0, 8)).join('、') : '暂无'}`,
          absent.length ? `❌ 未到：${absent.map((row) => row.name || row.openid.slice(0, 8)).join('、')}` : '',
          waitlist.length ? `⏳ 候补：${waitlist.map((row) => row.name || row.openid.slice(0, 8)).join('、')}` : '',
        ].filter(Boolean);
        return {
          markdown: lines.join('\n'),
          plain: lines.map((line) => line.replace(/[*`#]/g, '')).join('\n'),
          buttons: [[
            { id: 'stat_one_list', label: '📋名单', actionType: 2, data: `/名单 ${activity.id}`, enter: true, reply: true, style: 1 },
            { id: 'stat_one_all', label: '📅活动', actionType: 2, data: '/活动', enter: true, reply: true, style: 4 },
          ]],
        };
      }

      const list = await db.listActivityStats(ctx.targetOpenid, 10);
      if (list.length === 0) return '本群还没有活动记录，用 /活动发起 开一场';
      const lines = list.map((item) => {
        const icon = STATUS_ICON[item.activity.status];
        const rate = item.signed > 0 ? `${(item.rate * 100).toFixed(0)}%` : '—';
        return `${icon} #${item.activity.id} **${item.activity.title}** \`${humanTime(startOf(item.activity)).slice(0, 11)}\` `
          + `\`报名 ${item.signed} · 到场 ${item.present} · ${rate}\``;
      });
      const totalSigned = list.reduce((sum, item) => sum + item.signed, 0);
      const totalPresent = list.reduce((sum, item) => sum + item.present, 0);
      const allRate = totalSigned > 0 ? `${((totalPresent / totalSigned) * 100).toFixed(0)}%` : '—';
      return {
        markdown: [
          '# 📊 活动统计 · 最近 10 场', '',
          `> 合计报名 ${totalSigned} · 到场 ${totalPresent} · 平均出勤率 ${allRate}`, '',
          ...lines, '', '---', '', '> /活动统计 编号 看单场明细',
        ].join('\n'),
        plain: [
          '活动统计 · 最近 10 场',
          `合计报名 ${totalSigned} · 到场 ${totalPresent} · 平均出勤率 ${allRate}`,
          ...lines.map((line) => line.replace(/[*`#]/g, '')),
        ].join('\n'),
        buttons: [[
          { id: 'stat_new', label: '➕发起', actionType: 2, data: '/活动发起 ', enter: true, reply: true, style: 1 },
          { id: 'stat_list', label: '📅活动', actionType: 2, data: '/活动', enter: true, reply: true, style: 4 },
        ]],
      };
    },
  });

}



