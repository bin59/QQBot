import type { BotDatabase, ActivityRow } from './../../db';

import type { MessageContext } from './../../types';


// ---------- 命令辅助 ----------

// ---------- 命令 ----------

export async function pickActivity(
  db: BotDatabase,
  ctx: MessageContext,
  token?: string,
): Promise<{ activity?: ActivityRow; error?: string }> {
  const id = Number(String(token ?? '').replace(/^#/, '').trim());
  if (Number.isInteger(id) && id > 0) {
    const row = await db.getGroupActivity(id, ctx.targetOpenid);
    return row ? { activity: row } : { error: `没找到活动 #${id}（只认本群的）` };
  }
  const latest = await db.getLatestActivity(ctx.targetOpenid);
  return latest ? { activity: latest } : { error: '本群还没有报名中/进行中的活动，先用 /活动发起 开一场' };
}

export function usage(): string {
  return [
    '活动用法：',
    '/活动                          看本群活动',
    '/活动发起 标题 | 12-12 20:00 | 20 | 说明',
    '/报名 [编号] [备注]            报名（编号可省，自动认最新活动）',
    '/退报名 [编号]                 退出报名，候补自动补位',
    '/名单 [编号] [页码]            报名 / 签到名单',
    '/活动签到 [编号] [@人]         到场签到（管理员可代签）',
    '/活动统计 [编号]               出勤统计（不带编号看历史）',
    '/活动模板                      内置模板 + 本群模板，点按钮一键开',
    '/活动模板用 副本团 [时间]      用模板发起（默认今天/明天 20:00）',
    '/活动模板存 名字 [编号]        把这场活动存成模板',
    '管理员：/活动通知 /活动提醒 /活动改（含 显示 开始,结束,截止）/活动结束 /活动取消 /活动模板删',
    '',
    '时间写法：12-12 20:00、今天 20:00、明晚 8:00、+90（分钟后）',
    '提醒：/活动发起 标题 | 时间 | 名额 | 说明 | 提醒:60,10',
    '@全体成员：任意位置写 @全体，发起和「开始」提醒会 at 所有人',
  ].join('\n');
}

export function alreadyDone(activity: ActivityRow): string | null {
  if (activity.status === 'canceled') return '这个活动已经取消了';
  if (activity.status === 'finished') return '这个活动已经结束了';
  return null;
}



