<!-- 运行日志：MySQL + 按天文件双存档，可按级别、关键词、时间检索，支持 3 秒自动刷新 -->
<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, reactive, ref } from 'vue';
import { api, showAlert, uiConfirm } from '@/api/client';
import PagerBar from '@/ui/PagerBar.vue';

interface LogEntry {
  time: string;
  level: string;
  message: string;
  fields?: Record<string, unknown>;
  scope?: string;
}

const filter = reactive({ keyword: '', from: '', to: '', level: '', pageSize: 200, auto: false });
const entries = ref<LogEntry[]>([]);
const page = ref(0);
const total = ref(0);
let timer: ReturnType<typeof setInterval> | null = null;

const logBox = ref<HTMLElement | null>(null);

async function load(targetPage = 0): Promise<void> {
  try {
    const limit = Number(filter.pageSize) || 200;
    const params = new URLSearchParams();
    params.set('limit', String(limit));
    params.set('offset', String(targetPage * limit));
    if (filter.keyword.trim()) params.set('keyword', filter.keyword.trim());
    if (filter.from) params.set('from', filter.from.replace('T', ' '));
    if (filter.to) params.set('to', filter.to.replace('T', ' '));
    if (filter.level) params.set('level', filter.level);
    const data = await api<{ entries?: LogEntry[]; total?: number }>(`/api/logs?${params.toString()}`);
    entries.value = data.entries || [];
    total.value = data.total || 0;
    page.value = targetPage;
    if (targetPage === 0) {
      await nextTick();
      if (logBox.value) logBox.value.scrollTop = logBox.value.scrollHeight;
    }
  } catch (error) {
    showAlert((error as Error).message, 'err');
  }
}

function reset(): void {
  filter.keyword = '';
  filter.from = '';
  filter.to = '';
  filter.level = '';
  filter.pageSize = 200;
  void load(0);
}

function startTimer(): void {
  stopTimer();
  if (!filter.auto) return;
  timer = setInterval(() => {
    if (page.value === 0 && !document.hidden) void load(0);
  }, 3000);
}

function stopTimer(): void {
  if (timer) { clearInterval(timer); timer = null; }
}

async function clearLogs(): Promise<void> {
  if (!await uiConfirm('确定清空数据库中的运行日志吗？日志文件存档不受影响。')) return;
  try {
    await api('/api/logs', { method: 'DELETE' });
    showAlert('日志已清空');
    void load(0);
  } catch (error) {
    showAlert((error as Error).message, 'err');
  }
}

function fieldsText(e: LogEntry): string {
  return e.fields && Object.keys(e.fields).length ? ` ${JSON.stringify(e.fields)}` : '';
}

onMounted(() => {
  void load(0);
});
onBeforeUnmount(stopTimer);
</script>

<template>
  <section class="tab">
    <div class="section">
      <div class="btn-row" style="justify-content: space-between">
        <h2 style="margin: 0">运行日志</h2>
        <div class="btn-row">
          <button class="btn sm" @click="load(0)">刷新</button>
          <button class="btn sm danger" @click="clearLogs">清空</button>
        </div>
      </div>
      <div class="member-toolbar">
        <input v-model="filter.keyword" type="search" placeholder="搜索日志内容 / 作用域 / 字段" @keydown.enter="load(0)">
        <input v-model="filter.from" type="datetime-local" title="起始时间">
        <span class="range-sep">至</span>
        <input v-model="filter.to" type="datetime-local" title="结束时间">
        <select v-model="filter.level" @change="load(0)">
          <option value="">全部级别</option>
          <option value="debug">DEBUG</option>
          <option value="info">INFO</option>
          <option value="warn">WARN</option>
          <option value="error">ERROR</option>
        </select>
        <label><input v-model="filter.auto" type="checkbox" @change="startTimer">自动刷新</label>
        <button class="btn sm primary" @click="load(0)">查询</button>
        <button class="btn sm" @click="reset">重置</button>
      </div>
      <div ref="logBox" class="logs mono" style="margin-top: 10px">
        <div v-if="!entries.length" class="log-line">没有符合条件的日志</div>
        <div v-for="(e, i) in entries" :key="i" class="log-line">
          <span class="log-time">{{ String(e.time).slice(11, 23) }}</span>
          <span class="log-level" :class="e.level">{{ e.level.toUpperCase() }}</span>
          <span class="log-msg">{{ e.message }}{{ fieldsText(e) }} <span v-if="e.scope" class="log-scope">[{{ e.scope }}]</span></span>
        </div>
      </div>
      <PagerBar
        :page="page + 1"
        :pages="Math.max(1, Math.ceil(total / filter.pageSize))"
        :total="total"
        :size="filter.pageSize"
        :sizes="[100, 200, 500]"
        @update:page="(p) => load(p - 1)"
        @update:size="(s) => { filter.pageSize = s; load(0); }"
      />
    </div>
  </section>
</template>
