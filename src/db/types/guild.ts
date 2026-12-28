export type { GuildWarLane, GuildWarStatus } from '../../guildwar';
import type { GuildWarLane, GuildWarStatus } from '../../guildwar';

/** 公会里的身份：会长唯一，副会长可多个。 */
export type GuildRole = 'leader' | 'vice' | 'member';
/** 加入方式：自由加入 / 需要审批。 */
export type GuildJoinMode = 'open' | 'approve';

export interface GuildRow {
  id: number;
  name: string;
  notice: string;
  /** 公会长期介绍：宗旨、招募要求等，跟公告分开存 */
  description: string;
  ownerOpenid: string;
  joinMode: GuildJoinMode;
  createdAt: string;
  /** 成员数、总贡献：列表与名片用的聚合值 */
  memberCount: number;
  contribution: number;
}

export interface GuildMemberRow {
  guildId: number;
  openid: string;
  displayName: string;
  role: GuildRole;
  /** 贡献 = 发言 + 捐献 */
  contribution: number;
  chatPoints: number;
  donatedPoints: number;
  joinedAt: string;
  lastActive: string;
}

export interface GuildRequestRow {
  guildId: number;
  openid: string;
  displayName: string;
  createdAt: string;
}

/** 公会公告历史：每次发布留底，名片上的 notice 只是最新一条。 */
export interface GuildAnnouncementRow {
  id: number;
  guildId: number;
  authorOpenid: string;
  authorName: string;
  content: string;
  /** 发布时是否 @ 了公会全体成员 */
  atAll: boolean;
  createdAt: string;
}

/**
 * 公会战：一个赛季 4 周、每周一轮；一轮里两个公会各出 8 人，分三路抢据点。
 * 全部数据落在机器人自己的库，和游戏无关，靠群活跃 / 捐献 / 军令累计战功。
 * 类型定义在纯规则模块 `guildwar.ts`，这里 re-export 方便调用方只引 db。
 */

export interface GuildSeasonRow {
  id: number;
  /** 第几赛季，只增不减 */
  seq: number;
  name: string;
  status: 'active' | 'ended';
  startsAt: string;
  endsAt: string;
  createdAt: string;
}

export interface GuildWarRow {
  id: number;
  seasonId: number;
  round: number;
  status: GuildWarStatus;
  guildA: number;
  guildB: number | null;
  aScore: number;
  bScore: number;
  aFlags: number;
  bFlags: number;
  aPower: number;
  bPower: number;
  signupUntil: string;
  startsAt: string;
  endsAt: string;
  /** 0 = 平局，null = 还没结算 */
  winnerId: number | null;
  mvpOpenid: string;
  mvpName: string;
  note: string;
  createdAt: string;
  settledAt: string;
  /** 连表带出来的公会名，解散后会变空 */
  aName: string;
  bName: string;
}

export interface GuildWarPlayerRow {
  warId: number;
  guildId: number;
  openid: string;
  displayName: string;
  lane: GuildWarLane;
  power: number;
  score: number;
  isStarter: boolean;
  signedAt: string;
  updatedAt: string;
}

export interface GuildWarFlagRow {
  warId: number;
  lane: GuildWarLane;
  guildId: number;
  capturedAt: string;
}

export interface GuildWarEventRow {
  id: number;
  warId: number;
  guildId: number;
  openid: string;
  /** 连表带出的玩家名，系统事件为空 */
  name: string;
  kind: 'start' | 'signup' | 'lane' | 'chat' | 'donate' | 'mission' | 'flag' | 'settle' | 'mvp' | 'reward' | 'match' | 'cancel' | 'manual';
  points: number;
  note: string;
  createdAt: string;
}

export interface GuildWarStatsRow {
  guildId: number;
  seasonId: number;
  guildName: string;
  played: number;
  wins: number;
  losses: number;
  draws: number;
  points: number;
  streak: number;
  bestStreak: number;
  flagsFor: number;
  flagsAgainst: number;
  scoreFor: number;
  scoreAgainst: number;
  mvpCount: number;
  updatedAt: string;
}

/** 一路的战况：两边各自的总战功。 */
export interface GuildWarLaneScore {
  lane: GuildWarLane;
  guildA: number;
  guildB: number;
}

/** 公会战面板一次给前端的数据。 */
export interface GuildWarMission {
  code: 'checkin' | 'chat' | 'donate';
  name: string;
  desc: string;
  progress: number;
  target: number;
  reward: number;
  done: boolean;
  claimed: boolean;
}
