import type { Router } from '../router';
import type { BotDatabase, MuteRow } from '../db';
import type { MessageContext } from '../types';
import { displayMember, resolveMemberTarget, type MemberTarget } from '../target';

// 这几个是历史导出，测试与其它插件可能还在用，统一转发到 ../target
export { mentionName, mentionOpenidInText, mentionedMember, mentionedMembers, stripMentions } from '../target';

/** 没写时长时的默认禁言秒数（10 分钟）。 */
export const DEFAULT_MUTE_SECONDS = 600;
/** 最短 1 秒，够用来「闪一下」。 */
export const MIN_MUTE_SECONDS = 1;
/**
 * 官方单次禁言上限：30 天。
 * 文档写死「最大禁言时长为 30 天」，超过会被接口拒绝（实测返回 50105002）。
 */
export const MAX_MUTE_SECONDS = 30 * 86400;

/** 'YYYY-MM-DD HH:mm:ss' 本地时间；数据库 DATETIME 直接存字符串，避免时区错位。 */
export function formatDateTime(ms: number): string {
  const d = new Date(ms);
  const pad = (value: number): string => String(value).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ` +
    `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

/** 解析 '2026-12-04 18:20:00' 为时间戳（本地时区），失败返回 0。 */
export function parseDateTime(text: string): number {
  const match = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?$/.exec(text.trim());
  if (!match) return 0;
  const [, y, mo, d, h, mi, s] = match;
  return new Date(
    Number(y), Number(mo) - 1, Number(d), Number(h), Number(mi), Number(s ?? '0'),
  ).getTime();
}

/**
 * 解析时长：`600`（秒）、`30s`/`30秒`、`10m`/`10分`、`2h`/`2小时`、`1d`/`1天`。
 * 不传返回默认值；非法返回 null。
 */
export function parseMuteDuration(input?: string): number | null {
  if (input === undefined || input.trim() === '') return DEFAULT_MUTE_SECONDS;
  const match = /^(\d{1,9})\s*(s|秒|m|分|分钟|h|小时|时|d|天)?$/i.exec(input.trim());
  if (!match) return null;
  const amount = Number(match[1]);
  const unit = (match[2] ?? 's').toLowerCase();
  const factor = unit === 'm' || unit === '分' || unit === '分钟' ? 60
    : unit === 'h' || unit === '时' || unit === '小时' ? 3600
      : unit === 'd' || unit === '天' ? 86400
        : 1;
  const seconds = amount * factor;
  if (!Number.isFinite(seconds) || seconds < MIN_MUTE_SECONDS || seconds > MAX_MUTE_SECONDS) return null;
  return seconds;
}

/** 秒数转人话：`10 分钟` / `1 小时 30 分钟` / `2 天`。 */
export function formatDuration(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds));
  if (total < 60) return `${total} 秒`;
  const days = Math.floor(total / 86400);
  const hours = Math.floor((total % 86400) / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const parts: string[] = [];
  if (days > 0) parts.push(`${days} 天`);
  if (hours > 0) parts.push(`${hours} 小时`);
  if (minutes > 0) parts.push(`${minutes} 分钟`);
  return parts.join(' ') || `${total} 秒`;
}

/** 剩余时间：`2 小时 5 分钟`，已过期返回空串。 */
export function formatRemaining(expireAt: string, now = Date.now()): string {
  const expire = parseDateTime(expireAt);
  if (!expire || expire <= now) return '';
  return formatDuration(Math.round((expire - now) / 1000));
}

export function isMuteDurationToken(token: string): boolean {
  return /^\d{1,9}\s*(s|秒|m|分|分钟|h|小时|时|d|天)?$/i.test(token.trim());
}

/**
 * 禁言命令的目标解析（@群友 / 昵称 / OpenID）。
 * 真实逻辑在 ../target 里，和审批、代绑、私聊提醒共用一套规则。
 */
export async function resolveMuteTarget(
  ctx: MessageContext,
  db: BotDatabase,
  token: string,
): Promise<MemberTarget> {
  return resolveMemberTarget(ctx, db, token, {
    action: '禁言',
    allowHere: false,
  });
}

/** 把负数/小数之类的异常值夹回合法区间：1 秒 ~ 30 天（官方上限）。 */
export function clampMuteSeconds(seconds: number): number {
  return Math.min(MAX_MUTE_SECONDS, Math.max(MIN_MUTE_SECONDS, Math.round(seconds)));
}

/** 把官方错误码翻成人话，至少别只剩一个数字。 */
export function describeMuteError(error: unknown): string {
  const text = error instanceof Error ? error.message : String(error);
  const code = Number(/code=(\d+)/.exec(text)?.[1] ?? NaN);
  if (Number.isFinite(code)) {
    if (code === 50105002) {
      return 'QQ 拒绝了这次禁言（50105002）。常见原因：时长超过官方 30 天上限、对方是群主/管理员、或机器人不是管理员。';
    }
    if (code === 11243) return '机器人缺少群管理员权限（11243）。';
    if (code === 40062003) return '机器人缺少操作权限（40062003），确认机器人是群管理员。';
  }
  return text;
}

function requireGroup(ctx: MessageContext): string {
  return ctx.scene === 'group' ? ctx.targetOpenid : '';
}

function describe(row: MuteRow, now: number): string {
  const remaining = formatRemaining(row.expireAt, now);
  const left = remaining ? `剩余 ${remaining}` : '即将到期';
  const reason = row.reason ? ` · ${row.reason}` : '';
  const who = displayMember(row.memberName, row.memberOpenid);
  return `${who}：${left}（至 ${row.expireAt.slice(5, 16)}）${reason}`;
}

export function registerMuteCommands(router: Router, db: BotDatabase): void {
  router.register({
    name: '禁言',
    aliases: ['mute'],
    description: '管理员：/禁言 @群友 [时长] [原因]，支持 1s / 10m / 2h / 1d / 30d，官方上限 30 天',
    adminOnly: true,
    cooldownMs: 800,
    handler: async ({ ctx, bot, rawArgs }) => {
      const groupOpenid = requireGroup(ctx);
      if (!groupOpenid) return '这条命令只能在群里用';

      const parts = rawArgs.trim().split(/\s+/).filter(Boolean);
      const first = parts[0] ?? '';
      const target = await resolveMuteTarget(ctx, db, first);
      if (target.error) return target.error;
      if (!target.openid) return '要禁言谁？用 /禁言 @群友 10m 或 /禁言 昵称 10m';
      if (target.openid === ctx.userOpenid || target.openid === ctx.memberOpenid) {
        return '不能禁言自己。';
      }

      // 剩余 token：第一个像时长的当作时长，其余当原因
      const rest = parts.slice(1);
      let seconds = DEFAULT_MUTE_SECONDS;
      let reasonTokens = rest;
      if (rest.length > 0 && isMuteDurationToken(rest[0]!)) {
        const parsed = parseMuteDuration(rest[0]);
        if (parsed === null) {
          return `时长要在 ${formatDuration(MIN_MUTE_SECONDS)} ~ ${formatDuration(MAX_MUTE_SECONDS)} 之间` +
            '（QQ 官方单次最长 30 天），支持写法：1s / 30s / 10m / 2h / 1d / 30d';
        }
        seconds = parsed;
        reasonTokens = rest.slice(1);
      }
      seconds = clampMuteSeconds(seconds);
      const reason = reasonTokens.join(' ').slice(0, 100);
      const expireMs = Date.now() + seconds * 1000;

      try {
        await bot.api.setGroupMemberMute(groupOpenid, [{
          op: 'add',
          member_openid: target.openid,
          mute_expire_at: new Date(expireMs).toISOString(),
        }]);
      } catch (error) {
        return `禁言失败：${describeMuteError(error)}\n` +
          '（机器人需要是群管理员；群主/管理员能不能被禁言由 QQ 群权限决定）';
      }

      await db.insertMute({
        groupOpenid,
        memberOpenid: target.openid,
        memberName: target.name,
        action: 'mute',
        seconds,
        reason,
        operatorOpenid: ctx.userOpenid,
        operatorName: ctx.authorName,
        expireAt: formatDateTime(expireMs),
      }).catch(() => {});

      const who = displayMember(target.name, target.openid);
      const tail = reason ? `\n原因：${reason}` : '';
      return `已禁言 ${who} ${formatDuration(seconds)}（至 ${formatDateTime(expireMs).slice(5, 16)}）${tail}`;
    },
  });

  router.register({
    name: '解禁',
    aliases: ['unmute'],
    description: '管理员：/解禁 @群友 | /解禁 昵称 | /解禁 全部',
    adminOnly: true,
    cooldownMs: 800,
    handler: async ({ ctx, bot, rawArgs }) => {
      const groupOpenid = requireGroup(ctx);
      if (!groupOpenid) return '这条命令只能在群里用';
      const raw = rawArgs.trim();
      if (!raw) return '用法: /解禁 @群友 | /解禁 昵称 | /解禁 全部';

      const now = Date.now();
      if (raw === '全部' || raw === 'all') {
        const active = await db.getActiveMutes(formatDateTime(now), groupOpenid, 20);
        if (active.length === 0) return '本群当前没有被禁言的成员。';
        try {
          for (let i = 0; i < active.length; i += 20) {
            await bot.api.setGroupMemberMute(groupOpenid, active.slice(i, i + 20).map((row) => ({
              op: 'del' as const,
              member_openid: row.memberOpenid,
              mute_expire_at: '',
            })));
          }
        } catch (error) {
          return `批量解禁失败：${error instanceof Error ? error.message : String(error)}`;
        }
        for (const row of active) {
          await db.revokeMutes(groupOpenid, row.memberOpenid).catch(() => {});
          await db.insertMute({
            groupOpenid,
            memberOpenid: row.memberOpenid,
            memberName: row.memberName,
            action: 'unmute',
            operatorOpenid: ctx.userOpenid,
            operatorName: ctx.authorName,
          }).catch(() => {});
        }
        return `已解除 ${active.length} 位成员的禁言。`;
      }

      const target = await resolveMuteTarget(ctx, db, raw.split(/\s+/)[0] ?? '');
      if (target.error) return target.error;
      if (!target.openid) return '要解禁谁？用 /解禁 @群友 或 /解禁 全部';
      try {
        await bot.api.setGroupMemberMute(groupOpenid, [{
          op: 'del',
          member_openid: target.openid,
          mute_expire_at: '',
        }]);
      } catch (error) {
        return `解禁失败：${error instanceof Error ? error.message : String(error)}`;
      }
      const revoked = await db.revokeMutes(groupOpenid, target.openid).catch(() => 0);
      await db.insertMute({
        groupOpenid,
        memberOpenid: target.openid,
        memberName: target.name,
        action: 'unmute',
        operatorOpenid: ctx.userOpenid,
        operatorName: ctx.authorName,
      }).catch(() => {});
      const who = displayMember(target.name, target.openid);
      return revoked > 0
        ? `已解除 ${who} 的禁言（撤销 ${revoked} 条记录）。`
        : `已让机器人解除 ${who} 的禁言（本地没有进行中的记录）。`;
    },
  });

  router.register({
    name: '禁言列表',
    aliases: ['禁言状态', 'mutes'],
    description: '管理员：查看本群当前被禁言的成员',
    adminOnly: true,
    handler: async ({ ctx }) => {
      const groupOpenid = requireGroup(ctx);
      if (!groupOpenid) return '这条命令只能在群里用';
      const now = Date.now();
      const rows = await db.getActiveMutes(formatDateTime(now), groupOpenid, 50);
      if (rows.length === 0) return '本群当前没有被禁言的成员。';
      return [`本群禁言中（${rows.length}）：`, ...rows.map((row) => `· ${describe(row, now)}`)].join('\n');
    },
  });

  router.register({
    name: '禁言记录',
    aliases: ['mutehistory'],
    description: '管理员：查看本群最近 20 条禁言/解禁记录',
    adminOnly: true,
    handler: async ({ ctx }) => {
      const groupOpenid = requireGroup(ctx);
      if (!groupOpenid) return '这条命令只能在群里用';
      const rows = await db.getMuteHistory(groupOpenid, 20);
      if (rows.length === 0) return '本群还没有禁言记录。';
      return rows.map((row) => {
        const who = displayMember(row.memberName, row.memberOpenid);
        const action = row.action === 'unmute'
          ? '解禁'
          : `禁言 ${formatDuration(row.seconds)}`;
        const reason = row.reason ? ` · ${row.reason}` : '';
        const by = row.operatorName ? ` · by ${row.operatorName}` : '';
        return `${row.createdAt.slice(5, 16)} ${who} ${action}${reason}${by}`;
      }).join('\n');
    },
  });
}
