import type { Config } from '../config';
import type { Logger } from '../logger';
import type { BotDatabase } from '../db';
import type { QQBot } from '../bot';

/** 模块接线上下文：所有 register 函数共用的依赖集合。 */
export interface ModuleContext {
  bot: QQBot;
  config: Config;
  db: BotDatabase;
  logger: Logger;
}

/** 功能模块描述符：大型项目的单一事实来源。 */
export interface FeatureModule {
  /** 唯一模块 id（小写英文 / 短横线） */
  id: string;
  /** 后台展示名 */
  title: string;
  /** 模块职责一句话说明 */
  description?: string;
  /** 左侧导航分组：core / chat / play / social / admin / server / media */
  group: string;
  /** 引入版本 */
  since?: string;
  /** 该模块注册的群命令名（与 bot.router.list() 对齐） */
  commands: string[];
  /** 负责的 HTTP 路由 pattern（精确路径或 * 通配前缀） */
  apiPatterns: string[];
  /** 后台 tab id（public/index.html 的 section#tab-xxx） */
  tabs: string[];
  /** 前端源码归属（2.85.51 起为 web/src/ 下的 TS / SFC 相对路径） */
  scripts: string[];
  /** Vue 3 SFC 页面 id（web/src/views/，与 web/src/main.ts 的 VUE_PAGES 登记表对齐） */
  vuePages?: string[];
  /** RuntimeSettings 顶层键 */
  settingsKeys: string[];
  /** 主要数据库表（bot_ 前缀省略） */
  tables: string[];
  /** 启动时的命令注册函数 */
  register?: (ctx: ModuleContext) => void;
}
