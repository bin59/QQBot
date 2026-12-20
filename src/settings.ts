import type { Config } from './config';
import type { BotDatabase } from './db';
import type { Logger } from './logger';
import { FISH_DAILY_LIMIT, GACHA_COST, GACHA_DAILY_LIMIT } from './features/games';
import { MAX_MUTE_SECONDS, MIN_MUTE_SECONDS } from './features/mute';
import { cloneDefaultChatRules, type ChatRuleSetting } from './features/chatrules';
import { DEFAULT_GUIDE_INTRO, DEFAULT_GUIDE_TITLE } from './fun';
import {
  DEFAULT_WELCOME_GREETING, DEFAULT_WELCOME_IMAGE, DEFAULT_WELCOME_NOTES, DEFAULT_WELCOME_TITLE,
} from './welcome';

/**
 * 网页后台可改的运行参数。
 *
 * 默认值来自 `.env`（闲聊）与 `games.ts`（小游戏），网页上改过的部分存进 `bot_settings`，
 * 启动时用库里的值覆盖默认值；改完立即生效，不用重启，也不用改 .env。
 */

/** 群聊闲聊参数。 */
export interface ChatSettings {
  enabled: boolean;
  nickname: string;
  /** 0~1：群里没人叫它时随机接话的概率。 */
  rate: number;
  cooldownMs: number;
  userCooldownMs: number;
  useAi: boolean;
  systemPrompt: string;
  /** 本地台词规则，网页后台可增删改、启停、排序。 */
  rules: ChatRuleSetting[];
}

/** 大模型接入参数（OpenAI 兼容接口）。 */
export interface AiSettings {
  enabled: boolean;
  baseUrl: string;
  apiKey: string;
  model: string;
  autoReply: boolean;
  maxHistory: number;
  timeoutMs: number;
  systemPrompt: string;
}

/** 小游戏参数。 */
export interface GameSettings {
  gachaCost: number;
  gachaDailyLimit: number;
  fishDailyLimit: number;
}

/** 自动禁言（全局生效，优先于 /防刷 里的按群动作）。 */
export interface RepeatSettings {
  enabled: boolean;
  /** 同一人连发几条完全相同的内容算刷屏（默认 5）。 */
  repeatCount: number;
  /** 命中任意关键词也直接禁言（空数组 = 不启用关键词规则）。 */
  keywords: string[];
  /** 命中后禁言秒数（默认 300 = 5 分钟，QQ 官方上限 30 天）。 */
  muteSeconds: number;
}

/** 词云统计参数：屏蔽词命中（相同或互相包含）的词不进热词榜。 */
export interface WordcloudSettings {
  blocked: string[];
}

/** 服务器信息展示范围：groups 为空 = 所有群都能看；非空 = 只有名单里的群能看。 */
export interface ServerInfoSettings {
  groups: string[];
  /** 后台「服务器 → MCSM 面板」要内嵌的 MCSManager 地址，空串表示不嵌。 */
  mcsmUrl: string;
}

/** 自研群服互通：每个 MC 服务器（EasyBot 插件 2.x 协议）对应一个 QQ 群。 */
export interface McBridgeServerConfig {
  /** 唯一标识，英文/数字/短横线 */
  id: string;
  name: string;
  /** 插件 config.yml 里 service.token（机器人靠它认出是哪台服务器） */
  token: string;
  groupOpenid: string;
  relayGameToQQ: boolean;
  relayQQToGame: boolean;
  relayJoinLeave: boolean;
  relayDeath: boolean;
  allowBind: boolean;
  /** 登录时未绑定就踢出（插件端 service.ignore_error 要设 false 才会生效） */
  forceBind: boolean;
  bindKickMessage: string;
  /** 绑定验证码有效期（分钟） */
  bindMinutes: number;
  platform: 'java' | 'bedrock';
}

export interface McBridgeSettings {
  servers: McBridgeServerConfig[];
}

/** 每日玩法播报：每天到点往选中的群发一条「今日玩法速报」。groups 为空 = 不发给任何群。 */
export interface FunDigestSettings {
  enabled: boolean;
  /** HH:MM（东八区）：到点后的下一次扫描发送，同一天只发一次 */
  time: string;
  /** 要推送的群 OpenID 列表 */
  groups: string[];
}

/** @机器人 欢迎卡的标题与介绍（网页后台可改）。 */
export interface GuideSettings {
  title: string;
  intro: string;
}

/**
 * 新人入群欢迎：有人进群时发一张 Markdown 欢迎卡（标题 + @新人 + 提示 + 配图 + 按钮）。
 * `groups` 为空 = 所有群都发；非空 = 只有名单里的群发。
 */
export interface WelcomeSettings {
  enabled: boolean;
  /** 卡片标题 */
  title: string;
  /** 欢迎语：支持 {at} {name} {group} {time} */
  greeting: string;
  /** 提示行：一行一条，可空 */
  notes: string;
  /** 配图：空 = 不发图；https 外链或 /welcome-card.png 这种本站路径 */
  image: string;
  /** 是否带按钮（菜单 / 今日运势 / 猫咪指南 / 关闭入群提示） */
  buttons: boolean;
  /** 在哪些群生效；空 = 所有群 */
  groups: string[];
}

export interface RuntimeSettings {
  chat: ChatSettings;
  ai: AiSettings;
  games: GameSettings;
  repeat: RepeatSettings;
  wordcloud: WordcloudSettings;
  serverInfo: ServerInfoSettings;
  mcBridge: McBridgeSettings;
  funDigest: FunDigestSettings;
  guide: GuideSettings;
  welcome: WelcomeSettings;
}

export const DEFAULT_FUN_DIGEST_TIME = '12:00';

/** `bot_settings` 里的键：一条 JSON 存全部可调参数，读一次就够。 */
export const SETTINGS_KEY = 'runtime';

export const DEFAULT_REPEAT_SETTINGS: RepeatSettings = {
  enabled: true, repeatCount: 5, keywords: [], muteSeconds: 300,
};

/** 默认屏蔽的口水词：中文按双字切词，这些词几乎永远不是群里真正的热点。 */
export const DEFAULT_WORDCLOUD_BLOCKED: string[] = [
  '我们', '你们', '他们', '咱们', '这个', '那个', '这些', '那些', '什么', '怎么',
  '可以', '可能', '已经', '还是', '就是', '不是', '没有', '一个', '一下', '现在',
  '然后', '因为', '所以', '但是', '如果', '这样', '那样', '时候', '知道', '觉得',
  '哈哈', '嘿嘿', '呵呵', '谢谢', '你好', '欢迎', '大家', '一起', '自己', '这里',
  'the', 'and', 'for', 'with', 'you', 'are',
];

export function defaultGameSettings(): GameSettings {
  return { gachaCost: GACHA_COST, gachaDailyLimit: GACHA_DAILY_LIMIT, fishDailyLimit: FISH_DAILY_LIMIT };
}

/** 从 .env 推导的默认值（每次返回新对象，调用方随便改）。 */
export function defaultSettings(config: Config): RuntimeSettings {
  return {
    chat: { ...config.chat, rules: cloneDefaultChatRules() },
    ai: { ...config.ai },
    games: defaultGameSettings(),
    repeat: { ...DEFAULT_REPEAT_SETTINGS },
    wordcloud: { blocked: [...DEFAULT_WORDCLOUD_BLOCKED] },
    serverInfo: { groups: [], mcsmUrl: '' },
    mcBridge: { servers: [] },
    funDigest: { enabled: false, time: DEFAULT_FUN_DIGEST_TIME, groups: [] },
    guide: { title: DEFAULT_GUIDE_TITLE, intro: DEFAULT_GUIDE_INTRO },
    welcome: {
      enabled: true,
      title: DEFAULT_WELCOME_TITLE,
      greeting: DEFAULT_WELCOME_GREETING,
      notes: DEFAULT_WELCOME_NOTES,
      image: DEFAULT_WELCOME_IMAGE,
      buttons: true,
      groups: [],
    },
  };
}

/** API Key 只回显掩码，明文永远不出后端。 */
export function maskApiKey(key: string): string {
  const text = key.trim();
  if (!text) return '';
  return text.length <= 8 ? '****' : `${text.slice(0, 3)}****${text.slice(-4)}`;
}

function asBool(value: unknown, label: string, errors: string[]): boolean | undefined {
  if (value === undefined || value === null || value === '') return undefined;
  if (typeof value === 'boolean') return value;
  if (value === 1 || value === 0) return value === 1;
  const text = String(value).trim().toLowerCase();
  if (['true', '1', 'on', 'yes', '开', '开启'].includes(text)) return true;
  if (['false', '0', 'off', 'no', '关', '关闭'].includes(text)) return false;
  errors.push(`${label}只能填开启或关闭`);
  return undefined;
}

function asNumber(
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
function asWordList(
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

const asKeywordList = (value: unknown, errors: string[]): string[] | undefined =>
  asWordList(value, errors, '触发关键词');

/** 本地台词规则：按顺序匹配，正则要能编译，回复至少一条。 */
function asChatRules(value: unknown, errors: string[]): ChatRuleSetting[] | undefined {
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

const DEFAULT_BIND_KICK = '请先在 QQ 群绑定账号后再进服：游戏内输入 /easybot bind';

function asMcBridgeServers(value: unknown, errors: string[]): McBridgeServerConfig[] | undefined {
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
    const platform = String(row.platform ?? '').toLowerCase() === 'bedrock' ? 'bedrock' : 'java';
    const bindKickMessage = (String(row.bindKickMessage ?? '').trim() || DEFAULT_BIND_KICK).slice(0, 200);
    out.push({
      id, name, token, groupOpenid,
      relayGameToQQ: bool('relayGameToQQ', true),
      relayQQToGame: bool('relayQQToGame', true),
      relayJoinLeave: bool('relayJoinLeave', true),
      relayDeath: bool('relayDeath', true),
      allowBind: bool('allowBind', true),
      forceBind: bool('forceBind', false),
      bindKickMessage,
      bindMinutes,
      platform,
    });
  }
  return out;
}

/**
 * 把网页提交的片段合并到当前值上。
 * 只认已知字段，非法值收集成错误列表整批拒绝（不会写一半）。
 */
export function applySettingsPatch(
  current: RuntimeSettings,
  patch: unknown,
): { value: RuntimeSettings; errors: string[] } {
  const errors: string[] = [];
  const next: RuntimeSettings = {
    chat: { ...current.chat },
    ai: { ...current.ai },
    games: { ...current.games },
    repeat: { ...DEFAULT_REPEAT_SETTINGS, ...current.repeat },
    wordcloud: { blocked: [...(current.wordcloud?.blocked ?? DEFAULT_WORDCLOUD_BLOCKED)] },
    serverInfo: {
      groups: [...(current.serverInfo?.groups ?? [])],
      mcsmUrl: current.serverInfo?.mcsmUrl ?? '',
    },
    mcBridge: { servers: (current.mcBridge?.servers ?? []).map((item) => ({ ...item })) },
    funDigest: {
      enabled: current.funDigest?.enabled === true,
      time: current.funDigest?.time || DEFAULT_FUN_DIGEST_TIME,
      groups: [...(current.funDigest?.groups ?? [])],
    },
    guide: {
      title: current.guide?.title || DEFAULT_GUIDE_TITLE,
      intro: current.guide?.intro || DEFAULT_GUIDE_INTRO,
    },
    welcome: {
      enabled: current.welcome?.enabled !== false,
      title: current.welcome?.title ?? DEFAULT_WELCOME_TITLE,
      greeting: current.welcome?.greeting ?? DEFAULT_WELCOME_GREETING,
      notes: current.welcome?.notes ?? DEFAULT_WELCOME_NOTES,
      image: current.welcome?.image ?? DEFAULT_WELCOME_IMAGE,
      buttons: current.welcome?.buttons !== false,
      groups: [...(current.welcome?.groups ?? [])],
    },
  };
  if (patch === null || typeof patch !== 'object' || Array.isArray(patch)) {
    return { value: next, errors: ['请求体需要是对象'] };
  }
  const body = patch as Record<string, unknown>;
  const chat = body.chat && typeof body.chat === 'object' ? body.chat as Record<string, unknown> : {};
  const ai = body.ai && typeof body.ai === 'object' ? body.ai as Record<string, unknown> : {};
  const games = body.games && typeof body.games === 'object' ? body.games as Record<string, unknown> : {};
  const repeat = body.repeat && typeof body.repeat === 'object' ? body.repeat as Record<string, unknown> : {};
  const wordcloud = body.wordcloud && typeof body.wordcloud === 'object' ? body.wordcloud as Record<string, unknown> : {};
  const serverInfo = body.serverInfo && typeof body.serverInfo === 'object' ? body.serverInfo as Record<string, unknown> : {};
  const mcBridge = body.mcBridge && typeof body.mcBridge === 'object' ? body.mcBridge as Record<string, unknown> : {};
  const funDigest = body.funDigest && typeof body.funDigest === 'object' ? body.funDigest as Record<string, unknown> : {};
  const guide = body.guide && typeof body.guide === 'object' ? body.guide as Record<string, unknown> : {};
  const welcome = body.welcome && typeof body.welcome === 'object' ? body.welcome as Record<string, unknown> : {};

  const enabled = asBool(chat.enabled, '接话开关', errors);
  if (enabled !== undefined) next.chat.enabled = enabled;
  const useAi = asBool(chat.useAi, '大模型开关', errors);
  if (useAi !== undefined) next.chat.useAi = useAi;

  if (chat.nickname !== undefined) {
    const nickname = String(chat.nickname).trim();
    if (!nickname) errors.push('机器人名字不能为空');
    else if (nickname.length > 20) errors.push('机器人名字最多 20 个字');
    else next.chat.nickname = nickname;
  }

  const rate = asNumber(chat.rate, '随机接话概率', 0, 1, errors, false);
  if (rate !== undefined) next.chat.rate = rate;

  const cooldownMs = asNumber(chat.cooldownMs, '同群冷却', 0, 3_600_000, errors);
  if (cooldownMs !== undefined) next.chat.cooldownMs = cooldownMs;

  const userCooldownMs = asNumber(chat.userCooldownMs, '同人冷却', 0, 3_600_000, errors);
  if (userCooldownMs !== undefined) next.chat.userCooldownMs = userCooldownMs;

  if (chat.systemPrompt !== undefined) {
    const prompt = String(chat.systemPrompt).trim();
    if (!prompt) errors.push('闲聊人设提示词不能为空');
    else if (prompt.length > 800) errors.push('闲聊人设提示词最多 800 字');
    else next.chat.systemPrompt = prompt;
  }

  if (chat.rules !== undefined) {
    const rules = asChatRules(chat.rules, errors);
    if (rules !== undefined) next.chat.rules = rules;
  }

  // ---- 大模型接入 ----
  const aiEnabled = asBool(ai.enabled, 'AI 开关', errors);
  if (aiEnabled !== undefined) next.ai.enabled = aiEnabled;
  const aiAutoReply = asBool(ai.autoReply, 'AI 自动回复', errors);
  if (aiAutoReply !== undefined) next.ai.autoReply = aiAutoReply;

  if (ai.baseUrl !== undefined) {
    const baseUrl = String(ai.baseUrl).trim().replace(/\/+$/, '');
    if (!/^https?:\/\/\S+$/i.test(baseUrl)) errors.push('接口地址需要以 http:// 或 https:// 开头');
    else if (baseUrl.length > 300) errors.push('接口地址最多 300 个字符');
    else next.ai.baseUrl = baseUrl;
  }

  if (ai.model !== undefined) {
    const model = String(ai.model).trim();
    if (!model) errors.push('模型名不能为空');
    else if (model.length > 100) errors.push('模型名最多 100 个字符');
    else next.ai.model = model;
  }

  // 密钥只写不改：留空表示保持原值，clearApiKey 才清掉
  const clearKey = asBool(ai.clearApiKey, '清除密钥', errors);
  if (clearKey === true) {
    next.ai.apiKey = '';
  } else if (ai.apiKey !== undefined && String(ai.apiKey).trim() !== '') {
    const key = String(ai.apiKey).trim();
    if (key.length > 200) errors.push('API Key 最多 200 个字符');
    else next.ai.apiKey = key;
  }

  const maxHistory = asNumber(ai.maxHistory, '上下文轮数', 0, 50, errors);
  if (maxHistory !== undefined) next.ai.maxHistory = maxHistory;

  const timeoutMs = asNumber(ai.timeoutMs, 'AI 超时', 1000, 120_000, errors);
  if (timeoutMs !== undefined) next.ai.timeoutMs = timeoutMs;

  if (ai.systemPrompt !== undefined) {
    const prompt = String(ai.systemPrompt).trim();
    if (!prompt) errors.push('AI 系统提示词不能为空');
    else if (prompt.length > 1000) errors.push('AI 系统提示词最多 1000 字');
    else next.ai.systemPrompt = prompt;
  }

  if (next.ai.enabled && !next.ai.apiKey) errors.push('启用大模型前需要先填 API Key');

  const gachaCost = asNumber(games.gachaCost, '抽卡消耗积分', 0, 1000, errors);
  if (gachaCost !== undefined) next.games.gachaCost = gachaCost;

  const gachaDailyLimit = asNumber(games.gachaDailyLimit, '每日抽卡次数', 1, 100, errors);
  if (gachaDailyLimit !== undefined) next.games.gachaDailyLimit = gachaDailyLimit;

  const fishDailyLimit = asNumber(games.fishDailyLimit, '每日钓鱼次数', 1, 100, errors);
  if (fishDailyLimit !== undefined) next.games.fishDailyLimit = fishDailyLimit;

  // ---- 连续重复刷屏 ----
  const repeatEnabled = asBool(repeat.enabled, '连续重复禁言开关', errors);
  if (repeatEnabled !== undefined) next.repeat.enabled = repeatEnabled;
  const repeatCount = asNumber(repeat.repeatCount, '连续重复次数', 2, 50, errors);
  if (repeatCount !== undefined) next.repeat.repeatCount = repeatCount;
  const muteKeywords = asKeywordList(repeat.keywords, errors);
  if (muteKeywords !== undefined) next.repeat.keywords = muteKeywords;
  const repeatMuteSeconds = asNumber(repeat.muteSeconds, '重复禁言秒数', MIN_MUTE_SECONDS, MAX_MUTE_SECONDS, errors);
  if (repeatMuteSeconds !== undefined) next.repeat.muteSeconds = repeatMuteSeconds;

  // ---- 词云屏蔽词 ----
  const blocked = asWordList(wordcloud.blocked, errors, '词云屏蔽词', Infinity, Infinity);
  if (blocked !== undefined) next.wordcloud.blocked = blocked;

  // 展示群名单：只收群 OpenID，空数组恢复「所有群都能看」。
  const showGroups = asWordList(serverInfo.groups, errors, '服务器信息展示群', Infinity);
  if (showGroups !== undefined) next.serverInfo.groups = showGroups;

  // MCSM 面板地址：空串表示不嵌入；只收 http(s) 绝对地址，去掉结尾斜杠。
  if (serverInfo.mcsmUrl !== undefined) {
    const rawUrl = String(serverInfo.mcsmUrl ?? '').trim();
    if (!rawUrl) {
      next.serverInfo.mcsmUrl = '';
    } else if (rawUrl.length > 500 || !/^https?:\/\/[^\s]+$/i.test(rawUrl)) {
      errors.push('MCSM 面板地址需要以 http:// 或 https:// 开头，不能带空格且不超过 500 字');
    } else {
      next.serverInfo.mcsmUrl = rawUrl.replace(/\/+$/, '');
    }
  }

  // ---- 群服互通服务器列表 ----
  if (mcBridge.servers !== undefined) {
    const parsed = asMcBridgeServers(mcBridge.servers, errors);
    if (parsed !== undefined) next.mcBridge.servers = parsed;
  }

  // ---- 每日玩法播报 ----
  const digestEnabled = asBool(funDigest.enabled, '每日玩法播报开关', errors);
  if (digestEnabled !== undefined) next.funDigest.enabled = digestEnabled;
  if (funDigest.time !== undefined) {
    const raw = String(funDigest.time ?? '').trim();
    const match = /^(\d{1,2}):(\d{2})$/.exec(raw);
    const hour = match ? Number(match[1]) : -1;
    const minute = match ? Number(match[2]) : -1;
    if (!match || hour < 0 || hour > 23 || minute < 0 || minute > 59) {
      errors.push('每日玩法播报时间要填 HH:MM（比如 12:00）');
    } else {
      next.funDigest.time = `${String(hour).padStart(2, '0')}:${match[2]}`;
    }
  }
  if (funDigest.groups !== undefined) {
    const digestGroups = asWordList(funDigest.groups, errors, '每日玩法播报推送群', Infinity, 200);
    if (digestGroups !== undefined) next.funDigest.groups = digestGroups;
  }

  // ---- 欢迎卡标题 / 介绍 ----
  if (guide.title !== undefined) {
    const title = String(guide.title ?? '').trim();
    if (!title) errors.push('欢迎卡标题不能为空');
    else if (title.length > 40) errors.push('欢迎卡标题最多 40 个字');
    else next.guide.title = title;
  }
  if (guide.intro !== undefined) {
    const intro = String(guide.intro ?? '').trim();
    if (!intro) errors.push('欢迎卡介绍不能为空');
    else if (intro.length > 300) errors.push('欢迎卡介绍最多 300 个字');
    else next.guide.intro = intro;
  }

  // ---- 新人入群欢迎 ----
  const welcomeEnabled = asBool(welcome.enabled, '新人欢迎开关', errors);
  if (welcomeEnabled !== undefined) next.welcome.enabled = welcomeEnabled;
  const welcomeButtons = asBool(welcome.buttons, '欢迎卡按钮开关', errors);
  if (welcomeButtons !== undefined) next.welcome.buttons = welcomeButtons;

  if (welcome.title !== undefined) {
    const title = String(welcome.title ?? '').trim();
    if (!title) errors.push('欢迎卡标题不能为空');
    else if (title.length > 40) errors.push('欢迎卡标题最多 40 个字');
    else next.welcome.title = title;
  }
  if (welcome.greeting !== undefined) {
    const greeting = String(welcome.greeting ?? '').trim();
    if (!greeting) errors.push('欢迎语不能为空');
    else if (greeting.length > 200) errors.push('欢迎语最多 200 个字');
    else next.welcome.greeting = greeting;
  }
  if (welcome.notes !== undefined) {
    const notes = String(welcome.notes ?? '').trim();
    if (notes.length > 400) errors.push('提示文字最多 400 个字');
    else next.welcome.notes = notes;
  }
  if (welcome.image !== undefined) {
    const image = String(welcome.image ?? '').trim();
    if (!image) next.welcome.image = '';
    else if (image.length > 500) errors.push('配图地址最多 500 个字符');
    else if (/\s/.test(image)) errors.push('配图地址不能带空格');
    else if (!/^https?:\/\//i.test(image) && !image.startsWith('/')) {
      errors.push('配图要填 https:// 开头的链接，或 /welcome-card.png 这种本站路径（空 = 不发图）');
    } else next.welcome.image = image;
  }
  // 开启群名单：只收群 OpenID，空数组 = 所有群
  const welcomeGroups = asWordList(welcome.groups, errors, '新人欢迎开启群', Infinity);
  if (welcomeGroups !== undefined) next.welcome.groups = welcomeGroups;

  return { value: next, errors };
}

/** 本地时间字符串（库里 DATETIME 也是本地时间，格式保持一致）。 */
function localNow(): string {
  const date = new Date();
  const pad = (value: number): string => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ` +
    `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

/** 参数存储：内存里始终有一份当前生效值，写库只是持久化。 */
export class SettingsStore {
  private current: RuntimeSettings;
  private db?: BotDatabase;
  private log?: Logger;
  private updatedAtText = '';

  constructor(private readonly config: Config) {
    this.current = defaultSettings(config);
  }

  get(): RuntimeSettings {
    return this.current;
  }

  get defaults(): RuntimeSettings {
    return defaultSettings(this.config);
  }

  get updatedAt(): string {
    return this.updatedAtText;
  }

  /** 是否接上了能落库的数据库（空实现只能本次运行生效）。 */
  get persisted(): boolean {
    return this.db?.persistent === true;
  }

  get customized(): boolean {
    return JSON.stringify(this.current) !== JSON.stringify(this.defaults);
  }

  /** 启动时读库；读失败或值非法都退回默认值，不能因为一行脏数据起不来。 */
  async load(db: BotDatabase, logger?: Logger): Promise<void> {
    this.db = db;
    this.log = logger;
    try {
      const row = await db.getSetting(SETTINGS_KEY);
      if (!row?.value) return;
      const parsed: unknown = JSON.parse(row.value);
      const { value, errors } = applySettingsPatch(defaultSettings(this.config), parsed);
      if (errors.length > 0) this.log?.warn('网页参数有非法值，已按默认值处理', { errors });
      this.current = value;
      this.updatedAtText = row.updatedAt;
    } catch (error) {
      this.log?.warn('读取网页参数失败，使用 .env 默认值', { error: String(error) });
    }
  }

  /** 合并式更新：只改传上来的字段，其余保持不变。 */
  async update(
    patch: unknown,
    by = '网页后台',
  ): Promise<{ ok: boolean; errors: string[]; value: RuntimeSettings }> {
    const { value, errors } = applySettingsPatch(this.current, patch);
    if (errors.length > 0) return { ok: false, errors, value: this.current };
    this.current = value;
    await this.persist(by);
    return { ok: true, errors: [], value };
  }

  /** 恢复 .env / 代码里的默认值。 */
  async reset(by = '网页后台'): Promise<RuntimeSettings> {
    this.current = defaultSettings(this.config);
    await this.persist(by);
    return this.current;
  }

  private async persist(by: string): Promise<void> {
    this.updatedAtText = localNow();
    const db = this.db;
    if (!this.persisted || !db) return;
    try {
      const saved = await db.saveSetting(SETTINGS_KEY, JSON.stringify(this.current));
      if (saved) this.updatedAtText = saved;
      this.log?.info('运行参数已更新', {
        by,
        chat: `${this.current.chat.enabled ? '开' : '关'} / ${this.current.chat.nickname} / ${Math.round(this.current.chat.rate * 100)}% / 台词 ${this.current.chat.rules.length} 条`,
        ai: `${this.current.ai.enabled ? '开' : '关'} / ${this.current.ai.model} / 密钥${this.current.ai.apiKey ? '已配' : '未配'}`,
        games: `抽卡 ${this.current.games.gachaCost} 分 × ${this.current.games.gachaDailyLimit} 次，钓鱼 ${this.current.games.fishDailyLimit} 次`,
        repeat: `${this.current.repeat.enabled ? '开' : '关'} / 连续 ${this.current.repeat.repeatCount} 次 / 关键词 ${this.current.repeat.keywords.length} 个 / 禁言 ${this.current.repeat.muteSeconds} 秒`,
        wordcloud: `屏蔽词 ${this.current.wordcloud.blocked.length} 个`,
        serverInfo: `展示群 ${this.current.serverInfo.groups.length ? this.current.serverInfo.groups.length + ' 个' : '全部'}${this.current.serverInfo.mcsmUrl ? ' / MCSM 面板已配置' : ''}`,
        mcBridge: `群服互通 ${this.current.mcBridge.servers.length} 个服务器`,
      });
    } catch (error) {
      this.log?.warn('运行参数写库失败，仅本次运行生效', { error: String(error) });
    }
  }
}
