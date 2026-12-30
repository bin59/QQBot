/**
 * 网页后台「群玩法 → 小游戏」统一菜单接口：GET /api/minigames/overview
 *
 * 一处给齐所有小游戏的真实玩法目录（鱼种/卡池/题库/塔罗/奖池/形态）、当前运行参数、
 * 数据库计数与小游戏命令调用热度，供「小游戏」页各子页签展示，不编造假数据。
 */
import type { FunApiInput, FunApiResult } from './funapi';
import {
  ACHIEVEMENTS, PET_FEED_COOLDOWN_SEC, PET_FEED_EXP, PET_FORM_NAMES, PET_LEVEL_EXP,
  RACE_CLOSE_HOUR, RACE_STAKE_MAX, RACE_STAKE_MIN,
  TAROT_CARDS, WHEEL_COST, WHEEL_DAILY_LIMIT, WHEEL_PRIZES, shDay,
} from '../fun';
import {
  FISH, GACHA_CARDS, GACHA_COST, GACHA_DAILY_LIMIT, FISH_DAILY_LIMIT,
  IDIOMS, RARITY_RATES, TRUTHS,
} from './games';

const MINIGAME_COMMANDS = new Set([
  '签到', '积分榜', '我的积分', '钓鱼', '抽卡', '成语', '真心话', '我的战绩',
  '骰子', '猜拳', '硬币', '随机数', '抽签', '运势', '一言',
  '赛马', '押注', '转盘', '数字炸弹', '投票', '宠物', '喂宠物', '结缘',
  '成就', '周报', '塔罗', '玩法', '玩法播报', '心动物语', '海龟汤', '戳一戳',
]);

const COUNT_TABLES = [
  'game_stats', 'gacha_logs', 'race_bets', 'wheel_logs', 'bombs', 'votes',
  'vote_ballots', 'pets', 'bonds', 'achievements', 'soup_games', 'love_saves', 'feeds',
] as const;

export async function handleMiniGamesApi(input: FunApiInput): Promise<FunApiResult | null> {
  const { method, pathname, db, bot } = input;
  if (pathname !== '/api/minigames/overview') return null;
  if (method !== 'GET') return { status: 405, data: { ok: false, error: '只支持 GET' } };
  if (db.persistent === false) {
    return { status: 503, data: { ok: false, error: '数据库未启用：小游戏数据都要靠 MySQL，先在 .env 里开启 QQBOT_DB_ENABLED' } };
  }

  const settings = bot?.settings?.get?.();
  const games = {
    gachaCost: settings?.games?.gachaCost ?? GACHA_COST,
    gachaDailyLimit: settings?.games?.gachaDailyLimit ?? GACHA_DAILY_LIMIT,
    fishDailyLimit: settings?.games?.fishDailyLimit ?? FISH_DAILY_LIMIT,
  };
  const [counts, usageRows] = await Promise.all([
    db.counts([...COUNT_TABLES]),
    db.getCommandUsage(500).catch(() => []),
  ]);
  const usageMap = new Map<string, { count: number; lastAt: string }>();
  for (const row of usageRows) {
    const name = String(row.command ?? '');
    if (!MINIGAME_COMMANDS.has(name)) continue;
    const prev = usageMap.get(name);
    if (prev) prev.count += 1;
    else usageMap.set(name, { count: 1, lastAt: String(row.usedAt ?? '') });
  }
  const usage = [...usageMap.entries()]
    .map(([command, value]) => ({ command, count: value.count, lastAt: value.lastAt }))
    .sort((a, b) => b.count - a.count);

  return {
    status: 200,
    data: {
      ok: true,
      day: shDay(),
      settings: {
        games,
        funDigest: {
          enabled: settings?.funDigest?.enabled === true,
          time: settings?.funDigest?.time ?? '',
          groups: settings?.funDigest?.groups ?? [],
        },
        guide: {
          title: settings?.guide?.title ?? '',
          intro: settings?.guide?.intro ?? '',
        },
      },
      counts,
      usage,
      catalog: {
        fish: { list: FISH, dailyLimit: games.fishDailyLimit },
        gacha: { cards: GACHA_CARDS, rarities: RARITY_RATES, cost: games.gachaCost, dailyLimit: games.gachaDailyLimit },
        idiom: { list: IDIOMS },
        truth: { list: TRUTHS },
        tarot: { cards: TAROT_CARDS },
        wheel: { cost: WHEEL_COST, dailyLimit: WHEEL_DAILY_LIMIT, prizes: WHEEL_PRIZES },
        race: { closeHour: RACE_CLOSE_HOUR, stakeMin: RACE_STAKE_MIN, stakeMax: RACE_STAKE_MAX },
        pet: { feedExp: PET_FEED_EXP, cooldownSec: PET_FEED_COOLDOWN_SEC, forms: PET_FORM_NAMES, levelExp: PET_LEVEL_EXP },
        achievements: ACHIEVEMENTS.map((item) => ({ code: item.code, name: item.name, icon: item.icon, desc: item.desc, reward: item.reward })),
        links: [
          { sub: 'gacha', label: '抽卡' },
          { sub: 'tarot', label: '每日塔罗' },
          { sub: 'fortune', label: '运势抽签' },
          { sub: 'soup', label: '海龟汤' },
          { sub: 'poke', label: '戳一戳' },
          { sub: 'love', label: '心动物语' },
        ],
      },
    },
  };
}
