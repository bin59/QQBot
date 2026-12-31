/**

 * 功能模块清单（单一事实来源）：把命令、HTTP 路由、后台 tab/script、

 * RuntimeSettings 键与数据表聚合到模块维度，便于大型项目持续扩展与架构守门。

 *

 * 新增功能时：在这里加一个模块条目 + 接线 register 函数即可；

 * tests/moduleArchitecture.test.ts 会核对命令 / 路由 / tab / 脚本无遗漏、无重复。

 * 详见 docs/ARCHITECTURE.md 与 docs/ADDING-A-MODULE.md。

 */

import type { Config } from '../config';

import type { Logger } from '../logger';

import type { BotDatabase } from '../db';

import type { QQBot } from '../bot';

import { registerBuiltinCommands } from '../commands';

import { registerPopularFeatures } from '../features/popular';

import { registerMcBindCommands } from '../features/mcbind';

import { registerMarkdownFeatures } from '../features/markdown';

import { registerAiCommands } from '../features/ai';

import { registerModerationCommands } from '../features/moderation';

import { registerMuteCommands } from '../features/mute';

import { registerSchedulerCommands } from '../features/scheduler';

import { registerMorningCommands } from '../features/morning';

import { registerNightCommands } from '../features/night';

import { registerGreetingCommands } from '../features/greeting';

import { registerActivityCommands } from '../features/activity';

import { registerToolCommands } from '../features/tools';

import { registerGameCommands } from '../features/games';

import { registerCardCommands } from '../features/cards';

import { registerServerInfoCommands } from '../features/serverinfo';

import { registerGuildCommands } from '../features/guild';

import { registerGuildWarCommands } from '../features/guildwar';

import { registerFavorCommands } from '../features/favor';

import { registerFunCommands } from '../features/fun';

import { registerFunPushCommands } from '../features/funpush';

import { registerSoupCommands } from '../features/soup';

import { registerLoveCommands } from '../features/love';

import { registerWelcomeCommands } from '../features/welcome';

import { registerPokeCommands } from '../features/poke';

import type { FeatureModule, ModuleContext } from './types';



/** 命令注册函数按来源分组，保证与历史 registerAllCommands 完全等价。 */

const REGISTRARS: Record<string, (ctx: ModuleContext) => void> = {

  builtin: ({ bot }) => registerBuiltinCommands(bot.router),

  popular: ({ bot, db }) => registerPopularFeatures(bot.router, db),

  mcbind: ({ bot, db }) => registerMcBindCommands(bot.router, db),

  markdown: ({ bot, db }) => registerMarkdownFeatures(bot.router, db),

  ai: ({ bot, config, db, logger }) => registerAiCommands(bot.router, config, db, logger),

  moderation: ({ bot, db }) => registerModerationCommands(bot.router, db),

  mute: ({ bot, db }) => registerMuteCommands(bot.router, db),

  scheduler: ({ bot, db }) => registerSchedulerCommands(bot.router, db),

  morning: ({ bot, db }) => registerMorningCommands(bot.router, db),

  night: ({ bot, db }) => registerNightCommands(bot.router, db),

  greeting: ({ bot, db }) => registerGreetingCommands(bot.router, db),

  activity: ({ bot, db }) => registerActivityCommands(bot.router, db),

  tools: ({ bot, config, db }) => registerToolCommands(bot.router, config, db, bot.settings),

  games: ({ bot, db }) => registerGameCommands(bot.router, db),

  cards: ({ bot }) => registerCardCommands(bot.router),

  serverinfo: ({ bot, db }) => registerServerInfoCommands(bot.router, db),

  guild: ({ bot, db }) => registerGuildCommands(bot.router, db),

  guildwar: ({ bot, db }) => registerGuildWarCommands(bot.router, db),

  favor: ({ bot, db }) => registerFavorCommands(bot.router, db),

  fun: ({ bot, db }) => registerFunCommands(bot.router, db),

  funpush: ({ bot, db }) => registerFunPushCommands(bot.router, db),

  soup: ({ bot, db }) => registerSoupCommands(bot.router, db),

  love: ({ bot, db }) => registerLoveCommands(bot.router, db),

  welcome: ({ bot, db }) => registerWelcomeCommands(bot.router, db),

  poke: ({ bot }) => registerPokeCommands(bot.router),

};



export const MODULES: FeatureModule[] = [

  {

    id: "core", title: "核心与后台", group: "core", since: "1.0",

    description: "命令路由、HTTP 服务、运行配置、防刷屏与违监管控、后台外壳",

    scripts: ["web/src/App.vue", "web/src/main.ts", "web/src/api/client.ts", "web/src/composables/useApi.ts", "web/src/stores/groups.ts", "web/src/stores/session.ts", "web/src/stores/status.ts", "web/src/stores/tabs.ts", "web/src/styles/_variables.scss", "web/src/styles/base.scss", "web/src/styles/admin.scss", "web/src/types/api.d.ts", "web/src/types/env.d.ts", "web/src/ui/DataPanel.vue", "web/src/ui/DataPicker.vue", "web/src/ui/LoginMask.vue", "web/src/ui/MsgBubble.vue", "web/src/ui/PagerBar.vue", "web/src/ui/StatCard.vue", "web/src/ui/UDialog.vue", "web/src/ui/pager.ts", "web/src/utils/format.ts", "web/src/utils/hmac.ts", "web/src/utils/media.ts", "web/src/utils/message.ts", "web/src/utils/table.ts", "web/src/views/ModuleCenter.vue", "web/src/views/MsgConvCard.vue", "web/src/views/TabOverview.vue", "web/src/views/TabCommands.vue", "web/src/views/TabCustom.vue", "web/src/views/TabRules.vue", "web/src/views/TabCountdown.vue", "web/src/views/TabDatareset.vue", "web/src/views/TabLogs.vue", "web/src/views/TabEvents.vue", "web/src/views/TabMessages.vue", "web/src/views/TabSettings.vue", "web/src/views/TabRuntime.vue"],

    commands: ["help", "search", "fix", "config", "menu", "ping", "id", "echo", "md", "status", "say", "发图", "发视频", "发媒体", "发语音", "发文件", "引用", "撤回", "撤回列表", "按钮", "按钮自检", "卡片", "md模板", "防刷", "黑名单", "违规记录", "群信息", "群公告", "我的资料", "头像", "入群申请", "审批", "群成员", "禁言", "解禁", "禁言列表", "禁言记录", "天气", "翻译", "搜索", "群报", "词云", "词云屏蔽", "解析"],

    apiPatterns: ["/health", "/", "/index.html", "/favicon.ico", "/admin.css", "/app/*", "/js/*.js", "/status", "/api/modules", "/api/overview", "/api/settings", "/api/settings/*", "/api/commands", "/api/command", "/api/custom-commands", "/api/custom-commands/*", "/api/logs", "/api/data", "/api/data/*", "/api/messages*", "/api/events", "/api/usage", "/api/mutes", "/api/mutes/*"],

    tabs: ["tab-overview", "tab-commands", "tab-custom", "tab-rules", "tab-countdown", "tab-datareset", "tab-logs", "tab-events", "tab-messages", "tab-settings", "tab-runtime", "tab-vue-modules"],

    vuePages: ["vue-modules"],

    settingsKeys: ["chat", "wordcloud", "guide", "memberAdmin", "floodTiers"],

    tables: ["settings", "meta", "logs", "messages", "events", "countdowns", "custom_commands", "mutes", "mod_settings", "mod_violations", "command_usage"],

    register: (ctx) => { REGISTRARS["builtin"](ctx); REGISTRARS["markdown"](ctx); REGISTRARS["moderation"](ctx); REGISTRARS["mute"](ctx); REGISTRARS["tools"](ctx); REGISTRARS["cards"](ctx); },

  },

  {

    id: "ai", title: "AI 对话", group: "chat", since: "2.0",

    description: "OpenAI 兼容接口接入、群聊自动回复与 AI 调用流水",

    commands: ["ai", "ai清空"],

    apiPatterns: ["/api/ai*"],

    tabs: ["tab-ai"],

    scripts: ["web/src/views/TabAi.vue"],

    settingsKeys: ["ai"],

    tables: ["ai_sessions", "ai_logs"],

    register: (ctx) => { REGISTRARS["ai"](ctx); },

  },

  {

    id: "send", title: "发消息与自定义文字", group: "chat", since: "1.0",

    description: "群聊/私聊发消息、自定义文字（彩字 PNG 与官方 Markdown）、语音与富媒体",

    commands: [],

    apiPatterns: ["/api/send/targets", "/api/send/target/*", "/send"],

    tabs: ["tab-send"],

    scripts: ["web/src/views/TabSend.vue", "web/src/utils/qqmd.ts"],

    settingsKeys: [],

    tables: ["send_targets"],

    register: (ctx) => { ; },

  },

  {

    id: "members", title: "群友档案与成员对账", group: "admin", since: "1.0",

    description: "群友档案、官方名单同步、Q群导入对账、一键修复与批量管理",

    commands: [],

    apiPatterns: ["/api/members*", "/api/member/*", "/api/groups*", "/api/users/info"],

    tabs: ["tab-members"],

    scripts: ["web/src/views/TabMembers.vue"],

    settingsKeys: ["serverInfo"],

    tables: ["members", "member_names", "member_groups", "member_profiles", "groups", "group_config"],

    register: (ctx) => { ; },

  },

  {

    id: "gallery", title: "图库与媒体", group: "media", since: "1.0",

    description: "图片/视频/语音/文件图库、官方素材 qqbot-media://、早晚安配图轮转",

    commands: ["早安", "早安开", "早安关", "早安图", "晚安", "晚安开", "晚安关", "图库"],

    apiPatterns: ["/greetings/*", "/msg-media/*", "/api/greeting*"],

    tabs: ["tab-gallery"],

    scripts: ["web/src/views/TabGallery.vue"],

    settingsKeys: ["media_base"],

    tables: ["greeting_images"],

    register: (ctx) => { REGISTRARS["morning"](ctx); REGISTRARS["night"](ctx); REGISTRARS["greeting"](ctx); },

  },

  {

    id: "activity", title: "活动与报名", group: "play", since: "1.0",

    description: "活动发起、多选报名选项、签到统计、提醒计划与模板",

    commands: ["活动", "活动发起", "报名", "退报名", "名单", "活动签到", "活动统计", "活动通知", "活动提醒", "活动改", "活动结束", "活动取消", "活动模板", "活动模板用", "活动模板存", "活动模板删"],

    apiPatterns: ["/api/activit*"],

    tabs: ["tab-activity"],

    scripts: ["web/src/views/TabActivity.vue"],

    settingsKeys: [],

    tables: ["activities", "activity_signups", "activity_templates"],

    register: (ctx) => { REGISTRARS["activity"](ctx); },

  },

  {

    id: "schedule", title: "定时任务与提醒", group: "admin", since: "1.0",

    description: "提醒/每天/每隔/订阅与活动提醒的统一调度",

    commands: ["提醒", "每天", "每分", "任务列表", "任务删", "订阅", "订阅列表", "订阅删"],

    apiPatterns: ["/api/schedule*"],

    tabs: ["tab-schedule"],

    scripts: ["web/src/views/TabSchedule.vue"],

    settingsKeys: [],

    tables: ["schedules"],

    register: (ctx) => { REGISTRARS["scheduler"](ctx); },

  },

  {

    id: "welcome", title: "欢迎卡与入群欢迎", group: "chat", since: "2.5",

    description: "@机器人欢迎卡与新人入群欢迎卡（配图与按钮）",

    commands: ["入群欢迎"],

    apiPatterns: ["/api/welcome*"],

    tabs: ["tab-welcome"],

    scripts: ["web/src/views/TabWelcome.vue"],

    settingsKeys: ["welcome", "funDigest"],

    tables: [],

    register: (ctx) => { REGISTRARS["welcome"](ctx); },

  },

  {

    id: "play", title: "趣味玩法与社交", group: "play", since: "1.0",

    description: "签到积分、抽卡钓鱼、赛马转盘、好感度、成就、心动物语等玩法",

    commands: ["签到", "积分榜", "我的积分", "倒计时", "骰子", "猜拳", "硬币", "抽签", "运势", "随机数", "一言", "钓鱼", "抽卡", "成语", "真心话", "我的战绩", "周报", "成就", "赛马", "押注", "转盘", "数字炸弹", "投票", "宠物", "喂宠物", "结缘", "塔罗", "玩法", "玩法播报", "好感度", "送好感", "好感榜", "心动物语"],

    apiPatterns: ["/api/gacha*", "/api/favor*", "/api/fortune*", "/api/minigames*", "/api/fun/*"],

    tabs: ["tab-gacha", "tab-favor", "tab-minigames", "tab-usage"],

    scripts: ["web/src/views/TabGacha.vue", "web/src/views/TabFavor.vue", "web/src/views/TabMinigames.vue", "web/src/views/TabUsage.vue"],

    settingsKeys: ["games", "repeat", "poke"],

    tables: ["checkins", "game_stats", "gacha_logs", "favor_bot", "favor_pairs", "favor_logs", "achievements", "race_bets", "wheel_logs", "bombs", "votes", "vote_ballots", "pets", "bonds", "love_saves"],

    register: (ctx) => { REGISTRARS["popular"](ctx); REGISTRARS["games"](ctx); REGISTRARS["fun"](ctx); REGISTRARS["funpush"](ctx); REGISTRARS["favor"](ctx); REGISTRARS["love"](ctx); },

  },

  {

    id: "soup", title: "海龟汤", group: "play", since: "2.57",

    description: "2.1 万道海龟汤题库、AI 裁判与对局/屏蔽管理",

    commands: ["海龟汤"],

    apiPatterns: ["/api/soup*"],

    tabs: [],

    scripts: [],

    settingsKeys: ["soup"],

    tables: ["soup_games"],

    register: (ctx) => { REGISTRARS["soup"](ctx); },

  },

  {

    id: "poke", title: "戳一戳互动", group: "play", since: "2.85.21",

    description: "官方 nudge 自动回应、334+20 条回应池与连戳彩蛋",

    commands: ["戳一戳"],

    apiPatterns: ["/api/poke*"],

    tabs: [],

    scripts: [],

    settingsKeys: ["poke"],

    tables: [],

    register: (ctx) => { REGISTRARS["poke"](ctx); },

  },

  {

    id: "server", title: "服务器与 MC 生态", group: "server", since: "1.0",

    description: "MC 绑定、群服互通、南瓜币兑换、公会战、资源导航与 MCSM",

    commands: ["绑定", "解绑", "我的绑定", "绑定列表", "名额", "代绑", "强制解绑", "南瓜币", "在线榜", "阵亡榜", "击杀榜", "玩家", "我的南瓜币", "玩家列表", "在线", "服务器", "公会", "公会菜单", "公会战", "公会战菜单"],

    apiPatterns: ["/api/server*", "/api/mcbridge*", "/api/mc/*", "/api/bj/*", "/api/guild*", "/api/mcres*", "/api/pumpkin*", "/cards/*", "/skins/*", "/uploads/*", "/bj-portal/*", "/mc-items/*", "/mcres-icons/*", "/bot-card.png", "/welcome-card.png"],

    tabs: ["tab-server", "tab-mcres", "tab-mcitems"],

    scripts: ["web/src/views/TabServer.vue", "web/src/views/TabMcres.vue", "web/src/views/TabMcitems.vue", "web/src/views/server/SvBridge.vue", "web/src/views/server/SvCommands.vue", "web/src/views/server/SvExchange.vue", "web/src/views/server/SvGroups.vue", "web/src/views/server/SvGuild.vue", "web/src/views/server/SvMcbind.vue", "web/src/views/server/SvMcsm.vue", "web/src/views/server/SvOverview.vue", "web/src/views/server/SvPlayers.vue", "web/src/views/server/SvRanks.vue", "web/src/views/server/format.ts"],

    settingsKeys: ["mcBridge", "serverInfo", "pumpkin"],

    tables: ["mc_bindings", "mc_players", "mc_quota", "guilds", "guild_members", "guild_requests", "guild_announcements", "guild_wars", "mc_resources", "pumpkin_exchanges", "feeds"],

    register: (ctx) => { REGISTRARS["mcbind"](ctx); REGISTRARS["serverinfo"](ctx); REGISTRARS["guild"](ctx); REGISTRARS["guildwar"](ctx); },

  },

];



