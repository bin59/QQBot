<!-- 通用分页条：全站列表分页统一复用，样式沿用旧 .pg-bar -->
<script setup lang="ts">
import { PAGE_SIZES } from './pager';

const props = withDefaults(defineProps<{
  /** 当前页，1 起始 */
  page: number;
  pages: number;
  total: number;
  size: number;
  unit?: string;
  showSize?: boolean;
  sizes?: number[];
}>(), {
  unit: '条',
  showSize: true,
  sizes: () => PAGE_SIZES,
});

const emit = defineEmits<{
  (e: 'update:page', page: number): void;
  (e: 'update:size', size: number): void;
}>();

function go(page: number): void {
  emit('update:page', Math.min(Math.max(1, page), Math.max(1, props.pages)));
}
function onSize(event: Event): void {
  emit('update:size', Number((event.target as HTMLSelectElement).value) || 20);
}
</script>

<template>
  <div class="pg-bar">
    <span class="hint" data-pg-info>
      {{ total ? `共 ${total} ${unit} · 第 ${total ? (page - 1) * size + 1 : 0}–${Math.min(page * size, total)} ${unit}` : `共 0 ${unit}` }}
    </span>
    <div class="pg-btns">
      <select v-if="showSize" class="pg-size" title="每页显示条数" :value="size" @change="onSize">
        <option v-for="n in sizes" :key="n" :value="n">{{ n }} 条/页</option>
      </select>
      <button class="btn sm" type="button" title="首页" :disabled="page <= 1" @click="go(1)">«</button>
      <button class="btn sm" type="button" :disabled="page <= 1" @click="go(page - 1)">‹ 上一页</button>
      <span class="pg-now">{{ page }} / {{ Math.max(1, pages) }}</span>
      <button class="btn sm" type="button" :disabled="page >= pages" @click="go(page + 1)">下一页 ›</button>
      <button class="btn sm" type="button" title="末页" :disabled="page >= pages" @click="go(pages)">»</button>
    </div>
  </div>
</template>
