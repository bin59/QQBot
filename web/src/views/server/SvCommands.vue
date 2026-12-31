<!-- 服务器 · 群内命令：服务器注册的 9 条命令速查 -->
<script setup lang="ts">
import { ref } from 'vue';
import { api } from '@/api/client';

interface CmdRow { name: string; aliases?: string[]; description?: string }

const rows = ref<CmdRow[]>([]);
const loaded = ref(false);

async function load(): Promise<void> {
  const data = await api<{ commands?: CmdRow[] }>('/api/server/commands');
  rows.value = data.commands || [];
  loaded.value = true;
}

defineExpose({ reload: load });
</script>

<template>
  <div>
    <div class="card table-wrap">
      <table>
        <thead>
          <tr><th>命令</th><th>别名</th><th>用途</th></tr>
        </thead>
        <tbody>
          <tr v-if="!loaded"><td colspan="3">加载中…</td></tr>
          <tr v-else-if="!rows.length"><td colspan="3">没找到服务器命令</td></tr>
          <tr v-for="cmd in rows" :key="cmd.name">
            <td><span class="mono">/{{ cmd.name }}</span></td>
            <td>{{ (cmd.aliases || []).map((a: string) => '/' + a).join(' ') }}</td>
            <td>{{ cmd.description }}</td>
          </tr>
        </tbody>
      </table>
    </div>
    <div class="hint">
      这些是群里能用的 9
      条服务器命令；只有上面「展示群」里勾过的群（或没勾时的所有群）能查。
    </div>
  </div>
</template>
