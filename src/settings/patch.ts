import { MAX_MUTE_SECONDS, MIN_MUTE_SECONDS } from '../features/mute';
import { DEFAULT_GUIDE_INTRO, DEFAULT_GUIDE_TITLE } from '../fun';
import { parseSoupBlockInput } from '../soup';
import { DEFAULT_WELCOME_GREETING, DEFAULT_WELCOME_IMAGE, DEFAULT_WELCOME_NOTES, DEFAULT_WELCOME_TITLE } from '../welcome';
import { DEFAULT_POKE_SETTINGS, normalizePokeSettings, type PokeCategory } from '../poke';
import { normalizeFloodTiers } from '../floodTiers';
import { DEFAULT_BRIDGE_HEARTBEAT, DEFAULT_FUN_DIGEST_TIME, DEFAULT_REPEAT_SETTINGS, DEFAULT_WORDCLOUD_BLOCKED } from './types';
import type { RuntimeSettings } from './types';
import { asBool, asChatRules, asKeywordList, asMcBridgeServers, asNumber, asWordList } from './validators';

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
    repeat: { ...DEFAULT_REPEAT_SETTINGS, ...current.repeat, floodTiers: [...(current.repeat?.floodTiers ?? [])] },
    wordcloud: { blocked: [...(current.wordcloud?.blocked ?? DEFAULT_WORDCLOUD_BLOCKED)] },
    serverInfo: {
      groups: [...(current.serverInfo?.groups ?? [])],
      mcsmUrl: current.serverInfo?.mcsmUrl ?? '',
      mcItemsUrl: current.serverInfo?.mcItemsUrl ?? '',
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
    poke: normalizePokeSettings(current.poke ?? DEFAULT_POKE_SETTINGS),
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
  const poke = body.poke && typeof body.poke === 'object' ? body.poke as Record<string, unknown> : {};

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
  if (repeat.floodTiers !== undefined) {
    const parsed = normalizeFloodTiers(repeat.floodTiers, next.repeat.muteSeconds);
    for (const message of parsed.errors) errors.push(message);
    if (!parsed.errors.length) next.repeat.floodTiers = parsed.tiers;
  }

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

  // 全物品查询嵌入地址：空串表示使用数据服内置静态副本 /mc-items/index.html?embed=1
  if (serverInfo.mcItemsUrl !== undefined) {
    const rawUrl = String(serverInfo.mcItemsUrl ?? '').trim();
    if (!rawUrl) {
      next.serverInfo.mcItemsUrl = '';
    } else if (rawUrl.startsWith('/mc-items/')) {
      next.serverInfo.mcItemsUrl = rawUrl;
    } else if (rawUrl.length > 500 || !/^https?:\/\/[^\s]+$/i.test(rawUrl)) {
      errors.push('全物品查询地址需要以 http://、https:// 或 /mc-items/ 开头，不能带空格且不超过 500 字');
    } else {
      next.serverInfo.mcItemsUrl = rawUrl.replace(/\/+$/, '');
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

  // ---- 群玩法 · 戳一戳 ----
  const pokeEnabled = asBool(poke.enabled, '戳一戳开关', errors);
  if (pokeEnabled !== undefined) next.poke.enabled = pokeEnabled;
  const pokeStreakEnabled = asBool(poke.streakEnabled, '连戳彩蛋开关', errors);
  if (pokeStreakEnabled !== undefined) next.poke.streakEnabled = pokeStreakEnabled;
  const pokeRareEnabled = asBool(poke.rareEnabled, '稀有彩蛋开关', errors);
  if (pokeRareEnabled !== undefined) next.poke.rareEnabled = pokeRareEnabled;
  if (poke.cooldownSec !== undefined) {
    const value = asNumber(poke.cooldownSec, '戳一戳同人冷却（秒）', 0, 600, errors);
    if (value !== undefined) next.poke.cooldownSec = value;
  }
  if (poke.streakWindowSec !== undefined) {
    const value = asNumber(poke.streakWindowSec, '连戳统计窗口（秒）', 1, 600, errors);
    if (value !== undefined) next.poke.streakWindowSec = value;
  }
  if (poke.groupRateLimit !== undefined) {
    const value = asNumber(poke.groupRateLimit, '每群每分钟上限', 0, 120, errors);
    if (value !== undefined) next.poke.groupRateLimit = value;
  }
  if (poke.groups !== undefined) {
    const groups = asWordList(poke.groups, errors, '戳一戳生效群', Infinity, 500);
    if (groups !== undefined) next.poke.groups = groups;
  }
  if (poke.disabledCategories !== undefined) {
    const categories = asWordList(poke.disabledCategories, errors, '戳一戳禁用分类', 20, 20);
    if (categories !== undefined) next.poke.disabledCategories = normalizePokeSettings({ disabledCategories: categories as PokeCategory[] }).disabledCategories;
  }
  if (poke.customLines !== undefined) {
    const lines = asWordList(poke.customLines, errors, '自定义戳一戳文案', 2000, 200);
    if (lines !== undefined) next.poke.customLines = lines;
  }
  if (poke.blockedLines !== undefined) {
    const lines = asWordList(poke.blockedLines, errors, '屏蔽的戳一戳文案', 2000, 200);
    if (lines !== undefined) next.poke.blockedLines = lines;
  }

  return { value: next, errors };
}



