import { normalizeQunMember } from './parse';
import type { QunResponse } from './parse';
import type { QunMember } from './types';

export function chunkUins(uins: string[], size = 200): string[][] {
  const chunks: string[][] = [];
  for (let i = 0; i < uins.length; i += size) chunks.push(uins.slice(i, i + size));
  return chunks;
}

/**
 * 解析粘贴进来的成员列表：JSON（数组 / {members:[...]}）或 CSV / TSV 文本。
 * CSV 认表头（QQ号 / 群名片 / 昵称 / 身份 / 入群时间 / 最后发言），没表头就按这个顺序读。
 */
export function parseQunText(text: string): QunMember[] {
  const raw = String(text ?? '').trim();
  if (!raw) return [];
  if (raw.startsWith('[') || raw.startsWith('{')) {
    try {
      const payload = JSON.parse(raw) as unknown;
      const box = (payload ?? {}) as QunResponse;
      const rows = Array.isArray(payload) ? payload
        : Array.isArray(box.members) ? box.members
          : Array.isArray(box.mems) ? box.mems
            : Array.isArray(box.member_list) ? box.member_list
              : Array.isArray(box.data?.members) ? box.data.members
                : null;
      if (Array.isArray(rows)) {
        return rows.map((row) => normalizeQunMember(row as Record<string, unknown>)).filter((row): row is QunMember => !!row);
      }
    } catch {
      /* 落到文本解析 */
    }
  }

  const lines = raw.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  if (!lines.length) return [];
  const delimiter = lines[0]!.includes('\t') ? '\t' : lines[0]!.includes(',') ? ',' : /\s{2,}/;
  const split = (line: string): string[] => (typeof delimiter === 'string'
    ? line.split(delimiter).map((cell) => cell.trim().replace(/^"|"$/g, ''))
    : line.split(delimiter).map((cell) => cell.trim()));

  const head = split(lines[0]!).map((cell) => cell.toLowerCase());
  const hasHeader = head.some((cell) => /uin|qq|群名片|昵称|身份|入群/.test(cell));
  const indexOf = (...keys: string[]): number => {
    for (const key of keys) {
      const index = head.findIndex((cell) => cell.includes(key.toLowerCase()));
      if (index >= 0) return index;
    }
    return -1;
  };
  const cols = hasHeader
    ? {
      uin: indexOf('uin', 'qq号', 'qq'),
      card: indexOf('群名片', 'card', '名片'),
      nick: indexOf('昵称', 'nick', 'name'),
      role: indexOf('身份', '角色', 'role'),
      join: indexOf('入群', 'join'),
      last: indexOf('最后发言', 'last'),
    }
    : { uin: 0, card: 1, nick: 2, role: 3, join: 4, last: 5 };

  const out: QunMember[] = [];
  for (const line of (hasHeader ? lines.slice(1) : lines)) {
    const cells = split(line);
    const row: Record<string, unknown> = {};
    if (cols.uin >= 0) row.uin = cells[cols.uin];
    if (cols.card >= 0) row.card = cells[cols.card];
    if (cols.nick >= 0) row.nickname = cells[cols.nick];
    if (cols.role >= 0) row.role = cells[cols.role];
    if (cols.join >= 0) row.joinAt = cells[cols.join];
    if (cols.last >= 0) row.lastSpeakAt = cells[cols.last];
    const member = normalizeQunMember(row);
    if (member) out.push(member);
  }
  return out;
}

