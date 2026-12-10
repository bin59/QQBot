import assert from 'node:assert/strict';
import test from 'node:test';
import { Router } from '../src/router';
import type { BotDatabase, GuildMemberRow, GuildRow, GuildSeasonRow, GuildWarRow } from '../src/db';
import { Logger } from '../src/logger';
import type { MessageContext } from '../src/types';
import type { QQBot } from '../src/bot';
import { registerGuildWarCommands } from '../src/features/guildwar';
import { LANE_TARGET, laneOf, laneStandings, seasonPointsFor, tierOf } from '../src/guildwar';

const logger = new Logger('error');

interface WarGuild {
  id: number;
  name: string;
  ownerOpenid: string;
  members: Map<string, GuildMemberRow>;
}

interface War {
  id: number;
  seasonId: number;
  round: number;
  status: GuildWarRow['status'];
  guildA: number;
  guildB: number | null;
  aScore: number;
  bScore: number;
  aFlags: number;
  bFlags: number;
  aPower: number;
  bPower: number;
  signupUntil: string;
  startsAt: string;
  endsAt: string;
  winnerId: number | null;
  mvpOpenid: string;
  mvpName: string;
  note: string;
  createdAt: string;
  settledAt: string;
  aName: string;
  bName: string;
}

interface WarPlayer {
  warId: number;
  guildId: number;
  openid: string;
  displayName: string;
  lane: 'vanguard' | 'center' | 'throne';
  power: number;
  score: number;
  isStarter: boolean;
  signedAt: string;
}

/** 只实现公会战命令用到的 DB 方法，够测权限 / 文案 / 流程即可。 */
class WarMemoryDb {
  readonly persistent = true;
  guilds = new Map<number, WarGuild>();
  wars = new Map<number, War>();
  players = new Map<string, WarPlayer>();
  flags = new Map<string, { lane: string; guildId: number }>();
  events: Array<{ id: number; warId: number; guildId: number; openid: string; kind: string; points: number; note: string; createdAt: string }> = [];
  stats = new Map<string, { guildId: number; seasonId: number; played: number; wins: number; losses: number; draws: number; points: number; streak: number }>();
  season: GuildSeasonRow = {
    id: 1, seq: 1, name: '第1赛季', status: 'active',
    startsAt: '2026-11-20 00:00:00', endsAt: '2027-12-31 23:59:59', createdAt: '2026-11-20 00:00:00',
  };
  points = new Map<string, number>();
  private warSeq = 1;
  private eventSeq = 1;

  addGuild(id: number, name: string, owner: string, names: Array<[string, string, GuildMemberRow['role']]>) {
    const members = new Map<string, GuildMemberRow>();
    for (const [openid, displayName, role] of names) {
      members.set(openid, {
        guildId: id, openid, displayName, role, contribution: 100, chatPoints: 100,
        donatedPoints: 0, joinedAt: '2026-11-20 00:00:00', lastActive: '',
      });
    }
    this.guilds.set(id, { id, name, ownerOpenid: owner, members });
  }

  private toGuild(row: WarGuild): GuildRow {
    return {
      id: row.id, name: row.name, notice: '', description: '', ownerOpenid: row.ownerOpenid,
      joinMode: 'open', createdAt: '2026-11-20', memberCount: row.members.size,
      contribution: [...row.members.values()].reduce((sum, m) => sum + m.contribution, 0),
    };
  }

  async getGuildById(id: number) { const g = this.guilds.get(id); return g ? this.toGuild(g) : null; }
  async getGuildByName(name: string) {
    for (const g of this.guilds.values()) if (g.name === name) return this.toGuild(g);
    return null;
  }
  async getGuildMember(guildId: number, openid: string) {
    return this.guilds.get(guildId)?.members.get(openid) ?? null;
  }
  async getGuildOfMember(openid: string) {
    for (const g of this.guilds.values()) {
      const member = g.members.get(openid);
      if (member) return { guild: this.toGuild(g), member };
    }
    return null;
  }
  async ensureGuildSeason() { return this.season; }
  async startGuildSeason() { return this.season; }
  seedPlayer(warId: number, guildId: number, openid: string, name: string, score = 0) {
    this.players.set(this.key(warId, openid), {
      warId, guildId, openid, displayName: name, lane: 'center',
      power: 100, score, isStarter: true, signedAt: '2026-12-09 20:00:00',
    });
  }
  async getCheckin(key: string) {
    const now = new Date();
    const pad = (value: number) => String(value).padStart(2, '0');
    const today = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
    const last = key === 'group:O1' ? today : null;
    return { points: this.points.get(key) ?? 0, last };
  }

  private key(warId: number, openid: string) { return `${warId}:${openid}`; }

  async getGuildWar(id: number) { return this.wars.get(id) ?? null; }

  async getActiveGuildWar(guildId: number) {
    for (const war of [...this.wars.values()].reverse()) {
      if (!['signup', 'ready', 'live'].includes(war.status)) continue;
      if (war.guildA === guildId || war.guildB === guildId) return war;
    }
    return null;
  }

  async openGuildWar(guildId: number, hours = 24, opponentId = 0, note = '') {
    if (await this.getActiveGuildWar(guildId)) return { ok: false, message: '本会已经有一场战事在报名 / 等待匹配了' };
    const id = this.warSeq++;
    const guild = this.guilds.get(guildId)!;
    const opponent = opponentId ? this.guilds.get(opponentId) : null;
    const war: War = {
      id, seasonId: 1, round: 1, status: 'signup', guildA: guildId, guildB: opponentId || null,
      aScore: 0, bScore: 0, aFlags: 0, bFlags: 0, aPower: 0, bPower: 0,
      signupUntil: '2099-01-01 00:00:00', startsAt: '', endsAt: '',
      winnerId: null, mvpOpenid: '', mvpName: '', note,
      createdAt: '2026-12-09 20:00:00', settledAt: '',
      aName: guild.name, bName: opponent?.name ?? '',
    };
    this.wars.set(id, war);
    return { ok: true, message: '战事已开启', war };
  }

  async challengeGuildWar(guildId: number, targetName: string) {
    const target = await this.getGuildByName(targetName);
    if (!target) return { ok: false, message: `没有叫「${targetName}」的公会` };
    if (target.id === guildId) return { ok: false, message: '不能约战自己' };
    return this.openGuildWar(guildId, 6, target.id, '约战');
  }

  async rejectGuildWarChallenge(guildId: number) {
    const war = await this.getActiveGuildWar(guildId);
    if (!war || war.status !== 'signup' || war.guildB !== guildId) return false;
    war.status = 'canceled';
    war.note = '拒绝了约战';
    return true;
  }

  async signupGuildWar(warId: number, guildId: number, openid: string, name: string, lane: 'vanguard' | 'center' | 'throne' = 'center') {
    const war = this.wars.get(warId);
    if (!war || war.status !== 'signup') return { ok: false, message: '报名已经截止了' };
    const member = this.guilds.get(guildId)?.members.get(openid);
    if (!member) return { ok: false, message: '你不在这个公会里' };
    const existing = this.players.get(this.key(warId, openid));
    if (existing) {
      existing.lane = lane;
      return { ok: true, message: '你已在出战名单里', starter: existing.isStarter, lane };
    }
    const starters = [...this.players.values()].filter((p) => p.warId === warId && p.guildId === guildId && p.isStarter).length;
    const starter = starters < 8;
    this.players.set(this.key(warId, openid), {
      warId, guildId, openid, displayName: name, lane,
      power: member.contribution, score: 0, isStarter: starter, signedAt: '2026-12-09 20:00:00',
    });
    return { ok: true, message: starter ? '报名成功，进首发' : '报名成功，进替补', starter, lane };
  }

  async cancelGuildWarSignup(warId: number, guildId: number, openid: string) {
    return this.players.delete(this.key(warId, openid));
  }

  async setGuildWarLane(warId: number, guildId: number, openid: string, lane: 'vanguard' | 'center' | 'throne') {
    const player = this.players.get(this.key(warId, openid));
    if (!player) return false;
    player.lane = lane;
    return true;
  }

  async getGuildWarPlayer(warId: number, openid: string) {
    return this.players.get(this.key(warId, openid)) ?? null;
  }

  async listGuildWarPlayers(warId: number, guildId?: number) {
    return [...this.players.values()].filter((p) => p.warId === warId && (!guildId || p.guildId === guildId));
  }

  async getGuildWarLaneScores(warId: number) {
    const out: Array<{ guildId: number; lane: 'vanguard' | 'center' | 'throne'; score: number }> = [];
    for (const player of this.players.values()) {
      if (player.warId !== warId || !player.isStarter) continue;
      const hit = out.find((row) => row.guildId === player.guildId && row.lane === player.lane);
      if (hit) hit.score += player.score;
      else out.push({ guildId: player.guildId, lane: player.lane, score: player.score });
    }
    return out;
  }

  async getGuildWarFlags(warId: number) {
    return [...this.flags.entries()]
      .filter(([key]) => key.startsWith(`${warId}:`))
      .map(([key, value]) => ({ warId, lane: value.lane, guildId: value.guildId, capturedAt: '' }));
  }

  async countGuildWarEvents(warId: number) {
    return this.events.filter((row) => row.warId === warId).length;
  }

  async listGuildWarEvents(warId: number, limit = 20, offset = 0) {
    return this.events
      .filter((row) => row.warId === warId)
      .reverse()
      .slice(offset, offset + limit)
      .map((row) => ({
        ...row,
        name: this.players.get(this.key(row.warId, row.openid))?.displayName ?? '',
      }));
  }

  async listGuildWarHistory(guildId: number, limit = 10) {
    return [...this.wars.values()]
      .filter((war) => ['settled', 'canceled'].includes(war.status) && (war.guildA === guildId || war.guildB === guildId))
      .reverse()
      .slice(0, limit);
  }

  async getGuildWarStats(guildId: number, seasonId: number) {
    const stat = this.stats.get(`${guildId}:${seasonId}`);
    return {
      guildId, seasonId, guildName: this.guilds.get(guildId)?.name ?? '',
      played: stat?.played ?? 0, wins: stat?.wins ?? 0, losses: stat?.losses ?? 0, draws: stat?.draws ?? 0,
      points: stat?.points ?? 0, streak: stat?.streak ?? 0, bestStreak: 0,
      flagsFor: 0, flagsAgainst: 0, scoreFor: 0, scoreAgainst: 0, mvpCount: 0, updatedAt: '',
    };
  }

  async listGuildWarStats(seasonId: number) {
    return [...this.stats.entries()]
      .filter(([key]) => key.endsWith(`:${seasonId}`))
      .map(([key, stat]) => ({
        guildId: stat.guildId, seasonId, guildName: this.guilds.get(stat.guildId)?.name ?? '',
        played: stat.played, wins: stat.wins, losses: stat.losses, draws: stat.draws,
        points: stat.points, streak: stat.streak, bestStreak: 0,
        flagsFor: 0, flagsAgainst: 0, scoreFor: 0, scoreAgainst: 0, mvpCount: 0, updatedAt: '',
      }))
      .sort((a, b) => b.points - a.points);
  }

  async getGuildWarRank(guildId: number, seasonId: number) {
    const board = await this.listGuildWarStats(seasonId);
    const index = board.findIndex((row) => row.guildId === guildId);
    return index < 0 ? board.length + 1 : index + 1;
  }

  async tickGuildWars() { return { locked: 0, matched: 0, settled: 0, canceled: 0 }; }
  async recordCommand(): Promise<void> {}
  async countGuildWars() { return this.wars.size; }
  async countLiveGuildWars() { return [...this.wars.values()].filter((w) => w.status === 'live').length; }

  async getGuildWarDaily(warId: number, openid: string, checkinDone: boolean) {
    const player = this.players.get(this.key(warId, openid));
    const chat = this.events.filter((e) => e.warId === warId && e.openid === openid && e.kind === 'chat').reduce((sum, e) => sum + e.points, 0);
    const donate = this.events.filter((e) => e.warId === warId && e.openid === openid && e.kind === 'donate').reduce((sum, e) => sum + e.points, 0) / 2;
    const claimed = new Set(this.events.filter((e) => e.warId === warId && e.openid === openid && e.kind === 'mission').map((e) => e.note));
    const tasks = [
      { code: 'checkin', name: '每日签到', desc: '今天完成一次 /签到', progress: checkinDone ? 1 : 0, target: 1, reward: 30 },
      { code: 'chat', name: '百言军令', desc: '战期内群发言 20 次', progress: chat, target: 20, reward: 60 },
      { code: 'donate', name: '输粮军令', desc: '战期内捐献 200 积分', progress: donate, target: 200, reward: 80 },
    ].map((task) => ({
      ...task, progress: Math.min(task.progress, task.target),
      done: task.progress >= task.target, claimed: claimed.has(task.code),
    }));
    return { starter: Boolean(player?.isStarter), tasks };
  }

  async claimGuildWarMission(warId: number, openid: string, code: string, checkinDone: boolean) {
    const daily = await this.getGuildWarDaily(warId, openid, checkinDone);
    const task = daily.tasks.find((item) => item.code === code);
    if (!task) return { ok: false, message: '没有这条军令', reward: 0 };
    if (task.claimed) return { ok: false, message: '今天这条军令已经领过了', reward: 0 };
    if (!task.done) return { ok: false, message: '还没完成', reward: 0 };
    const player = this.players.get(this.key(warId, openid));
    if (player) player.score += task.reward;
    this.events.push({ id: this.eventSeq++, warId, guildId: player?.guildId ?? 0, openid, kind: 'mission', points: task.reward, note: code, createdAt: '2026-12-09 20:00:00' });
    return { ok: true, message: `军令完成，战功 +${task.reward}`, reward: task.reward };
  }

  async addGuildWarScore(warId: number, openid: string, points: number, kind: string) {
    const player = this.players.get(this.key(warId, openid));
    if (!player) return { ok: false, message: 'TA 不在出战名单里', points: 0, lane: 'center', flagged: [], ended: false };
    player.score += points;
    this.events.push({ id: this.eventSeq++, warId, guildId: player.guildId, openid, kind, points, note: '', createdAt: '2026-12-09 20:00:00' });
    return { ok: true, message: '已入账', points, lane: player.lane, flagged: [], ended: false };
  }

  async settleGuildWar(warId: number) {
    const war = this.wars.get(warId);
    if (!war) return null;
    if (war.status === 'settled') return war;
    const a = [...this.players.values()].filter((p) => p.warId === warId && p.guildId === war.guildA && p.isStarter).reduce((s, p) => s + p.score, 0);
    const b = [...this.players.values()].filter((p) => p.warId === warId && p.guildId === war.guildB && p.isStarter).reduce((s, p) => s + p.score, 0);
    war.aScore = a;
    war.bScore = b;
    war.winnerId = a === b ? 0 : a > b ? war.guildA : war.guildB!;
    war.status = 'settled';
    war.settledAt = '2026-12-09 21:00:00';
    if (war.guildB) {
      const result = war.winnerId === 0 ? 'draw' : war.winnerId === war.guildA ? 'win' : 'loss';
      const points = seasonPointsFor(result, 0);
      this.stats.set(`${war.guildA}:1`, { guildId: war.guildA, seasonId: 1, played: 1, wins: result === 'win' ? 1 : 0, losses: result === 'loss' ? 1 : 0, draws: result === 'draw' ? 1 : 0, points, streak: 0 });
      this.stats.set(`${war.guildB}:1`, { guildId: war.guildB, seasonId: 1, played: 1, wins: result === 'loss' ? 1 : 0, losses: result === 'win' ? 1 : 0, draws: result === 'draw' ? 1 : 0, points: 10, streak: 0 });
    }
    return war;
  }
}

function makeCtx(content: string, userOpenid = 'O1', authorName = '南瓜'): MessageContext {
  return {
    scene: 'group', eventId: `e${Math.random()}`, msgId: 'm1', targetOpenid: 'G1',
    userOpenid, authorName, content, rawContent: content,
    timestamp: '', attachments: [], isBot: false, dedupeKey: `k${Math.random()}`, payload: { op: 0 },
  };
}

function makeRouter(db: WarMemoryDb) {
  const replies: string[] = [];
  const router = new Router({ commandPrefix: '/' } as any, logger);
  registerGuildWarCommands(router, db as unknown as BotDatabase);
  const bot = {
    config: { commandPrefix: '/' },
    db,
    reply: async (_ctx: MessageContext, text: string) => { replies.push(text); return {}; },
  } as unknown as QQBot;
  return {
    replies,
    async run(content: string, user = 'O1', name = '南瓜') {
      (router as unknown as { lastUsed: Map<string, number> }).lastUsed.clear();
      await router.handle(makeCtx(content, user, name), bot);
      return replies[replies.length - 1] ?? '';
    },
  };
}

function setup(): { db: WarMemoryDb; run: ReturnType<typeof makeRouter>['run'] } {
  const db = new WarMemoryDb();
  db.addGuild(1, '南瓜派', 'O1', [
    ['O1', '南瓜', 'leader'],
    ['O2', '鱼片', 'member'],
    ['O3', '阿三', 'member'],
  ]);
  db.addGuild(2, '鱼塘', 'O4', [
    ['O4', '鱼头', 'leader'],
    ['O5', '小鱼', 'member'],
  ]);
  return { db, run: makeRouter(db).run };
}

test('公会战规则：段位、夺旗、赛季积分', () => {
  assert.equal(tierOf(0).tier.name, '青铜');
  assert.equal(tierOf(160).tier.name, '黄金');
  assert.equal(tierOf(160).next?.name, '铂金');
  assert.equal(tierOf(160).need, 140);
  assert.equal(laneOf('前哨'), 'vanguard');
  assert.equal(laneOf('王座'), 'throne');
  assert.equal(laneOf('不认识'), 'center');

  const levels = [
    { key: 'vanguard' as const, name: '前哨', icon: '🚩', desc: '' },
    { key: 'center' as const, name: '主阵', icon: '⚔️', desc: '' },
    { key: 'throne' as const, name: '王座', icon: '👑', desc: '' },
  ];
  const standings = laneStandings(
    [{ lane: 'vanguard', guildA: LANE_TARGET, guildB: 300 }, { lane: 'center', guildA: 100, guildB: 200 }],
    [{ lane: 'vanguard', guildId: 1 }],
    1,
    2,
  );
  assert.equal(standings.length, levels.length);
  assert.equal(standings[0]?.flag, 1);
  assert.equal(standings[1]?.flag, 0);
  assert.equal(standings[2]?.captured, false);

  assert.equal(seasonPointsFor('win', 0), 30);
  assert.equal(seasonPointsFor('win', 5), 55);
  assert.equal(seasonPointsFor('win', 99), 55);
  assert.equal(seasonPointsFor('draw'), 15);
  assert.equal(seasonPointsFor('loss'), 10);
});

test('公会战命令：没公会先提示，开战与报名按身份卡权限', async () => {
  const db = new WarMemoryDb();
  const { run } = makeRouter(db);
  assert.match(await run('/公会战'), /还没加入公会/);

  db.addGuild(1, '南瓜派', 'O1', [['O1', '南瓜', 'leader'], ['O2', '鱼片', 'member']]);
  assert.match(await run('/公会战'), /本赛季还没开战/);
  assert.match(await run('/公会战 开战', 'O2', '鱼片'), /只有会长/);

  const opened = await run('/公会战 开战 12', 'O1', '南瓜');
  assert.match(opened, /战事已开启/);
  assert.equal((await db.getActiveGuildWar(1))?.status, 'signup');

  assert.match(await run('/公会战 报名 前哨', 'O2', '鱼片'), /报名成功，进首发/);
  assert.equal((await db.listGuildWarPlayers(1, 1)).length, 1);
  assert.match(await run('/公会战 阵容', 'O2', '鱼片'), /前哨/);
  assert.match(await run('/公会战 换路 王座', 'O2', '鱼片'), /已换到王座/);
  assert.equal((await db.getGuildWarPlayer(1, 'O2'))?.lane, 'throne');
  assert.match(await run('/公会战 取消报名', 'O2', '鱼片'), /已取消报名/);
});

test('公会战命令：约战、拒绝、军令与结算', async () => {
  const { db, run } = setup();
  assert.match(await run('/公会战 约战 鱼塘', 'O1', '南瓜'), /已向「鱼塘」发出约战/);
  const war = await db.getActiveGuildWar(1);
  assert.equal(war?.guildB, 2);
  assert.match(await run('/公会战 拒绝', 'O4', '鱼头'), /已拒绝这场约战/);
  assert.equal((await db.getGuildWar(1))?.status, 'canceled');

  await db.openGuildWar(1, 24);
  await db.openGuildWar(2, 24);
  const aWar = (await db.getActiveGuildWar(1))!;
  const bWar = (await db.getActiveGuildWar(2))!;
  await db.signupGuildWar(aWar.id, 1, 'O1', '南瓜', 'center');
  await db.signupGuildWar(bWar.id, 2, 'O4', '鱼头', 'center');
  const live = (await db.getActiveGuildWar(1))!;
  live.status = 'live';
  live.guildB = 2;
  live.bName = '鱼塘';
  live.startsAt = '2026-12-09 20:00:00';
  live.endsAt = '2026-12-11 20:00:00';

  assert.match(await run('/公会战 军令', 'O1', '南瓜'), /今日军令/);
  const claim = await run('/公会战 军令 1', 'O1', '南瓜');
  assert.match(claim, /战功 \+30/);
  assert.equal(db.players.get(`${live.id}:O1`)?.score, 30);
  assert.match(await run('/公会战 军令 1', 'O1', '南瓜'), /已经领过/);

  db.seedPlayer(live.id, 2, 'O4', '鱼头', 10);
  const settled = await run('/公会战 结算', 'O1', '南瓜');
  assert.match(settled, /提前结算/);
  assert.equal((await db.getGuildWar(live.id))?.status, 'settled');
  assert.match(await run('/公会战 战报', 'O1', '南瓜'), /战报/);
  assert.match(await run('/公会战 排行', 'O1', '南瓜'), /公会战排行/);
  assert.match(await run('/公会战 赛季', 'O1', '南瓜'), /第1赛季/);
});

test('公会战菜单：独立入口与帮助子命令一致', async () => {
  const { run } = setup();
  const a = await run('/公会战 帮助', 'O1', '南瓜');
  const b = await run('/公会战菜单', 'O1', '南瓜');
  assert.match(a, /报名/);
  assert.match(a, /军令/);
  assert.match(a, /三路据点/);
  assert.equal(a, b);
});
