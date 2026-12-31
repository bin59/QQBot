<!-- 事件记录：成员进出、入群申请、按钮交互与审核事件，可按类型/关键词/时间检索 -->
<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue';
import { api, showAlert } from '@/api/client';
import PagerBar from '@/ui/PagerBar.vue';

interface EventRow {
  receivedAt: string;
  eventType: string;
  scene?: string;
  summary: string;
}

const filter = reactive({ keyword: '', from: '', to: '', type: '', pageSize: 100 });
const rows = ref<EventRow[]>([]);
const page = ref(0); // 0 起始
const total = ref(0);
const typeOptions = ref<string[]>([]);

async function load(targetPage = 0): Promise<void> {
  try {
    const limit = Number(filter.pageSize) || 100;
    const params = new URLSearchParams();
    params.set('limit', String(limit));
    params.set('offset', String(targetPage * limit));
    if (filter.keyword.trim()) params.set('keyword', filter.keyword.trim());
    if (filter.from) params.set('from', filter.from.replace('T', ' '));
    if (filter.to) params.set('to', filter.to.replace('T', ' '));
    if (filter.type) params.set('type', filter.type);
    const data = await api<{ events?: EventRow[]; total?: number }>(`/api/events?${params.toString()}`);
    rows.value = data.events || [];
    total.value = data.total || 0;
    page.value = targetPage;
  } catch (error) {
    showAlert((error as Error).message, 'err');
  }
}

async function loadEventTypes(): Promise<void> {
  try {
    const data = await api<{ events?: EventRow[] }>('/api/events?limit=500');
    const seen = new Set<string>();
    (data.events || []).forEach((e) => { if (e.eventType) seen.add(e.eventType); });
    typeOptions.value = [...seen].sort();
  } catch { /* 类型下拉失败不影响主表 */ }
}

function reset(): void {
  filter.keyword = '';
  filter.from = '';
  filter.to = '';
  filter.type = '';
  void load(0);
}

onMounted(() => {
  void loadEventTypes();
  void load(0);
});
</script>

<template>
  <section class="tab">
    <div class="section">
      <div class="btn-row" style="justify-content: space-between">
        <h2 style="margin: 0">事件记录</h2>
        <button class="btn sm" @click="load(0)">刷新</button>
      </div>
      <div class="member-toolbar">
        <input v-model="filter.keyword" type="search" placeholder="搜索摘要 / 原始内容">
        <input v-model="filter.from" type="datetime-local" title="起始时间">
        <span class="range-sep">至</span>
        <input v-model="filter.to" type="datetime-local" title="结束时间">
        <select v-model="filter.type">
          <option value="">全部类型</option>
          <option v-for="t in typeOptions" :key="t" :value="t">{{ t }}</option>
        </select>
        <button class="btn sm primary" @click="load(0)">查询</button>
        <button class="btn sm" @click="reset">重置</button>
      </div>
      <div class="card table-wrap" style="margin-top: 10px">
        <table>
          <thead>
            <tr><th>时间</th><th>事件类型</th><th>场景</th><th>摘要</th></tr>
          </thead>
          <tbody>
            <tr v-if="!rows.length"><td colspan="4">没有符合条件的事件</td></tr>
            <tr v-for="(e, i) in rows" :key="i">
              <td class="mono">{{ String(e.receivedAt).slice(0, 19) }}</td>
              <td class="mono">{{ e.eventType }}</td>
              <td>{{ e.scene || '—' }}</td>
              <td>{{ e.summary }}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <PagerBar
        :page="page + 1"
        :pages="Math.max(1, Math.ceil(total / filter.pageSize))"
        :total="total"
        :size="filter.pageSize"
        :sizes="[50, 100, 200]"
        @update:page="(p) => load(p - 1)"
        @update:size="(s) => { filter.pageSize = s; load(0); }"
      />
      <div class="hint">
        只有平台推送的事件才会入库。成员进出/入群申请需要在
        <span class="mono">.env</span> 的
        <span class="mono">QQBOT_INTENTS</span> 追加
        <span class="mono">GROUP_MEMBER</span>
        后重启；当前订阅见「设置 → 运行配置」。
      </div>
    </div>
  </section>
</template>
