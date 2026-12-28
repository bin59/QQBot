import type { Config } from './config';
import type { Logger } from './logger';
import type { BotDatabase } from './db';
import type { QQBot } from './bot';
import { registerBuiltinCommands } from './commands';
import { registerPopularFeatures } from './features/popular';
import { registerMcBindCommands } from './features/mcbind';
import { registerMarkdownFeatures } from './features/markdown';
import { registerAiCommands } from './features/ai';
import { registerModerationCommands } from './features/moderation';
import { registerMuteCommands } from './features/mute';
import { registerSchedulerCommands } from './features/scheduler';
import { registerMorningCommands } from './features/morning';
import { registerNightCommands } from './features/night';
import { registerGreetingCommands } from './features/greeting';
import { registerActivityCommands } from './features/activity';
import { registerToolCommands } from './features/tools';
import { registerGameCommands } from './features/games';
import { registerCardCommands } from './features/cards';
import { registerServerInfoCommands } from './features/serverinfo';
import { registerGuildCommands } from './features/guild';
import { registerGuildWarCommands } from './features/guildwar';
import { registerFavorCommands } from './features/favor';
import { registerFunCommands } from './features/fun';
import { registerFunPushCommands } from './features/funpush';
import { registerSoupCommands } from './features/soup';
import { registerLoveCommands } from './features/love';
import { registerWelcomeCommands } from './features/welcome';
import { registerPokeCommands } from './features/poke';

/**
 * 注册全部内置命令。机器人、网页控制台、命令行工具共用这一份，
 * 避免三处各写一遍导致「网页里能用的命令比群里少」。
 */
export function registerAllCommands(bot: QQBot, config: Config, db: BotDatabase, logger: Logger): void {
  registerBuiltinCommands(bot.router);
  registerPopularFeatures(bot.router, db);
  registerMcBindCommands(bot.router, db);
  registerMarkdownFeatures(bot.router, db);
  registerAiCommands(bot.router, config, db, logger);
  registerModerationCommands(bot.router, db);
  registerMuteCommands(bot.router, db);
  registerSchedulerCommands(bot.router, db);
  registerMorningCommands(bot.router, db);
  registerNightCommands(bot.router, db);
  registerGreetingCommands(bot.router, db);
  registerActivityCommands(bot.router, db);
  registerToolCommands(bot.router, config, db, bot.settings);
  registerGameCommands(bot.router, db);
  registerCardCommands(bot.router);
  registerServerInfoCommands(bot.router, db);
  registerGuildCommands(bot.router, db);
  registerGuildWarCommands(bot.router, db);
  registerFavorCommands(bot.router, db);
  registerFunCommands(bot.router, db);
  registerFunPushCommands(bot.router, db);
  registerSoupCommands(bot.router, db);
  registerLoveCommands(bot.router, db);
  registerWelcomeCommands(bot.router, db);
  registerPokeCommands(bot.router);
}
