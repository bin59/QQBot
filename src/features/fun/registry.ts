import type { Router } from '../../router';
import type { BotDatabase } from '../../db';
import { registerWeeklyReport } from './commands/weekly';
import { registerAchievements } from './commands/achievements';
import { registerRace } from './commands/race';
import { registerWheel } from './commands/wheel';
import { registerBomb } from './commands/bomb';
import { registerVote } from './commands/vote';
import { registerPet } from './commands/pet';
import { registerBond } from './commands/bond';
import { registerTarot } from './commands/tarot';
import { registerGuide } from './commands/guide';
/** 趣味玩法命令总入口：按玩法分组注册。 */
export function registerFunCommands(router: Router, db: BotDatabase): void {
  registerWeeklyReport(router, db);
  registerAchievements(router, db);
  registerRace(router, db);
  registerWheel(router, db);
  registerBomb(router, db);
  registerVote(router, db);
  registerPet(router, db);
  registerBond(router, db);
  registerTarot(router, db);
  registerGuide(router, db);
}
