<!-- 清空积分与倒计时：危险操作，需输入 RESET 二次确认 -->
<script setup lang="ts">
import { api, showAlert, uiConfirm, uiPrompt } from '@/api/client';
import { loadOverview } from '@/stores/status';

async function resetData(): Promise<void> {
  if (!await uiConfirm('这会清空全部签到积分和倒计时，且无法恢复。继续吗？')) return;
  const answer = await uiPrompt('请输入 RESET 确认：');
  if (answer !== 'RESET') return;
  try {
    await api('/api/data/reset', { method: 'POST', body: JSON.stringify({ confirm: 'RESET' }) });
    void loadOverview();
    showAlert('数据已清空');
  } catch (error) {
    showAlert((error as Error).message, 'err');
  }
}
</script>

<template>
  <section class="tab">
    <div class="section">
      <h2>清空积分与倒计时</h2>
      <div class="card">
        <h3>危险操作</h3>
        <div class="btn-row">
          <button class="btn danger" @click="resetData">清空全部积分与倒计时</button>
        </div>
        <div class="hint">
          清空 MySQL 中全部签到积分与倒计时记录，无法恢复，请先自行备份。
        </div>
      </div>
    </div>
  </section>
</template>
