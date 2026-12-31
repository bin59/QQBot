<!-- 标准 UI 组件：统计卡，供模块中心与各后台总览页复用（跟随主题变量） -->
<script setup lang="ts">
defineProps<{ label: string; value: string | number }>();
</script>

<template>
  <div class="vq-stat">
    <div class="vq-stat-label">{{ label }}</div>
    <div class="vq-stat-val">{{ value }}</div>
  </div>
</template>
