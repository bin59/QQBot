#!/usr/bin/env node
import readline from 'node:readline';
import { loadConfig } from './config';
import { Logger } from './logger';
import { QQBot } from './bot';
import { Database, NullDatabase, type BotDatabase } from './db';
import { PlanReader, NullPlanReader } from './plan';
import { registerAllCommands } from './registry';
import { runConsoleCommand, type ConsoleOptions, type ConsoleResult } from './console';
import type { Scene } from './types';

interface CliArgs {
  command: string;
  scene: Scene;
  target: string;
  as: string;
  name: string;
  json: boolean;
  help: boolean;
}

const HELP = `用法：npm run cmd -- "/签到" [选项]
      node dist/cli.js "/禁言 阿鱼 10m" --to <群OpenID>

选项：
  -t, --to <openid>     目标群 OpenID（群聊）或用户 OpenID（私聊）
  -s, --scene <group|c2c>  场景，默认 group
  --as <openid>         以谁的身份执行（默认 console，一律按管理员处理）
  --name <名字>         控制台里显示的执行者昵称
  --json                以 JSON 输出（方便脚本调用）
  -h, --help            显示帮助

不带命令进入交互模式；也可以把命令用管道传进来：
  echo "/签到" | npm run cmd
  type cmds.txt | npm run cmd

注意：只执行命令并显示机器人的回复，不会把回复发到群里；
      /say、/发图 这类主动发送命令仍然会真的发出去。`;

function parseArgs(argv: string[]): CliArgs {
  const result: CliArgs = {
    command: '', scene: 'group', target: '', as: 'console', name: '控制台', json: false, help: false,
  };
  const rest: string[] = [];
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]!;
    if (arg === '-h' || arg === '--help') result.help = true;
    else if (arg === '--json') result.json = true;
    else if (arg === '-t' || arg === '--to') result.target = argv[++i] ?? '';
    else if (arg === '-s' || arg === '--scene') {
      const value = (argv[++i] ?? '').toLowerCase();
      result.scene = value === 'c2c' || value === '私聊' ? 'c2c' : 'group';
    } else if (arg === '--as') result.as = argv[++i] ?? 'console';
    else if (arg === '--name') result.name = argv[++i] ?? '控制台';
    else rest.push(arg);
  }
  result.command = rest.join(' ').trim();
  return result;
}

function printResult(result: ConsoleResult, json: boolean): void {
  if (json) {
    console.log(JSON.stringify(result, null, 2));
    return;
  }
  if (result.output) console.log(result.output);
  if (result.error) console.error(`错误：${result.error}`);
  if (result.hint) console.error(result.hint);
}

async function main(): Promise<void> {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    console.log(HELP);
    return;
  }

  let config;
  try {
    config = loadConfig({ dryRun: false });
  } catch (error) {
    console.error(`配置错误: ${error instanceof Error ? error.message : String(error)}`);
    process.exitCode = 1;
    return;
  }

  // 命令输出要干净，日志只显示警告以上
  const logger = new Logger('warn');
  const database: BotDatabase = config.db.enabled ? new Database(config, logger) : new NullDatabase();
  if (config.db.enabled) {
    try {
      await database.init();
    } catch (error) {
      console.error(`数据库连接失败: ${error instanceof Error ? error.message : String(error)}`);
      console.error('可以先确认 .env 里的 QQBOT_DB_*，或临时设 QQBOT_DB_ENABLED=false（这样签到/积分等不会存档）。');
      process.exitCode = 1;
      return;
    }
  }
  const plan = config.plan.enabled ? new PlanReader(config, logger) : new NullPlanReader();

  const bot = new QQBot(config, logger);
  bot.logger = logger;
  bot.db = database;
  bot.plan = plan;
  await bot.settings.load(database, logger);
  registerAllCommands(bot, config, database, logger);

  const options: ConsoleOptions = {
    scene: args.scene,
    targetOpenid: args.target,
    userOpenid: args.as,
    userName: args.name,
  };

  let exitCode = 0;
  try {
    if (args.command) {
      const result = await runConsoleCommand(bot, args.command, options);
      printResult(result, args.json);
      if (!result.ok) exitCode = 1;
    } else if (process.stdin.isTTY) {
      console.log(`QQ 机器人命令控制台（前缀 ${config.commandPrefix}，场景 ${args.scene}${args.target ? `，目标 ${args.target}` : ''}）`);
      console.log('输入命令回车执行，exit / quit 退出；参数可用 --to、--scene 指定。');
      const rl = readline.createInterface({ input: process.stdin, output: process.stdout, prompt: 'qqbot> ' });
      const queue: string[] = [];
      let running = false;
      const drain = async (): Promise<void> => {
        if (running) return;
        running = true;
        while (queue.length > 0) {
          const line = queue.shift()!;
          if (line === 'exit' || line === 'quit') {
            rl.close();
            break;
          }
          const result = await runConsoleCommand(bot, line, options);
          printResult(result, args.json);
          rl.prompt();
        }
        running = false;
      };
      rl.on('line', (line) => {
        if (!line.trim()) { rl.prompt(); return; }
        queue.push(line.trim());
        void drain();
      });
      rl.on('close', () => { rl.removeAllListeners('line'); });
      rl.prompt();
      await new Promise<void>((resolve) => rl.on('close', resolve));
    } else {
      // 管道/重定向：逐行执行
      const rl = readline.createInterface({ input: process.stdin });
      const lines: string[] = [];
      for await (const line of rl) {
        if (line.trim()) lines.push(line.trim());
      }
      for (const line of lines) {
        const result = await runConsoleCommand(bot, line, options);
        printResult(result, args.json);
        if (!result.ok) exitCode = 1;
      }
    }
  } finally {
    await Promise.all([database.close(), plan.close()]).catch(() => {});
  }
  if (exitCode !== 0) process.exitCode = exitCode;
}

main().catch((error) => {
  console.error(`执行失败: ${error instanceof Error ? error.stack ?? error.message : String(error)}`);
  process.exitCode = 1;
});
