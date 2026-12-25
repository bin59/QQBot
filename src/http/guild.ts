import type { IncomingMessage, ServerResponse } from 'node:http';
import type { LocalHttpServer } from '../http';
import type { RouteContext } from './context';
import { GACHA_CARDS } from '../features/games';
import { invalidateCustomCommands } from '../features/customcommands';
import { DEFAULT_MUTE_SECONDS, MAX_MUTE_SECONDS, clampMuteSeconds, describeMuteError, formatDateTime, parseMuteDuration } from '../features/mute';
import { pickConsoleTarget, runConsoleCommand } from '../console';
import { chatCompletion } from '../features/ai';
import { LANES, LANE_TARGET, laneOf, missionByCode, tierOf } from '../guildwar';
import { PAGE_SIZE, fetchQunMembers, parseCookieInput, parseCurl, parseQunText } from '../qun';
import { handleActivityApi } from '../features/activityapi';
import { handleScheduleApi } from '../features/scheduleapi';
import { greetingFilePath, greetingSendSource, handleGreetingApi } from '../features/greetingapi';
import { ensureAttachmentLocal, msgMediaFilePath, parseAttachmentsJson, proxyMedia } from '../features/msgmedia';
import { handleServerApi } from '../features/serverapi';
import { handleMcBridgeApi } from '../features/mcbridgeapi';
import { handleFavorApi } from '../features/favorapi';
import { handleFortuneApi } from '../features/fortuneapi';
import { handleFunApi } from '../features/funapi';
import { handleWelcomeApi } from '../features/welcomeapi';
import { handleSoupApi } from '../features/soupapi';
import { isOfficialMembersDenied, OFFICIAL_MEMBERS_DENIED_HINT } from '../features/membersync';
import { findKickCandidates, hasKickFilter, normalizeKickCriteria } from '../features/memberkick';
import { imageMime, mediaMime } from '../imageSize';
import { normalizeSuggestPrompt } from '../official';
import { normalizeMcPlatform, normalizeMcUuid } from '../db';
import type { Scene } from '../types';
import type { Logger, LogEntry } from '../logger';
import type { RuntimeSettings } from '../settings';
import type { OutgoingMessage } from '../types';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { imageMime as _imageMime } from '../imageSize';
import {
  json, readJson, mask, clampLimit, memberLimit, clampOffset, csvCell,
  extractGroupName, parseTags, guildWarCheckin, customNameError,
  parseCustomCommandInput, customCommandConflict, isDuplicateEntry, daysUntil,
  KICK_CONFIRM_TEXT, MAX_KICK_PER_RUN,
} from './common';
// 由 src/http.ts 路由表化拆出；新增接口只需在 http.ts 的 ROUTES 加一行并在此实现处理函数。

export async function getApiGuilds(this: LocalHttpServer, ctx: RouteContext): Promise<void> {
  const { req, res, url, method } = ctx;
        const sort: 'members' | 'contribution' = url.searchParams.get('sort') === 'contribution'
          ? 'contribution' : 'members';
        const limit = clampLimit(url.searchParams.get('limit'), 100, 500);
        const rows = await this.bot.db.listGuilds(limit, 0, sort);
        const guilds = await Promise.all(rows.map(async (guild) => {
          const [owner, pending, announcements] = await Promise.all([
            this.bot.db.getMember(guild.ownerOpenid, 'group'),
            this.bot.db.countGuildRequests(guild.id),
            this.bot.db.countGuildAnnouncements(guild.id),
          ]);
          return {
            ...guild,
            ownerName: owner?.groupName || owner?.name || '',
            pending,
            announcementCount: announcements,
          };
        }));
        const counts = await this.bot.db.counts();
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

export async function getApiGuildWar(this: LocalHttpServer, ctx: RouteContext): Promise<void> {
  const { req, res, url, method } = ctx;
        const id = Number(url.searchParams.get('guildId'));
        if (!Number.isInteger(id) || id <= 0) {
          json(res, 400, { ok: false, error: 'guildId 必须是正整数' });
          return;
        }
        const guild = await this.bot.db.getGuildById(id);
        if (!guild) {
          json(res, 404, { ok: false, error: '没有这个公会' });
          return;
        }
        await this.bot.db.tickGuildWars().catch(() => undefined);
        const season = await this.bot.db.ensureGuildSeason();
        const [stats, rank, active, historyRows, leaderboard] = await Promise.all([
          this.bot.db.getGuildWarStats(id, season.id),
          this.bot.db.getGuildWarRank(id, season.id),
          this.bot.db.getActiveGuildWar(id),
          this.bot.db.listGuildWarHistory(id, 10),
          this.bot.db.listGuildWarStats(season.id, 10),
        ]);

        let war = active;
        let lanes: Array<Record<string, unknown>> = [];
        let players: Array<Record<string, unknown>> = [];
        let events: Array<Record<string, unknown>> = [];
        let missions: unknown = null;

        if (war) {
          const [scores, flags, roster, evs] = await Promise.all([
            this.bot.db.getGuildWarLaneScores(war.id),
            this.bot.db.getGuildWarFlags(war.id),
            this.bot.db.listGuildWarPlayers(war.id),
            this.bot.db.listGuildWarEvents(war.id, 20, 0),
          ]);
          lanes = LANES.map((def) => {
            const mineScore = scores.find((row) => row.lane === def.key && row.guildId === id)?.score ?? 0;
            const theirScore = scores.find((row) => row.lane === def.key && row.guildId !== id)?.score ?? 0;
            const flag = flags.find((row) => row.lane === def.key);
            return {
              lane: def.key,
              name: def.name,
              icon: def.icon,
              desc: def.desc,
              target: LANE_TARGET,
              mine: mineScore,
              theirs: theirScore,
              flag: flag ? (flag.guildId === id ? 'mine' : 'theirs') : '',
              captured: Boolean(flag),
            };
          });
          players = roster.map((row) => ({
            ...row,
            side: row.guildId === id ? 'mine' : 'theirs',
            laneName: LANES.find((def) => def.key === row.lane)?.name ?? '主阵',
          }));
          events = evs as unknown as Array<Record<string, unknown>>;
          const openid = String(url.searchParams.get('openid') ?? '').trim();
          if (war.status === 'live' && openid) {
            const checked = await guildWarCheckin(this.bot.db, openid);
            missions = await this.bot.db.getGuildWarDaily(war.id, openid, checked);
          }
        }

        const history = historyRows.map((row) => {
          const isA = row.guildA === id;
          const myScore = isA ? row.aScore : row.bScore;
          const enemyScore = isA ? row.bScore : row.aScore;
          const myFlags = isA ? row.aFlags : row.bFlags;
          const enemyFlags = isA ? row.bFlags : row.aFlags;
          const result = row.status === 'canceled' ? 'canceled'
            : row.winnerId === 0 ? 'draw' : row.winnerId === id ? 'win' : 'loss';
          return {
            ...row,
            opponent: isA ? row.bName : row.aName,
            myScore,
            enemyScore,
            myFlags,
            enemyFlags,
            result,
          };
        });

        json(res, 200, {
          ok: true,
          season,
          stats,
          rank,
          tier: tierOf(stats.points),
          war,
          opponent: war
            ? (war.guildA === id ? { id: war.guildB, name: war.bName } : { id: war.guildA, name: war.aName })
            : null,
          lanes,
          players,
          events,
          missions,
          history,
          leaderboard,
          counts: {
            wars: await this.bot.db.countGuildWars(),
            live: await this.bot.db.countLiveGuildWars(),
          },
        });
        return;
}

export async function postApiGuildWarOpen(this: LocalHttpServer, ctx: RouteContext): Promise<void> {
  const { req, res, url, method } = ctx;
        const body = await readJson(req);
        const id = Number(body.guildId ?? body.id);
        if (!Number.isInteger(id) || id <= 0) {
          json(res, 400, { ok: false, error: 'guildId 必须是正整数' });
          return;
        }
        const guild = await this.bot.db.getGuildById(id);
        if (!guild) {
          json(res, 404, { ok: false, error: '公会不存在' });
          return;
        }
        const hours = Math.max(1, Math.min(168, Number(body.hours) || 24));
        const target = String(body.target ?? '').trim();
        const result = target
          ? await this.bot.db.challengeGuildWar(id, target)
          : await this.bot.db.openGuildWar(id, hours);
        json(res, result.ok ? 200 : 400, result);
        return;
}

export async function postApiGuildWarReject(this: LocalHttpServer, ctx: RouteContext): Promise<void> {
  const { req, res, url, method } = ctx;
        const body = await readJson(req);
        const id = Number(body.guildId ?? body.id);
        if (!Number.isInteger(id) || id <= 0) {
          json(res, 400, { ok: false, error: 'guildId 必须是正整数' });
          return;
        }
        const rejected = await this.bot.db.rejectGuildWarChallenge(id);
        json(res, rejected ? 200 : 400, {
          ok: rejected,
          message: rejected ? '已拒绝约战' : '现在没有待确认的约战',
        });
        return;
}

export async function postApiGuildWarSignup(this: LocalHttpServer, ctx: RouteContext): Promise<void> {
  const { req, res, url, method } = ctx;
        const body = await readJson(req);
        const id = Number(body.guildId ?? body.id);
        const openid = String(body.openid ?? '').trim();
        if (!Number.isInteger(id) || id <= 0 || !openid) {
          json(res, 400, { ok: false, error: 'guildId 与 openid 必填' });
          return;
        }
        await this.bot.db.tickGuildWars().catch(() => undefined);
        const war = await this.bot.db.getActiveGuildWar(id);
        if (!war || war.status !== 'signup') {
          json(res, 400, { ok: false, error: '现在没有在报名的战事' });
          return;
        }
        const member = await this.bot.db.getGuildMember(id, openid);
        if (!member) {
          json(res, 404, { ok: false, error: '这人不在这个公会里' });
          return;
        }
        const name = member.displayName
          || (await this.bot.db.getMember(openid, 'group').catch(() => null))?.groupName
          || '某位群友';
        const result = await this.bot.db.signupGuildWar(war.id, id, openid, name, laneOf(String(body.lane ?? '')));
        json(res, result.ok ? 200 : 400, result);
        return;
}

export async function postApiGuildWarCancel(this: LocalHttpServer, ctx: RouteContext): Promise<void> {
  const { req, res, url, method } = ctx;
        const body = await readJson(req);
        const id = Number(body.guildId ?? body.id);
        const openid = String(body.openid ?? '').trim();
        if (!Number.isInteger(id) || id <= 0 || !openid) {
          json(res, 400, { ok: false, error: 'guildId 与 openid 必填' });
          return;
        }
        const war = await this.bot.db.getActiveGuildWar(id);
        if (!war || war.status !== 'signup') {
          json(res, 400, { ok: false, error: '现在没有可以取消的报名' });
          return;
        }
        const removed = await this.bot.db.cancelGuildWarSignup(war.id, id, openid);
        json(res, removed ? 200 : 404, { ok: removed, message: removed ? '已取消报名' : '这人本来就没报名' });
        return;
}

export async function postApiGuildWarLane(this: LocalHttpServer, ctx: RouteContext): Promise<void> {
  const { req, res, url, method } = ctx;
        const body = await readJson(req);
        const id = Number(body.guildId ?? body.id);
        const openid = String(body.openid ?? '').trim();
        if (!Number.isInteger(id) || id <= 0 || !openid) {
          json(res, 400, { ok: false, error: 'guildId 与 openid 必填' });
          return;
        }
        const war = await this.bot.db.getActiveGuildWar(id);
        if (!war) {
          json(res, 400, { ok: false, error: '现在没有进行中的战事' });
          return;
        }
        const lane = laneOf(String(body.lane ?? ''));
        const changed = await this.bot.db.setGuildWarLane(war.id, id, openid, lane);
        json(res, changed ? 200 : 400, {
          ok: changed,
          message: changed ? '已换路' : '这人不在出战名单里',
        });
        return;
}

export async function postApiGuildWarMission(this: LocalHttpServer, ctx: RouteContext): Promise<void> {
  const { req, res, url, method } = ctx;
        const body = await readJson(req);
        const id = Number(body.guildId ?? body.id);
        const openid = String(body.openid ?? '').trim();
        const code = String(body.code ?? '').trim();
        if (!Number.isInteger(id) || id <= 0 || !openid || !missionByCode(code)) {
          json(res, 400, { ok: false, error: 'guildId、openid 与军令 code 必填' });
          return;
        }
        const war = await this.bot.db.getActiveGuildWar(id);
        if (!war || war.status !== 'live') {
          json(res, 400, { ok: false, error: '战事不在进行中' });
          return;
        }
        const checked = await guildWarCheckin(this.bot.db, openid);
        const result = await this.bot.db.claimGuildWarMission(war.id, openid, code, checked);
        json(res, result.ok ? 200 : 400, result);
        return;
}

export async function postApiGuildWarScore(this: LocalHttpServer, ctx: RouteContext): Promise<void> {
  const { req, res, url, method } = ctx;
        const body = await readJson(req);
        const warId = Number(body.warId);
        const openid = String(body.openid ?? '').trim();
        const points = Math.trunc(Number(body.points));
        if (!Number.isInteger(warId) || warId <= 0 || !openid || !Number.isFinite(points) || points <= 0) {
          json(res, 400, { ok: false, error: 'warId、openid 与正数 points 必填' });
          return;
        }
        if (points > 100_000) {
          json(res, 400, { ok: false, error: '一次最多补 100000 战功' });
          return;
        }
        const result = await this.bot.db.addGuildWarScore(
          warId, openid, points, 'manual', String(body.note ?? '网页补录').slice(0, 255),
        );
        json(res, result.ok ? 200 : 400, result);
        return;
}

export async function postApiGuildWarMatch(this: LocalHttpServer, ctx: RouteContext): Promise<void> {
  const { req, res, url, method } = ctx;
        const result = await this.bot.db.forceMatchGuildWars();
        json(res, 200, {
          ok: true,
          message: `已锁定 ${result.locked} 场、匹配 ${result.matched} 场、取消 ${result.canceled} 场`,
          ...result,
        });
        return;
}

export async function postApiGuildWarSettle(this: LocalHttpServer, ctx: RouteContext): Promise<void> {
  const { req, res, url, method } = ctx;
        const body = await readJson(req);
        const warId = Number(body.warId);
        if (!Number.isInteger(warId) || warId <= 0) {
          json(res, 400, { ok: false, error: 'warId 必须是正整数' });
          return;
        }
        const war = await this.bot.db.getGuildWar(warId);
        if (!war) {
          json(res, 404, { ok: false, error: '没有这场战事' });
          return;
        }
        const settled = await this.bot.db.settleGuildWar(warId);
        json(res, 200, { ok: true, message: '已结算', war: settled });
        return;
}

export async function postApiGuildWarSeason(this: LocalHttpServer, ctx: RouteContext): Promise<void> {
  const { req, res, url, method } = ctx;
        const body = await readJson(req);
        const season = await this.bot.db.startGuildSeason(String(body.name ?? ''));
        json(res, 200, { ok: true, message: `新赛季「${season.name}」已开始`, season });
        return;
}
