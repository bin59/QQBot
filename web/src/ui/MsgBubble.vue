<!-- 全局右下角消息气泡：所有页面都能看消息记录里的最新消息（增量轮询） -->
<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue';
import { api } from '@/api/client';
import { session } from '@/stores/session';
import { groupLabelOf, fetchGroups } from '@/stores/groups';
import { switchTab } from '@/stores/tabs';
import { msgAttachments, msgAttKind, MSG_ATT_ICON, msgArk, msgFaceClean, type MsgRow } from '@/utils/message';

const MAX_KEEP = 40; // 面板里最多保留多少条（新的插到最前面，多的截掉）

interface BubbleRow extends MsgRow { __fresh?: boolean }

const list = ref<BubbleRow[]>([]);
const panelOpen = ref(false);
const unread = ref(0);
const seenInit = ref(false);
const latest = ref('');
let timer: ReturnType<typeof setTimeout> | null = null;
let groupsTried = false;

function attHint(m: BubbleRow): string {
  const atts = msgAttachments(m);
  return atts.map((a) => MSG_ATT_ICON[msgAttKind(a)] || '[文件]').join(' ');
}

function arkTitle(m: BubbleRow): string {
  const ark = msgArk(m);
  if (!ark) return '';
  const fields = ark.fields && typeof ark.fields === 'object' ? ark.fields as Record<string, unknown> : {};
  return String(fields.title || ark.prompt || '').slice(0, 80);
}

function groupTag(m: BubbleRow): { text: string; cls: string } {
  if (m.scene === 'c2c') return { text: '私聊', cls: 'orange' };
  const gid = String(m.groupOpenid || '');
  return { text: gid ? (groupLabelOf(gid) || `群 ${gid.slice(-6)}`) : '群聊', cls: 'green' };
}

/** full=true：重拉最新 20 条全量；否则只拉比已知最新更新的消息（增量）。 */
async function load(full: boolean): Promise<void> {
  if (!session.token) return;
  try {
    const incremental = !full && seenInit.value && latest.value;
    const url = incremental
      ? `/api/messages?limit=50&since=${encodeURIComponent(latest.value)}`
      : '/api/messages?limit=20';
    const data = await api<{ messages?: BubbleRow[] }>(url);
    const rows = data.messages || [];
    if (!groups.list.length && !groupsTried) {
      groupsTried = true;
      try { await fetchGroups(); } catch { /* 群名拿不到就先显示群尾号 */ }
    }
    if (incremental) {
      if (!rows.length) return;
      const known = new Set(list.value.map((m) => String(m.id ?? '')));
      // since 是秒级（含）比较，会把同一个秒里已看过的也返回，按 id 去重
      const fresh = rows.filter((m) => !known.has(String(m.id ?? '')));
      if (!fresh.length) return;
      fresh.forEach((m) => { m.__fresh = true; });
      list.value = fresh.concat(list.value).slice(0, MAX_KEEP);
      const newest = fresh.reduce((acc, m) => (String(m.receivedAt || '') > acc ? String(m.receivedAt || '') : acc), String(fresh[0].receivedAt || ''));
      if (newest) latest.value = newest;
      if (!panelOpen.value) unread.value += fresh.length;
      return;
    }
    rows.forEach((m) => { delete m.__fresh; });
    list.value = rows;
    latest.value = rows.length ? String(rows[0].receivedAt || '') : '';
    seenInit.value = true;
  } catch { /* 未登录 / 接口暂时不可用：静默跳过，不打扰当前操作 */ }
}

function schedule(): void {
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => {
    if (session.token && !document.hidden) load(false);
    schedule();
  }, panelOpen.value ? 5000 : 10000);
}

function toggle(open?: boolean): void {
  panelOpen.value = open === undefined ? !panelOpen.value : open;
  if (panelOpen.value) {
    unread.value = 0;
    list.value.forEach((m) => { delete m.__fresh; });
    load(true); // 打开时重拉最新 20 条（并清掉 is-new 高亮）
  }
  schedule();
}

function goMessages(): void {
  toggle(false);
  switchTab('messages');
}

function onVisibility(): void {
  if (document.hidden) return;
  if (session.token) load(false);
  schedule();
}

onMounted(() => {
  document.addEventListener('visibilitychange', onVisibility);
  schedule();
  setTimeout(() => { if (session.token) load(true); }, 800);
});
onBeforeUnmount(() => {
  if (timer) clearTimeout(timer);
  document.removeEventListener('visibilitychange', onVisibility);
});

defineExpose({ load, toggle });
</script>

<template>
  <div class="msg-bubble-wrap">
    <div v-show="panelOpen" class="msg-bubble-panel">
      <div class="msg-bubble-head">
        <b>消息记录 · 最新</b>
        <span style="margin-left: auto; display: flex; gap: 6px">
          <button class="btn sm" title="打开消息记录页" @click="goMessages">全部</button>
          <button class="btn sm" title="重新加载最新消息" @click="load(true)">↻</button>
        </span>
      </div>
      <div class="msg-bubble-list">
        <div v-if="!list.length" class="hint" style="padding: 6px">还没有消息记录</div>
        <div
          v-for="m in list"
          :key="String(m.id ?? m.receivedAt)"
          class="msg-bubble-item"
          :class="{ 'is-new': m.__fresh }"
        >
          <div class="meta">
            <span class="tag" :class="groupTag(m).cls">{{ groupTag(m).text }}</span>
            <span>{{ m.authorName || '未知群友' }}</span>
            <span style="margin-left: auto">{{ String(m.receivedAt || '').slice(5, 16) }}</span>
          </div>
          <div class="text">{{ msgFaceClean(String(m.content || '')).slice(0, 200) }}</div>
          <div v-if="attHint(m)" class="text hint" style="margin: 0">{{ attHint(m) }}</div>
          <div v-if="arkTitle(m)" class="text hint" style="margin: 0">[卡片] {{ arkTitle(m) }}</div>
        </div>
      </div>
    </div>
    <button class="msg-bubble-btn" title="消息记录 · 最新消息" @click="toggle()">
      💬
      <span v-show="unread > 0" class="msg-bubble-badge">{{ unread > 99 ? '99+' : unread }}</span>
    </button>
  </div>
</template>
