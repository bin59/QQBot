<!--
  第一个 Vue 3 SFC 页面：功能模块总览。
  数据源与后台模块清单完全同源（GET /api/modules），旧页面不受影响。
-->
<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import DataPanel, { type DataColumn } from '@/ui/DataPanel.vue';
import StatCard from '@/ui/StatCard.vue';
import { api, showAlert } from '@/api/client';
import type { ModuleRow, ModulesApiResponse } from '@/types/api';

const rows = ref<ModuleRow[]>([]);
const totals = ref<Record<string, number>>({});
const errors = ref<string[]>([]);
const group = ref('');
const loading = ref(false);
const expanded = ref('');

const columns: DataColumn[] = [
  { key: 'title', label: '模块', width: '180px' },
  { key: 'group', label: '分组', width: '100px' },
  { key: 'description', label: '说明' },
  { key: 'commands', label: '命令', sortable: true, width: '80px' },
  { key: 'apiPatterns', label: 'API', sortable: true, width: '80px' },
  { key: 'tabs', label: '后台页', sortable: true, width: '80px' },
  { key: 'tables', label: '数据表', sortable: true, width: '80px' },
];

const groups = computed(() => ['', ...new Set(rows.value.map((r) => r.group))]);
const visible = computed(() => group.value ? rows.value.filter((r) => r.group === group.value) : rows.value);

const STAT_LABELS: Record<string, string> = {
  modules: '功能模块', commands: '群命令', apiPatterns: 'API 路由',
  tabs: '后台页', scripts: '前端脚本', tables: '数据表',
};

async function load() {
  loading.value = true;
  try {
    const data = await api('/api/modules') as ModulesApiResponse;
    rows.value = data.modules || [];
    totals.value = data.totals || {};
    errors.value = data.errors || [];
  } catch (error: any) {
    showAlert(error?.message || '加载模块清单失败', 'err');
  } finally {
    loading.value = false;
  }
}

function toggle(id: string) { expanded.value = expanded.value === id ? '' : id; }
onMounted(load);
</script>

<template>
  <div class="vq-wrap">
    <div class="btn-row" style="justify-content: space-between">
      <h2 style="margin: 0">🧩 功能模块总览 <span class="vq-sub">Vue 3 SFC · 数据来自后端 /api/modules</span></h2>
      <button class="btn sm" type="button" :disabled="loading" @click="load">↻ 刷新</button>
    </div>

    <div v-if="errors.length" class="card" style="border-color: var(--red); margin-top: 8px">
      <b style="color: var(--red)">⚠ 架构校验发现 {{ errors.length }} 处不一致</b>
      <div v-for="(err, i) in errors" :key="i" class="vq-sub">{{ err }}</div>
    </div>
    <div v-else class="vq-sub" style="margin-top: 6px">✅ 全部命令 / 路由 / 后台页 / 脚本归属唯一模块，架构校验通过</div>

    <div class="vq-stats" style="margin-top: 10px">
      <StatCard v-for="(val, key) in totals" :key="key" :label="STAT_LABELS[key] || key" :value="val" />
    </div>

    <div class="card">
      <div class="vq-toolbar">
        <button v-for="g in groups" :key="g" class="vq-chip" :class="{ active: group === g }" type="button" @click="group = g">
          {{ g || '全部分组' }}
        </button>
      </div>
      <DataPanel :rows="visible" :columns="columns" row-key="id" search-placeholder="搜模块名 / 命令 / API / 表名…" :page-size="12">
        <template #cell="{ row }">
          <td>
            <b>{{ row.title }}</b>
            <div class="vq-sub mono">{{ row.id }} <span v-if="row.since">· {{ row.since }}</span></div>
          </td>
          <td><span class="vq-badge">{{ row.group }}</span></td>
          <td>
            {{ row.description }}
            <div v-if="expanded === row.id" class="vq-sub" style="margin-top: 4px">
              <div v-if="row.commands.length">命令：<span class="mono">{{ row.commands.join(' / ') }}</span></div>
              <div v-if="row.apiPatterns.length">API：<span class="mono">{{ row.apiPatterns.join(' / ') }}</span></div>
              <div v-if="row.tabs.length">后台页：<span class="mono">{{ row.tabs.join(' / ') }}</span></div>
              <div v-if="row.scripts.length">脚本：<span class="mono">{{ row.scripts.join(' / ') }}</span></div>
              <div v-if="row.tables.length">数据表：<span class="mono">{{ row.tables.join(' / ') }}</span></div>
            </div>
          </td>
          <td>{{ row.commands.length }}</td>
          <td>{{ row.apiPatterns.length }}</td>
          <td>{{ row.tabs.length }}</td>
          <td>{{ row.tables.length }} <button class="btn sm" type="button" @click="toggle(row.id)">{{ expanded === row.id ? '收起' : '明细' }}</button></td>
        </template>
      </DataPanel>
    </div>
  </div>
</template>
