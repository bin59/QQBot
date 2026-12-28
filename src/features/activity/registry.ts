import type { Router } from '../../router';
import type { BotDatabase } from '../../db';
import { registerQueryCommands } from './commands/query';
import { registerSignupCommands } from './commands/signup';
import { registerManageCommands } from './commands/manage';
import { registerTemplateCommands } from './commands/template';
/** 群活动命令总入口：按查询 / 报名 / 管理 / 模板分组注册。 */
export function registerActivityCommands(router: Router, db: BotDatabase): void {
  registerQueryCommands(router, db);
  registerSignupCommands(router, db);
  registerManageCommands(router, db);
  registerTemplateCommands(router, db);
}
