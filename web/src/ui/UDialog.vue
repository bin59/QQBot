<!-- 全局统一对话框（confirm / prompt）：替代浏览器原生弹窗，状态在 stores/session -->
<script setup lang="ts">
import { nextTick, ref, watch } from 'vue';
import { closeDialog, session } from '@/stores/session';

const inputEl = ref<HTMLInputElement | null>(null);
const okEl = ref<HTMLButtonElement | null>(null);

watch(() => session.dialog.visible, async (visible) => {
  if (!visible) return;
  await nextTick();
  if (session.dialog.input) {
    inputEl.value?.focus();
    inputEl.value?.select();
  } else {
    okEl.value?.focus();
  }
});

function onKeydown(event: KeyboardEvent): void {
  if (!session.dialog.visible) return;
  if (event.key === 'Escape') closeDialog(null);
  else if (event.key === 'Enter') closeDialog(session.dialog.input ? session.dialog.value : 'ok');
}

function submit(): void {
  closeDialog(session.dialog.input ? session.dialog.value : 'ok');
}
</script>

<template>
  <Teleport to="body">
    <div
      class="ui-dialog-mask"
      :class="{ show: session.dialog.visible }"
      @keydown="onKeydown"
      @click.self="closeDialog(null)"
    >
      <div v-if="session.dialog.visible" class="ui-dialog" role="dialog" aria-modal="true">
        <h3>{{ session.dialog.title }}</h3>
        <p class="ui-dialog-msg">{{ session.dialog.message }}</p>
        <input
          v-if="session.dialog.input"
          ref="inputEl"
          v-model="session.dialog.value"
          type="text"
        >
        <div class="ui-dialog-actions">
          <button v-if="!session.dialog.noCancel" type="button" class="btn" @click="closeDialog(null)">取消</button>
          <button ref="okEl" type="button" class="btn primary" @click="submit">{{ session.dialog.okText }}</button>
        </div>
      </div>
    </div>
  </Teleport>
</template>
