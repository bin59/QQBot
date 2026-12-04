import path from 'node:path';
import type { Config } from './config';
import type { Logger } from './logger';
import type { GatewayPayload, MessageContext } from './types';
import type { QQBot } from './bot';

export interface Plugin {
  name: string;
  version?: string;
  setup?: (bot: QQBot) => void | Promise<void>;
  /** 返回 true 表示该消息已被插件消费，不再走命令路由。 */
  onMessage?: (ctx: MessageContext, bot: QQBot) => boolean | Promise<boolean>;
  /** 接收非消息类事件（成员进出、按钮交互、审核等）。 */
  onEvent?: (payload: GatewayPayload, bot: QQBot) => void | Promise<void>;
}

/** 加载编译后的 CommonJS 插件文件，插件可 export default 或 export plugin。 */
export async function loadPlugins(config: Config, logger: Logger): Promise<Plugin[]> {
  const plugins: Plugin[] = [];
  for (const file of config.plugins) {
    const absolute = path.resolve(process.cwd(), file);
    try {
      const module = require(absolute) as { default?: Plugin; plugin?: Plugin };
      const plugin = module.default ?? module.plugin;
      if (!plugin?.name) throw new Error('插件缺少 name 字段');
      plugins.push(plugin);
      logger.info('插件已加载', { name: plugin.name, version: plugin.version, file });
    } catch (error) {
      throw new Error(`加载插件 ${file} 失败: ${String(error)}`);
    }
  }
  return plugins;
}
