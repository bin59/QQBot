<!--
  声明式数据面板：统一搜索、列排序、分页与空态，供后续所有 Vue 后台页复用。
  AI 时代的目标是新页面只声明 columns / rows，不再逐页手写分页与排序。
-->
<script setup lang="ts" generic="T extends Record<string, any>">
import { computed, ref } from 'vue';

export interface DataColumn {
  key: string;
  label: string;
  sortable?: boolean;
  width?: string;
}

const props = withDefaults(defineProps<{
  rows: T[];
  columns: DataColumn[];
  searchPlaceholder?: string;
  pageSize?: number;
  rowKey?: string;
}>(), {
  searchPlaceholder: '搜索…',
  pageSize: 15,
  rowKey: 'id',
});

const q = ref('');
const sortKey = ref('');
const sortAsc = ref(true);
const page = ref(1);

const filtered = computed(() => {
  const text = q.value.trim().toLowerCase();
  let list = props.rows.filter((row) => !text || Object.values(row).some((v) => (
    String(v ?? '').toLowerCase().includes(text)
  )));
  if (sortKey.value) {
    const k = sortKey.value;
    const asc = sortAsc.value;
    list = [...list].sort((a, b) => {
      const av = a[k], bv = b[k];
      const an = Number(av), bn = Number(bv);
      const cmp = Number.isFinite(an) && Number.isFinite(bn) && av !== '' && bv !== ''
        ? an - bn : String(av ?? '').localeCompare(String(bv ?? ''), 'zh-CN');
      return asc ? cmp : -cmp;
    });
  }
  return list;
});

const total = computed(() => filtered.value.length);
const pages = computed(() => Math.max(1, Math.ceil(total.value / props.pageSize)));
const safePage = computed(() => Math.min(Math.max(1, page.value), pages.value));
const slice = computed(() => filtered.value.slice((safePage.value - 1) * props.pageSize, safePage.value * props.pageSize));

function toggleSort(col: DataColumn) {
  if (col.sortable === false) return;
  if (sortKey.value === col.key) sortAsc.value = !sortAsc.value;
  else { sortKey.value = col.key; sortAsc.value = true; }
  page.value = 1;
}
function setPage(n: number) { page.value = Math.min(Math.max(1, n), pages.value); }
</script>

<template>
  <div class="vq-wrap">
    <div class="vq-toolbar">
      <input v-model="q" type="search" :placeholder="searchPlaceholder" @input="page = 1" />
      <span class="vq-sub">命中 {{ total }} 条</span>
      <slot name="toolbar" />
    </div>
    <div v-if="slice.length" style="overflow-x: auto">
      <table class="vq-table">
        <thead>
          <tr>
            <th v-for="col in columns" :key="col.key" :style="col.width ? { width: col.width } : undefined"
                :class="{ sortable: col.sortable !== false }" @click="toggleSort(col)">
              {{ col.label }}<span v-if="sortKey === col.key">{{ sortAsc ? ' ▲' : ' ▼' }}</span>
            </th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(row, idx) in slice" :key="String(row[rowKey] ?? idx)">
            <slot name="cell" :row="row" :columns="columns" />
          </tr>
        </tbody>
      </table>
    </div>
    <div v-else class="vq-empty">没有匹配的数据</div>
    <div class="vq-pg">
      <span>共 {{ total }} 条 · 第 {{ total ? (safePage - 1) * pageSize + 1 : 0 }}–{{ Math.min(safePage * pageSize, total) }} 条</span>
      <span class="vq-pg-btns">
        <button class="btn sm" type="button" :disabled="safePage <= 1" @click="setPage(1)">首页</button>
        <button class="btn sm" type="button" :disabled="safePage <= 1" @click="setPage(safePage - 1)">上一页</button>
        <span>{{ safePage }} / {{ pages }}</span>
        <button class="btn sm" type="button" :disabled="safePage >= pages" @click="setPage(safePage + 1)">下一页</button>
        <button class="btn sm" type="button" :disabled="safePage >= pages" @click="setPage(pages)">末页</button>
      </span>
    </div>
  </div>
</template>
