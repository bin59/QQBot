import type { Config } from '../config';

import { FISH_DAILY_LIMIT, GACHA_COST, GACHA_DAILY_LIMIT } from '../features/games';
import { cloneDefaultChatRules, type ChatRuleSetting } from '../features/chatrules';
import { DEFAULT_GUIDE_INTRO, DEFAULT_GUIDE_TITLE } from '../fun';
import { DEFAULT_FLOOD_TIERS, type FloodTier } from '../floodTiers';
import { DEFAULT_POKE_SETTINGS, normalizePokeSettings, type PokeSettings } from '../poke';

import { DEFAULT_WELCOME_GREETING, DEFAULT_WELCOME_IMAGE, DEFAULT_WELCOME_NOTES, DEFAULT_WELCOME_TITLE } from '../welcome';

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
  /** 分段连续刷屏规则：N 分钟内连发至少 M 条 → 禁言 muteSeconds 秒；空数组 = 不启用分段。 */
  floodTiers: FloodTier[];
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
  /** 后台「MC工具与资源 → 全物品查询」要内嵌的云端网页地址，空串表示用内置静态副本。 */
  mcItemsUrl: string;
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

/** 自研群服互通：每个 MC 服务器（MCQQBotBridge 插件 2.x 协议）对应一个 QQ 群。 */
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
  /** 绑定验证码有效期（分钟，游戏内 /qqbot bind 的 6 位码） */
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
  /** 群玩法 → 戳一戳：回应池 / 连戳 / 冷却 / 自定义文案 */
  poke: PokeSettings;
}

export const DEFAULT_FUN_DIGEST_TIME = '12:00';

/** `bot_settings` 里的键：一条 JSON 存全部可调参数，读一次就够。 */
export const SETTINGS_KEY = 'runtime';

export const DEFAULT_REPEAT_SETTINGS: RepeatSettings = {
  enabled: true, repeatCount: 5, keywords: [], muteSeconds: 300,
  floodTiers: DEFAULT_FLOOD_TIERS.map((tier) => ({ ...tier })),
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
    repeat: { ...DEFAULT_REPEAT_SETTINGS, floodTiers: DEFAULT_REPEAT_SETTINGS.floodTiers.map((t) => ({ ...t })) },
    wordcloud: { blocked: [...DEFAULT_WORDCLOUD_BLOCKED] },
    serverInfo: { groups: [], mcsmUrl: '', mcItemsUrl: '' },
    mcBridge: { enabled: true, heartbeatSec: DEFAULT_BRIDGE_HEARTBEAT, servers: [] },
    funDigest: { enabled: false, time: DEFAULT_FUN_DIGEST_TIME, groups: [] },
    guide: { title: DEFAULT_GUIDE_TITLE, intro: DEFAULT_GUIDE_INTRO },
    memberAdmin: { kickPassword: '' },
    poke: normalizePokeSettings(DEFAULT_POKE_SETTINGS),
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


