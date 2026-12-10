import type { Router } from '../router';
import type { BotDatabase, GuildMemberRow, GuildSeasonRow, GuildWarRow, GuildWarStatsRow } from '../db';
import type { QQBot } from '../bot';
import type { GuildRow } from '../db';
import { toMysqlTime } from '../db';
import { normalizeText } from '../text';
import {
  CHALLENGE_SIGNUP_HOURS, GUILD_TIERS, LANE_TARGET, LANES, LIVE_HOURS, SIGNUP_HOURS, WAR_STARTERS,
  humanLeft, laneIcon, laneLabel, laneOf, tierOf, warStatusLabel, type GuildWarLane,
} from '../guildwar';
import { buildRankResult, rankLine } from './rankview';

/**
 * 群里的公会战入口：报名、看三路、换路、军令、战报、结算。
 *
 * 数据与规则都在 db / guildwar 里，这里只负责把状态讲清楚、把权限卡住：
 * 报名和军令人人可做；开战、约战、结算只有会长 / 副会长能按。
 */

const RULE = '──────────────────';
/** 战报一页 8 条，页数按真实事件数算，不再截断。 */
const EVENT_PAGE = 8;
const STAT_PAGE = 10;

const HELP = [
  '⚔️ 公会战 · 全部用法',
  RULE,
  '查战况  /公会战（本会战况 + 赛季段位）· /公会战 阵容（三路名单）',
  '报名    /公会战 报名 [前哨|主阵|王座] · /公会战 取消报名',
  '换路    /公会战 换路 前哨|主阵|王座',
  '军令    /公会战 军令 · /公会战 军令 1（按序号领战功）',
  '开战    /公会战 开战 [小时]（会长 / 副会长，默认 24 小时报名）',
  '约战    /公会战 约战 <公会名> · /公会战 拒绝（对方会长）',
  '战报    /公会战 战报 [页码] · /公会战 结算（会长 / 副会长提前结束）',
  '赛季    /公会战 赛季 · /公会战 排行 [页码]',
  '',
  `规则：每会 ${WAR_STARTERS} 人首发、三路据点；单路先到 ${LANE_TARGET} 战功夺旗，三旗定胜负`,
  '战功：群发言每分钟 1 点 · 捐献 1 积分 = 2 战功（单场上限 1000）· 军令额外给',
  '奖励：胜 120 / 平 80 / 负 50 签到积分，MVP 再 +100；赛季积分决定段位',
  '别名：/guildwar · /gwar · /会战（菜单命令 /公会战菜单）',
].join('\n');

function money(value: number): string {
  return String(Math.max(0, Math.trunc(value))).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

function roleLabel(role: GuildMemberRow['role']): string {
  if (role === 'leader') return '会长';
  if (role === 'vice') return '副会长';
  return '成员';
}

function isOfficer(member: GuildMemberRow | null): boolean {
  return member?.role === 'leader' || member?.role === 'vice';
}

function opponentOf(war: GuildWarRow, guildId: number): { id: number; name: string } {
  return war.guildA === guildId
    ? { id: war.guildB ?? 0, name: war.bName || '待匹配' }
    : { id: war.guildA, name: war.aName || '对手' };
}

function myNumbers(war: GuildWarRow, guildId: number): { score: number; flags: number; enemyScore: number; enemyFlags: number } {
  return war.guildA === guildId
    ? { score: war.aScore, flags: war.aFlags, enemyScore: war.bScore, enemyFlags: war.bFlags }
    : { score: war.bScore, flags: war.bFlags, enemyScore: war.aScore, enemyFlags: war.aFlags };
}

function tierLine(stats: GuildWarStatsRow, rank: number): string {
  const { tier, next, need, progress } = tierOf(stats.points);
  const record = stats.played
    ? `${stats.wins} 胜 ${stats.draws} 平 ${stats.losses} 负`
    : '本赛季还没打';
  const streak = stats.streak > 1 ? ` · ${stats.streak} 连胜` : '';
  const nextText = next ? `距${next.name}还差 ${need} 分（${progress}%）` : '已是最高段位';
  return `${tier.icon} ${tier.name} · ${stats.points} 分 · 排名 #${rank} · ${record}${streak}\n段位进度 ${nextText}`;
}

/** 三路战况：夺旗的标出来，没夺的显示比分。 */
async function laneLines(db: BotDatabase, war: GuildWarRow, guildId: number): Promise<string[]> {
  const [scores, flags] = await Promise.all([
    db.getGuildWarLaneScores(war.id),
    db.getGuildWarFlags(war.id),
  ]);
  const mine = new Set(flags.filter((row) => row.guildId === guildId).map((row) => row.lane));
  const theirs = new Set(flags.filter((row) => row.guildId !== guildId).map((row) => row.lane));
  return LANES.map((def) => {
    const myScore = scores.find((row) => row.lane === def.key && row.guildId === guildId)?.score ?? 0;
    const enemyScore = scores.find((row) => row.lane === def.key && row.guildId !== guildId)?.score ?? 0;
    const mark = mine.has(def.key) ? ' 🏳️ 我方夺旗' : theirs.has(def.key) ? ' 🏴 对方夺旗' : '';
    return `${def.icon} ${def.name} ${money(myScore)}:${money(enemyScore)}${mark}`;
  });
}

async function warCard(
  db: BotDatabase,
  guild: GuildRow,
  member: GuildMemberRow,
  season: GuildSeasonRow,
  stats: GuildWarStatsRow,
  rank: number,
  war: GuildWarRow | null,
  playerScore: number,
): Promise<string> {
  const head = [
    `⚔️ 公会战 · ${guild.name}`,
    `${season.name} · 第 ${war?.round ?? '—'} 轮 · ${roleLabel(member.role)}`,
    tierLine(stats, rank),
  ];
  if (!war) {
    return [
      ...head,
      RULE,
      '本赛季还没开战。',
      `会长 / 副会长发 /公会战 开战 24，报名截止后自动匹配对手；`,
      `也可以 /公会战 约战 <公会名> 直接点名。`,
      `出战 ${WAR_STARTERS} 人，三路据点，单路 ${LANE_TARGET} 战功夺旗。`,
      '',
      '/公会战 军令 · /公会战 排行 · /公会战 赛季',
    ].join('\n');
  }

  const enemy = opponentOf(war, guild.id);
  const nums = myNumbers(war, guild.id);
  const lines = [...head, RULE];

  if (war.status === 'live') {
    const lanes = await laneLines(db, war, guild.id);
    lines.push(
      `【进行中】vs 「${enemy.name}」`,
      `战旗 ${nums.flags}:${nums.enemyFlags} · 总战功 ${money(nums.score)}:${money(nums.enemyScore)}`,
      ...lanes,
      `剩余 ${humanLeft(war.endsAt)}`,
      playerScore > 0
        ? `你：首发 · 个人战功 ${money(playerScore)}`
        : '你：首发 · 还没记战功（发言 / 捐献 / 军令都会加）',
      '',
      '/公会战 阵容 · /公会战 军令 · /公会战 战报',
    );
    return lines.join('\n');
  }

  if (war.status === 'signup' || war.status === 'ready') {
    const players = await db.listGuildWarPlayers(war.id, guild.id);
    const starters = players.filter((row) => row.isStarter).length;
    const mine = players.find((row) => row.openid === member.openid);
    if (war.guildB) {
      lines.push(`【报名中 · 约战】vs 「${enemy.name}」`);
    } else if (war.status === 'ready') {
      lines.push('【等待匹配】报名已截止，正在按战力找对手');
    } else {
      lines.push('【报名中】还没匹配对手');
    }
    lines.push(
      `报名 ${starters}/${WAR_STARTERS} 首发${players.length > starters ? ` + ${players.length - starters} 替补` : ''}`,
      war.status === 'signup' ? `截止：剩 ${humanLeft(war.signupUntil)}` : `已锁定，战力 ${money(war.aPower)}`,
      mine
        ? `你已报名：${mine.isStarter ? '首发' : '替补'} · ${laneLabel(mine.lane)}`
        : '你还没报名：/公会战 报名 [前哨|主阵|王座]',
      '',
      '/公会战 阵容 看名单' + (war.status === 'signup' ? ' · /公会战 换路 调整路线' : ''),
    );
    return lines.join('\n');
  }

  lines.push(`上一场 vs 「${enemy.name}」：${warStatusLabel(war.status)} · 战旗 ${nums.flags}:${nums.enemyFlags}`);
  lines.push('', '/公会战 开战 打下一场 · /公会战 战报 看过程 · /公会战 排行');
  return lines.join('\n');
}

function eventText(kind: string, name: string, note: string, points: number): string {
  const who = name ? `${name} · ` : '';
  if (kind === 'chat') return `${who}群发言 +${points} 战功`;
  if (kind === 'donate') return `${who}捐献 +${points} 战功`;
  if (kind === 'mission') return `${who}军令 +${points} 战功`;
  if (kind === 'manual') return `${who}补录 +${points} 战功${note ? `（${note}）` : ''}`;
  if (kind === 'flag') return `🚩 ${note}`;
  if (kind === 'settle') return `🏁 ${note}`;
  if (kind === 'mvp') return `🌟 ${note}`;
  if (kind === 'reward') return `🎁 ${note}`;
  if (kind === 'match') return `🤝 ${note}`;
  if (kind === 'cancel') return `⛔ ${note}`;
  if (kind === 'lane') return `${who}${note}`;
  if (kind === 'signup') return `${who}${note}`;
  if (kind === 'start') return `🔥 ${note || '战事开启'}`;
  return `${who}${note || kind}`;
}

async function checkinToday(db: BotDatabase, openid: string): Promise<boolean> {
  const today = toMysqlTime().slice(0, 10);
  for (const scene of ['group', 'c2c']) {
    const row = await db.getCheckin(`${scene}:${openid}`).catch(() => null);
    if (row?.last === today) return true;
  }
  return false;
}

/** 当前可报名的战事：本会在报名期的战事。 */
async function signupWarOf(db: BotDatabase, guildId: number): Promise<GuildWarRow | null> {
  const war = await db.getActiveGuildWar(guildId);
  return war && war.status === 'signup' ? war : null;
}

export function registerGuildWarCommands(router: Router, db: BotDatabase): void {
  router.register({
    name: '公会战',
    aliases: ['guildwar', 'gwar', '会战'],
    description: '公会战：报名、三路据点、军令、战报、赛季排行，全部用法发 /公会战 帮助',
    cooldownMs: 1500,
    handler: async ({ ctx, args, rawArgs }) => {
      if (!ctx.userOpenid) return '先绑定 QQ 再用公会战';
      const sub = (args[0] ?? '').toLowerCase();
      const rest = rawArgs.slice((args[0] ?? '').length).trim();
      const mine = await db.getGuildOfMember(ctx.userOpenid);
      if (!mine) return '你还没加入公会，先 /公会 创建 或 /公会 加入 再来打公会战';
      const guild = mine.guild;
      const member = mine.member;

      switch (sub) {
        case '':
        case '战况':
        case '状态':
        case 'info': {
          await db.tickGuildWars().catch(() => undefined);
          const season = await db.ensureGuildSeason();
          const stats = await db.getGuildWarStats(guild.id, season.id);
          const rank = await db.getGuildWarRank(guild.id, season.id);
          const war = await db.getActiveGuildWar(guild.id)
            ?? (await db.listGuildWarHistory(guild.id, 1))[0]
            ?? null;
          const player = war ? await db.getGuildWarPlayer(war.id, ctx.userOpenid) : null;
          return warCard(db, guild, member, season, stats, rank, war, player?.score ?? 0);
        }

        case '帮助':
        case '菜单':
        case '用法':
        case 'help':
        case 'menu':
          return HELP;

        case '报名':
        case '出战':
        case '应战': {
          await db.tickGuildWars().catch(() => undefined);
          const war = await signupWarOf(db, guild.id);
          if (!war) {
            const active = await db.getActiveGuildWar(guild.id);
            if (active?.status === 'live') return '已经开打了，等下一场再报名；现在可以直接发言 / 捐献加战功';
            if (active?.status === 'ready') return '报名已截止，正在等对手匹配';
            return '现在没有在报名的战事，让会长 / 副会长发 /公会战 开战';
          }
          const lane = laneOf(rest || 'center');
          const result = await db.signupGuildWar(war.id, guild.id, ctx.userOpenid, ctx.authorName || member.displayName, lane);
          return result.message;
        }

        case '取消报名':
        case '退赛':
        case 'cancel': {
          const war = await signupWarOf(db, guild.id);
          if (!war) return '现在没有可以取消的报名（报名截止后就不能退了）';
          const removed = await db.cancelGuildWarSignup(war.id, guild.id, ctx.userOpenid);
          return removed ? '已取消报名' : '你本来就没报名';
        }

        case '阵容':
        case '名单':
        case 'lineup': {
          const war = await db.getActiveGuildWar(guild.id) ?? (await db.listGuildWarHistory(guild.id, 1))[0] ?? null;
          if (!war) return '本赛季还没有战事，/公会战 开战 先打一场';
          const players = await db.listGuildWarPlayers(war.id, guild.id);
          if (players.length === 0) return '本会还没人报名';
          const enemy = opponentOf(war, guild.id);
          const lines: string[] = [
            `⚔️ 「${guild.name}」出战名单 · vs ${enemy.name}`,
            RULE,
          ];
          for (const def of LANES) {
            const rows = players.filter((row) => row.isStarter && row.lane === def.key);
            lines.push(`${def.icon} ${def.name}（${rows.length} 人）`);
            if (rows.length === 0) lines.push('  （空）');
            for (const row of rows) {
              lines.push(`  ${row.displayName || '某位群友'} · 战功 ${money(row.score)} · 战力 ${money(row.power)}`);
            }
          }
          const bench = players.filter((row) => !row.isStarter);
          if (bench.length) lines.push(`🪑 替补：${bench.map((row) => row.displayName || '某位群友').join('、')}`);
          lines.push(RULE, '战功来自群发言、捐献、军令；/公会战 换路 可调路线');
          return lines.join('\n');
        }

        case '换路':
        case '换线':
        case 'lane': {
          const war = await db.getActiveGuildWar(guild.id);
          if (!war || (war.status !== 'signup' && war.status !== 'live')) return '现在没有进行中的战事，换不了路';
          const lane: GuildWarLane = laneOf(rest);
          if (!rest) return '用法: /公会战 换路 前哨|主阵|王座';
          const changed = await db.setGuildWarLane(war.id, guild.id, ctx.userOpenid, lane);
          return changed
            ? `已换到${laneLabel(lane)}${laneIcon(lane)}；已得的战功留在原来那一路`
            : '你不在出战名单里，先 /公会战 报名';
        }

        case '开战':
        case '宣战':
        case 'start': {
          if (!isOfficer(member)) return '只有会长 / 副会长能开战';
          await db.tickGuildWars().catch(() => undefined);
          const hours = Math.max(1, Math.min(168, Number(rest) || SIGNUP_HOURS));
          const result = await db.openGuildWar(guild.id, hours);
          if (!result.ok) return result.message;
          return [
            `🔥 「${guild.name}」战事已开启（第 ${result.war?.round ?? 1} 轮）`,
            `报名时间 ${hours} 小时：成员发 /公会战 报名 [前哨|主阵|王座]`,
            `截止后按战力自动匹配；也可以 /公会战 约战 <公会名> 点名对手。`,
          ].join('\n');
        }

        case '约战':
        case '挑战':
        case 'challenge': {
          if (!isOfficer(member)) return '只有会长 / 副会长能约战';
          if (!rest) return '用法: /公会战 约战 <公会名>';
          const result = await db.challengeGuildWar(guild.id, rest);
          if (!result.ok) return result.message;
          return [
            `📨 已向「${rest}」发出约战，双方 ${CHALLENGE_SIGNUP_HOURS} 小时内报名`,
            `对方会长可以 /公会战 拒绝；两边都有人就开打。`,
          ].join('\n');
        }

        case '拒绝': {
          if (!isOfficer(member)) return '只有会长 / 副会长能拒绝约战';
          const rejected = await db.rejectGuildWarChallenge(guild.id);
          return rejected ? '已拒绝这场约战' : '现在没有待你确认的约战';
        }

        case '军令':
        case '任务':
        case 'mission': {
          const war = await db.getActiveGuildWar(guild.id);
          if (!war || war.status !== 'live') return '战事开打后才有军令；先 /公会战 报名 等开战';
          const checked = await checkinToday(db, ctx.userOpenid);
          const daily = await db.getGuildWarDaily(war.id, ctx.userOpenid, checked);
          if (!daily.starter) return '你在替补席，军令要等补上首发才算';
          const pick = Number(rest);
          if (Number.isInteger(pick) && pick > 0) {
            const task = daily.tasks[pick - 1];
            if (!task) return '没有这条军令';
            const result = await db.claimGuildWarMission(war.id, ctx.userOpenid, task.code, checked);
            return result.message;
          }
          const lines = [
            `📜 「${guild.name}」今日军令`,
            RULE,
            ...daily.tasks.map((task, i) => {
              const state = task.claimed ? '✅ 已领' : task.done ? '🎁 可领' : `⏳ ${task.progress}/${task.target}`;
              return `${i + 1}. ${task.name} · +${task.reward} 战功 · ${state}\n   ${task.desc}`;
            }),
            RULE,
            '领取：/公会战 军令 1（按序号）· 每天每条只能领一次',
          ];
          return lines.join('\n');
        }

        case '战报':
        case '记录':
        case 'log': {
          await db.tickGuildWars().catch(() => undefined);
          const war = await db.getActiveGuildWar(guild.id) ?? (await db.listGuildWarHistory(guild.id, 1))[0] ?? null;
          if (!war) return '还没有战报，先 /公会战 开战';
          const page = Math.max(1, Number(rest) || 1);
          const [events, eventCount] = await Promise.all([
            db.listGuildWarEvents(war.id, EVENT_PAGE, (page - 1) * EVENT_PAGE),
            db.countGuildWarEvents(war.id),
          ]);
          if (events.length === 0) return `「${guild.name}」这场战事还没有战报`;
          const enemy = opponentOf(war, guild.id);
          const pages = Math.max(1, Math.ceil(eventCount / EVENT_PAGE));
          const plain = [
            `📖 战报 · ${guild.name} vs ${enemy.name} · ${warStatusLabel(war.status)}`,
            RULE,
            ...events.map((row) => `${row.createdAt.slice(5)} ${eventText(row.kind, row.name, row.note, row.points)}`),
            ...(page < pages ? [RULE, `/公会战 战报 ${page + 1} 看更早`] : []),
          ].join('\n');
          return buildRankResult({
            title: '📖 战报',
            meta: `${guild.name} vs ${enemy.name} · ${warStatusLabel(war.status)} · 第 ${page}/${pages} 页 · 共 ${eventCount} 条`,
            lines: events.map((row) => `\`${row.createdAt.slice(5)}\` ${eventText(row.kind, row.name, row.note, row.points)}`),
            plain,
            nav: { command: '公会战 战报', page, pages },
          });
        }

        case '结算':
        case '结束':
        case 'settle': {
          if (!isOfficer(member)) return '只有会长 / 副会长能结算';
          const war = await db.getActiveGuildWar(guild.id);
          if (!war) return '现在没有进行中的战事';
          if (war.status !== 'live') return '还没开打，结算不了';
          const settled = await db.settleGuildWar(war.id);
          if (!settled) return '结算失败，再试一次';
          const nums = myNumbers(settled, guild.id);
          return [
            `🏁 「${guild.name}」提前结算`,
            `战旗 ${nums.flags}:${nums.enemyFlags} · 总战功 ${money(nums.score)}:${money(nums.enemyScore)}`,
            settled.winnerId === guild.id ? '本会获胜，赛季积分到账' : settled.winnerId === 0 ? '平局' : '本会落败，积分照发',
            '奖励已发到出战成员的签到积分；/公会战 排行 看排名',
          ].join('\n');
        }

        case '排行':
        case '榜单':
        case 'rank': {
          const season = await db.ensureGuildSeason();
          const board = await db.listGuildWarStats(season.id, 1000);
          if (board.length === 0) return '本赛季还没有结算过战事';
          const statPages = Math.max(1, Math.ceil(board.length / STAT_PAGE));
          const page = Math.min(statPages, Math.max(1, Number(rest) || 1));
          const rows = board.slice((page - 1) * STAT_PAGE, page * STAT_PAGE);
          const lines = rows.map((row, i) => {
            const rank = (page - 1) * STAT_PAGE + i + 1;
            const tier = tierOf(row.points).tier;
            const mark = row.guildId === guild.id ? ' ←本会' : '';
            return `${rank}. ${tier.icon} ${row.guildName} · ${row.points} 分 · ${row.wins}胜${row.losses}负${mark}`;
          });
          return buildRankResult({
            title: `🏆 ${season.name} · 公会战排行`,
            meta: `共 ${board.length} 个公会 · 第 ${page}/${statPages} 页`,
            lines: rows.map((row, i) => {
              const rank = (page - 1) * STAT_PAGE + i + 1;
              const tier = tierOf(row.points).tier;
              const mark = row.guildId === guild.id ? ' ←本会' : '';
              return `${rankLine(`${rank}.`, `${tier.icon} ${row.guildName}`, `${row.points} 分 · ${row.wins}胜${row.losses}负`)}${mark}`;
            }),
            plain: [
              `🏆 ${season.name} · 公会战排行`,
              RULE,
              ...lines,
              ...(page < statPages ? [RULE, `/公会战 排行 ${page + 1} 看下一页`] : []),
            ].join('\n'),
            nav: { command: '公会战 排行', page, pages: statPages },
          });
        }

        case '赛季':
        case 'season': {
          const season = await db.ensureGuildSeason();
          const stats = await db.getGuildWarStats(guild.id, season.id);
          const rank = await db.getGuildWarRank(guild.id, season.id);
          const board = await db.listGuildWarStats(season.id, 3);
          const tier = tierOf(stats.points);
          return [
            `🏆 ${season.name}`,
            `时间 ${season.startsAt.slice(0, 10)} ~ ${season.endsAt.slice(0, 10)}（剩 ${humanLeft(season.endsAt)}）`,
            RULE,
            `本会 ${tier.tier.icon} ${tier.tier.name} · ${stats.points} 分 · 排名 #${rank}`,
            `战绩 ${stats.wins} 胜 ${stats.draws} 平 ${stats.losses} 负 · 最佳连胜 ${stats.bestStreak}`,
            `战旗 ${stats.flagsFor}:${stats.flagsAgainst} · 总战功 ${money(stats.scoreFor)}`,
            tier.next ? `距${tier.next.name}还差 ${tier.need} 分` : '已是最高段位',
            ...(board.length ? [RULE, '前三：', ...board.map((row, i) => `  ${i + 1}. ${row.guildName} · ${row.points} 分`)] : []),
            RULE,
            `段位线：${GUILD_TIERS.map((item) => `${item.name} ${item.min}`).join(' / ')}`,
            `战斗 ${LIVE_HOURS} 小时；单路 ${LANE_TARGET} 战功夺旗，三旗定胜负`,
          ].join('\n');
        }

        default:
          return `没有「${sub}」这个用法。\n\n${HELP}`;
      }
    },
  });

  router.register({
    name: '公会战菜单',
    aliases: ['公会战帮助', '公会战用法', 'gwarhelp', 'guildwarhelp'],
    description: '查看公会战全部用法',
    cooldownMs: 1500,
    handler: async () => HELP,
  });
}

/** 5 分钟推进一次战事，群里没人说话也能按时结算。 */
export function createGuildWarPlugin(
  db: BotDatabase,
  logger: { warn: (message: string, meta?: Record<string, unknown>) => void },
  intervalMs = 5 * 60_000,
): { name: string; setup: () => void } {
  let timer: ReturnType<typeof setInterval> | null = null;
  const run = async (): Promise<void> => {
    if (!db.persistent) return;
    try {
      const result = await db.tickGuildWars();
      if (result.matched || result.settled || result.canceled) {
        logger.warn('公会战自动推进', result);
      }
    } catch (error) {
      logger.warn('公会战自动推进失败', { error: error instanceof Error ? error.message : String(error) });
    }
  };
  return {
    name: 'guild-war-tick',
    setup() {
      if (timer) return;
      void run();
      timer = setInterval(() => void run(), Math.max(10_000, intervalMs));
      timer.unref?.();
    },
  };
}
