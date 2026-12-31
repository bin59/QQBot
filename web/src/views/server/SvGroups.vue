<!-- 服务器 · 展示群：只有勾选的群能查服务器命令（一个不勾 = 所有群都能查） -->
<script setup lang="ts">
import { ref } from 'vue';
import { api, showAlert } from '@/api/client';

interface GroupItem { groupOpenid: string; name?: string; displayName?: string }

const groups = ref<GroupItem[]>([]);
const picked = ref<string[]>([]);
const loaded = ref(false);

async function load(): Promise<void> {
  const settings = await api<{ settings?: { serverInfo?: { groups?: string[] } } }>('/api/settings');
  picked.value = ((settings.settings?.serverInfo?.groups) || []).slice();
  const data = await api<{ groups?: GroupItem[] }>('/api/groups');
  groups.value = data.groups || [];
  loaded.value = true;
}

function groupLabel(g: GroupItem): string {
  return g.displayName || g.name || ('群 ' + g.groupOpenid.slice(-6));
}

async function save(): Promise<void> {
  try {
    await api('/api/settings', { method: 'POST', body: JSON.stringify({ serverInfo: { groups: picked.value } }) });
    showAlert(picked.value.length
      ? '已保存：只有这 ' + picked.value.length + ' 个群能查服务器数据'
      : '已保存：所有群都能查服务器数据');
  } catch (error) {
    showAlert((error as Error).message, 'err');
  }
}

function reload(): void { void load(); }

defineExpose({ reload });
</script>

<template>
  <div class="card">
    <h3>允许查服务器数据的群</h3>
    <div class="si-groups">
      <span v-if="!loaded" class="hint">加载中…</span>
      <span v-else-if="!groups.length" class="hint">还没见到任何群，点「刷新群列表」再试</span>
      <template v-else>
        <label v-for="g in groups" :key="g.groupOpenid">
          <input v-model="picked" type="checkbox" :value="g.groupOpenid" />
          {{ groupLabel(g) }}
        </label>
      </template>
    </div>
    <div class="hint">
      <b>一个都不勾 = 所有群都能看</b
      >（默认）；勾了就只有选中的群能用这 9
      条服务器命令，其它群和私聊会被挡住。保存后立即生效，不用重启。
    </div>
    <div class="btn-row" style="margin-top: 10px">
      <button class="btn sm" @click="reload">↻ 刷新群列表</button>
      <button class="btn primary" @click="save">保存展示群</button>
    </div>
  </div>
</template>
