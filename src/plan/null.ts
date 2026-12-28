import { type PlanPlayerDetails } from '../playerDetails';
import type { PlanBalance, PlanLookup, PlanOnlinePlayer, PlanPlayer, PlanPlayerRow, PlanProfile, PlanRankKind, PlanRankRow, PlanServerOverview, PlanSummary } from './types';

/** 今天 0 点（固定按东八区算）的 epoch 毫秒：云服务器时区常是 UTC，用本地时区会把「今天」算成早上 8 点。 */
export function startOfToday(): number {
  const OFFSET = 8 * 3600_000;
  return Math.floor((Date.now() + OFFSET) / 86_400_000) * 86_400_000 - OFFSET;
}

/** 关闭 Plan 时用的空实现。 */
export class NullPlanReader implements PlanLookup {
  async search(_keyword: string): Promise<PlanPlayer[]> {
    return [];
  }
  async topBalances(_limit = 10, _offset = 0): Promise<PlanBalance[]> {
    return [];
  }
  async balanceCount(): Promise<number> {
    return 0;
  }
  async profile(_keyword: string): Promise<PlanProfile | null> {
    return null;
  }
  async topPlaytime(_limit = 10, _offset = 0): Promise<PlanRankRow[]> {
    return [];
  }
  async topDeaths(_limit = 10, _offset = 0): Promise<PlanRankRow[]> {
    return [];
  }
  async topKills(_limit = 10, _offset = 0): Promise<PlanRankRow[]> {
    return [];
  }
  async rankCount(_kind: PlanRankKind): Promise<number> {
    return 0;
  }
  async listPlayers(_limit = 15, _offset = 0): Promise<PlanPlayerRow[]> {
    return [];
  }
  async playerDetails(_keyword: string): Promise<PlanPlayerDetails | null> {
    return null;
  }
  async playerCount(): Promise<number> {
    return 0;
  }
  async onlinePlayers(): Promise<PlanOnlinePlayer[]> {
    return [];
  }
  async summary(): Promise<PlanSummary | null> {
    return null;
  }
  async serverOverviews(): Promise<PlanServerOverview[]> {
    return [];
  }
  async lastSeenByNames(_names: string[]): Promise<Record<string, number>> {
    return {};
  }
  async close(): Promise<void> {}
}



