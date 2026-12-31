<!-- 群友档案：档案表 + 详情抽屉 + 批量踢出 + Q群导入 + 当前禁言（原 members.ts + play.ts 中成员部分 + gallery.ts 群管理按钮） -->
<script setup lang="ts">
import { computed, onMounted, onUnmounted, reactive, ref, watch } from 'vue';
import { api, showAlert, uiConfirm } from '@/api/client';
import { session } from '@/stores/session';
import { mediaSignUrl } from '@/utils/media';
import PagerBar from '@/ui/PagerBar.vue';

// ---------- 类型 ----------
interface GroupRow {
  groupOpenid: string; groupCode?: string; name?: string; displayName?: string;
  memberCount?: number; leftCount?: number; knownCount?: number;
}
interface MemberRow {
  openid: string; scene: string; name?: string; groupName?: string; c2cName?: string;
  note?: string; qqUin?: string; tagsJson?: string; groupNames?: string; groupCards?: string;
  groupIds?: string; groupList?: string; messageCount?: number; points?: number; exp?: number;
  commandCount?: number; bindingCount?: number; violationCount?: number; favorite?: boolean;
  activeGroups?: number; kickedGroups?: number; groupCount?: number;
  lastSpeakAt?: string; lastSeen?: string; nameChanges?: number;
}
interface MuteRow {
  memberOpenid?: string; memberName?: string; expireAt?: string; reason?: string; operatorName?: string;
}
interface MemberStats { total: number; active: number; left: number; kicked: number; c2cOnly: number; }
interface KickRow {
  openid: string; name?: string; qqUin?: string; messageCount?: number; points?: number;
  lastSpeakAt?: string; lastSeen?: string; joinAt?: string; qunRole?: number;
  gameNames?: string; lastMcOnline?: number | null; activitySigned?: boolean | null;
}
interface KickActivity { id: number; title: string; status?: string; startAt?: string; }

// ---------- 工具 ----------
function num(value: unknown): string {
  return String(Math.max(0, Math.trunc(Number(value) || 0))).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}
function shortTime(value: unknown): string {
  return String(value || '').slice(0, 19).replace('T', ' ');
}
function parseTags(json: unknown): string[] {
  try {
    const parsed = JSON.parse(String(json || '[]'));
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch { return []; }
}
function avatarClass(name: string): string {
  const code = String(name || '?').charCodeAt(0) || 0;
  return ['', 'b', 'p', 'o'][code % 4];
}
function initialOf(name: string): string {
  return Array.from(String(name || '?'))[0] || '?';
}
function memberLevel(exp: number): { level: number; name: string } {
  const level = Math.max(1, Math.floor(Math.sqrt(Math.max(0, exp) / 10)) + 1);
  const names = ['潜水', '萌新', '常客', '活跃', '话痨', '元老', '传说'];
  return { level, name: names[Math.min(names.length - 1, Math.floor(level / 2))] };
}
function isPlaceholderOpenid(openid: string): boolean {
  return /^qun:/i.test(String(openid || ''));
}
function muteRemaining(expireAt: string): string {
  const ms = new Date(String(expireAt || '').replace(' ', 'T')).getTime();
  if (!ms || ms <= Date.now()) return '';
  const left = Math.round((ms - Date.now()) / 1000);
  if (left < 60) return `${left} 秒`;
  const d = Math.floor(left / 86400), h = Math.floor((left % 86400) / 3600), mi = Math.floor((left % 3600) / 60);
  const out: string[] = [];
  if (d) out.push(`${d} 天`);
  if (h) out.push(`${h} 小时`);
  if (mi) out.push(`${mi} 分钟`);
  return out.join(' ') || '即将到期';
}
function kickFmtMs(ms: number | null | undefined): string {
  if (!ms) return '';
  const d = new Date(Number(ms));
  const p = (n: number): string => (n < 10 ? '0' : '') + n;
  return `${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}
const ROLE_LABELS: Record<number, string> = { 0: '成员', 1: '管理员', 2: '群主' };

// ---------- 群目录 ----------
const groups = ref<GroupRow[]>([]);
const groupNamesTried = ref(false);
function groupLabel(g: GroupRow): string {
  return g.displayName || g.name || `群 ${String(g.groupOpenid || '').slice(-6)}`;
}
function groupLabelOf(groupOpenid: string): string {
  if (!groupOpenid) return '';
  const found = groups.value.find((g) => g.groupOpenid === groupOpenid);
  return found ? groupLabel(found) : `群 ${String(groupOpenid).slice(-6)}`;
}
async function fetchGroups(): Promise<GroupRow[]> {
  if (groups.value.length) return groups.value;
  try {
    const data = await api<{ groups?: GroupRow[] }>('/api/groups');
    groups.value = data.groups || [];
  } catch { groups.value = []; }
  return groups.value;
}
/** 群名还没拿到时（刚部署 / 换了群）自动找官方接口补一次 */
async function ensureGroups(): Promise<void> {
  const list = await fetchGroups();
  if (!groupNamesTried.value && list.some((g) => !g.name)) {
    groupNamesTried.value = true;
    try {
      await api('/api/groups/refresh', { method: 'POST', body: '{}' });
      groups.value = [];
      await fetchGroups();
    } catch { /* 群名拿不到不影响用尾号筛选 */ }
  }
}

// ---------- 筛选 ----------
const scope = ref('');
const sortKey = ref('messages');
const search = ref('');
const favOnly = ref(false);
const boundOnly = ref(false);
function scopeParams(value: string): { scene?: string; group?: string; status?: string } {
  if (!value) return {};
  if (value === 'c2c') return { scene: 'c2c' };
  if (value === 'left') return { status: 'left' };
  if (value === 'all') return { status: 'all' };
  if (value.startsWith('group:')) return { group: value.slice(6) };
  return {};
}
const scopeOptions = computed(() => groups.value.map((g) => {
  let label = `${groupLabel(g)}（${g.memberCount || 0} 人`;
  if (g.leftCount) label += `，已退 ${g.leftCount}`;
  label += '）';
  return { value: `group:${g.groupOpenid}`, label, title: `建档 ${g.knownCount || 0} 人` };
}));

// ---------- 状态 ----------
const members = reactive({
  cache: [] as MemberRow[],
  stats: { total: 0, active: 0, left: 0, kicked: 0, c2cOnly: 0 } as MemberStats,
  muteCache: {} as Record<string, MuteRow>,
});
const failedAvatars = reactive(new Set<string>());
// 勾选批量踢出：key = openid|scene
const picked = reactive(new Map<string, { openid: string; scene: string; name: string }>());
const pickCount = computed(() => picked.size);

// ---------- 统计卡 ----------
const statMessages = computed(() => members.cache.reduce((sum, m) => sum + (Number(m.messageCount) || 0), 0));
const statPoints = computed(() => members.cache.reduce((sum, m) => sum + (Number(m.points) || 0), 0));
const statBindings = computed(() => members.cache.reduce((sum, m) => sum + (Number(m.bindingCount) || 0), 0));
const statFav = computed(() => members.cache.filter((m) => m.favorite).length);
const statGroups = computed(() => `${groups.value.length}${members.cache.some((m) => m.c2cName) ? ' + 私聊' : ''}`);
const statTotalHint = computed(() => {
  const s = members.stats;
  const hints: string[] = [];
  if (s.total) hints.push(`全库 ${s.total} 位`);
  if (s.left) hints.push(`已退群 ${s.left} 位不删档${s.kicked ? `（含被踢 ${s.kicked} 位）` : ''}`);
  if (s.c2cOnly) hints.push(`只在私聊 ${s.c2cOnly} 位`);
  return hints.length ? hints.join(' · ') : '当前筛选的群友';
});

// ---------- 过滤 / 分页 ----------
const filtered = computed<MemberRow[]>(() => {
  const q = search.value.trim().toLowerCase();
  return members.cache.filter((m) => {
    if (favOnly.value && !m.favorite) return false;
    if (boundOnly.value && !m.bindingCount) return false;
    if (!q) return true;
    return [m.name, m.groupName, m.c2cName, m.note, m.qqUin, m.openid, parseTags(m.tagsJson).join(' '), String(m.groupNames || ''), String(m.groupCards || '')]
      .some((field) => String(field).toLowerCase().indexOf(q) >= 0);
  });
});
const SIZE_KEY = 'qqbot.members.size';
const size = ref(Number(localStorage.getItem(SIZE_KEY)) || 50);
const page = ref(1);
const pages = computed(() => Math.max(1, Math.ceil(filtered.value.length / size.value)));
const pageRows = computed(() => filtered.value.slice((page.value - 1) * size.value, page.value * size.value));
watch([search, favOnly, boundOnly, size], () => { page.value = 1; });
watch(pages, (p) => { if (page.value > p) page.value = p; });
function onSizeChange(s: number): void {
  size.value = s;
  try { localStorage.setItem(SIZE_KEY, String(s)); } catch { /* ignore */ }
}
const pickAllChecked = computed({
  get: () => pageRows.value.length > 0 && pageRows.value.every((x) => picked.has(`${x.openid}|${x.scene}`)),
  set: (checked: boolean) => {
    for (const m of pageRows.value) {
      const key = `${m.openid}|${m.scene}`;
      if (checked) picked.set(key, { openid: m.openid, scene: m.scene, name: m.groupName || m.c2cName || m.name || '' });
      else picked.delete(key);
    }
  },
});

// ---------- 行渲染辅助 ----------
function rowStatus(m: MemberRow): { cls: string; text: string; title?: string } {
  const active = Number(m.activeGroups) || 0;
  const kicked = Number(m.kickedGroups) || 0;
  if (active > 0) return { cls: 'green', text: '在群' };
  if (Number(m.groupCount) === 0) return { cls: '', text: '私聊' };
  if (kicked > 0) return { cls: 'red', text: '已被踢出', title: '被管理员 / 机器人踢出去（档案保留）' };
  return { cls: 'ghost', text: '已退出', title: '自己退群（档案保留）' };
}
function groupChips(m: MemberRow): { flag: string; name: string }[] {
  let items = String(m.groupList || '').split('|').filter(Boolean)
    .map((item) => ({ flag: item.charAt(0), name: item.slice(1) }));
  if (!items.length) {
    items = String(m.groupNames || '').split('|').filter(Boolean).map((name) => ({ flag: '+', name }));
  }
  return items;
}
function chipClass(flag: string): string {
  return flag === '+' ? 'green' : flag === 'x' ? 'red' : 'ghost';
}
function chipSuffix(flag: string): string {
  return flag === '+' ? '' : flag === 'x' ? ' · 已被踢出（档案保留）' : ' · 已退出（档案保留）';
}
function avatarUrl(openid: string): string {
  return mediaSignUrl('/api/member/avatar', { openid });
}

// ---------- 加载 ----------
async function loadMembers(): Promise<void> {
  try {
    const params = new URLSearchParams();
    params.set('limit', 'all');
    params.set('sort', sortKey.value);
    const sp = scopeParams(scope.value);
    if (sp.scene) params.set('scene', sp.scene);
    if (sp.group) params.set('group', sp.group);
    if (sp.status) params.set('status', sp.status);
    const [data, statsData] = await Promise.all([
      api<{ members?: MemberRow[] }>(`/api/members?${params.toString()}`),
      api<{ stats?: MemberStats }>('/api/members/stats').catch(() => null),
    ]);
    if (statsData && statsData.stats) members.stats = statsData.stats;
    members.cache = data.members || [];
    await ensureGroups();
    if (scope.value.startsWith('group:')) kick.group = scope.value.slice(6);
    void kickLoadActivities(kick.activityId);
  } catch (error) {
    showAlert((error as Error).message, 'err');
  }
  void loadMutes();
}
watch(scope, () => { page.value = 1; void loadMembers(); });
watch(sortKey, () => { page.value = 1; void loadMembers(); });
function refresh(): void {
  groups.value = [];
  void loadMembers();
}

// ---------- 收藏 ----------
async function toggleStar(m: MemberRow): Promise<void> {
  try {
    await api('/api/member/profile', {
      method: 'POST',
      body: JSON.stringify({ openid: m.openid, scene: m.scene, favorite: !m.favorite }),
    });
    void loadMembers();
  } catch (error) {
    showAlert((error as Error).message, 'err');
  }
}

// ---------- 禁言 ----------
const muteRows = ref<MuteRow[]>([]);
async function loadMutes(): Promise<void> {
  try {
    const data = await api<{ active?: MuteRow[] }>('/api/mutes?limit=500');
    muteRows.value = data.active || [];
    members.muteCache = {};
    for (const row of muteRows.value) if (row.memberOpenid) members.muteCache[row.memberOpenid] = row;
  } catch (error) {
    showAlert((error as Error).message, 'err');
  }
}
async function unmute(row: MuteRow): Promise<void> {
  try {
    await api('/api/mutes/unmute', {
      method: 'POST',
      body: JSON.stringify({ memberOpenid: row.memberOpenid, memberName: row.memberName }),
    });
    showAlert(`已解除 ${(row.memberName || '该群友')} 的禁言`);
  } catch (error) {
    showAlert((error as Error).message, 'err');
  }
  void loadMutes();
}

// ---------- 一键获取 / 同步 / 修复 / 刷新群名 / 导出 ----------
const fetchBusy = ref(false);
const syncBusy = ref(false);
const repairBusy = ref(false);
const namesBusy = ref(false);
async function fetchAllMembers(): Promise<void> {
  const sp = scopeParams(scope.value);
  fetchBusy.value = true;
  try {
    const result = await api<any>('/api/members/sync', {
      method: 'POST',
      body: JSON.stringify(sp.group ? { groupOpenid: sp.group } : { allGroups: true }),
    });
    groups.value = [];
    await loadMembers();
    const failed = (result.failed || []).length;
    showAlert(
      `已获取 ${sp.group ? `「${groupLabelOf(sp.group)}」` : `${result.groups || 1} 个群`} 的成员名单（官方 ${result.fetched || 0} 人）\n` +
      `新增 ${result.added || 0} 人 · 标记已退出 ${result.left || 0} 人 · 资料变更已写进「资料变更历史」` +
      (failed ? `\n${failed} 个群拉取失败（机器人可能不在群里 / 没权限）` : ''),
      failed ? 'err' : '',
    );
  } catch (error) {
    showAlert((error as Error).message, 'err');
  }
  fetchBusy.value = false;
}
async function syncMembers(): Promise<void> {
  const sp = scopeParams(scope.value);
  syncBusy.value = true;
  try {
    const result = await api<any>('/api/members/sync', {
      method: 'POST',
      body: JSON.stringify(sp.group ? { groupOpenid: sp.group } : { allGroups: true }),
    });
    groups.value = [];
    await loadMembers();
    const scopeText = sp.group ? `「${groupLabelOf(sp.group)}」` : `${result.groups || 1} 个群`;
    const failed = (result.failed || []).length;
    showAlert(
      `已对齐 ${scopeText}（官方名单 ${result.fetched || 0} 人）\n新增 ${result.added || 0} 人，标记退群 ${result.left || 0} 人` +
      (failed ? `\n${failed} 个群拉取失败（机器人可能不在群里）` : ''),
      failed ? 'err' : '',
    );
  } catch (error) {
    showAlert((error as Error).message, 'err');
  }
  syncBusy.value = false;
}
async function repairMembers(): Promise<void> {
  const sp = scopeParams(scope.value);
  const scopeText = sp.group ? `当前群「${groupLabelOf(sp.group)}」` : '全部群';
  if (!await uiConfirm(
    `修复${scopeText}的历史错标？\n把有发言/近 30 天活跃却被标「已退出」的人改回在群，并按本群/跨群名片与 qun:QQ号 占位回填 QQ 号、合并同人占位档案。`,
  )) return;
  repairBusy.value = true;
  try {
    const res = await api<any>('/api/members/repair', {
      method: 'POST',
      body: JSON.stringify(sp.group ? { groupOpenid: sp.group } : { allGroups: true }),
    });
    groups.value = [];
    await loadMembers();
    showAlert(`修复完成：恢复在群 ${res.rejoined || 0} 人 · 回填 QQ 号 ${res.qqBackfilled || 0} 人 · 合并占位 ${res.placeholdersMerged || 0} 人`);
  } catch (error) {
    showAlert((error as Error).message, 'err');
  }
  repairBusy.value = false;
}
async function refreshGroupNames(): Promise<void> {
  namesBusy.value = true;
  try {
    const result = await api<any>('/api/groups/refresh', { method: 'POST', body: '{}' });
    groups.value = [];
    groupNamesTried.value = true;
    await loadMembers();
    const updated = (result && result.updated) || [];
    showAlert(
      updated.length ? `已刷新 ${updated.length} 个群名：${updated.map((g: any) => g.name).join('、')}` : '没拿到群名，先确认机器人还在群里、且有群信息权限',
      updated.length ? '' : 'err',
    );
  } catch (error) {
    showAlert((error as Error).message, 'err');
  }
  namesBusy.value = false;
}
async function exportCsv(): Promise<void> {
  try {
    const res = await fetch('/api/member/export.csv', { headers: { 'X-Local-Token': session.token } });
    if (res.status === 401) { showAlert('需要访问 Token', 'err'); return; }
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = '群友档案.csv';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  } catch (error) {
    showAlert((error as Error).message, 'err');
  }
}

// ---------- 详情抽屉 ----------
interface DetailGroup {
  groupOpenid: string; groupName?: string; card?: string; qunRole?: number;
  joinAt?: string; lastSpeakAt?: string; lastSeen?: string; leftAt?: string; kickedAt?: string;
  kickedBy?: string; leaveKind?: string; inGroup?: boolean; messageCount?: number;
}
interface DetailData {
  profile: any;
  member?: any;
  checkin?: any;
  checkinRank?: number;
  activeDays?: number;
  weekMessages?: number;
  monthMessages?: number;
  level?: number;
  levelName?: string;
  exp?: number;
  expCurrent?: number;
  expNext?: number;
  groups?: DetailGroup[];
  nameHistory?: { scene: string; changedAt: string; oldName: string; newName: string }[];
  changes?: { field: string; changedAt: string; oldValue: string; newValue: string; source?: string; groupName?: string; groupOpenid?: string }[];
  bindings?: { platform: string; playerName: string; uuid: string }[];
  commands?: { command: string; count: number; lastUsed: string }[];
  recentMessages?: { receivedAt: string; content: string }[];
  violations?: { createdAt: string; action: string; reason: string }[];
  events?: { receivedAt: string; eventType: string; summary: string }[];
  activity?: { date: string; count: number }[];
  gameStats?: Record<string, unknown>;
}
const drawer = reactive({
  open: false,
  key: '',
  loading: false,
  error: '',
  detail: null as DetailData | null,
  mute: null as MuteRow | null,
  openid: '',
  groupOpenid: '',
  title: '',
  sub: '',
  avatarOverride: '',
  // 编辑区
  note: '',
  tags: '',
  fav: false,
  muteDuration: '10m',
  muteReason: '',
  muteBusy: false,
  copied: '',
});
const avatarFile = ref<HTMLInputElement | null>(null);
function openDrawer(openid: string, scene: string): void {
  drawer.key = `${openid}|${scene}`;
  drawer.open = true;
}
function closeDrawer(): void {
  drawer.key = '';
  drawer.open = false;
}
async function openMemberDetail(openid: string, scene: string, groupOpenid?: string): Promise<void> {
  openDrawer(openid, scene);
  const scopeGroup = groupOpenid !== undefined ? groupOpenid : (scopeParams(scope.value).group || '');
  drawer.title = '群友档案';
  drawer.sub = groupLabelOf(scopeGroup) || (scene === 'c2c' ? '私聊' : '群聊');
  drawer.avatarOverride = '';
  drawer.loading = true;
  drawer.error = '';
  try {
    const url = `/api/member/detail?openid=${encodeURIComponent(openid)}&scene=${encodeURIComponent(scene || 'group')}` +
      (scopeGroup ? `&group=${encodeURIComponent(scopeGroup)}` : '');
    const data = await api<{ detail: DetailData; mute?: MuteRow | null }>(url);
    if (drawer.key !== `${openid}|${scene}`) return;
    drawer.detail = data.detail;
    drawer.mute = data.mute || null;
    drawer.openid = openid;
    drawer.groupOpenid = scopeGroup;
    const d = data.detail;
    const m = d.member || {};
    const primary = (d.profile.scene === 'c2c' ? (m.c2cName || m.name) : (m.groupName || m.name)) || m.name;
    drawer.title = primary || '未知群友';
    drawer.sub = `${groupLabelOf(scopeGroup) || (d.profile.scene === 'c2c' ? '私聊' : '群聊')}${m.qqUin ? ` · QQ ${m.qqUin}` : ''}`;
    drawer.note = d.profile.note || '';
    drawer.tags = parseTags(d.profile.tagsJson).join(', ');
    drawer.fav = Boolean(d.profile.favorite);
  } catch (error) {
    drawer.error = (error as Error).message;
  }
  drawer.loading = false;
}
const dMember = computed<any>(() => drawer.detail?.member || {
  name: '未知群友', scene: drawer.detail?.profile?.scene, messageCount: 0, points: 0,
  streak: 0, commandCount: 0, bindingCount: 0, violationCount: 0,
});
const dPrimary = computed(() => {
  const d = drawer.detail;
  if (!d) return '';
  const m = dMember.value;
  return (d.profile.scene === 'c2c' ? (m.c2cName || m.name) : (m.groupName || m.name)) || m.name || '';
});
const dProfileKey = computed(() => `${drawer.detail?.profile?.scene || 'group'}:${dMember.value.openid || drawer.openid || ''}`);
const dViewedGroup = computed<DetailGroup | null>(() => {
  const d = drawer.detail;
  if (!d || !drawer.groupOpenid) return null;
  return (d.groups || []).find((g) => g.groupOpenid === drawer.groupOpenid) || null;
});
const dGroupName = computed(() => (dViewedGroup.value && dViewedGroup.value.card) || dMember.value.groupName || (dMember.value.scene === 'group' ? dMember.value.name : ''));
const dC2cName = computed(() => dMember.value.c2cName || (dMember.value.scene === 'c2c' ? dMember.value.name : ''));
const dExpPct = computed(() => {
  const d = drawer.detail;
  if (!d) return 0;
  return d.expNext! > d.expCurrent! ? Math.max(0, Math.min(100, Math.round(((d.exp || 0) - d.expCurrent!) / (d.expNext! - d.expCurrent!) * 100))) : 100;
});
const dActivityMax = computed(() => Math.max(1, ...(drawer.detail?.activity || []).map((a) => a.count)));
const dNameHistory = computed(() => drawer.detail?.nameHistory || []);
const dChanges = computed(() => {
  const changes = drawer.detail?.changes || [];
  const fieldLabels: Record<string, string> = {
    groupName: '群名片', c2cName: 'QQ 名字', name: '昵称', qqUin: 'QQ 号', joinAt: '入群时间',
    lastSpeakAt: '最后发言', qunRole: '群身份', inGroup: '群状态',
  };
  const sourceLabels: Record<string, string> = {
    official: '同步官方名单', qun: 'Q群导入', event: '进/退群事件', sync: '同步对账', kick: '后台踢出', message: '聊天',
  };
  const order: string[] = [];
  const grouped = new Map<string, typeof changes>();
  for (const c of changes) {
    if (!grouped.has(c.field)) { grouped.set(c.field, []); order.push(c.field); }
    grouped.get(c.field)!.push(c);
  }
  return order.map((field) => ({
    field,
    label: fieldLabels[field] || field,
    rows: grouped.get(field)!.slice(0, 6).map((c) => ({ ...c, sourceLabel: sourceLabels[c.source || ''] || c.source || '' })),
    more: grouped.get(field)!.length > 6 ? grouped.get(field)!.length - 6 : 0,
  }));
});
async function copyText(text: string): Promise<void> {
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
      drawer.copied = text;
      setTimeout(() => { drawer.copied = ''; }, 1200);
    } else {
      showAlert(`这个浏览器不支持一键复制，请手动复制：${text}`);
    }
  } catch {
    showAlert(`复制失败，请手动选中复制：${text}`, 'err');
  }
}
async function saveProfile(): Promise<void> {
  const d = drawer.detail;
  if (!d) return;
  try {
    await api('/api/member/profile', {
      method: 'POST',
      body: JSON.stringify({
        openid: d.profile.openid,
        scene: d.profile.scene,
        note: drawer.note,
        tags: drawer.tags.split(/[,，\s]+/).filter(Boolean),
        favorite: drawer.fav,
      }),
    });
    showAlert('备注已保存');
    void loadMembers();
  } catch (error) {
    showAlert((error as Error).message, 'err');
  }
}
async function doMute(): Promise<void> {
  const target = drawer.openid || drawer.detail?.profile?.openid;
  const d = drawer.detail;
  if (!d || !target) return;
  drawer.muteBusy = true;
  try {
    await api('/api/mutes/mute', {
      method: 'POST',
      body: JSON.stringify({
        memberOpenid: target,
        memberName: dPrimary.value,
        duration: drawer.muteDuration.trim(),
        reason: drawer.muteReason.trim(),
      }),
    });
    showAlert(`已禁言 ${dPrimary.value || '该群友'}`);
    void loadMutes();
    await openMemberDetail(target, d.profile.scene);
  } catch (error) {
    showAlert((error as Error).message, 'err');
    drawer.muteBusy = false;
  }
}
async function doUnmute(): Promise<void> {
  const d = drawer.detail;
  const target = drawer.openid || d?.profile?.openid;
  if (!d || !target) return;
  drawer.muteBusy = true;
  try {
    await api('/api/mutes/unmute', {
      method: 'POST',
      body: JSON.stringify({ memberOpenid: target, memberName: dMember.value.name }),
    });
    showAlert(`已解除 ${dMember.value.name || '该群友'} 的禁言`);
    void loadMutes();
    await openMemberDetail(target, d.profile.scene);
  } catch (error) {
    showAlert((error as Error).message, 'err');
    drawer.muteBusy = false;
  }
}
async function refreshAvatar(): Promise<void> {
  if (!drawer.openid) { showAlert('先打开一个群友档案', 'err'); return; }
  try {
    const res = await api<{ url?: string }>('/api/member/avatar/refresh', { method: 'POST', body: JSON.stringify({ openid: drawer.openid }) });
    if (res.url) drawer.avatarOverride = res.url;
    showAlert('头像已刷新');
  } catch (error) {
    showAlert((error as Error).message, 'err');
  }
}
async function onAvatarFile(event: Event): Promise<void> {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = '';
  if (!file) return;
  if (!drawer.openid) { showAlert('先打开一个群友档案', 'err'); return; }
  if (file.size > 4 * 1024 * 1024) { showAlert('图片不能超过 4MB', 'err'); return; }
  try {
    const base64 = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || '').replace(/^data:[^;]+;base64,/, ''));
      reader.onerror = () => reject(new Error('读图失败'));
      reader.readAsDataURL(file);
    });
    const res = await api<{ url?: string }>('/api/member/avatar/upload', { method: 'POST', body: JSON.stringify({ openid: drawer.openid, data: base64 }) });
    if (res.url) drawer.avatarOverride = res.url;
    showAlert('头像已上传（本地保存，无需好友关系）');
  } catch (error) {
    showAlert((error as Error).message, 'err');
  }
}
function onAvatarError(openid: string): void {
  if (openid) failedAvatars.add(openid);
}
function onKeydown(event: KeyboardEvent): void {
  if (event.key === 'Escape' && drawer.open) closeDrawer();
}
onMounted(() => document.addEventListener('keydown', onKeydown));
onUnmounted(() => document.removeEventListener('keydown', onKeydown));

// ---------- 批量踢出 ----------
const kick = reactive({
  group: '',
  protectAdmins: true,
  includeLeft: false,
  lastSpeakDays: '',
  lastSeenDays: '',
  joinedBeforeDays: '',
  maxMessages: '',
  maxPoints: '',
  lastMcOnlineDays: '',
  neverSpoke: false,
  activityId: '',
  activityMode: 'signed',
  activities: [] as KickActivity[],
  rows: [] as KickRow[],
  picked: new Set<string>(),
  meta: { passwordRequired: false, confirmText: '确认踢出', maxPerRun: 200 },
  previewing: false,
  resultVisible: false,
  resultHint: '',
  previewHint: '填至少一个条件再点筛选（不填就直接列出全群在群成员）',
  // 二次确认
  confirmVisible: false,
  confirmCount: 0,
  confirmGroup: '',
  confirmNames: '',
  confirmText: '',
  confirmPassword: '',
  confirmHint: '',
  doing: false,
  // 密码
  passwordSet: '',
  passwordHint: '—',
});
const kickPickedCount = computed(() => kick.picked.size);
const kickAllChecked = computed({
  get: () => kick.rows.length > 0 && kick.rows.every((r) => kick.picked.has(r.openid)),
  set: (checked: boolean) => {
    kick.picked.clear();
    if (checked) for (const r of kick.rows) kick.picked.add(r.openid);
  },
});
async function kickLoadActivities(keep: string): Promise<void> {
  const group = kick.group;
  const current = keep;
  if (!group) { kick.activities = []; return; }
  try {
    const data = await api<{ activities?: KickActivity[] }>(`/api/activities?groupOpenid=${encodeURIComponent(group)}&limit=200`);
    kick.activities = data.activities || [];
  } catch {
    kick.activities = [];
  }
  if (!kick.activities.some((a) => String(a.id) === current)) kick.activityId = '';
}
watch(() => kick.group, () => { void kickLoadActivities(''); });
function kickCriteria(): Record<string, unknown> {
  const numOrUndef = (raw: string): number | undefined => {
    const text = raw.trim();
    if (text === '') return undefined;
    const n = Number(text);
    return isFinite(n) ? n : undefined;
  };
  const criteria: Record<string, unknown> = {
    neverSpoke: kick.neverSpoke,
    protectAdmins: kick.protectAdmins,
    includeLeft: kick.includeLeft,
  };
  const numeric: Record<string, number | undefined> = {
    lastSpeakDays: numOrUndef(kick.lastSpeakDays),
    lastSeenDays: numOrUndef(kick.lastSeenDays),
    joinedBeforeDays: numOrUndef(kick.joinedBeforeDays),
    maxMessages: numOrUndef(kick.maxMessages),
    maxPoints: numOrUndef(kick.maxPoints),
    lastMcOnlineDays: numOrUndef(kick.lastMcOnlineDays),
  };
  for (const [k, v] of Object.entries(numeric)) if (v !== undefined) criteria[k] = v;
  if (kick.activityId) {
    criteria.activityId = Number(kick.activityId);
    criteria.activityMode = kick.activityMode;
  }
  return criteria;
}
async function kickPreview(): Promise<void> {
  if (!kick.group) { showAlert('先在「批量管理」里选一个目标群', 'err'); return; }
  kick.previewing = true;
  try {
    const data = await api<any>('/api/members/kick/candidates', {
      method: 'POST',
      body: JSON.stringify({ groupOpenid: kick.group, criteria: kickCriteria() }),
    });
    kick.rows = data.rows || [];
    kick.picked.clear();
    kick.meta.passwordRequired = Boolean(data.passwordRequired);
    kick.meta.confirmText = data.confirmText || '确认踢出';
    kick.meta.maxPerRun = Number(data.maxPerRun) || 200;
    kick.passwordHint = data.passwordRequired ? '已设置：踢人时必须输入密码' : '未设置：只需输入「确认踢出」';
    kick.activities = data.activities || kick.activities;
    kick.resultVisible = true;
    const warn = (data.warnings || []).join(' · ');
    kick.resultHint =
      `符合条件 ${data.total || 0} 人` +
      (data.protectedCount ? ` · 管理员/群主保护 ${data.protectedCount} 人` : '') +
      (data.filterApplied === false ? ' · 没填条件：列出全部在群成员' : '') +
      (warn ? ` · ⚠ ${warn}` : '');
    kick.previewHint = `共 ${data.total || 0} 人符合 · 官方接口每批最多 ${data.officialBatchSize || 20} 人（自动分批）`;
  } catch (error) {
    showAlert((error as Error).message, 'err');
  }
  kick.previewing = false;
}
function openKickConfirm(groupOpenid: string, items: { openid: string; name: string }[]): void {
  if (!groupOpenid) { showAlert('先选目标群（「批量管理」里的群下拉）', 'err'); return; }
  if (!items.length) { showAlert('没有选中任何群友', 'err'); return; }
  if (items.length > (kick.meta.maxPerRun || 200)) {
    showAlert(`一次最多踢 ${kick.meta.maxPerRun || 200} 人，当前选了 ${items.length} 人`, 'err');
    return;
  }
  kickPendingItems.value = items;
  kick.confirmCount = items.length;
  kick.confirmGroup = `目标群：${groupLabelOf(groupOpenid) || groupOpenid.slice(-6)}`;
  kick.confirmNames = `名单：${items.slice(0, 30).map((it) => it.name || it.openid).join('、')}${items.length > 30 ? ` …等 ${items.length} 人` : ''}`;
  kick.confirmText = '';
  kick.confirmPassword = '';
  kick.confirmVisible = true;
}
// reactive 里放非序列化字段换独立 ref
const kickPendingGroup = ref('');
const kickPendingItems = ref<{ openid: string; name: string }[]>([]);
function kickFromTablePicked(): void {
  const items = [...picked.values()].map((p) => ({ openid: p.openid, name: p.name }));
  openKickConfirm(kick.group, items);
}
function kickFromCandidates(): void {
  const items = kick.rows.filter((r) => kick.picked.has(r.openid)).map((r) => ({ openid: r.openid, name: r.name || '' }));
  openKickConfirm(kick.group, items);
}
function kickCancelConfirm(): void {
  kickPendingItems.value = [];
  kick.confirmVisible = false;
}
function kickResetResult(): void {
  kick.rows = [];
  kick.picked.clear();
  kickPendingItems.value = [];
  kick.resultVisible = false;
  kick.confirmVisible = false;
  kick.previewHint = '填至少一个条件再点筛选（不填就直接列出全群在群成员）';
}
function kickClear(): void {
  kick.lastSpeakDays = '';
  kick.lastSeenDays = '';
  kick.joinedBeforeDays = '';
  kick.maxMessages = '';
  kick.maxPoints = '';
  kick.lastMcOnlineDays = '';
  kick.neverSpoke = false;
  kick.activityId = '';
  kickResetResult();
}
async function kickDo(): Promise<void> {
  const items = kickPendingItems.value;
  if (!items.length) return;
  const confirmText = kick.confirmText.trim();
  if (confirmText !== (kick.meta.confirmText || '确认踢出')) {
    showAlert(`请输入「${kick.meta.confirmText || '确认踢出'}」完成二次确认`, 'err');
    return;
  }
  kick.doing = true;
  try {
    const data = await api<any>('/api/members/kick', {
      method: 'POST',
      body: JSON.stringify({
        groupOpenid: kick.group,
        openids: items.map((it) => it.openid),
        confirm: confirmText,
        password: kick.confirmPassword,
      }),
    });
    const removed = data.removed || [];
    const failed = data.failed || [];
    let msg = `已踢出 ${removed.length} 人（官方分 ${data.batches || 0} 批，每批最多 20 人）`;
    if (failed.length) {
      msg += `\n失败 ${failed.length} 人：${failed.slice(0, 3).map((f: any) => `${String(f.openid).slice(0, 10)}… ${f.error}`).join('；')}`;
    }
    showAlert(msg, failed.length ? 'err' : '');
    kick.confirmHint = msg;
    if (failed.length === 0) kick.confirmVisible = false;
    kickPendingItems.value = [];
    picked.clear();
    kick.picked.clear();
    void loadMembers();
  } catch (error) {
    showAlert((error as Error).message, 'err');
  }
  kick.doing = false;
}
async function kickSavePassword(): Promise<void> {
  const value = kick.passwordSet.trim();
  try {
    const data = await api<any>('/api/settings', { method: 'POST', body: JSON.stringify({ memberAdmin: { kickPassword: value } }) });
    const set = Boolean(data.settings && data.settings.memberAdmin && data.settings.memberAdmin.kickPassword);
    kick.passwordHint = set ? '已设置：踢人时必须输入密码' : '未设置：只需输入「确认踢出」';
    kick.meta.passwordRequired = set;
    kick.passwordSet = '';
    showAlert(set ? '踢人确认密码已保存' : '踢人确认密码已清除');
  } catch (error) {
    showAlert((error as Error).message, 'err');
  }
}

// ---------- Q 群导入 ----------
const QUN_COOKIE_KEY = 'qqbot.qun.cookie';
const QUN_GROUPCODE_KEY = 'qqbot.qun.groupcode';
const qun = reactive({
  visible: false,
  mode: 'cookie' as 'cookie' | 'text',
  group: '',
  groupCode: '',
  dryRun: true,
  remember: false,
  cookie: '',
  bkn: '',
  curl: '',
  text: '',
  probing: false,
  pulling: false,
  reconcileBusy: false,
  probeResult: '' as string,
  probeDebug: '' as string,
  probeOk: false,
  // 导入结果
  resultCells: [] as { label: string; value: number }[],
  resultWarning: '',
  resultNoHit: '',
  resultDebug: '',
  resultPulled: 0,
  resultComplete: true as boolean,
  resultSession: null as { uins: number; batches: number } | null,
  resultSamples: [] as { label: string; action: string; uin: string }[],
  resultDryRun: false,
  resultError: '',
});
const cookieInfo = computed(() => {
  const text = String(qun.cookie || '').replace(/\r/g, '\n').trim().replace(/^[`"']+|[`"']+$/g, '');
  const lines = text ? text.split('\n').map((line) => line.trim()).filter(Boolean) : [];
  let hit: string | null = null;
  for (const line of lines) {
    if (/^cookie\s*:/i.test(line)) { hit = line.replace(/^cookie\s*:\s*/i, ''); break; }
  }
  const joined = (hit || lines.join('; ')).trim();
  const map: Record<string, string> = {};
  joined.split(';').forEach((part) => {
    const at = part.indexOf('=');
    if (at <= 0) return;
    const key = part.slice(0, at).trim().toLowerCase();
    if (!(key in map)) map[key] = part.slice(at + 1).trim();
  });
  const uin = String(map.uin || map.o_uin || map.p_uin || map.uin2 || '').replace(/^o/i, '').replace(/\D/g, '');
  const skey = map.skey || map.p_skey || map.skey2 || '';
  return { uin, skey, hasCookie: Boolean(joined) };
});
function maskSkey(value: string): string {
  const text = String(value || '');
  if (text.length <= 8) return text ? `${text.slice(0, 2)}***` : '';
  return `${text.slice(0, 4)}…${text.slice(-3)}`;
}
const cookieHintClass = computed(() => {
  const info = cookieInfo.value;
  if (!info.hasCookie) return 'qun-cookie-hint';
  return info.uin && info.skey ? 'qun-cookie-hint ok' : 'qun-cookie-hint bad';
});
function rememberQunGroupCode(): void {
  const code = qun.groupCode.trim();
  try {
    if (/^\d{5,12}$/.test(code)) localStorage.setItem(QUN_GROUPCODE_KEY, code);
    else localStorage.removeItem(QUN_GROUPCODE_KEY);
  } catch { /* 隐身模式下存不了 */ }
}
function recallQunGroupCode(): string {
  try { return localStorage.getItem(QUN_GROUPCODE_KEY) || ''; } catch { return ''; }
}
function syncQunRemember(): void {
  try {
    if (qun.remember) localStorage.setItem(QUN_COOKIE_KEY, qun.cookie);
    else localStorage.removeItem(QUN_COOKIE_KEY);
  } catch { /* ignore */ }
}
function openQunTarget(): void {
  const code = qun.groupCode.trim();
  window.open(`https://qun.qq.com/member.html${code ? `#gid=${encodeURIComponent(code)}` : ''}`, '_blank', 'noopener');
}
async function readClipboardToCookie(): Promise<void> {
  try {
    if (!navigator.clipboard || !navigator.clipboard.readText) throw new Error('no-api');
    const text = await navigator.clipboard.readText();
    if (!text || !text.trim()) throw new Error('剪贴板是空的');
    qun.cookie = text.trim();
  } catch (error) {
    showAlert(`读不到剪贴板：浏览器要 https / localhost 才允许，手动 Ctrl+V 贴进来也一样${(error as Error).message === '剪贴板是空的' ? '（现在是空的）' : ''}`, 'err');
  }
}
function qunBknValue(): number | undefined {
  const raw = (qun.bkn || '').trim();
  if (!raw) return undefined;
  const n = Number(raw);
  return isFinite(n) && n > 0 ? Math.trunc(n) : undefined;
}
async function openQunImport(): Promise<void> {
  qun.visible = true;
  const list = await fetchGroups();
  const keep = qun.group || scopeParams(scope.value).group || '';
  qun.group = keep && list.some((g) => g.groupOpenid === keep) ? keep : (list[0]?.groupOpenid || '');
  const found = list.find((g) => g.groupOpenid === qun.group);
  if (found?.groupCode) {
    qun.groupCode = found.groupCode;
    rememberQunGroupCode();
  } else if (!qun.groupCode.trim()) {
    qun.groupCode = recallQunGroupCode();
  }
  qun.resultCells = [];
  qun.probeResult = '';
  qun.probeDebug = '';
  try {
    const saved = localStorage.getItem(QUN_COOKIE_KEY);
    if (saved && !qun.cookie.trim()) {
      qun.cookie = saved;
      qun.remember = true;
    }
  } catch { /* ignore */ }
}
function onQunGroupChange(): void {
  const found = groups.value.find((g) => g.groupOpenid === qun.group);
  if (found?.groupCode) {
    qun.groupCode = found.groupCode;
    rememberQunGroupCode();
  } else if (!qun.groupCode.trim()) {
    qun.groupCode = recallQunGroupCode();
  }
}
async function probeQunLogin(): Promise<void> {
  if (!qun.group) { showAlert('先选一个群', 'err'); return; }
  if (!qun.cookie.trim() && !qun.curl.trim()) { showAlert('先把 Cookie 贴上（或粘一段 cURL）', 'err'); return; }
  qun.probing = true;
  qun.probeResult = '';
  qun.probeDebug = '';
  try {
    const data = await api<any>('/api/members/qun/probe', {
      method: 'POST',
      body: JSON.stringify({ groupOpenid: qun.group, groupCode: qun.groupCode.trim(), cookie: qun.cookie.trim(), bkn: qunBknValue(), curl: qun.curl.trim() }),
    });
    const sample = (data.sample || []).map((row: any) => `${row.label || row.uin}${row.uin ? `（${row.uin}）` : ''}`).join('、');
    qun.probeOk = Boolean(data.total);
    qun.probeResult = data.total
      ? `登录可用 · 群 ${data.groupCode} 共 ${num(data.total)} 人${data.uin ? `，当前 QQ ${data.uin}` : ''}${sample ? `。前几位：${sample}` : ''}`
      : `登录通了，但接口回 0 人：${data.hint || '群号或权限不对'}`;
    qun.probeDebug = data.debug || '';
  } catch (error) {
    qun.probeOk = false;
    const err = error as any;
    qun.probeResult = err.message || String(error);
    qun.probeDebug = err.data?.debug || '';
  }
  qun.probing = false;
}
function renderQunResult(data: any, dryRun: boolean): void {
  const result = data.result || {};
  qun.resultCells = [
    ['名单人数', result.fetched], ['新建档案', result.added], ['认领老档案', result.claimed],
    ['补 QQ 号', result.updated], ['改回在群', result.rejoined], ['标成退群', result.left],
  ].map(([label, value]) => ({ label: label as string, value: Number(value) || 0 }));
  qun.resultWarning = data.warning || '';
  qun.resultNoHit = !result.fetched
    ? `一条都没认出来。${data.pulled ? '' : '检查登录能用、拉取却是 0，基本是接口没给成员——群号不对，或者当前登录的 QQ 不是这个群的管理员。'}可以先用方式②把名单贴进来，效果一样。`
    : '';
  qun.resultDebug = data.debug || '';
  qun.resultPulled = data.pulled || 0;
  qun.resultComplete = data.complete !== false;
  qun.resultSession = data.session && !dryRun ? { uins: data.session.uins, batches: data.session.batches } : null;
  qun.resultSamples = (result.samples || []).map((row: any) => ({
    label: row.label,
    action: row.action === 'added' ? '新建' : row.action === 'claimed' ? '认领' : '更新',
    uin: row.uin,
  }));
  qun.resultDryRun = dryRun;
  qun.resultError = '';
}
async function runQunImport(kind: 'cookie' | 'text'): Promise<void> {
  if (!qun.group) { showAlert('先选一个群', 'err'); return; }
  const dryRun = qun.dryRun;
  const payload: Record<string, unknown> = {
    groupOpenid: qun.group,
    groupCode: qun.groupCode.trim(),
    dryRun,
  };
  qun.pulling = true;
  try {
    let data: any;
    if (kind === 'cookie') {
      payload.cookie = qun.cookie.trim();
      payload.bkn = qunBknValue();
      payload.curl = qun.curl.trim();
      if (!payload.cookie && !payload.curl) throw new Error('贴 Cookie 或粘一段 cURL，至少给一个');
      data = await api<any>('/api/members/qun/pull', { method: 'POST', body: JSON.stringify(payload) });
    } else {
      payload.text = qun.text;
      data = await api<any>('/api/members/qun/import', { method: 'POST', body: JSON.stringify(payload) });
    }
    renderQunResult(data, dryRun);
    if (!dryRun) { syncQunRemember(); groups.value = []; void loadMembers(); }
  } catch (error) {
    const err = error as any;
    qun.resultCells = [];
    qun.resultError = err.message || String(error);
    qun.resultDebug = err.data?.debug || '';
  }
  qun.pulling = false;
}
async function qunReconcile(): Promise<void> {
  if (!qun.group) { showAlert('先选一个群', 'err'); return; }
  if (!await uiConfirm('按累积的全部导入名单统一标记本群已退出的人？只影响当前这个群，其他群不受影响。')) return;
  qun.reconcileBusy = true;
  try {
    const res = await api<any>('/api/members/qun/import', {
      method: 'POST',
      body: JSON.stringify({ action: 'reconcile', groupOpenid: qun.group }),
    });
    qun.resultCells = [];
    qun.resultWarning = '';
    qun.resultNoHit = '';
    qun.resultDebug = '';
    qun.resultError = '';
    qun.resultPulled = 0;
    qun.resultSession = null;
    qun.resultSamples = [];
    qun.resultNoHit = '';
    qun.resultWarning = `已按累积的 ${num(res.fetched || 0)} 人名单（${res.batches || 0} 次导入）统一对账：${res.skipped || `本群标记已退出 ${res.left || 0} 人`}`;
    groups.value = [];
    await loadMembers();
  } catch (error) {
    showAlert((error as Error).message, 'err');
  }
  qun.reconcileBusy = false;
}

onMounted(() => {
  void loadMembers();
});
</script>

<template>
  <section class="tab">
    <div class="section">
      <div class="btn-row" style="justify-content: space-between">
        <h2 style="margin: 0">群友档案</h2>
        <div class="btn-row">
          <button class="btn sm primary" :disabled="fetchBusy" title="一键获取官方群成员名单存进数据库：名单里有的补档并标「在群」、资料变了记变更历史；整份名单拉齐后才标名单里没有的人「已退出」（只影响当前群）" @click="fetchAllMembers">
            {{ fetchBusy ? '获取中…' : '⚡ 一键获取群成员' }}
          </button>
          <button class="btn sm" :disabled="syncBusy" title="按官方完整群成员名单一次性对账" @click="syncMembers">
            {{ syncBusy ? '同步中…' : '同步群成员' }}
          </button>
          <button class="btn sm" :disabled="repairBusy" title="一键修复历史错标" @click="repairMembers">
            {{ repairBusy ? '修复中…' : '🔧 修复错标与 QQ 号' }}
          </button>
          <button class="btn sm" title="从 qun.qq.com（Q 群管家）补 QQ 号 / 群名片 / 入群时间 / 最后发言" @click="openQunImport">从 Q群 导入</button>
          <button class="btn sm" :disabled="namesBusy" title="调官方接口把群名刷新到本地（拿不到就用尾号）" @click="refreshGroupNames">刷新群名</button>
          <button class="btn sm" @click="exportCsv">导出 CSV</button>
          <button class="btn sm" @click="refresh">刷新</button>
        </div>
      </div>

      <div class="grid" style="margin-top: 10px">
        <div class="card">
          <h3>档案总数</h3>
          <div class="stat">{{ members.cache.length }}</div>
          <div class="hint">{{ statTotalHint }}</div>
        </div>
        <div class="card">
          <h3>在群 / 已退群</h3>
          <div class="stat">{{ members.stats.active }} / {{ members.stats.left }}</div>
          <div class="hint">退群不删档，历史发言还在</div>
        </div>
        <div class="card">
          <h3>覆盖群聊</h3>
          <div class="stat">{{ statGroups }}</div>
          <div class="hint">见过的群（另含私聊）</div>
        </div>
        <div class="card">
          <h3>总发言</h3>
          <div class="stat">{{ statMessages }}</div>
          <div class="hint">当前筛选的发言数</div>
        </div>
        <div class="card">
          <h3>积分总额</h3>
          <div class="stat">{{ statPoints }}</div>
          <div class="hint">当前筛选的积分</div>
        </div>
        <div class="card">
          <h3>MC 绑定</h3>
          <div class="stat">{{ statBindings }}</div>
          <div class="hint">Java + 基岩角色</div>
        </div>
        <div class="card">
          <h3>收藏</h3>
          <div class="stat">{{ statFav }}</div>
          <div class="hint">标记重点关注</div>
        </div>
      </div>

      <!-- Q 群导入面板 -->
      <div v-if="qun.visible" class="card qun-import">
        <div class="btn-row" style="justify-content: space-between">
          <h3 style="margin: 0">从 Q 群管家补档案</h3>
          <button class="btn sm" @click="qun.visible = false">收起</button>
        </div>
        <div class="hint" style="margin-top: 6px">
          机器人只拿得到 <span class="mono">OpenID</span>，Q 群管家（<span class="mono">qun.qq.com/member.html#gid=群号</span>）才有
          <b>QQ 号</b>、群名片、入群时间、群内最后发言、身份。两种拿法：① 贴一次 Cookie 由服务端分页拉全员（最快）；
          ② 把成员列表复制 / 导出后整段贴进来（不碰 Cookie）。
          <br>「从 Q群 导入」每次只把名单里的人标「在群」并累积名单，不会在中途标退群；全部页 / 多次导入完成后点「✅ 全部导入完成，统一标记退群」，按累积的完整名单一次性判断本群已退出的人（只影响当前群，其他群不受影响）。
        </div>
        <div class="member-toolbar">
          <select v-model="qun.group" title="要补哪个群的档案" @change="onQunGroupChange">
            <option v-if="!groups.length" value="">（还没有群记录，先在群里正常聊一句）</option>
            <option v-for="g in groups" :key="g.groupOpenid" :value="g.groupOpenid">
              {{ groupLabel(g) }}{{ g.groupCode ? `（${g.groupCode}）` : '' }}
            </option>
          </select>
          <input v-model="qun.groupCode" type="text" placeholder="群号（#gid= 后面那串）" @input="rememberQunGroupCode">
          <button class="btn sm" type="button" :disabled="qun.reconcileBusy" title="全部「从 Q群 导入」请求完成后点一次：按累积的完整名单统一标记本群已退出的人" @click="qunReconcile">
            ✅ 全部导入完成，统一标记退群
          </button>
          <label><input v-model="qun.dryRun" type="checkbox"> 只预览不写库</label>
        </div>
        <div class="qun-modes">
          <button class="qun-mode" :class="{ active: qun.mode === 'cookie' }" @click="qun.mode = 'cookie'">① 贴 Cookie 直连</button>
          <button class="qun-mode" :class="{ active: qun.mode === 'text' }" @click="qun.mode = 'text'">② 粘贴成员列表</button>
        </div>
        <div v-if="qun.mode === 'cookie'">
          <div class="qun-steps">
            <span>① <button class="link-btn" @click="openQunTarget">打开 Q群管家</button>登录要同步的那个群</span>
            <span>② F12 → Network → 点任意一条 <span class="mono">qun.qq.com</span> 请求 → Request Headers 里 <span class="mono">Cookie</span> 整行复制</span>
            <span>③ 粘到下面（<button class="link-btn" @click="readClipboardToCookie">直接读剪贴板</button>也行），先点「检查登录」</span>
          </div>
          <div class="field">
            <label>Cookie（整行，带 <span class="mono">uin</span> 与 <span class="mono">skey</span>；前缀、换行、引号都会被自动去掉）</label>
            <textarea v-model="qun.cookie" placeholder="uin=o0123456789; skey=@AbCdEfGh..."></textarea>
          </div>
          <div :class="cookieHintClass">
            <template v-if="!cookieInfo.hasCookie">还没填。点上面「打开 Q群管家」登录，抄一行 Cookie 过来就行。</template>
            <template v-else-if="cookieInfo.uin && cookieInfo.skey">
              已识别：<span class="mono">{{ ['QQ ' + cookieInfo.uin, 'skey ' + maskSkey(cookieInfo.skey)].join(' · ') }}</span>，可以点「检查登录」或直接「拉取并导入」
            </template>
            <template v-else>
              识别到 <span class="mono">{{ ['QQ ' + cookieInfo.uin, 'skey ' + maskSkey(cookieInfo.skey)].filter((s) => !s.endsWith(' ')).join(' · ') || '空' }}</span>，
              还缺 <template v-if="!cookieInfo.uin"><span class="mono">uin</span> </template><template v-if="!cookieInfo.skey"><span class="mono">skey</span></template>
              ：要复制 Cookie <b>整行</b>，不是某一段
            </template>
          </div>
          <div class="field" style="max-width: 360px">
            <label>bkn（可选：网页请求里 <span class="mono">bkn=</span> 后面那串数字，留空自动从 skey 算）</label>
            <input v-model="qun.bkn" type="text" placeholder="1564303409" autocomplete="off" inputmode="numeric">
          </div>
          <details class="qun-curl">
            <summary>一直拉 0？改贴 cURL（浏览器原样请求，最不容易被拒）</summary>
            <div class="field">
              <label>F12 → Network → 右键 <span class="mono">search_group_members</span> → Copy → <b>Copy as cURL (bash)</b> → 整段贴进来；此时上面的 Cookie 可以不填，群号以你填的为准</label>
              <textarea v-model="qun.curl" placeholder="curl 'https://qun.qq.com/cgi-bin/qun_mgr/search_group_members' -H 'cookie: uin=o…; skey=@…' --data-raw 'gc=1105621074&st=0&end=40&sort=0&bkn=1564303409'"></textarea>
            </div>
          </details>
          <div class="btn-row">
            <button class="btn primary" :disabled="qun.pulling" @click="runQunImport('cookie')">{{ qun.pulling ? '处理中…' : '拉取并导入' }}</button>
            <button class="btn" :disabled="qun.probing" @click="probeQunLogin">{{ qun.probing ? '检查中…' : '检查登录' }}</button>
            <label class="qun-remember"><input v-model="qun.remember" type="checkbox" @change="syncQunRemember"> 记住 Cookie（只存这台浏览器）</label>
            <span class="hint">Cookie 只在这次请求里用，不落库、不进日志；过期了重贴一次。</span>
          </div>
          <div v-if="qun.probeResult" class="qun-probe" :style="qun.probeOk ? '' : 'color: var(--red)'">
            {{ qun.probeResult }}
            <div v-if="qun.probeDebug" class="mono" style="color: var(--muted)">{{ qun.probeDebug }}</div>
          </div>
        </div>
        <div v-else>
          <div class="field">
            <label>成员列表：JSON 数组，或每行「QQ号,群名片,昵称,身份,入群时间,最后发言」（逗号 / Tab / 多空格都行，首行有表头会自动认）</label>
            <textarea v-model="qun.text" placeholder="123456789,南瓜,南瓜头,群主,2024-03-01 12:00:00,2026-12-09 20:00:00"></textarea>
          </div>
          <div class="btn-row">
            <button class="btn primary" :disabled="qun.pulling" @click="runQunImport('text')">{{ qun.pulling ? '处理中…' : '解析并导入' }}</button>
            <span class="hint">认领规则：先按 QQ 号对；对不上就看本群有没有同名群名片 / 昵称的老档案，有就认领，没有再新建。</span>
          </div>
        </div>
        <div v-if="qun.resultError" class="hint" style="color: var(--red)">
          {{ qun.resultError }}
          <div v-if="qun.resultDebug" class="mono" style="color: var(--muted)">{{ qun.resultDebug }}</div>
        </div>
        <div v-else-if="qun.resultCells.length">
          <div class="qun-stat">
            <div v-for="cell in qun.resultCells" :key="cell.label">{{ cell.label }}<b>{{ num(cell.value) }}</b></div>
          </div>
          <div v-if="qun.resultWarning" class="hint" style="color: var(--orange)">{{ qun.resultWarning }}</div>
          <div v-if="qun.resultNoHit" class="hint" style="color: var(--red)">{{ qun.resultNoHit }}</div>
          <div v-if="qun.resultDebug" class="qun-probe">
            <b>接口原话</b>（排错用，可以整段发我）：<br><span class="mono">{{ qun.resultDebug }}</span>
          </div>
          <div v-if="qun.resultPulled" class="hint">Q 群名单 {{ num(qun.resultPulled) }} 人{{ qun.resultComplete ? '' : '（这次没拉全，可继续分批导入）' }}</div>
          <div v-if="qun.resultSession" class="hint" style="color: var(--accent)">
            已累积 {{ num(qun.resultSession.uins) }} 人 / {{ qun.resultSession.batches }} 次导入。全部导完后点「✅ 全部导入完成，统一标记退群」，才算一次完整对账。
          </div>
          <div v-if="qun.resultSamples.length" class="qun-sample">
            前 {{ qun.resultSamples.length }} 条：
            <template v-for="(s, i) in qun.resultSamples" :key="i">
              <code>{{ s.label }}</code>（{{ s.action }} · {{ s.uin }}）<template v-if="i < qun.resultSamples.length - 1">、</template>
            </template>
          </div>
          <div class="hint" :style="qun.resultDryRun ? 'color: var(--orange)' : ''">
            {{ qun.resultDryRun ? '这是预览，一行都没写进去。确认没问题就取消勾选「只预览不写库」再点一次。' : '已经写进档案，列表马上刷新。' }}
          </div>
        </div>
      </div>

      <div class="member-toolbar">
        <input v-model="search" type="search" placeholder="搜索昵称 / 备注 / 标签 / 群名">
        <select v-model="scope" title="按群 / 私聊分类查看">
          <option value="">全部群聊与私聊</option>
          <option value="c2c">只看私聊</option>
          <option value="left">只看已退群</option>
          <option value="all">全部（含已退群）</option>
          <option v-for="opt in scopeOptions" :key="opt.value" :value="opt.value" :title="opt.title">{{ opt.label }}</option>
        </select>
        <select v-model="sortKey">
          <option value="messages">按发言数</option>
          <option value="points">按总积分</option>
          <option value="recent">按最近活跃</option>
          <option value="commands">按命令数</option>
        </select>
        <label><input v-model="favOnly" type="checkbox">仅收藏</label>
        <label><input v-model="boundOnly" type="checkbox">已绑 MC</label>
      </div>

      <div class="card table-wrap" style="margin-top: 10px">
        <table class="member-table compact">
          <thead>
            <tr>
              <th class="pick-cell"><input v-model="pickAllChecked" type="checkbox" title="全选当前页"></th>
              <th>群友 / QQ</th>
              <th>状态 / 所在群</th>
              <th>发言</th>
              <th>总积分</th>
              <th>等级</th>
              <th>命令</th>
              <th>MC</th>
              <th>最后发言</th>
              <th>最近出现</th>
              <th>收藏</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="!pageRows.length">
              <td colspan="11">没有符合条件的群友</td>
            </tr>
            <tr
              v-for="m in pageRows"
              :key="`${m.openid}|${m.scene}`"
              :class="{ picked: picked.has(`${m.openid}|${m.scene}`) }"
              @click="openMemberDetail(m.openid, m.scene)"
            >
              <td class="pick-cell" @click.stop>
                <input
                  type="checkbox"
                  :checked="picked.has(`${m.openid}|${m.scene}`)"
                  @change="($event.target as HTMLInputElement).checked
                    ? picked.set(`${m.openid}|${m.scene}`, { openid: m.openid, scene: m.scene, name: m.groupName || m.c2cName || m.name || '' })
                    : picked.delete(`${m.openid}|${m.scene}`)"
                >
              </td>
              <td>
                <div class="member-who">
                  <img
                    v-if="m.openid && !isPlaceholderOpenid(m.openid) && !failedAvatars.has(m.openid)"
                    class="avatar avatar-img"
                    :src="avatarUrl(m.openid)"
                    :alt="initialOf(m.groupName || m.c2cName || m.name || '')"
                    loading="lazy"
                    referrerpolicy="no-referrer"
                    @error="onAvatarError(m.openid)"
                  >
                  <div v-else class="avatar" :class="avatarClass(m.groupName || m.c2cName || m.name || '')">
                    {{ initialOf(m.groupName || m.c2cName || m.name || '') }}
                  </div>
                  <div>
                    <b>{{ m.groupName || m.c2cName || m.name || '某位群友' }}</b>
                    <span v-if="isPlaceholderOpenid(m.openid)" class="tag orange" title="只从 Q群 导入了名单，还没和真实 OpenID 对上">无 OpenID</span>
                    <span v-if="!m.qqUin" class="tag" title="没有记录 QQ 号（点「从 Q群 导入」可以补上）">无 QQ 号</span>
                    <span
                      v-if="(Number(m.groupCount) || 0) > 0 && (Number(m.activeGroups) || 0) === 0"
                      class="tag"
                      :class="Number(m.kickedGroups) ? 'red' : 'ghost'"
                      :title="Number(m.kickedGroups) ? '被管理员 / 机器人踢出去的（档案与历史发言保留）' : '自己退群的（档案与历史发言保留）'"
                    >{{ Number(m.kickedGroups) ? '已被踢出' : '已退出' }}</span>
                    <span v-if="members.muteCache[m.openid]" class="tag orange" title="禁言中">禁言中</span>
                    <span
                      v-if="m.groupName && m.c2cName && m.c2cName !== m.groupName"
                      class="tag"
                      title="同一人的另一个名字"
                    >{{ m.scene === 'c2c' ? `群名片 ${m.groupName}` : `QQ名字 ${m.c2cName}` }}</span>
                    <span v-if="m.nameChanges" class="tag" title="点开看改名记录">改名×{{ m.nameChanges }}</span>
                    <div class="member-note">
                      {{ m.qqUin ? `QQ ${m.qqUin} · ` : '' }}{{ m.note || `Lv.${memberLevel(Number(m.exp) || 0).level} ${memberLevel(Number(m.exp) || 0).name}` }}
                      <span v-for="t in parseTags(m.tagsJson).slice(0, 3)" :key="t" class="tag">{{ t }}</span>
                    </div>
                  </div>
                </div>
              </td>
              <td>
                <span class="tag" :class="rowStatus(m).cls" :title="rowStatus(m).title">{{ rowStatus(m).text }}</span>
                <template v-for="(g, gi) in groupChips(m).slice(0, 2)" :key="gi">
                  <span class="tag" :class="chipClass(g.flag)" :title="g.name + chipSuffix(g.flag)">{{ g.name }}</span>
                </template>
                <span v-if="groupChips(m).length > 2" class="tag" :title="groupChips(m).map((g) => g.name + (g.flag === '+' ? '' : g.flag === 'x' ? '（已被踢出）' : '（已退出）')).join(' / ')">+{{ groupChips(m).length - 2 }}</span>
                <span v-if="m.c2cName" class="tag orange" title="私聊过">私聊</span>
              </td>
              <td class="mono">{{ m.messageCount || 0 }}</td>
              <td class="mono">{{ m.points || 0 }}</td>
              <td class="mono">Lv.{{ memberLevel(Number(m.exp) || 0).level }}</td>
              <td class="mono">{{ m.commandCount || 0 }}</td>
              <td>
                <span v-if="m.bindingCount" class="tag green">×{{ m.bindingCount }}</span>
                <span v-else class="tag">—</span>
              </td>
              <td class="mono" style="font-size: 11px">{{ shortTime(m.lastSpeakAt || m.lastSeen).slice(5, 16) }}</td>
              <td class="mono" style="font-size: 11px">{{ shortTime(m.lastSeen).slice(5, 16) }}</td>
              <td @click.stop>
                <button class="star" :class="{ on: m.favorite }" title="切换收藏" @click="toggleStar(m)">{{ m.favorite ? '★' : '☆' }}</button>
              </td>
            </tr>
          </tbody>
        </table>
        <PagerBar
          :page="page"
          :size="size"
          :pages="pages"
          :total="filtered.length"
          unit="位"
          @update:page="(p: number) => { page = p; }"
          @update:size="onSizeChange"
        />
      </div>

      <div class="member-batch">
        <span>已选 <b>{{ pickCount }}</b> 人（表头可全选当前页，翻页累加）</span>
        <button class="btn sm danger" :disabled="pickCount === 0" @click="kickFromTablePicked">批量踢出所选</button>
        <button class="btn sm" @click="picked.clear()">清空选择</button>
        <span class="hint">目标群在下面「批量管理」的群下拉里选；踢出前要二次确认（可设密码）</span>
      </div>
      <div class="hint">
        点击任意一行查看完整档案（ID / 签到 / 命令 / 活跃 / 绑定 / 发言 / 每项资料的变更历史）
      </div>
      <div class="hint">
        进群 / 退群实时更新档案与新人欢迎，需在 QQ 开放平台「事件订阅与回调地址」勾选「其他群友状态事件」（群用户添加 / 群用户移除），并在
        <span class="mono">.env</span> 的 <span class="mono">QQBOT_INTENTS</span> 里加上
        <span class="mono">GROUP_MEMBER</span>（官方名 <span class="mono">GROUP_MEMBER_EVENT</span> 也认；Webhook 模式只需平台勾选事件）后重启；
        没订阅也能点「同步群成员」按官方名单对账（官方名单里没有的人标为已退群）。
        QQ 号 / 入群时间 / 群内最后发言官方接口不提供，点「从 Q群 导入」用 qun.qq.com 的名单补。
      </div>

      <!-- 批量管理 -->
      <div class="card" style="margin-top: 12px">
        <div class="btn-row" style="justify-content: space-between">
          <h3 style="margin: 0">批量管理 · 按维度筛人踢出</h3>
          <span class="hint">官方接口单次最多 20 人（超过自动分批）；踢出后档案保留标「已被踢出」，自己退的标「已退出」</span>
        </div>
        <div class="member-toolbar" style="margin-top: 8px">
          <select v-model="kick.group" title="要对哪个群踢人" style="min-width: 260px">
            <option v-if="!groups.length" value="">还没见到任何群</option>
            <option v-for="g in groups" :key="g.groupOpenid" :value="g.groupOpenid">
              {{ groupLabel(g) }}（在群 {{ g.memberCount || 0 }} · 已退 {{ g.leftCount || 0 }}）
            </option>
          </select>
          <label><input v-model="kick.protectAdmins" type="checkbox"> 保护管理员 / 群主</label>
          <label><input v-model="kick.includeLeft" type="checkbox"> 也筛已退群 / 已被踢的</label>
        </div>
        <div class="settings-grid" style="margin-top: 10px">
          <div class="field">
            <label>最后发言早于 N 天前</label>
            <input v-model="kick.lastSpeakDays" type="number" min="1" placeholder="例如 30">
          </div>
          <div class="field">
            <label>最近活跃早于 N 天前</label>
            <input v-model="kick.lastSeenDays" type="number" min="1" placeholder="例如 30">
          </div>
          <div class="field">
            <label>入群早于 N 天前（Q群导入才有入群时间）</label>
            <input v-model="kick.joinedBeforeDays" type="number" min="1" placeholder="例如 90">
          </div>
          <div class="field">
            <label>本群发言 ≤ N</label>
            <input v-model="kick.maxMessages" type="number" min="0" placeholder="例如 5">
          </div>
          <div class="field">
            <label>总积分 ≤ N</label>
            <input v-model="kick.maxPoints" type="number" min="0" placeholder="例如 10">
          </div>
          <div class="field">
            <label>MC 最后上线早于 N 天前（只筛绑了 MC 的）</label>
            <input v-model="kick.lastMcOnlineDays" type="number" min="1" placeholder="例如 60">
          </div>
          <div class="field">
            <label>活动报名（是否报名某个活动）</label>
            <div class="kick-inline">
              <select v-model="kick.activityId">
                <option value="">（不按活动筛）</option>
                <option v-for="a in kick.activities" :key="a.id" :value="String(a.id)">
                  #{{ a.id }} {{ a.title }}（{{ a.status || '' }} · {{ String(a.startAt || '').slice(5, 10) }}）
                </option>
              </select>
              <select v-model="kick.activityMode">
                <option value="signed">报名了</option>
                <option value="notSigned">没报名</option>
              </select>
            </div>
          </div>
          <div class="field">
            <label>其他</label>
            <label class="kick-check"><input v-model="kick.neverSpoke" type="checkbox"> 从未在本群发言（本群发言 = 0）</label>
          </div>
        </div>
        <div class="btn-row" style="margin-top: 4px">
          <button class="btn primary sm" :disabled="kick.previewing" @click="kickPreview">{{ kick.previewing ? '筛选中…' : '筛选候选人' }}</button>
          <button class="btn sm" @click="kickClear">清空条件</button>
          <span class="hint">{{ kick.previewHint }}</span>
        </div>
        <div v-if="kick.resultVisible" style="margin-top: 10px">
          <div class="btn-row" style="justify-content: space-between">
            <span class="hint">{{ kick.resultHint }}</span>
            <div class="btn-row">
              <label class="hint" style="margin: 0; display: flex; align-items: center; gap: 5px">
                <input v-model="kickAllChecked" type="checkbox" style="width: auto"> 全选候选
              </label>
              <button class="btn danger sm" :disabled="kickPickedCount === 0" @click="kickFromCandidates">踢出所选（{{ kickPickedCount }}）</button>
            </div>
          </div>
          <div class="card table-wrap" style="margin-top: 8px">
            <table class="member-table compact">
              <thead>
                <tr>
                  <th class="pick-cell"><input v-model="kickAllChecked" type="checkbox" title="全选候选"></th>
                  <th>群友</th>
                  <th>QQ</th>
                  <th>本群发言</th>
                  <th>积分</th>
                  <th>最后发言</th>
                  <th>最近活跃</th>
                  <th>入群</th>
                  <th>身份</th>
                  <th>MC 角色</th>
                </tr>
              </thead>
              <tbody>
                <tr v-if="!kick.rows.length"><td colspan="10">没有符合条件的群友</td></tr>
                <tr v-for="r in kick.rows" :key="r.openid" :class="{ picked: kick.picked.has(r.openid) }">
                  <td class="pick-cell">
                    <input
                      type="checkbox"
                      :checked="kick.picked.has(r.openid)"
                      @change="($event.target as HTMLInputElement).checked ? kick.picked.add(r.openid) : kick.picked.delete(r.openid)"
                    >
                  </td>
                  <td>
                    <b>{{ r.name || r.openid }}</b>
                    <span v-if="r.activitySigned !== null && r.activitySigned !== undefined" class="tag" :class="r.activitySigned ? 'green' : 'ghost'">
                      {{ r.activitySigned ? '已报名活动' : '未报名活动' }}
                    </span>
                  </td>
                  <td class="mono">{{ r.qqUin || '—' }}</td>
                  <td class="mono">{{ r.messageCount || 0 }}</td>
                  <td class="mono">{{ r.points || 0 }}</td>
                  <td class="mono">{{ r.lastSpeakAt || r.lastSeen ? shortTime(r.lastSpeakAt || r.lastSeen).slice(5, 16) : '—' }}</td>
                  <td class="mono">{{ shortTime(r.lastSeen).slice(5, 16) }}</td>
                  <td class="mono">{{ r.joinAt ? shortTime(r.joinAt).slice(5, 16) : '—' }}</td>
                  <td>{{ ROLE_LABELS[r.qunRole || 0] || '成员' }}</td>
                  <td>
                    <template v-if="r.gameNames">
                      {{ r.gameNames }}
                      <span v-if="r.lastMcOnline" class="hint">{{ kickFmtMs(r.lastMcOnline) }}</span>
                      <span v-else class="hint">从未上线</span>
                    </template>
                    <template v-else>—</template>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
        <div v-if="kick.confirmVisible" class="kick-confirm">
          <div>
            <b>⚠️ 二次确认：将踢出 {{ kick.confirmCount }} 人</b>
            <span class="hint">{{ kick.confirmGroup }}</span>
          </div>
          <div class="hint detail-id" style="margin-top: 4px">{{ kick.confirmNames }}</div>
          <div class="member-toolbar" style="margin-top: 8px">
            <input v-model="kick.confirmText" placeholder="输入「确认踢出」" autocomplete="off" style="max-width: 170px">
            <input v-model="kick.confirmPassword" type="password" placeholder="踢出确认密码（如已设置）" autocomplete="off" style="max-width: 230px">
            <button class="btn danger sm" :disabled="kick.doing" @click="kickDo">{{ kick.doing ? '踢出中…' : '确认执行踢出' }}</button>
            <button class="btn sm" @click="kickCancelConfirm">取消</button>
          </div>
          <div class="hint" style="margin-top: 6px">
            {{ kick.confirmHint || '踢出后群友档案仍保留（历史发言 / 积分 / 备注都在），标记为「已被踢出」；自己退群的显示「已退出」。失败会逐条说明原因（如机器人没开「移除群成员」权限）。' }}
          </div>
        </div>
        <div class="member-toolbar" style="margin-top: 8px">
          <span class="hint">踢人确认密码（网页配置，留空 = 只需输入「确认踢出」）</span>
          <input v-model="kick.passwordSet" type="password" placeholder="设置 / 修改密码（留空保存 = 清除）" autocomplete="off" style="max-width: 260px">
          <button class="btn sm" @click="kickSavePassword">保存密码</button>
          <span class="hint">{{ kick.passwordHint }}</span>
        </div>
      </div>

      <!-- 当前禁言 -->
      <div class="card" style="margin-top: 12px">
        <div class="btn-row" style="justify-content: space-between">
          <h3 style="margin: 0">当前禁言</h3>
          <button class="btn sm" @click="loadMutes">刷新</button>
        </div>
        <div style="margin-top: 8px">
          <div v-if="!muteRows.length" class="hint">当前没有被禁言的群友。</div>
          <div v-else class="detail-list">
            <div v-for="row in muteRows" :key="row.memberOpenid" class="detail-item" style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap">
              <b>{{ row.memberName || `${String(row.memberOpenid || '').slice(0, 8)}…` }}</b>
              <span class="tag orange">禁言中</span>
              <span>剩余 {{ muteRemaining(row.expireAt || '') }}（至 {{ String(row.expireAt || '').slice(5, 16) }}）</span>
              <span v-if="row.reason" class="hint">{{ row.reason }}</span>
              <button class="btn sm" style="margin-left: auto" @click="unmute(row)">解禁</button>
            </div>
          </div>
        </div>
        <div class="hint" style="margin-top: 8px">
          禁言需要机器人是群管理员；群主/管理员也能选，能否成功看 QQ 群权限。时长支持 1s ~ 任意天数（30d、100d 都行）。
        </div>
      </div>
    </div>

    <!-- 群友详情抽屉 -->
    <Teleport to="body">
      <div class="drawer-mask" :class="{ show: drawer.open }" @click="closeDrawer"></div>
      <aside class="drawer" :class="{ show: drawer.open }">
        <div class="drawer-head">
          <img
            v-if="drawer.avatarOverride"
            class="avatar avatar-img big"
            :src="drawer.avatarOverride"
            alt="头像"
            referrerpolicy="no-referrer"
          >
          <img
            v-else-if="drawer.openid && !isPlaceholderOpenid(drawer.openid) && !failedAvatars.has(drawer.openid)"
            class="avatar avatar-img big"
            :src="avatarUrl(drawer.openid)"
            alt="头像"
            loading="lazy"
            referrerpolicy="no-referrer"
            @error="onAvatarError(drawer.openid)"
          >
          <div v-else class="avatar big">{{ initialOf(drawer.title || '?') }}</div>
          <div style="min-width: 0">
            <h3>{{ drawer.title }}</h3>
            <div class="sub mono">{{ drawer.sub }}</div>
          </div>
          <button class="btn sm" style="margin-left: auto" title="从本机选一张图片作为该群友的头像（无需好友关系）" @click="avatarFile?.click()">📷 上传头像</button>
          <input ref="avatarFile" type="file" accept="image/png,image/jpeg,image/gif,image/webp" hidden @change="onAvatarFile">
          <button class="btn sm" title="调用官方用户资料接口刷新头像（需与机器人有好友关系）" @click="refreshAvatar">🔄 刷新头像</button>
          <button class="btn sm" @click="closeDrawer">关闭 ✕</button>
        </div>
        <div class="drawer-body">
          <div v-if="drawer.loading" class="hint">加载中…</div>
          <div v-else-if="drawer.error" class="hint">{{ drawer.error }}</div>
          <template v-else-if="drawer.detail">
            <div v-if="drawer.mute || isPlaceholderOpenid(dMember.openid || '') || !dMember.qqUin || ((Number(dMember.groupCount) || 0) > 0 && (Number(dMember.activeGroups) || 0) === 0)" style="margin: 6px 0 2px">
              <span v-if="isPlaceholderOpenid(dMember.openid || '')" class="tag orange" title="只从 Q群 导入了名单，还没和真实 OpenID 对上（qun:QQ号 占位）">无 OpenID</span>
              <span v-if="!dMember.qqUin" class="tag" title="没有记录 QQ 号（点「从 Q群 导入」可以补上）">无 QQ 号</span>
              <span
                v-if="(Number(dMember.groupCount) || 0) > 0 && (Number(dMember.activeGroups) || 0) === 0"
                class="tag"
                :class="Number(dMember.kickedGroups) ? 'red' : 'ghost'"
              >{{ Number(dMember.kickedGroups) ? '已被踢出' : '已退出' }}</span>
              <span v-if="drawer.mute" class="tag orange">禁言中</span>
            </div>
            <div class="kv">
              <div><b>{{ dMember.messageCount || 0 }}</b><span>总发言</span></div>
              <div><b>{{ drawer.detail.checkin ? drawer.detail.checkin.points : 0 }}</b><span>总积分</span></div>
              <div><b>{{ drawer.detail.checkin ? drawer.detail.checkin.streak : 0 }}</b><span>连续签到</span></div>
              <div><b>{{ drawer.detail.activeDays }}</b><span>活跃天数</span></div>
              <div><b>{{ drawer.detail.weekMessages }}</b><span>近 7 天发言</span></div>
              <div><b>{{ dMember.commandCount || 0 }}</b><span>命令调用</span></div>
              <div><b>{{ dMember.bindingCount || 0 }}</b><span>MC 角色</span></div>
              <div><b>{{ dMember.violationCount || 0 }}</b><span>违规记录</span></div>
            </div>

            <div class="block-title">ID</div>
            <div class="detail-list">
              <div v-if="isPlaceholderOpenid(dMember.openid || drawer.openid)" class="detail-item">
                <span class="tag orange">无 OpenID</span>
                <span class="hint">未记录真实 OpenID（Q群导入占位：{{ dMember.openid || drawer.openid }}）</span>
              </div>
              <div v-else class="detail-item">
                <span class="tag">OpenID</span>
                <b class="mono detail-id">{{ dMember.openid || drawer.openid }}</b>
                <button class="btn sm" @click="copyText(dMember.openid || drawer.openid)">{{ drawer.copied === (dMember.openid || drawer.openid) ? '已复制' : '复制' }}</button>
              </div>
              <div class="detail-item">
                <template v-if="dMember.qqUin">
                  <span class="tag">QQ 号</span> <b class="mono">{{ dMember.qqUin }}</b>
                  <button class="btn sm" @click="copyText(dMember.qqUin)">{{ drawer.copied === dMember.qqUin ? '已复制' : '复制' }}</button>
                </template>
                <template v-else>
                  <span class="tag">QQ 号</span> <span class="hint">未记录（点了「从 Q群 导入」后才有）</span>
                </template>
              </div>
              <div v-if="drawer.groupOpenid" class="detail-item">
                <span class="tag orange">群 OpenID</span>
                <b class="mono detail-id">{{ drawer.groupOpenid }}</b>
                <button class="btn sm" @click="copyText(drawer.groupOpenid)">{{ drawer.copied === drawer.groupOpenid ? '已复制' : '复制' }}</button>
              </div>
              <div class="detail-item"><span class="hint">档案主键：{{ dProfileKey }}</span></div>
            </div>

            <div class="block-title">名字</div>
            <div v-if="dGroupName || dC2cName" class="detail-list">
              <div v-if="dGroupName" class="detail-item">
                <span class="tag">群名片</span> <b>{{ dGroupName }}</b>
                <span class="hint">{{ dViewedGroup?.card ? '本群的群名片（每个群单独记）' : '群里显示的名字（每个群单独记）' }}</span>
              </div>
              <div v-if="dC2cName" class="detail-item">
                <span class="tag orange">QQ 名字</span> <b>{{ dC2cName }}</b>
                <span class="hint">私聊显示的名字</span>
              </div>
            </div>
            <div v-else class="hint">还没拿到名字</div>

            <div class="block-title">
              所在群<template v-if="(drawer.detail.groups || []).length"> · {{ drawer.detail.groups.length }} 个（在群 {{ (drawer.detail.groups || []).filter((g) => g.inGroup !== false).length }}）</template><template v-if="dC2cName"> · 有私聊</template>
            </div>
            <div v-if="(drawer.detail.groups || []).length" class="detail-list">
              <div v-for="g in drawer.detail.groups" :key="g.groupOpenid" class="detail-item">
                <span class="tag" :class="g.inGroup !== false ? 'green' : 'ghost'" :title="`群 OpenID ${g.groupOpenid || ''}`">{{ g.groupName || `群 ${String(g.groupOpenid || '').slice(-6)}` }}</span>
                <span v-if="g.inGroup === false" class="tag" :class="g.leaveKind === 'kicked' ? 'red' : 'ghost'" :title="g.leaveKind === 'kicked' ? '被踢出去的（档案与历史发言保留）' : '自己退出（档案与历史发言保留）'">
                  {{ g.leaveKind === 'kicked' ? '已被踢出' : '已退出' }}
                </span>
                <span v-if="g.qunRole === 1 || g.qunRole === 2" class="tag orange">{{ g.qunRole === 2 ? '群主' : '管理员' }}</span>
                <span v-if="g.card" class="tag" title="在本群的群名片（每个群单独记）">名片 {{ g.card }}</span>
                <span v-if="g.joinAt" class="hint">入群 {{ shortTime(g.joinAt).slice(0, 10) }}</span>
                <span v-if="g.lastSpeakAt" class="hint">最后发言 {{ shortTime(g.lastSpeakAt).slice(5, 16) }}</span>
                <span v-if="g.leaveKind === 'kicked'" class="hint">踢出 {{ shortTime(g.kickedAt || g.leftAt).slice(5, 16) }}{{ g.kickedBy ? ` · by ${g.kickedBy}` : '' }}</span>
                <span>{{ g.messageCount || 0 }} 条发言</span>
                <span class="time">
                  {{ g.inGroup !== false ? `最近 ${shortTime(g.lastSeen).slice(5, 16)}` : `${g.leaveKind === 'kicked' ? '踢出' : '退群'} ${shortTime(g.leftAt).slice(5, 16)}` }}
                </span>
              </div>
              <div v-if="dC2cName" class="detail-item">
                <span class="tag orange">私聊</span>
                <span>{{ dC2cName }}</span><span class="hint">QQ 名字，只在私聊里显示</span>
              </div>
            </div>
            <div v-else class="hint">还没在任何群里说过话</div>

            <div class="block-title">等级 · Lv.{{ drawer.detail.level }} {{ drawer.detail.levelName }}　经验 {{ drawer.detail.exp }}</div>
            <div class="exp-track"><i :style="{ width: `${dExpPct}%` }"></i></div>
            <div class="hint">距下一级还差 {{ Math.max(0, (drawer.detail.expNext || 0) - (drawer.detail.exp || 0)) }} 经验 · 发言 +1 / 总积分 +2 / 命令 +3 / 钓鱼部分按 20% 计</div>

            <div class="block-title">禁言</div>
            <div v-if="drawer.mute" class="detail-list">
              <div class="detail-item">
                <span class="tag orange">禁言中</span> 剩余 <b>{{ muteRemaining(drawer.mute.expireAt || '') }}</b>
                （至 {{ String(drawer.mute.expireAt || '').slice(5, 16) }}）<template v-if="drawer.mute.reason"> · {{ drawer.mute.reason }}</template>
                <span v-if="drawer.mute.operatorName" class="hint">by {{ drawer.mute.operatorName }}</span>
              </div>
            </div>
            <div v-if="drawer.mute" class="btn-row">
              <button class="btn primary sm" :disabled="drawer.muteBusy" @click="doUnmute">解除禁言</button>
              <span class="hint">机器人需是群管理员</span>
            </div>
            <template v-else>
              <div class="field">
                <label>禁言时长</label>
                <input v-model="drawer.muteDuration" placeholder="10m / 2h / 1d / 30d，留空默认 10 分钟">
                <div class="hint">最短 1s，最长 30 天（QQ 官方上限）：30s / 10m / 2h / 1d / 7d / 30d，也认 10分钟、2小时、7天</div>
              </div>
              <div class="field">
                <label>原因（可选，最多 50 字）</label>
                <input v-model="drawer.muteReason" maxlength="50" placeholder="例如：刷屏 / 广告">
              </div>
              <div class="btn-row">
                <button class="btn danger sm" :disabled="drawer.muteBusy" @click="doMute">禁言</button>
                <span class="hint">机器人需是群管理员；群主/管理员也能提交，能否成功取决于 QQ 群权限</span>
              </div>
            </template>

            <div class="block-title">最近 14 天活跃</div>
            <div class="bars">
              <div
                v-for="a in drawer.detail.activity || []"
                :key="a.date"
                :style="{ height: `${Math.max(3, Math.round(a.count / dActivityMax * 90))}px` }"
                :title="`${a.date} · ${a.count} 条`"
              ></div>
            </div>
            <div class="bars-label">
              <span>{{ (drawer.detail.activity || []).length ? drawer.detail.activity![0].date : '—' }}</span>
              <span>近 30 天 {{ drawer.detail.monthMessages }} 条</span>
              <span>{{ (drawer.detail.activity || []).length ? drawer.detail.activity![drawer.detail.activity!.length - 1].date : '—' }}</span>
            </div>

            <div class="block-title">备注与标签</div>
            <div class="field">
              <label>备注</label>
              <textarea v-model="drawer.note" style="min-height: 62px" placeholder="例如：服主 / 建筑党 / 基岩主力"></textarea>
            </div>
            <div class="field">
              <label>标签（逗号分隔，最多 12 个）</label>
              <input v-model="drawer.tags" placeholder="服主, 建筑党, 管理员">
            </div>
            <div class="btn-row">
              <label style="margin: 0; display: flex; align-items: center; gap: 5px"><input v-model="drawer.fav" type="checkbox" style="width: auto">收藏</label>
              <button class="btn primary sm" @click="saveProfile">保存备注</button>
            </div>

            <div class="block-title">名称变更<template v-if="dNameHistory.length"> · 共 {{ dNameHistory.length }} 次</template></div>
            <div v-if="dNameHistory.length" class="detail-list">
              <div v-for="(h, i) in dNameHistory" :key="i" class="detail-item">
                <span class="time">{{ shortTime(h.changedAt).slice(5, 16) }}</span>
                <span class="tag" :class="{ orange: h.scene === 'c2c' }">{{ h.scene === 'c2c' ? 'QQ 名字' : '群名片' }}</span>
                {{ h.oldName || '（空）' }} <span class="hint">→</span> <b>{{ h.newName }}</b>
              </div>
            </div>
            <div v-else class="hint">还没有改过名（群名片和 QQ 名字分开记，同一种名字真的变了才记一次）</div>

            <div class="block-title">资料变更历史（每项）<template v-if="(drawer.detail.changes || []).length"> · {{ drawer.detail.changes.length }} 条</template></div>
            <div v-if="!(drawer.detail.changes || []).length" class="hint">
              还没有资料更新记录：点「⚡ 一键获取群成员」/「从 Q群 导入」/ 成员进出群之后，这里会把每个字段的「改前 → 改后」逐条列出来
            </div>
            <div v-else class="detail-list">
              <template v-for="group in dChanges" :key="group.field">
                <div v-for="(c, ci) in group.rows" :key="ci" class="detail-item">
                  <span class="time">{{ shortTime(c.changedAt).slice(5, 16) }}</span>
                  <span class="tag">{{ group.label }}</span>
                  <span v-if="c.groupName" class="tag ghost" :title="`群 OpenID ${c.groupOpenid || ''}`">{{ c.groupName }}</span>
                  <span class="hint">{{ c.oldValue || '（空）' }}</span> <span class="hint">→</span> <b>{{ c.newValue || '（空）' }}</b>
                  <span class="time">{{ c.sourceLabel }}</span>
                </div>
                <div v-if="group.more" class="hint" style="padding-left: 10px">… 还有 {{ group.more }} 条更早的记录</div>
              </template>
            </div>

            <template v-if="drawer.detail.checkin">
              <div class="block-title">签到 · 全站第 {{ drawer.detail.checkinRank }} 名</div>
              <div class="detail-list">
                <div class="detail-item">
                  最近签到 <b>{{ drawer.detail.checkin.last || '—' }}</b> · 累计 <b>{{ drawer.detail.checkin.total }}</b> 次 ·
                  可用积分 <b>{{ drawer.detail.checkin.points }}</b> · 已花 <b>{{ drawer.detail.checkin.spentPoints || 0 }}</b> ·
                  累计获得 <b>{{ drawer.detail.checkin.earnedPoints != null ? drawer.detail.checkin.earnedPoints : (drawer.detail.checkin.points + (drawer.detail.checkin.spentPoints || 0)) }}</b> ·
                  钓鱼来源 <b>{{ drawer.detail.checkin.fishPoints || 0 }}</b>
                </div>
              </div>
            </template>

            <div class="block-title">MC 角色绑定</div>
            <div v-if="(drawer.detail.bindings || []).length" class="detail-list">
              <div v-for="b in drawer.detail.bindings" :key="b.uuid" class="detail-item">
                <span class="tag" :class="b.platform === 'java' ? 'green' : 'orange'">{{ b.platform }}</span>
                <b>{{ b.playerName }}</b> <span class="time">{{ b.uuid }}</span>
              </div>
            </div>
            <div v-else class="hint">还没有绑定 MC 角色</div>

            <div class="block-title">常用命令</div>
            <div v-if="(drawer.detail.commands || []).length" class="detail-list">
              <div v-for="(c, i) in drawer.detail.commands" :key="i" class="detail-item">
                <b>/{{ c.command }}</b> ×{{ c.count }}<span class="time">{{ shortTime(c.lastUsed).slice(5, 16) }}</span>
              </div>
            </div>
            <div v-else class="hint">还没有命令调用记录</div>

            <div class="block-title">最近发言</div>
            <div v-if="(drawer.detail.recentMessages || []).length" class="detail-list">
              <div v-for="(msg, i) in drawer.detail.recentMessages" :key="i" class="detail-item">
                <span class="time">{{ shortTime(msg.receivedAt).slice(5, 16) }}</span>{{ String(msg.content || '').slice(0, 160) }}
              </div>
            </div>
            <div v-else class="hint">没有入库发言</div>

            <template v-if="(drawer.detail.violations || []).length">
              <div class="block-title">违规记录</div>
              <div class="detail-list">
                <div v-for="(v, i) in drawer.detail.violations" :key="i" class="detail-item">
                  <span class="time">{{ shortTime(v.createdAt).slice(5, 16) }}</span><span class="tag red">{{ v.action }}</span> {{ v.reason }}
                </div>
              </div>
            </template>
            <template v-if="(drawer.detail.events || []).length">
              <div class="block-title">相关事件</div>
              <div class="detail-list">
                <div v-for="(e, i) in drawer.detail.events" :key="i" class="detail-item">
                  <span class="time">{{ shortTime(e.receivedAt).slice(5, 16) }}</span><span class="tag">{{ e.eventType }}</span> {{ e.summary }}
                </div>
              </div>
            </template>
            <details v-if="Object.keys(drawer.detail.gameStats || {}).length" style="margin-top: 18px">
              <summary class="block-title" style="cursor: pointer">游戏战绩原始数据</summary>
              <pre style="white-space: pre-wrap; word-break: break-all; font-size: 11px">{{ JSON.stringify(drawer.detail.gameStats, null, 2) }}</pre>
            </details>
          </template>
        </div>
      </aside>
    </Teleport>
  </section>
</template>
