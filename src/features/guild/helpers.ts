import { toMysqlTime } from '../../db';
import type { BotDatabase, GuildJoinMode, GuildMemberRow, GuildRole, GuildRow } from '../../db';
import type { MessageContext } from '../../types';
import type { QQBot } from '../../bot';


/**
 * 公会系统：全部数据落在机器人自己的 MySQL（Plan 是只读库，写不了）。
 *
 * 贡献 = 群发言自动累计 + 用签到积分捐献；会长 / 副会长负责审批、踢人、公告。
 * 游戏内不显示公会，这里只管 QQ 群里的组织关系。
 */

export const RULE = '──────────────────';
/** 一个公会最多几个副会长。 */
export const MAX_VICE = 3;
/** 成员列表一页显示多少。 */
export const MEMBER_PAGE = 15;
/** 公会排行榜一页几个。 */
export const GUILD_PAGE = 10;
/** 发言贡献：同一个人 60 秒内只计一次，防刷。 */
export const CHAT_CREDIT_MS = 60_000;
/** 历史公告一页几条。 */
const ANNOUNCE_PAGE = 5;
/** 一条公告最多 @ 几个公会成员，防止 markdown 消息过长。 */
const MAX_ANNOUNCE_MENTIONS = 100;

export const HELP = [
  '🏰 公会系统 · 全部用法',
  RULE,
  '创建  /公会 创建 <名字>（2~16 字，默认需审批）',
  '加入  /公会 加入 <名字>（默认先申请；会长改成自由制后直接进）',
  '查看  /公会（我的名片）· /公会 信息 [名字] · /公会 成员 [页码] · /公会 列表 [页码]',
  '介绍  /公会 介绍（看全文）· /公会 介绍 <文本> · /公会 介绍 清空（会长 / 副会长）',
  '捐献  /公会 捐献 <积分>（用签到积分换贡献）',
  '公告  /公会 公告 <文本> · /公会 公告 @全员 <文本>（@ 全公会）',
  '         /公会 公告历史 [页码] · /公会 公告 清空',
  '会长  /公会 模式 自由|审批 · /公会 拉 @某人 · /公会 踢 @某人',
  '         /公会 转让 @某人 · /公会 副会长 @某人 · /公会 撤职 @某人',
  '审批  /公会 审批 · /公会 同意 [序号|@某人] · /公会 拒绝 [序号|@某人]',
  '其他  /公会 退出 · /公会 解散 确认 · /公会菜单（本页）',
  '',
  '贡献 = 群里发言（每分钟 1 点）+ 捐献积分，/公会 成员 看排行',
  '别名  /guild · /clan · /工会 · /帮会（菜单命令也认 /公会帮助）',
].join('\n');

/**
 * 公会里给人看的名字：群名片优先，其次是进会时记下的名字，
 * 最后才是「某位群友」。**绝不回退成 OpenID**。
 */
export async function guildName(db: BotDatabase, openid: string, stored = ''): Promise<string> {
  if (!openid) return stored || '某位群友';
  const member = await db.getMember(openid, 'group').catch(() => null);
  return member?.groupName || stored || member?.name || '某位群友';
}

export function roleLabel(role: GuildRole): string {
  if (role === 'leader') return '会长';
  if (role === 'vice') return '副会长';
  return '成员';
}

export function roleBadge(role: GuildRole): string {
  if (role === 'leader') return '👑';
  if (role === 'vice') return '🎖';
  return '·';
}

export function modeLabel(mode: GuildJoinMode): string {
  return mode === 'approve' ? '需审批' : '自由加入';
}

/** 积分账户 key：和签到、抽卡共用。 */
export function pointsKey(ctx: MessageContext): string {
  return `${ctx.scene}:${ctx.userOpenid}`;
}

export function money(value: number): string {
  return String(Math.max(0, Math.trunc(value))).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

/** 名片上的副会长名单，昵称同样按群名片优先。 */
export async function guildViceNames(db: BotDatabase, guildId: number): Promise<string[]> {
  const rows = await db.listGuildMembers(guildId, 200).catch(() => []);
  return Promise.all(rows
    .filter((row) => row.role === 'vice')
    .map((row) => guildName(db, row.openid, row.displayName)));
}

/** 公会名片。full=true 用于 /公会 信息：介绍不截断；人名行标明是 Q 群昵称。 */
export function renderGuild(guild: GuildRow, ownerName: string, pending: number, full = false, viceNames: string[] = []): string {
  const lines = [
    `🏰 公会「${guild.name}」`,
    RULE,
    `会长    ${ownerName || '（已退群）'}（Q 群昵称）`,
  ];
  if (viceNames.length) lines.push(`副会长  ${viceNames.join('、')}（Q 群昵称）`);
  lines.push(
    `成员    ${guild.memberCount} 人`,
    `贡献    ${money(guild.contribution)}`,
    `加入    ${modeLabel(guild.joinMode)}`,
    `建立    ${guild.createdAt.slice(0, 10)}`,
  );
  if (guild.description) {
    const brief = full || guild.description.length <= 60
      ? guild.description
      : `${guild.description.slice(0, 60)}…`;
    lines.push(`介绍    ${brief}${brief !== guild.description ? '（/公会 介绍 看全文）' : ''}`);
  } else {
    lines.push('介绍    还没写介绍（/公会 介绍 <文本> 添加）');
  }
  if (pending > 0) lines.push(`待审批  ${pending} 人（/公会 审批）`);
  if (guild.notice) lines.push(`公告    ${guild.notice}`);
  lines.push('完整用法 /公会菜单');
  return lines.join('\n');
}

/** 公告正文里的 @ 前缀，兼容 QQ 把 @all 转成 `<@all>` 的情况。 */
function parseAnnouncementInput(input: string): { text: string; atAll: boolean } {
  const raw = input.trim();
  const match = /^(?:@全员|@全体|@公会|@all|@everyone|<@all>|<@everyone>)\s*([\s\S]*)$/i.exec(raw);
  return match ? { text: (match[1] ?? '').trim(), atAll: true } : { text: raw, atAll: false };
}

/** 官方 markdown 的 @ 成员标签；旧格式 `<@openid>` 已宣布弃用，别再往里塞。 */
function atTag(openid: string): string {
  return `<qqbot-at-user id="${String(openid).replace(/"/g, '')}" />`;
}

/** 历史公告：最新在前，序号按总数倒着数，翻页不会乱。 */
export async function announcementHistory(db: BotDatabase, guild: GuildRow, page: number): Promise<string> {
  const total = await db.countGuildAnnouncements(guild.id);
  if (total === 0) return `「${guild.name}」还没有发过公告`;
  const pages = Math.max(1, Math.ceil(total / ANNOUNCE_PAGE));
  const current = Math.max(1, Math.min(page, pages));
  const offset = (current - 1) * ANNOUNCE_PAGE;
  const rows = await db.listGuildAnnouncements(guild.id, ANNOUNCE_PAGE, offset);
  const lines = rows.map((row, i) => {
    const no = total - offset - i;
    const who = row.authorName || '某位群友';
    return `${no}. ${row.createdAt.slice(5)} · ${who}${row.atAll ? ' · @全员' : ''}\n   ${row.content}`;
  });
  const foot = pages > 1
    ? `第 ${current}/${pages} 页${current < pages ? ` · /公会 公告历史 ${current + 1}` : ''}`
    : '';
  return [
    `📜 「${guild.name}」公告历史 · 共 ${total} 条`,
    RULE,
    ...lines,
    ...(foot ? [RULE, foot] : []),
  ].join('\n');
}

/** 发公告：先落历史与名片，再发 markdown；markdown 发不出去就降级纯文本。 */
export async function publishAnnouncement(
  ctx: MessageContext,
  bot: QQBot,
  db: BotDatabase,
  guild: GuildRow,
  member: GuildMemberRow,
  input: string,
): Promise<string | void> {
  const { text, atAll } = parseAnnouncementInput(input);
  if (!text) return '用法: /公会 公告 <文本>，要 @ 全员就 /公会 公告 @全员 <文本>';
  if (text.length > 200) return '公告最多 200 字';

  const author = ctx.authorName || member.displayName || '某位群友';
  await db.updateGuildSettings(guild.id, { notice: text });
  await db.addGuildAnnouncement(guild.id, ctx.userOpenid, author, text, atAll);

  const stamp = toMysqlTime().slice(5, 16);
  const head = [`📢 「${guild.name}」公告`, RULE, text, RULE, `发布：${author} · ${stamp}`];
  if (!atAll) return `${[...head, '（/公会 公告历史 看以前的）'].join('\n')}\n公告已更新`;

  const members = await db.listGuildMembers(guild.id, MAX_ANNOUNCE_MENTIONS + 1);
  const tagged = members.slice(0, MAX_ANNOUNCE_MENTIONS);
  const rest = Math.max(0, members.length - MAX_ANNOUNCE_MENTIONS);
  const tags = tagged.map((row) => atTag(row.openid)).join(' ');
  const markdown = [...head, tags, ...(rest ? [`还有 ${rest} 人没 @ 到，公会人数超过 ${MAX_ANNOUNCE_MENTIONS}`] : [])].join('\n');

  try {
    await bot.replyMarkdown(ctx, markdown);
    return;
  } catch {
    // Markdown 权限没开或接口抽风：公告本身已经落库，降级文本至少把内容送到群里。
    await bot.reply(ctx, [
      ...head,
      '（@ 全员没发出去：Markdown 消息不可用，公告已记进历史）',
    ].join('\n'));
  }
}



