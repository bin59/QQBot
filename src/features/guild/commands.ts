import type { Router } from '../../router';

import type { BotDatabase, GuildJoinMode } from '../../db';

import { resolveMemberTarget } from '../../target';
import { laneLabel } from '../../guildwar';
import { buildRankResult, rankLine } from '../rankview';
import { GUILD_PAGE, HELP, MAX_VICE, MEMBER_PAGE, RULE, announcementHistory, guildName, guildViceNames, modeLabel, money, pointsKey, publishAnnouncement, renderGuild } from './helpers';
import { formatGuildMember } from './plugin';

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


