<!-- 消息记录 · 单张会话卡片：自己的分页、发送表单与附件展示 -->
<script setup lang="ts">
import { computed, ref } from 'vue';
import PagerBar from '@/ui/PagerBar.vue';
import {
  msgArk, msgAttachments, msgAttViews, msgDayLabel, msgDayOf, msgEventTag, msgFaceClean,
  msgIsServer, msgTimeOf, galThumbOf, msgAttExpiry, type MsgRow, type Conv, type ConvState,
} from '@/utils/message';

const msgAttList = msgAttachments;

function expiryText(m: MsgRow): string {
  const exp = msgAttExpiry(String(m.receivedAt || ''));
  if (!exp.text) return '';
  return exp.expired ? '链接已过期' : `有效期至 ${exp.text}`;
}
function expiryExpired(m: MsgRow): boolean {
  return msgAttExpiry(String(m.receivedAt || '')).expired;
}

const props = defineProps<{ conv: Conv; state: ConvState; hasFilter: boolean }>();

const emit = defineEmits<{
  (e: 'page', page: number): void; // 1 起始（来自分页条）
  (e: 'send-text', content: string): void;
  (e: 'send-file', file: File): void;
  (e: 'pick-gallery', anchor: HTMLElement): void;
}>();

const sendInput = ref('');
const sending = ref(false);
const fileInput = ref<HTMLInputElement | null>(null);
const sendBtn = ref<HTMLButtonElement | null>(null);

/** 消息行展开序列：同一天只显示一次日期分隔（参考 QQ）。 */
const displayRows = computed(() => {
  const out: ({ type: 'day'; label: string; key: string } | { type: 'msg'; m: MsgRow; key: string })[] = [];
  let prevDay = '';
  for (const m of props.state.rows) {
    const day = msgDayOf(m);
    if (day && day !== prevDay) {
      out.push({ type: 'day', label: msgDayLabel(day), key: `day-${day}` });
      prevDay = day;
    }
    out.push({ type: 'msg', m, key: String(m.id ?? out.length) });
  }
  return out;
});

function authorOf(m: MsgRow): string {
  return msgIsServer(m) ? `📡 ${m.authorName || '服务器'}` : (m.authorName || '未知群友');
}

function tagOf(m: MsgRow): string {
  return msgEventTag(m);
}

function emptyText(): string {
  if (props.state.loading) return '加载中…';
  if (props.state.error) return `加载失败：${props.state.error}`;
  if (!props.state.total) return props.hasFilter ? '没有符合条件的消息' : '这个会话还没有消息';
  return '本页没有消息';
}

function submitText(): void {
  const content = sendInput.value.trim();
  if (!content) return;
  emit('send-text', content);
}

function clearInput(): void {
  sendInput.value = '';
  sending.value = false;
}

defineExpose({ clearInput });

function pickFile(): void {
  if (!fileInput.value) return;
  fileInput.value.value = '';
  fileInput.value.click();
}

function onFileChange(event: Event): void {
  const files = (event.target as HTMLInputElement).files;
  const file = files && files[0];
  if (file) emit('send-file', file);
}

function pickGallery(event: MouseEvent): void {
  emit('pick-gallery', (sendBtn.value || event.currentTarget as HTMLElement));
}

function arkOf(m: MsgRow) {
  const ark = msgArk(m);
  if (!ark) return null;
  const fields = ark.fields && typeof ark.fields === 'object' ? ark.fields as Record<string, unknown> : {};
  const url = String(fields.jump_url || fields.url || fields.qqdocurl || '');
  const preview = String(fields.preview || fields.cover || fields.image || '');
  return {
    source: String(fields.source || ark.ark_name || ark.ark_type || '卡片'),
    title: String(fields.title || ark.prompt || '').slice(0, 120) || '卡片消息',
    desc: String(fields.desc || '').slice(0, 200),
    url: /^https?:\/\//i.test(url) ? url : '',
    preview: /^https?:\/\//i.test(preview) ? preview : '',
  };
}

function thumb(row: Record<string, unknown>) {
  return galThumbOf(row);
}
</script>

<template>
  <div class="card msg-card">
    <div class="msg-card-head">
      <span v-if="conv.scene === 'server'" class="tag orange" title="机器人自己转发的服务器消息（群服互通）">服务器</span>
      <span v-else-if="conv.scene === 'c2c'" class="tag orange">私聊</span>
      <span v-else class="tag green" :title="`群 OpenID ${conv.openid}`">群聊</span>
      <b :title="conv.title">{{ conv.title }}</b>
      <span v-if="conv.scene !== 'server'" class="hint mono" :title="`${conv.scene === 'c2c' ? 'OpenID ' : '群 OpenID '}${conv.openid}`">{{ String(conv.openid || '').slice(-8) }}</span>
      <span class="hint">共 {{ state.total }} 条</span>
    </div>

    <div class="msg-rows">
      <div v-if="!state.rows.length || state.loading || state.error" class="msg-rows-empty">{{ emptyText() }}</div>
      <template v-else>
        <template v-for="item in displayRows" :key="item.key">
          <div v-if="item.type === 'day'" class="msg-day">{{ item.label }}</div>
          <div v-else class="msg-row" :title="String(item.m.content || '')">
            <span class="msg-time">{{ msgTimeOf(item.m) }}</span>
            <span class="msg-author">{{ authorOf(item.m) }}</span>
            <span v-if="tagOf(item.m)" class="tag" :title="`事件类型：${item.m.eventType}`">{{ tagOf(item.m) }}</span>
            <div class="msg-text">
              {{ msgFaceClean(String(item.m.content || '')).slice(0, 300) }}
              <!-- 附件 -->
              <template v-for="(att, idx) in msgAttViews(msgAttList(item.m), item.m.id)" :key="idx">
                <span class="msg-att-item">
                  <a v-if="att.kind === 'image'" class="msg-att-img" :href="att.src" target="_blank" rel="noopener noreferrer" :title="`点开看原图: ${att.name}`">
                    <img :src="att.src" loading="lazy" referrerpolicy="no-referrer" :alt="att.name">
                  </a>
                  <a v-else-if="att.kind === 'video'" class="msg-att" :href="att.view" target="_blank" rel="noopener noreferrer" title="新窗口打开播放（不会直接下载）">🎬 视频{{ att.name ? ` · ${att.name}` : '' }} <span v-if="att.size" class="hint">{{ att.size }}</span></a>
                  <a v-else-if="att.kind === 'voice'" class="msg-att" :href="att.view">🎤 语音{{ att.asr ? `：${att.asr}` : '' }}</a>
                  <a v-else class="msg-att" :href="att.view">📎 {{ att.name }} <span v-if="att.size" class="hint">{{ att.size }}</span></a>
                  <a v-if="att.download" class="msg-att-down" :href="att.download" target="_blank" rel="noopener noreferrer" title="下载（文件名带后缀）">⬇</a>
                  <span v-if="expiryText(item.m)" class="msg-att-exp" :class="{ expired: expiryExpired(item.m) }" title="按 QQ 附件链接常见 2 小时有效期估算；过期后链接打不开，可在图库勾选「缓存到磁盘」">{{ expiryText(item.m) }}</span>
                </span>
              </template>
              <!-- 结构化卡片（小程序 / 分享卡片） -->
              <div v-if="arkOf(item.m)" class="msg-ark">
                <a v-if="arkOf(item.m)!.preview" class="msg-att-img" :href="arkOf(item.m)!.url || arkOf(item.m)!.preview" target="_blank" rel="noopener">
                  <img :src="arkOf(item.m)!.preview" loading="lazy" alt="" referrerpolicy="no-referrer">
                </a>
                <div class="msg-ark-body">
                  <span class="tag orange">{{ arkOf(item.m)!.source }}</span>
                  <span v-if="!arkOf(item.m)!.url" class="hint">（官方卡片未带跳转链接）</span>
                </div>
                <div class="msg-ark-title">
                  <a v-if="arkOf(item.m)!.url" :href="arkOf(item.m)!.url" target="_blank" rel="noopener" title="点开卡片链接">{{ arkOf(item.m)!.title }} ↗</a>
                  <template v-else>{{ arkOf(item.m)!.title }}</template>
                </div>
                <div v-if="arkOf(item.m)!.desc" class="msg-ark-desc">{{ arkOf(item.m)!.desc }}</div>
              </div>
            </div>
          </div>
        </template>
      </template>
    </div>

    <PagerBar
      class="msg-card-pager"
      :page="state.page + 1"
      :pages="Math.max(1, Math.ceil(state.total / Math.max(1, state.limit)))"
      :total="state.total"
      :size="Math.max(1, state.limit)"
      :show-size="false"
      @update:page="(p) => emit('page', p)"
    />

    <form v-if="conv.scene !== 'server'" class="msg-send-form" @submit.prevent="submitText">
      <input
        v-model="sendInput"
        class="msg-send-input"
        type="text"
        :placeholder="`发到 ${conv.title}…`"
        autocomplete="off"
        :disabled="!conv.openid"
      >
      <button class="btn sm msg-send-pick" type="button" title="发本地文件（图片 / 视频 / 语音 / 文件，≤5MB）" :disabled="!conv.openid" @click="pickFile">📎</button>
      <button class="btn sm msg-send-pick" type="button" title="从图库选择（图片 / 视频 / 语音 / 文件）" :disabled="!conv.openid" @click="pickGallery($event)">🖼</button>
      <input ref="fileInput" class="msg-send-file" type="file" hidden @change="onFileChange">
      <button ref="sendBtn" class="btn sm primary" type="submit" :disabled="!conv.openid">发送</button>
    </form>
  </div>
</template>
