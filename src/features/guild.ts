import type { Router } from '../router';
import { toMysqlTime } from '../db';
import type { BotDatabase, GuildJoinMode, GuildMemberRow, GuildRole, GuildRow } from '../db';
import type { MessageContext } from '../types';
import type { QQBot } from '../bot';
import type { Plugin } from '../plugins';
import type { Logger } from '../logger';
import { normalizeText } from '../text';
import { resolveMemberTarget } from '../target';
import { laneLabel } from '../guildwar';
import { buildRankResult, rankLine } from './rankview';

/**
 * 公会系统：全部数据落在机器人自己的 MySQL（Plan 是只读库，写不了）。
 *
 * 贡献 = 群发言自动累计 + 用签到积分捐献；会长 / 副会长负责审批、踢人、公告。
 * 游戏内不显示公会，这里只管 QQ 群里的组织关系。
 */

const RULE = '──────────────────';
/** 一个公会最多几个副会长。 */
const MAX_VICE = 3;
/** 成员列表一页显示多少。 */
const MEMBER_PAGE = 15;
/** 公会排行榜一页几个。 */
const GUILD_PAGE = 10;
/** 发言贡献：同一个人 60 秒内只计一次，防刷。 */
const CHAT_CREDIT_MS = 60_000;
/** 历史公告一页几条。 */
const ANNOUNCE_PAGE = 5;
/** 一条公告最多 @ 几个公会成员，防止 markdown 消息过长。 */
const MAX_ANNOUNCE_MENTIONS = 100;

const HELP = [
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
async function guildName(db: BotDatabase, openid: string, stored = ''): Promise<string> {
  if (!openid) return stored || '某位群友';
  const member = await db.getMember(openid, 'group').catch(() => null);
  return member?.groupName || stored || member?.name || '某位群友';
}

function roleLabel(role: GuildRole): string {
  if (role === 'leader') return '会长';
  if (role === 'vice') return '副会长';
  return '成员';
}

function roleBadge(role: GuildRole): string {
  if (role === 'leader') return '👑';
  if (role === 'vice') return '🎖';
  return '·';
}

function modeLabel(mode: GuildJoinMode): string {
  return mode === 'approve' ? '需审批' : '自由加入';
}

/** 积分账户 key：和签到、抽卡共用。 */
function pointsKey(ctx: MessageContext): string {
  return `${ctx.scene}:${ctx.userOpenid}`;
}

function money(value: number): string {
  return String(Math.max(0, Math.trunc(value))).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

/** 名片上的副会长名单，昵称同样按群名片优先。 */
async function guildViceNames(db: BotDatabase, guildId: number): Promise<string[]> {
  const rows = await db.listGuildMembers(guildId, 200).catch(() => []);
  return Promise.all(rows
    .filter((row) => row.role === 'vice')
    .map((row) => guildName(db, row.openid, row.displayName)));
}

/** 公会名片。full=true 用于 /公会 信息：介绍不截断；人名行标明是 Q 群昵称。 */
function renderGuild(guild: GuildRow, ownerName: string, pending: number, full = false, viceNames: string[] = []): string {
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
async function announcementHistory(db: BotDatabase, guild: GuildRow, page: number): Promise<string> {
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
async function publishAnnouncement(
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

export function registerGuildCommands(router: Router, db: BotDatabase): void {
  router.register({
    name: '公会',
    aliases: ['guild', 'clan', '工会', '帮会'],
    description: '公会系统：/公会 创建|加入|成员|捐献|公告|公告历史，全部用法发 /公会菜单',
    cooldownMs: 1200,
    handler: async ({ ctx, bot, args, rawArgs }) => {
      const sub = (args[0] ?? '').toLowerCase();
      const rest = rawArgs.slice((args[0] ?? '').length).trim();
      const mine = ctx.userOpenid ? await db.getGuildOfMember(ctx.userOpenid) : null;

      // 不带子命令：在公会里就当名片，不在就给用法
      if (!sub) {
        if (!mine) return HELP;
        const pending = await db.countGuildRequests(mine.guild.id);
        const viceNames = await guildViceNames(db, mine.guild.id);
        return renderGuild(mine.guild, await guildName(db, mine.guild.ownerOpenid, mine.member.displayName), pending, false, viceNames);
      }

      switch (sub) {
        case '帮助':
        case '菜单':
        case '用法':
        case 'help':
        case 'menu':
          return HELP;

        case '信息':
        case '名片':
        case 'info': {
          const name = rest || mine?.guild.name;
          if (!name) return '用法: /公会 信息 <名字>，或者先加入一个公会直接 /公会';
          const guild = await db.getGuildByName(name);
          if (!guild) return `没有叫「${name}」的公会，可以 /公会 列表 看看有哪些`;
          const owner = await db.getGuildMember(guild.id, guild.ownerOpenid).catch(() => null);
          const pending = await db.countGuildRequests(guild.id);
          const viceNames = await guildViceNames(db, guild.id);
          return renderGuild(guild, await guildName(db, guild.ownerOpenid, owner?.displayName ?? ''), pending, true, viceNames);
        }

        case '列表':
        case '排行':
        case 'list': {
          const page = Math.max(1, Number(args[1]) || 1);
          const total = await db.countGuilds();
          if (total === 0) return '还没有公会，第一个吃螃蟹的可以 /公会 创建 <名字>';
          const rows = await db.listGuilds(GUILD_PAGE, (page - 1) * GUILD_PAGE);
          if (rows.length === 0) return `没有第 ${page} 页了，一共 ${Math.ceil(total / GUILD_PAGE)} 页`;
          const lines = rows.map((guild, i) => {
            const rank = (page - 1) * GUILD_PAGE + i + 1;
            return `${rank}. ${guild.name} · ${guild.memberCount} 人 · 贡献 ${money(guild.contribution)}`;
          });

          const pages = Math.max(1, Math.ceil(total / GUILD_PAGE));
          const foot = pages > 1 ? `第 ${page}/${pages} 页${page < pages ? ` · /公会 列表 ${page + 1}` : ''}` : '';
          return buildRankResult({
            title: '🏰 公会排行',
            meta: `共 ${total} 个 · 第 ${page}/${pages} 页`,
            lines: rows.map((guild, i) => {
              const rank = (page - 1) * GUILD_PAGE + i + 1;
              return rankLine(`${rank}.`, guild.name, `${guild.memberCount} 人 · 贡献 ${money(guild.contribution)}`);
            }),
            plain: [`🏰 公会排行 · 共 ${total} 个`, RULE, ...lines, ...(foot ? [RULE, foot] : [])].join('\n'),
            nav: { command: '公会 列表', page, pages },
          });
        }

        case '成员':
        case 'members': {
          const name = rest || mine?.guild.name;
          const guild = name ? await db.getGuildByName(name) : null;
          if (!guild) {
            return name ? `没有叫「${name}」的公会` : '用法: /公会 成员 [公会名]';
          }
          const rows = await db.listGuildMembers(guild.id, MEMBER_PAGE);
          if (rows.length === 0) return `「${guild.name}」还没有成员`;
          const games = await db.getGuildPlayerNames(rows.map((row) => row.openid));
          const lines = await Promise.all(rows.map(async (row) => formatGuildMember(
            { ...row, displayName: await guildName(db, row.openid, row.displayName) },
            games.get(row.openid),
          )));
          return [
            `🏰 「${guild.name}」成员 · ${guild.memberCount} 人`,
            RULE,
            ...lines,
            ...(guild.memberCount > rows.length ? [RULE, `只列前 ${rows.length} 人`] : []),
          ].join('\n');
        }

        case '创建':
        case 'create': {
          if (!rest) return '用法: /公会 创建 <名字>（2~16 个字）';
          const result = await db.createGuild(rest, ctx.userOpenid, ctx.authorName);
          return result.message;
        }

        case '加入':
        case '申请':
        case 'join': {
          if (!rest) return '用法: /公会 加入 <名字>';
          if (mine) return `你已经在「${mine.guild.name}」了，先 /公会 退出 才能加别的`;
          const guild = await db.getGuildByName(rest);
          if (!guild) return `没有叫「${rest}」的公会，可以 /公会 列表 看看`;
          if (guild.joinMode === 'approve') {
            const result = await db.addGuildRequest(guild.id, ctx.userOpenid, ctx.authorName);
            return result.message;
          }
          const result = await db.addGuildMember(guild.id, ctx.userOpenid, 'member', ctx.authorName);
          return result.ok ? `已加入「${guild.name}」，发 /公会 看名片` : result.message;
        }

        case '退出':
        case 'leave': {
          if (!mine) return '你还没加入任何公会';
          if (mine.member.role === 'leader') {
            return mine.guild.memberCount > 1
              ? '你是会长，先 /公会 转让 @某人 再退出'
              : '你是会长，公会只剩你一个人：/公会 解散 确认 直接解散';
          }
          await db.removeGuildMember(mine.guild.id, ctx.userOpenid);
          return `已退出「${mine.guild.name}」`;
        }

        case '审批':
        case '申请列表': {
          if (!mine) return '你还没加入任何公会';
          if (mine.member.role === 'member') return '只有会长和副会长能看审批列表';
          const requests = await db.listGuildRequests(mine.guild.id, MEMBER_PAGE);
          if (requests.length === 0) return `「${mine.guild.name}」现在没有待审批的申请`;
          const lines = await Promise.all(requests.map(async (item, i) => {
            const ago = item.createdAt.slice(5, 16);
            return `${i + 1}. ${await guildName(db, item.openid, item.displayName)} · ${ago}`;
          }));
          return [
            `🏰 「${mine.guild.name}」待审批 · ${requests.length} 人`,
            RULE,
            ...lines,
            RULE,
            '/公会 同意 序号 或 /公会 拒绝 序号',
          ].join('\n');
        }

        case '同意':
        case '通过':
        case '拒绝': {
          if (!mine) return '你还没加入任何公会';
          if (mine.member.role === 'member') return '只有会长和副会长能审批';
          const approve = sub !== '拒绝';
          const requests = await db.listGuildRequests(mine.guild.id, MEMBER_PAGE);
          if (requests.length === 0) return '现在没有待审批的申请';

          const pick = rest.trim();
          let target = requests[0]!;
          if (/^\d+$/.test(pick)) {
            target = requests[Number(pick) - 1] ?? requests[0]!;
          } else if (pick) {
            const resolved = await resolveMemberTarget(ctx, db, pick, { action: '审批', allowSelf: false });
            if (resolved.error) return resolved.error;
            const hit = requests.find((item) => item.openid === resolved.openid);
            if (!hit) return `「${resolved.name}」没有待审批的申请`;
            target = hit;
          }

          const who = await guildName(db, target.openid, target.displayName);
          if (!approve) {
            await db.removeGuildRequest(mine.guild.id, target.openid);
            return `已拒绝 ${who} 的申请`;
          }
          const added = await db.addGuildMember(mine.guild.id, target.openid, 'member', who);
          return added.ok ? `${who} 已加入「${mine.guild.name}」` : added.message;
        }

        case '拉':
        case '邀请':
        case 'invite': {
          if (!mine) return '你还没加入任何公会';
          if (mine.member.role === 'member') return '只有会长和副会长能拉人';
          const resolved = await resolveMemberTarget(ctx, db, rest, { action: '拉人', allowSelf: false });
          if (resolved.error) return resolved.error;
          const who = await guildName(db, resolved.openid, resolved.name);
          const added = await db.addGuildMember(mine.guild.id, resolved.openid, 'member', who);
          return added.ok ? `已把「${who}」拉进「${mine.guild.name}」` : added.message;
        }

        case '踢':
        case '踢人':
        case 'kick': {
          if (!mine) return '你还没加入任何公会';
          if (mine.member.role === 'member') return '只有会长和副会长能踢人';
          const resolved = await resolveMemberTarget(ctx, db, rest, { action: '踢人', allowSelf: false });
          if (resolved.error) return resolved.error;
          const who = await guildName(db, resolved.openid, resolved.name);
          const target = await db.getGuildMember(mine.guild.id, resolved.openid);
          if (!target) return `「${who}」不在「${mine.guild.name}」里`;
          if (target.role === 'leader') return '会长踢不动，先用 /公会 转让';
          if (target.role === 'vice' && mine.member.role !== 'leader') return '副会长只能由会长处理';
          await db.removeGuildMember(mine.guild.id, resolved.openid);
          return `已把「${who}」踢出「${mine.guild.name}」`;
        }

        case '副会长':
        case '任职': {
          if (!mine) return '你还没加入任何公会';
          if (mine.member.role !== 'leader') return '只有会长能任命副会长';
          const resolved = await resolveMemberTarget(ctx, db, rest, { action: '任命', allowSelf: false });
          if (resolved.error) return resolved.error;
          const who = await guildName(db, resolved.openid, resolved.name);
          const target = await db.getGuildMember(mine.guild.id, resolved.openid);
          if (!target) return `「${who}」不在公会里，先拉进来`;
          if (target.role === 'leader') return '会长不用任命';
          if (target.role === 'vice') return `「${who}」已经是副会长了`;
          const vices = await db.countGuildVices(mine.guild.id);
          if (vices >= MAX_VICE) return `副会长最多 ${MAX_VICE} 个，先 /公会 撤职 一个`;
          await db.setGuildRole(mine.guild.id, resolved.openid, 'vice');
          return `「${who}」升为副会长（${vices + 1}/${MAX_VICE}）`;
        }

        case '撤职':
        case '撤副会长': {
          if (!mine) return '你还没加入任何公会';
          if (mine.member.role !== 'leader') return '只有会长能撤副会长';
          const resolved = await resolveMemberTarget(ctx, db, rest, { action: '撤职', allowSelf: false });
          if (resolved.error) return resolved.error;
          const who = await guildName(db, resolved.openid, resolved.name);
          const target = await db.getGuildMember(mine.guild.id, resolved.openid);
          if (!target) return `「${who}」不在公会里`;
          if (target.role !== 'vice') return `「${who}」不是副会长`;
          await db.setGuildRole(mine.guild.id, resolved.openid, 'member');
          return `「${who}」已降为普通成员`;
        }

        case '转让': {
          if (!mine) return '你还没加入任何公会';
          if (mine.member.role !== 'leader') return '只有会长能转让';
          const resolved = await resolveMemberTarget(ctx, db, rest, { action: '转让', allowSelf: false });
          if (resolved.error) return resolved.error;
          const who = await guildName(db, resolved.openid, resolved.name);
          const target = await db.getGuildMember(mine.guild.id, resolved.openid);
          if (!target) return `「${who}」不在公会里`;
          await db.transferGuild(mine.guild.id, resolved.openid);
          return `「${mine.guild.name}」的会长已经转给「${who}」，你变成普通成员`;
        }

        case '公告': {
          if (!mine) return '你还没加入任何公会';
          // 看历史不挑身份，普通成员也能翻；/公会 公告 历史 2 也认。
          const historyMatch = /^(?:历史|列表|history)(?:\s+(\d+))?$/i.exec(rest);
          if (historyMatch) {
            return announcementHistory(db, mine.guild, Number(historyMatch[1]) || 1);
          }
          if (mine.member.role === 'member') return '只有会长和副会长能改公告';
          if (!rest) return mine.guild.notice
            ? `当前公告：${mine.guild.notice}\n改的话 /公会 公告 <文本>，@ 全员用 /公会 公告 @全员 <文本>，看历史 /公会 公告历史`
            : '用法: /公会 公告 <文本>（最多 200 字），@ 全员用 /公会 公告 @全员 <文本>';
          if (rest === '清空' || rest === '删除') {
            await db.updateGuildSettings(mine.guild.id, { notice: '' });
            return '公告已清空（历史公告还在，/公会 公告历史 可查）';
          }
          return publishAnnouncement(ctx, bot, db, mine.guild, mine.member, rest);
        }

        case '公告历史':
        case '历史公告':
        case '公告记录':
        case 'announcements': {
          if (!mine) return '你还没加入任何公会';
          const page = Math.max(1, Math.min(20, Number(args[1]) || 1));
          return announcementHistory(db, mine.guild, page);
        }

        case '模式':
        case '审批开关': {
          if (!mine) return '你还没加入任何公会';
          if (mine.member.role === 'member') return '只有会长和副会长能改加入方式';
          const value = rest.toLowerCase();
          const mode: GuildJoinMode | null = ['自由', 'open', '开'].includes(value)
            ? 'open'
            : ['审批', 'approve', '关'].includes(value) ? 'approve' : null;
          if (!mode) return `当前是「${modeLabel(mine.guild.joinMode)}」，改的话 /公会 模式 自由|审批`;
          await db.updateGuildSettings(mine.guild.id, { joinMode: mode });
          return `「${mine.guild.name}」改成${modeLabel(mode)}了`;
        }

        case '介绍':
        case '简介':
        case 'desc':
        case 'description': {
          if (!mine) return '你还没加入任何公会';
          if (!rest) {
            return mine.guild.description
              ? `📖 「${mine.guild.name}」介绍\n${RULE}\n${mine.guild.description}`
              : '这个公会还没写介绍；会长 / 副会长用 /公会 介绍 <文本> 添加';
          }
          if (mine.member.role === 'member') return '只有会长和副会长能改介绍';
          if (rest === '清空' || rest === '删除' || rest.toLowerCase() === 'clear') {
            await db.updateGuildSettings(mine.guild.id, { description: '' });
            return '介绍已清空';
          }
          if (rest.length > 500) return '介绍最多 500 字';
          await db.updateGuildSettings(mine.guild.id, { description: rest });
          return `介绍已更新：${rest}`;
        }

        case '捐献':
        case '捐': {
          if (!mine) return '你还没加入任何公会';
          const amount = Math.trunc(Number(rest));
          if (!Number.isInteger(amount) || amount <= 0) return '用法: /公会 捐献 <积分数>，例如 /公会 捐献 50';
          if (amount > 100_000) return '一次最多捐 100000 分';
          const key = pointsKey(ctx);
          const balance = (await db.getCheckin(key))?.points ?? 0;
          if (balance < amount) return `你只有 ${money(balance)} 积分，捐不了 ${money(amount)}；先去 /签到 攒点`;
          const paid = await db.spendCheckinPoints(key, amount);
          if (!paid) return '扣分失败，可能刚好被别的操作花掉了，再试一次';
          const contribution = await db.addGuildDonation(mine.guild.id, ctx.userOpenid, amount);
          const warGain = typeof db.addGuildWarDonation === 'function'
            ? await db.addGuildWarDonation(mine.guild.id, ctx.userOpenid, amount).catch(() => null)
            : null;
          const warText = warGain && warGain.points > 0
            ? `\n公会战 +${money(warGain.points)} 战功（${laneLabel(warGain.lane)}）${warGain.ended ? '，三路战旗已定，战事结束' : ''}`
            : '';
          return `已给「${mine.guild.name}」捐 ${money(amount)} 积分，你的贡献到 ${money(contribution)}${warText}`;
        }

        case '解散': {
          if (!mine) return '你还没加入任何公会';
          if (mine.member.role !== 'leader') return '只有会长能解散';
          if (rest !== '确认') return `解散会清空「${mine.guild.name}」所有成员和贡献，确定就发 /公会 解散 确认`;
          await db.deleteGuild(mine.guild.id);
          return `「${mine.guild.name}」已解散`;
        }

        default:
          return `没有「${sub}」这个用法。\n\n${HELP}`;
      }
    },
  });

  // 独立菜单命令：已加公会时 /公会 是名片，用法得有个固定入口。
  router.register({
    name: '公会菜单',
    aliases: ['公会帮助', '公会用法', 'guildmenu'],
    description: '查看公会系统全部用法（/公会 的子命令清单）',
    cooldownMs: 1200,
    handler: async () => HELP,
  });
}

/**
 * 群发言累计公会贡献。
 *
 * 不是每条消息都写库：同一个人 60 秒只记 1 点，攒在内存里每 15 秒刷一次；
 * 没进公会的人写库会命中 0 行，代价很小，所以不做额外缓存。
 */
export interface GuildActivityOptions {
  /** 攒多久刷一次库（毫秒），默认 15 秒；测试里调小。 */
  intervalMs?: number;
  /** 同一个人多久算一次贡献（毫秒），默认 60 秒。 */
  creditMs?: number;
}

export function createGuildActivityPlugin(
  db: BotDatabase,
  logger: Logger,
  options: GuildActivityOptions = {},
): Plugin {
  const intervalMs = options.intervalMs ?? 15_000;
  const creditMs = options.creditMs ?? CHAT_CREDIT_MS;
  const pending = new Map<string, { points: number; name: string }>();
  const lastCredit = new Map<string, number>();
  let flushing = false;
  let timer: ReturnType<typeof setInterval> | null = null;

  const startTimer = (): void => {
    if (timer) return;
    timer = setInterval(() => void flush(), intervalMs);
    timer.unref?.();
  };

  const flush = async (): Promise<void> => {
    if (flushing || pending.size === 0) return;
    flushing = true;
    const entries = [...pending.entries()].map(([openid, item]) => ({
      openid,
      points: item.points,
      name: item.name,
    }));
    pending.clear();
    try {
      await db.addGuildChatPoints(entries);
      // 公会战期间，同一批发言顺带记战功（只对首发生效，内部会判断）
      if (typeof db.addGuildWarChatScores === 'function') {
        await db.addGuildWarChatScores(entries).catch(() => 0);
      }
    } catch (error) {
      // 丢一批贡献不影响聊天，日志留痕就行
      logger.warn('公会发言贡献写入失败', {
        count: entries.length,
        error: error instanceof Error ? error.message : String(error),
      });
    } finally {
      flushing = false;
    }
  };

  return {
    name: 'guild-activity',
    setup() {
      startTimer();
    },
    onMessage(ctx, bot) {
      // 兜底：即使宿主忘了调 setup，第一条消息也把定时器拉起来，别让贡献永远卡在 0。
      if (!timer) startTimer();
      if (!db.persistent) return false;
      if (ctx.scene !== 'group' || ctx.isBot || !ctx.userOpenid) return false;
      const content = ctx.content.trim();
      if (!content) return false;
      const prefix = bot.config.commandPrefix;
      if (prefix && normalizeText(content).startsWith(prefix)) return false;

      const now = Date.now();
      if (now - (lastCredit.get(ctx.userOpenid) ?? 0) < creditMs) return false;
      lastCredit.set(ctx.userOpenid, now);

      const entry = pending.get(ctx.userOpenid) ?? { points: 0, name: '' };
      entry.points += 1;
      if (ctx.authorName) entry.name = ctx.authorName;
      pending.set(ctx.userOpenid, entry);

      // 两个 Map 都别无限长：人多的群跑久了会积出几万个键
      if (pending.size > 2000) void flush();
      if (lastCredit.size > 5000) {
        const cutoff = now - creditMs * 10;
        for (const [openid, at] of lastCredit) if (at < cutoff) lastCredit.delete(openid);
      }
      return false;
    },
  };
}

/** 给成员列表单独用：把库里的成员行转成一行文本。 */
export function formatGuildMember(row: GuildMemberRow, gameName?: string): string {
  const extra = gameName ? `（${gameName}）` : '';
  return `${roleBadge(row.role)} ${row.displayName || '某位群友'}${extra} · ${roleLabel(row.role)} · 贡献 ${money(row.contribution)}`;
}
