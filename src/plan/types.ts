import { type PlanPlayerDetails } from '../playerDetails';

export type { PlanPlayerDetails };

export interface PlanPlayer {
  uuid: string;
  name: string;
  nickname?: string;
  platform: 'java' | 'bedrock';
}

/** 南瓜币榜的一行。余额取自 Plan 的经济曲线表，按每个玩家最新一条采样算。 */
export interface PlanBalance {
  uuid: string;
  name: string;
  platform: 'java' | 'bedrock';
  balance: number;
}

/** 玩家档案：能查到的都塞进来，查不到的给 null，由命令层决定怎么显示。 */
export interface PlanProfile {
  /** plan_users.id，供详情查询关联 sessions / user_info 等表 */
  userId?: number;
  uuid: string;
  name: string;
  nickname?: string;
  platform: 'java' | 'bedrock';
  /** 南瓜币余额；从没被采样过就是 null */
  balance: number | null;
  /** 余额排名（1 起）；没有余额时为 null */
  balanceRank: number | null;
  /** 首次加入 / 最后离开，epoch 毫秒 */
  registered: number;
  lastSeen: number;
  /** 当前是否在服里 */
  online: boolean;
  /** 累计在线秒数（含挂机，AFK 也算在线） */
  totalSeconds: number;
  sessions: number;
  mobKills: number;
  deaths: number;
  pvpKills: number;
  pvpDeaths: number;
  /** 最近 20 次采样平均延迟（ms） */
  avgPing: number | null;
  /** 是否被服里封禁 / 是否 OP */
  banned: boolean;
  opped: boolean;
}

/** 排行榜类型：累计在线时长 / 阵亡次数 / 击杀数。 */
export type PlanRankKind = 'playtime' | 'deaths' | 'kills';

/** 排行榜的一行。value 是主指标，extra 是次要指标（含义随榜单）。 */
export interface PlanRankRow {
  uuid: string;
  name: string;
  platform: 'java' | 'bedrock';
  /** 主指标：在线秒数 / 阵亡次数 / 总击杀 */
  value: number;
  /** 次要指标：登录次数 / 被玩家击杀 / 玩家击杀 */
  extra: number;
}

/** 玩家列表的一行：名字、加入时间、最近在线、累计时长、最近登录 IP。 */
export interface PlanPlayerRow {
  uuid: string;
  name: string;
  platform: 'java' | 'bedrock';
  /** 首次加入（注册）时间，epoch 毫秒 */
  registered?: number;
  /** 最近一次上线，epoch 毫秒；从没进过服是 0 */
  lastSeen: number;
  /** 当前是否在服里 */
  online: boolean;
  /** 累计在线秒数（含挂机，在线中的会话按现在算） */
  totalSeconds: number;
  /** 累计 AFK 秒数 */
  afkSeconds?: number;
  /** 最近一次登录 IP（Plan 采集到的 join_address） */
  lastIp?: string;
  sessions: number;
}

/** 当前在线的玩家。 */
export interface PlanOnlinePlayer {
  name: string;
  platform: 'java' | 'bedrock';
  /** 本次上线时间，epoch 毫秒 */
  since: number;
  /** 已在线秒数 */
  seconds: number;
  ping: number | null;
}

/** 服务器概况（Plan 自己采集的 TPS / 硬件指标）。 */
export interface PlanSummary {
  serverName: string;
  version: string;
  players: number;
  online: number;
  /** 今天有过登录的玩家数 */
  todayActive: number;
  /** 近 7 天新注册玩家数 */
  weekNew: number;
  /** 有几台服务器（多服概况用；旧调用方可以忽略） */
  serverCount?: number;
  tps: number | null;
  mspt: number | null;
  cpu: number | null;
  ramMb: number | null;
  entities: number | null;
  chunks: number | null;
}

/** 多服务器概况里的一台服务器：plan_servers 一行 + 该服的在线 / 今日活跃 / 总玩家 / 最新采样。 */
export interface PlanServerOverview {
  id: number;
  name: string;
  webAddress: string;
  version: string;
  /** 最近一次 TPS 采样时间（epoch ms，0 = 没采样过） */
  lastSampleAt: number;
  /** 最新采样够新（5 分钟内）→ 服务器在跑 */
  live: boolean;
  /** 当前在线人数（未结束的 session 数；服务器在跑且最新采样的 players_online 更大时取它） */
  online: number;
  /** 当前在线玩家名单 */
  onlinePlayers: PlanOnlinePlayer[];
  /** 今日登录过的玩家人数 */
  todayActive: number;
  /** 今日登录过的玩家名（最近登录在前，最多 20 个） */
  todayPlayers: string[];
  /** 这台服务器的玩家总数（plan_sessions 里出现过的不同玩家） */
  totalPlayers: number;
  tps: number | null;
  mspt: number | null;
  cpu: number | null;
  ramMb: number | null;
  entities: number | null;
  chunks: number | null;
  /** 最新 TPS 采样里的在线人数（players_online） */
  sampledOnline: number | null;
}

export interface PlanLookup {
  search(keyword: string): Promise<PlanPlayer[]>;
  /** 南瓜币排行（只含余额 > 0 的玩家）。 */
  topBalances(limit: number, offset: number): Promise<PlanBalance[]>;
  /** 有余额记录的玩家数（不是总玩家数）。 */
  balanceCount(): Promise<number>;
  /** 按游戏 ID / 中文昵称 / UUID 找一个人，附带他在服里的全部统计。 */
  profile(keyword: string): Promise<PlanProfile | null>;
  /** 玩家全量档案详情（Plan 库里能查到的所有资料）；不支持时返回 null */
  playerDetails?(keyword: string): Promise<PlanPlayerDetails | null>;
  /** 累计在线时长排行（含挂机，在线中的会话按当前时间算）。 */
  topPlaytime(limit: number, offset: number): Promise<PlanRankRow[]>;
  /** 阵亡次数排行。 */
  topDeaths(limit: number, offset: number): Promise<PlanRankRow[]>;
  /** 击杀排行：玩家击杀 + 怪物击杀 的总和。 */
  topKills(limit: number, offset: number): Promise<PlanRankRow[]>;
  /** 榜单上有数据的玩家数（不是总玩家数）。 */
  rankCount(kind: PlanRankKind): Promise<number>;
  /** 玩家列表：按最近在线倒序，在服的排最前。 */
  listPlayers(limit: number, offset: number): Promise<PlanPlayerRow[]>;
  /** 注册过的玩家总数（不是在线人数）。 */
  playerCount(): Promise<number>;
  onlinePlayers(): Promise<PlanOnlinePlayer[]>;
  summary(): Promise<PlanSummary | null>;
  /** 多服务器概况：每台 plan_servers 一条（在线名单 / 今日活跃 / 总玩家 / 最新采样指标）。 */
  serverOverviews(): Promise<PlanServerOverview[]>;
  /** 一批玩家名的「最后上线时间」（epoch ms，名不区分大小写；在服里的算现在，没进过服是 0）。 */
  lastSeenByNames(names: string[]): Promise<Record<string, number>>;
  close(): Promise<void>;
}

export const SECTION_SIGN = /§./g;

export function stripColors(value: string): string {
  return value.replace(SECTION_SIGN, '').trim();
}



