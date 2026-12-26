import assert from 'node:assert/strict';
import test from 'node:test';
import { Logger } from '../src/logger';
import { loadConfig } from '../src/config';
import { NullDatabase } from '../src/db';
import { queryPlayerDetails, statCategory, statLabel, type PlanRows } from '../src/playerDetails';
import { handleServerApi, type ServerApiInput } from '../src/features/serverapi';
import type { PlanLookup, PlanProfile } from '../src/plan';
import type { QQBot } from '../src/bot';

const logger = new Logger('error');
const config = loadConfig({ dryRun: true });

const profile: PlanProfile = {
  userId: 7, uuid: 'u-7', name: 'Pumpkin', platform: 'java',
  balance: 100, balanceRank: 3, registered: 1000, lastSeen: 9000, online: false,
  totalSeconds: 3600, sessions: 2, mobKills: 10, deaths: 4, pvpKills: 2, pvpDeaths: 1,
  avgPing: 30, banned: false, opped: false,
};

test('原版统计名称与分类翻译', () => {
  assert.equal(statLabel('minecraft.custom:minecraft.walk_one_cm'), '行走距离（厘米）');
  assert.equal(statLabel('minecraft.mined:minecraft.diamond_ore'), '挖掘方块 · diamond ore');
  assert.equal(statLabel('minecraft.killed:minecraft.zombie'), '击杀生物 · zombie');
  assert.equal(statCategory('minecraft.picked_up:minecraft.iron_ingot'), '拾取物品');
  assert.equal(statCategory('minecraft.unknown:foo'), '其他统计');
});

test('queryPlayerDetails 汇总 IP / 会话 / 世界 / 扩展 / 统计', async () => {
  const rows: PlanRows = async <T>(sql: string) => {
    let out: any[] = [];
    if (sql.includes('FROM p.`plan_users`') || sql.includes('`plan_users` WHERE uuid')) out = [{ registered: 1000, times_kicked: 2 }];
    else if (sql.includes('plan_user_info')) out = [{ join_address: '1.2.3.4', registered: 1000, opped: 0, banned: 0 }];
    else if (sql.includes('plan_ping')) out = [{ avg_ping: 25, min_ping: 10, max_ping: 80, n: 20 }];
    else if (sql.includes('COUNT(*) AS n')) out = [{ n: 2, afk_ms: 600_000, ms: 3_600_000, longest_ms: 2_000_000 }];
    else if (sql.includes('plan_sessions` WHERE user_id')) out = [{
      session_start: 5000, session_end: 9000, mob_kills: 6, deaths: 1, afk_time: 300_000, server_id: 1, join_address_id: 2,
    }];
    else if (sql.includes('plan_join_address')) out = [{ id: 2, join_address: '5.6.7.8' }];
    else if (sql.includes('plan_geolocations')) out = [{ geolocation: 'China', last_used: 8000 }];
    else if (sql.includes('plan_nicknames')) out = [{ nickname: '旧名', last_used: 7000 }];
    else if (sql.includes('plan_platforms')) out = [{ platform: 1, javaUsername: '.Pumpkin', bedrockUsername: 'Pumpkin', languageCode: 'zh_CN', version: '1.21' }];
    else if (sql.includes('plan_version_protocol')) out = [{ protocol_version: 774 }];
    else if (sql.includes('plan_kills')) out = [{ victim_uuid: 'u-8', weapon: 'Diamond Sword', date: 8500, victim_name: 'Steve' }];
    else if (sql.includes('plan_world_times')) out = [{ world_name: 'world', survival: 2_000_000, creative: 0, adventure: 0, spectator: 0 }];
    else if (sql.includes('plan_extension_user_values')) out = [{ name: 'isJailed', text: 'Jailed', boolean_value: 0, string_value: null, component_value: null, double_value: null, long_value: null, group_value: null, percentage_value: null }];
    else if (sql.includes('plan_extension_groups')) out = [{ group_name: 'admin' }];
    else if (sql.includes('plan_extension_user_table_values')) out = [{ table_name: 'questCompletedTable', col_1_value: '签到', col_2_value: '10' }];
    else if (sql.includes('plan_minecraft_statistic_value')) out = [{ statistic_name: 'minecraft.mined:minecraft.stone', value: 123 }];
    else if (sql.includes('plan_servers')) out = [{ id: 1, name: '南瓜生存服' }];
    return out as T[];
  };
  const d = await queryPlayerDetails(rows, 'p', profile);
  assert.equal(d.registered, 1000);
  assert.equal(d.timesKicked, 2);
  assert.deepEqual(d.ips.map((x) => x.address).sort(), ['1.2.3.4', '5.6.7.8']);
  assert.equal(d.geolocations[0].name, 'China');
  assert.equal(d.nicknames[0].nickname, '旧名');
  assert.equal(d.platforms[0].version, '1.21');
  assert.equal(d.protocolVersion, 774);
  assert.equal(d.afkSeconds, 600);
  assert.equal(d.activeSeconds, 3000);
  assert.equal(d.longestSessionSeconds, 2000);
  assert.equal(d.avgSessionSeconds, 1800);
  assert.equal(d.ping.avg, 25);
  assert.equal(d.sessions[0].serverName, '南瓜生存服');
  assert.equal(d.sessions[0].ip, '5.6.7.8');
  assert.equal(d.worlds[0].total, 2000);
  assert.equal(d.pvpKills[0].victim, 'Steve');
  assert.equal(d.extensions[0].value, '否');
  assert.deepEqual(d.groups, ['admin']);
  assert.equal(d.extTables[0].col1, '签到');
  assert.equal(d.statTotals[0].category, '挖掘方块');
  assert.equal(d.stats[0].name, '挖掘方块 · stone');
});

test('/api/server/player 返回 details 与 QQ 绑定', async () => {
  const details = await queryPlayerDetails(async () => [], 'p', profile);
  const plan: PlanLookup = {
    ...({} as PlanLookup),
    profile: async () => profile,
    playerDetails: async () => details,
  };
  const db = new NullDatabase();
  db.getMcBindings = async () => ([{
    id: 1, qqOpenid: 'qq-1', platform: 'java', playerName: 'Pumpkin', uuid: 'u-7',
    boundBy: 'admin', note: '', boundAt: '2026-12-01 10:00:00', memberName: '南瓜',
  }]);
  const bot = { plan, db, router: { list: () => [] } } as unknown as QQBot;
  const input: ServerApiInput = {
    method: 'GET', pathname: '/api/server/player',
    query: new URLSearchParams({ keyword: 'Pumpkin' }), body: {}, bot, db, log: logger,
  };
  const result = await handleServerApi(input);
  assert.equal(result?.status, 200);
  const data = result!.data as any;
  assert.equal(data.profile.name, 'Pumpkin');
  assert.equal(data.details.registered, 1000);
  assert.equal(data.bindings.length, 1);
  assert.equal(data.bindings[0].memberName, '南瓜');
  assert.ok(config.plan.database);
});
