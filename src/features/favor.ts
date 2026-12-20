import type { RichCommandResult, Router } from '../router';
import type { BotDatabase } from '../db';
import type { MessageContext } from '../types';
import {
  BOT_FAVOR_LEVELS, FAVOR_LIMIT_TEXT, FAVOR_REASONS, FAVOR_RULES, botFavorLevel, pairFavorLevel, favorWaitText,
  type BotFavorReason, type FavorLevelInfo,
} from '../favor';
import {
  displayMember, mentionName, mentionOpenidInText, mentionedMember, resolveMemberTarget, stripMentions,
} from '../target';
import { buildRankResult } from './rankview';

/**
 * 好感度系统：
 *   1) 群友 ↔ 机器人：签到 / 钓鱼 / 抽卡 / 成语 / 聊天 / AI 对话都涨好感；
 *      **同来源有冷却、每小时封顶、每天封顶**（见 `FAVOR_RULES`），短时间刷不起来；
 *      `/好感度` 查看自己的等级，AI 对话按等级调整语气；
 *   2) 群友 ↔ 群友：`/送好感 @群友 [留言]`，每天 3 次、同一人每天一次、两次至少间隔 10 分钟，各 +3；
 *   3) 榜单：`/好感榜`（机器人好感榜）、`/好感榜 群友`（人气榜）、`/好感榜 CP`（关系对）。
 */

/** 流水里「加给机器人」用的固定目标，方便后台区分 bot / pair 两种记录。 */
export const BOT_FAVOR_TARGET = { openid: 'bot', name: '机器人' } as const;

/** 东八区自然日（和签到/抽卡同一天口径，避免跨时区把今天算错）。 */
function shanghaiDate(now = Date.now()): string {
  return new Date(now + 8 * 3600_000).toISOString().slice(0, 10);
}

const MEDALS = ['🥇', '🥈', '🥉'];

export interface FavorGrant {
  added: number;
  score: number;
  todayScore: number;
  level: FavorLevelInfo;
  /** 没加到分的原因：cooldown 同来源冷却 / hour 每小时上限 / daily 每日上限。 */
  limited?: 'cooldown' | 'hour' | 'daily';
  /** limited === 'cooldown' 时还要等多少秒。 */
  waitSec?: number;
}

/** 进度条：10 格，用来在文字面板里直观看当前等级进度。 */
export function progressBar(progress: number, size = 10): string {
  const clamped = Math.max(0, Math.min(100, Math.round(Number(progress) || 0)));
  const filled = Math.round((clamped / 100) * size);
  return '█'.repeat(filled) + '░'.repeat(size - filled);
}

/**
 * 同一用户的加分串行执行：两条消息同时到达时不会都通过冷却检查（内存队列，单进程内足够）。
 * 跨进程 / 重启后的限流靠库里的流水表（见 db.getBotFavorLimit / getLastFavorGiftAgo）。
 */
const favorLocks = new Map<string, Promise<void>>();
function withFavorLock<T>(key: string, task: () => Promise<T>): Promise<T> {
  const prev = favorLocks.get(key) ?? Promise.resolve();
  const run = prev.then(task, task);
  const tail = run.then(() => undefined, () => undefined);
  favorLocks.set(key, tail);
  void tail.then(() => { if (favorLocks.get(key) === tail) favorLocks.delete(key); });
  return run;
}

/**
 * 给发消息的人加机器人好感，并写一条流水。
 * 任何一步失败都只返回 null，绝不能让签到/钓鱼这些主流程跟着报错。
 * 防刷：同来源冷却（`cooldownSec`）→ 滚动 1 小时上限（`botHourlyCap`）→ 每天上限（`botDailyCap`）。
 */
export async function grantBotFavor(
  db: BotDatabase,
  ctx: MessageContext,
  delta: number,
  reason: BotFavorReason,
): Promise<FavorGrant | null> {
  try {
    if (typeof db.addBotFavor !== 'function') return null;
    return await withFavorLock(`bot:${ctx.userOpenid}`, async () => {
      const today = shanghaiDate();
      const want = Math.max(0, Math.trunc(Number(delta) || 0));
      if (want <= 0) return null;
      const row = typeof db.getBotFavor === 'function' ? await db.getBotFavor(ctx.userOpenid) : null;
      const currentScore = Math.max(0, Number(row?.score ?? 0));
      const currentToday = row?.todayDate === today ? Math.max(0, Number(row.todayScore ?? 0)) : 0;
      const base: FavorGrant = { added: 0, score: currentScore, todayScore: currentToday, level: botFavorLevel(currentScore) };

      // 短时间防刷：同来源冷却 + 滚动 1 小时上限（流水在加分后落库，所以下面写流水要等它写完）
      let allow = want;
      if (typeof db.getBotFavorLimit === 'function') {
        const limit = await db.getBotFavorLimit(ctx.userOpenid, FAVOR_REASONS[reason]);
        const cooldown = Math.max(0, Number(FAVOR_RULES.cooldownSec[reason] ?? 0));
        if (cooldown > 0 && limit.sinceReasonSec !== null && limit.sinceReasonSec < cooldown) {
          return { ...base, limited: 'cooldown' as const, waitSec: Math.max(1, Math.ceil(cooldown - limit.sinceReasonSec)) };
        }
        const room = Math.max(0, FAVOR_RULES.botHourlyCap - limit.hourTotal);
        allow = Math.min(want, room);
        if (allow <= 0) return { ...base, limited: 'hour' as const };
      }

      const result = await db.addBotFavor({
        openid: ctx.userOpenid,
        name: ctx.authorName || '',
        delta: allow,
        today,
        dailyCap: FAVOR_RULES.botDailyCap,
      });
      if (result.added > 0 && typeof db.insertFavorLog === 'function') {
        try {
          await db.insertFavorLog({
            kind: 'bot',
            fromOpenid: ctx.userOpenid,
            fromName: ctx.authorName || '',
            toOpenid: BOT_FAVOR_TARGET.openid,
            toName: BOT_FAVOR_TARGET.name,
            delta: result.added,
            reason: FAVOR_REASONS[reason] ?? String(reason),
            scene: ctx.scene,
            groupOpenid: ctx.scene === 'group' ? ctx.targetOpenid : '',
            day: today,
          });
        } catch {
          // 流水写不进去不影响已经加上的好感，只是这一条不计进冷却
        }
      }
      const grant: FavorGrant = { added: result.added, score: result.score, todayScore: result.todayScore, level: botFavorLevel(result.score) };
      if (result.added <= 0) grant.limited = currentToday >= FAVOR_RULES.botDailyCap ? 'daily' : 'hour';
      return grant;
    });
  } catch {
    return null;
  }
}

/** 写流水失败不能影响主流程：统一走这里，等它落库但吞掉异常。 */
async function safeLogFavor(db: BotDatabase, input: {
  kind: 'bot' | 'pair'; fromOpenid: string; fromName: string; toOpenid: string; toName: string;
  delta: number; reason: string; message?: string; scene?: string; groupOpenid?: string; day: string;
}): Promise<void> {
  try {
    if (typeof db.insertFavorLog !== 'function') return;
    await db.insertFavorLog(input);
  } catch {
    // 流水只用于后台审计，写不进去也不影响回复
  }
}

/** 命令回复里统一的一行好感提示；没加到分（冷却中 / 本小时到上限 / 今天到上限）说原因。 */
export function favorGainNote(grant: FavorGrant | null): string {
  if (!grant) return '';
  if (grant.added > 0) {
    return `💗 对机器人好感 +${grant.added}（Lv.${grant.level.level}「${grant.level.name}」· ${grant.score} 分）`;
  }
  if (grant.limited === 'cooldown') {
    return `💗 好感冷却中，${favorWaitText(grant.waitSec ?? 1)}后再互动才会计分`;
  }
  if (grant.limited === 'hour') {
    return `💗 这一小时的好感已经拿满 ${FAVOR_RULES.botHourlyCap} 分啦，过会儿再聊～`;
  }
  if (grant.limited === 'daily') {
    return `💗 今天的好感已经拿满 ${FAVOR_RULES.botDailyCap} 分啦，明天再来～`;
  }
  return '';
}

/** 取群友展示名：优先已有名字，其次成员表，最后用短 OpenID。 */
async function memberNameOf(db: BotDatabase, openid: string, fallback = ''): Promise<string> {
  if (fallback) return fallback;
  try {
    // 档案分 group / c2c 两条，挨个取（不传 scene 查不到人）
    const member = (await db.getMember(openid, 'group').catch(() => null)) ?? (await db.getMember(openid, 'c2c').catch(() => null));
    if (member?.name) return member.name;
  } catch {
    // 查不到名字不影响送好感，用短 ID 展示
  }
  return displayMember('', openid);
}

interface GiftRequest {
  openid: string;
  name: string;
  message: string;
  error?: string;
}

/** 解析 /送好感 的目标与留言：支持 @（正文或 mentions[]）、昵称、OpenID。 */
async function resolveGiftRequest(ctx: MessageContext, db: BotDatabase, rawArgs: string): Promise<GiftRequest> {
  const text = rawArgs.trim();
  const empty: GiftRequest = { openid: '', name: '', message: '', error: '要送好感给谁？用法：/送好感 @群友 [留言]' };
  if (!text) return empty;

  const mentionId = mentionOpenidInText(text);
  if (mentionId) {
    return {
      openid: mentionId,
      name: await memberNameOf(db, mentionId, mentionName(ctx, mentionId)),
      message: stripMentions(text),
    };
  }
  const mentioned = mentionedMember(ctx);
  if (mentioned) {
    return {
      openid: mentioned.openid,
      name: await memberNameOf(db, mentioned.openid, mentioned.name),
      message: stripMentions(text),
    };
  }

  const parts = text.split(/\s+/);
  const token = parts[0] ?? '';
  const message = parts.slice(1).join(' ');
  const target = await resolveMemberTarget(ctx, db, token, { action: '送好感', allowSelf: false });
  if (target.error) return { ...empty, error: target.error };
  return { openid: target.openid, name: await memberNameOf(db, target.openid, target.name), message };
}

const FAVOR_JUMPS: Array<[string, string]> = [
  ['🤖鱼榜', '好感榜'],
  ['💗人气', '好感榜 群友'],
  ['💞CP', '好感榜 CP'],
];

const BOARD_SIZE = 10;

function medal(rank: number): string {
  return MEDALS[rank - 1] ?? `${rank}.`;
}

function levelText(info: FavorLevelInfo): string {
  const gap = info.next === null ? '已满级' : `距下一级还差 ${info.toNext} 分`;
  return `Lv.${info.level}「${info.name}」· ${gap}`;
}

export function registerFavorCommands(router: Router, db: BotDatabase): void {
  router.register({
    name: '好感度',
    aliases: ['favor', '我的好感'],
    description: '查看好感度：/好感度 看自己，/好感度 @群友 看你们之间的好感',
    cooldownMs: 1200,
    handler: async ({ ctx, rawArgs }) => {
      const today = shanghaiDate();
      const targetText = rawArgs.trim();
      let targetName = '';
      if (targetText) {
        const target = await resolveMemberTarget(ctx, db, targetText, { action: '查看', allowSelf: true });
        if (target.error) return target.error;
        if (target.openid !== ctx.userOpenid) targetName = await memberNameOf(db, target.openid, target.name);
        if (target.openid !== ctx.userOpenid) {
          const [mine, theirs] = await Promise.all([
            db.getFavorPair(ctx.userOpenid, target.openid),
            db.getFavorPair(target.openid, ctx.userOpenid),
          ]);
          const mineScore = Math.max(0, Number(mine?.score ?? 0));
          const theirsScore = Math.max(0, Number(theirs?.score ?? 0));
          if (mineScore === 0 && theirsScore === 0) {
            return `你和「${targetName}」还没互相送过好感，发 /送好感 @${targetName} 打个招呼吧～`;
          }
          const mineLevel = pairFavorLevel(mineScore);
          const theirsLevel = pairFavorLevel(theirsScore);
          const total = mineScore + theirsScore;
          const totalLevel = pairFavorLevel(total);
          const lines = [
            `💞 你和「${targetName}」的好感`,
            `你 → TA：${mineScore} 分 · Lv.${mineLevel.level}「${mineLevel.name}」（已送 ${mine?.totalGiven ?? 0} 次）`,
            `TA → 你：${theirsScore} 分 · Lv.${theirsLevel.level}「${theirsLevel.name}」（已送 ${theirs?.totalGiven ?? 0} 次）`,
            `双向合计：${total} 分 · Lv.${totalLevel.level}「${totalLevel.name}」`,
          ];
          return lines.join('\n');
        }
      }

      const row = await db.getBotFavor(ctx.userOpenid);
      const score = Math.max(0, Number(row?.score ?? 0));
      const level = botFavorLevel(score);
      const todayScore = row?.todayDate === today ? Math.max(0, Number(row.todayScore ?? 0)) : 0;
      const giftsToday = await db.countUserFavorGifts(ctx.userOpenid, today);
      const hourTotal = typeof db.getBotFavorLimit === 'function'
        ? Math.max(0, Number((await db.getBotFavorLimit(ctx.userOpenid, '')).hourTotal ?? 0))
        : 0;
      const received = await db.getFavorReceivedOf(ctx.userOpenid);
      const lines = [
        `💗 你对机器人的好感`,
        `Lv.${level.level}「${level.name}」 · ${score} 分（${level.next === null ? '已满级' : `距下一级还差 ${level.toNext} 分`}）`,
        `进度 ${progressBar(level.progress)} ${level.progress}%`,
        `今日已获得 ${todayScore}/${FAVOR_RULES.botDailyCap} 分 · 本小时 ${hourTotal}/${FAVOR_RULES.botHourlyCap} 分`,
        `今天已送群友好感 ${giftsToday}/${FAVOR_RULES.giftDailyLimit} 次（两次至少间隔 ${Math.round(FAVOR_RULES.giftGapSec / 60)} 分钟）`,
        `收到群友好感 ${received.received} 分（来自 ${received.givers} 人）`,
        '',
        `规则：${FAVOR_LIMIT_TEXT}`,
        '发 /好感度 @群友 看你们之间的好感，/送好感 @群友 送好感，/好感榜 看排行',
      ];
      return lines.join('\n');
    },
  });

  router.register({
    name: '送好感',
    aliases: ['送好感度', '夸夸', 'giftfavor'],
    description: `给群友送好感（每天 ${FAVOR_RULES.giftDailyLimit} 次、同一人每天一次、两次至少间隔 ${Math.round(FAVOR_RULES.giftGapSec / 60)} 分钟，每次 +${FAVOR_RULES.giftPoints}）：/送好感 @群友 [留言]`,
    cooldownMs: 3000,
    handler: async ({ ctx, rawArgs }) => {
      const today = shanghaiDate();
      const request = await resolveGiftRequest(ctx, db, rawArgs);
      if (request.error) return request.error;
      if (request.openid === ctx.userOpenid) return '不能给自己送好感啦～留给群友吧';
      return withFavorLock(`gift:${ctx.userOpenid}`, async () => {
        const sentToday = await db.countUserFavorGifts(ctx.userOpenid, today);
        if (sentToday >= FAVOR_RULES.giftDailyLimit) {
          return `今天已经送过 ${FAVOR_RULES.giftDailyLimit} 次好感啦，明天再来吧～（每天 ${FAVOR_RULES.giftDailyLimit} 次）`;
        }
        const existing = await db.getFavorPair(ctx.userOpenid, request.openid);
        if (existing?.lastDate === today) {
          return `今天已经给「${request.name}」送过好感啦，明天再送吧～（同一人每天一次）`;
        }
        // 防刷：两次 /送好感 之间至少间隔 giftGapSec 秒（跨对象也算），不能一口气把三次全送完
        if (typeof db.getLastFavorGiftAgo === 'function') {
          const ago = await db.getLastFavorGiftAgo(ctx.userOpenid);
          if (ago !== null && ago < FAVOR_RULES.giftGapSec) {
            return `刚送过好感，先歇会儿吧～两次送好感至少间隔 ${Math.round(FAVOR_RULES.giftGapSec / 60)} 分钟，还要等 ${favorWaitText(FAVOR_RULES.giftGapSec - ago)}`;
          }
        }
        const message = request.message.replace(/\s+/g, ' ').trim().slice(0, 60);
        const result = await db.addFavorPair({
          fromOpenid: ctx.userOpenid,
          fromName: ctx.authorName || '',
          toOpenid: request.openid,
          toName: request.name,
          delta: FAVOR_RULES.giftPoints,
          today,
        });
        await safeLogFavor(db, {
          kind: 'pair',
          fromOpenid: ctx.userOpenid,
          fromName: ctx.authorName || '',
          toOpenid: request.openid,
          toName: request.name,
          delta: result.added,
          reason: FAVOR_REASONS.gift,
          message,
          scene: ctx.scene,
          groupOpenid: ctx.scene === 'group' ? ctx.targetOpenid : '',
          day: today,
        });

        const level = pairFavorLevel(result.score);
        const reverse = await db.getFavorPair(request.openid, ctx.userOpenid);
        const total = result.score + Math.max(0, Number(reverse?.score ?? 0));
        const totalLevel = pairFavorLevel(total);
        const lines = [
          `💌 ${ctx.authorName} 给「${request.name}」送了 +${result.added} 好感（今日第 ${sentToday + 1}/${FAVOR_RULES.giftDailyLimit} 次）`,
        ];
        if (message) lines.push(`留言：${message}`);
        lines.push(`你 → TA：${result.score} 分 · Lv.${level.level}「${level.name}」${level.next === null ? '（已满级）' : `（距下一级还差 ${level.toNext} 分）`}`);
        lines.push(total > 0 && (reverse?.score ?? 0) > 0
          ? `双向合计：${total} 分 · Lv.${totalLevel.level}「${totalLevel.name}」`
          : `TA 还没给你送过好感，双向合计 ${total} 分`);
        return lines.join('\n');
      });
    },
  });

  router.register({
    name: '好感榜',
    aliases: ['好感排行', '好感排行榜', 'favorrank'],
    description: '好感排行：/好感榜 [页码] 机器人榜 · /好感榜 群友 人气榜 · /好感榜 CP 关系榜',
    markdown: true,
    handler: async ({ args, rawArgs }) => {
      let mode: 'bot' | 'received' | 'pairs' = 'bot';
      let page = 1;
      const tokens = rawArgs.trim().split(/\s+/).filter(Boolean);
      for (const token of tokens) {
        if (/^\d+$/.test(token)) {
          page = Math.max(1, Number(token));
          continue;
        }
        const lower = token.toLowerCase();
        if (['群友', '人气', 'received', '人气榜'].includes(lower)) mode = 'received';
        else if (['cp', 'couple', '双向', '配对', '羁绊'].includes(lower)) mode = 'pairs';
        else if (['机器人', 'bot', '鱼', '鱼榜'].includes(lower)) mode = 'bot';
      }
      const offset = (page - 1) * BOARD_SIZE;

      if (mode === 'received') {
        const [rows, total] = await Promise.all([
          db.listFavorReceived(BOARD_SIZE, offset),
          db.countFavorReceived(),
        ]);
        if (total === 0) return '💗 群友人气榜\n\n还没有人收到好感，发 /送好感 @群友 试试～';
        const pages = Math.max(1, Math.ceil(total / BOARD_SIZE));
        if (rows.length === 0) return `没有第 ${page} 页了，一共 ${pages} 页`;
        const lines = rows.map((row, index) => {
          const rank = offset + index + 1;
          return `${medal(rank)} **${row.name || '未知群友'}** \`收到 ${row.received} 分 · 来自 ${row.givers} 人\``;
        });
        const result: RichCommandResult = buildRankResult({
          title: '💗 群友人气榜',
          meta: `按收到的好感总分排序 · 共 ${total} 人 · 第 ${page}/${pages} 页`,
          lines,
          plain: ['💗 群友人气榜', '──────────────────',
            ...lines.map((line) => line.replace(/\*\*/g, '').replace(/`/g, '')),
            '发 /送好感 @群友 就能给他加好感'].join('\n'),
          nav: { command: '好感榜 群友', page, pages, jumps: FAVOR_JUMPS },
        });
        return result;
      }

      if (mode === 'pairs') {
        const [rows, total] = await Promise.all([
          db.listFavorPairs(BOARD_SIZE, offset),
          db.countFavorPairs(),
        ]);
        if (total === 0) return '💞 群友 CP 榜\n\n还没有人送过好感，发 /送好感 @群友 抢先一步～';
        const pages = Math.max(1, Math.ceil(total / BOARD_SIZE));
        if (rows.length === 0) return `没有第 ${page} 页了，一共 ${pages} 页`;
        const lines = rows.map((row, index) => {
          const rank = offset + index + 1;
          const level = pairFavorLevel(row.score);
          return `${medal(rank)} **${row.fromName || '某群友'} → ${row.toName || '某群友'}** \`${row.score} 分 · Lv.${level.level} ${level.name} · 送过 ${row.totalGiven} 次\``;
        });
        const result: RichCommandResult = buildRankResult({
          title: '💞 群友 CP 榜',
          meta: `按单向好感分数排序 · 共 ${total} 条 · 第 ${page}/${pages} 页`,
          lines,
          plain: ['💞 群友 CP 榜', '──────────────────',
            ...lines.map((line) => line.replace(/\*\*/g, '').replace(/`/g, '')),
            '互送好感双向合计会更高，发 /好感度 @群友 看你们俩'].join('\n'),
          nav: { command: '好感榜 CP', page, pages, jumps: FAVOR_JUMPS },
        });
        return result;
      }

      const [rows, total] = await Promise.all([
        db.listBotFavors(BOARD_SIZE, offset),
        db.countBotFavors(),
      ]);
      if (total === 0) return '💗 机器人好感榜\n\n还没有人和机器人混熟呢，发 /签到 或聊两句试试～';
      const pages = Math.max(1, Math.ceil(total / BOARD_SIZE));
      if (rows.length === 0) return `没有第 ${page} 页了，一共 ${pages} 页`;
      const lines = rows.map((row, index) => {
        const rank = offset + index + 1;
        const level = botFavorLevel(row.score);
        return `${medal(rank)} **${row.name || '未知群友'}** \`Lv.${level.level} ${level.name} · ${row.score} 分\``;
      });
      const result: RichCommandResult = buildRankResult({
        title: '💗 机器人好感榜',
        meta: `共 ${total} 人 · 第 ${page}/${pages} 页 · 最高 Lv.${BOT_FAVOR_LEVELS.length}`,
        lines,
        plain: ['💗 机器人好感榜', '──────────────────',
          ...lines.map((line) => line.replace(/\*\*/g, '').replace(/`/g, '')),
          '每天 /签到、/钓鱼、/抽卡、聊天都会涨好感，发 /好感度 看自己的'].join('\n'),
        nav: { command: '好感榜', page, pages, jumps: FAVOR_JUMPS },
      });
      return result;
    },
  });
}