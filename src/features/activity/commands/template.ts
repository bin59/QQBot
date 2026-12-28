import type { Router } from '../../../router';
import type { BotDatabase } from '../../../db';

import type { ButtonSpec } from '../../../messages';

import { humanTime, parseLocal, parseRemindMinutes, toMysqlDate } from '../../../timeutil';
import { DEFAULT_DURATION, DEFAULT_REMIND } from '../constants';
import { parseActivityTime } from '../parse';
import { activityResult } from '../message';
import { BUILTIN_TEMPLATES, defaultTemplateStart, findBuiltinTemplate, templateSummary } from '../template';
import { planActivityReminders, scheduleActivityReminders } from '../reminder';
import { pickActivity } from '../helpers';
export function registerTemplateCommands(router: Router, db: BotDatabase): void {
  router.register({
    name: '活动模板',
    aliases: ['活动预设', '模板列表'],
    description: '活动模板：/活动模板（内置 6 个 + 本群自存，点按钮一键复用）',
    cooldownMs: 800,
    handler: async ({ ctx }) => {
      const customs = await db.listActivityTemplates(ctx.targetOpenid, 30);
      const lines: string[] = [
        '# 🧩 活动模板',
        '',
        `> 内置 ${BUILTIN_TEMPLATES.length} 个 · 本群自存 ${customs.length} 个 · 点按钮直接开`,
        '',
        '**内置模板**',
      ];
      for (const item of BUILTIN_TEMPLATES) {
        lines.push(`${item.icon} **${item.name}**　${templateSummary(item)}`);
      }
      if (customs.length > 0) {
        lines.push('', '**本群自存**');
        for (const row of customs) {
          const summary = templateSummary({
            durationMin: row.durationMin,
            capacity: row.capacity,
            remindBefore: parseRemindMinutes(row.remindBefore),
            mentionAll: row.mentionAll === 1,
          });
          lines.push(`⭐ **${row.name}**　${row.title} · ${summary} · 用过 ${row.useCount} 次`);
        }
      } else {
        lines.push('', '> 想固定常用配置：/活动模板存 名字 [活动编号]（管理员）');
      }
      lines.push(
        '',
        '---',
        '',
        '> 一键开：点下面按钮，或用 /活动模板用 副本团 明天20:00',
        '> 不写时间默认今天 20:00（已过就明天 20:00）',
      );

      const flat = [
        ...BUILTIN_TEMPLATES.map((item) => ({ label: `${item.icon}${item.name}`, data: `/活动模板用 ${item.name}` })),
        ...customs.map((row) => ({ label: `⭐${row.name}`, data: `/活动模板用 ${row.name}` })),
      ].slice(0, 9);
      const buttons: ButtonSpec[][] = [];
      for (let i = 0; i < flat.length; i += 3) {
        buttons.push(flat.slice(i, i + 3).map((item, index) => ({
          id: `tpl_${i + index}`,
          label: item.label,
          actionType: 2 as const,
          data: item.data,
          enter: true,
          reply: true,
          style: ((i + index) % 2 === 0 ? 1 : 4) as 1 | 4,
        })));
      }
      return {
        markdown: lines.join('\n'),
        plain: lines.map((line) => line.replace(/[*`#]/g, '')).join('\n'),
        buttons,
      };
    },
  });

  router.register({
    name: '活动模板用',
    aliases: ['用模板', '一键活动'],
    description: '用模板一键发起：/活动模板用 <模板名|编号> [时间]（管理员，默认今天/明天 20:00）',
    adminOnly: true,
    cooldownMs: 1500,
    handler: async ({ ctx, args }) => {
      if (ctx.scene !== 'group') return '活动只能在群里发起';
      const key = (args[0] ?? '').trim();
      if (!key) return '用法：/活动模板用 副本团 [时间]\n先 /活动模板 看有哪些模板';
      const timeText = args.slice(1).join(' ').trim();

      const custom = await db.getActivityTemplate(ctx.targetOpenid, key);
      const preset = custom ? null : findBuiltinTemplate(key);
      if (!custom && !preset) return `没找到模板「${key}」，先 /活动模板 看看有哪些`;

      const start = timeText ? parseActivityTime(timeText) : defaultTemplateStart();
      if (!start) return `时间「${timeText}」看不懂，试试 明天 20:00 或 +90`;
      if (start <= Date.now() + 60_000) return '开始时间至少要比现在晚 1 分钟，改一下时间再来';

      const warnAt = (custom ? parseRemindMinutes(custom.remindBefore) : preset!.remindBefore.slice());
      const remind = warnAt.length > 0 ? warnAt : [...DEFAULT_REMIND];
      const durationMin = custom ? custom.durationMin : preset!.durationMin;
      const mentionAll = custom ? custom.mentionAll === 1 : preset!.mentionAll;
      const name = custom ? custom.name : preset!.name;
      const end = start + Math.max(15, durationMin) * 60_000;

      const activity = await db.createActivity({
        groupOpenid: ctx.targetOpenid,
        title: custom ? custom.title : preset!.title,
        description: custom ? custom.description : preset!.description,
        startAt: toMysqlDate(start),
        endAt: toMysqlDate(end),
        signupUntil: toMysqlDate(start),
        capacity: custom ? custom.capacity : preset!.capacity,
        remindBefore: remind.join(','),
        mentionAll: mentionAll ? 1 : 0,
        createdBy: ctx.userOpenid,
      });
      await scheduleActivityReminders(db, activity);
      await db.bumpActivityNotify(activity.id);
      if (custom) await db.bumpActivityTemplateUse(custom.id);

      const stats = await db.activityStats(activity);
      const next = planActivityReminders(activity)[0];
      return activityResult(activity, stats, {
        notice: `> 模板「${name}」一键发起 · 活动 #${activity.id}`
          + (mentionAll ? ' · 已 @全体成员' : '')
          + (next ? ` · 最近提醒 ${humanTime(next.at)}（${next.label}）` : ''),
      });
    },
  });

  router.register({
    name: '活动模板存',
    aliases: ['存模板'],
    description: '把活动存成模板：/活动模板存 <模板名> [活动编号]（管理员，不写编号用最近活动）',
    adminOnly: true,
    cooldownMs: 1000,
    handler: async ({ ctx, args }) => {
      const name = (args[0] ?? '').trim().replace(/\s+/g, '');
      if (!name) return '用法：/活动模板存 副本团 [活动编号]\n不写编号就拿最近那场活动存';
      if (name.length > 10) return '模板名短一点，10 个字以内';
      const token = args[1] && /^#?\d+$/.test(args[1]) ? args[1] : '';
      const { activity, error } = await pickActivity(db, ctx, token);
      if (!activity) return error!;

      const start = parseLocal(activity.startAt) ?? Date.now();
      const end = parseLocal(activity.endAt) || start + DEFAULT_DURATION;
      const durationMin = Math.max(15, Math.round((end - start) / 60_000));
      const row = await db.saveActivityTemplate({
        groupOpenid: ctx.targetOpenid,
        name,
        title: activity.title,
        description: activity.description,
        durationMin,
        capacity: activity.capacity,
        remindBefore: activity.remindBefore,
        mentionAll: activity.mentionAll ? 1 : 0,
        createdBy: ctx.userOpenid,
      });
      return [
        `✅ 已存为模板「${row.name}」（#${row.id}）`,
        `${row.title} · ${templateSummary({
          durationMin: row.durationMin,
          capacity: row.capacity,
          remindBefore: parseRemindMinutes(row.remindBefore),
          mentionAll: row.mentionAll === 1,
        })}`,
        `下次直接 /活动模板用 ${row.name}，时间默认今天/明天 20:00`,
      ].join('\n');
    },
  });

  router.register({
    name: '活动模板删',
    aliases: ['删模板'],
    description: '删本群的活动模板：/活动模板删 <模板名|编号>（管理员，内置模板删不掉）',
    adminOnly: true,
    cooldownMs: 1000,
    handler: async ({ ctx, args }) => {
      const key = (args[0] ?? '').trim();
      if (!key) return '用法：/活动模板删 副本团';
      const row = await db.getActivityTemplate(ctx.targetOpenid, key);
      if (!row) {
        return findBuiltinTemplate(key)
          ? '内置模板删不掉，只能删本群自己存的'
          : `本群没有叫「${key}」的模板，发 /活动模板 看看`;
      }
      const removed = await db.deleteActivityTemplate(row.id, ctx.targetOpenid);
      return removed > 0 ? `🗑 已删除模板「${row.name}」` : '删除失败，再试一次';
    },
  });
}


