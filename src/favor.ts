/**
 * 好感度系统的纯规则层：等级、加分上限、AI 语气提示。
 *
 * 三套好感共用这份定义，不碰数据库、不依赖运行时状态，单元测试可以直接覆盖：
 *   - 群友 ↔ 机器人：`BOT_FAVOR_LEVELS`，长期互动累积，AI 聊天按等级调整语气；
 *   - 群友 ↔ 群友：`PAIR_FAVOR_LEVELS`，每天 /送好感 一次 +3，同一人每天一次；
 *   - `FAVOR_RULES` 是全部加分与每日上限的唯一来源。
 */

export interface FavorLevel {
  /** 达到这一级所需的最低好感分。 */
  min: number;
  name: string;
  /** 给大模型的关系语气提示（群友对机器人的等级才有）。 */
  tone?: string;
}

/** 群友 ↔ 机器人：Lv.1 ~ Lv.8。 */
export const BOT_FAVOR_LEVELS: readonly FavorLevel[] = [
  { min: 0, name: '陌生', tone: '礼貌客气、保持一点距离，称呼对方「你」' },
  { min: 10, name: '眼熟', tone: '友善客气，可以自然搭话，但不要过于自来熟' },
  { min: 30, name: '熟络', tone: '轻松自然，偶尔开个无伤大雅的小玩笑' },
  { min: 60, name: '朋友', tone: '亲切热情，用朋友的口吻聊天，会主动关心对方' },
  { min: 100, name: '好友', tone: '熟络的老朋友口吻，可以互相打趣、轻松撒娇' },
  { min: 200, name: '亲密', tone: '非常亲近，说话带点撒娇和黏人，会惦记对方' },
  { min: 400, name: '知己', tone: '把对方当最信任的人，语气亲昵，愿意分享心事' },
  { min: 800, name: '羁绊', tone: '无条件偏向对方，亲昵又依赖，会明显表现出偏爱' },
];

/** 群友 ↔ 群友：关系等级（送好感攒得慢，门槛比机器人低）。 */
export const PAIR_FAVOR_LEVELS: readonly FavorLevel[] = [
  { min: 0, name: '陌生' },
  { min: 6, name: '认识' },
  { min: 15, name: '有点好感' },
  { min: 30, name: '熟络' },
  { min: 60, name: '亲近' },
  { min: 120, name: '密友' },
  { min: 240, name: '挚友' },
  { min: 400, name: '羁绊' },
];

export interface FavorLevelInfo {
  /** 从 0 开始的等级下标。 */
  index: number;
  /** 展示用等级（从 1 开始）：Lv.1 ~ Lv.8。 */
  level: number;
  name: string;
  /** 给大模型的语气提示（群友对机器人的等级才有）。 */
  tone: string;
  min: number;
  /** 下一级门槛；已满级为 null。 */
  next: number | null;
  /** 距下一级还差多少分；满级为 0。 */
  toNext: number;
  /** 当前等级内进度 0~100。 */
  progress: number;
}

/** 按分数查等级；负数、小数、NaN 都夹到 0。 */
export function favorLevelOf(score: number, levels: readonly FavorLevel[] = BOT_FAVOR_LEVELS): FavorLevelInfo {
  const value = Math.max(0, Math.floor(Number(score) || 0));
  let index = 0;
  for (let i = 0; i < levels.length; i += 1) {
    if (value >= levels[i]!.min) index = i;
  }
  const current = levels[index]!;
  const next = levels[index + 1] ?? null;
  const span = next ? next.min - current.min : 1;
  return {
    index,
    level: index + 1,
    name: current.name,
    tone: current.tone ?? '',
    min: current.min,
    next: next ? next.min : null,
    toNext: next ? Math.max(0, next.min - value) : 0,
    progress: next ? Math.min(100, Math.max(0, Math.round(((value - current.min) / span) * 100))) : 100,
  };
}

export function botFavorLevel(score: number): FavorLevelInfo {
  return favorLevelOf(score, BOT_FAVOR_LEVELS);
}

export function pairFavorLevel(score: number): FavorLevelInfo {
  return favorLevelOf(score, PAIR_FAVOR_LEVELS);
}

/**
 * 全部加分与限次规则。
 *
 * 防刷分有「三道闸」（短时间不能一直刷）：
 *   1. 同来源冷却：`cooldownSec[来源]` 秒内同一个来源不再加分（聊天 / AI 3 分钟、成语 2 分钟、钓鱼 / 抽卡 1 分钟）；
 *   2. 每小时上限：滚动 60 分钟内对机器人最多 +`botHourlyCap` 分（不分来源，扔聊天 + AI 轮流也封顶）；
 *   3. 每天上限：`botDailyCap`（东八区 0 点重置）。
 * 群友互送：每次 +`giftPoints`，每天 `giftDailyLimit` 次、同一人每天一次，
 * 两次之间至少间隔 `giftGapSec` 秒（不能一口气把三次全送完）。
 */
export type BotFavorReason = 'checkin' | 'fish' | 'gacha' | 'idiom' | 'chat' | 'ai';

export const FAVOR_RULES = {
  checkin: 5,
  fish: 3,
  gacha: 2,
  idiom: 2,
  chat: 1,
  ai: 1,
  botDailyCap: 50,
  botHourlyCap: 15,
  /** 各来源两次加分之间的最短间隔（秒）；0 表示不单独冷却（签到本来一天一次）。 */
  cooldownSec: {
    checkin: 0,
    fish: 60,
    gacha: 60,
    idiom: 120,
    chat: 180,
    ai: 180,
  } as Record<BotFavorReason, number>,
  giftPoints: 3,
  giftDailyLimit: 3,
  /** 两次 /送好感 之间至少间隔（秒）：10 分钟。 */
  giftGapSec: 600,
} as const;

/** 冷却剩余秒数转人话：不足 1 分钟按秒，否则向上取整到分钟。 */
export function favorWaitText(seconds: number): string {
  const value = Math.max(1, Math.ceil(Number(seconds) || 0));
  if (value < 60) return `${value} 秒`;
  return `${Math.ceil(value / 60)} 分钟`;
}

/** 防刷规则的一句话说明（命令面板 / 后台共用）。 */
export const FAVOR_LIMIT_TEXT =
  `同来源冷却（聊天/AI ${Math.round(FAVOR_RULES.cooldownSec.chat / 60)} 分钟、成语 ${Math.round(FAVOR_RULES.cooldownSec.idiom / 60)} 分钟、` +
  `钓鱼/抽卡 ${Math.round(FAVOR_RULES.cooldownSec.fish / 60)} 分钟）· 每小时最多 +${FAVOR_RULES.botHourlyCap} 分 · 每天最多 +${FAVOR_RULES.botDailyCap} 分`;

/** 写入好感流水的来源文字，后台直接展示。 */
export const FAVOR_REASONS = {
  checkin: '签到',
  fish: '钓鱼',
  gacha: '抽卡',
  idiom: '成语接龙',
  chat: '群聊互动',
  ai: 'AI 对话',
  gift: '送好感',
} as const;

/**
 * 给大模型的长期好感提示：按当前分数对应的等级追加语气要求。
 * 明确告诉模型不要主动报分数、不要编造关系，避免聊天里冒出一句「我对你好感 72 分」。
 */
export function favorPromptFor(score: number, userName = ''): string {
  const value = Math.max(0, Math.floor(Number(score) || 0));
  const info = botFavorLevel(value);
  const who = userName ? `「${userName}」` : '对方';
  return [
    `【长期好感度】你和${who}的好感度为 Lv.${info.level}「${info.name}」（${value} 分）。`,
    `请用符合这段关系的语气回应：${info.tone ?? ''}。`,
    '好感度来自长期互动，会随交流自然变化；不要主动报出分数或等级，也不要编造设定之外的关系和经历。',
  ].join('');
}