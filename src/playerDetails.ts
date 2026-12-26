/**
 * Plan 玩家详情（只读）：把 Plan 库里跟一个玩家相关的所有资料汇总出来，
 * 供后台「服务器 → 玩家」点开详情用。全部 SELECT，不写 Plan 任何表。
 */
import type { RowDataPacket } from 'mysql2/promise';
import type { PlanProfile } from './plan';

export type PlanRows = <T extends RowDataPacket = RowDataPacket>(sql: string, args?: unknown[]) => Promise<T[]>;

export interface PlanPlayerDetails {
  /** 首次注册 / 加入时间，epoch 毫秒 */
  registered: number;
  timesKicked: number;
  /** 登录 IP（最近在前），firstSeen / lastSeen 为会话时间 */
  ips: Array<{ address: string; firstSeen: number; lastSeen: number }>;
  /** GeoIP 地理位置采样 */
  geolocations: Array<{ name: string; lastUsed: number }>;
  /** 历史昵称（最近在前） */
  nicknames: Array<{ nickname: string; lastUsed: number }>;
  /** Java / 基岩平台账号与客户端信息 */
  platforms: Array<{
    platform: number;
    javaUsername: string;
    bedrockUsername: string;
    languageCode: string;
    version: string;
  }>;
  protocolVersion: number | null;
  /** 游玩时长拆分（秒） */
  afkSeconds: number;
  activeSeconds: number;
  longestSessionSeconds: number;
  avgSessionSeconds: number;
  ping: { avg: number | null; min: number | null; max: number | null; samples: number };
  /** 最近 20 次登录会话 */
  sessions: Array<{
    serverName: string;
    start: number;
    end: number;
    seconds: number;
    afkSeconds: number;
    mobKills: number;
    deaths: number;
    ip: string;
  }>;
  /** 各世界 / 各游戏模式游玩时长（秒） */
  worlds: Array<{
    world: string;
    survival: number;
    creative: number;
    adventure: number;
    spectator: number;
    total: number;
  }>;
  /** 最近 15 次 PVP 击杀 */
  pvpKills: Array<{ victim: string; weapon: string; date: number }>;
  /** 扩展资料：权限前缀、余额、监禁/禁言、设备、客户端版本等 */
  extensions: Array<{ name: string; text: string; value: string }>;
  groups: string[];
  /** 扩展表格（任务进度等） */
  extTables: Array<{ table: string; col1: string; col2: string }>;
  /** MC 原版统计 Top 30 + 分类汇总 */
  stats: Array<{ name: string; value: number }>;
  statTotals: Array<{ category: string; value: number }>;
}

const STAT_CATEGORIES: Array<[string, string]> = [
  ['minecraft.mined:', '挖掘方块'],
  ['minecraft.picked_up:', '拾取物品'],
  ['minecraft.dropped:', '丢弃物品'],
  ['minecraft.used:', '使用物品'],
  ['minecraft.crafted:', '合成物品'],
  ['minecraft.killed:', '击杀生物'],
  ['minecraft.killed_by:', '被生物击杀'],
  ['minecraft.custom:minecraft.', '自定义统计'],
];

/** 把 Plan 的统计键翻成中文说明；不认识的保留原名（去掉 minecraft: 前缀）。 */
export function statLabel(raw: string): string {
  const name = String(raw ?? '').replace(/^minecraft:/, '');
  const custom = 'minecraft.custom:minecraft.';
  if (name.startsWith(custom)) {
    const key = name.slice(custom.length);
    const map: Record<string, string> = {
      walk_one_cm: '行走距离（厘米）',
      crouch_one_cm: '潜行距离（厘米）',
      sprint_one_cm: '疾跑距离（厘米）',
      swim_one_cm: '游泳距离（厘米）',
      fly_one_cm: '飞行距离（厘米）',
      jump: '跳跃次数',
      climb_one_cm: '攀爬距离（厘米）',
      fall_one_cm: '坠落距离（厘米）',
      boat_one_cm: '乘船距离（厘米）',
      horse_one_cm: '骑马距离（厘米）',
      time_since_death: '距上次死亡（刻）',
      time_since_rest: '距上次休息（刻）',
      damage_taken: '受到伤害',
      damage_dealt: '造成伤害',
      deaths: '死亡次数',
      mob_kills: '生物击杀',
      player_kills: '玩家击杀',
      crafted_item: '合成物品',
      interact_with_crafting_table: '打开工作台',
      opened_chest: '打开箱子',
      sleep_in_bed: '床睡次数',
      trade_with_villager: '村民交易',
      fish_caught: '钓到鱼',
      enchanted_item: '附魔物品',
      broke_tool: '损坏工具',
      play_time: '游玩时间（刻）',
      total_world_time: '世界总时间（刻）',
    };
    return map[key] || key.replace(/_/g, ' ');
  }
  for (const [prefix, label] of STAT_CATEGORIES) {
    if (name.startsWith(prefix)) {
      const target = name.slice(prefix.length).replace(/^minecraft\./, '').replace(/_/g, ' ');
      return label + ' · ' + target;
    }
  }
  return name.replace(/_/g, ' ');
}

/** 统计分类：用于「挖掘 / 拾取 / 使用 / 击杀 / 自定义」汇总。 */
export function statCategory(raw: string): string {
  const name = String(raw ?? '').replace(/^minecraft:/, '');
  for (const [prefix, label] of STAT_CATEGORIES) {
    if (name.startsWith(prefix)) return label;
  }
  return '其他统计';
}

function num(value: unknown): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

function text(value: unknown): string {
  if (value == null) return '';
  if (typeof value === 'string') return value;
  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
}

function extensionValue(row: RowDataPacket): string {
  const name = String(row.name ?? '');
  const boolProvider = /^(is|has|can)[A-Z]/.test(name);
  for (const key of ['string_value', 'component_value', 'double_value', 'long_value', 'percentage_value', 'boolean_value', 'group_value']) {
    const value = row[key];
    if (value === null || value === undefined) continue;
    if (key === 'component_value') {
      const raw = text(value);
      // Plan 的 component_value 存的是 JSON 字符串，内层常是 "\"None\"" 或对象
      try {
        const parsed = JSON.parse(raw);
        if (typeof parsed === 'string') return parsed.replace(/^"(.*)"$/, '$1');
        if (parsed && typeof parsed === 'object' && typeof parsed.text === 'string') return parsed.text;
      } catch {
        // 不是合法 JSON 就按原样显示
      }
      return raw;
    }
    // 非布尔 provider 的 boolean_value 只是 Plan 的 0/1 占位，不当资料显示
    if (key === 'boolean_value') {
      if (!boolProvider) continue;
      return num(value) === 1 ? '是' : '否';
    }
    return String(value);
  }
  return '';
}

export async function queryPlayerDetails(
  rows: PlanRows,
  tbl: string,
  profile: PlanProfile,
): Promise<PlanPlayerDetails> {
  const uuid = profile.uuid;
  const q = <T extends RowDataPacket = RowDataPacket>(sql: string, args: unknown[] = []) => rows<T>(sql, args);
  const safe = <T extends RowDataPacket = RowDataPacket>(sql: string, args: unknown[] = []) =>
    q<T>(sql, args).catch(() => [] as T[]);

  const [userRows, infoRows, sessionAgg, sessionRows, addrRows, geoRows, nickRows, platformRows,
    protocolRows, pingRows, killRows, worldRows, extValRows, groupRows, extTableRows, statRows] = await Promise.all([
    q(`SELECT registered, times_kicked FROM ${tbl}.\`plan_users\` WHERE uuid = ? LIMIT 1`, [uuid]),
    safe(`SELECT join_address, registered, opped, banned FROM ${tbl}.\`plan_user_info\` WHERE user_id = ? ORDER BY id DESC LIMIT 10`, [num(profile.userId)]),
    q(`SELECT COUNT(*) AS n,
              COALESCE(SUM(afk_time), 0) AS afk_ms,
              COALESCE(SUM(CASE WHEN COALESCE(NULLIF(session_end, 0), ?) > session_start
                                THEN COALESCE(NULLIF(session_end, 0), ?) - session_start
                                ELSE 0 END), 0) AS ms,
              COALESCE(MAX(CASE WHEN COALESCE(NULLIF(session_end, 0), ?) > session_start
                                THEN COALESCE(NULLIF(session_end, 0), ?) - session_start
                                ELSE 0 END), 0) AS longest_ms
       FROM ${tbl}.\`plan_sessions\` WHERE user_id = ?`,
      [Date.now(), Date.now(), Date.now(), Date.now(), num(profile.userId)]),
    q(`SELECT session_start, session_end, mob_kills, deaths, afk_time, server_id, join_address_id
       FROM ${tbl}.\`plan_sessions\` WHERE user_id = ? ORDER BY session_start DESC LIMIT 20`, [num(profile.userId)]),
    safe(`SELECT id, join_address FROM ${tbl}.\`plan_join_address\``),
    safe(`SELECT geolocation, last_used FROM ${tbl}.\`plan_geolocations\` WHERE user_id = ? ORDER BY last_used DESC LIMIT 10`, [num(profile.userId)]),
    safe(`SELECT nickname, last_used FROM ${tbl}.\`plan_nicknames\` WHERE uuid = ? ORDER BY last_used DESC LIMIT 20`, [uuid]),
    safe(`SELECT platform, javaUsername, bedrockUsername, languageCode, version FROM ${tbl}.\`plan_platforms\` WHERE uuid = ? LIMIT 10`, [uuid]),
    safe(`SELECT protocol_version FROM ${tbl}.\`plan_version_protocol\` WHERE uuid = ? LIMIT 5`, [uuid]),
    safe(`SELECT AVG(avg_ping) AS avg_ping, MIN(min_ping) AS min_ping, MAX(max_ping) AS max_ping, COUNT(*) AS n
          FROM (SELECT avg_ping, min_ping, max_ping FROM ${tbl}.\`plan_ping\` WHERE user_id = ? ORDER BY date DESC LIMIT 20) p`,
      [num(profile.userId)]),
    safe(`SELECT k.victim_uuid, k.weapon, k.date, v.name AS victim_name
          FROM ${tbl}.\`plan_kills\` k
          LEFT JOIN ${tbl}.\`plan_users\` v ON v.uuid = k.victim_uuid
          WHERE k.killer_uuid = ? ORDER BY k.date DESC LIMIT 15`, [uuid]),
    safe(`SELECT w.world_name,
                 COALESCE(SUM(t.survival_time), 0) AS survival,
                 COALESCE(SUM(t.creative_time), 0) AS creative,
                 COALESCE(SUM(t.adventure_time), 0) AS adventure,
                 COALESCE(SUM(t.spectator_time), 0) AS spectator
          FROM ${tbl}.\`plan_world_times\` t
          LEFT JOIN ${tbl}.\`plan_worlds\` w ON w.id = t.world_id
          WHERE t.user_id = ? GROUP BY w.world_name ORDER BY SUM(t.survival_time + t.creative_time + t.adventure_time + t.spectator_time) DESC LIMIT 20`,
      [num(profile.userId)]),
    safe(`SELECT v.string_value, v.component_value, v.double_value, v.long_value, v.boolean_value,
                 v.group_value, v.percentage_value, p.name, p.text
          FROM ${tbl}.\`plan_extension_user_values\` v
          LEFT JOIN ${tbl}.\`plan_extension_providers\` p ON p.id = v.provider_id
          WHERE v.uuid = ? AND (p.hidden IS NULL OR p.hidden = 0) LIMIT 60`, [uuid]),
    safe(`SELECT DISTINCT group_name FROM ${tbl}.\`plan_extension_groups\` WHERE uuid = ? ORDER BY group_name`, [uuid]),
    safe(`SELECT t.name AS table_name, v.col_1_value, v.col_2_value
          FROM ${tbl}.\`plan_extension_user_table_values\` v
          LEFT JOIN ${tbl}.\`plan_extension_tables\` t ON t.id = v.table_id
          WHERE v.uuid = ? LIMIT 60`, [uuid]),
    safe(`SELECT s.statistic_name, SUM(v.value) AS value
          FROM ${tbl}.\`plan_minecraft_statistic_value\` v
          JOIN ${tbl}.\`plan_minecraft_statistic\` s ON s.id = v.statistic_id
          WHERE v.user_id = ? GROUP BY s.statistic_name ORDER BY value DESC LIMIT 30`, [num(profile.userId)]),
  ]);

  const addrById = new Map<number, string>();
  for (const row of addrRows) addrById.set(num(row.id), String(row.join_address ?? ''));
  const ipMap = new Map<string, { address: string; firstSeen: number; lastSeen: number }>();
  for (const row of infoRows) {
    const address = String(row.join_address ?? '').trim();
    if (!address) continue;
    const at = num(row.registered);
    const prev = ipMap.get(address);
    ipMap.set(address, {
      address,
      firstSeen: prev ? Math.min(prev.firstSeen, at) : at,
      lastSeen: prev ? Math.max(prev.lastSeen, at) : at,
    });
  }
  for (const row of sessionRows) {
    const address = addrById.get(num(row.join_address_id)) || '';
    if (!address) continue;
    const at = num(row.session_start);
    const prev = ipMap.get(address);
    ipMap.set(address, {
      address,
      firstSeen: prev ? Math.min(prev.firstSeen, at) : at,
      lastSeen: prev ? Math.max(prev.lastSeen, at) : at,
    });
  }
  const ips = [...ipMap.values()].sort((a, b) => b.lastSeen - a.lastSeen);

  const serverNames = new Map<number, string>();
  const serverRows = await safe(`SELECT id, name FROM ${tbl}.\`plan_servers\``);
  for (const row of serverRows) serverNames.set(num(row.id), String(row.name ?? ''));

  const now = Date.now();
  const afkMs = num(sessionAgg[0]?.afk_ms);
  const totalMs = num(sessionAgg[0]?.ms);
  const sessionCount = num(sessionAgg[0]?.n);

  const statTotalsMap = new Map<string, number>();
  for (const row of statRows) {
    const category = statCategory(String(row.statistic_name ?? ''));
    statTotalsMap.set(category, (statTotalsMap.get(category) ?? 0) + num(row.value));
  }

  return {
    registered: num(userRows[0]?.registered) || num(infoRows[0]?.registered) || profile.registered,
    timesKicked: num(userRows[0]?.times_kicked),
    ips,
    geolocations: geoRows.map((row) => ({ name: String(row.geolocation ?? ''), lastUsed: num(row.last_used) })),
    nicknames: nickRows.map((row) => ({ nickname: String(row.nickname ?? ''), lastUsed: num(row.last_used) })),
    platforms: platformRows.map((row) => ({
      platform: num(row.platform),
      javaUsername: String(row.javaUsername ?? ''),
      bedrockUsername: String(row.bedrockUsername ?? ''),
      languageCode: String(row.languageCode ?? ''),
      version: String(row.version ?? ''),
    })),
    protocolVersion: protocolRows[0] ? num(protocolRows[0].protocol_version) || null : null,
    afkSeconds: Math.round(afkMs / 1000),
    activeSeconds: Math.max(0, Math.round((totalMs - afkMs) / 1000)),
    longestSessionSeconds: Math.round(num(sessionAgg[0]?.longest_ms) / 1000),
    avgSessionSeconds: sessionCount ? Math.round(totalMs / sessionCount / 1000) : 0,
    ping: {
      avg: pingRows[0]?.avg_ping == null ? null : num(pingRows[0].avg_ping),
      min: pingRows[0]?.min_ping == null ? null : num(pingRows[0].min_ping),
      max: pingRows[0]?.max_ping == null ? null : num(pingRows[0].max_ping),
      samples: num(pingRows[0]?.n),
    },
    sessions: sessionRows.map((row) => {
      const start = num(row.session_start);
      const end = num(row.session_end) || now;
      return {
        serverName: serverNames.get(num(row.server_id)) || ('服务器 ' + num(row.server_id)),
        start,
        end: num(row.session_end) ? end : 0,
        seconds: Math.max(0, Math.round((end - start) / 1000)),
        afkSeconds: Math.round(num(row.afk_time) / 1000),
        mobKills: num(row.mob_kills),
        deaths: num(row.deaths),
        ip: addrById.get(num(row.join_address_id)) || '',
      };
    }),
    worlds: worldRows.map((row) => {
      const survival = Math.round(num(row.survival) / 1000);
      const creative = Math.round(num(row.creative) / 1000);
      const adventure = Math.round(num(row.adventure) / 1000);
      const spectator = Math.round(num(row.spectator) / 1000);
      return {
        world: String(row.world_name ?? '未知世界'),
        survival, creative, adventure, spectator,
        total: survival + creative + adventure + spectator,
      };
    }),
    pvpKills: killRows.map((row) => ({
      victim: String(row.victim_name ?? row.victim_uuid ?? ''),
      weapon: String(row.weapon ?? ''),
      date: num(row.date),
    })),
    extensions: extValRows.map((row) => ({
      name: String(row.name ?? ''),
      text: String(row.text ?? row.name ?? ''),
      value: extensionValue(row),
    })).filter((item) => item.value !== ''),
    groups: groupRows.map((row) => String(row.group_name ?? '')).filter(Boolean),
    extTables: extTableRows.map((row) => ({
      table: String(row.table_name ?? ''),
      col1: String(row.col_1_value ?? ''),
      col2: String(row.col_2_value ?? ''),
    })),
    stats: statRows.map((row) => ({ name: statLabel(String(row.statistic_name ?? '')), value: num(row.value) })),
    statTotals: [...statTotalsMap.entries()].map(([category, value]) => ({ category, value }))
      .sort((a, b) => b.value - a.value),
  };
}
