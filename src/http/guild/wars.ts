import type { LocalHttpServer } from '../../http';
import type { RouteContext } from '../context';


import { LANES, LANE_TARGET, laneOf, missionByCode, tierOf } from '../../guildwar';





import * as fs from 'node:fs';
import * as path from 'node:path';
import { imageMime as _imageMime } from '../../imageSize';
import { json, readJson, guildWarCheckin } from '../common';
// 由 src/http.ts 路由表化拆出；新增接口只需在 http.ts 的 ROUTES 加一行并在此实现处理函数。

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


