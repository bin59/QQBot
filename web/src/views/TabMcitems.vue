<!-- MC工具与资源 · 全物品查询：内嵌独立网页 iframe（原 mcitems.ts） -->
<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue';

const MCITEMS_URL = '/mc-items/index.html?embed=1';
const wrap = ref<HTMLElement | null>(null);
const frame = ref<HTMLIFrameElement | null>(null);
const full = ref(false);
const hint = ref('已加载 · 内置静态副本（离线可用）');

function reload(): void {
  if (!frame.value) return;
  frame.value.src = 'about:blank';
  setTimeout(() => { if (frame.value) frame.value.src = MCITEMS_URL; }, 30);
}
function setFull(open: boolean): void {
  full.value = open;
}
function openNewWindow(): void {
  window.open(MCITEMS_URL, '_blank', 'noopener');
}
function onKeydown(event: KeyboardEvent): void {
  if (event.key === 'Escape' && full.value) setFull(false);
}
onMounted(() => {
  document.addEventListener('keydown', onKeydown);
  if (frame.value) frame.value.src = MCITEMS_URL;
});
onUnmounted(() => document.removeEventListener('keydown', onKeydown));
</script>

<template>
  <section class="tab">
    <div class="section">
      <h2>MC工具与资源 · 全物品查询</h2>
      <div>
        <p class="hint" style="margin: 0 0 8px">
          Minecraft Java 26.4.1 原版全物品查询：1686 个物品、1247 张贴图、中英双语、分类筛选与属性速查；页面零依赖、离线可用。
        </p>
        <div class="mcsm-bar">
          <button class="btn sm" @click="reload">↻ 刷新</button>
          <button class="btn sm" @click="openNewWindow">↗ 新窗口打开</button>
          <button class="btn sm" @click="setFull(!full)">⛶ {{ full ? '退出全屏' : '全屏' }}</button>
          <span class="hint" style="margin: 0">{{ hint }}</span>
        </div>
      </div>
    </div>
    <div ref="wrap" class="mcsm-wrap" :class="{ full }">
      <button
        v-if="full"
        class="btn sm"
        style="position: absolute; top: 10px; right: 10px; z-index: 2"
        @click="setFull(false)"
      >
        退出全屏（Esc）
      </button>
      <iframe
        ref="frame"
        title="Minecraft 全物品查询"
        referrerpolicy="no-referrer"
        allow="fullscreen; clipboard-read; clipboard-write"
      ></iframe>
    </div>
  </section>
</template>
