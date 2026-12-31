<!-- AI 对话记录：每次调用大模型的问题、回复、耗时与失败原因都留档，点行看完整问答 -->
<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue';
import { api, showAlert, uiConfirm } from '@/api/client';
import { fmtLatency } from '@/utils/format';
import PagerBar from '@/ui/PagerBar.vue';

interface AiLogRow {
  createdAt: string;
  userName?: string;
  userOpenid?: string;
  source: string;
  model?: string;
  latencyMs?: number;
  question?: string;
  answer?: string;
  error?: string;
  ok?: boolean;
  scene?: string;
}

function sourceLabel(source: string): { text: string; cls: string } {
  if (source === 'chat') return { text: '闲聊', cls: 'green' };
  if (source === 'ai') return { text: '/ai', cls: 'orange' };
  if (source === 'auto') return { text: '自动回复', cls: '' };
  if (source === 'soup') return { text: '海龟汤裁判', cls: 'green' };
  return { text: source || '—', cls: '' };
}

const filter = reactive({ keyword: '', user: '', source: '', ok: '', from: '', to: '', pageSize: 100 });
const rows = ref<AiLogRow[]>([]);
const page = ref(0);
const total = ref(0);
const selected = ref<AiLogRow | null>(null);

async function load(targetPage = 0): Promise<void> {
  try {
    const limit = Number(filter.pageSize) || 100;
    const params = new URLSearchParams();
    params.set('limit', String(limit));
    params.set('offset', String(targetPage * limit));
    if (filter.keyword.trim()) params.set('keyword', filter.keyword.trim());
    const user = filter.user.trim();
    if (user) params.set('user', user);
    if (filter.source) params.set('source', filter.source);
    if (filter.ok) params.set('ok', filter.ok);
    if (filter.from) params.set('from', filter.from.replace('T', ' '));
    if (filter.to) params.set('to', filter.to.replace('T', ' '));
    const data = await api<{ logs?: AiLogRow[]; total?: number }>(`/api/ai/logs?${params.toString()}`);
    rows.value = data.logs || [];
    total.value = data.total || 0;
    page.value = targetPage;
  } catch (error) {
    showAlert((error as Error).message, 'err');
  }
}

function reset(): void {
  filter.keyword = '';
  filter.user = '';
  filter.source = '';
  filter.ok = '';
  filter.from = '';
  filter.to = '';
  void load(0);
}

function who(row: AiLogRow): string {
  return row.userName || `${String(row.userOpenid || '').slice(0, 8)}…`;
}

const detailMeta = computed(() => {
  const row = selected.value;
  if (!row) return '';
  const tag = sourceLabel(row.source);
  return `${row.createdAt} · ${who(row)} · ${tag.text} · ${row.model || '—'} · ${fmtLatency(Number(row.latencyMs))}${row.scene ? ` · ${row.scene === 'group' ? '群聊' : '私聊'}` : ''}`;
});

async function clearAll(): Promise<void> {
  if (!await uiConfirm('确定清空全部 AI 对话记录吗？删除后无法恢复。')) return;
  try {
    await api('/api/ai/logs', { method: 'DELETE' });
    showAlert('记录已清空');
    void load(0);
  } catch (error) {
    showAlert((error as Error).message, 'err');
  }
}

onMounted(() => void load(0));
</script>

<template>
  <section class="tab">
    <div class="section">
      <div class="btn-row" style="justify-content: space-between">
        <h2 style="margin: 0">AI 对话记录</h2>
        <div class="btn-row">
          <button class="btn sm" @click="load(0)">刷新</button>
          <button class="btn sm danger" @click="clearAll">清空记录</button>
        </div>
      </div>
      <div class="member-toolbar">
        <input v-model="filter.keyword" type="search" placeholder="搜索问题 / 回复 / 昵称">
        <input v-model="filter.user" type="search" placeholder="只看某位群友（昵称或 OpenID）">
        <select v-model="filter.source">
          <option value="">全部来源</option>
          <option value="chat">群聊闲聊</option>
          <option value="ai">/ai 命令</option>
          <option value="auto">自动回复</option>
          <option value="soup">海龟汤裁判</option>
        </select>
        <select v-model="filter.ok">
          <option value="">全部结果</option>
          <option value="1">成功</option>
          <option value="0">失败</option>
        </select>
        <input v-model="filter.from" type="datetime-local" title="起始时间">
        <span class="range-sep">至</span>
        <input v-model="filter.to" type="datetime-local" title="结束时间">
        <button class="btn sm primary" @click="load(0)">查询</button>
        <button class="btn sm" @click="reset">重置</button>
      </div>
      <div class="card table-wrap" style="margin-top: 10px">
        <table>
          <thead>
            <tr><th>时间</th><th>群友</th><th>来源</th><th>模型</th><th>耗时</th><th>问题</th><th>AI 回复</th></tr>
          </thead>
          <tbody>
            <tr v-if="!rows.length"><td colspan="7">还没有 AI 对话记录</td></tr>
            <tr v-for="(row, index) in rows" :key="index" style="cursor: pointer" @click="selected = row">
              <td class="mono">{{ String(row.createdAt).slice(5, 19) }}</td>
              <td>{{ who(row) }}</td>
              <td>
                <span v-if="row.ok" class="tag" :class="sourceLabel(row.source).cls">{{ sourceLabel(row.source).text }}</span>
                <span v-else class="tag red">失败</span>
              </td>
              <td class="mono">{{ row.model || '—' }}</td>
              <td class="mono">{{ fmtLatency(Number(row.latencyMs)) }}</td>
              <td>{{ String(row.question || '').slice(0, 60) }}</td>
              <td>{{ String(row.ok ? row.answer : (row.error || '调用失败')).slice(0, 90) }}</td>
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
      <div class="card" style="margin-top: 10px">
        <div v-if="!selected" class="hint">点击任意一行查看完整问答（失败的行会显示错误原因）</div>
        <template v-else>
          <div class="hint">{{ detailMeta }}</div>
          <div class="detail-item" style="margin-top: 8px; white-space: pre-wrap"><b>问题</b><br>{{ selected.question || '' }}</div>
          <div
            class="detail-item"
            style="margin-top: 6px; white-space: pre-wrap"
            :style="selected.ok ? undefined : { color: 'var(--red)' }"
          >
            <b>{{ selected.ok ? 'AI 回复' : '错误' }}</b><br>{{ selected.ok ? selected.answer : (selected.error || '调用失败') }}
          </div>
        </template>
      </div>
    </div>
  </section>
</template>
