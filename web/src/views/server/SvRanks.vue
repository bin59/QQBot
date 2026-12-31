<!-- 服务器 · 排行榜：Plan 采样数据，南瓜币 / 在线时长 / 阵亡 / 击杀 -->
<script setup lang="ts">
import { ref } from 'vue';
import { api, showAlert } from '@/api/client';
import PagerBar from '@/ui/PagerBar.vue';
import { svDuration, svNum } from './format';

interface RankRow { name: string; platform?: string; value?: number; balance?: number; extra?: number }

const kind = ref('balance');
const rows = ref<RankRow[]>([]);
const total = ref(0);
const page = ref(1);
const pages = ref(1);
const unavailable = ref('');
const SIZE = 15;

async function load(): Promise<void> {
  unavailable.value = '';
  try {
    const offset = (page.value - 1) * SIZE;
    const data = await api<{ available?: boolean; reason?: string; total?: number; rows?: RankRow[] }>(
      '/api/server/ranks?kind=' + encodeURIComponent(kind.value) + '&limit=' + SIZE + '&offset=' + offset);
    if (!data.available) {
      unavailable.value = data.reason || 'Plan 未连接';
      rows.value = [];
      total.value = 0;
      pages.value = 1;
      return;
    }
    rows.value = data.rows || [];
    total.value = Number(data.total) || 0;
    pages.value = Math.max(1, Math.ceil(total.value / SIZE));
  } catch (error) {
    showAlert((error as Error).message, 'err');
  }
}

function valueText(row: RankRow): string {
  if (kind.value === 'balance') return svNum(row.balance, 2);
  if (kind.value === 'playtime') return svDuration(row.value);
  return svNum(row.value);
}
function extraText(row: RankRow): string {
  if (kind.value === 'playtime') return svNum(row.extra) + ' 次登录';
  if (kind.value === 'deaths' || kind.value === 'kills') return '玩家击杀 ' + svNum(row.extra);
  return '';
}
function reload(): void { page.value = 1; void load(); }
function onPage(): void { void load(); }

defineExpose({ reload });
</script>

<template>
  <div>
    <div class="act-toolbar">
      <select
        v-model="kind"
        title="选榜单"
        style="width: auto; min-width: 150px"
        @change="reload"
      >
        <option value="balance">南瓜币</option>
        <option value="playtime">在线时长</option>
        <option value="deaths">阵亡</option>
        <option value="kills">击杀</option>
      </select>
      <button class="btn sm" @click="reload">↻ 刷新榜单</button>
      <span class="hint grow">数据来自 Plan 采样，可能与游戏内差几分钟</span>
    </div>
    <div class="card table-wrap">
      <table>
        <thead>
          <tr><th>#</th><th>玩家</th><th>平台</th><th>数值</th></tr>
        </thead>
        <tbody>
          <tr v-if="unavailable"><td colspan="4"><div class="hint">{{ unavailable }}</div></td></tr>
          <tr v-else-if="!rows.length">
            <td colspan="4">这个榜单还没有数据</td>
          </tr>
          <template v-else>
            <tr v-for="(row, i) in rows" :key="row.name">
              <td>{{ (page - 1) * SIZE + i + 1 }}</td>
              <td>{{ row.name }}</td>
              <td>{{ row.platform === 'bedrock' ? '基岩' : 'Java' }}</td>
              <td>{{ valueText(row) }} <span v-if="extraText(row)" class="hint">{{ extraText(row) }}</span></td>
            </tr>
          </template>
        </tbody>
      </table>
    </div>
    <PagerBar
      v-model:page="page"
      :pages="pages"
      :total="total"
      :size="SIZE"
      :show-size="false"
      unit="人"
      @update:page="onPage"
    />
  </div>
</template>
