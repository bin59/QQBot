<!-- 倒计时列表：群里创建的倒计时，可按 ID 删除 -->
<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { api, showAlert, uiConfirm } from '@/api/client';

interface CountdownRow {
  id: string;
  name: string;
  target: string;
  days: number | null;
  owner: string;
}

const rows = ref<CountdownRow[]>([]);

async function load(): Promise<void> {
  try {
    const data = await api<{ countdowns?: CountdownRow[] }>('/api/data');
    rows.value = data.countdowns || [];
  } catch (error) {
    showAlert((error as Error).message, 'err');
  }
}

async function remove(item: CountdownRow): Promise<void> {
  if (!await uiConfirm(`确定删除倒计时 ${item.id} 吗？`)) return;
  try {
    await api('/api/data/countdown/delete', { method: 'POST', body: JSON.stringify({ id: item.id }) });
    showAlert('已删除');
    void load();
  } catch (error) {
    showAlert((error as Error).message, 'err');
  }
}

onMounted(load);
</script>

<template>
  <section class="tab">
    <div class="section">
      <div class="btn-row" style="justify-content: space-between">
        <h2 style="margin: 0">倒计时列表</h2>
        <button class="btn sm" @click="load">刷新</button>
      </div>
      <div class="card table-wrap" style="margin-top: 10px">
        <table>
          <thead>
            <tr>
              <th>ID</th><th>名称</th><th>目标日期</th><th>剩余</th><th>创建者</th><th>操作</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="!rows.length"><td colspan="6">还没有倒计时</td></tr>
            <tr v-for="item in rows" :key="item.id">
              <td class="mono">{{ item.id }}</td>
              <td>{{ item.name }}</td>
              <td class="mono">{{ item.target }}</td>
              <td>
                <span v-if="item.days == null" class="tag red">无效日期</span>
                <span v-else-if="item.days < 0" class="tag red">已过期</span>
                <span v-else class="tag green">{{ item.days }} 天</span>
              </td>
              <td class="mono">{{ item.owner }}</td>
              <td><button class="btn sm danger" @click="remove(item)">删除</button></td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </section>
</template>
