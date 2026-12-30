import type { Config } from './config';
import type { Logger } from './logger';
import type { BotDatabase } from './db';
import type { QQBot } from './bot';
import { registerAllModules } from './modules';

/**
 * 注册全部内置命令。机器人、网页控制台、命令行工具共用这一份，
 * 避免三处各写一遍导致「网页里能用的命令比群里少」。
 *
 * 2.85.47 起：命令注册收敛到 src/modules/catalog.ts 的模块清单，
 * 后续新增模块只改清单 + 对应模块文件，不再改这里。
 */
export function registerAllCommands(bot: QQBot, config: Config, db: BotDatabase, logger: Logger): void {
  registerAllModules({ bot, config, db, logger });
}
