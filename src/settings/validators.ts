import { type ChatRuleSetting } from '../features/chatrules';

import { DEFAULT_BRIDGE_TEMPLATES, DEFAULT_MC_PUBLIC_COMMANDS } from './types';
import type { McBridgeServerConfig, McCustomCommand } from './types';

export function maskApiKey(key: string): string {
  const text = key.trim();
  if (!text) return '';
  return text.length <= 8 ? '****' : `${text.slice(0, 3)}****${text.slice(-4)}`;
}

export function asBool(value: unknown, label: string, errors: string[]): boolean | undefined {
  if (value === undefined || value === null || value === '') return undefined;
  if (typeof value === 'boolean') return value;
  if (value === 1 || value === 0) return value === 1;
  const text = String(value).trim().toLowerCase();
  if (['true', '1', 'on', 'yes', '开', '开启'].includes(text)) return true;
  if (['false', '0', 'off', 'no', '关', '关闭'].includes(text)) return false;
  errors.push(`${label}只能填开启或关闭`);
  return undefined;
}

export function asNumber(
  value: unknown,
  label: string,
  min: number,
  max: number,
  errors: string[],
  integer = true,
): number | undefined {
  if (value === undefined || value === null || value === '') return undefined;
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) {
    errors.push(`${label}需要填数字`);
    return undefined;
  }
  if (integer && !Number.isInteger(parsed)) {
    errors.push(`${label}需要整数`);
    return undefined;
  }
  if (parsed < min || parsed > max) {
    errors.push(`${label}需在 ${min}~${max} 之间`);
    return undefined;
  }
  return parsed;
}

/**
 * 词表解析：支持数组或一行/逗号分隔的字符串，去空去重。
 * maxCount / maxWordLength 传 Infinity 即不限制（词云屏蔽词用）。
 */
export function asWordList(
  value: unknown,
  errors: string[],
  label: string,
  maxCount = 50,
  maxWordLength = 50,
): string[] | undefined {
  if (value === undefined || value === null) return undefined;
  const raw = Array.isArray(value)
    ? value.map((item) => String(item ?? ''))
    : String(value).split(/[,，、\n\r]+/);
  const out: string[] = [];
  for (const item of raw) {
    const word = item.trim();
    if (!word) continue;
    if (word.length > maxWordLength) {
      errors.push(`${label}每个最多 ${maxWordLength} 个字`);
      continue;
    }
    if (!out.includes(word)) out.push(word);
  }
  if (out.length > maxCount) {
    errors.push(`${label}最多 ${maxCount} 个`);
    return undefined;
  }
  return out;
}

export const asKeywordList = (value: unknown, errors: string[]): string[] | undefined =>
  asWordList(value, errors, '触发关键词');

/** 本地台词规则：按顺序匹配，正则要能编译，回复至少一条。 */
export function asChatRules(value: unknown, errors: string[]): ChatRuleSetting[] | undefined {
  if (!Array.isArray(value)) {
    errors.push('本地台词需要是规则数组');
    return undefined;
  }
  if (value.length > 100) {
    errors.push('本地台词最多 100 条');
    return undefined;
  }
  const names = new Set<string>();
  const out: ChatRuleSetting[] = [];
  for (const [index, item] of value.entries()) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) {
      errors.push(`第 ${index + 1} 条台词格式不对`);
      continue;
    }
    const row = item as Record<string, unknown>;
    const name = String(row.name ?? '').trim();
    if (!name || name.length > 40) {
      errors.push(`第 ${index + 1} 条台词的名字要填，且不超过 40 个字`);
      continue;
    }
    if (names.has(name)) {
      errors.push(`台词名字「${name}」重复了`);
      continue;
    }
    names.add(name);
    const pattern = String(row.pattern ?? '').trim();
    if (!pattern || pattern.length > 300) {
      errors.push(`台词「${name}」的正则要填，且不超过 300 个字符`);
      continue;
    }
    try {
      new RegExp(pattern, 'i');
    } catch {
      errors.push(`台词「${name}」的正则写错了`);
      continue;
    }
    const replies = Array.isArray(row.replies)
      ? row.replies.map((reply) => String(reply ?? '').trim()).filter(Boolean)
      : [];
    if (replies.length === 0 || replies.length > 20) {
      errors.push(`台词「${name}」的回复要 1~20 条`);
      continue;
    }
    if (replies.some((reply) => reply.length > 300)) {
      errors.push(`台词「${name}」的单条回复最多 300 字`);
      continue;
    }
    out.push({ name, pattern, replies, enabled: row.enabled !== false && row.enabled !== '0' && row.enabled !== 0 });
  }
  return out;
}

const DEFAULT_BIND_KICK = '请先在 QQ 群绑定账号后再进服：在群里发送「绑定 {code}」（{minutes} 分钟内有效）';
const OLD_DEFAULT_BIND_KICKS = [
  '请先在 QQ 群绑定账号后再进服：在群里发送「绑定 {code}」',
  '请先在 QQ 群绑定账号后再进服：在群里发送「绑定 你的游戏名」',
  '请先在 QQ 群绑定账号后再进服：游戏内输入 /easybot bind',
];

/**
 * 绑定平台解析：数组 / 逗号字符串，可多选（['java','bedrock']）；也兼容旧配置里单个 platform 字段。
 * 不认识的写法返回 null（整批拒绝）；没填默认只认 java。
 */
function normalizeBridgePlatforms(value: unknown): Array<'java' | 'bedrock'> | null {
  if (value === undefined || value === null || value === '') return ['java'];
  const raw = Array.isArray(value) ? value : String(value).split(/[,，、\s]+/);
  const picked = new Set<string>();
  for (const item of raw) {
    const text = String(item ?? '').trim().toLowerCase();
    if (!text) continue;
    if (text === 'java' || text === 'je' || text === 'java版') picked.add('java');
    else if (text === 'bedrock' || text === 'be' || text === '基岩' || text === '基岩版') picked.add('bedrock');
    else return null;
  }
  if (picked.size === 0) return ['java'];
  return (['java', 'bedrock'] as const).filter((item) => picked.has(item));
}

/** 模板字符串：空 = 用默认；最多 maxLen 字（占位符原样保留，不校验是否认识）。 */
function bridgeTemplate(value: unknown, fallback: string, errors: string[], label: string, maxLen = 200): string {
  const raw = String(value ?? '').trim();
  if (!raw) return fallback;
  if (raw.length > maxLen) {
    errors.push(`${label}最多 ${maxLen} 个字`);
    return fallback;
  }
  return raw;
}

export function asMcBridgeServers(value: unknown, errors: string[]): McBridgeServerConfig[] | undefined {
  if (!Array.isArray(value)) {
    errors.push('群服互通服务器列表需要是数组');
    return undefined;
  }
  if (value.length > 20) {
    errors.push('群服互通最多配置 20 个服务器');
    return undefined;
  }
  const ids = new Set<string>();
  const out: McBridgeServerConfig[] = [];
  for (const [index, item] of value.entries()) {
    if (!item || typeof item !== 'object') {
      errors.push(`第 ${index + 1} 个服务器配置不合法`);
      continue;
    }
    const row = item as Record<string, unknown>;
    const id = String(row.id ?? '').trim();
    if (!/^[\w.-]{1,32}$/.test(id)) {
      errors.push(`第 ${index + 1} 个服务器的标识只能用字母数字下划线短横线点（1~32 位）`);
      continue;
    }
    if (ids.has(id)) {
      errors.push(`服务器标识重复：${id}`);
      continue;
    }
    ids.add(id);
    const name = String(row.name ?? '').trim() || id;
    if (name.length > 32) {
      errors.push(`服务器「${id}」名称最多 32 个字`);
      continue;
    }
    const token = String(row.token ?? '').trim();
    if (!token || token.length < 6 || token.length > 128 || /\s/.test(token)) {
      errors.push(`服务器「${id}」的 token 需要 6~128 位且不能含空格`);
      continue;
    }
    const groupOpenid = String(row.groupOpenid ?? '').trim();
    if (!groupOpenid) {
      errors.push(`服务器「${id}」需要选一个对应的 QQ 群`);
      continue;
    }
    if (groupOpenid.length > 100) {
      errors.push(`服务器「${id}」的群 OpenID 太长`);
      continue;
    }
    const bool = (key: keyof McBridgeServerConfig, fallback: boolean): boolean => {
      const raw = row[key as string];
      if (raw === undefined || raw === null || raw === '') return fallback;
      return raw === true || raw === 1 || raw === '1' || String(raw).toLowerCase() === 'true';
    };
    const minutesRaw = Number(row.bindMinutes);
    const bindMinutes = Number.isFinite(minutesRaw) && minutesRaw >= 1 && minutesRaw <= 60 ? Math.floor(minutesRaw) : 5;
    const loginCodeRaw = Number(row.loginCodeMinutes);
    const loginCodeMinutes = Number.isFinite(loginCodeRaw) && loginCodeRaw >= 1 && loginCodeRaw <= 120
      ? Math.floor(loginCodeRaw) : 15;
    // 绑定平台可多选；没填 platforms 时退回旧的单个 platform 字段
    const platforms = normalizeBridgePlatforms(row.platforms !== undefined ? row.platforms : row.platform);
    if (!platforms) {
      errors.push(`服务器「${id}」的绑定平台只能选 java / bedrock（可以两个都选，写法如 ["java","bedrock"]）`);
      continue;
    }
    const rawKick = String(row.bindKickMessage ?? '').trim();
    const bindKickMessage = ((!rawKick || OLD_DEFAULT_BIND_KICKS.includes(rawKick)) ? DEFAULT_BIND_KICK : rawKick).slice(0, 200);
    const qqCooldownRaw = Number(row.qqCooldownSec);
    const qqCooldownSec = Number.isFinite(qqCooldownRaw) && qqCooldownRaw >= 0 && qqCooldownRaw <= 600
      ? Math.floor(qqCooldownRaw) : 0;
    const keywordRaw = String(row.bindKeyword ?? '').trim() || '绑定';
    if (keywordRaw.length > 12 || /\s/.test(keywordRaw)) {
      errors.push(`服务器「${id}」的绑定关键词要 1~12 个字且不能含空格`);
      continue;
    }
    let wordsOk = true;
    const words = (key: 'qqBlockWords' | 'gameBlockWords', label: string): string[] => {
      const parsed = asWordList(row[key], errors, `服务器「${id}」的${label}`, 50, 30);
      if (parsed === undefined && row[key] !== undefined) {
        // asWordList 出错时会在 errors 里写原因，这里只是告诉调用方这批不合法
        if (errors.some((item) => item.includes(`服务器「${id}」的${label}`))) wordsOk = false;
      }
      return parsed ?? [];
    };
    const qqBlockWords = words('qqBlockWords', 'QQ→游戏屏蔽词');
    const gameBlockWords = words('gameBlockWords', '游戏→QQ屏蔽词');
    if (!wordsOk) continue;
    const tpl = (key: keyof typeof DEFAULT_BRIDGE_TEMPLATES, label: string): string =>
      bridgeTemplate(row[key], DEFAULT_BRIDGE_TEMPLATES[key], errors, `服务器「${id}」的${label}`);
    const mcCommandsEnabled = bool('mcCommandsEnabled', true);
    const mcCommandPrefix = String(row.mcCommandPrefix ?? '').trim() || '!';
    if (mcCommandPrefix.length > 8 || /\s/.test(mcCommandPrefix)) {
      errors.push(`服务器「${id}」的群内指令前缀要 1~8 个字符且不能有空格`);
      continue;
    }
    const publicRaw = row.mcPublicCommands;
    const publicParts = publicRaw === undefined || publicRaw === null
      ? [...DEFAULT_MC_PUBLIC_COMMANDS]
      : (Array.isArray(publicRaw) ? publicRaw.map((v) => String(v ?? '')) : String(publicRaw).split(/[,，、;；\n]+/));
    const mcPublicCommands = [...new Set(publicParts.map((v) => v.trim().replace(/^\//, '').toLowerCase()).filter(Boolean))];
    if (mcPublicCommands.length > 200 || mcPublicCommands.some((v) => v.length > 64)) {
      errors.push(`服务器「${id}」的普通群友可用指令最多 200 个，单个不能超过 64 字符`);
      continue;
    }
    const adminRaw = row.mcAdmins;
    const adminParts = Array.isArray(adminRaw) ? adminRaw.map((v) => String(v ?? '')) : String(adminRaw ?? '').split(/[,，、;；\s]+/);
    const mcAdmins = [...new Set(adminParts.map((v) => v.trim()).filter(Boolean))];
    if (mcAdmins.length > 100 || mcAdmins.some((v) => v.length > 128)) {
      errors.push(`服务器「${id}」的游戏管理员最多 100 个，单个 OpenID 不能超过 128 字符`);
      continue;
    }
    const mcCommands: McCustomCommand[] = [];
    let mcCommandsOk = true;
    const cmdsRaw = Array.isArray(row.mcCommands) ? row.mcCommands : [];
    if (cmdsRaw.length > 100) {
      errors.push(`服务器「${id}」的自定义指令最多 100 条`);
      continue;
    }
    for (const [ci, rawCmd] of cmdsRaw.entries()) {
      if (!rawCmd || typeof rawCmd !== 'object') {
        errors.push(`服务器「${id}」第 ${ci + 1} 条自定义指令格式不对`);
        mcCommandsOk = false;
        break;
      }
      const cm = rawCmd as Record<string, unknown>;
      let cname = String(cm.name ?? '').trim();
      if (cname.startsWith(mcCommandPrefix)) cname = cname.slice(mcCommandPrefix.length).trim();
      const ccommand = String(cm.command ?? '').trim().replace(/^\//, '');
      if (!cname && !ccommand) continue;
      if (!cname || /\s/.test(cname) || cname.length > 24) {
        errors.push(`服务器「${id}」第 ${ci + 1} 条自定义指令的触发词要 1~24 字且不能有空格`);
        mcCommandsOk = false;
        break;
      }
      if (!ccommand || ccommand.length > 200) {
        errors.push(`服务器「${id}」第 ${ci + 1} 条自定义指令的执行指令不能为空，最多 200 字`);
        mcCommandsOk = false;
        break;
      }
      if (mcCommands.some((item) => item.name.toLowerCase() === cname.toLowerCase())) {
        errors.push(`服务器「${id}」自定义指令触发词重复：${cname}`);
        mcCommandsOk = false;
        break;
      }
      mcCommands.push({ name: cname, command: ccommand, permission: cm.permission === 'admin' ? 'admin' : 'all' });
    }
    if (!mcCommandsOk) continue;
    out.push({
      id, name, token, groupOpenid,
      enabled: bool('enabled', true),
      relayGameToQQ: bool('relayGameToQQ', true),
      relayQQToGame: bool('relayQQToGame', true),
      relayJoinLeave: bool('relayJoinLeave', true),
      relayDeath: bool('relayDeath', true),
      allowBind: bool('allowBind', true),
      forceBind: bool('forceBind', false),
      bindKickMessage,
      bindMinutes,
      loginCodeMinutes,
      platforms,
      relayGameFormat: tpl('relayGameFormat', '游戏→QQ模板'),
      relayQQFormat: tpl('relayQQFormat', 'QQ→游戏模板'),
      joinFormat: tpl('joinFormat', '进服播报模板'),
      leaveFormat: tpl('leaveFormat', '退服播报模板'),
      deathFormat: tpl('deathFormat', '死亡播报模板'),
      qqBlockWords,
      gameBlockWords,
      qqCooldownSec,
      bindKeyword: keywordRaw,
      bindSuccessReply: tpl('bindSuccessReply', '绑定成功回复模板'),
      mcCommandsEnabled,
      mcCommandPrefix,
      mcAdmins,
      mcCommands,
      mcPublicCommands,
    });
  }
  return out;
}



