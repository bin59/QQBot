<!-- 定时任务：新建/编辑提醒任务、类型/活动分类筛选、立即发送（原 activity-schedule.js） -->
<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue';
import { api, showAlert, uiConfirm } from '@/api/client';
import PagerBar from '@/ui/PagerBar.vue';

// ---------- 类型 ----------
interface SchGroup { groupOpenid: string; name?: string; displayName?: string; memberCount?: number; }
interface SchRow {
  id: number; scene: string; openid: string; kind: string; spec: string;
  content: string; contentType: string; contentLabel: string; enabled: boolean;
  overdue?: boolean; nextRun?: string; untilNext?: number | null; lastRun?: string; preview: string;
}
interface SchCategories {
  total?: number;
  kinds?: Record<string, number>;
  contentTypes?: Record<string, number>;
  activities?: { id: number; title: string; count?: number }[];
}

// ---------- 工具 ----------
/** 相对时间文案 */
function schRel(ms: number | null | undefined): string {
  if (ms === null || ms === undefined) return '—';
  if (ms <= 0) return '已到点，等下一轮扫描';
  if (ms < 60000) return '不到 1 分钟';
  if (ms < 3600000) return `${Math.round(ms / 60000)} 分钟后`;
  if (ms < 86400000) return `${Math.round(ms / 3600000)} 小时后`;
  return `${Math.round(ms / 86400000)} 天后`;
}
/** '2026-12-11 08:00:00' → '12-11 08:00' */
function shortTime(value: unknown): string {
  if (!value) return '—';
  return String(value).slice(5, 16);
}
function groupPickLabel(g: SchGroup): string {
  const name = g.displayName || g.name || `群 ${String(g.groupOpenid || '').slice(-6)}`;
  return g.memberCount ? `${name} · ${g.memberCount} 人` : name;
}

// ---------- 状态 ----------
const sch = reactive({
  page: 1, size: 20, pages: 1, total: 0,
  items: [] as SchRow[],
  editing: 0,
  group: 'type' as 'type' | 'activity',
  contentType: '',
  activityId: 0,
  categories: null as SchCategories | null,
});
const overview = reactive({
  total: 0, atCount: 0, dailyCount: 0, everyCount: 0,
  enabled: 0, disabled: 0, soon: 0, nextAt: '',
});
const filterScene = ref('');
const filterKind = ref('');
const filterEnabled = ref('');
const filterKeyword = ref('');
const listHint = ref('');
const schGroups = ref<SchGroup[]>([]);
const form = reactive({
  scene: 'group',
  openid: '',
  kind: 'daily',
  spec: '',
  content: '',
  hint: '',
});
const saving = ref(false);
const specPlaceholder = computed(() => {
  if (form.kind === 'daily') return '08:00（每天这个点）';
  if (form.kind === 'every') return '30（每隔多少分钟）';
  return '2026-12-12T20:00（未来时刻）';
});
const formTitle = computed(() => (sch.editing ? `编辑任务 #${sch.editing}` : '新建任务'));

// ---------- 分类 chips ----------
interface Chip { label: string; active: boolean; count: number | undefined; kind: string; content: string; }
const typeChips = computed<Chip[]>(() => {
  const c = sch.categories || {};
  const kinds = c.kinds || {};
  const types = c.contentTypes || {};
  const kindValue = filterKind.value;
  const typeValue = sch.contentType;
  const chips: Chip[] = [
    { label: '全部', active: !kindValue && !typeValue, count: c.total || 0, kind: '', content: '' },
  ];
  for (const [kind, label] of [['at', '一次性'], ['daily', '每天'], ['every', '每隔']] as const) {
    chips.push({ label, active: !typeValue && kindValue === kind, count: kinds[kind] || 0, kind, content: '' });
  }
  for (const [type, label] of [['activity', '📅 活动'], ['morning', '☀️ 早安'], ['night', '🌙 晚安'], ['text', '💬 普通']] as const) {
    chips.push({ label, active: typeValue === type && !kindValue, count: types[type] || 0, kind: '', content: type });
  }
  return chips;
});
const activityChips = computed(() => {
  const c = sch.categories || {};
  const activities = c.activities || [];
  const activeId = sch.activityId;
  const chips = [{ id: 0, title: '全部活动', count: c.total || 0, active: !activeId }];
  for (const item of activities) {
    chips.push({ id: item.id, title: `#${item.id} ${item.title}`, count: item.count || 0, active: activeId === item.id });
  }
  return chips;
});
function pickKindChip(chip: Chip): void {
  filterKind.value = chip.kind;
  sch.contentType = chip.content;
  sch.activityId = 0;
  sch.page = 1;
  void loadSchedules();
}
function pickActivityChip(id: number): void {
  sch.activityId = id;
  sch.contentType = '';
  filterKind.value = '';
  sch.page = 1;
  void loadSchedules();
}
function switchGroup(group: 'type' | 'activity'): void {
  sch.group = group;
  sch.contentType = '';
  sch.activityId = 0;
  filterKind.value = '';
  sch.page = 1;
  void loadSchedules();
}

// ---------- 数据加载 ----------
async function loadSchGroups(): Promise<void> {
  try {
    const data = await api<{ groups?: SchGroup[] }>('/api/groups');
    schGroups.value = data.groups || [];
  } catch {
    schGroups.value = [];
  }
}
async function loadSchCategories(): Promise<void> {
  try {
    const data = await api<{ categories?: SchCategories }>('/api/schedule/categories');
    sch.categories = data.categories || null;
  } catch {
    sch.categories = null;
  }
}
async function loadScheduleOverview(): Promise<void> {
  try {
    const data = await api<{ overview?: Record<string, any> }>('/api/schedule/overview');
    const o = data.overview || {};
    overview.total = o.total || 0;
    overview.atCount = o.atCount || 0;
    overview.dailyCount = o.dailyCount || 0;
    overview.everyCount = o.everyCount || 0;
    overview.enabled = o.enabled || 0;
    overview.disabled = o.disabled || 0;
    overview.soon = o.soon || 0;
    overview.nextAt = o.nextAt || '';
  } catch { /* 概览挂了不影响列表 */ }
}
async function loadSchedules(): Promise<void> {
  if (!sch.categories) void loadSchCategories();
  const params = new URLSearchParams();
  params.set('page', String(sch.page));
  params.set('size', String(sch.size));
  if (filterScene.value) params.set('scene', filterScene.value);
  if (filterKind.value) params.set('kind', filterKind.value);
  if (sch.contentType) params.set('contentType', sch.contentType);
  if (sch.activityId) params.set('activityId', String(sch.activityId));
  if (filterEnabled.value !== '') params.set('enabled', filterEnabled.value);
  const kw = filterKeyword.value.trim();
  if (kw) params.set('keyword', kw);
  try {
    const data = await api<any>(`/api/schedule/list?${params.toString()}`);
    sch.items = data.items || [];
    sch.total = data.total || 0;
    sch.pages = data.pages || 1;
    sch.page = data.page || 1;
    listHint.value = kw ? `筛选出 ${sch.total} 条` : '';
  } catch (error) {
    sch.items = [];
    listHint.value = (error as Error).message;
  }
  void loadScheduleOverview();
}
function reload(): void {
  void loadSchGroups();
  sch.categories = null;
  void loadSchedules();
}
function onFilterChange(): void {
  sch.page = 1;
  void loadSchedules();
}
function onKindFilterChange(): void {
  sch.contentType = '';
  sch.activityId = 0;
  onFilterChange();
}

// 关键词防抖 320ms
let kwTimer: ReturnType<typeof setTimeout> | null = null;
watch(filterKeyword, () => {
  if (kwTimer) clearTimeout(kwTimer);
  kwTimer = setTimeout(() => { sch.page = 1; void loadSchedules(); }, 320);
});

// ---------- 表单 ----------
function pickTarget(event: Event): void {
  const openid = (event.target as HTMLSelectElement).value;
  if (!openid) return;
  form.scene = 'group';
  form.openid = openid;
  const group = schGroups.value.find((item) => item.groupOpenid === openid);
  const name = group && (group.displayName || group.name) ? (group.displayName || group.name) : openid.slice(-6);
  form.hint = `已填入群聊：${name}`;
}
function fillMorning(): void {
  form.kind = 'daily';
  form.spec = '08:00';
  form.content = 'morning:daily';
  form.hint = '早安走图库配图，内容填 morning:daily 就行';
}
function fillNight(): void {
  form.kind = 'daily';
  form.spec = '23:30';
  form.content = 'night:daily';
  form.hint = '晚安走图库配图，内容填 night:daily 就行';
}
function resetForm(): void {
  sch.editing = 0;
  form.content = '';
  form.hint = '';
  form.openid = '';
  form.scene = 'group';
  form.kind = 'daily';
  form.spec = '';
}
function fillForm(row: SchRow): void {
  sch.editing = row.id;
  form.scene = row.scene;
  form.openid = row.openid;
  form.kind = row.kind;
  form.spec = row.spec;
  form.content = row.content;
  form.hint = '改类型或时间会重算下次执行';
  window.scrollTo({ top: 0, behavior: 'smooth' });
}
async function saveSchedule(): Promise<void> {
  const body: Record<string, unknown> = {
    scene: form.scene,
    openid: form.openid.trim(),
    kind: form.kind,
    spec: form.spec.trim(),
    content: form.content.trim(),
  };
  if (!body.openid) { showAlert('OpenID 不能为空', 'err'); return; }
  if (!body.content) { showAlert('内容不能为空', 'err'); return; }
  const url = sch.editing ? '/api/schedule/update' : '/api/schedule/create';
  if (sch.editing) body.id = sch.editing;
  saving.value = true;
  try {
    const data = await api<any>(url, { method: 'POST', body: JSON.stringify(body) });
    showAlert(sch.editing ? '已保存' : `已创建，下次 ${shortTime((data.item || {}).nextRun)}`, 'ok');
    resetForm();
    sch.page = 1;
    sch.categories = null;
    void loadSchedules();
  } catch (error) {
    form.hint = (error as Error).message;
    showAlert((error as Error).message, 'err');
  } finally {
    saving.value = false;
  }
}

// ---------- 列表操作 ----------
async function schAction(action: string, row: SchRow): Promise<void> {
  const id = row.id;
  if (action === 'edit') { fillForm(row); return; }
  if (action === 'del') {
    if (!await uiConfirm(`删除定时任务 #${id}？删了就再也发不出来了。`)) return;
    try {
      await api('/api/schedule/delete', { method: 'POST', body: JSON.stringify({ id }) });
      showAlert(`已删除任务 #${id}`, 'ok');
      sch.categories = null;
      void loadSchedules();
    } catch (error) {
      showAlert((error as Error).message, 'err');
    }
    return;
  }
  if (action === 'toggle') {
    try {
      await api('/api/schedule/toggle', { method: 'POST', body: JSON.stringify({ id, enabled: !row.enabled }) });
      void loadSchedules();
    } catch (error) {
      showAlert((error as Error).message, 'err');
    }
    return;
  }
  if (action === 'run') {
    if (!await uiConfirm(`立刻发送一次 #${id}？会真的发到群里。`)) return;
    try {
      const data = await api<{ sent?: string }>('/api/schedule/run', { method: 'POST', body: JSON.stringify({ id }) });
      showAlert(`已发送（${data.sent || 'ok'}）`, 'ok');
      void loadSchedules();
    } catch (error) {
      showAlert((error as Error).message, 'err');
    }
  }
}

onMounted(() => {
  void loadSchGroups();
  void loadSchedules();
});
</script>

<template>
  <section class="tab">
    <div class="guild-hero">
      <div class="crest">⏰</div>
      <div class="grow">
        <h2>定时任务</h2>
        <p class="hint">
          群里 <b>/提醒</b>、<b>/每天</b>、<b>/每分</b>、<b>/早安开</b>、<b>/晚安开</b>
          排下的任务都在这里，后台也能直接新建；可按<b>类型</b>或<b>活动</b>分类查看，OpenID
          直接从已保存的群聊里选。调度器<b>每 30 秒扫一次</b>，改完立刻生效，不用重启。
        </p>
      </div>
      <button class="btn sm" @click="reload">↻ 刷新</button>
    </div>

    <div class="grid" style="margin-bottom: 14px">
      <div class="card">
        <h3>任务总数</h3>
        <div class="stat">{{ overview.total }}</div>
        <div class="hint">一次性 {{ overview.atCount }} · 每天 {{ overview.dailyCount }} · 每隔 {{ overview.everyCount }}</div>
      </div>
      <div class="card">
        <h3>启用 / 停用</h3>
        <div class="stat">{{ overview.enabled }} / {{ overview.total }}</div>
        <div class="hint">停用 {{ overview.disabled }}</div>
      </div>
      <div class="card">
        <h3>24 小时内待执行</h3>
        <div class="stat">{{ overview.soon }}</div>
        <div class="hint">{{ overview.nextAt ? `下次 ${shortTime(overview.nextAt)}` : '暂无排期' }}</div>
      </div>
    </div>

    <div class="card" style="margin-bottom: 14px">
      <h3>{{ formTitle }}</h3>
      <div class="sch-form">
        <label>
          场景
          <select v-model="form.scene">
            <option value="group">群聊</option>
            <option value="c2c">私聊</option>
          </select>
        </label>
        <label>
          OpenID
          <input v-model="form.openid" placeholder="群的 openid / 用户 openid（聚焦后直接选）">
        </label>
        <label>
          类型
          <select v-model="form.kind">
            <option value="daily">每天（HH:MM）</option>
            <option value="at">一次性（时间点）</option>
            <option value="every">每隔（分钟）</option>
          </select>
        </label>
        <label>
          时间
          <input v-model="form.spec" :placeholder="specPlaceholder">
        </label>
        <label class="sch-wide">
          内容
          <textarea v-model="form.content" rows="2" placeholder="要发的话；早安 / 晚安可以直接点下面的快捷按钮"></textarea>
        </label>
      </div>
      <div class="sch-actions">
        <button class="btn sm primary" :disabled="saving" @click="saveSchedule">保存</button>
        <button v-if="sch.editing" class="btn sm" @click="resetForm">取消编辑</button>
        <select
          title="从已经保存的群聊里选，自动填群 OpenID（群名来自「群目录」）"
          style="width: auto; min-width: 190px"
          @change="pickTarget"
        >
          <option value="">📋 从已保存的群聊选…</option>
          <option v-if="!schGroups.length" value="" disabled>群目录还没记录，先手动填 OpenID</option>
          <option v-for="g in schGroups" :key="g.groupOpenid" :value="g.groupOpenid">{{ groupPickLabel(g) }}</option>
        </select>
        <button class="btn sm" @click="fillMorning">填早安</button>
        <button class="btn sm" @click="fillNight">填晚安</button>
        <span class="hint grow">{{ form.hint }}</span>
      </div>
    </div>

    <!-- 分类：两组页签（按任务类型 / 按活动），筛选直接落到后端，分页不会漏 -->
    <div class="card" style="margin-bottom: 14px">
      <div class="gwar-tabs" style="margin-top: 0">
        <button class="gwar-tab" :class="{ active: sch.group === 'type' }" @click="switchGroup('type')">类型分类</button>
        <button class="gwar-tab" :class="{ active: sch.group === 'activity' }" @click="switchGroup('activity')">活动分类</button>
        <span class="hint grow">{{ sch.group === 'type' ? '按任务类型 / 内容类型分，计数含所有群' : '按活动分，点一下只看这个活动的提醒' }}</span>
      </div>
      <div v-show="sch.group === 'type'" class="sch-chips">
        <button
          v-for="chip in typeChips"
          :key="`${chip.kind}|${chip.content}`"
          class="sch-chip"
          :class="{ active: chip.active }"
          @click="pickKindChip(chip)"
        >
          {{ chip.label }}<span v-if="chip.count !== undefined" class="n">{{ chip.count }}</span>
        </button>
      </div>
      <div v-show="sch.group === 'activity'" class="sch-chips">
        <button
          v-for="chip in activityChips"
          :key="chip.id"
          class="sch-chip"
          :class="{ active: chip.active }"
          @click="pickActivityChip(chip.id)"
        >
          {{ chip.title }}<span class="n">{{ chip.count }}</span>
        </button>
        <span v-if="!(sch.categories?.activities || []).length" class="hint">还没有活动，群里 /活动发起 后会出现在这里</span>
      </div>
    </div>

    <div class="act-toolbar">
      <select v-model="filterScene" title="按场景筛选" @change="onFilterChange">
        <option value="">全部场景</option>
        <option value="group">群聊</option>
        <option value="c2c">私聊</option>
      </select>
      <select v-model="filterKind" title="按类型筛选" @change="onKindFilterChange">
        <option value="">全部类型</option>
        <option value="at">一次性</option>
        <option value="daily">每天</option>
        <option value="every">每隔</option>
      </select>
      <select v-model="filterEnabled" title="按状态筛选" @change="onFilterChange">
        <option value="">全部状态</option>
        <option value="1">启用</option>
        <option value="0">停用</option>
      </select>
      <input v-model="filterKeyword" placeholder="搜内容 / OpenID" style="min-width: 180px">
      <span class="hint grow">{{ listHint }}</span>
    </div>

    <div class="card">
      <div class="sch-list">
        <div v-if="!sch.items.length" class="guild-empty">{{ listHint || '没有符合条件的定时任务' }}</div>
        <template v-else>
          <div v-for="row in sch.items" :key="row.id" class="sch-row">
          <div class="sch-row-main">
            <div class="sch-row-top">
              <span class="sch-id">#{{ row.id }}</span>
              <span class="sch-badge" :class="row.contentType">{{ row.contentLabel }}</span>
              <span class="sch-state" :class="row.enabled ? (row.overdue ? 'warn' : 'on') : ''">
                {{ row.enabled ? (row.overdue ? '启用 · 已过点' : '启用') : '停用' }}
              </span>
            </div>
            <div class="sch-meta">
              {{ row.kind === 'daily' ? `每天 ${row.spec}` : row.kind === 'every' ? `每 ${row.spec} 分钟` : `一次性 ${String(row.spec || '').replace('T', ' ')}` }}
              · {{ row.scene === 'group' ? '群聊' : '私聊' }}
              · <span class="sch-oid">{{ row.openid }}</span><br>
              下次 {{ row.nextRun ? `${shortTime(row.nextRun)}（${schRel(row.untilNext)}）` : '—' }}
              · 上次 {{ row.lastRun ? shortTime(row.lastRun) : '还没跑过' }}
            </div>
            <div class="sch-preview">{{ row.preview }}</div>
          </div>
          <div class="sch-ops">
            <button class="btn sm" @click="schAction('run', row)">立即发</button>
            <button class="btn sm" @click="schAction('toggle', row)">{{ row.enabled ? '停用' : '启用' }}</button>
            <button class="btn sm" @click="schAction('edit', row)">编辑</button>
            <button class="btn sm danger" @click="schAction('del', row)">删除</button>
          </div>
        </div>
        </template>
      </div>
      <PagerBar
        :page="sch.page"
        :size="sch.size"
        :pages="sch.pages"
        :total="sch.total"
        @update:page="(p: number) => { sch.page = p; void loadSchedules(); }"
        @update:size="(s: number) => { sch.size = s; sch.page = 1; void loadSchedules(); }"
      />
    </div>
  </section>
</template>
