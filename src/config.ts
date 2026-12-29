import path from 'node:path';
import dotenv from 'dotenv';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });

export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

export const INTENT_FLAGS: Record<string, number> = {
  GUILDS: 1 << 0,
  GUILD_MEMBERS: 1 << 1,
  GUILD_MESSAGES: 1 << 9,
  GUILD_MESSAGE_REACTIONS: 1 << 10,
  DIRECT_MESSAGE: 1 << 12,
  GROUP_MEMBER: 1 << 24,
  /** 官方事件文档里的 intent 名（GROUP_MEMBER_EVENT，1 << 24），与 GROUP_MEMBER 同义 */
  GROUP_MEMBER_EVENT: 1 << 24,
  GROUP_AND_C2C_EVENT: 1 << 25,
  INTERACTION: 1 << 26,
  MESSAGE_AUDIT: 1 << 27,
  FORUMS_EVENT: 1 << 28,
  AUDIO_ACTION: 1 << 29,
  PUBLIC_GUILD_MESSAGES: 1 << 30,
};

export interface Config {
  appId: string;
  clientSecret: string;
  apiBase: string;
  gatewayUrl?: string;
  intents: number;
  intentNames: string[];
  shard: [number, number];
  allowedGroups: Set<string>;
  adminUsers: Set<string>;
  commandPrefix: string;
  http: {
    enabled: boolean;
    host: string;
    port: number;
    token: string;
  };
  webhook: {
    enabled: boolean;
    host: string;
    port: number;
    path: string;
  };
  logLevel: LogLevel;
  logFile: {
    enabled: boolean;
    dir: string;
  };
  requestTimeoutMs: number;
  plugins: string[];
  dataFile: string;
  welcomeEnabled: boolean;
  welcomeText: string;
  db: {
    enabled: boolean;
    host: string;
    port: number;
    user: string;
    password: string;
    database: string;
    tablePrefix: string;
  };
  mc: {
    defaultJava: number;
    defaultBedrock: number;
  };
  plan: {
    enabled: boolean;
    database: string;
  };
  skin: {
    enabled: boolean;
    /** 皮肤站地址（LittleSkin），用作 yggdrasil 查询 */
    apiBase: string;
  };
  tools: {
    weatherUrl: string;
    translateUrl: string;
    searchUrl: string;
  };
  ai: {
    enabled: boolean;
    baseUrl: string;
    apiKey: string;
    model: string;
    systemPrompt: string;
    autoReply: boolean;
    maxHistory: number;
    timeoutMs: number;
  };
  /** 群聊闲聊：被 @ / 被叫名字 / 随机接话。 */
  chat: {
    enabled: boolean;
    nickname: string;
    rate: number;
    cooldownMs: number;
    userCooldownMs: number;
    useAi: boolean;
    systemPrompt: string;
  };
  dryRun: boolean;
}

function list(value: string | undefined): string[] {
  if (!value) return [];
  return value
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
}

function int(value: string | undefined, fallback: number, name: string): number {
  if (!value || !value.trim()) return fallback;
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < 0) {
    throw new Error(`${name} 必须是非负整数，收到: ${value}`);
  }
  return parsed;
}

/** 0~1 之间的小数（概率/权重），非法值直接报错，避免悄悄变成 0 或 1。 */
function clampRatio(value: string | undefined, fallback: number, name: string): number {
  if (!value || !value.trim()) return fallback;
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < 0 || parsed > 1) {
    throw new Error(`${name} 必须是 0~1 之间的小数，收到: ${value}`);
  }
  return parsed;
}

export function parseIntents(value: string | undefined): { bits: number; names: string[] } {
  const parts = list(value);
  if (parts.length === 0) {
    return { bits: INTENT_FLAGS.GROUP_AND_C2C_EVENT, names: ['GROUP_AND_C2C_EVENT'] };
  }

  let bits = 0;
  const names: string[] = [];
  for (const part of parts) {
    const upper = part.toUpperCase();
    if (Object.prototype.hasOwnProperty.call(INTENT_FLAGS, upper)) {
      bits |= INTENT_FLAGS[upper];
      names.push(upper);
      continue;
    }
    const numeric = Number(part);
    if (Number.isInteger(numeric) && numeric >= 0) {
      bits |= numeric;
      names.push(`0x${numeric.toString(16)}`);
      continue;
    }
    throw new Error(`未知的 intent: ${part}`);
  }
  return { bits, names };
}

function parseShard(value: string | undefined): [number, number] {
  const parts = list(value);
  if (parts.length === 0) return [0, 1];
  if (parts.length !== 2) throw new Error('QQBOT_SHARD 格式应为 当前分片,总分片数，例如 0,1');
  const current = int(parts[0], 0, 'QQBOT_SHARD 当前分片');
  const total = int(parts[1], 1, 'QQBOT_SHARD 总分片数');
  if (total < 1 || current >= total) throw new Error('QQBOT_SHARD 必须满足 0 <= 当前分片 < 总分片数');
  return [current, total];
}

function logLevel(value: string | undefined): LogLevel {
  const level = (value ?? 'info').toLowerCase();
  if (level === 'debug' || level === 'info' || level === 'warn' || level === 'error') return level;
  throw new Error(`QQBOT_LOG_LEVEL 取值无效: ${value}`);
}

export function loadConfig(options: { dryRun?: boolean } = {}, env: NodeJS.ProcessEnv = process.env): Config {
  const dryRun = options.dryRun === true || env.QQBOT_DRY_RUN === '1';
  const appId = env.QQBOT_APP_ID?.trim() ?? '';
  const clientSecret = env.QQBOT_CLIENT_SECRET?.trim() ?? '';

  if (!dryRun && (!appId || !clientSecret)) {
    throw new Error('缺少 QQBOT_APP_ID 或 QQBOT_CLIENT_SECRET，请复制 .env.example 为 .env 并填写');
  }

  const parsedIntents = parseIntents(env.QQBOT_INTENTS);
  const shard = parseShard(env.QQBOT_SHARD);
  const port = int(env.QQBOT_HTTP_PORT, 8788, 'QQBOT_HTTP_PORT');
  if (port > 65535) throw new Error('QQBOT_HTTP_PORT 超出范围');
  const webhookPort = int(env.QQBOT_WEBHOOK_PORT, 8080, 'QQBOT_WEBHOOK_PORT');
  if (webhookPort > 65535) throw new Error('QQBOT_WEBHOOK_PORT 超出范围');
  const webhookPath = env.QQBOT_WEBHOOK_PATH?.trim() || '/webhook';

  return {
    appId: appId || 'DRY_RUN_APP_ID',
    clientSecret: clientSecret || 'DRY_RUN_SECRET',
    apiBase: (env.QQBOT_API_BASE ?? 'https://api.bot.qq.com').replace(/\/+$/, ''),
    gatewayUrl: env.QQBOT_GATEWAY_URL?.trim() || undefined,
    intents: parsedIntents.bits,
    intentNames: parsedIntents.names,
    shard,
    allowedGroups: new Set(list(env.QQBOT_ALLOWED_GROUPS)),
    adminUsers: new Set(list(env.QQBOT_ADMIN_USERS)),
    commandPrefix: env.QQBOT_COMMAND_PREFIX?.trim() || '/',
    http: {
      enabled: (env.QQBOT_HTTP_ENABLED ?? 'true').toLowerCase() !== 'false',
      host: env.QQBOT_HTTP_HOST?.trim() || '127.0.0.1',
      port,
      token: env.QQBOT_HTTP_TOKEN?.trim() ?? '',
    },
    webhook: {
      enabled: (env.QQBOT_WEBHOOK_ENABLED ?? 'false').toLowerCase() === 'true',
      host: env.QQBOT_WEBHOOK_HOST?.trim() || '0.0.0.0',
      port: webhookPort,
      path: webhookPath.startsWith('/') ? webhookPath : `/${webhookPath}`,
    },
    logLevel: logLevel(env.QQBOT_LOG_LEVEL),
    logFile: {
      enabled: !['false', 'off', '0', ''].includes((env.QQBOT_LOG_FILE ?? 'logs').trim().toLowerCase()),
      dir: env.QQBOT_LOG_FILE?.trim() && !['false', 'off', '0'].includes(env.QQBOT_LOG_FILE.trim().toLowerCase())
        ? env.QQBOT_LOG_FILE.trim()
        : 'logs',
    },
    requestTimeoutMs: int(env.QQBOT_REQUEST_TIMEOUT_MS, 10000, 'QQBOT_REQUEST_TIMEOUT_MS'),
    plugins: list(env.QQBOT_PLUGINS),
    dataFile: env.QQBOT_DATA_FILE?.trim() || './data/store.json',
    welcomeEnabled: (env.QQBOT_WELCOME_ENABLED ?? 'true').toLowerCase() !== 'false',
    welcomeText: env.QQBOT_WELCOME_TEXT?.trim() || '你好呀！@我 发 /help 可以查看我的全部功能。',
    db: {
      enabled: (env.QQBOT_DB_ENABLED ?? 'true').toLowerCase() !== 'false',
      host: env.QQBOT_DB_HOST?.trim() || '127.0.0.1',
      port: int(env.QQBOT_DB_PORT, 3306, 'QQBOT_DB_PORT'),
      user: env.QQBOT_DB_USER?.trim() || 'root',
      password: env.QQBOT_DB_PASSWORD ?? '',
      database: env.QQBOT_DB_NAME?.trim() || 'qqbot',
      tablePrefix: env.QQBOT_DB_PREFIX?.trim() || 'bot_',
    },
    mc: {
      defaultJava: int(env.QQBOT_MC_DEFAULT_JAVA, 1, 'QQBOT_MC_DEFAULT_JAVA'),
      defaultBedrock: int(env.QQBOT_MC_DEFAULT_BEDROCK, 1, 'QQBOT_MC_DEFAULT_BEDROCK'),
    },
    plan: {
      enabled: (env.QQBOT_PLAN_ENABLED ?? 'true').toLowerCase() !== 'false',
      database: env.QQBOT_PLAN_DB?.trim() || 'plan',
    },
    skin: {
      enabled: (env.QQBOT_SKIN_ENABLED ?? 'true').toLowerCase() !== 'false',
      apiBase: (env.QQBOT_SKIN_API?.trim() || 'https://littleskin.cn').replace(/\/+$/, ''),
    },
    tools: {
      weatherUrl: env.QQBOT_TOOL_WEATHER_URL?.trim() || 'https://wttr.in/{city}?format=3',
      translateUrl: env.QQBOT_TOOL_TRANSLATE_URL?.trim() ||
        'https://api.mymemory.translated.net/get?q={text}&langpair={from}|{to}',
      searchUrl: env.QQBOT_TOOL_SEARCH_URL?.trim() || '',
    },
    ai: {
      enabled: (env.QQBOT_AI_ENABLED ?? 'false').toLowerCase() === 'true',
      baseUrl: (env.QQBOT_AI_BASE_URL ?? 'https://api.deepseek.com/v1').replace(/\/+$/, ''),
      apiKey: env.QQBOT_AI_API_KEY?.trim() ?? '',
      model: env.QQBOT_AI_MODEL?.trim() || 'deepseek-chat',
      systemPrompt: env.QQBOT_AI_SYSTEM_PROMPT?.trim() || '你是 QQ 群里的助手，回答简短、直接、中文。',
      autoReply: (env.QQBOT_AI_AUTO_REPLY ?? 'false').toLowerCase() === 'true',
      maxHistory: int(env.QQBOT_AI_MAX_HISTORY, 10, 'QQBOT_AI_MAX_HISTORY'),
      timeoutMs: int(env.QQBOT_AI_TIMEOUT_MS, 20000, 'QQBOT_AI_TIMEOUT_MS'),
    },
    chat: {
      enabled: (env.QQBOT_CHAT_ENABLED ?? 'true').toLowerCase() === 'true',
      nickname: env.QQBOT_CHAT_NICKNAME?.trim() || '大肥鱼',
      rate: clampRatio(env.QQBOT_CHAT_RATE, 0.08, 'QQBOT_CHAT_RATE'),
      cooldownMs: int(env.QQBOT_CHAT_COOLDOWN, 60_000, 'QQBOT_CHAT_COOLDOWN'),
      userCooldownMs: int(env.QQBOT_CHAT_USER_COOLDOWN, 180_000, 'QQBOT_CHAT_USER_COOLDOWN'),
      useAi: (env.QQBOT_CHAT_USE_AI ?? 'true').toLowerCase() === 'true',
      systemPrompt: env.QQBOT_CHAT_PROMPT?.trim() ||
        '你是 QQ 群里的大肥鱼，一条蓝色鲸鱼娘。说话口语化、腹黑但不刻薄，一次最多两句、不超过 60 字；' +
        '不要说自己是 AI 或机器人，不要用列表和 Markdown，不要解释设定。',
    },
    dryRun,
  };
}
