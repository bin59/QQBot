import type { Config } from './config';
import type { BotDatabase } from './db';
import type { Logger } from './logger';
import { FISH_DAILY_LIMIT, GACHA_COST, GACHA_DAILY_LIMIT } from './features/games';
import { MAX_MUTE_SECONDS, MIN_MUTE_SECONDS } from './features/mute';
import { cloneDefaultChatRules, type ChatRuleSetting } from './features/chatrules';
import { DEFAULT_GUIDE_INTRO, DEFAULT_GUIDE_TITLE } from './fun';
import { parseSoupBlockInput } from './soup';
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

/** 群服互通模板默认值：`{server}` `{player}` `{message}` 等占位符在发消息时替换。 */
export const DEFAULT_BRIDGE_TEMPLATES = {
  /** QQ 群 → 游戏内聊天：{server} {name} {content} */
  relayQQFormat: '[QQ] {name}：{content}',
  /** 游戏聊天 → QQ 群：{server} {player} {message} */
  relayGameFormat: '【{server}】{player}：{message}',
  /** 进服播报 → QQ 群：{server} {player} */
  joinFormat: '【{server}】{player} 加入了服务器',
  /** 退服播报 → QQ 群：{server} {player} */
  leaveFormat: '【{server}】{player} 离开了服务器',
  /** 死亡播报 → QQ 群：{server} {player} {killer} {message} */
  deathFormat: '【{server}】{message}',
  /** 群里绑定成功的回复：{server} {player} {member} {platform} {uuid} {uuidNote} */
  bindSuccessReply: '绑定成功：【{server}】{platform} 角色「{player}」{uuidNote} 已绑定到 {member}。',
} as const;

/** 群服互通默认心跳间隔（秒）：写进握手 Hello 的 interval，也用于判断插件是否掉线。 */
export const DEFAULT_BRIDGE_HEARTBEAT = 120;

/** 普通群友默认可直接使用的 MC 指令（原版所有人都有权限的只读指令）。 */
export const DEFAULT_MC_PUBLIC_COMMANDS = ['list', 'help'];

/** 群内自定义 MC 指令：群里发 `<前缀><触发词>` 时执行 command。 */
export interface McCustomCommand {
  /** 触发词（不带前缀，如「在线」「tps」），1~24 字、不能带空格 */
  name: string;
  /** 实际执行的 MC 指令（不带开头 /，可用 {args} 占位剩余参数） */
  command: string;
  /** 权限：all = 所有群友都能用；admin = 仅游戏管理员 */
  permission: 'all' | 'admin';
}

/** 自研群服互通：每个 MC 服务器（EasyBot 插件 2.x 协议）对应一个 QQ 群。 */
export interface McBridgeServerConfig {
  /** 唯一标识，英文/数字/短横线 */
  id: string;
  name: string;
  /** 插件 config.yml 里 service.token（机器人靠它认出是哪台服务器） */
  token: string;
  groupOpenid: string;
  /** 这台服务器是否启用：关掉后插件连不上（会被拒绝），也不转发任何消息 */
  enabled: boolean;
  relayGameToQQ: boolean;
  relayQQToGame: boolean;
  relayJoinLeave: boolean;
  relayDeath: boolean;
  allowBind: boolean;
  /** 登录时未绑定就踢出（插件端 service.ignore_error 要设 false 才会生效） */
  forceBind: boolean;
  bindKickMessage: string;
  /** 绑定验证码有效期（分钟，游戏内 /easybot bind 的 6 位码） */
  bindMinutes: number;
  /** 数字绑定码有效期（分钟，踢出提示里的 4 位码；默认 15） */
  loginCodeMinutes: number;
  /**
   * 绑定平台（可多选）：这台服务器的玩家会记到哪些平台的绑定里。
   * Java 基岩互通服（Geyser）两个都勾；绑定时会自动认平台（名字带 `.` 开头 → 基岩，其余 Java）。
   */
  platforms: Array<'java' | 'bedrock'>;
  /** 游戏聊天 → QQ 群 的文案模板（{server} {player} {message}） */
  relayGameFormat: string;
  /** QQ 群 → 游戏内聊天 的文案模板（{server} {name} {content}） */
  relayQQFormat: string;
  /** 进服 / 退服 / 死亡播报模板（{server} {player} {killer} {message}） */
  joinFormat: string;
  leaveFormat: string;
  deathFormat: string;
  /** QQ→游戏 屏蔽词：群消息包含任意一个就不转进游戏 */
  qqBlockWords: string[];
  /** 游戏→QQ 屏蔽词：游戏消息包含任意一个就不转发到群 */
  gameBlockWords: string[];
  /** 同一 QQ 用户连续发言转进游戏的最小间隔（秒，0 = 不限） */
  qqCooldownSec: number;
  /** 群里绑定指令的关键词（默认「绑定」，例如改成「绑定角色」） */
  bindKeyword: string;
  /** 群里绑定成功的回复模板（{server} {player} {member} {platform} {uuid} {uuidNote}） */
  bindSuccessReply: string;
  /** 允许群里发 MC 指令（前缀 + 指令） */
  mcCommandsEnabled: boolean;
  /** 群内 MC 指令前缀（默认 !，1~8 个字符、不能带空格） */
  mcCommandPrefix: string;
  /** 游戏管理员 OpenID：群里可执行任意 MC 指令 */
  mcAdmins: string[];
  /** 自定义 MC 指令（普通群友只能用 permission=all 的） */
  mcCommands: McCustomCommand[];
  /** 普通群友可直接发的 MC 指令白名单（默认 list、help；首词命中即放行，权限仍由 MC 服务器自己校验） */
  mcPublicCommands: string[];
}

export interface McBridgeSettings {
  /** 群服互通总开关：关掉后插件一律连不上，也不转发（网页「服务器 → 群服互通」可改） */
  enabled: boolean;
  /** 心跳间隔（秒，10~600）：写进 Hello 的 interval */
  heartbeatSec: number;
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

/** 海龟汤（情境推理）：内置约 1.8 万条开源题库，每局一题、可无限换题。 */
export interface SoupSettings {
  enabled: boolean;
  /** 用大模型当裁判（回答 是/不是/无关，并判定猜测对错）；关掉就只能看提示 / 揭底 */
  aiJudge: boolean;
  /** 每局最多提问次数（0 = 不限） */
  maxQuestions: number;
  /** 每局最多提示次数 */
  maxHints: number;
  /** 猜中奖励积分（0 = 不奖励） */
  rewardPoints: number;
  /** 同一会话两次提问之间至少要隔多少秒 */
  cooldownSec: number;
  /** 屏蔽 / 下架题号：这些题不会再被抽到（1 起的题库题号，升序去重） */
  blocked: number[];
}

/** 群友档案 · 批量管理（后台「群友档案 → 批量踢出」）。 */
export interface MemberAdminSettings {
  /** 踢人确认密码：设了就必填；空 = 只需手动输入「确认踢出」 */
  kickPassword: string;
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
  soup: SoupSettings;
  memberAdmin: MemberAdminSettings;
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
    mcBridge: { enabled: true, heartbeatSec: DEFAULT_BRIDGE_HEARTBEAT, servers: [] },
    funDigest: { enabled: false, time: DEFAULT_FUN_DIGEST_TIME, groups: [] },
    guide: { title: DEFAULT_GUIDE_TITLE, intro: DEFAULT_GUIDE_INTRO },
    memberAdmin: { kickPassword: '' },
    soup: {
      enabled: true,
      aiJudge: true,
      maxQuestions: 30,
      maxHints: 3,
      rewardPoints: 15,
      cooldownSec: 3,
      blocked: [],
    },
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
    mcBridge: {
      enabled: current.mcBridge?.enabled !== false,
      heartbeatSec: current.mcBridge?.heartbeatSec ?? DEFAULT_BRIDGE_HEARTBEAT,
      servers: (current.mcBridge?.servers ?? []).map((item) => ({ ...item })),
    },
    funDigest: {
      enabled: current.funDigest?.enabled === true,
      time: current.funDigest?.time || DEFAULT_FUN_DIGEST_TIME,
      groups: [...(current.funDigest?.groups ?? [])],
    },
    guide: {
      title: current.guide?.title || DEFAULT_GUIDE_TITLE,
      intro: current.guide?.intro || DEFAULT_GUIDE_INTRO,
    },
    memberAdmin: { kickPassword: current.memberAdmin?.kickPassword ?? '' },
    soup: {
      enabled: current.soup?.enabled !== false,
      aiJudge: current.soup?.aiJudge !== false,
      maxQuestions: current.soup?.maxQuestions ?? 30,
      maxHints: current.soup?.maxHints ?? 3,
      rewardPoints: current.soup?.rewardPoints ?? 15,
      cooldownSec: current.soup?.cooldownSec ?? 3,
      blocked: [...(current.soup?.blocked ?? [])],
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
  const soup = body.soup && typeof body.soup === 'object' ? body.soup as Record<string, unknown> : {};
  const welcome = body.welcome && typeof body.welcome === 'object' ? body.welcome as Record<string, unknown> : {};
  const memberAdmin = body.memberAdmin && typeof body.memberAdmin === 'object' ? body.memberAdmin as Record<string, unknown> : {};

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

  // ---- 群服互通：总开关 + 心跳间隔 + 服务器列表 ----
  const bridgeEnabled = asBool(mcBridge.enabled, '群服互通总开关', errors);
  if (bridgeEnabled !== undefined) next.mcBridge.enabled = bridgeEnabled;
  if (mcBridge.heartbeatSec !== undefined) {
    const value = asNumber(mcBridge.heartbeatSec, '群服互通心跳间隔（秒）', 10, 600, errors);
    if (value !== undefined) next.mcBridge.heartbeatSec = value;
  }
  if (mcBridge.servers !== undefined) {
    const parsed = asMcBridgeServers(mcBridge.servers, errors);
    if (parsed !== undefined) next.mcBridge.servers = parsed;
    else if (errors.length === 0) next.mcBridge.servers = [];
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

  // ---- 海龟汤 ----
  const soupEnabled = asBool(soup.enabled, '海龟汤开关', errors);
  if (soupEnabled !== undefined) next.soup.enabled = soupEnabled;
  const soupAiJudge = asBool(soup.aiJudge, '海龟汤 AI 裁判开关', errors);
  if (soupAiJudge !== undefined) next.soup.aiJudge = soupAiJudge;
  if (soup.maxQuestions !== undefined) {
    const value = asNumber(soup.maxQuestions, '每局提问上限', 0, 200, errors);
    if (value !== undefined) next.soup.maxQuestions = value;
  }
  if (soup.maxHints !== undefined) {
    const value = asNumber(soup.maxHints, '每局提示上限', 0, 10, errors);
    if (value !== undefined) next.soup.maxHints = value;
  }
  if (soup.rewardPoints !== undefined) {
    const value = asNumber(soup.rewardPoints, '猜中奖励积分', 0, 1000, errors);
    if (value !== undefined) next.soup.rewardPoints = value;
  }
  if (soup.cooldownSec !== undefined) {
    const value = asNumber(soup.cooldownSec, '两次提问间隔（秒）', 0, 600, errors);
    if (value !== undefined) next.soup.cooldownSec = value;
  }
  if (soup.blocked !== undefined) {
    // 屏蔽 / 下架题号：接受数组或「12, 20-30」这种文字，越界 / 看不懂就整批拒绝
    const parsed = parseSoupBlockInput(soup.blocked);
    for (const message of parsed.errors) errors.push(message);
    if (!parsed.errors.length) next.soup.blocked = parsed.ids;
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

  // ---- 群友档案 · 批量管理 ----
  if (memberAdmin.kickPassword !== undefined) {
    const password = String(memberAdmin.kickPassword ?? '').trim();
    if (password.length > 50) errors.push('踢人确认密码最多 50 个字');
    else next.memberAdmin.kickPassword = password;
  }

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
