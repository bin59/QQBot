import type { Router } from '../router';
import type { BotDatabase } from '../db';
import type { PlanLookup, PlanProfile, PlanSummary } from '../plan';
import { NullPlanReader } from '../plan';
import { skinPngFor } from '../skin';
import { buildRankResult, rankLine } from './rankview';

/**
 * 服务器数据查询：南瓜币排行、玩家档案、在线列表、玩家列表、服务器概况。
 * 全部数据来自 Plan 插件自己的只读库（plan_* 表），不碰 MC 服务器进程。
 */

const PAGE_SIZE = 10;
/** 榜单不截断名次：有多少人排多少页（用 Infinity 表示没有上限）。 */
const MAX_PAGE = Number.POSITIVE_INFINITY;
/** 玩家列表页更大：几百号人，10 条一页会翻到天荒地老。 */
const LIST_PAGE_SIZE = 15;
const LIST_MAX_PAGE = Number.POSITIVE_INFINITY;
/** 只是防手滑输天文数字，不是名次上限。 */
const PAGE_CEILING = 10_000;

/** 千分位；digits=0 用于排行榜，档案里用默认 2 位。 */
export function formatMoney(value: number, digits = 2): string {
  if (!Number.isFinite(value)) return '0';
  const text = value.toFixed(digits);
  const [int, dec] = text.split('.');
  return `${(int ?? '0').replace(/\B(?=(\d{3})+(?!\d))/g, ',')}${dec ? `.${dec}` : ''}`;
}

/** 累计在线时长：193 小时 14 分 / 3 天 4 小时。 */
export function formatPlaytime(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds));
  if (total < 60) return '不到 1 分钟';
  const days = Math.floor(total / 86400);
  const hours = Math.floor((total % 86400) / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  if (days > 0) return `${days} 天${hours > 0 ? ` ${hours} 小时` : ''}`;
  if (hours > 0) return `${hours} 小时${minutes > 0 ? ` ${minutes} 分` : ''}`;
  return `${minutes} 分钟`;
}

/** 本地时间 YYYY-MM-DD HH:mm。 */
export function formatWhen(ms: number): string {
  if (!ms) return '无记录';
  const d = new Date(ms);
  const pad = (value: number): string => String(value).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** 相对时间：刚刚 / 12 分钟前 / 3 小时前 / 2 天前 / 具体日期。 */
export function formatAgo(ms: number, now = Date.now()): string {
  if (!ms) return '无记录';
  const diff = Math.max(0, now - ms);
  if (diff < 60_000) return '刚刚';
  if (diff < 3_600_000) return `${Math.floor(diff / 60_000)} 分钟前`;
  if (diff < 86_400_000) return `${Math.floor(diff / 3_600_000)} 小时前`;
  if (diff < 7 * 86_400_000) return `${Math.floor(diff / 86_400_000)} 天前`;
  return formatWhen(ms).slice(0, 10);
}

/** 榜单分隔线：等宽字符，任何字体下都不会歪。 */
const RULE = '──────────────────';

/** 名次徽章：前三名奖牌，4~10 名键帽数字，再往后就是普通序号。 */
export function rankBadge(rank: number): string {
  const medals = ['🥇', '🥈', '🥉'];
  if (rank >= 1 && rank <= 3) return medals[rank - 1]!;
  const keycaps = ['4️⃣', '5️⃣', '6️⃣', '7️⃣', '8️⃣', '9️⃣', '🔟'];
  if (rank <= 10) return keycaps[rank - 4]!;
  return `${rank}.`;
}

/** 玩家名：基岩角色补一个平台标记，省得看到前导点发愣。 */
function who(name: string, platform: 'java' | 'bedrock'): string {
  return platform === 'bedrock' ? `${name}（基岩）` : name;
}

/** 榜单外壳：标题 → 分隔线 → 条目 → 分隔线 → 页脚；页脚为空就省掉第二根线。 */
function board(title: string, total: number, lines: string[], footer: string): string {
  const out = [`${title} · 共 ${total} 人`, RULE, ...lines];
  if (footer) out.push(RULE, footer);
  return out.join('\n');
}

/** 单个码点的显示宽度：中文 / 全角 / emoji 算 2 列。 */
function charWidth(codePoint: number): number {
  if (codePoint > 0xffff) return 2;
  if (codePoint >= 0x1100 && (
    codePoint <= 0x115f
    || codePoint === 0x2329 || codePoint === 0x232a
    || (codePoint >= 0x2e80 && codePoint <= 0xa4cf && codePoint !== 0x303f)
    || (codePoint >= 0xac00 && codePoint <= 0xd7a3)
    || (codePoint >= 0xf900 && codePoint <= 0xfaff)
    || (codePoint >= 0xfe30 && codePoint <= 0xfe6f)
    || (codePoint >= 0xff00 && codePoint <= 0xff60)
    || (codePoint >= 0xffe0 && codePoint <= 0xffe6)
  )) return 2;
  return 1;
}

/** 按显示宽度右补空格，中文不会把列挤歪。 */
export function padWidth(text: string, width: number): string {
  let used = 0;
  for (const ch of text) used += charWidth(ch.codePointAt(0) ?? 0);
  return used >= width ? text : text + ' '.repeat(width - used);
}

/** Plan 没启用时是 NullPlanReader，给出明确原因而不是「查不到」。 */
function planOf(bot: { plan?: PlanLookup }): PlanLookup | null {
  if (!bot.plan || bot.plan instanceof NullPlanReader) return null;
  return bot.plan;
}

const NO_PLAN = '服务器数据没连上：Plan 只读库未启用（QQBOT_PLAN_ENABLED=false，或正在 dry-run）。';

/** 实际能翻几页：按真实总数算，不截断。 */
function pagesOf(total: number, pageSize = PAGE_SIZE, maxPage = MAX_PAGE): number {
  return Math.max(1, Math.min(maxPage, Math.ceil(total / pageSize)));
}

/** 页码参数：纯数字且在合理范围内才认，其它一律第 1 页。 */
function parsePage(raw: string, maxPage = MAX_PAGE): number {
  const parsed = Number(raw.trim());
  const cap = Math.min(maxPage, PAGE_CEILING);
  return Number.isInteger(parsed) && parsed >= 1 && parsed <= cap ? parsed : 1;
}

/** 排行榜页脚：第几页、下一页、只列前 N 名；单页且没截断时留空，不占版面。 */
function rankFooter(
  page: number,
  total: number,
  command: string,
  pageSize = PAGE_SIZE,
  maxPage = MAX_PAGE,
): string {
  const pages = pagesOf(total, pageSize, maxPage);
  const foot: string[] = [];
  if (pages > 1) foot.push(`第 ${page}/${pages} 页`);
  if (page < pages) foot.push(`/${command} ${page + 1} 看下一页`);
  return foot.join(' · ');
}

/** 空榜 / 翻过头。 */
function rankEmpty(page: number, total: number, emptyHint: string, pageSize = PAGE_SIZE, maxPage = MAX_PAGE): string {
  if (total === 0) return emptyHint;
  return `没有第 ${page} 页了，一共 ${pagesOf(total, pageSize, maxPage)} 页`;
}

export function registerServerInfoCommands(
  router: Router,
  db: BotDatabase,
  deps: { skinOf?: (uuid: string, apiBase: string) => Promise<Buffer | null> } = {},
): void {
  const loadSkin = deps.skinOf ?? ((uuid: string, apiBase: string) => skinPngFor(uuid, { apiBase }));
  router.register({
    visibility: 'serverinfo',
    name: '南瓜币',
    aliases: ['富豪榜', '金币榜', 'balance', 'pumpkin'],
    description: '南瓜币排行榜：/南瓜币 [页码]',
    cooldownMs: 1500,
    handler: async ({ bot, rawArgs }) => {
      const plan = planOf(bot);
      if (!plan) return NO_PLAN;
      const page = parsePage(rawArgs);
      try {
        const [rows, total] = await Promise.all([
          plan.topBalances(PAGE_SIZE, (page - 1) * PAGE_SIZE),
          plan.balanceCount(),
        ]);
        if (rows.length === 0) {
          return total === 0
            ? '还没有南瓜币采样数据（Plan 的经济扩展还没记录到余额）'
            : `没有第 ${page} 页了，一共 ${pagesOf(total)} 页`;
        }
        const lines = rows.map((row, i) => {
          const rank = (page - 1) * PAGE_SIZE + i + 1;
          return `${rankBadge(rank)} ${who(row.name, row.platform)} · ${formatMoney(row.balance, 0)}`;
        });
        const pages = pagesOf(total);
        return buildRankResult({
          title: '🎃 南瓜币排行榜',
          meta: `共 ${total} 人 · 第 ${page}/${pages} 页`,
          lines: rows.map((row, i) => rankLine(
            rankBadge((page - 1) * PAGE_SIZE + i + 1),
            who(row.name, row.platform),
            formatMoney(row.balance, 0),
          )),
          plain: board('🎃 南瓜币排行榜', total, lines, rankFooter(page, total, '南瓜币')),
          nav: { command: '南瓜币', page, pages },
        });
      } catch (error) {
        return `查排行失败：${error instanceof Error ? error.message : String(error)}`;
      }
    },
  });

  router.register({
    visibility: 'serverinfo',
    name: '在线榜',
    aliases: ['时长榜', '在线时长', 'playtime'],
    description: '累计在线时长排行（含挂机）：/在线榜 [页码]',
    cooldownMs: 1500,
    handler: async ({ bot, rawArgs }) => {
      const plan = planOf(bot);
      if (!plan) return NO_PLAN;
      const page = parsePage(rawArgs);
      try {
        const [rows, total] = await Promise.all([
          plan.topPlaytime(PAGE_SIZE, (page - 1) * PAGE_SIZE),
          plan.rankCount('playtime'),
        ]);
        if (rows.length === 0) {
          return rankEmpty(page, total, '还没有在线时长记录（进服一次后 Plan 才会开始统计）');
        }
        const lines = rows.map((row, i) => {
          const rank = (page - 1) * PAGE_SIZE + i + 1;
          const sessions = row.extra > 0 ? ` · ${formatMoney(row.extra, 0)} 次登录` : '';
          return `${rankBadge(rank)} ${who(row.name, row.platform)} · ${formatPlaytime(row.value)}${sessions}`;
        });
        const pages = pagesOf(total);
        return buildRankResult({
          title: '⏱ 在线时长榜（含挂机）',
          meta: `共 ${total} 人 · 第 ${page}/${pages} 页`,
          lines: rows.map((row, i) => {
            const rank = (page - 1) * PAGE_SIZE + i + 1;
            const sessions = row.extra > 0 ? ` · ${formatMoney(row.extra, 0)} 次登录` : '';
            return `${rankBadge(rank)} **${who(row.name, row.platform)}** ${formatPlaytime(row.value)}${sessions}`;
          }),
          plain: board('⏱ 在线时长榜（含挂机）', total, lines, rankFooter(page, total, '在线榜')),
          nav: { command: '在线榜', page, pages },
        });
      } catch (error) {
        return `查在线榜失败：${error instanceof Error ? error.message : String(error)}`;
      }
    },
  });

  router.register({
    visibility: 'serverinfo',
    name: '阵亡榜',
    aliases: ['死亡榜', '阵亡排行', 'deaths'],
    description: '阵亡次数排行：/阵亡榜 [页码]',
    cooldownMs: 1500,
    handler: async ({ bot, rawArgs }) => {
      const plan = planOf(bot);
      if (!plan) return NO_PLAN;
      const page = parsePage(rawArgs);
      try {
        const [rows, total] = await Promise.all([
          plan.topDeaths(PAGE_SIZE, (page - 1) * PAGE_SIZE),
          plan.rankCount('deaths'),
        ]);
        if (rows.length === 0) {
          return rankEmpty(page, total, '还没有阵亡记录（Plan 没统计到死亡，或服务器刚开）');
        }
        const lines = rows.map((row, i) => {
          const rank = (page - 1) * PAGE_SIZE + i + 1;
          const pvp = row.extra > 0 ? ` · 被玩家杀 ${formatMoney(row.extra, 0)} 次` : '';
          return `${rankBadge(rank)} ${who(row.name, row.platform)} · ${formatMoney(row.value, 0)} 次${pvp}`;
        });
        const pages = pagesOf(total);
        return buildRankResult({
          title: '💀 阵亡榜',
          meta: `共 ${total} 人 · 第 ${page}/${pages} 页`,
          lines: rows.map((row, i) => {
            const rank = (page - 1) * PAGE_SIZE + i + 1;
            const pvp = row.extra > 0 ? ` · 被玩家杀 ${formatMoney(row.extra, 0)} 次` : '';
            return `${rankBadge(rank)} **${who(row.name, row.platform)}** \`${formatMoney(row.value, 0)} 次\`${pvp}`;
          }),
          plain: board('💀 阵亡榜', total, lines, rankFooter(page, total, '阵亡榜')),
          nav: { command: '阵亡榜', page, pages },
        });
      } catch (error) {
        return `查阵亡榜失败：${error instanceof Error ? error.message : String(error)}`;
      }
    },
  });

  router.register({
    visibility: 'serverinfo',
    name: '击杀榜',
    aliases: ['击杀排行', 'kills'],
    description: '击杀排行（玩家 + 怪物）：/击杀榜 [页码]',
    cooldownMs: 1500,
    handler: async ({ bot, rawArgs }) => {
      const plan = planOf(bot);
      if (!plan) return NO_PLAN;
      const page = parsePage(rawArgs);
      try {
        const [rows, total] = await Promise.all([
          plan.topKills(PAGE_SIZE, (page - 1) * PAGE_SIZE),
          plan.rankCount('kills'),
        ]);
        if (rows.length === 0) {
          return rankEmpty(page, total, '还没有击杀记录（Plan 没统计到击杀，或服务器刚开）');
        }
        const lines = rows.map((row, i) => {
          const rank = (page - 1) * PAGE_SIZE + i + 1;
          const pvp = row.extra > 0 ? ` · 玩家 ${formatMoney(row.extra, 0)}` : '';
          return `${rankBadge(rank)} ${who(row.name, row.platform)} · ${formatMoney(row.value, 0)} 杀${pvp}`;
        });
        const pages = pagesOf(total);
        return buildRankResult({
          title: '⚔️ 击杀榜',
          meta: `共 ${total} 人 · 第 ${page}/${pages} 页`,
          lines: rows.map((row, i) => {
            const rank = (page - 1) * PAGE_SIZE + i + 1;
            const pvp = row.extra > 0 ? ` · 玩家 ${formatMoney(row.extra, 0)}` : '';
            return `${rankBadge(rank)} **${who(row.name, row.platform)}** \`${formatMoney(row.value, 0)} 杀\`${pvp}`;
          }),
          plain: board('⚔️ 击杀榜', total, lines, rankFooter(page, total, '击杀榜')),
          nav: { command: '击杀榜', page, pages },
        });
      } catch (error) {
        return `查击杀榜失败：${error instanceof Error ? error.message : String(error)}`;
      }
    },
  });

  router.register({
    visibility: 'serverinfo',
    name: '玩家',
    aliases: ['查玩家', '玩家信息', 'player'],
    description: '玩家档案（含皮肤展示）：/玩家 <游戏ID>',
    cooldownMs: 1500,
    handler: async ({ ctx, bot, rawArgs }) => {
      const plan = planOf(bot);
      if (!plan) return NO_PLAN;
      const keyword = rawArgs.trim();
      if (!keyword) return '用法: /玩家 <游戏ID>\n例: /玩家 PumpkinVegetable\n也认中文昵称，基岩玩家可以不带前面的点';
      let profile: PlanProfile | null;
      try {
        profile = await plan.profile(keyword);
      } catch (error) {
        return `查玩家失败：${error instanceof Error ? error.message : String(error)}`;
      }
      if (!profile) return `服务器记录里没有「${keyword}」。可以用 /id <关键词> 先搜一下游戏 ID。`;

      const text = renderProfile(profile);
      const skinConfig = bot.config.skin;
      if (!skinConfig?.enabled) return text;
      // 基岩版皮肤存在客户端，服务端手里没有图，直接说明，省得用户以为查漏了
      if (profile.platform === 'bedrock') {
        return `${text}\n🔎 基岩版皮肤只存在客户端，服务端拿不到图`;
      }

      await bot.reply(ctx, text);
      try {
        const png = await loadSkin(profile.uuid, skinConfig.apiBase);
        if (!png) {
          await bot.reply(ctx, '🔎 皮肤站上没查到这套皮肤，游戏里显示的是默认皮肤');
          return;
        }
        await bot.replyMedia(ctx, png.toString('base64'));
      } catch (error) {
        await bot.reply(ctx, `🔎 皮肤拉取失败：${error instanceof Error ? error.message : String(error)}`);
      }
    },
  });

  router.register({
    visibility: 'serverinfo',
    name: '我的南瓜币',
    aliases: ['我的余额', '余额'],
    description: '我的南瓜币余额（需先绑定游戏ID）',
    cooldownMs: 1500,
    handler: async ({ ctx, bot }) => {
      const plan = planOf(bot);
      if (!plan) return NO_PLAN;
      const bindings = await db.getMcBindings(ctx.userOpenid, 5).catch(() => []);
      const binding = bindings.find((item) => item.platform === 'java') ?? bindings[0];
      if (!binding) {
        return '你还没绑定游戏 ID。先发 /绑定 <游戏ID>，再回来查余额。';
      }
      try {
        const profile = await plan.profile(binding.playerName);
        if (!profile) {
          return `绑定的「${binding.playerName}」在服务器记录里找不到，可能还没进过服。`;
        }
        if (profile.balance === null) {
          return `${profile.name} 还没有南瓜币采样记录（进服一次后 Plan 才会记下余额）。`;
        }
        const rank = profile.balanceRank ? `（第 ${profile.balanceRank} 名）` : '';
        return `🎃 ${profile.name} · ${formatMoney(profile.balance)} 南瓜币${rank}`;
      } catch (error) {
        return `查余额失败：${error instanceof Error ? error.message : String(error)}`;
      }
    },
  });

  router.register({
    visibility: 'serverinfo',
    name: '玩家列表',
    aliases: ['列表', '名单', '全部玩家', 'players'],
    description: '服务器玩家列表（按最近在线，累计含挂机）：/玩家列表 [页码]',
    cooldownMs: 1500,
    handler: async ({ bot, rawArgs }) => {
      const plan = planOf(bot);
      if (!plan) return NO_PLAN;
      const page = parsePage(rawArgs, LIST_MAX_PAGE);
      try {
        const [rows, total] = await Promise.all([
          plan.listPlayers(LIST_PAGE_SIZE, (page - 1) * LIST_PAGE_SIZE),
          plan.playerCount(),
        ]);
        if (rows.length === 0) {
          return rankEmpty(
            page, total,
            '服务器里还没有玩家记录（Plan 还没采到第一个进服的人）',
            LIST_PAGE_SIZE, LIST_MAX_PAGE,
          );
        }
        const lines = rows.map((row, i) => {
          const idx = String((page - 1) * LIST_PAGE_SIZE + i + 1).padStart(2, '0');
          const when = row.online ? '🟢 在线中' : formatAgo(row.lastSeen);
          const play = row.totalSeconds > 0 ? ` · 累计 ${formatPlaytime(row.totalSeconds)}` : '';
          return `${idx} · ${who(row.name, row.platform)} · ${when}${play}`;
        });
        const onlineNow = rows.filter((row) => row.online).length;
        const head = onlineNow > 0 ? `🎮 本页 ${onlineNow} 人在线` : '';
        const out = [`👥 玩家列表 · 共 ${total} 人`, ...(head ? [head] : []), RULE, ...lines];
        const foot = rankFooter(page, total, '玩家列表', LIST_PAGE_SIZE, LIST_MAX_PAGE);
        if (foot) out.push(RULE, foot);
        const pages = pagesOf(total, LIST_PAGE_SIZE, LIST_MAX_PAGE);
        return buildRankResult({
          title: '👥 玩家列表',
          meta: `共 ${total} 人 · 第 ${page}/${pages} 页${head ? ` · ${head}` : ''}`,
          lines: rows.map((row, i) => {
            const idx = String((page - 1) * LIST_PAGE_SIZE + i + 1).padStart(2, '0');
            const when = row.online ? '🟢 在线中' : formatAgo(row.lastSeen);
            const play = row.totalSeconds > 0 ? ` · 累计 ${formatPlaytime(row.totalSeconds)}` : '';
            return `\`${idx}\` **${who(row.name, row.platform)}** · ${when}${play}`;
          }),
          plain: out.join('\n'),
          nav: { command: '玩家列表', page, pages },
        });
      } catch (error) {
        return `查玩家列表失败：${error instanceof Error ? error.message : String(error)}`;
      }
    },
  });

  router.register({
    visibility: 'serverinfo',
    name: '在线',
    aliases: ['谁在线', 'online'],
    description: '当前在线的服务器玩家',
    cooldownMs: 1500,
    handler: async ({ bot }) => {
      const plan = planOf(bot);
      if (!plan) return NO_PLAN;
      try {
        const rows = await plan.onlinePlayers();
        if (rows.length === 0) return '🟢 现在服里没人，安静得像本鱼的鱼缸。';
        const lines = rows.map((row, i) => {
          const ping = row.ping === null ? '' : ` · ${Math.round(row.ping)}ms`;
          return `${String(i + 1).padStart(2, '0')} · ${who(row.name, row.platform)} · 已在线 ${formatPlaytime(row.seconds)}${ping}`;
        });
        return [`🟢 当前在线 ${rows.length} 人`, RULE, ...lines].join('\n');
      } catch (error) {
        return `查在线失败：${error instanceof Error ? error.message : String(error)}`;
      }
    },
  });

  router.register({
    visibility: 'serverinfo',
    name: '服务器',
    aliases: ['服况', '服务器状态', 'tps'],
    description: '服务器概况：TPS / CPU / 内存 / 在线人数',
    cooldownMs: 1500,
    handler: async ({ bot }) => {
      const plan = planOf(bot);
      if (!plan) return NO_PLAN;
      try {
        const summary = await plan.summary();
        if (!summary) return 'Plan 库里还没有服务器记录。';
        return renderSummary(summary);
      } catch (error) {
        return `查服务器失败：${error instanceof Error ? error.message : String(error)}`;
      }
    },
  });
}

/** 最近在线：一周内给相对时间 + 日期，更早只给日期，免得日期重复两遍。 */
function lastSeenText(ms: number): string {
  const ago = formatAgo(ms);
  const stamp = formatWhen(ms);
  // formatAgo 超过一周就退回「2026-12-01」这种日期，这时再拼时间戳会重复
  return /^\d{4}-\d{2}-\d{2}$/.test(ago) ? stamp : `${ago} · ${stamp}`;
}

function renderProfile(profile: PlanProfile): string {
  const label = (text: string): string => padWidth(text, 8);
  const nick = profile.nickname && profile.nickname !== profile.name ? `（${profile.nickname}）` : '';
  const tags = [
    profile.platform === 'bedrock' ? '基岩' : 'Java',
    profile.opped ? 'OP' : '',
    profile.banned ? '⛔ 封禁中' : '',
    profile.online ? '🟢 在服里' : '',
  ].filter(Boolean).join(' · ');

  return [
    `🎃 玩家档案 · ${profile.name}${nick}`,
    RULE,
    `${label('平台')}${tags}`,
    `${label('南瓜币')}${profile.balance === null
      ? '还没有采样记录'
      : `${formatMoney(profile.balance)}${profile.balanceRank ? `（第 ${profile.balanceRank} 名）` : ''}`}`,
    `${label('在线')}${formatPlaytime(profile.totalSeconds)}（含挂机）· 登录 ${profile.sessions} 次`,
    `${label('最近')}${profile.online ? '现在还在玩' : lastSeenText(profile.lastSeen)}`,
    `${label('击杀')}怪物 ${formatMoney(profile.mobKills, 0)} · 玩家 ${formatMoney(profile.pvpKills, 0)}`,
    `${label('阵亡')}${formatMoney(profile.deaths, 0)} 次${profile.pvpDeaths > 0 ? `（被玩家 ${profile.pvpDeaths} 次）` : ''}`,
    `${label('延迟')}${profile.avgPing === null ? '没有采样' : `平均 ${Math.round(profile.avgPing)} ms`}`,
    `${label('首次')}${formatWhen(profile.registered).slice(0, 10)}`,
  ].join('\n');
}

function renderSummary(summary: PlanSummary): string {
  const tps = summary.tps === null ? '—' : summary.tps.toFixed(2);
  const health = summary.tps === null ? '' : summary.tps >= 18 ? ' 🟢' : summary.tps >= 15 ? ' 🟡' : ' 🔴';
  const mspt = summary.mspt === null ? '—' : `${summary.mspt.toFixed(1)} ms`;
  const cpu = summary.cpu === null ? '—' : `${summary.cpu.toFixed(1)}%`;
  const ram = summary.ramMb === null ? '—' : `${(summary.ramMb / 1024).toFixed(1)} GB`;
  const entities = summary.entities === null ? '—' : formatMoney(summary.entities, 0);
  const chunks = summary.chunks === null ? '—' : formatMoney(summary.chunks, 0);
  return [
    `🖥 服务器概况 · Plan ${summary.version}`,
    RULE,
    `TPS ${tps}${health} · MSPT ${mspt} · CPU ${cpu}`,
    `内存 ${ram} · 实体 ${entities} · 区块 ${chunks}`,
    `玩家 ${summary.players} 人 · 在线 ${summary.online} · 今日活跃 ${summary.todayActive} · 本周新增 ${summary.weekNew}` +
      (summary.serverCount && summary.serverCount > 1 ? ` · ${summary.serverCount} 台服` : ''),
  ].join('\n');
}
