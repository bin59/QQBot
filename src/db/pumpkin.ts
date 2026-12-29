/**
 * 「服务器 · 兑换南瓜币」数据读写：积分流水表 bot_pumpkin_exchanges 与配置项。
 * 配置存在 bot_settings（pumpkin.exchange），与 gallery.auto_prune 同套路，重启不丢。
 */
import type { RowDataPacket, ResultSetHeader } from 'mysql2/promise';
import type { Database } from '../db';

const PUMPKIN_EXCHANGE_SETTING = 'pumpkin.exchange';

export interface PumpkinExchangeConfig {
  /** 兑换总开关 */
  enabled: boolean;
  /** 1 积分可换多少南瓜币（默认 2） */
  rate: number;
  /** 执行 eco give 的目标服务器 id；空串 = 自动挑第一台在线的服务器 */
  serverId: string;
  /** 最低兑换积分（默认 1） */
  minPoints: number;
  /** 每日定时：默认关闭，需手动开启 */
  dailyEnabled: boolean;
  /** 每日定时点 HH:MM（东八区） */
  dailyTime: string;
  /** 周期定时：默认关闭，需手动开启 */
  intervalEnabled: boolean;
  /** 周期定时间隔（分钟） */
  intervalMin: number;
  /** 统计群 openid；空串 = 全部群（按签到积分榜），非空 = 只取该群内有角色绑定的玩家 */
  groupId: string;
  /** 兑换完成后是否在群里推送结果 */
  pushEnabled: boolean;
  /** 推送目标群 openid 列表；空 = 不推送 */
  pushGroups: string[];
  /** 上次自动/手动执行时间（本地时间 'YYYY-MM-DD HH:mm:ss'） */
  lastAt: string;
  /** 上次执行摘要 */
  lastSummary: string;
}

const DEFAULT_PUMPKIN_EXCHANGE: PumpkinExchangeConfig = {
  enabled: true,
  rate: 2,
  serverId: '',
  minPoints: 1,
  dailyEnabled: false,
  dailyTime: '20:00',
  intervalEnabled: false,
  intervalMin: 60,
  groupId: '',
  pushEnabled: true,
  pushGroups: [],
  lastAt: '',
  lastSummary: '',
};

export interface PumpkinExchangeRow {
  id: number;
  key: string;
  name: string;
  playerName: string;
  serverId: string;
  points: number;
  coins: number;
  rate: number;
  mode: 'manual' | 'daily' | 'interval' | 'single';
  status: 'success' | 'failed';
  detail: string;
  createdAt: string;
}

const EXCHANGE_COLS = `\`id\`, \`key\`, \`name\`, \`player_name\` AS \`playerName\`,
  \`server_id\` AS \`serverId\`, \`points\`, \`coins\`, \`rate\`, \`mode\`, \`status\`, \`detail\`,
  DATE_FORMAT(\`created_at\`, '%Y-%m-%d %H:%i:%s') AS \`createdAt\``;

function normalizePumpkinConfig(raw: Record<string, unknown>): PumpkinExchangeConfig {
  const num = (value: unknown, fallback: number, min: number, max: number): number => {
    const n = Number(value);
    return Number.isFinite(n) ? Math.min(max, Math.max(min, Math.trunc(n))) : fallback;
  };
  const time = String(raw.dailyTime ?? DEFAULT_PUMPKIN_EXCHANGE.dailyTime).trim();
  return {
    enabled: raw.enabled === undefined ? DEFAULT_PUMPKIN_EXCHANGE.enabled : raw.enabled === true || raw.enabled === '1' || raw.enabled === 'true',
    rate: num(raw.rate, DEFAULT_PUMPKIN_EXCHANGE.rate, 1, 1000),
    serverId: String(raw.serverId ?? '').trim().slice(0, 64),
    minPoints: num(raw.minPoints, DEFAULT_PUMPKIN_EXCHANGE.minPoints, 1, 100_000),
    dailyEnabled: raw.dailyEnabled === true || raw.dailyEnabled === '1' || raw.dailyEnabled === 'true',
    dailyTime: /^([01]?\d|2[0-3]):[0-5]\d$/.test(time)
      ? `${String(Number(time.split(':')[0])).padStart(2, '0')}:${time.split(':')[1]}`
      : DEFAULT_PUMPKIN_EXCHANGE.dailyTime,
    intervalEnabled: raw.intervalEnabled === true || raw.intervalEnabled === '1' || raw.intervalEnabled === 'true',
    intervalMin: num(raw.intervalMin, DEFAULT_PUMPKIN_EXCHANGE.intervalMin, 5, 1440),
    groupId: String(raw.groupId ?? '').trim().slice(0, 128),
    pushEnabled: raw.pushEnabled === undefined
      ? DEFAULT_PUMPKIN_EXCHANGE.pushEnabled
      : raw.pushEnabled === true || raw.pushEnabled === '1' || raw.pushEnabled === 'true',
    pushGroups: Array.from(new Set(
      (Array.isArray(raw.pushGroups) ? raw.pushGroups : [])
        .map((item) => String(item ?? '').trim())
        .filter((item) => item.length > 0 && item.length <= 128),
    )).slice(0, 50),
    lastAt: String(raw.lastAt ?? '').slice(0, 19),
    lastSummary: String(raw.lastSummary ?? '').slice(0, 500),
  };
}

export async function getPumpkinExchangeConfig(this: Database): Promise<PumpkinExchangeConfig> {
  const row = await this.getSetting(PUMPKIN_EXCHANGE_SETTING);
  let parsed: Record<string, unknown> = {};
  if (row?.value) {
    try {
      const value: unknown = JSON.parse(row.value);
      if (value && typeof value === 'object') parsed = value as Record<string, unknown>;
    } catch { /* 坏 JSON 用默认值 */ }
  }
  return normalizePumpkinConfig(parsed);
}

export async function savePumpkinExchangeConfig(
  this: Database,
  input: Partial<PumpkinExchangeConfig>,
): Promise<PumpkinExchangeConfig> {
  const current = await this.getPumpkinExchangeConfig();
  // 局部更新：只覆盖显式传进来的字段，未传字段沿用当前配置（含默认值字段，不能被默认值冲掉）
  const patch: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(input)) {
    if (value !== undefined) patch[key] = value;
  }
  const next = normalizePumpkinConfig({ ...current, ...patch });
  await this.saveSetting(PUMPKIN_EXCHANGE_SETTING, JSON.stringify(next));
  return next;
}

export interface PumpkinBoundMemberRow {
  openid: string;
  name: string;
  qqUin: string;
  /** 该 openid 全部积分账户的总积分（群聊 + 私聊 + 旧账户） */
  points: number;
  /** 主积分账户 key（兼容原字段） */
  checkinKey: string;
  /** 所有有积分的账户明细，逗号分隔 `key=points` */
  checkinKeys: string;
  platform: string;
  playerName: string;
  uuid: string;
  boundAt: string;
  /** 1 = 直接按群成员 openid 绑定；0 = 旧 EasyBot 的 qun:<QQ号> 按 qq_uin 匹配上 */
  isDirect: number;
}

/**
 * 某个群内「有角色绑定数据」的玩家：群成员（bot_member_groups）× 绑定（bot_mc_bindings）。
 * 同时兼容当前 openid 绑定与旧 EasyBot 的 `qun:<QQ号>` 绑定（按群成员 qq_uin 关联）。
 * 一名玩家可能绑定多个角色（Java / 基岩），调用方按 openid 合并后择优展示。
 */
export async function listPumpkinGroupBindings(
  this: Database,
  groupOpenid: string,
  limit = 2000,
): Promise<PumpkinBoundMemberRow[]> {
  const group = String(groupOpenid ?? '').trim();
  if (!group) return [];
  const size = Math.min(5000, Math.max(1, Math.trunc(limit)));
  const rows = await this.q<RowDataPacket[]>(
    `SELECT mg.\`openid\`,
            COALESCE(NULLIF(mg.\`group_card\`, ''), m.\`name\`, '') AS \`name\`,
            COALESCE(NULLIF(mg.\`qq_uin\`, ''), m.\`qq_uin\`, '') AS \`qqUin\`,
            COALESCE(cp.\`points\`, 0) AS \`points\`,
            COALESCE(cp.\`accounts\`, '') AS \`checkinKeys\`,
            b.\`platform\`, b.\`player_name\` AS \`playerName\`, b.\`uuid\`,
            DATE_FORMAT(b.\`bound_at\`, '%Y-%m-%d %H:%i:%s') AS \`boundAt\`,
            (b.\`qq_openid\` = mg.\`openid\`) AS \`isDirect\`
     FROM ${this.t('member_groups')} mg
     LEFT JOIN ${this.t('members')} m ON m.\`openid\` = mg.\`openid\`
     LEFT JOIN (
       SELECT CASE WHEN LOCATE(':', \`key\`) > 0 THEN SUBSTRING(\`key\`, LOCATE(':', \`key\`) + 1) ELSE \`key\` END AS \`openid\`,
              SUM(\`points\`) AS \`points\`,
              GROUP_CONCAT(CONCAT(\`key\`, '=', \`points\`) ORDER BY \`key\` SEPARATOR ',') AS \`accounts\`
       FROM ${this.t('checkins')}
       WHERE \`points\` > 0
       GROUP BY CASE WHEN LOCATE(':', \`key\`) > 0 THEN SUBSTRING(\`key\`, LOCATE(':', \`key\`) + 1) ELSE \`key\` END
     ) cp ON cp.\`openid\` = mg.\`openid\`
     JOIN ${this.t('mc_bindings')} b
       ON b.\`qq_openid\` = mg.\`openid\`
       OR (COALESCE(NULLIF(mg.\`qq_uin\`, ''), m.\`qq_uin\`, '') <> ''
           AND b.\`qq_openid\` = CONCAT('qun:', COALESCE(NULLIF(mg.\`qq_uin\`, ''), m.\`qq_uin\`, '')))
     WHERE mg.\`group_openid\` = ?
     ORDER BY \`points\` DESC, b.\`bound_at\` DESC
     LIMIT ?`,
    [group, size],
  );
  return rows.map((row) => ({
    openid: String(row.openid ?? ''),
    name: String(row.name ?? ''),
    qqUin: String(row.qqUin ?? ''),
    points: Math.max(0, Math.trunc(Number(row.points) || 0)),
    checkinKey: String(row.checkinKeys ?? '').split(',')[0]?.split('=')[0] ?? '',
    checkinKeys: String(row.checkinKeys ?? ''),
    platform: String(row.platform ?? ''),
    playerName: String(row.playerName ?? ''),
    uuid: String(row.uuid ?? ''),
    boundAt: String(row.boundAt ?? ''),
    isDirect: Number(row.isDirect) === 1 ? 1 : 0,
  }));
}

export async function listPumpkinExchanges(
  this: Database,
  limit = 50,
  offset = 0,
): Promise<PumpkinExchangeRow[]> {
  const size = Math.min(500, Math.max(1, Math.trunc(limit)));
  const skip = Math.max(0, Math.trunc(offset));
  const rows = await this.q<RowDataPacket[]>(
    `SELECT ${EXCHANGE_COLS} FROM ${this.t('pumpkin_exchanges')}
     ORDER BY \`id\` DESC LIMIT ${size} OFFSET ${skip}`,
  );
  return rows as unknown as PumpkinExchangeRow[];
}

export async function countPumpkinExchanges(this: Database): Promise<number> {
  const rows = await this.q<RowDataPacket[]>(`SELECT COUNT(*) AS \`n\` FROM ${this.t('pumpkin_exchanges')}`);
  return Number(rows[0]?.n ?? 0);
}

export async function addPumpkinExchange(
  this: Database,
  input: Omit<PumpkinExchangeRow, 'id' | 'createdAt'>,
): Promise<number> {
  const result = await this.q<ResultSetHeader>(
    `INSERT INTO ${this.t('pumpkin_exchanges')}
       (\`key\`, \`name\`, \`player_name\`, \`server_id\`, \`points\`, \`coins\`, \`rate\`, \`mode\`, \`status\`, \`detail\`)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      input.key.slice(0, 255),
      input.name.slice(0, 255),
      input.playerName.slice(0, 64),
      input.serverId.slice(0, 64),
      input.points,
      input.coins,
      input.rate,
      input.mode,
      input.status,
      input.detail.slice(0, 1000),
    ],
  );
  return Number(result.insertId);
}
