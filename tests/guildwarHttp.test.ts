import assert from 'node:assert/strict';
import test from 'node:test';
import { loadConfig } from '../src/config';
import { Logger } from '../src/logger';
import { QQBot } from '../src/bot';
import { NullDatabase } from '../src/db';
import { LocalHttpServer } from '../src/http';
import { registerBuiltinCommands } from '../src/commands';
import { waitPort } from './support';

test('网页公会战：总览、报名与补分接口', async () => {
  const env = {
    ...process.env,
    QQBOT_HTTP_PORT: '0',
    QQBOT_HTTP_TOKEN: 'test-token',
    QQBOT_DB_ENABLED: 'false',
  };
  const config = loadConfig({ dryRun: true }, env);
  const logger = new Logger('error');
  const bot = new QQBot(config, logger);
  const db: any = new NullDatabase();

  const season = {
    id: 3, seq: 3, name: '第3赛季', status: 'active',
    startsAt: '2026-12-01 00:00:00', endsAt: '2027-01-01 00:00:00', createdAt: '2026-12-01 00:00:00',
  };
  const guild = {
    id: 7, name: '南瓜派', notice: '', description: '', ownerOpenid: 'O1',
    joinMode: 'open', createdAt: '2026-12-01', memberCount: 2, contribution: 300,
  };
  const war: any = {
    id: 11, seasonId: 3, round: 1, status: 'live', guildA: 7, guildB: 9,
    aScore: 1200, bScore: 800, aFlags: 1, bFlags: 0, aPower: 500, bPower: 450,
    signupUntil: '', startsAt: '2026-12-09 10:00:00', endsAt: '2099-01-01 00:00:00',
    winnerId: null, mvpOpenid: '', mvpName: '', note: '', createdAt: '2026-12-09 09:00:00',
    settledAt: '', aName: '南瓜派', bName: '鱼塘',
  };
  let signed: any = null;
  db.tickGuildWars = async () => ({ locked: 0, matched: 0, settled: 0, canceled: 0 });
  db.ensureGuildSeason = async () => season;
  db.getGuildById = async (id: number) => (id === 7 ? guild : null);
  db.getGuildWarStats = async () => ({
    guildId: 7, seasonId: 3, guildName: '南瓜派', played: 3, wins: 2, losses: 1, draws: 0,
    points: 160, streak: 2, bestStreak: 2, flagsFor: 5, flagsAgainst: 3,
    scoreFor: 3200, scoreAgainst: 2100, mvpCount: 1, updatedAt: '',
  });
  db.getGuildWarRank = async () => 2;
  db.getActiveGuildWar = async () => war;
  db.getGuildWarLaneScores = async () => [
    { guildId: 7, lane: 'vanguard', score: 1000 },
    { guildId: 9, lane: 'vanguard', score: 200 },
    { guildId: 7, lane: 'center', score: 200 },
  ];
  db.getGuildWarFlags = async () => [{ warId: 11, lane: 'vanguard', guildId: 7, capturedAt: '' }];
  db.listGuildWarPlayers = async () => [
    {
      warId: 11, guildId: 7, openid: 'O1', displayName: '南瓜', lane: 'center',
      power: 100, score: 200, isStarter: true, signedAt: '', updatedAt: '',
    },
    {
      warId: 11, guildId: 9, openid: 'O4', displayName: '鱼头', lane: 'center',
      power: 100, score: 100, isStarter: true, signedAt: '', updatedAt: '',
    },
  ];
  db.listGuildWarEvents = async () => [
    { id: 1, warId: 11, guildId: 7, openid: 'O1', name: '南瓜', kind: 'chat', points: 20, note: '', createdAt: '2026-12-09 10:00' },
  ];
  db.listGuildWarHistory = async () => [];
  db.listGuildWarStats = async () => [];
  db.countGuildWars = async () => 5;
  db.countLiveGuildWars = async () => 1;
  db.getGuildWarDaily = async () => ({
    starter: true,
    tasks: [
      { code: 'checkin', name: '每日签到', desc: '', progress: 1, target: 1, reward: 30, done: true, claimed: false },
      { code: 'chat', name: '百言军令', desc: '', progress: 20, target: 20, reward: 60, done: true, claimed: false },
      { code: 'donate', name: '输粮军令', desc: '', progress: 0, target: 200, reward: 80, done: false, claimed: false },
    ],
  });
  db.getCheckin = async () => null;
  db.getGuildMember = async (_id: number, openid: string) => (
    openid === 'O1' ? { guildId: 7, openid, displayName: '南瓜', role: 'leader' } : null
  );
  db.getMember = async () => null;
  db.signupGuildWar = async (...args: any[]) => {
    signed = args;
    return { ok: true, message: '报名成功，进首发', starter: true, lane: 'center' };
  };
  db.getGuildWar = async () => war;
  db.settleGuildWar = async () => ({ ...war, status: 'settled', winnerId: 7 });
  bot.db = db;
  registerBuiltinCommands(bot.router);

  const server = new LocalHttpServer(bot, logger);
  server.start();
  const base = `http://127.0.0.1:${await waitPort(server)}`;
  const headers = { 'X-Local-Token': 'test-token', 'Content-Type': 'application/json' };
  const post = (path: string, body: unknown) => fetch(`${base}${path}`, {
    method: 'POST', headers, body: JSON.stringify(body),
  });

  try {
    assert.equal((await fetch(`${base}/api/guild/war?guildId=7`)).status, 401);
    assert.equal((await fetch(`${base}/api/guild/war`, { headers })).status, 400);
    assert.equal((await fetch(`${base}/api/guild/war?guildId=99`, { headers })).status, 404);

    const overview = await (await fetch(`${base}/api/guild/war?guildId=7&openid=O1`, { headers })).json();
    assert.equal(overview.ok, true);
    assert.equal(overview.season.name, '第3赛季');
    assert.equal(overview.war.id, 11);
    assert.equal(overview.opponent.name, '鱼塘');
    assert.equal(overview.lanes.length, 3);
    assert.equal(overview.lanes[0].flag, 'mine');
    assert.equal(overview.lanes[0].mine, 1000);
    assert.equal(overview.tier.tier.name, '黄金');
    assert.equal(overview.tier.next.name, '铂金');
    assert.equal(overview.players.length, 2);
    assert.equal(overview.players[0].side, 'mine');
    assert.equal(overview.players[0].laneName, '主阵');
    assert.equal(overview.missions.starter, true);
    assert.equal(overview.counts.live, 1);
    assert.equal(overview.rank, 2);

    war.status = 'signup';
    assert.equal((await post('/api/guild/war/signup', { guildId: 7 })).status, 400);
    const signup = await post('/api/guild/war/signup', { guildId: 7, openid: 'O1', lane: 'throne' });
    assert.equal(signup.status, 200);
    assert.equal((await signup.json()).ok, true);
    assert.equal(signed[4], 'throne');

    assert.equal((await post('/api/guild/war/score', { warId: 11, openid: 'O1', points: 0 })).status, 400);
    assert.equal((await post('/api/guild/war/settle', {})).status, 400);

    const match = await (await post('/api/guild/war/match', {})).json();
    assert.equal(match.ok, true);
    assert.match(match.message, /已锁定 0 场/);
  } finally {
    server.stop();
  }
});
