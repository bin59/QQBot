/**
 * 群目录缓存：群列表一次拉取、多处共用（发消息 / 消息记录 / 群友档案 / 服务器页）。
 * 替代旧 members.ts 里的 groupCache + fetchGroups + S.groupLabelOf 全局函数。
 */
import { reactive } from 'vue';
import { api } from '@/api/client';

export interface GroupInfo {
  groupOpenid: string;
  name?: string;
  displayName?: string;
  memberCount?: number;
  messageCount?: number;
  knownCount?: number;
  leftCount?: number;
  lastSeen?: string;
  [key: string]: unknown;
}

export const groups = reactive({
  list: [] as GroupInfo[],
  namesTried: false,
});

export async function fetchGroups(force = false): Promise<GroupInfo[]> {
  if (groups.list.length && !force) return groups.list;
  try {
    const data = await api<{ groups?: GroupInfo[] }>('/api/groups');
    groups.list = data.groups || [];
  } catch {
    groups.list = groups.list.length ? groups.list : [];
  }
  return groups.list;
}

/** 群显示名：优先 displayName / name，拿不到就用尾号。 */
export function groupLabel(g: GroupInfo | null | undefined): string {
  if (!g) return '';
  return g.displayName || g.name || `群 ${String(g.groupOpenid || '').slice(-6)}`;
}

export function groupLabelOf(groupOpenid: string): string {
  const hit = groups.list.find((g) => g.groupOpenid === groupOpenid);
  return hit ? groupLabel(hit) : '';
}

/**
 * 拉群列表；有群还没拿到群名时自动调一次官方刷新接口再重拉（刚部署 / 换了群的兜底）。
 * 一次会话只尝试一轮，拿不到就继续用尾号。
 */
export async function fetchGroupsWithNames(): Promise<GroupInfo[]> {
  const list = await fetchGroups();
  if (!groups.namesTried && list.some((g) => !g.name)) {
    groups.namesTried = true;
    try {
      await api('/api/groups/refresh', { method: 'POST', body: '{}' });
      groups.list = [];
      await fetchGroups(true);
    } catch { /* 群名拿不到不影响用尾号筛选 */ }
  }
  return groups.list;
}
