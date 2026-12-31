<!-- MC工具与资源 · 资源导航：分类卡片 + 搜索 + 后台增删改（原 mcres.ts） -->
<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue';
import { api, showAlert, uiConfirm } from '@/api/client';

interface McresRow {
  id: number;
  title: string;
  url: string;
  description?: string;
  category?: string;
  tags?: string;
  icon?: string;
  oss?: boolean;
  enabled?: boolean;
  sort?: number;
}

const rows = ref<McresRow[]>([]);
const cat = ref('');
const kw = ref('');
const manageOpen = ref(false);
const iconVer = ref(0);
const editingId = ref(0);
const form = reactive({
  title: '', url: '', desc: '', category: '', tags: '', icon: '',
  oss: false, enabled: true, sort: '' as string | number,
});
const formTitle = computed(() => (editingId.value ? `编辑资源 · ${form.title}` : '添加资源'));

// ---------- 工具 ----------
function domain(url: string): string {
  try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return String(url || ''); }
}
function hue(text: string): number {
  let h = 0;
  const s = String(text || '');
  for (let i = 0; i < s.length; i += 1) h = (h * 31 + s.charCodeAt(i)) % 360;
  return h;
}
function iconStyle(row: McresRow): Record<string, string> {
  return { background: `hsl(${hue(row.title)}, 42%, 42%)` };
}
function iconLetter(row: McresRow): string {
  if (row.icon) return row.icon;
  return String(row.title || '?').trim().charAt(0).toUpperCase() || '?';
}

// ---------- 分类与筛选 ----------
const categories = computed<string[]>(() => {
  const list: string[] = [];
  for (const row of rows.value) {
    if (!row.enabled) continue;
    if (row.category && !list.includes(row.category)) list.push(row.category);
  }
  return list;
});
function catCount(c: string): number {
  return rows.value.filter((row) => row.enabled && row.category === c).length;
}
const enabledTotal = computed(() => rows.value.filter((row) => row.enabled).length);
const visibleRows = computed<McresRow[]>(() => {
  const q = kw.value.trim().toLowerCase();
  return rows.value.filter((row) => {
    if (!row.enabled) return false;
    if (cat.value && row.category !== cat.value) return false;
    if (!q) return true;
    const hay = [row.title, row.description, row.url, row.category, row.tags].join(' ').toLowerCase();
    return hay.indexOf(q) >= 0;
  });
});
const countHint = computed(() => {
  let text = `共 ${enabledTotal.value} 个资源`;
  if (visibleRows.value.length !== enabledTotal.value) text += `，当前筛出 ${visibleRows.value.length} 个`;
  if (cat.value) text += ` · 分类：${cat.value}`;
  if (kw.value.trim()) text += ` · 关键词：${kw.value.trim()}`;
  return text;
});

// ---------- 加载 ----------
async function load(): Promise<void> {
  try {
    const data = await api<{ items?: McresRow[] }>('/api/mcres/list?all=1');
    rows.value = data.items || [];
    if (cat.value && !categories.value.includes(cat.value)) cat.value = '';
  } catch (error) {
    showAlert((error as Error).message, 'err');
  }
}

// ---------- 表单 ----------
function resetForm(): void {
  editingId.value = 0;
  form.title = '';
  form.url = '';
  form.desc = '';
  form.category = '';
  form.tags = '';
  form.icon = '';
  form.oss = false;
  form.enabled = true;
  form.sort = '';
}
function editRow(row: McresRow): void {
  editingId.value = row.id;
  form.title = row.title;
  form.url = row.url;
  form.desc = row.description || '';
  form.category = row.category || '';
  form.tags = row.tags || '';
  form.icon = row.icon || '';
  form.oss = Boolean(row.oss);
  form.enabled = Boolean(row.enabled);
  form.sort = String(row.sort ?? '');
}
async function submitForm(): Promise<void> {
  const payload: Record<string, unknown> = {
    title: form.title.trim(),
    url: form.url.trim(),
    description: form.desc.trim(),
    category: form.category.trim(),
    tags: form.tags.trim(),
    icon: form.icon.trim(),
    oss: form.oss,
    enabled: form.enabled,
    sort: Number(form.sort) || 0,
  };
  if (!payload.title || !payload.url) { showAlert('标题和链接都要填', 'err'); return; }
  const path = editingId.value ? '/api/mcres/update' : '/api/mcres/add';
  if (editingId.value) payload.id = editingId.value;
  try {
    await api(path, { method: 'POST', body: JSON.stringify(payload) });
    showAlert(editingId.value ? '资源已更新' : '资源已添加');
    resetForm();
    void load();
  } catch (error) {
    showAlert((error as Error).message, 'err');
  }
}

// ---------- 行操作 ----------
async function toggleRow(row: McresRow): Promise<void> {
  try {
    await api('/api/mcres/toggle', { method: 'POST', body: JSON.stringify({ id: row.id, enabled: !row.enabled }) });
    void load();
  } catch (error) {
    showAlert((error as Error).message, 'err');
  }
}
async function refreshIcon(row: McresRow): Promise<void> {
  try {
    await api('/api/mcres/refresh-icon', { method: 'POST', body: JSON.stringify({ id: row.id }) });
    iconVer.value += 1;
    showAlert('已清掉图标缓存，刷新页面或列表后会重新拉');
  } catch (error) {
    showAlert((error as Error).message, 'err');
  }
}
async function deleteRow(row: McresRow): Promise<void> {
  if (!await uiConfirm(`确定删除资源 #${row.id} 吗？`)) return;
  try {
    await api('/api/mcres/delete', { method: 'POST', body: JSON.stringify({ id: row.id }) });
    showAlert('已删除');
    void load();
  } catch (error) {
    showAlert((error as Error).message, 'err');
  }
}
async function refreshAllIcons(): Promise<void> {
  if (!await uiConfirm('清掉全部图标缓存，之后访问会重新去各站点拉 favicon，确定吗？')) return;
  try {
    const data = await api<{ removed?: number }>('/api/mcres/refresh-icon', { method: 'POST', body: JSON.stringify({ all: true }) });
    iconVer.value += 1;
    showAlert(`已清掉 ${data.removed || 0} 个图标缓存`);
  } catch (error) {
    showAlert((error as Error).message, 'err');
  }
}
function toggleManage(): void {
  manageOpen.value = !manageOpen.value;
  if (manageOpen.value && !rows.value.length) void load();
}

onMounted(load);
</script>

<template>
  <section class="tab">
    <div class="section">
      <h2>MC工具与资源 · 资源导航</h2>
      <div class="card">
        <div class="input-row">
          <input v-model="kw" placeholder="搜索标题 / 简介 / 域名 / 标签…" style="flex: 1 1 260px">
          <button class="btn sm" title="重新加载列表" @click="load">刷新</button>
          <button class="btn sm" @click="toggleManage">⚙ {{ manageOpen ? '收起管理' : '管理资源' }}</button>
        </div>
        <div class="mcres-chips">
          <button type="button" class="mcres-chip" :class="{ active: cat === '' }" @click="cat = ''">
            全部<b>{{ enabledTotal }}</b>
          </button>
          <button
            v-for="c in categories"
            :key="c"
            type="button"
            class="mcres-chip"
            :class="{ active: cat === c }"
            @click="cat = c"
          >
            {{ c }}<b>{{ catCount(c) }}</b>
          </button>
        </div>
        <div class="hint" style="margin: 6px 0 0">{{ countHint }}</div>
      </div>
      <div class="mcres-grid">
        <a
          v-for="row in visibleRows"
          :key="row.id"
          class="mcres-card"
          :href="row.url"
          target="_blank"
          rel="noopener noreferrer"
          :title="`${row.title} · ${row.url}`"
        >
          <span class="mcres-ico" :style="iconStyle(row)" :class="{ 'has-img': !row.icon }">
            <span class="mcres-letter">{{ iconLetter(row) }}</span>
            <img
              v-if="!row.icon"
              :src="`/mcres-icons/${row.id}?v=${iconVer}`"
              alt=""
              loading="lazy"
              @load="($event.target as HTMLElement).parentElement?.classList.add('has-img')"
              @error="($event.target as HTMLElement).remove()"
            >
          </span>
          <span class="mcres-body">
            <span class="mcres-ttl">{{ row.title }}<span class="mcres-arrow">↗</span></span>
            <span class="mcres-desc">{{ (row.description || '').trim() || '（还没有简介）' }}</span>
            <span class="mcres-meta">
              <span>{{ domain(row.url) }}</span>
              <span v-if="row.category" class="tag">{{ row.category }}</span>
              <span v-if="row.oss" class="tag green">开源</span>
            </span>
          </span>
        </a>
      </div>
      <div v-if="!visibleRows.length" class="hint">没有匹配的资源，换个关键词试试～</div>
    </div>

    <div v-if="manageOpen" class="section">
      <h2>{{ formTitle }}</h2>
      <form @submit.prevent="submitForm">
        <div class="field">
          <label>标题</label>
          <input v-model="form.title" maxlength="120" placeholder="例如：PaperMC" required>
        </div>
        <div class="field">
          <label>链接</label>
          <input v-model="form.url" maxlength="500" placeholder="https://papermc.io" required>
        </div>
        <div class="field">
          <label>简介</label>
          <textarea v-model="form.desc" maxlength="600" placeholder="一句话介绍这个网站是干什么的"></textarea>
        </div>
        <div class="field">
          <div class="input-row">
            <input v-model="form.category" list="mrCategoryList" maxlength="40" placeholder="分类（可新建）" style="flex: 1 1 160px">
            <datalist id="mrCategoryList">
              <option v-for="c in categories" :key="c" :value="c"></option>
            </datalist>
            <input v-model="form.tags" maxlength="200" placeholder="标签（逗号隔开，可选）" style="flex: 1 1 200px">
            <input v-model="form.icon" maxlength="120" placeholder="图标 emoji（留空自动拉 favicon）" style="flex: 0 1 220px">
          </div>
        </div>
        <div class="field">
          <div class="input-row">
            <label class="mcres-check"><input v-model="form.oss" type="checkbox"> 开源</label>
            <label class="mcres-check"><input v-model="form.enabled" type="checkbox"> 启用</label>
            <input v-model="form.sort" type="number" placeholder="排序（小的在前）" style="max-width: 170px">
          </div>
        </div>
        <div class="btn-row">
          <button class="btn primary" type="submit">{{ editingId ? '保存修改' : '添加资源' }}</button>
          <button v-if="editingId" class="btn" type="button" @click="resetForm">取消编辑</button>
        </div>
      </form>
    </div>

    <div v-if="manageOpen" class="section">
      <h2>资源列表 <span class="tag">{{ rows.length }} 条</span></h2>
      <div class="btn-row" style="margin-bottom: 10px">
        <button class="btn sm" type="button" @click="refreshAllIcons">🔄 重拉全部图标</button>
        <span class="hint" style="margin: 0; align-self: center">图标按站点自动拉取并缓存；拉不到时用首字母色块兑底</span>
      </div>
      <div class="card table-wrap">
        <table>
          <thead>
            <tr>
              <th>ID</th>
              <th>标题</th>
              <th>分类</th>
              <th>链接</th>
              <th>开源</th>
              <th>排序</th>
              <th>状态</th>
              <th>操作</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="!rows.length"><td colspan="8">还没有资源，用上面的表单添加一条</td></tr>
            <template v-else>
              <tr v-for="row in rows" :key="row.id">
              <td class="mono">{{ row.id }}</td>
              <td><b>{{ row.title }}</b></td>
              <td>{{ row.category || '-' }}</td>
              <td class="mono"><a :href="row.url" target="_blank" rel="noopener noreferrer">{{ domain(row.url) }}</a></td>
              <td>
                <span v-if="row.oss" class="tag green">开源</span>
                <span v-else class="tag">-</span>
              </td>
              <td class="mono">{{ row.sort }}</td>
              <td>
                <span v-if="row.enabled" class="tag green">启用</span>
                <span v-else class="tag red">停用</span>
              </td>
              <td class="kw-ops">
                <button class="btn sm" @click="editRow(row)">编辑</button>
                <button class="btn sm" @click="toggleRow(row)">{{ row.enabled ? '停用' : '启用' }}</button>
                <button class="btn sm" title="清掉这张图标缓存，下次访问重新拉" @click="refreshIcon(row)">重拉图标</button>
                <button class="btn sm danger" @click="deleteRow(row)">删除</button>
              </td>
            </tr>
            </template>
          </tbody>
        </table>
      </div>
    </div>
  </section>
</template>
