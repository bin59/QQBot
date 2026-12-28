/**
 * 趣味玩法（纯规则层，不碰数据库 / 不联网）：赛马、转盘、数字炸弹、群宠物、塔罗、成就。
 *
 * 所有随机都从「日期 / 用户」哈希出来（和运势同一套确定性思路）：
 *   - 赛马名单、赔率、冠军：每天固定（同一天谁看都一样，不会因为刷新变）；
 *   - 塔罗：同一人同一天固定；
 *   - 转盘、数字炸弹：真随机（`Math.random`）。
 */
import type { ButtonSpec } from './messages';

/** FNV-1a 32 位哈希，和 popular.ts / fortune.ts 同款。 */
export function hash32(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** 东八区日期（YYYY-MM-DD）。 */
export function shDay(now: number | Date = Date.now()): string {
  const ms = now instanceof Date ? now.getTime() : now;
  return new Date(ms + 8 * 3600_000).toISOString().slice(0, 10);
}

/** 东八区「时:分」。 */
export function shHour(now = Date.now()): number {
  return new Date(now + 8 * 3600_000).getUTCHours();
}

// ---------------------------------------------------------------------------
// 赛马押注
// ---------------------------------------------------------------------------

export interface RaceHorse {
  id: number;
  name: string;
  emoji: string;
  /** 今日赔率（1.5 ~ 6.0，1 位小数） */
  odds: number;
}

export const RACE_HORSES: ReadonlyArray<{ id: number; name: string; emoji: string }> = [
  { id: 1, name: '南瓜快跑', emoji: '🎃' },
  { id: 2, name: '苦力怕', emoji: '💥' },
  { id: 3, name: '铁傀儡', emoji: '🤖' },
  { id: 4, name: '钻石马', emoji: '💎' },
  { id: 5, name: '红石机车', emoji: '🚂' },
  { id: 6, name: '末影龙', emoji: '🐉' },
];

/** 每日几点开奖（东八区，整点）：之前可押注，之后结算。 */
export const RACE_CLOSE_HOUR = 20;
export const RACE_STAKE_MIN = 5;
export const RACE_STAKE_MAX = 200;

const RACE_LINES = [
  '一路冲线，丝滑得像刚打完补丁的服！',
  '最后五十米突然加速，观众都站起来了！',
  '弯道超车，解说都喊破音了！',
  '全程内道死守，稳稳拿下！',
  '一条直线甩开第二名半圈，离谱！',
  '终点前两百米发力，把悬念留到了最后一秒。',
];

/** 当天赛道：6 匹马 + 每匹赔率 + 冠军；同一天返回结果完全一致。 */
export function raceOfDay(day: string): { day: string; horses: RaceHorse[]; winner: number; line: string } {
  const horses = RACE_HORSES.map((horse) => {
    const base = 1.5 + (hash32(`race-odds|${day}|${horse.id}`) % 451) / 100; // 1.5 ~ 6.00
    return { ...horse, odds: Math.round(base * 10) / 10 };
  });
  const winner = RACE_HORSES[hash32(`race-winner|${day}`) % RACE_HORSES.length]!.id;
  const line = RACE_LINES[hash32(`race-line|${day}`) % RACE_LINES.length]!;
  return { day, horses, winner, line };
}

/** 这一场还在押注期吗？开奖前可押，开奖后可结算。 */
export function raceBettingOpen(now = Date.now()): boolean {
  return shHour(now) < RACE_CLOSE_HOUR;
}

/** 距开奖还有多少秒（已开奖返回 0）。 */
export function raceSecondsToClose(now = Date.now()): number {
  const hour = shHour(now);
  if (hour >= RACE_CLOSE_HOUR) return 0;
  return (RACE_CLOSE_HOUR - hour) * 3600;
}

export function racePayout(stake: number, odds: number): number {
  return Math.floor(Math.max(0, Math.trunc(stake)) * Number(odds || 0));
}

// ---------------------------------------------------------------------------
// 幸运转盘
// ---------------------------------------------------------------------------

export const WHEEL_COST = 5;
export const WHEEL_DAILY_LIMIT = 3;

export interface WheelPrize {
  key: string;
  label: string;
  weight: number;
  /** 加多少积分（0 表示不加） */
  points?: number;
  /** 加多少群宠经验 */
  petExp?: number;
}

export const WHEEL_PRIZES: WheelPrize[] = [
  { key: 'none', label: '谢谢参与（下次一定）', weight: 18 },
  { key: 'p2', label: '+2 积分', weight: 22, points: 2 },
  { key: 'p5', label: '+5 积分', weight: 24, points: 5 },
  { key: 'p10', label: '+10 积分', weight: 15, points: 10 },
  { key: 'p20', label: '+20 积分', weight: 9, points: 20 },
  { key: 'p50', label: '+50 积分', weight: 2, points: 50 },
  { key: 'pet5', label: '群宠经验 +5', weight: 10, petExp: 5 },
];

export function wheelTotalWeight(prizes: WheelPrize[] = WHEEL_PRIZES): number {
  return prizes.reduce((sum, item) => sum + item.weight, 0);
}

/** 按权重抽一个奖；`random` 传 0~1 的值，测试可固定。 */
export function spinWheel(random: number = Math.random(), prizes: WheelPrize[] = WHEEL_PRIZES): WheelPrize {
  const total = wheelTotalWeight(prizes);
  let roll = Math.min(Math.max(random, 0), 0.999999) * total;
  for (const prize of prizes) {
    roll -= prize.weight;
    if (roll < 0) return prize;
  }
  return prizes[prizes.length - 1]!;
}

// ---------------------------------------------------------------------------
// 数字炸弹
// ---------------------------------------------------------------------------

export const BOMB_DEFAULT_MIN = 1;
export const BOMB_DEFAULT_MAX = 100;
export const BOMB_MAX_LIMIT = 1000;

/** 在 [low, high] 里随机一个炸弹数。 */
export function pickBombSecret(low: number, high: number, random: number = Math.random()): number {
  const lo = Math.trunc(Math.min(low, high));
  const hi = Math.trunc(Math.max(low, high));
  return lo + Math.floor(Math.min(Math.max(random, 0), 0.999999) * (hi - lo + 1));
}

/** 猜一次：返回炸弹是否引爆 + 新的范围（未引爆时）。 */
export function bombGuess(
  state: { low: number; high: number; secret: number },
  guess: number,
): { hit: boolean; low: number; high: number } {
  if (guess === state.secret) return { hit: true, low: state.low, high: state.high };
  if (guess < state.secret) return { hit: false, low: guess + 1, high: state.high };
  return { hit: false, low: state.low, high: guess - 1 };
}

// ---------------------------------------------------------------------------
// 群宠物
// ---------------------------------------------------------------------------

export const PET_FEED_EXP = 5;
export const PET_FEED_COOLDOWN_SEC = 60;

export const PET_FORM_NAMES = ['蛋蛋', '幼崽', '小兽', '少年', '壮年', '灵兽', '神兽', '传说'];
export const PET_LEVEL_EXP = [0, 10, 30, 60, 120, 250, 500, 1000];

export interface PetLevelInfo {
  level: number;
  name: string;
  next: number | null;
  toNext: number;
  progress: number;
}

export function petLevelOf(exp: number): PetLevelInfo {
  const value = Math.max(0, Math.floor(Number(exp) || 0));
  let index = 0;
  for (let i = 0; i < PET_LEVEL_EXP.length; i += 1) {
    if (value >= PET_LEVEL_EXP[i]!) index = i;
  }
  const current = PET_LEVEL_EXP[index]!;
  const next = index + 1 < PET_LEVEL_EXP.length ? PET_LEVEL_EXP[index + 1]! : null;
  return {
    level: index + 1,
    name: PET_FORM_NAMES[index] ?? PET_FORM_NAMES[0]!,
    next,
    toNext: next === null ? 0 : Math.max(0, next - value),
    progress: next === null ? 100 : Math.min(100, Math.max(0, Math.round(((value - current) / (next - current)) * 100))),
  };
}

/** 转盘抽到「群宠经验」时不是所有场景都有宠物（私聊也有，按会话），随机起名用。 */
export const PET_DEFAULT_NAMES = ['小南瓜', '团子', '咕咕', '汤圆', '年糕', '布丁', '麻薯'];

// ---------------------------------------------------------------------------
// 每日塔罗（大阿尔卡那 22 张）
// ---------------------------------------------------------------------------

export interface TarotCard {
  id: number;
  name: string;
  keywords: string;
  upright: string;
  reversedText: string;
}

export const TAROT_CARDS: TarotCard[] = [
  { id: 0, name: '愚者', keywords: '新开始 · 冒险 · 自由', upright: '适合迈出第一步，轻松去试一件没做过的事。', reversedText: '先别拍脑袋，想清楚再出发，也别把任性当潇洒。' },
  { id: 1, name: '魔术师', keywords: '创造 · 行动 · 自信', upright: '手头工具都在，就差你开口或动手。', reversedText: '想法很多但没落地，先挑一件小事做完。' },
  { id: 2, name: '女祭司', keywords: '直觉 · 安静 · 洞察', upright: '相信第一感觉，答案藏在你心里。', reversedText: '别把所有话都憋着，也别忽略身边的提醒。' },
  { id: 3, name: '皇后', keywords: '丰盛 · 关怀 · 享受', upright: '好好吃饭好好休息，今天适合对自己好一点。', reversedText: '别把照顾别人当义务，也给自己留点余量。' },
  { id: 4, name: '皇帝', keywords: '秩序 · 稳定 · 掌控', upright: '把计划排好，稳稳推进，别人会信服你。', reversedText: '计划没跟上变化就别硬撑，松一点反而更顺。' },
  { id: 5, name: '教皇', keywords: '传统 · 指引 · 信任', upright: '向靠谱的人请教，或者照老办法来一次。', reversedText: '规矩是死的，今天可以换个更适合自己的做法。' },
  { id: 6, name: '恋人', keywords: '吸引 · 选择 · 默契', upright: '沟通顺，适合跟重要的人说句真心话。', reversedText: '选择太多反而为难，先问问自己真正想要什么。' },
  { id: 7, name: '战车', keywords: '前进 · 意志 · 胜利', upright: '状态在线，定好方向就往前冲。', reversedText: '方向没定就别猛踩油门，慢一点不丢人。' },
  { id: 8, name: '力量', keywords: '勇气 · 耐心 · 温柔的坚定', upright: '不用吵，也不用急，你稳得住就是最大的底牌。', reversedText: '现在有点累，允许自己休息，这不是认输。' },
  { id: 9, name: '隐士', keywords: '独处 · 思考 · 找答案', upright: '给自己一点安静的时间，答案会更清楚。', reversedText: '别把自己关太久，找个人聊两句也没关系。' },
  { id: 10, name: '命运之轮', keywords: '转机 · 循环 · 机遇', upright: '运气在转，留意突然冒出来的好机会。', reversedText: '事情反复不代表白做，换个节奏再来一遍。' },
  { id: 11, name: '正义', keywords: '公平 · 因果 · 坦诚', upright: '老实说、按规矩来，今天反而最省事。', reversedText: '心里不平衡就说出来，憋着只会更拧巴。' },
  { id: 12, name: '倒吊人', keywords: '换个角度 · 暂停 · 放下', upright: '停一下，换个视角，你想不通的事就有头绪了。', reversedText: '别为了等一个答案把自己吊在那儿，能动就先动。' },
  { id: 13, name: '死神', keywords: '结束与新生 · 蜕变', upright: '给旧习惯收个尾，新的开始会轻松很多。', reversedText: '该结束的别拖，留着只会占地方。' },
  { id: 14, name: '节制', keywords: '平衡 · 调和 · 耐心', upright: '节奏刚刚好，别加码也别松手。', reversedText: '最近有点过头了，往回找一找平衡。' },
  { id: 15, name: '恶魔', keywords: '欲望 · 诱惑 · 执念', upright: '识别诱惑，别让一时爽花掉太多积分。', reversedText: '你其实已经能抽身了，那就趁热打铁。' },
  { id: 16, name: '高塔', keywords: '突变 · 打破 · 真相', upright: '计划被打乱就重构，坏消息里往往有好提醒。', reversedText: '小裂缝补起来比塌了再修省事。' },
  { id: 17, name: '星星', keywords: '希望 · 灵感 · 疗愈', upright: '许个愿吧，今天适合做点让心里亮起来的小事。', reversedText: '别急着否定自己，先做完好眼下这一小步。' },
  { id: 18, name: '月亮', keywords: '潜意识 · 迷雾 · 想象', upright: '有些事看不透，先别急着下结论。', reversedText: '迷雾正在散去，把担心的事写下来会清楚很多。' },
  { id: 19, name: '太阳', keywords: '快乐 · 能量 · 好运气', upright: '今天状态超好，大方去玩、去分享。', reversedText: '别把开心藏太严，也别得意过头。' },
  { id: 20, name: '审判', keywords: '觉醒 · 总结 · 召唤', upright: '回头看看这几天的账，总结出一条就够用。', reversedText: '别老翻旧账，更别拿它为难现在的自己。' },
  { id: 21, name: '世界', keywords: '完成 · 圆满 · 新阶段', upright: '这事差不多收尾了，可以开下一个坑。', reversedText: '还差一点就完成，别在终点前走神。' },
];

const TAROT_ADVICE = [
  '慢慢来，比较快。', '把注意力放回自己身上。', '今天适合先完成，再完美。',
  '别急，好戏都在后头。', '想做的事，先做五分钟。', '该拒绝的时候，就好好拒绝。',
  '多喝水，早点睡，运气会跟着变好。', '别跟自己的坏心情较劲。', '开口问问，答案可能比猜的简单。',
  '认真生活的人，运气不会太差。',
];

export interface TarotDraw {
  date: string;
  card: TarotCard;
  reversed: boolean;
  advice: string;
}

/** 同一人同一天固定；换人或换天才变。 */
export function tarotOfDay(openid: string, date: string = shDay()): TarotDraw {
  const card = TAROT_CARDS[hash32(`tarot|${date}|${openid}`) % TAROT_CARDS.length]!;
  const reversed = hash32(`tarot-rev|${date}|${openid}`) % 2 === 1;
  const advice = TAROT_ADVICE[hash32(`tarot-advice|${date}|${openid}`) % TAROT_ADVICE.length]!;
  return { date, card, reversed, advice };
}

// ---------------------------------------------------------------------------
// 成就
// ---------------------------------------------------------------------------

export interface AchievementStats {
  totalCheckins: number;
  streak: number;
  fish: number;
  bestFishScore: number;
  cardKinds: number;
  botFavor: number;
  receivedFavor: number;
  spentPoints: number;
  raceWins: number;
  wheelSpins: number;
  petLevel: number;
}

export interface AchievementDef {
  code: string;
  name: string;
  icon: string;
  desc: string;
  target: number;
  reward: number;
  metric: (stats: AchievementStats) => number;
}

export const ACHIEVEMENTS: AchievementDef[] = [
  { code: 'first_checkin', name: '初来报到', icon: '🌱', desc: '完成第一次签到', target: 1, reward: 10, metric: (s) => s.totalCheckins },
  { code: 'streak7', name: '七天不断更', icon: '📆', desc: '连续签到 7 天', target: 7, reward: 20, metric: (s) => s.streak },
  { code: 'checkin30', name: '签到钉子户', icon: '🏠', desc: '累计签到 30 天', target: 30, reward: 30, metric: (s) => s.totalCheckins },
  { code: 'fish10', name: '摸鱼达人', icon: '🎣', desc: '累计钓到 10 条鱼', target: 10, reward: 15, metric: (s) => s.fish },
  { code: 'fishWhale', name: '鲸鱼娘见过你', icon: '🐋', desc: '钓到过鲸鱼娘', target: 1, reward: 50, metric: (s) => (s.bestFishScore >= 100 ? 1 : 0) },
  { code: 'cards5', name: '图鉴起步', icon: '🃏', desc: '收集 5 种不同的卡', target: 5, reward: 20, metric: (s) => s.cardKinds },
  { code: 'cards15', name: '图鉴大收藏家', icon: '🎴', desc: '收集 15 种不同的卡', target: 15, reward: 50, metric: (s) => s.cardKinds },
  { code: 'favor60', name: '交个朋友', icon: '💗', desc: '对机器人好感达到 60 分（Lv.4）', target: 60, reward: 20, metric: (s) => s.botFavor },
  { code: 'favor200', name: '亲密无间', icon: '💞', desc: '对机器人好感达到 200 分（Lv.6）', target: 200, reward: 50, metric: (s) => s.botFavor },
  { code: 'popular30', name: '人气选手', icon: '🌟', desc: '收到群友好感 30 分', target: 30, reward: 30, metric: (s) => s.receivedFavor },
  { code: 'spend100', name: '一掷千金', icon: '💰', desc: '累计花掉 100 积分', target: 100, reward: 20, metric: (s) => s.spentPoints },
  { code: 'raceWin', name: '赛马赢家', icon: '🏇', desc: '赢过一次赛马', target: 1, reward: 20, metric: (s) => s.raceWins },
  { code: 'wheel5', name: '转盘常客', icon: '🎰', desc: '转过 5 次转盘', target: 5, reward: 15, metric: (s) => s.wheelSpins },
  { code: 'pet3', name: '饲养员', icon: '🐾', desc: '本群宠物达到 Lv.3', target: 3, reward: 20, metric: (s) => s.petLevel },
];

// ---------------------------------------------------------------------------
// @机器人 欢迎卡 + 功能分类
// ---------------------------------------------------------------------------

export interface GuideCategory {
  key: string;
  /** 按钮标签：emoji + 2 字，QQ 客户端不会截断 */
  label: string;
  title: string;
  desc: string;
  /** 这个分类里展示的命令名（必须真实存在，`/玩法 分类` 里用） */
  commands: string[];
}

export const GUIDE_CATEGORIES: GuideCategory[] = [
  {
    key: '娱乐', label: '🎮娱乐', title: '🎮 娱乐玩法',
    desc: '抽卡、钓鱼、转盘、赛马、数字炸弹都在这儿',
    commands: ['抽卡', '钓鱼', '成语', '转盘', '赛马', '押注', '数字炸弹', '真心话', '戳一戳', '我的战绩'],
  },
  {
    key: '互动', label: '💗互动', title: '💗 互动社交',
    desc: '和机器人、和群友的好感，还有结缘与塔罗',
    commands: ['好感度', '送好感', '好感榜', '结缘', '塔罗', '运势', '抽签'],
  },
  {
    key: '心动物语', label: '💞心动', title: '💞 恋爱模拟 · 心动物语',
    desc: '6 位可攻略角色，3 章剧情多结局，你的选择决定结局',
    commands: ['心动物语'],
  },
  {
    key: '养成', label: '🐾养成', title: '🐾 养成收集',
    desc: '本群宠物、成就徽章、个人群周报',
    commands: ['宠物', '喂宠物', '成就', '周报'],
  },
  {
    key: '排行', label: '🏆排行', title: '🏆 榜单排行',
    desc: '积分榜、好感榜、南瓜币榜…看谁最厉害',
    commands: ['积分榜', '好感榜', '南瓜币', '在线榜', '阵亡榜', '击杀榜', '玩家列表'],
  },
  {
    key: '活动', label: '🎉活动', title: '🎉 活动与投票',
    desc: '发起活动、报名、群投票，一句话搞定',
    commands: ['活动', '投票', '提醒', '倒计时'],
  },
  {
    key: '服务器', label: '🖥服务器', title: '🖥 服务器与公会',
    desc: '服务器状态、玩家、公会与公会战',
    commands: ['服务器', '玩家', '在线', '公会', '公会菜单', '公会战', '公会战菜单', '我的绑定', '名额'],
  },
  {
    key: '工具', label: '🔧工具', title: '🔧 实用工具',
    desc: '天气、翻译、一言、词云、群报、早安晚安',
    commands: ['天气', '翻译', '一言', '群报', '词云', '早安', '晚安', '订阅'],
  },
  {
    key: '全部', label: '📖全部', title: '📖 全部命令',
    desc: '看所有命令和用法',
    commands: [],
  },
];

export function categoryByKey(key: string): GuideCategory | null {
  const normalized = String(key ?? '').trim().toLowerCase();
  return GUIDE_CATEGORIES.find((item) => item.key.toLowerCase() === normalized) ?? null;
}

/** 欢迎卡默认标题 / 介绍（网页后台可在「设置」改）。 */
export const DEFAULT_GUIDE_TITLE = '🎃猫娘机器人';
export const DEFAULT_GUIDE_INTRO = '南瓜国际服ai助手，陪你玩转群聊的猫娘助手～签到、抽卡、钓鱼、运势、好感、养成、小游戏都在这儿。';

export interface GuideText {
  title?: string;
  intro?: string;
}

function guideTextOf(guide?: GuideText): { title: string; intro: string } {
  const title = String(guide?.title ?? '').trim() || DEFAULT_GUIDE_TITLE;
  const intro = String(guide?.intro ?? '').trim() || DEFAULT_GUIDE_INTRO;
  return { title, intro };
}

/** @机器人 欢迎卡正文：介绍 + 图片（`![标题 #宽 #高](url)`；没图时省略图片块） + 引导语。 */
export function buildGuideMarkdown(imageUrl = '', guide?: GuideText): string {
  const { title, intro } = guideTextOf(guide);
  const lines = [
    `# ${title}`,
    '',
    `> ${intro}`,
    '',
    '发 `/玩法` 看分类菜单，发 `/help` 看全部命令。',
  ];
  if (imageUrl) {
    lines.push('', `![${title} #640px #320px](${imageUrl})`);
  }
  lines.push('', '---', '', '> 点下面的分类按钮，挑一个玩法开始吧 👇');
  return lines.join('\n');
}

/** 欢迎卡按钮：所有大功能分类，一排两个（官方限制最多 5 行 × 5 键）。 */
export function buildGuideButtons(): ButtonSpec[][] {
  const rows: ButtonSpec[][] = [];
  const items = GUIDE_CATEGORIES;
  for (let i = 0; i < items.length; i += 2) {
    const row: ButtonSpec[] = items.slice(i, i + 2).map((category, j) => ({
      id: `guide_${i + j}`,
      label: category.label,
      actionType: 2 as const,
      data: `/玩法 ${category.key}`,
      enter: true,
      reply: true,
      style: 1 as const,
    }));
    rows.push(row);
  }
  return rows;
}

/** 欢迎卡纯文本降级版本（没 Markdown 权限时用）。 */
export function buildGuidePlain(guide?: GuideText): string {
  const { title, intro } = guideTextOf(guide);
  return [
    `${title} · ${intro}`,
    '发 /玩法 看分类菜单，发 /help 看全部命令。',
    '分类：' + GUIDE_CATEGORIES.map((item) => item.key).join(' / '),
  ].join('\n');
}