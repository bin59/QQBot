/**
 * 分段连续刷屏规则（纯规则层，不碰数据库 / 不联网）：
 *   同一人在「N 分钟内」连发「≥ M 条」消息即命中该段，按该段禁言秒数处罚。
 *   可添加多段、修改窗口与条数；同时命中多段时取「窗口最长」的那段（处罚最重）。
 *
 * 示例（用户给定）：4 条 / 3 分钟、6 条 / 10 分钟。
 * 命令不计入刷屏；该规则属于全局自动禁言，受 repeat.enabled 总开关控制。
 */
import { MAX_MUTE_SECONDS, MIN_MUTE_SECONDS } from './features/mute';

export interface FloodTier {
  /** 时间窗口（分钟，1~1440） */
  minutes: number;
  /** 窗口内连发条数阈值（2~200） */
  count: number;
  /** 命中后禁言秒数（MIN_MUTE_SECONDS~MAX_MUTE_SECONDS） */
  muteSeconds: number;
}

export const MAX_FLOOD_TIERS = 10;
export const DEFAULT_FLOOD_TIERS: FloodTier[] = [
  { minutes: 3, count: 4, muteSeconds: 60 },
  { minutes: 10, count: 6, muteSeconds: 300 },
];

/** 解析并校验分段配置：接受数组、JSON 字符串或每行「分钟,条数,秒数」文本。 */
export function normalizeFloodTiers(
  raw: unknown,
  fallbackMuteSeconds = 300,
): { tiers: FloodTier[]; errors: string[] } {
  const errors: string[] = [];
  if (raw === undefined) return { tiers: [], errors };
  let input: unknown[] | null = null;
  if (Array.isArray(raw)) {
    input = raw;
  } else if (typeof raw === 'string') {
    const text = raw.trim();
    if (!text) return { tiers: [], errors };
    if (text.startsWith('[')) {
      try {
        const parsed = JSON.parse(text);
        if (Array.isArray(parsed)) input = parsed;
      } catch { /* 退回按行解析 */ }
    }
    if (!input) {
      input = text.split(/[\n;；]+/).map((line) => line.trim()).filter(Boolean).map((line) => {
        const nums = line.match(/\d+/g);
        return nums ? nums.slice(0, 3) : line;
      });
    }
  }
  if (!input) {
    errors.push('分段刷屏配置格式不对：每行填「分钟,条数,禁言秒数」，或传数组');
    return { tiers: [], errors };
  }
  if (input.length > MAX_FLOOD_TIERS) {
    errors.push(`分段刷屏最多 ${MAX_FLOOD_TIERS} 段`);
    return { tiers: [], errors };
  }

  const tiers: FloodTier[] = [];
  for (let i = 0; i < input.length; i += 1) {
    const item = input[i];
    const label = `第 ${i + 1} 段`;
    let minutes: number;
    let count: number;
    let muteSeconds: number;
    if (Array.isArray(item)) {
      minutes = Number(item[0]);
      count = Number(item[1]);
      muteSeconds = item[2] === undefined ? fallbackMuteSeconds : Number(item[2]);
    } else if (item && typeof item === 'object') {
      const obj = item as Record<string, unknown>;
      minutes = Number(obj.minutes);
      count = Number(obj.count);
      muteSeconds = obj.muteSeconds === undefined ? fallbackMuteSeconds : Number(obj.muteSeconds);
    } else {
      errors.push(`${label}格式不对`);
      continue;
    }
    if (!Number.isInteger(minutes) || minutes < 1 || minutes > 1440) errors.push(`${label}时间窗口要在 1~1440 分钟之间`);
    if (!Number.isInteger(count) || count < 2 || count > 200) errors.push(`${label}连发条数要在 2~200 之间`);
    if (!Number.isInteger(muteSeconds) || muteSeconds < MIN_MUTE_SECONDS || muteSeconds > MAX_MUTE_SECONDS) {
      errors.push(`${label}禁言秒数要在 ${MIN_MUTE_SECONDS}~${MAX_MUTE_SECONDS} 秒之间`);
    }
    if (Number.isInteger(minutes) && Number.isInteger(count) && Number.isInteger(muteSeconds)) {
      tiers.push({ minutes, count, muteSeconds });
    }
  }
  if (errors.length) return { tiers: [], errors };
  // 按窗口从小到大排序，方便界面与文案阅读
  tiers.sort((a, b) => a.minutes - b.minutes || a.count - b.count);
  return { tiers, errors };
}

/** 给定消息时间戳（毫秒）与分段规则，返回命中的最长窗口段；没命中返回 null。 */
export function matchFloodTier(
  timestamps: number[],
  tiers: FloodTier[],
  now = Date.now(),
): FloodTier | null {
  let hit: FloodTier | null = null;
  for (const tier of tiers) {
    const windowMs = tier.minutes * 60_000;
    const n = timestamps.reduce((sum, time) => sum + (now - time <= windowMs ? 1 : 0), 0);
    if (n >= tier.count && (!hit || tier.minutes > hit.minutes)) hit = tier;
  }
  return hit;
}

export function formatFloodTier(tier: FloodTier): string {
  return `${tier.minutes} 分钟发 ${tier.count} 条`;
}
