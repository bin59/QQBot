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
  mode: 'manual' | 'daily' | 'interval';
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
  const next = normalizePumpkinConfig({ ...current, ...input });
  await this.saveSetting(PUMPKIN_EXCHANGE_SETTING, JSON.stringify(next));
  return next;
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
