<!-- 访问 Token 登录遮罩：401 时由 session store 弹出 -->
<script setup lang="ts">
import { ref, watch, nextTick } from 'vue';
import { api } from '@/api/client';
import { hideLogin, session, setToken, showAlert } from '@/stores/session';
import { loadOverview } from '@/stores/status';

const input = ref('');
const inputEl = ref<HTMLInputElement | null>(null);

watch(() => session.loginVisible, async (visible) => {
  if (!visible) return;
  input.value = '';
  await nextTick();
  inputEl.value?.focus();
});

async function submit(): Promise<void> {
  const value = input.value.trim();
  if (!value) { showAlert('Token 不能为空', 'err'); return; }
  setToken(value);
  session.loginVisible = false;
  void loadOverview();
}

function onKeydown(event: KeyboardEvent): void {
  if (event.key === 'Enter') void submit();
}

void api;
</script>

<template>
  <input
    ref="inputEl"
    v-model="input"
    type="password"
    placeholder="输入 X-Local-Token"
    autocomplete="off"
    @keydown="onKeydown"
  >
  <div class="btn-row" style="margin-top: 16px; justify-content: flex-end">
    <button class="btn primary" @click="submit">确定</button>
  </div>
</template>
