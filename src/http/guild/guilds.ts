import type { LocalHttpServer } from '../../http';
import type { RouteContext } from '../context';







import * as fs from 'node:fs';
import * as path from 'node:path';
import { imageMime as _imageMime } from '../../imageSize';
import { json, readJson, clampLimit } from '../common';
// 由 src/http.ts 路由表化拆出；新增接口只需在 http.ts 的 ROUTES 加一行并在此实现处理函数。

export async function getApiGuilds(this: LocalHttpServer, ctx: RouteContext): Promise<void> {
  const { req, res, url, method } = ctx;
        const sort: 'members' | 'contribution' = url.searchParams.get('sort') === 'contribution'
          ? 'contribution' : 'members';
        const limit = clampLimit(url.searchParams.get('limit'), 100, 500);
        const rows = await this.bot.db.listGuilds(limit, 0, sort);
        // 批量取会长名 / 待审数 / 公告数：一次 IN / GROUP BY 替代每个公会 3 条查询（N+1）
        const ids = rows.map((guild) => guild.id);
        const [ownerNames, pendingCounts, announcementCounts] = await Promise.all([
          this.bot.db.getGuildOwnerNames(rows.map((guild) => guild.ownerOpenid)),
          this.bot.db.countGuildRequestsByGuild(ids),
          this.bot.db.countGuildAnnouncementsByGuild(ids),
        ]);
        const guilds = rows.map((guild) => ({
          ...guild,
          ownerName: ownerNames.get(guild.ownerOpenid) || '',
          pending: pendingCounts.get(guild.id) ?? 0,
          announcementCount: announcementCounts.get(guild.id) ?? 0,
        }));
        const counts = await this.bot.db.counts(['guild_announcements', 'guild_wars']);
        const liveWars = await this.bot.db.countLiveGuildWars();
        json(res, 200, {
          ok: true,
          guilds,
          totals: {
            guilds: guilds.length,
            members: guilds.reduce((sum, guild) => sum + guild.memberCount, 0),
            contribution: guilds.reduce((sum, guild) => sum + guild.contribution, 0),
            announcements: counts.guild_announcements ?? 0,
            wars: counts.guild_wars ?? 0,
            liveWars,
          },
        });
        return;
}

export async function getApiGuildDetail(this: LocalHttpServer, ctx: RouteContext): Promise<void> {
  const { req, res, url, method } = ctx;
        const id = Number(url.searchParams.get('id'));
        if (!Number.isInteger(id) || id <= 0) {
          json(res, 400, { ok: false, error: 'id 必须是正整数' });
          return;
        }
        const guild = await this.bot.db.getGuildById(id);
        if (!guild) {
          json(res, 404, { ok: false, error: '没有这个公会' });
          return;
        }
        const [owner, members, announcements, requests] = await Promise.all([
          this.bot.db.getMember(guild.ownerOpenid, 'group'),
          this.bot.db.listGuildMembers(guild.id, 200),
          this.bot.db.listGuildAnnouncements(guild.id, 50, 0),
          this.bot.db.listGuildRequests(guild.id, 50),
        ]);
        const games = await this.bot.db.getGuildPlayerNames(members.map((member) => member.openid));
        json(res, 200, {
          ok: true,
          guild,
          ownerName: owner?.groupName || owner?.name || '',
          members: members.map((member) => ({ ...member, gameName: games.get(member.openid) || '' })),
          announcements,
          requests,
        });
        return;
}

export async function postApiGuildUpdate(this: LocalHttpServer, ctx: RouteContext): Promise<void> {
  const { req, res, url, method } = ctx;
        const body = await readJson(req);
        const id = Number(body.id);
        if (!Number.isInteger(id) || id <= 0) {
          json(res, 400, { ok: false, error: 'id 必须是正整数' });
          return;
        }
        const guild = await this.bot.db.getGuildById(id);
        if (!guild) {
          json(res, 404, { ok: false, error: '没有这个公会' });
          return;
        }

        const name = String(body.name ?? '').trim();
        if (name && name !== guild.name) {
          if (name.length < 2 || name.length > 16) {
            json(res, 400, { ok: false, error: '公会名要 2~16 个字' });
            return;
          }
          const exist = await this.bot.db.getGuildByName(name);
          if (exist && exist.id !== id) {
            json(res, 400, { ok: false, error: `「${name}」这个名字已经被占了` });
            return;
          }
          const renamed = await this.bot.db.renameGuild(id, name);
          if (!renamed.ok) {
            json(res, 400, { ok: false, error: renamed.message });
            return;
          }
        }

        const joinMode = String(body.joinMode ?? '');
        if (joinMode && joinMode !== 'open' && joinMode !== 'approve') {
          json(res, 400, { ok: false, error: 'joinMode 只能是 open 或 approve' });
          return;
        }
        const notice = body.notice === undefined ? undefined : String(body.notice).trim();
        const description = body.description === undefined ? undefined : String(body.description).trim();
        if (notice && notice.length > 500) {
          json(res, 400, { ok: false, error: '公告最多 500 字' });
          return;
        }
        if (description && description.length > 500) {
          json(res, 400, { ok: false, error: '公会介绍最多 500 字' });
          return;
        }

        await this.bot.db.updateGuildSettings(id, {
          ...(notice !== undefined ? { notice } : {}),
          ...(description !== undefined ? { description } : {}),
          ...(joinMode ? { joinMode: joinMode as 'open' | 'approve' } : {}),
        });

        // 网页改公告想同时留底时，补一条历史；不做群内 @，只在记录里标一下。
        let published = false;
        if (body.publishNotice && notice) {
          await this.bot.db.addGuildAnnouncement(id, 'web-admin', '网页后台', notice, Boolean(body.atAll));
          published = true;
        }
        json(res, 200, {
          ok: true,
          message: published ? '已保存，公告也记进历史了' : '已保存',
          guild: await this.bot.db.getGuildById(id),
        });
        return;
}

export async function postApiGuildMemberAdd(this: LocalHttpServer, ctx: RouteContext): Promise<void> {
  const { req, res, url, method } = ctx;
        const body = await readJson(req);
        const id = Number(body.id);
        const openid = String(body.openid ?? '').trim();
        if (!Number.isInteger(id) || id <= 0 || !openid) {
          json(res, 400, { ok: false, error: 'id 与 openid 必填' });
          return;
        }
        const guild = await this.bot.db.getGuildById(id);
        if (!guild) {
          json(res, 404, { ok: false, error: '公会不存在' });
          return;
        }
        const member = (await this.bot.db.getMember(openid, 'group').catch(() => null))
          ?? (await this.bot.db.getMember(openid, 'c2c').catch(() => null));
        const name = member?.groupName || member?.name || '';
        const added = await this.bot.db.addGuildMember(id, openid, 'member', name);
        if (!added.ok) {
          json(res, 400, { ok: false, error: added.message });
          return;
        }
        json(res, 200, { ok: true, message: `${name || '这位群友'} 已加入「${guild.name}」` });
        return;
}

export async function postApiGuildMemberRole(this: LocalHttpServer, ctx: RouteContext): Promise<void> {
  const { req, res, url, method } = ctx;
        const body = await readJson(req);
        const id = Number(body.id);
        const openid = String(body.openid ?? '').trim();
        const role = String(body.role ?? '');
        if (!Number.isInteger(id) || id <= 0 || !openid) {
          json(res, 400, { ok: false, error: 'id 与 openid 必填' });
          return;
        }
        if (role !== 'vice' && role !== 'member') {
          json(res, 400, { ok: false, error: 'role 只能是 vice 或 member' });
          return;
        }
        const target = await this.bot.db.getGuildMember(id, openid);
        if (!target) {
          json(res, 404, { ok: false, error: '这人不在这个公会里' });
          return;
        }
        if (target.role === 'leader') {
          json(res, 400, { ok: false, error: '会长不能直接改身份，先转让会长' });
          return;
        }
        if (target.role === role) {
          json(res, 200, { ok: true, message: '身份没变化' });
          return;
        }
        if (role === 'vice' && (await this.bot.db.countGuildVices(id)) >= 3) {
          json(res, 400, { ok: false, error: '副会长最多 3 个，先撤一个' });
          return;
        }
        const changed = await this.bot.db.setGuildRole(id, openid, role);
        if (!changed) {
          json(res, 404, { ok: false, error: '这人不在这个公会里' });
          return;
        }
        json(res, 200, { ok: true, message: role === 'vice' ? '已设为副会长' : '已降为普通成员' });
        return;
}

export async function postApiGuildMemberRemove(this: LocalHttpServer, ctx: RouteContext): Promise<void> {
  const { req, res, url, method } = ctx;
        const body = await readJson(req);
        const id = Number(body.id);
        const openid = String(body.openid ?? '').trim();
        if (!Number.isInteger(id) || id <= 0 || !openid) {
          json(res, 400, { ok: false, error: 'id 与 openid 必填' });
          return;
        }
        const target = await this.bot.db.getGuildMember(id, openid);
        if (!target) {
          json(res, 404, { ok: false, error: '这人不在这个公会里' });
          return;
        }
        if (target.role === 'leader') {
          json(res, 400, { ok: false, error: '会长不能直接移出，先转让或解散公会' });
          return;
        }
        await this.bot.db.removeGuildMember(id, openid);
        json(res, 200, { ok: true, message: `已把「${target.displayName || '这位群友'}」移出公会` });
        return;
}

export async function postApiGuildMemberTransfer(this: LocalHttpServer, ctx: RouteContext): Promise<void> {
  const { req, res, url, method } = ctx;
        const body = await readJson(req);
        const id = Number(body.id);
        const openid = String(body.openid ?? '').trim();
        if (!Number.isInteger(id) || id <= 0 || !openid) {
          json(res, 400, { ok: false, error: 'id 与 openid 必填' });
          return;
        }
        const target = await this.bot.db.getGuildMember(id, openid);
        if (!target) {
          json(res, 404, { ok: false, error: '这人不在这个公会里，先拉进来再转让' });
          return;
        }
        if (target.role === 'leader') {
          json(res, 400, { ok: false, error: 'TA 已经是会长了' });
          return;
        }
        await this.bot.db.transferGuild(id, openid);
        json(res, 200, { ok: true, message: `会长已转给「${target.displayName || '这位群友'}」` });
        return;
}

export async function postApiGuildRequestHandle(this: LocalHttpServer, ctx: RouteContext): Promise<void> {
  const { req, res, url, method } = ctx;
        const body = await readJson(req);
        const id = Number(body.id);
        const openid = String(body.openid ?? '').trim();
        if (!Number.isInteger(id) || id <= 0 || !openid) {
          json(res, 400, { ok: false, error: 'id 与 openid 必填' });
          return;
        }
        const requests = await this.bot.db.listGuildRequests(id, 500);
        const item = requests.find((row) => row.openid === openid);
        if (!item) {
          json(res, 404, { ok: false, error: '没有这条待审批申请' });
          return;
        }
        if (!body.approve) {
          await this.bot.db.removeGuildRequest(id, openid);
          json(res, 200, { ok: true, message: '已拒绝这条申请' });
          return;
        }
        const added = await this.bot.db.addGuildMember(id, openid, 'member', item.displayName || '');
        if (!added.ok) {
          json(res, 400, { ok: false, error: added.message });
          return;
        }
        json(res, 200, { ok: true, message: `已同意「${item.displayName || '这位群友'}」入会` });
        return;
}

export async function postApiGuildDelete(this: LocalHttpServer, ctx: RouteContext): Promise<void> {
  const { req, res, url, method } = ctx;
        const body = await readJson(req);
        const id = Number(body.id);
        if (!Number.isInteger(id) || id <= 0) {
          json(res, 400, { ok: false, error: 'id 必须是正整数' });
          return;
        }
        const guild = await this.bot.db.getGuildById(id);
        if (!guild) {
          json(res, 404, { ok: false, error: '没有这个公会' });
          return;
        }
        // 二次确认：必须原样输入公会名，防手滑删错。
        if (String(body.confirm ?? '').trim() !== guild.name) {
          json(res, 400, { ok: false, error: '要原样输入公会名才能解散' });
          return;
        }
        await this.bot.db.deleteGuild(id);
        json(res, 200, { ok: true, message: `「${guild.name}」已解散` });
        return;
}



