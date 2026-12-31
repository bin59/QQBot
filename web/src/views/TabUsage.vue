<!-- 命令使用记录（原 members.ts 里的 loadUsage） -->
<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { api, showAlert } from '@/api/client';

interface UsageRow {
  command: string;
  memberName?: string;
  scene: string;
  usedAt: string;
}

const rows = ref<UsageRow[]>([]);
const error = ref('');

async function load(): Promise<void> {
  try {
    const data = await api<{ usage?: UsageRow[] }>('/api/usage?limit=200');
    rows.value = data.usage || [];
    error.value = '';
  } catch (e) {
    error.value = (e as Error).message;
  }
}

onMounted(load);
</script>

<template>
  <section class="tab">
    <div class="section">
      <div class="btn-row" style="justify-content: space-between">
        <h2 style="margin: 0">命令使用记录</h2>
        <button class="btn sm" @click="load">刷新</button>
      </div>
      <div class="card table-wrap" style="margin-top: 10px">
        <table>
          <thead>
            <tr>
              <th>#</th>
              <th>命令</th>
              <th>群友</th>
              <th>场景</th>
              <th>时间</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="error"><td colspan="5">{{ error }}</td></tr>
            <tr v-else-if="!rows.length"><td colspan="5">暂无命令调用记录</td></tr>
            <tr v-for="(item, i) in rows" v-else :key="i">
              <td>{{ i + 1 }}</td>
              <td class="mono"><b>/{{ item.command }}</b></td>
              <td>{{ item.memberName || '未知群友' }}</td>
              <td>{{ item.scene }}</td>
              <td class="mono">{{ String(item.usedAt).slice(11, 23) }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </section>
</template>
