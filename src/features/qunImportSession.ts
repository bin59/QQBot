/**
 * 从 Q群 导入的分批累积会话：
 *   qun.qq.com 每页固定 41 人，用户可能分多次导入（Cookie 拉取或分批粘贴文本）。
 *   每次导入只把名单里的人标「在群」并把名单累积起来，**不在单次导入里标退群**；
 *   等用户点「全部导入完成，统一标记退群」时，才用累积的完整名单做一次对账。
 *
 * 纯内存、进程内有效（重启后重新导入即可），不落库、不进 bot_settings。
 */
export interface QunImportBatch {
  uins: string[];
  openids: string[];
}

export interface QunImportSession {
  uins: Set<string>;
  openids: Set<string>;
  batches: number;
  updatedAt: number;
}

const sessions = new Map<string, QunImportSession>();

export function addQunImportBatch(groupOpenid: string, batch: QunImportBatch): { batches: number; uins: number } {
  const group = String(groupOpenid ?? '').trim();
  if (!group) return { batches: 0, uins: 0 };
  const session = sessions.get(group) ?? { uins: new Set<string>(), openids: new Set<string>(), batches: 0, updatedAt: 0 };
  for (const uin of batch.uins ?? []) {
    const text = String(uin ?? '').trim();
    if (text) session.uins.add(text);
  }
  for (const openid of batch.openids ?? []) {
    const text = String(openid ?? '').trim();
    if (text) session.openids.add(text);
  }
  session.batches += 1;
  session.updatedAt = Date.now();
  sessions.set(group, session);
  return { batches: session.batches, uins: session.uins.size };
}

export function getQunImportSession(groupOpenid: string): { uins: string[]; openids: string[]; batches: number; updatedAt: number } {
  const session = sessions.get(String(groupOpenid ?? '').trim());
  return {
    uins: session ? [...session.uins] : [],
    openids: session ? [...session.openids] : [],
    batches: session?.batches ?? 0,
    updatedAt: session?.updatedAt ?? 0,
  };
}

export function clearQunImportSession(groupOpenid: string): void {
  sessions.delete(String(groupOpenid ?? '').trim());
}
