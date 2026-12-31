<!-- 消息记录：所有群 / 私聊各一张卡片（没消息也显示），每张卡片各自分页 -->
<script setup lang="ts">
import { onBeforeUnmount, onMounted, reactive, ref } from 'vue';
import { api, showAlert, uiConfirm, uiPrompt } from '@/api/client';
import { fetchGroups } from '@/stores/groups';
import {
  MAX_MEDIA_MB, MEDIA_KIND_LABEL, fileToBase64, mediaKindOf,
} from '@/utils/format';
import { galThumbOf, type GalThumb, type MsgRow } from '@/utils/message';
import MsgConvCard, { type Conv, type ConvState } from './MsgConvCard.vue';

// ---- 筛选 ----
const keyword = ref('');
const from = ref('');
const to = ref('');
const scene = ref('');
const pageSize = ref(100);

function hasFilter(): boolean {
  return !!(keyword.value.trim() || from.value || to.value);
}

function filterParams(params: URLSearchParams): URLSearchParams {
  const kw = keyword.value.trim();
  if (kw) params.set('keyword', kw);
  if (from.value) params.set('from', from.value.replace('T', ' '));
  if (to.value) params.set('to', to.value.replace('T', ' '));
  return params;
}

// ---- 会话卡片 ----
const conversations = ref<Conv[]>([]);
const states = reactive<Record<string, ConvState>>({});
const summary = ref('全部消息永久保留');
let seq = 0; // 整表刷新代号：旧请求回来直接丢掉

/** 这张卡片要查什么：群→按群 OpenID（排除服务器转发）；私聊→scene=c2c+user；服务器→eventType=SERVER_RELAY */
function convQuery(conv: Conv, page: number, limit: number): URLSearchParams {
  const params = filterParams(new URLSearchParams());
  params.set('limit', String(limit));
  params.set('offset', String(Math.max(0, page) * limit));
  if (conv.scene === 'group') {
    params.set('group', conv.openid);
    params.set('excludeEventType', 'SERVER_RELAY');
  } else if (conv.scene === 'c2c') {
    params.set('scene', 'c2c');
    params.set('user', conv.openid);
  } else if (conv.scene === 'server') {
    params.set('eventType', 'SERVER_RELAY');
  }
  return params;
}

async function loadConv(conv: Conv, page: number): Promise<void> {
  const my = seq;
  const limit = Number(pageSize.value) || 100;
  const st = states[conv.key] || { page: 0, limit, total: 0, rows: [], loading: false, error: '' };
  st.limit = limit;
  st.loading = true;
  st.error = '';
  states[conv.key] = st;
  try {
    const data = await api<{ total?: number; messages?: MsgRow[] }>(`/api/messages?${convQuery(conv, page, limit).toString()}`);
    if (my !== seq) return; // 已经重新查询过了，旧结果丢掉
    st.page = Math.max(0, page);
    st.total = data.total || 0;
    st.rows = data.messages || [];
    st.loading = false;
    st.error = '';
  } catch (error) {
    if (my !== seq) return;
    st.loading = false;
    st.error = (error as Error).message || '网络错误';
  }
}

async function loadAllConvs(my: number): Promise<void> {
  const queue = conversations.value.slice();
  async function worker(): Promise<void> {
    while (queue.length) {
      if (my !== seq) return;
      await loadConv(queue.shift()!, 0);
    }
  }
  const workers: Promise<void>[] = [];
  for (let i = 0; i < Math.min(4, queue.length); i += 1) workers.push(worker());
  await Promise.all(workers);
}

async function loadMessages(): Promise<void> {
  const my = ++seq;
  try {
    const q = new URLSearchParams();
    if (scene.value) q.set('scene', scene.value);
    await fetchGroups();
    const data = await api<{ conversations?: Conv[] }>(`/api/messages/conversations${q.toString() ? `?${q.toString()}` : ''}`);
    if (my !== seq) return;
    conversations.value = data.conversations || [];
    Object.keys(states).forEach((key) => { delete states[key]; });
    updateSummary();
    await loadAllConvs(my);
  } catch (error) {
    showAlert((error as Error).message, 'err');
  }
}

function updateSummary(): void {
  if (!conversations.value.length) { summary.value = '全部消息永久保留'; return; }
  let g = 0, c = 0, s = 0;
  conversations.value.forEach((conv) => {
    if (conv.scene === 'group') g += 1;
    else if (conv.scene === 'c2c') c += 1;
    else s += 1;
  });
  summary.value = `共 ${conversations.value.length} 个会话（群聊 ${g}${c ? ` · 私聊 ${c}` : ''}${s ? ` · 服务器 ${s}` : ''}）· 每张卡片都能上下翻页 · 全部消息永久保留`;
}

function resetFilter(): void {
  keyword.value = '';
  from.value = '';
  to.value = '';
  scene.value = '';
  void loadMessages();
}

// ---- 卡片发送 ----
async function sendText(conv: Conv, card: InstanceType<typeof MsgConvCard> | undefined, content: string): Promise<void> {
  if (!conv.openid) { showAlert('这条消息没有可用的发送目标（缺 OpenID）', 'err'); return; }
  try {
    await api('/send', {
      method: 'POST',
      body: JSON.stringify({ scene: conv.scene === 'c2c' ? 'c2c' : 'group', openid: conv.openid, msg_type: 0, content }),
    });
    card?.clearInput();
    showAlert(`已发送到${conv.scene === 'c2c' ? '私聊' : '群聊'}`);
  } catch (error) {
    showAlert((error as Error).message, 'err');
  }
}

async function sendMedia(conv: Conv, payload: Record<string, unknown>, label: string): Promise<void> {
  if (!conv.openid) { showAlert('这条消息没有可用的发送目标（缺 OpenID）', 'err'); return; }
  payload.scene = conv.scene === 'c2c' ? 'c2c' : 'group';
  payload.openid = conv.openid;
  try {
    await api('/send', { method: 'POST', body: JSON.stringify(payload) });
    showAlert(`已发送${label}到${conv.scene === 'c2c' ? '私聊' : '群聊'}`);
  } catch (error) {
    showAlert((error as Error).message, 'err');
  }
}

async function sendFile(conv: Conv, file: File): Promise<void> {
  if (file.size > MAX_MEDIA_MB * 1024 * 1024) {
    showAlert(`文件 ${(Math.round(file.size / 1024 / 1024 * 10) / 10)}MB，超过 ${MAX_MEDIA_MB}MB 发不了（去「图库」上传后从图库选）`, 'err');
    return;
  }
  const kind = mediaKindOf(file);
  try {
    const base64 = await fileToBase64(file);
    await sendMedia(conv, { msg_type: 7, media_base64: base64, media_type: kind }, `（本地${MEDIA_KIND_LABEL[kind]} ${file.name}）`);
  } catch (error) {
    showAlert((error as Error).message, 'err');
  }
}

// ---- 图库浮层（从图库选择媒体发出去） ----
interface GalRow { id: number; mediaType?: string; kind?: string; name?: string; mediaLabel?: string; isLocal?: boolean; [key: string]: unknown }

const galPop = reactive({ visible: false, hint: '', x: 0, y: 0 });
const galRows = ref<GalRow[]>([]);
let galTarget: Conv | null = null;

function galLabel(row: GalRow): string {
  const mt = String(row.mediaType || 'image');
  return mt === 'image'
    ? (row.kind === 'morning' ? '早安' : row.kind === 'night' ? '晚安' : '通用')
    : (mt === 'video' ? '视频' : mt === 'audio' ? '语音' : '文件');
}

function galThumb(row: GalRow): GalThumb {
  return galThumbOf(row);
}

async function pickGallery(conv: Conv, anchor: HTMLElement): Promise<void> {
  if (galPop.visible && galTarget === conv) { closeGal(); return; }
  galTarget = conv;
  galPop.visible = true;
  galPop.hint = `发给 ${conv.title}`;
  galRows.value = [];
  try {
    const data = await api<{ images?: GalRow[] }>('/api/greeting/list');
    // 只挑已经缓存到磁盘的（链接型 QQ 附件过期就打不开了，发不出去）
    galRows.value = (data.images || []).filter((r) => r.isLocal !== false);
    if (!galRows.value.length) galPop.hint = '图库还没有缓存在本地的媒体：先去「图库」页上传，或把链接型条目勾选后「缓存到磁盘」。';
  } catch (error) {
    galPop.hint = `图库加载失败：${(error as Error).message}`;
  }
  const rect = anchor.getBoundingClientRect();
  galPop.x = Math.max(8, Math.min(window.innerWidth - 338, rect.left - 60));
  galPop.y = Math.max(8, rect.top - 308);
}

function closeGal(): void {
  galPop.visible = false;
  galTarget = null;
}

async function onGalPick(row: GalRow): Promise<void> {
  const conv = galTarget;
  closeGal();
  if (!conv) return;
  await sendMedia(conv, {
    msg_type: 7,
    media_gallery_id: row.id,
    media_type: row.mediaType || 'image',
  }, `（图库 #${row.id} ${row.mediaLabel || '图片'}）`);
}

function onDocClick(event: MouseEvent): void {
  if (!galPop.visible) return;
  const target = event.target as HTMLElement | null;
  if (!target) return;
  if (target.closest('.msg-gal-pop')) return;
  if (target.closest('.msg-send-pick')) return;
  closeGal();
}
function onDocKeydown(event: KeyboardEvent): void {
  if (event.key === 'Escape') closeGal();
}

// ---- 清理旧附件 ----
async function prune(): Promise<void> {
  const raw = await uiPrompt('清理超过多少天的消息附件 / 卡片 JSON？（正文永久保留；填 0 关闭策略）', '7');
  if (raw === null) return;
  const days = Number(raw);
  if (!isFinite(days) || days < 0 || days > 365) { showAlert('请输入 0 ~ 365 之间的天数', 'err'); return; }
  const pruneDays = Math.trunc(days);
  if (pruneDays > 0 && !await uiConfirm(`确定删除超过 ${pruneDays} 天的消息附件 / 卡片内容吗？消息正文会保留，删掉的内容无法恢复。`)) return;
  try {
    const data = await api<{ retentionDays: number; scanned?: number; cleared?: number }>('/api/messages/prune', {
      method: 'POST',
      body: JSON.stringify({ olderThanDays: pruneDays }),
    });
    showAlert(data.retentionDays === 0
      ? '已关闭旧附件清理策略'
      : `已按 ${data.retentionDays} 天策略清理：扫描 ${data.scanned || 0} 条，清掉附件 JSON ${data.cleared || 0} 条`);
    void loadMessages();
  } catch (error) {
    showAlert((error as Error).message, 'err');
  }
}

const cardRefs = ref<Record<string, InstanceType<typeof MsgConvCard>>>({});
function setCardRef(conv: Conv, el: unknown): void {
  if (el) cardRefs.value[conv.key] = el as InstanceType<typeof MsgConvCard>;
}

function onPage(conv: Conv, page: number): void {
  const st = states[conv.key];
  if (!st || st.loading) return;
  void loadConv(conv, page - 1);
}

function emptyState(conv: Conv): ConvState {
  return { page: 0, limit: Number(pageSize.value) || 100, total: 0, rows: [], loading: true, error: '' };
}

onMounted(() => {
  void loadMessages();
  document.addEventListener('click', onDocClick);
  document.addEventListener('keydown', onDocKeydown);
});
onBeforeUnmount(() => {
  document.removeEventListener('click', onDocClick);
  document.removeEventListener('keydown', onDocKeydown);
});
</script>

<template>
  <section class="tab">
    <div class="section">
      <div class="btn-row" style="justify-content: flex-end">
        <div class="btn-row">
          <button
            class="btn sm"
            title="清理超过 N 天消息里的附件/卡片长 JSON，正文永久保留；填 0 表示关闭策略"
            @click="prune"
          >
            🧹 清理旧附件
          </button>
          <button class="btn sm" @click="loadMessages">刷新</button>
        </div>
      </div>
      <div class="member-toolbar">
        <input v-model="keyword" type="search" placeholder="搜索内容 / 昵称" @keydown.enter="loadMessages">
        <input v-model="from" type="datetime-local" title="起始时间">
        <span class="range-sep">至</span>
        <input v-model="to" type="datetime-local" title="结束时间">
        <select v-model="scene" @change="loadMessages">
          <option value="">全部场景</option>
          <option value="group">群聊</option>
          <option value="c2c">私聊</option>
        </select>
        <select v-model.number="pageSize" @change="loadMessages">
          <option :value="50">50 条/页</option>
          <option :value="100">100 条/页</option>
          <option :value="200">200 条/页</option>
        </select>
        <button class="btn sm primary" @click="loadMessages">查询</button>
        <button class="btn sm" @click="resetFilter">重置</button>
      </div>

      <div class="msg-cards">
        <div v-if="!conversations.length" class="card msg-empty">
          <div class="hint" style="margin: 0; padding: 10px">还没有群聊或私聊（收到第一条消息 / 同步群成员后就有卡片了）</div>
        </div>
        <template v-else>
          <MsgConvCard
            v-for="conv in conversations"
            :key="conv.key"
            :ref="(el) => setCardRef(conv, el)"
            :conv="conv"
            :state="states[conv.key] || emptyState(conv)"
            :has-filter="hasFilter()"
            @page="(p) => onPage(conv, p)"
            @send-text="(content: string) => void sendText(conv, cardRefs[conv.key], content)"
            @send-file="(file: File) => void sendFile(conv, file)"
            @pick-gallery="(anchor: HTMLElement) => void pickGallery(conv, anchor)"
          />
        </template>
      </div>

      <div class="pg-bar">
        <span class="hint">{{ summary }}</span>
        <span class="hint">所有群 / 私聊都会显示卡片，每张卡片里都有「上一页 / 下一页」</span>
      </div>
    </div>

    <!-- 消息卡片 · 从图库选择（浮层） -->
    <Teleport to="body">
      <div v-show="galPop.visible" class="msg-gal-pop" :style="{ left: `${galPop.x}px`, top: `${galPop.y}px` }">
        <div class="msg-gal-pop-head">
          <b>从图库选择</b>
          <span class="hint">{{ galPop.hint }}</span>
          <button class="btn sm" type="button" @click="closeGal">✕</button>
        </div>
        <div class="msg-gal-pop-grid">
          <template v-if="galRows.length">
            <button
              v-for="row in galRows"
              :key="row.id"
              type="button"
              class="msg-gal-item"
              :title="row.name || `#${row.id}`"
              @click="onGalPick(row)"
            >
              <img v-if="galThumb(row).type === 'image' && galThumb(row).src" :src="galThumb(row).src" alt="" loading="lazy" referrerpolicy="no-referrer">
              <video v-else-if="galThumb(row).type === 'video' && galThumb(row).src" :src="galThumb(row).src" muted preload="metadata" playsinline></video>
              <span v-else class="gal-media-ico">{{ galThumb(row).icon }}<em>{{ galThumb(row).label }}</em></span>
              <span>{{ galLabel(row) }}</span>
            </button>
          </template>
          <div v-else class="hint" style="padding: 6px">图库加载中…</div>
        </div>
      </div>
    </Teleport>
  </section>
</template>
