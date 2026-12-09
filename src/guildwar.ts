/**
 * 公会战的纯规则层：常量、三路据点、段位、军令与结算口径。
 *
 * 这里不碰数据库，也不依赖消息上下文：命令层、网页接口和测试共用同一套口径，
 * 免得「群里显示 1000 分夺旗、网页显示 800」这种对不上的问题。
 */

export type GuildWarStatus = 'signup' | 'ready' | 'live' | 'settled' | 'canceled' | 'merged';
export type GuildWarLane = 'vanguard' | 'center' | 'throne';

/** 每个公会最多 8 人出战，报名最多 20 人（后 12 人自动进替补席）。 */
export const WAR_STARTERS = 8;
export const WAR_SIGNUPS = 20;
/** 单路夺旗线：先到 1000 战功直接拿旗，拿满 3 面旗提前结束。 */
export const LANE_TARGET = 1000;
/** 默认报名时长 / 战斗时长 / 锁阵容后等对手的宽限。 */
export const SIGNUP_HOURS = 24;
export const LIVE_HOURS = 48;
export const READY_TIMEOUT_HOURS = 24;
/** 赛季默认 4 周。 */
export const SEASON_DAYS = 28;
/** 约战给双方留的报名时间。 */
export const CHALLENGE_SIGNUP_HOURS = 6;

/** 战功来源：群发言每分钟 1 点；捐献 1 积分 = 2 战功（单场每人最多 1000 战功）。 */
export const WAR_CHAT_POINTS = 1;
export const WAR_DONATE_RATE = 2;
export const WAR_DONATE_CAP = 1000;

/** 结算奖励：签到积分，直接进个人账户。 */
export const WAR_REWARD = { win: 120, draw: 80, loss: 50, mvp: 100 } as const;

/** 赛季积分：胜 30 + 连胜加成（每连胜 +5，最多 +25）；平 15；负 10。 */
export const WAR_POINTS = { win: 30, draw: 15, loss: 10, bye: 15, streakStep: 5, streakMax: 25 } as const;

export interface LaneDef {
  key: GuildWarLane;
  name: string;
  icon: string;
  desc: string;
}

export const LANES: LaneDef[] = [
  { key: 'vanguard', name: '前哨', icon: '🚩', desc: '先锋对拼，抢下前哨先声夺人' },
  { key: 'center', name: '主阵', icon: '⚔️', desc: '中军主力，战功最集中的一路' },
  { key: 'throne', name: '王座', icon: '👑', desc: '决战之地，逆风翻盘靠这一路' },
];

export function laneOf(value: string | undefined | null): GuildWarLane {
  const key = String(value ?? '').trim().toLowerCase();
  if (key === 'vanguard' || key === '前哨' || key === '先锋' || key === '1') return 'vanguard';
  if (key === 'throne' || key === '王座' || key === '决战' || key === '3') return 'throne';
  return 'center';
}

export function laneLabel(lane: GuildWarLane): string {
  return LANES.find((item) => item.key === lane)?.name ?? '主阵';
}

export function laneIcon(lane: GuildWarLane): string {
  return LANES.find((item) => item.key === lane)?.icon ?? '⚔️';
}

export function warStatusLabel(status: GuildWarStatus): string {
  switch (status) {
    case 'signup': return '报名中';
    case 'ready': return '等待匹配';
    case 'live': return '进行中';
    case 'settled': return '已结束';
    case 'canceled': return '已取消';
    case 'merged': return '已并入';
    default: return status;
  }
}

export interface GuildTier {
  name: string;
  min: number;
  icon: string;
}

/** 赛季段位：按赛季积分，只升不降（赛季结束重算）。 */
export const GUILD_TIERS: GuildTier[] = [
  { name: '青铜', min: 0, icon: '🥉' },
  { name: '白银', min: 60, icon: '⚪' },
  { name: '黄金', min: 150, icon: '🥇' },
  { name: '铂金', min: 300, icon: '🔷' },
  { name: '钻石', min: 500, icon: '💎' },
  { name: '王者', min: 800, icon: '👑' },
];

/** 当前段位 + 距下一段还差多少分；王者返回 next=null。 */
export function tierOf(points: number): { tier: GuildTier; next: GuildTier | null; need: number; progress: number } {
  const value = Math.max(0, Math.trunc(points));
  let index = 0;
  for (let i = 0; i < GUILD_TIERS.length; i += 1) {
    if (value >= GUILD_TIERS[i]!.min) index = i;
  }
  const tier = GUILD_TIERS[index]!;
  const next = GUILD_TIERS[index + 1] ?? null;
  if (!next) return { tier, next: null, need: 0, progress: 100 };
  const span = next.min - tier.min;
  const progress = Math.max(0, Math.min(100, Math.round(((value - tier.min) / Math.max(1, span)) * 100)));
  return { tier, next, need: Math.max(0, next.min - value), progress };
}

/** 军令：每日三条，达成后手动领取战功（同一天同一条只能领一次）。 */
export const GUILD_WAR_MISSIONS = [
  { code: 'checkin', name: '每日签到', desc: '今天完成一次 /签到', target: 1, reward: 30 },
  { code: 'chat', name: '百言军令', desc: '战期内群发言 20 次（每分钟计 1 次）', target: 20, reward: 60 },
  { code: 'donate', name: '输粮军令', desc: '战期内给公会捐献 200 积分', target: 200, reward: 80 },
] as const;

export type GuildWarMissionCode = typeof GUILD_WAR_MISSIONS[number]['code'];

export function missionByCode(code: string): typeof GUILD_WAR_MISSIONS[number] | null {
  return GUILD_WAR_MISSIONS.find((item) => item.code === code) ?? null;
}

/** 胜负 → 赛季积分（连胜按结算前的连胜数算加成）。 */
export function seasonPointsFor(result: 'win' | 'draw' | 'loss' | 'bye', streak = 0): number {
  if (result === 'draw') return WAR_POINTS.draw;
  if (result === 'loss') return WAR_POINTS.loss;
  if (result === 'bye') return WAR_POINTS.bye;
  const bonus = Math.min(WAR_POINTS.streakMax, Math.max(0, streak) * WAR_POINTS.streakStep);
  return WAR_POINTS.win + bonus;
}

export function rewardFor(result: 'win' | 'draw' | 'loss' | 'bye'): number {
  if (result === 'win') return WAR_REWARD.win;
  if (result === 'draw') return WAR_REWARD.draw;
  return WAR_REWARD.loss;
}

/** 「还有 2 天 3 小时」这种给人看的剩余时间。 */
export function humanLeft(until: string | number | Date, now = Date.now()): string {
  const time = until instanceof Date ? until.getTime() : new Date(until).getTime();
  if (!Number.isFinite(time)) return '—';
  const diff = time - now;
  if (diff <= 0) return '已到时间';
  const minutes = Math.ceil(diff / 60_000);
  if (minutes < 60) return `${minutes} 分钟`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} 小时${minutes % 60 ? ` ${minutes % 60} 分` : ''}`;
  const days = Math.floor(hours / 24);
  return `${days} 天${hours % 24 ? ` ${hours % 24} 小时` : ''}`;
}

/** 三路比分 → 战旗归属；返回每路已经拿到旗的公会（0 表示没人拿到）。 */
export interface LaneStanding {
  lane: GuildWarLane;
  a: number;
  b: number;
  flag: number;
  captured: boolean;
}

export function laneStandings(
  scores: Array<{ lane: GuildWarLane; guildA: number; guildB: number }>,
  flags: Array<{ lane: GuildWarLane; guildId: number }>,
  guildA: number,
  guildB: number,
): LaneStanding[] {
  return LANES.map((def) => {
    const score = scores.find((item) => item.lane === def.key);
    const flag = flags.find((item) => item.lane === def.key);
    return {
      lane: def.key,
      a: score?.guildA ?? 0,
      b: score?.guildB ?? 0,
      flag: flag ? (flag.guildId === guildB ? 2 : 1) : 0,
      captured: Boolean(flag),
    };
  });
}
