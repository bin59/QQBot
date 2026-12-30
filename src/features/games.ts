import fs from 'node:fs';
import path from 'node:path';
import type { Router } from '../router';
import type { BotDatabase } from '../db';
import { FAVOR_RULES } from '../favor';
import { favorGainNote, grantBotFavor } from './favor';
import { shanghaiDate } from './popular';

interface GameData {
  fish?: number;
  /** 历史字段：积分已统一到 bot_checkins.points，这里只保留旧值供启动迁移清零。 */
  coins?: number;
  bestFish?: string;
  cards?: Record<string, number>;
  idiom?: string;
  idiomUser?: string;
  lastGameAt?: number;
  /** 抽卡限次用：最后一次抽卡的日期（YYYY-MM-DD，东八区）。 */
  gachaDay?: string;
  /** 当天已抽次数，跨天自动归零。 */
  gachaCount?: number;
  /** 钓鱼限次用：最后一次钓鱼的日期（YYYY-MM-DD，东八区）。 */
  fishDay?: string;
  /** 当天已钓次数，跨天自动归零。 */
  fishCount?: number;
}

export const FISH = [
  { name: '小鲫鱼', rarity: '常见', score: 1 },
  { name: '草鱼', rarity: '常见', score: 2 },
  { name: '锦鲤', rarity: '稀有', score: 10 },
  { name: '金枪鱼', rarity: '稀有', score: 12 },
  { name: '灯笼鱼', rarity: '史诗', score: 30 },
  { name: '鲸鱼娘', rarity: '传说', score: 100 },
];

export type CardRarity = 'N' | 'R' | 'SR' | 'SSR';

export interface GachaCard {
  id: string;
  name: string;
  rarity: CardRarity;
  icon: string;
}

/** 卡池唯一数据源：生成器 scripts/gen-cards.cjs 从这里读，避免菜单/图/逻辑三处不一致。 */
export const GACHA_CARDS: GachaCard[] = [
  // 常见 ×7
  { id: 'pumpkin', name: '南瓜切蔬菜', rarity: 'N', icon: 'pumpkin' },
  { id: 'fish', name: '大肥鱼', rarity: 'N', icon: 'fish' },
  { id: 'woodpick', name: '木镐新手', rarity: 'N', icon: 'pickaxe' },
  { id: 'bread', name: '面包', rarity: 'N', icon: 'bread' },
  { id: 'glowstone', name: '萤石', rarity: 'N', icon: 'glowstone' },
  { id: 'blockcat', name: '方块猫', rarity: 'N', icon: 'cat' },
  { id: 'coal', name: '煤炭', rarity: 'N', icon: 'coal' },
  // 稀有 ×6
  { id: 'island', name: '空岛探险家', rarity: 'R', icon: 'island' },
  { id: 'redstone', name: '红石工程师', rarity: 'R', icon: 'redstone' },
  { id: 'enchant', name: '附魔书', rarity: 'R', icon: 'book' },
  { id: 'enderpearl', name: '末影珍珠', rarity: 'R', icon: 'ender' },
  { id: 'diamond', name: '钻石', rarity: 'R', icon: 'diamond' },
  { id: 'disc', name: '唱片', rarity: 'R', icon: 'disc' },
  // 史诗 ×5
  { id: 'dragonknight', name: '末影龙骑士', rarity: 'SR', icon: 'dragon' },
  { id: 'beacon', name: '信标守护者', rarity: 'SR', icon: 'beacon' },
  { id: 'wither', name: '凋零猎手', rarity: 'SR', icon: 'wither' },
  { id: 'netherite', name: '下界合金', rarity: 'SR', icon: 'netherite' },
  { id: 'potion', name: '药水大师', rarity: 'SR', icon: 'potion' },
  // 传说 ×2
  { id: 'pumpkinpie', name: '南瓜派大师', rarity: 'SSR', icon: 'pie' },
  { id: 'whale', name: '鲸鱼娘', rarity: 'SSR', icon: 'whale' },
];

/** 抽一次卡要花的积分（钓鱼等小游戏产出）。 */
export const GACHA_COST = 10;

/** 每人每天最多抽几次，按东八区自然日重置。 */
export const GACHA_DAILY_LIMIT = 3;

/** 每人每天最多钓几次，按东八区自然日重置。 */
export const FISH_DAILY_LIMIT = 5;

/** 今天还剩几次钓鱼机会；`limit` 默认取代码里的值，网页改了参数就传当前值。 */
export function fishRemaining(
  data: { fishDay?: string; fishCount?: number },
  today: string,
  limit: number = FISH_DAILY_LIMIT,
): number {
  const used = data.fishDay === today ? Math.max(0, Number(data.fishCount ?? 0)) : 0;
  return Math.max(0, limit - used);
}

/** 稀有度权重（千分比）：N 50% / R 30% / SR 19.5% / SSR 0.5%。 */
export const RARITY_RATES: ReadonlyArray<{ rarity: CardRarity; weight: number }> = [
  { rarity: 'N', weight: 500 },
  { rarity: 'R', weight: 300 },
  { rarity: 'SR', weight: 195 },
  { rarity: 'SSR', weight: 5 },
];

/** 按权重掷稀有度，rand 可注入便于测试。 */
export function rollRarity(rand: number = Math.random()): CardRarity {
  const total = RARITY_RATES.reduce((sum, item) => sum + item.weight, 0);
  const point = Math.min(Math.max(rand, 0), 0.999999) * total;
  let rest = point;
  for (const item of RARITY_RATES) {
    rest -= item.weight;
    if (rest < 0) return item.rarity;
  }
  return 'N';
}

/** 今天还剩几次抽卡机会；`limit` 默认取代码里的值，网页改了参数就传当前值。 */
export function gachaRemaining(
  data: { gachaDay?: string; gachaCount?: number },
  today: string,
  limit: number = GACHA_DAILY_LIMIT,
): number {
  const used = data.gachaDay === today ? Math.max(0, Number(data.gachaCount ?? 0)) : 0;
  return Math.max(0, limit - used);
}

/** 没有注入 settings 时（单元测试的假 bot）退回代码里的默认值。 */
function gamesOf(bot: { settings?: { get(): { games: { gachaCost: number; gachaDailyLimit: number; fishDailyLimit: number } } } }): {
  gachaCost: number;
  gachaDailyLimit: number;
  fishDailyLimit: number;
} {
  return bot.settings?.get().games ?? { gachaCost: GACHA_COST, gachaDailyLimit: GACHA_DAILY_LIMIT, fishDailyLimit: FISH_DAILY_LIMIT };
}

/** 卡面图路径：优先 cwd/public，回退到编译产物同级 public。 */
export function cardImagePath(id: string): string | null {
  if (!/^[a-z0-9_-]+$/.test(id)) return null;
  const candidates = [
    path.resolve(process.cwd(), 'public', 'cards', `${id}.png`),
    path.resolve(__dirname, '..', 'public', 'cards', `${id}.png`),
  ];
  return candidates.find((file) => fs.existsSync(file)) ?? null;
}

export const IDIOMS = [
  '一心一意', '意气风发', '发扬光大', '大显身手', '手到擒来', '来日方长',
  '长驱直入', '入木三分', '分秒必争', '争先恐后', '后来居上', '上行下效',
  '效犬马力', '力挽狂澜', '澜沧江畔', '畔岸无边', '边走边看', '见多识广',
  '广开言路', '路不拾遗', '遗世独立', '立意新颖', '颖脱而出', '出类拔萃',
];

export const TRUTHS = [
  '群里你最想@谁一起打游戏？',
  '你在本服干过最离谱的一件事是什么？',
  '如果明天服务器关服，你最舍不得什么？',
  '你给自己的建筑打几分？',
  '最近一次笑出声是因为谁？',
  '你偷偷藏了什么宝贝在箱子底？',
  '如果变成服里的一只生物，你想当什么？',
];

function roll<T>(items: T[]): T {
  return items[Math.floor(Math.random() * items.length)]!;
}

async function readData(db: BotDatabase, userOpenid: string): Promise<GameData> {
  const row = await db.getGameData(userOpenid);
  if (!row) return {};
  try {
    const value = JSON.parse(row.dataJson);
    return value && typeof value === 'object' ? value as GameData : {};
  } catch {
    return {};
  }
}

function writeData(db: BotDatabase, userOpenid: string, data: GameData): Promise<void> {
  return db.setGameData(userOpenid, JSON.stringify(data));
}

export function registerGameCommands(router: Router, db: BotDatabase): void {
  router.register({
    name: '钓鱼',
    aliases: ['fish'],
    description: `钓一条鱼攒积分，每天限次（默认 ${FISH_DAILY_LIMIT} 次，网页可调）`,
    cooldownMs: 4000,
    handler: async ({ ctx, bot }) => {
      const { fishDailyLimit } = gamesOf(bot);
      const data = await readData(db, ctx.userOpenid);
      const today = shanghaiDate();
      const remaining = fishRemaining(data, today, fishDailyLimit);
      if (remaining <= 0) {
        return `今天的 ${fishDailyLimit} 次钓鱼机会已经用完了，明天再来吧～\n（每天 0 点重置）`;
      }
      const fish = roll(FISH);
      const best = !data.bestFish ||
        (FISH.find((item) => item.name === data.bestFish)?.score ?? 0) < fish.score;
      // 积分统一账户：钓鱼直接加到签到积分里（和 /签到 同一份），并单独记来源供经验折算
      const total = await db.addCheckinPoints(
        `${ctx.scene}:${ctx.userOpenid}`, ctx.authorName, fish.score, 'fish',
      );
      const unified = db.persistent !== false && typeof db.getUnifiedPoints === 'function'
        ? await db.getUnifiedPoints(ctx.userOpenid).catch(() => null)
        : null;
      const usedToday = fishDailyLimit - remaining + 1;
      await writeData(db, ctx.userOpenid, {
        ...data,
        fish: (data.fish ?? 0) + 1,
        bestFish: best ? fish.name : data.bestFish,
        fishDay: today,
        fishCount: usedToday,
        lastGameAt: Date.now(),
      });
      const favor = await grantBotFavor(db, ctx, FAVOR_RULES.fish, 'fish');
      const note = favorGainNote(favor);
      return `🎣 ${ctx.authorName} 钓到了【${fish.name}】(${fish.rarity}) +${fish.score} 分\n` +
        `累计 ${(data.fish ?? 0) + 1} 条，总积分 ${unified?.points ?? total} · 今日 ${usedToday}/${fishDailyLimit} 次` +
        (note ? `\n${note}` : '');
    },
  });

  router.register({
    name: '抽卡',
    description: `抽一张角色卡，消耗 ${GACHA_COST} 积分，每天限次（网页可调）`,
    cooldownMs: 4000,
    handler: async ({ ctx, bot }) => {
      const { gachaCost, gachaDailyLimit } = gamesOf(bot);
      const data = await readData(db, ctx.userOpenid);
      const today = shanghaiDate();
      const remaining = gachaRemaining(data, today, gachaDailyLimit);
      if (remaining <= 0) {
        return `今天的 ${gachaDailyLimit} 次抽卡机会已经用完了，明天再来吧～\n（每天 0 点重置）`;
      }
      const key = `${ctx.scene}:${ctx.userOpenid}`;
      // 积分只有一份：签到和钓鱼都加到 bot_checkins.points，按 openid 汇总所有账户
      const unified = db.persistent !== false && typeof db.getUnifiedPoints === 'function'
        ? await db.getUnifiedPoints(ctx.userOpenid)
        : { points: Math.max(0, Number((await db.getCheckin(key))?.points ?? 0)), entries: [] };
      const points = unified.points;
      if (points < gachaCost) {
        return `抽卡要 ${gachaCost} 积分，你现在只有 ${points} 分。\n先去 /签到、/钓鱼 攒点积分吧～`;
      }
      const paid = db.persistent !== false && typeof db.spendTotalPoints === 'function'
        ? await db.spendTotalPoints(ctx.userOpenid, gachaCost)
        : await db.spendCheckinPoints(key, gachaCost);
      if (!paid) {
        // 并发下积分刚被花掉，这次不扣、不抽
        return '积分刚好被别的操作花掉了，再发一次试试～';
      }
      const rarity = rollRarity();
      const pool = GACHA_CARDS.filter((card) => card.rarity === rarity);
      const card = roll(pool);
      const cards = { ...(data.cards ?? {}) };
      cards[card.name] = (cards[card.name] ?? 0) + 1;
      const usedToday = gachaDailyLimit - remaining + 1;
      const leftPoints = points - gachaCost;
      await writeData(db, ctx.userOpenid, {
        ...data,
        cards,
        gachaDay: today,
        gachaCount: usedToday,
        lastGameAt: Date.now(),
      });
      await db.insertGachaLog({
        userOpenid: ctx.userOpenid,
        name: ctx.authorName,
        scene: ctx.scene,
        groupOpenid: ctx.scene === 'group' ? ctx.targetOpenid : '',
        cardId: card.id,
        cardName: card.name,
        rarity,
      }).catch((error: unknown) => {
        // 积分已经扣了，不能因为写流水失败把整次抽卡作废，记一条 warn 就继续回复
        bot.logger?.warn('抽卡流水写入失败', { card: card.id, error: String(error) });
      });

      const favor = await grantBotFavor(db, ctx, FAVOR_RULES.gacha, 'gacha');
      const note = favorGainNote(favor);
      const celebrate = rarity === 'SSR' ? '\n🎉 传说降临！0.5% 的运气！' : rarity === 'SR' ? '\n✨ 史诗品质！' : '';
      const summary = `🃏 ${ctx.authorName} 抽到【${card.name}】· ${rarity}${celebrate}\n` +
        `该卡已拥有 ${cards[card.name]} 张（卡池共 ${GACHA_CARDS.length} 张）\n` +
        `-${gachaCost} 积分，剩余 ${leftPoints} 分 · 今日 ${usedToday}/${gachaDailyLimit} 次` +
        (note ? `\n${note}` : '');
      const image = cardImagePath(card.id);
      if (!image) return summary;
      try {
        await bot.replyImage(ctx, image);
      } catch (error) {
        bot.logger?.warn('卡面图发送失败，回退纯文本', { card: card.id, error: String(error) });
      }
      return summary;
    },
  });

  router.register({
    name: '成语',
    description: '成语接龙：/成语 <四字成语>（接不上就输）',
    cooldownMs: 1500,
    handler: async ({ ctx, rawArgs }) => {
      const word = rawArgs.trim();
      if (!/^[\u4e00-\u9fa5]{4}$/.test(word)) return '用法: /成语 <四字成语>';
      const data = await readData(db, ctx.userOpenid);
      if (data.idiom && data.idiomUser !== ctx.userOpenid && !IDIOMS.includes(word)) {
        return `不在我的词库里，咕～当前词是「${data.idiom}」，要接「${data.idiom.slice(-1)}」开头`;
      }
      if (data.idiom && word[0] !== data.idiom.slice(-1)) {
        return `接不上！要用「${data.idiom.slice(-1)}」开头，当前词「${data.idiom}」`;
      }
      const next = IDIOMS.find((item) =>
        item[0] === word.slice(-1) && item !== word && item !== data.idiom,
      );
      if (!next) {
        await writeData(db, ctx.userOpenid, { ...data, lastGameAt: Date.now() });
        const favor = await grantBotFavor(db, ctx, FAVOR_RULES.idiom, 'idiom');
        const note = favorGainNote(favor);
        return `「${word}」接不下去了，${ctx.authorName} 赢！` + (note ? `\n${note}` : '');
      }
      await writeData(db, ctx.userOpenid, {
        ...data, idiom: next, idiomUser: data.idiomUser ?? ctx.userOpenid, lastGameAt: Date.now(),
      });
      const favor = await grantBotFavor(db, ctx, FAVOR_RULES.idiom, 'idiom');
      const note = favorGainNote(favor);
      return `接得好！我接「${next}」，轮到你接「${next.slice(-1)}」` + (note ? `\n${note}` : '');
    },
  });

  router.register({
    name: '真心话',
    aliases: ['truth'],
    description: '随机真心话',
    cooldownMs: 2000,
    handler: () => `❓ ${roll(TRUTHS)}`,
  });

  router.register({
    name: '我的战绩',
    aliases: ['战绩'],
    description: '查看钓鱼/抽卡战绩',
    handler: async ({ ctx, bot }) => {
      const { gachaCost, gachaDailyLimit, fishDailyLimit } = gamesOf(bot);
      const data = await readData(db, ctx.userOpenid);
      const cards = Object.entries(data.cards ?? {})
        .sort((a, b) => b[1] - a[1]).slice(0, 8)
        .map(([name, count]) => `${name}×${count}`).join('、') || '无';
      const remaining = gachaRemaining(data, shanghaiDate(), gachaDailyLimit);
      const remainingFish = fishRemaining(data, shanghaiDate(), fishDailyLimit);
      const unified = db.persistent !== false && typeof db.getUnifiedPoints === 'function'
        ? await db.getUnifiedPoints(ctx.userOpenid)
        : null;
      const points = unified?.points ?? Math.max(0, Number((await db.getCheckin(`${ctx.scene}:${ctx.userOpenid}`))?.points ?? 0));
      return [
        `# ${ctx.authorName} 的战绩`,
        `钓鱼 ${data.fish ?? 0} 条 · 总积分 ${points}（签到和钓鱼共用）`,
        `最佳渔获：${data.bestFish ?? '暂无'}`,
        `今日钓鱼剩余：${remainingFish}/${fishDailyLimit} 次`,
        `今日抽卡剩余：${remaining}/${gachaDailyLimit} 次（每次 ${gachaCost} 积分）`,
        `卡牌：${cards}`,
      ].join('\n');
    },
  });
}
