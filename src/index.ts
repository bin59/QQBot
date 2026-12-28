import { loadConfig } from './config';
import { loadAccounts, maskAccount } from './accounts';
import { Logger, type LogEntry } from './logger';
import { createFileLogSink } from './logfile';
import { QQBot } from './bot';
import { createCustomCommandPlugin } from './features/customcommands';
import { createGuildActivityPlugin } from './features/guild';
import { createGuildWarPlugin } from './features/guildwar';
import { createAiPlugin } from './features/ai';
import { createChatPlugin } from './features/chat';
import { createGuidePlugin } from './features/guide';
import { createWelcomePlugin } from './features/welcome';
import { createPokePlugin } from './features/poke';
import { createModerationPlugin } from './features/moderation';
import { createCardPlugin } from './features/cards';
import { Scheduler } from './features/scheduler';
import { runGalleryPruneTick } from './features/galleryprune';
import { registerAllCommands } from './registry';
import { Database, NullDatabase, type BotDatabase } from './db';
import { PlanReader, NullPlanReader } from './plan';
import { McBridgeHub } from './mcbridgehub';
import { createMcBridgePlugin } from './features/mcbridge';
import { loadPlugins } from './plugins';

async function main(): Promise<void> {
  const dryRun = process.argv.includes('--dry-run');
  let config;
  let accountsReturn;
  try {
    config = loadConfig({ dryRun });
    accountsReturn = loadAccounts(config);
  } catch (error) {
    new Logger('error').error('配置错误', { error: error instanceof Error ? error.message : String(error) });
    process.exit(1);
    return;
  }
  const accounts = accountsReturn;

  const logger = new Logger(config.logLevel);
  const database: BotDatabase = config.db.enabled && !config.dryRun
    ? new Database(config, logger)
    : new NullDatabase();
  if (config.db.enabled && !config.dryRun) {
    await database.init();
  }
  if (!config.dryRun) {
    // 双通道存档：数据库（可检索）+ 按天文件（可离线翻）。任一失败都不影响日志输出。
    const sinks: Array<(entry: LogEntry) => void> = [];
    if (config.db.enabled) {
      sinks.push((entry) => { void database.insertLog(entry).catch(() => {}); });
    }
    if (config.logFile.enabled) {
      try {
        sinks.push(createFileLogSink(config.logFile.dir));
      } catch (error) {
        logger.warn('日志文件存档启用失败', { error: String(error) });
      }
    }
    if (sinks.length > 0) {
      logger.setSink((entry) => {
        for (const sink of sinks) {
          try {
            sink(entry);
          } catch {
            // 存档失败不能影响日志本身
          }
        }
      });
    }
  }

  const plan = config.plan.enabled && !config.dryRun ? new PlanReader(config, logger) : new NullPlanReader();
  const plugins = await loadPlugins(config, logger);
  const bots: QQBot[] = [];
  let mcBridgeHub: McBridgeHub | null = null;

  for (const account of accounts) {
    const bot = new QQBot(account.config, logger);
    bot.logger = logger;
    bot.db = database;
    bot.plan = plan;
    // 网页后台改过的参数存在库里，启动时覆盖 .env 默认值（没改过就还是默认值）
    await bot.settings.load(database, logger);

    if (!mcBridgeHub) {
      mcBridgeHub = new McBridgeHub({ settings: () => bot.settings.get(), db: database, log: logger });
    }
    bot.mcBridgeHub = mcBridgeHub;

    registerAllCommands(bot, account.config, database, logger);
    bot.plugins.push(
      // 官方戳一戳（message_type=104）：必须排在最前。其 content 是「昵称戳了戳你」，
      // 基岩昵称常以命令前缀开头（如 .Dsy2333520），晚于群服互通会被误判成 .指令
      createPokePlugin(),
      createMcBridgePlugin(mcBridgeHub, database, logger),
      createCustomCommandPlugin(database, logger),
      createModerationPlugin(database, logger),
      // 只 @机器人 没写别的 → 发欢迎卡（介绍 + 图 + 分类按钮），要排在闲聊 / AI 前面
      createGuidePlugin(database, logger),
      // 新人进群 → 发 Markdown 欢迎卡（Switch 都在网页后台「新人欢迎」）
      createWelcomePlugin(database, logger),
      // 闲聊要排在 AI 自动回复之前：它先判断要不要接话，接了就不会重复回
      createChatPlugin(account.config, database, logger),
      createAiPlugin(account.config, database, logger),
      createCardPlugin(),
      createGuildActivityPlugin(database, logger),
      // 公会战报名截止 / 到期结算：没人访问网页时也能按时推进
      createGuildWarPlugin(database, logger),
      ...plugins,
    );
    // 内置插件也要 setup：公会发言贡献靠 guild-activity 的定时器落库，
    // 以前只遍历外置 plugins，导致 chat_points / contribution 永远是 0。
    for (const plugin of bot.plugins) await plugin.setup?.(bot);
    bots.push(bot);
  }

  if (config.dryRun) {
    logger.info('配置校验通过（dry-run），未连接网络');
    logger.info('运行摘要', {
      accounts: accounts.map((account) => maskAccount(account.label, account.config)),
      intents: config.intents,
      intentNames: config.intentNames,
      shard: config.shard,
      transport: config.webhook.enabled ? 'webhook' : 'websocket',
      http: config.http.enabled ? `${config.http.host}:${config.http.port}` : 'disabled',
      db: config.db.enabled ? `${config.db.host}:${config.db.port}/${config.db.database}` : 'disabled',
      plugins: plugins.map((item) => item.name),
      commands: bots[0]!.router.list().map((item) => item.name),
    });
    return;
  }

  for (const bot of bots) await bot.start();
  const scheduler = new Scheduler(bots[0]!, database, logger);
  scheduler.start();

  // 启动时按保留策略跑一次清理：图库过期外链登记（自动清除开关 / 间隔看 gallery.auto_prune）
  // + 超期消息的附件/卡片长 JSON（只清 JSON，不动正文与本地文件）
  if (config.db.enabled) {
    void (async () => {
      try {
        const media = await runGalleryPruneTick(database, logger);
        const messages = await database.pruneMessageAttachments();
        if (media.deleted > 0 || messages.cleared > 0) {
          logger.info('保留策略清理完成', {
            mediaLinksDeleted: media.deleted,
            messageAttachmentsCleared: messages.cleared,
          });
        }
      } catch (error) {
        logger.warn('保留策略清理失败（不影响启动）', { error: String(error) });
      }
    })();
  }

  const shutdown = (signal: string): void => {
    logger.info(`收到 ${signal}，正在停止`);
    scheduler.stop();
    mcBridgeHub?.stop();
    for (const bot of bots) bot.stop();
    void Promise.all([database.close(), plan.close()]).finally(() => process.exit(0));
  };
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

main().catch((error) => {
  new Logger('error').error('启动失败', { error: error instanceof Error ? error.stack ?? error.message : String(error) });
  process.exitCode = 1;
});
