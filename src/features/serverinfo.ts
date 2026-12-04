import type { Router } from '../router';
import type { BotDatabase } from '../db';
import type { PlanLookup, PlanProfile, PlanSummary } from '../plan';
import { NullPlanReader } from '../plan';

/**
 * 服务器数据查询：南瓜币排行、玩家档案、在线列表、服务器概况。
 * 全部数据来自 Plan 插件自己的只读库（plan_* 表），不碰 MC 服务器进程。
 */

const PAGE_SIZE = 10;
const MAX_PAGE = 5;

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

/** 名字列对齐：22 个字符宽（游戏 ID 都是 ASCII），超长截断。 */
function padName(name: string, width = 22): string {
  const text = name.length > width ? `${name.slice(0, width - 1)}…` : name;
  return text.padEnd(width, ' ');
}

/** Plan 没启用时是 NullPlanReader，给出明确原因而不是「查不到」。 */
function planOf(bot: { plan?: PlanLookup }): PlanLookup | null {
  if (!bot.plan || bot.plan instanceof NullPlanReader) return null;
  return bot.plan;
}

const NO_PLAN = '服务器数据没连上：Plan 只读库未启用（QQBOT_PLAN_ENABLED=false，或正在 dry-run）。';

/** 实际能翻几页：最多 MAX_PAGE 页，避免排行榜刷屏。 */
function pagesOf(total: number): number {
  return Math.max(1, Math.min(MAX_PAGE, Math.ceil(total / PAGE_SIZE)));
}

export function registerServerInfoCommands(router: Router, db: BotDatabase): void {
  router.register({
    name: '南瓜币',
    aliases: ['富豪榜', '金币榜', 'balance', 'pumpkin'],
    description: '南瓜币排行榜：/南瓜币 [页码]',
    cooldownMs: 1500,
    handler: async ({ bot, rawArgs }) => {
      const plan = planOf(bot);
      if (!plan) return NO_PLAN;
      const parsed = Number(rawArgs.trim());
      const page = Number.isInteger(parsed) && parsed >= 1 && parsed <= MAX_PAGE ? parsed : 1;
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
        const pages = pagesOf(total);
        const lines = rows.map((row, i) => {
          const rank = String((page - 1) * PAGE_SIZE + i + 1).padStart(2, ' ');
          const tag = row.platform === 'bedrock' ? ' ·基岩' : '';
          return `${rank}. ${padName(row.name)}${formatMoney(row.balance, 0).padStart(10)}${tag}`;
        });
        const foot: string[] = [`第 ${page}/${pages} 页`];
        if (page < pages) foot.push(`/南瓜币 ${page + 1} 看下一页`);
        if (total > MAX_PAGE * PAGE_SIZE) foot.push(`只列到前 ${MAX_PAGE * PAGE_SIZE} 名`);
        return [`🎃 南瓜币排行榜 · 共 ${total} 人`, ...lines, foot.join(' · ')].join('\n');
      } catch (error) {
        return `查排行失败：${error instanceof Error ? error.message : String(error)}`;
      }
    },
  });

  router.register({
    name: '玩家',
    aliases: ['查玩家', '玩家信息', 'player'],
    description: '玩家档案：/玩家 <游戏ID>',
    cooldownMs: 1500,
    handler: async ({ bot, rawArgs }) => {
      const plan = planOf(bot);
      if (!plan) return NO_PLAN;
      const keyword = rawArgs.trim();
      if (!keyword) return '用法: /玩家 <游戏ID>\n例: /玩家 PumpkinVegetable\n也认中文昵称，基岩玩家可以不带前面的点';
      try {
        const profile = await plan.profile(keyword);
        if (!profile) return `服务器记录里没有「${keyword}」。可以用 /id <关键词> 先搜一下游戏 ID。`;
        return renderProfile(profile);
      } catch (error) {
        return `查玩家失败：${error instanceof Error ? error.message : String(error)}`;
      }
    },
  });

  router.register({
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
        const rank = profile.balanceRank ? ` · 第 ${profile.balanceRank} 名` : '';
        return `🎃 ${profile.name}：${formatMoney(profile.balance)} 南瓜币${rank}`;
      } catch (error) {
        return `查余额失败：${error instanceof Error ? error.message : String(error)}`;
      }
    },
  });

  router.register({
    name: '在线',
    aliases: ['谁在线', 'online'],
    description: '当前在线的服务器玩家',
    cooldownMs: 1500,
    handler: async ({ bot }) => {
      const plan = planOf(bot);
      if (!plan) return NO_PLAN;
      try {
        const rows = await plan.onlinePlayers();
        if (rows.length === 0) return '🟢 现在服里没人。';
        const lines = rows.map((row, i) => {
          const ping = row.ping === null ? '' : ` · ${Math.round(row.ping)}ms`;
          const tag = row.platform === 'bedrock' ? ' ·基岩' : '';
          return `${i + 1}. ${row.name} · 已在线 ${formatPlaytime(row.seconds)}${ping}${tag}`;
        });
        return [`🟢 当前在线 ${rows.length} 人`, ...lines].join('\n');
      } catch (error) {
        return `查在线失败：${error instanceof Error ? error.message : String(error)}`;
      }
    },
  });

  router.register({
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

function renderProfile(profile: PlanProfile): string {
  const lines = [
    `🎃 玩家档案 · ${profile.name}${profile.nickname && profile.nickname !== profile.name ? `（${profile.nickname}）` : ''}`,
    `平台  ${profile.platform === 'bedrock' ? '基岩' : 'Java'}${profile.opped ? ' · OP' : ''}${profile.banned ? ' · 封禁中' : ''}` +
      `${profile.online ? ' · 🟢 在服里' : ''}`,
  ];

  lines.push(profile.balance === null
    ? '南瓜币  还没有采样记录'
    : `南瓜币  ${formatMoney(profile.balance)}${profile.balanceRank ? `（第 ${profile.balanceRank} 名）` : ''}`);

  lines.push(`在线  累计 ${formatPlaytime(profile.totalSeconds)} · 登录 ${profile.sessions} 次`);
  lines.push(`最近  ${profile.online ? '现在还在玩' : formatWhen(profile.lastSeen)}（${formatAgo(profile.lastSeen)}）`);
  lines.push(`击杀  怪物 ${formatMoney(profile.mobKills, 0)} · 玩家 ${formatMoney(profile.pvpKills, 0)}`);
  lines.push(`阵亡  ${formatMoney(profile.deaths, 0)} 次${profile.pvpDeaths > 0 ? `（被玩家 ${profile.pvpDeaths} 次）` : ''}`);
  lines.push(`延迟  ${profile.avgPing === null ? '没有采样' : `平均 ${Math.round(profile.avgPing)} ms`}`);
  lines.push(`首次  ${formatWhen(profile.registered).slice(0, 10)}`);
  return lines.join('\n');
}

function renderSummary(summary: PlanSummary): string {
  const tps = summary.tps === null ? '—' : summary.tps.toFixed(2);
  const mspt = summary.mspt === null ? '—' : `${summary.mspt.toFixed(1)} ms`;
  const cpu = summary.cpu === null ? '—' : `${summary.cpu.toFixed(1)}%`;
  const ram = summary.ramMb === null ? '—' : `${(summary.ramMb / 1024).toFixed(1)} GB`;
  const entities = summary.entities === null ? '—' : formatMoney(summary.entities, 0);
  const chunks = summary.chunks === null ? '—' : formatMoney(summary.chunks, 0);
  return [
    `🖥 服务器概况 · Plan ${summary.version}`,
    `TPS ${tps} · MSPT ${mspt} · CPU ${cpu}`,
    `内存 ${ram} · 实体 ${entities} · 区块 ${chunks}`,
    `玩家 ${summary.players} 人 · 在线 ${summary.online} · 今日活跃 ${summary.todayActive} · 本周新增 ${summary.weekNew}`,
  ].join('\n');
}
