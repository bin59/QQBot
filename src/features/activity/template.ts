import { DAY_MS, localParts, zoned } from '../../timeutil';

// ---------- 模板 ----------

/** 内置模板：不落库，任何群拿来就能用。 */
export interface ActivityTemplatePreset {
  key: string;
  icon: string;
  name: string;
  title: string;
  description: string;
  durationMin: number;
  capacity: number;
  remindBefore: number[];
  mentionAll: boolean;
}

export const BUILTIN_TEMPLATES: ActivityTemplatePreset[] = [
  {
    key: 'dungeon', icon: '⚔️', name: '副本团', title: '副本团',
    description: '带上装备和药水，集合点在群里说一声，别空手来。',
    durationMin: 120, capacity: 20, remindBefore: [60, 15, 5], mentionAll: false,
  },
  {
    key: 'pvp', icon: '🏆', name: '周末比赛', title: '周末 PVP 比赛',
    description: '单败淘汰，冠军拿积分，报名了别鸽。',
    durationMin: 150, capacity: 32, remindBefore: [120, 30, 5], mentionAll: true,
  },
  {
    key: 'movie', icon: '🎬', name: '观影会', title: '群观影会',
    description: '晚八点开播，片单群里投票定，来就带点零食。',
    durationMin: 150, capacity: 0, remindBefore: [60, 10], mentionAll: false,
  },
  {
    key: 'voice', icon: '🎙', name: '语音开黑', title: '语音开黑',
    description: '语音房集合，随便打两把，缺人就在群里喊。',
    durationMin: 120, capacity: 0, remindBefore: [30, 5], mentionAll: false,
  },
  {
    key: 'build', icon: '🏗', name: '建筑活动', title: '集体建筑活动',
    description: '统一风格，先对齐方案再动手，别乱拆别人房子。',
    durationMin: 180, capacity: 0, remindBefore: [60, 15], mentionAll: false,
  },
  {
    key: 'meeting', icon: '📢', name: '群务会', title: '群务讨论会',
    description: '议题提前发群里，会上逐条过，有意见现在提。',
    durationMin: 60, capacity: 0, remindBefore: [60, 10], mentionAll: true,
  },
];

/** 模板默认时间：今天 20:00；过了或者不足 30 分钟准备，就顺到明天 20:00。 */
export function defaultTemplateStart(from = Date.now()): number {
  const parts = localParts(from);
  const today = zoned(parts.year, parts.month, parts.day, 20, 0);
  return today >= from + 30 * 60_000 ? today : today + DAY_MS;
}

/** 按名字（或 key）找内置模板，大小写不敏感。 */
export function findBuiltinTemplate(key: string): ActivityTemplatePreset | null {
  const text = String(key ?? '').trim().toLowerCase();
  if (!text) return null;
  return BUILTIN_TEMPLATES.find((item) => item.name.toLowerCase() === text || item.key === text) ?? null;
}

/** 模板列表里的一行摘要。 */
export function templateSummary(
  item: Pick<ActivityTemplatePreset, 'durationMin' | 'capacity' | 'remindBefore' | 'mentionAll'>,
): string {
  const remind = item.remindBefore.length > 0 ? `提前 ${item.remindBefore.join('/')} 分` : '不提前提醒';
  return [
    `${item.durationMin} 分钟`,
    item.capacity > 0 ? `${item.capacity} 人` : '不限人数',
    remind,
    item.mentionAll ? '@全体' : '',
  ].filter(Boolean).join(' · ');
}
