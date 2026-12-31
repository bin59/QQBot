<!-- 活动面板：发起/编辑活动、报名名单管理、签到、模板（原 activity-core.js） -->
<script setup lang="ts">
import { computed, onMounted, onUnmounted, reactive, ref } from 'vue';
import { api, showAlert, uiConfirm, uiPrompt } from '@/api/client';

// ---------- 类型 ----------
interface ActOpt { id: string; label: string; enabled: boolean; countsCapacity: boolean; }
interface ActGroup { groupOpenid: string; name?: string; groupCode?: string; }
interface ActStats { signed?: number; waitlist?: number; present?: number; rate?: number; }
interface ActListItem {
  id: number; title: string; status: string; groupOpenid: string;
  capacity: number; mentionAll?: boolean; startAt: string; endAt?: string;
  signupUntil?: string; remindBefore?: string; notifyCount?: number; showDetail?: string;
  description?: string; signupOptions?: string; stats?: ActStats;
}
interface ActSignupRow {
  openid: string; name?: string; status: string; statusLabel?: string;
  note?: string; signedAt: string; options?: string; optionLabels?: string[];
}
interface ActDetailData {
  activity: ActListItem;
  stats?: ActStats;
  plan?: { label: string; at: string }[];
  signups?: ActSignupRow[];
  signupOptions?: ActOpt[];
  optionStats?: Record<string, number>;
}
interface TplItem { name: string; icon?: string; title: string; summary: string; description: string; }
interface TplRow { id: number; name: string; title: string; summary: string; description: string; useCount: number; }

// ---------- 常量 ----------
const STATUS_META: Record<string, [string, string, string]> = {
  open: ['🟢', '报名中', 'green'],
  closed: ['🟡', '已截止', 'orange'],
  ongoing: ['🎬', '进行中', 'green'],
  finished: ['🏁', '已结束', ''],
  canceled: ['⚪', '已取消', 'ghost'],
};
const DEFAULT_OPTIONS: ActOpt[] = [
  { id: 'player', label: '参赛', enabled: true, countsCapacity: true },
  { id: 'spectator', label: '旁观', enabled: false, countsCapacity: false },
  { id: 'judge', label: '评委', enabled: false, countsCapacity: false },
];

// ---------- 工具 ----------
function actNum(value: unknown): string {
  return String(Math.max(0, Math.trunc(Number(value) || 0))).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}
function actTime(value: unknown): string {
  const text = String(value || '').replace('T', ' ');
  return text ? text.slice(5, 16) : '—';
}
/** 'YYYY-MM-DD HH:mm:ss' → datetime-local 的 'YYYY-MM-DDTHH:mm'（不做时区换算） */
function inputFromText(value: unknown): string {
  return String(value || '').replace('T', ' ').slice(0, 16).replace(' ', 'T');
}
function inputFromMs(ms: number): string {
  const d = new Date(ms);
  const pad = (n: number): string => (n < 10 ? '0' : '') + n;
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
/** 3 位显隐码 → 文案，缺省 '111' */
function showFlags(value: unknown): string {
  const text = String(value == null ? '' : value).trim();
  return /^[01]{3}$/.test(text) ? text : '111';
}
const showDetailLabel = computed<string>(() => {
  const flags = showFlags(act.detail?.activity?.showDetail);
  const names = ['🕗 开始', '🏁 结束', '⏳ 截止'];
  const shown = names.filter((_, i) => flags[i] === '1');
  return shown.length ? shown.join(' · ') : '全部隐藏';
});
function groupLabel(openid: string): string {
  const group = act.groups.find((item) => item.groupOpenid === openid);
  if (!group) return openid ? String(openid).slice(0, 8) : '—';
  return group.name || (group.groupCode ? `群 ${group.groupCode}` : String(openid).slice(0, 8));
}
function parseOptions(raw: unknown): ActOpt[] {
  try {
    const parsed = JSON.parse(String(raw || ''));
    if (Array.isArray(parsed) && parsed.length) {
      return parsed.map((item: any, i: number) => ({
        id: item.id || `custom_${i + 1}`,
        label: String(item.label || '').slice(0, 12),
        enabled: item.enabled !== false,
        countsCapacity: item.countsCapacity !== false,
      })).filter((item: ActOpt) => item.label);
    }
  } catch { /* 老活动无配置，用默认 */ }
  return DEFAULT_OPTIONS.map((o) => ({ ...o }));
}
function optLabelsOf(raw: unknown, options: ActOpt[]): string[] {
  const text = String(raw || '').trim();
  const enabled = (options || []).filter((o) => o.enabled);
  const valid = enabled.map((o) => o.label);
  if (!text) {
    const first = enabled.find((o) => o.id === 'player') || enabled[0];
    return first ? [first.label] : [];
  }
  return text.split(/[,，、;；|]+/).map((x) => x.trim()).filter((x) => valid.indexOf(x) >= 0);
}
function statusMeta(item: { status?: string }): [string, string, string] {
  return STATUS_META[item.status || ''] || STATUS_META.open;
}

// ---------- 状态 ----------
const act = reactive({
  list: [] as ActListItem[],
  groups: [] as ActGroup[],
  overview: {} as Record<string, number>,
  selected: 0,
  detail: null as ActDetailData | null,
  mode: 'detail' as 'detail' | 'templates' | 'create' | 'edit',
  tplGroup: '',
  editing: null as ActListItem | null,
  formOptions: [] as ActOpt[],
  editingSignup: '',
});
const groupPicked = ref<string[]>([]);
const statusSel = ref('');
const keyword = ref('');
const groupPop = ref(false);
const formGroupPop = ref(false);
const tpl = reactive({ builtin: [] as TplItem[], custom: [] as TplRow[] });
const editOptPicked = ref<string[]>([]);
const addOpenid = ref('');
const addName = ref('');
const addOpts = ref<string[]>([]);
const optNew = ref('');
// 新建/编辑表单
const form = reactive({
  groups: [] as string[],
  title: '',
  start: '',
  duration: 120,
  capacity: 0,
  remind: '30,5',
  desc: '',
  mentionAll: false,
  notify: true,
  showStart: true,
  showEnd: true,
  showSignup: true,
});
const isFormMode = computed(() => act.mode === 'create' || act.mode === 'edit');

// ---------- 统计 ----------
const statsOpen = computed(() => actNum((act.overview.open || 0) + (act.overview.closed || 0)));
const statsOpenHint = computed(() => `报名中 ${actNum(act.overview.open)} · 已截止 ${actNum(act.overview.closed)}`);
const statsOngoing = computed(() => actNum(act.overview.ongoing));
const statsFinished = computed(() => actNum(act.overview.finished));
const statsCanceledHint = computed(() => `历史场次 · 取消 ${actNum(act.overview.canceled)}`);
const statsSignups = computed(() => `${actNum(act.overview.present)} / ${actNum(act.overview.signups)}`);
const statsRate = computed(() => `平均出勤率 ${((act.overview.rate || 0) * 100).toFixed(0)}%`);

// ---------- 列表筛选 ----------
const filteredList = computed<ActListItem[]>(() => {
  const kw = keyword.value.trim().toLowerCase();
  if (!kw) return act.list;
  return act.list.filter((item) => {
    const hay = `${item.title} #${item.id} ${groupLabel(item.groupOpenid)}`.toLowerCase();
    return hay.indexOf(kw) >= 0;
  });
});
function groupBtnLabel(): string {
  const picked = groupPicked.value.filter(Boolean);
  if (!picked.length) return '全部群 ▾';
  if (picked.length === 1) return `${groupLabel(picked[0])} ▾`;
  return `已选 ${picked.length} 群 ▾`;
}
function toggleGroupPick(group: ActGroup, checked: boolean): void {
  if (checked) {
    if (!groupPicked.value.includes(group.groupOpenid)) groupPicked.value.push(group.groupOpenid);
  } else {
    groupPicked.value = groupPicked.value.filter((id) => id !== group.groupOpenid);
  }
  void loadActivities();
}
function pickAllGroups(all: boolean): void {
  groupPicked.value = all ? act.groups.map((g) => g.groupOpenid) : [];
  void loadActivities();
}

// ---------- 数据加载 ----------
async function loadActivities(): Promise<void> {
  try {
    const params = ['limit=100'];
    const group = groupPicked.value.join(',');
    if (group) params.push(`groupOpenid=${encodeURIComponent(group)}`);
    if (statusSel.value) params.push(`status=${encodeURIComponent(statusSel.value)}`);
    const data = await api<any>(`/api/activities?${params.join('&')}`);
    act.list = data.activities || [];
    act.overview = data.overview || {};
    act.groups = data.groups || [];
    if (!act.list.some((item) => item.id === act.selected)) {
      act.selected = act.list.length ? act.list[0].id : 0;
    }
    if (act.mode === 'templates') { await loadTemplates(); return; }
    if (isFormMode.value) return;
    if (act.selected) await loadDetail(act.selected);
    else act.detail = null;
  } catch (error) {
    showAlert((error as Error).message, 'err');
  }
}

function resetAddForm(): void {
  const options = act.detail?.signupOptions || [];
  addOpenid.value = '';
  addName.value = '';
  const player = options.find((o) => o.id === 'player' && o.enabled);
  addOpts.value = player ? [player.label] : [];
}

async function loadDetail(id: number | string): Promise<void> {
  act.selected = Number(id);
  act.mode = 'detail';
  try {
    const data = await api<ActDetailData>(`/api/activity/detail?id=${encodeURIComponent(id)}`);
    act.detail = data;
    resetAddForm();
  } catch (error) {
    showAlert((error as Error).message, 'err');
  }
}

// ---------- 新建 / 编辑表单 ----------
function openForm(activity: ActListItem | null): void {
  const editing = Boolean(activity);
  act.mode = editing ? 'edit' : 'create';
  act.editing = activity || null;
  form.start = editing ? inputFromText(activity!.startAt) : inputFromMs(Date.now() + 3600_000);
  form.duration = 120;
  if (editing && activity!.endAt) {
    const startMs = new Date(inputFromText(activity!.startAt)).getTime();
    const endMs = new Date(inputFromText(activity!.endAt)).getTime();
    if (isFinite(startMs) && isFinite(endMs) && endMs > startMs) {
      form.duration = Math.max(15, Math.round((endMs - startMs) / 60000));
    }
  }
  if (editing) {
    form.groups = [activity!.groupOpenid];
    form.title = activity!.title;
    form.capacity = activity!.capacity;
    form.remind = String(activity!.remindBefore || '30,5');
    form.desc = activity!.description || '';
    form.mentionAll = Boolean(activity!.mentionAll);
    form.notify = false;
    const flags = showFlags(activity!.showDetail);
    form.showStart = flags[0] === '1';
    form.showEnd = flags[1] === '1';
    form.showSignup = flags[2] === '1';
  } else {
    const current = groupPicked.value.filter(Boolean);
    if (!current.length && act.groups[0]) current.push(act.groups[0].groupOpenid);
    form.groups = current;
    form.title = '';
    form.capacity = 0;
    form.remind = '30,5';
    form.desc = '';
    form.mentionAll = false;
    form.notify = true;
    form.showStart = true;
    form.showEnd = true;
    form.showSignup = true;
  }
  act.formOptions = parseOptions(editing ? activity!.signupOptions : '');
  optNew.value = '';
}
function toggleFormGroup(group: ActGroup, checked: boolean): void {
  if (checked) {
    if (!form.groups.includes(group.groupOpenid)) form.groups.push(group.groupOpenid);
  } else {
    form.groups = form.groups.filter((id) => id !== group.groupOpenid);
  }
}
function pickAllFormGroups(all: boolean): void {
  form.groups = all ? act.groups.map((g) => g.groupOpenid) : [];
}
function addOption(): void {
  const label = optNew.value.trim().slice(0, 12);
  if (!label) { showAlert('填一个选项名字', 'err'); return; }
  if (act.formOptions.some((o) => o.label === label)) { showAlert('已经有这个选项了', 'err'); return; }
  if (act.formOptions.length >= 12) { showAlert('最多加 12 个选项', 'err'); return; }
  act.formOptions.push({ id: `custom_${Date.now()}`, label, enabled: true, countsCapacity: true });
  optNew.value = '';
}
async function delOption(index: number): Promise<void> {
  const item = act.formOptions[index];
  if (!item) return;
  if (!await uiConfirm(`删除报名选项「${item.label}」？`)) return;
  act.formOptions.splice(index, 1);
}
async function submitForm(): Promise<void> {
  const id = act.mode === 'edit' ? act.editing?.id || 0 : 0;
  const groupIds = form.groups.map((x) => x.trim()).filter(Boolean);
  const body: Record<string, unknown> = {
    groupOpenid: groupIds[0] || '',
    groupOpenids: groupIds,
    signupOptions: act.formOptions,
    title: form.title.trim(),
    startAt: form.start,
    durationMin: Number(form.duration) || 120,
    capacity: Number(form.capacity) || 0,
    remindBefore: form.remind.trim(),
    description: form.desc.trim(),
    mentionAll: form.mentionAll,
    showDetail: [form.showStart, form.showEnd, form.showSignup].map((v) => (v ? '1' : '0')).join(''),
    notify: form.notify,
    createdBy: 'web',
  };
  if (!body.title) { showAlert('标题不能为空', 'err'); return; }
  if (!body.startAt) { showAlert('选个开始时间', 'err'); return; }
  try {
    if (id) {
      await api('/api/activity/update', { method: 'POST', body: JSON.stringify({ id, ...body }) });
      showAlert('已保存');
      act.mode = 'detail';
      if (form.notify) await notifyAct(id, '');
      await loadActivities();
      await loadDetail(id);
    } else {
      if (!body.groupOpenid) { showAlert('先选一个群', 'err'); return; }
      const created = await api<any>('/api/activity/create', { method: 'POST', body: JSON.stringify(body) });
      const count = (created.activities || [created.activity]).length;
      showAlert(`${count > 1 ? `已在 ${count} 个群发起` : '活动已发起'}${created.pushed && created.pushed !== 'skipped' ? '，群里已通知' : '（未群发）'}`);
      act.mode = 'detail';
      act.selected = created.activity.id;
      await loadActivities();
      await loadDetail(created.activity.id);
    }
  } catch (error) {
    showAlert((error as Error).message, 'err');
  }
}
function closeForm(): void {
  void loadDetail(act.editing?.id || act.selected);
}

// ---------- 详情操作 ----------
async function notifyAct(id: number, preset?: string | null): Promise<void> {
  const notice = preset === undefined
    ? await uiPrompt('群发公告内容（可留空，只把活动再发一次）。要 @全体 就在内容里写 @全体：', '')
    : preset;
  if (notice === null) return;
  const at = /[@＠]\s*全体/.test(notice);
  const cleaned = notice.replace(/[@＠]\s*全体(?:成员)?/g, '').trim();
  try {
    const data = await api<{ pushed?: string }>('/api/activity/notify', { method: 'POST', body: JSON.stringify({ id, notice: cleaned, mentionAll: at }) });
    showAlert(data.pushed === 'markdown' ? `已群发（markdown + 按钮${at ? ' + @全体' : ''}）` : '已群发（纯文本，@全体 不生效）');
  } catch (error) {
    showAlert((error as Error).message, 'err');
  }
}
async function saveAsTemplate(id: number): Promise<void> {
  const name = await uiPrompt('模板名字（10 字内，同群同名会覆盖）：', '');
  if (!name) return;
  try {
    const data = await api<{ template: { name: string } }>('/api/activity/template/save', { method: 'POST', body: JSON.stringify({ id, name: name.trim(), createdBy: 'web' }) });
    showAlert(`已存为模板「${data.template.name}」，群里 /活动模板用 ${data.template.name} 就能开`);
  } catch (error) {
    showAlert((error as Error).message, 'err');
  }
}
async function actAction(path: string, body: Record<string, unknown>, message?: string): Promise<any> {
  try {
    const data = await api<any>(path, { method: 'POST', body: JSON.stringify(body) });
    showAlert(message || '已处理');
    const id = body.id as number;
    if (act.mode === 'templates') { await loadTemplates(); return data; }
    await loadActivities();
    if (id) await loadDetail(id);
    return data;
  } catch (error) {
    showAlert((error as Error).message, 'err');
    return null;
  }
}
function startEditSignup(row: ActSignupRow): void {
  const options = act.detail?.signupOptions || [];
  act.editingSignup = row.openid;
  editOptPicked.value = row.optionLabels || optLabelsOf(row.options, options);
}
function cancelEditSignup(): void {
  act.editingSignup = '';
  editOptPicked.value = [];
}
function saveEditSignup(id: number, row: ActSignupRow): void {
  if (!editOptPicked.value.length) { showAlert('至少选一个报名选项', 'err'); return; }
  const options = editOptPicked.value.slice();
  cancelEditSignup();
  void actAction('/api/activity/signup/options', { id, openid: row.openid, options }, '报名选项已更新');
}
async function addSignup(id: number): Promise<void> {
  const openid = addOpenid.value.trim();
  if (!openid) { showAlert('填一个 openid', 'err'); return; }
  const options = addOpts.value.slice();
  const name = addName.value.trim();
  resetAddForm();
  await actAction('/api/activity/signup/add', { id, openid, name, options }, '已补录');
}
async function removeSignup(id: number, row: ActSignupRow): Promise<void> {
  const who = row.name || row.openid || '这个群友';
  if (!await uiConfirm(`确定把「${who}」移出这场活动的报名名单吗？`)) return;
  await actAction('/api/activity/signup/remove', { id, openid: row.openid }, '已移出名单');
}
async function finishAct(id: number): Promise<void> {
  if (!await uiConfirm('提前结束这场活动？')) return;
  await actAction('/api/activity/finish', { id }, '活动已结束');
}
async function cancelAct(id: number): Promise<void> {
  const reason = await uiPrompt('取消原因（可选，会发到群里）：', '');
  if (reason === null) return;
  await actAction('/api/activity/cancel', { id, reason: reason.trim() }, '活动已取消');
}
async function deleteAct(id: number): Promise<void> {
  if (!await uiConfirm(`彻底删除活动 #${id} 和全部报名记录？此操作不可撤销。`)) return;
  try {
    await api('/api/activity/delete', { method: 'POST', body: JSON.stringify({ id }) });
    showAlert('已删除');
    act.selected = 0;
    void loadActivities();
  } catch (error) {
    showAlert((error as Error).message, 'err');
  }
}

// ---------- 模板 ----------
async function loadTemplates(): Promise<void> {
  act.mode = 'templates';
  const group = act.tplGroup || groupPicked.value[0] || (act.groups[0] ? act.groups[0].groupOpenid : '');
  act.tplGroup = group;
  if (!group) return;
  try {
    const data = await api<{ builtin?: TplItem[]; custom?: TplRow[] }>(`/api/activity/templates?groupOpenid=${encodeURIComponent(group)}`);
    tpl.builtin = data.builtin || [];
    tpl.custom = data.custom || [];
  } catch (error) {
    showAlert((error as Error).message, 'err');
  }
}
async function useTemplate(key: string): Promise<void> {
  const group = act.tplGroup || groupPicked.value[0];
  if (!group) { showAlert('先选一个群', 'err'); return; }
  try {
    const data = await api<any>('/api/activity/template/use', {
      method: 'POST',
      body: JSON.stringify({ groupOpenid: group, key, notify: true, createdBy: 'web' }),
    });
    showAlert(`已用模板「${key}」发起 #${data.activity.id}${data.pushed !== 'skipped' ? '，群里已通知' : ''}`);
    act.mode = 'detail';
    act.selected = data.activity.id;
    await loadActivities();
    await loadDetail(data.activity.id);
  } catch (error) {
    showAlert((error as Error).message, 'err');
  }
}
async function delTemplate(row: TplRow): Promise<void> {
  if (!await uiConfirm(`删除模板「${row.name}」？`)) return;
  await actAction('/api/activity/template/delete', { id: row.id, groupOpenid: act.tplGroup }, '模板已删除');
}
function newActivity(): void {
  act.formOptions = DEFAULT_OPTIONS.map((o) => ({ ...o }));
  if (act.groups.length) { openForm(null); return; }
  void loadActivities().then(() => openForm(null));
}

// ---------- 弹层外点关闭 ----------
function onDocClick(event: MouseEvent): void {
  const target = event.target as HTMLElement;
  if (!target.closest('.act-group-pick')) {
    groupPop.value = false;
    formGroupPop.value = false;
  }
}
onMounted(() => {
  document.addEventListener('click', onDocClick);
  void loadActivities();
});
onUnmounted(() => document.removeEventListener('click', onDocClick));
</script>

<template>
  <section class="tab">
    <div class="guild-hero">
      <div class="crest">📅</div>
      <div class="grow">
        <h2>活动面板</h2>
        <p class="hint">
          发起、群发通知、报名名单、现场签到、出勤统计和模板都在这一页；数据与群里
          <b>/活动</b> 系列命令共用，改完群里立刻生效。
        </p>
      </div>
      <button class="btn sm" @click="loadActivities">↻ 刷新</button>
    </div>

    <div class="grid" style="margin-bottom: 14px">
      <div class="card">
        <h3>报名中</h3>
        <div class="stat">{{ statsOpen }}</div>
        <div class="hint">{{ statsOpenHint }}</div>
      </div>
      <div class="card">
        <h3>进行中</h3>
        <div class="stat">{{ statsOngoing }}</div>
        <div class="hint">正在跑的活动</div>
      </div>
      <div class="card">
        <h3>已结束</h3>
        <div class="stat">{{ statsFinished }}</div>
        <div class="hint">{{ statsCanceledHint }}</div>
      </div>
      <div class="card">
        <h3>报名 / 到场</h3>
        <div class="stat">{{ statsSignups }}</div>
        <div class="hint">{{ statsRate }}</div>
      </div>
    </div>

    <div class="act-toolbar">
      <div class="act-group-pick">
        <button class="btn sm" type="button" title="选择要看的群（可多选）" @click.stop="groupPop = !groupPop; formGroupPop = false">
          {{ groupBtnLabel() }}
        </button>
        <div v-if="groupPop" class="act-group-pop" @click.stop>
          <div class="act-gp-ops">
            <button type="button" @click="pickAllGroups(true)">全选</button>
            <button type="button" @click="pickAllGroups(false)">清空</button>
          </div>
          <template v-if="act.groups.length">
            <label v-for="g in act.groups" :key="g.groupOpenid">
              <input
                type="checkbox"
                :value="g.groupOpenid"
                :checked="groupPicked.includes(g.groupOpenid)"
                @change="toggleGroupPick(g, ($event.target as HTMLInputElement).checked)"
              >
              {{ g.name || (g.groupCode ? `群 ${g.groupCode}` : g.groupOpenid.slice(0, 8)) }}
            </label>
          </template>
          <span v-else class="hint">还没有群数据</span>
        </div>
      </div>
      <select v-model="statusSel" title="按状态筛选" @change="loadActivities">
        <option value="">全部状态</option>
        <option value="open,closed">报名中 / 已截止</option>
        <option value="ongoing">进行中</option>
        <option value="finished">已结束</option>
        <option value="canceled">已取消</option>
      </select>
      <input v-model="keyword" type="search" placeholder="搜索标题 / 编号" style="min-width: 150px">
      <span class="grow"></span>
      <button class="btn sm" @click="loadTemplates">🧩 模板</button>
      <button class="btn sm primary" @click="newActivity">➕ 发起活动</button>
    </div>

    <div class="guild-layout">
      <div class="card guild-list">
        <div v-if="!filteredList.length" class="guild-empty">
          {{ act.list.length ? '没有匹配的活动' : '还没有活动' }}
        </div>
        <template v-else>
          <button
            v-for="item in filteredList"
            :key="item.id"
            class="guild-item"
            :class="{ active: item.id === act.selected }"
            @click="loadDetail(item.id)"
          >
          <div class="guild-item-title">
            <span class="rank">#{{ item.id }}</span>{{ statusMeta(item)[0] }} {{ item.title }}
          </div>
          <div class="guild-item-note">
            {{ actTime(item.startAt) }} 开始 · 报名
            <b>{{ actNum(item.stats?.signed) }}{{ item.capacity > 0 ? `/${item.capacity}` : ' 人' }}</b>
            <template v-if="(item.stats?.waitlist || 0) > 0"> · 候补 {{ actNum(item.stats?.waitlist) }}</template>
            <template v-if="item.mentionAll"> · 📣</template>
          </div>
          <div class="guild-item-note">
            {{ groupLabel(item.groupOpenid) }} ·
            <span class="tag" :class="statusMeta(item)[2]">{{ statusMeta(item)[1] }}</span>
          </div>
          </button>
        </template>
      </div>

      <div class="guild-detail">
        <!-- 模板视图 -->
        <div v-if="act.mode === 'templates' && !act.tplGroup" class="card">
          <div class="guild-section-title">
            <h3>🧩 活动模板</h3>
            <button class="btn sm" @click="loadDetail(act.selected)">返回</button>
          </div>
          <div class="act-empty">还没有群数据。先在群里发一条消息让机器人记下群，再回来。</div>
        </div>
        <div v-else-if="act.mode === 'templates'" class="card">
          <div class="guild-section-title">
            <h3>🧩 活动模板</h3>
            <button class="btn sm" @click="loadDetail(act.selected)">返回</button>
          </div>
          <div class="hint" style="margin-bottom: 8px">
            群：{{ groupLabel(act.tplGroup) }} · 点「一键开」立刻发起并群发通知（默认下一个 20:00，可在群命令里指定时间）
          </div>
          <h3 style="margin-top: 10px">内置模板</h3>
          <div v-for="item in tpl.builtin" :key="item.name" class="act-tpl">
            <div class="act-tpl-main">
              <div class="act-tpl-title">{{ item.icon }} {{ item.name }}</div>
              <div class="act-tpl-note">{{ item.title }} · {{ item.summary }}</div>
              <div class="act-tpl-note">{{ item.description }}</div>
            </div>
            <button class="btn sm primary" @click="useTemplate(item.name)">⚡ 一键开</button>
          </div>
          <h3 style="margin-top: 14px">本群自存（{{ tpl.custom.length }}）</h3>
          <template v-if="tpl.custom.length">
            <div v-for="row in tpl.custom" :key="row.id" class="act-tpl">
              <div class="act-tpl-main">
                <div class="act-tpl-title">⭐ {{ row.name }}</div>
                <div class="act-tpl-note">{{ row.title }} · {{ row.summary }} · 用过 {{ actNum(row.useCount) }} 次</div>
                <div class="act-tpl-note">{{ row.description }}</div>
              </div>
              <div class="act-acts">
                <button class="btn sm primary" @click="useTemplate(row.name)">⚡ 一键开</button>
                <button class="btn sm danger" @click="delTemplate(row)">删除</button>
              </div>
            </div>
          </template>
          <div v-else class="act-empty">还没有自存模板。在群里 /活动模板存 名字，或在活动详情点「存为模板」。</div>
        </div>

        <!-- 新建 / 编辑表单 -->
        <div v-else-if="isFormMode" class="card act-form">
          <div class="guild-section-title">
            <h3>{{ act.mode === 'edit' ? `✎ 修改活动 #${act.editing?.id}` : '➕ 发起活动' }}</h3>
            <span class="hint">{{ act.mode === 'edit' ? '改完提醒会自动重排' : '等价于群里 /活动发起' }}</span>
          </div>
          <div class="field">
            <label>群（可多选，一次给多个群各开一场）</label>
            <input v-if="act.mode === 'edit'" :value="form.groups[0]" disabled>
            <div v-else class="act-group-pick">
              <button class="btn sm" type="button" @click.stop="formGroupPop = !formGroupPop; groupPop = false">选群 ▾</button>
              <div v-if="formGroupPop" class="act-group-pop" @click.stop>
                <div class="act-gp-ops">
                  <button type="button" @click="pickAllFormGroups(true)">全选</button>
                  <button type="button" @click="pickAllFormGroups(false)">清空</button>
                </div>
                <template v-if="act.groups.length">
                  <label v-for="g in act.groups" :key="g.groupOpenid">
                    <input
                      type="checkbox"
                      :value="g.groupOpenid"
                      :checked="form.groups.includes(g.groupOpenid)"
                      @change="toggleFormGroup(g, ($event.target as HTMLInputElement).checked)"
                    >
                    {{ g.name || (g.groupCode ? `群 ${g.groupCode}` : g.groupOpenid.slice(0, 8)) }}
                  </label>
                </template>
                <span v-else class="hint">还没有群数据</span>
              </div>
              <span class="hint">{{ form.groups.length ? (form.groups.length === 1 ? groupLabel(form.groups[0]) : `已选 ${form.groups.length} 群`) : '未选群' }}</span>
            </div>
          </div>
          <div class="field">
            <label>标题</label>
            <input v-model="form.title" maxlength="30" placeholder="周六副本团">
          </div>
          <div class="act-form-row">
            <div class="field">
              <label>开始时间</label>
              <input v-model="form.start" type="datetime-local">
            </div>
            <div class="field">
              <label>时长（分钟）</label>
              <input v-model.number="form.duration" type="number" min="15" max="1440">
            </div>
          </div>
          <div class="act-form-row">
            <div class="field">
              <label>名额（0 = 不限）</label>
              <input v-model.number="form.capacity" type="number" min="0" max="10000">
            </div>
            <div class="field">
              <label>提前提醒（分钟，逗号分隔）</label>
              <input v-model="form.remind">
            </div>
          </div>
          <div class="field">
            <label>说明</label>
            <textarea v-model="form.desc" maxlength="500" placeholder="带什么、在哪集合、注意事项…"></textarea>
          </div>
          <div class="field">
            <label>报名选项（勾选启用；默认只有「参赛」，可勾选旁观 / 评委或自由添加；多选时群内可一次报多个身份）</label>
            <div class="act-opt-grid">
              <span v-for="(opt, i) in act.formOptions" :key="opt.id" class="act-opt-item" :class="{ off: !opt.enabled }">
                <label class="check">
                  <input v-model="opt.enabled" type="checkbox"> {{ opt.label }}
                </label>
                <label class="check" title="勾选后占用活动名额（旁观 / 评委默认不占）">
                  <input v-model="opt.countsCapacity" type="checkbox"> 占名额
                </label>
                <button
                  v-if="opt.id.startsWith('custom_')"
                  type="button"
                  class="act-opt-del"
                  title="删除"
                  @click="delOption(i)"
                >×</button>
              </span>
            </div>
            <div class="act-opt-add">
              <input v-model="optNew" maxlength="12" placeholder="自由添加选项，如 主持 / 摄影">
              <button class="btn sm" type="button" @click="addOption">➕ 添加选项</button>
            </div>
          </div>
          <div class="field">
            <label class="check"><input v-model="form.mentionAll" type="checkbox"> 通知里 @全体成员</label>
            <label class="check"><input v-model="form.notify" type="checkbox"> {{ act.mode === 'edit' ? '保存后群里再通知一次' : '创建后立刻群发' }}</label>
          </div>
          <div class="field">
            <label>通知卡片显示时间（🕗 开始 / 🏁 结束 / ⏳ 截止）</label>
            <div class="act-show-times">
              <label class="check"><input v-model="form.showStart" type="checkbox"> 🕗 开始</label>
              <label class="check"><input v-model="form.showEnd" type="checkbox"> 🏁 结束</label>
              <label class="check"><input v-model="form.showSignup" type="checkbox"> ⏳ 截止</label>
            </div>
          </div>
          <div class="btn-row">
            <button class="btn sm primary" @click="submitForm">{{ act.mode === 'edit' ? '保存' : '创建活动' }}</button>
            <button class="btn sm" @click="closeForm">取消</button>
          </div>
        </div>

        <!-- 详情视图 -->
        <template v-else-if="act.detail">
          <div class="card">
            <div class="guild-section-title">
              <h3>
                {{ statusMeta(act.detail.activity)[0] }} {{ act.detail.activity.title }}
                <span class="tag" :class="statusMeta(act.detail.activity)[2]">{{ statusMeta(act.detail.activity)[1] }}</span>
                <span v-if="act.detail.activity.mentionAll" class="tag orange">@全体</span>
              </h3>
              <span class="hint">活动 #{{ act.detail.activity.id }} · {{ groupLabel(act.detail.activity.groupOpenid) }}</span>
            </div>
            <div class="act-meta">
              <div><span>开始</span><b>{{ actTime(act.detail.activity.startAt) }}</b></div>
              <div><span>结束</span><b>{{ act.detail.activity.endAt ? actTime(act.detail.activity.endAt) : '未设置' }}</b></div>
              <div><span>报名截止</span><b>{{ act.detail.activity.signupUntil ? actTime(act.detail.activity.signupUntil) : '开始为止' }}</b></div>
              <div><span>名额</span><b>{{ act.detail.activity.capacity > 0 ? `${act.detail.activity.capacity} 人` : '不限' }}</b></div>
              <div><span>报名 / 候补</span><b>{{ actNum(act.detail.stats?.signed) }} / {{ actNum(act.detail.stats?.waitlist) }}</b></div>
              <div><span>到场 / 出勤率</span><b>{{ actNum(act.detail.stats?.present) }} / {{ ((act.detail.stats?.rate || 0) * 100).toFixed(0) }}%</b></div>
            </div>
            <div v-if="act.detail.activity.description" class="guild-intro">{{ act.detail.activity.description }}</div>
            <div class="hint">提前提醒：{{ String(act.detail.activity.remindBefore || '').trim() || '未设置' }} 分钟 · 已群发 {{ actNum(act.detail.activity.notifyCount) }} 次</div>
            <div class="hint">通知卡片时间：{{ showDetailLabel }}</div>
            <div class="hint">
              报名选项：{{ (act.detail.signupOptions || []).map((opt) =>
                `${opt.enabled ? '✅' : '⬜'} ${opt.label} ${(act.detail!.optionStats || {})[opt.label] || 0} 人${opt.countsCapacity ? '（占名额）' : ''}`,
              ).join(' · ') }}
            </div>
            <div class="btn-row" style="margin-top: 12px">
              <button class="btn sm primary" @click="notifyAct(act.detail!.activity.id); loadDetail(act.detail!.activity.id)">📣 群发通知</button>
              <button class="btn sm" @click="openForm(act.detail!.activity)">✎ 修改</button>
              <button class="btn sm" @click="saveAsTemplate(act.detail!.activity.id)">🧩 存为模板</button>
              <button class="btn sm" @click="finishAct(act.detail!.activity.id)">🏁 结束</button>
              <button class="btn sm danger" @click="cancelAct(act.detail!.activity.id)">🚫 取消</button>
              <button class="btn sm danger" @click="deleteAct(act.detail!.activity.id)">🗑 删除</button>
            </div>
          </div>

          <div class="card">
            <div class="guild-section-title">
              <h3>报名名单（有效 {{ (act.detail.signups || []).filter((r) => r.status !== 'canceled').length }} · 共 {{ (act.detail.signups || []).length }}）</h3>
              <span class="hint">🎟 已报名 · ⏳ 候补 · ✅ 已签到 · ❌ 缺席 · ⚪ 已取消</span>
            </div>
            <div v-if="(act.detail.signups || []).length" class="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>状态</th><th>群友</th><th>报名选项</th><th>备注</th><th>报名时间</th><th>操作</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="row in act.detail.signups" :key="row.openid">
                    <td>
                      {{ row.status === 'present' ? '✅' : row.status === 'waitlist' ? '⏳' : row.status === 'absent' ? '❌' : row.status === 'canceled' ? '⚪' : '🎟' }}
                      {{ row.statusLabel || row.status }}
                    </td>
                    <td class="act-signup-name">{{ row.name || row.openid.slice(0, 8) }}</td>
                    <td>
                      <div v-if="act.editingSignup === row.openid" class="act-signup-edit">
                        <label v-for="o in (act.detail!.signupOptions || []).filter((x) => x.enabled)" :key="o.label" class="check">
                          <input v-model="editOptPicked" type="checkbox" :value="o.label"> {{ o.label }}
                        </label>
                        <button class="btn sm primary" @click="saveEditSignup(act.detail!.activity.id, row)">保存</button>
                        <button class="btn sm" @click="cancelEditSignup">取消</button>
                      </div>
                      <div v-else class="act-opt-tags">
                        <span v-for="label in (row.optionLabels || optLabelsOf(row.options, act.detail!.signupOptions || []))" :key="label" class="act-opt-tag">{{ label }}</span>
                      </div>
                    </td>
                    <td>{{ row.note || '' }}</td>
                    <td>{{ actTime(row.signedAt) }}</td>
                    <td>
                      <div class="act-acts">
                        <button v-if="row.status !== 'canceled'" class="btn sm" @click="startEditSignup(row)">改选项</button>
                        <button v-if="row.status === 'canceled'" class="btn sm" @click="actAction('/api/activity/signup/status', { id: act.detail!.activity.id, openid: row.openid, status: 'signed' }, '名单已更新')">恢复报名</button>
                        <button v-if="row.status !== 'canceled' && row.status !== 'present'" class="btn sm" @click="actAction('/api/activity/signup/status', { id: act.detail!.activity.id, openid: row.openid, status: 'present' }, '名单已更新')">签到</button>
                        <button v-if="row.status === 'waitlist'" class="btn sm" @click="actAction('/api/activity/signup/status', { id: act.detail!.activity.id, openid: row.openid, status: 'signed' }, '名单已更新')">转正</button>
                        <button v-if="row.status !== 'canceled' && row.status !== 'absent'" class="btn sm" @click="actAction('/api/activity/signup/status', { id: act.detail!.activity.id, openid: row.openid, status: 'absent' }, '名单已更新')">记缺席</button>
                        <button v-if="row.status !== 'canceled'" class="btn sm danger" @click="removeSignup(act.detail!.activity.id, row)">移除</button>
                      </div>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
            <div v-else class="act-empty">还没有人报名</div>
            <div class="act-tpl" style="border-bottom: 0; margin-top: 8px">
              <div class="act-tpl-main">
                <input v-model="addOpenid" placeholder="补录 openid" style="min-width: 200px">
                <input v-model="addName" placeholder="昵称（可选）" style="min-width: 120px">
                <div class="act-signup-edit" style="margin-top: 6px">
                  <label v-for="o in (act.detail!.signupOptions || []).filter((x) => x.enabled)" :key="o.label" class="check">
                    <input v-model="addOpts" type="checkbox" :value="o.label"> {{ o.label }}
                  </label>
                </div>
              </div>
              <button class="btn sm" @click="addSignup(act.detail!.activity.id)">➕ 补录</button>
            </div>
          </div>

          <div class="card">
            <h3>提醒计划</h3>
            <div v-if="(act.detail.plan || []).length" class="hint">
              <template v-for="(item, i) in act.detail.plan" :key="i">
                {{ item.label }} · {{ actTime(item.at) }}<br v-if="i < act.detail!.plan!.length - 1">
              </template>
            </div>
            <div v-else class="act-empty">没有未来提醒（活动已结束或时间都过了）</div>
          </div>
        </template>

        <div v-else class="card guild-empty">
          {{ act.list.length ? '选择左边的活动看详情' : '当前筛选下没有活动。点右上「➕ 发起活动」开一场。' }}
        </div>
      </div>
    </div>
  </section>
</template>
