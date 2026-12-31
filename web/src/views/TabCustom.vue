<!-- 自定义命令：/名字 回固定内容，全局或仅本群生效 -->
<script setup lang="ts">
import { nextTick, onMounted, reactive, ref } from 'vue';
import { api, showAlert, uiConfirm } from '@/api/client';

interface CustomRow {
  id: number;
  name: string;
  aliases?: string[];
  reply: string;
  scope: 'all' | 'group';
  groupOpenid?: string;
  hitCount: number;
  enabled: boolean;
}

const formTitle = ref('添加自定义命令');
const submitText = ref('添加命令');
const editingId = ref(0);
const showCancel = ref(false);
const nameInput = ref<HTMLInputElement | null>(null);

const form = reactive({
  name: '',
  aliases: '',
  reply: '',
  scope: 'all' as 'all' | 'group',
  groupOpenid: '',
});

const rows = ref<CustomRow[]>([]);
const filter = ref('');
const scopeFilter = ref('');
const count = ref(0);

function resetForm(): void {
  editingId.value = 0;
  form.name = '';
  form.aliases = '';
  form.reply = '';
  form.scope = 'all';
  form.groupOpenid = '';
  formTitle.value = '添加自定义命令';
  submitText.value = '添加命令';
  showCancel.value = false;
}

async function load(): Promise<void> {
  try {
    const params: string[] = [];
    const q = filter.value.trim();
    if (q) params.push(`keyword=${encodeURIComponent(q)}`);
    if (scopeFilter.value) params.push(`scope=${encodeURIComponent(scopeFilter.value)}`);
    const data = await api<{ commands?: CustomRow[] }>(`/api/custom-commands${params.length ? `?${params.join('&')}` : ''}`);
    rows.value = data.commands || [];
    count.value = rows.value.length;
  } catch (error) {
    showAlert((error as Error).message, 'err');
  }
}

async function onSubmit(): Promise<void> {
  const payload: Record<string, unknown> = {
    name: form.name.trim(),
    aliases: form.aliases,
    reply: form.reply,
    scope: form.scope,
    groupOpenid: form.groupOpenid.trim(),
  };
  if (!String(payload.name) || String(payload.reply).trim() === '') { showAlert('命令名和回复内容都要填', 'err'); return; }
  const path = editingId.value ? '/api/custom-commands/update' : '/api/custom-commands';
  if (editingId.value) payload.id = editingId.value;
  try {
    await api(path, { method: 'POST', body: JSON.stringify(payload) });
    showAlert(editingId.value ? '命令已更新' : '命令已添加');
    resetForm();
    await load();
  } catch (error) {
    showAlert((error as Error).message, 'err');
  }
}

async function edit(row: CustomRow): Promise<void> {
  editingId.value = row.id;
  form.name = row.name;
  form.aliases = (row.aliases || []).join(', ');
  form.reply = row.reply;
  form.scope = row.scope;
  form.groupOpenid = row.groupOpenid || '';
  formTitle.value = `编辑命令 /${row.name}`;
  submitText.value = '保存修改';
  showCancel.value = true;
  await nextTick();
  nameInput.value?.focus();
}

async function toggle(row: CustomRow): Promise<void> {
  try {
    await api('/api/custom-commands/toggle', { method: 'POST', body: JSON.stringify({ id: row.id, enabled: !row.enabled }) });
    await load();
  } catch (error) {
    showAlert((error as Error).message, 'err');
  }
}

async function remove(row: CustomRow): Promise<void> {
  if (!await uiConfirm(`确定删除命令 #${row.id} 吗？`)) return;
  try {
    await api('/api/custom-commands/delete', { method: 'POST', body: JSON.stringify({ id: row.id }) });
    showAlert('已删除');
    await load();
  } catch (error) {
    showAlert((error as Error).message, 'err');
  }
}

function replyPreview(row: CustomRow): string {
  return row.reply.length > 70 ? `${row.reply.slice(0, 70)}…` : row.reply;
}

onMounted(load);
</script>

<template>
  <section class="tab">
    <div class="section">
      <h2>{{ formTitle }}</h2>
      <form @submit.prevent="onSubmit">
        <div class="field">
          <label for="ccName">命令名（不用填斜杠）</label>
          <div class="input-row">
            <input ref="nameInput" v-model="form.name" maxlength="32" placeholder="例如：群规" style="flex: 1 1 240px" required>
            <span class="tag" style="align-self: center">群里发 /群规 触发</span>
          </div>
          <div class="hint">
            只能用中英文、数字、下划线、短横线，2~32
            字。已有命令（/签到、/help 等）不能被占用。
          </div>
        </div>
        <div class="field">
          <label for="ccAliases">别名（可选，多个别名回同一段内容）</label>
          <div class="input-row">
            <input v-model="form.aliases" placeholder="例如：规则, 群规2, 公告说明" style="flex: 1 1 320px">
          </div>
          <div class="hint">
            用逗号、空格或换行隔开，最多 12 个。发 /规则、/群规2
            都会回上面这段内容，算同一条命令的命中。
          </div>
        </div>
        <div class="field">
          <label for="ccReply">回复内容</label>
          <textarea v-model="form.reply" maxlength="4000" placeholder="例如：本群规则：1. 禁止广告 2. 和谐交流～" required></textarea>
          <div class="hint">支持多行。命中时机器人直接回这段内容。</div>
        </div>
        <div class="field">
          <div class="input-row">
            <select v-model="form.scope" style="max-width: 150px">
              <option value="all">全局生效</option>
              <option value="group">仅本群生效</option>
            </select>
            <input
              v-show="form.scope === 'group'"
              v-model="form.groupOpenid"
              placeholder="群 OpenID（聚焦后直接选）"
              style="flex: 1 1 260px"
            >
          </div>
        </div>
        <div class="btn-row">
          <button class="btn primary" type="submit">{{ submitText }}</button>
          <button v-show="showCancel" class="btn" type="button" @click="resetForm">取消编辑</button>
        </div>
      </form>
    </div>
    <div class="section">
      <h2>命令列表 <span class="tag">{{ count }} 条</span></h2>
      <div class="input-row" style="margin-bottom: 10px">
        <input v-model="filter" placeholder="筛选命令名、别名或回复内容…" style="flex: 1 1 260px" @input="load">
        <select v-model="scopeFilter" style="max-width: 140px" @change="load">
          <option value="">全部范围</option>
          <option value="all">全局</option>
          <option value="group">本群</option>
        </select>
        <button class="btn sm" @click="load">刷新</button>
      </div>
      <div class="card table-wrap">
        <table>
          <thead>
            <tr>
              <th>ID</th><th>命令</th><th>回复内容</th><th>范围</th><th>命中</th><th>状态</th><th>操作</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="!rows.length"><td colspan="7">还没有自定义命令，用上面的表单添加一条</td></tr>
            <tr v-for="row in rows" :key="row.id">
              <td class="mono">{{ row.id }}</td>
              <td>
                <b>/{{ row.name }}</b>
                <span v-for="alias in row.aliases || []" :key="alias" class="tag">/{{ alias }}</span>
              </td>
              <td class="kw-reply" style="white-space: pre-wrap">{{ replyPreview(row) }}</td>
              <td>{{ row.scope === 'group' ? `本群 ${String(row.groupOpenid || '').slice(0, 8)}…` : '全局' }}</td>
              <td class="mono">{{ row.hitCount }}</td>
              <td>
                <span v-if="row.enabled" class="tag green">启用</span>
                <span v-else class="tag red">停用</span>
              </td>
              <td class="kw-ops">
                <button class="btn sm" @click="edit(row)">编辑</button>
                <button class="btn sm" @click="toggle(row)">{{ row.enabled ? '停用' : '启用' }}</button>
                <button class="btn sm danger" @click="remove(row)">删除</button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <div class="hint">
        改完立即生效，不用重启。自定义命令不进群菜单图（菜单是静态生成的）；/help
        里也只列内置命令。
      </div>
    </div>
  </section>
</template>
