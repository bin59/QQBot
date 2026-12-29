import type { Scene } from '../../types';

export interface CheckinRow {
  key: string;
  name: string;
  last: string | null;
  streak: number;
  total: number;
  points: number;
  /** 已经花掉的积分（抽卡等消费），等级/经验按 points + spentPoints 算，花分不掉级。 */
  spentPoints: number;
  /** 累计从钓鱼拿到的积分：只按 20% 计入等级经验，避免钓鱼把等级冲太高。 */
  fishPoints: number;
  /** 累计获得的所有积分 = points + spentPoints（所有来源之和，消费不掉级）。 */
  earnedPoints: number;
}

/** 单个积分账户的扣分项（key 为 bot_checkins.key，含 scene 前缀）。 */
export interface PointEntry {
  key: string;
  points: number;
}

/** 群友 ↔ 机器人好感：一人一行（跨群合并），`todayDate` 用来按天重置今日上限。 */
export interface FavorBotRow {
  openid: string;
  name: string;
  score: number;
  todayScore: number;
  todayDate: string | null;
  lastGainAt: string | null;
}

/** 群友 ↔ 群友好感：有向一条（A → B），互送就是两条，双向合计时两边相加。 */
export interface FavorPairRow {
  fromOpenid: string;
  fromName: string;
  toOpenid: string;
  toName: string;
  score: number;
  totalGiven: number;
  lastDate: string | null;
  updatedAt: string;
}

/** 群友人气榜：按「收到的好感」聚合出来的一行。 */
export interface FavorReceivedRow {
  openid: string;
  name: string;
  received: number;
  givers: number;
}

/** 好感流水：谁给谁加了多少、什么来源、送好感的留言。 */
export interface FavorLogRow {
  id: number;
  kind: string;
  fromOpenid: string;
  fromName: string;
  toOpenid: string;
  toName: string;
  delta: number;
  reason: string;
  message: string;
  scene: string;
  groupOpenid: string;
  day: string;
  createdAt: string;
}

export interface CountdownRow {
  id: string;
  name: string;
  target: string;
  owner: string;
  createdAt: string;
}

/** 成就解锁记录（一人一个 code 只一行）。 */
export interface AchievementRow {
  openid: string;
  code: string;
  unlockedAt: string;
}

/** 赛马押注：一人一天一注。 */
export interface RaceBetRow {
  id: number;
  day: string;
  openid: string;
  name: string;
  horse: number;
  stake: number;
  odds: number;
  checkinKey: string;
  settled: boolean;
  won: boolean;
  payout: number;
  createdAt: string;
}

/** 转盘流水。 */
export interface WheelLogRow {
  id: number;
  openid: string;
  name: string;
  prize: string;
  delta: number;
  day: string;
  createdAt: string;
}

/** 数字炸弹：每个会话一条状态。 */
export interface BombRow {
  groupOpenid: string;
  low: number;
  high: number;
  secret: number;
  active: boolean;
  startedBy: string;
  guessCount: number;
}

/** 群投票。 */
export interface VoteRow {
  id: number;
  groupOpenid: string;
  title: string;
  optionsJson: string;
  createdBy: string;
  createdByName: string;
  closed: boolean;
  createdAt: string;
}

/** 投票选票：同一人一人一票（可改选项）。 */
export interface VoteBallotRow {
  voteId: number;
  userOpenid: string;
  name: string;
  optionIndex: number;
}

/** 群宠物。 */
export interface PetRow {
  groupOpenid: string;
  name: string;
  exp: number;
  feeds: number;
  lastFedBy: string;
  lastFedAt: string | null;
  createdAt: string;
}

/** 结缘关系（a_openid < b_openid 排序存）。 */
export interface BondRow {
  aOpenid: string;
  aName: string;
  bOpenid: string;
  bName: string;
  createdAt: string;
}

/** 恋爱模拟存档：每个玩家每个角色一份进度。 */
export interface LoveSaveRow {
  openid: string;
  characterId: string;
  chapter: number;
  affection: number;
  trust: number;
  heart: number;
  ending: string;
  updatedAt: string;
}

/** 海龟汤对局：每开一局插一行，status='playing' 的那行就是当前进行中的一局。 */
export interface SoupGameRow {
  id: number;
  /** group:<群openid> 或 c2c:<用户openid>：每个会话各自一局 */
  sceneKey: string;
  puzzleId: number;
  /** playing / solved / revealed / abandoned */
  status: string;
  startedBy: string;
  startedByName: string;
  solvedBy: string;
  solvedByName: string;
  /** 已提问次数 */
  questions: number;
  /** 已用提示次数 */
  hints: number;
  /** 开局日（YYYY-MM-DD，东八区） */
  day: string;
  createdAt: string;
  updatedAt: string;
  finishedAt: string;
}


export interface GameStatsRow {
  userOpenid: string;
  dataJson: string;
  updatedAt: string;
}

/** 每次抽卡的流水记录，用于后台图鉴与统计。 */
export interface GachaLogRow {
  id: number;
  userOpenid: string;
  name: string;
  scene: string;
  groupOpenid: string;
  cardId: string;
  cardName: string;
  rarity: string;
  createdAt: string;
}

export interface GachaStats {
  total: number;
  users: number;
  byRarity: Record<string, number>;
  byCard: Array<{ cardId: string; cardName: string; rarity: string; count: number }>;
  top: Array<{ userOpenid: string; name: string; count: number; ssr: number }>;
}

/** 单个群友的图鉴统计（后台按群友筛选图鉴用）。 */
export interface GachaMemberStats {
  total: number;
  byRarity: Record<string, number>;
  byCard: Array<{ cardId: string; cardName: string; rarity: string; count: number }>;
}

export interface FeedRow {
  id: number;
  scene: Scene;
  openid: string;
  url: string;
  keyword: string;
  lastGuid: string;
  enabled: boolean;
  createdAt: string;
}
