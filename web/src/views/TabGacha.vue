<!-- 抽卡图鉴：统计卡 + 卡牌图鉴 + 抽卡流水（原 play.ts 中的 gacha 部分） -->
<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue';
import { api, showAlert } from '@/api/client';

interface GachaCard { id: string; name: string; rarity: string; }
interface ByRarity { SSR?: number; }
interface GachaStats {
  total?: number; users?: number;
  byRarity?: ByRarity;
  byCard?: { cardId: string; count: number }[];
}
interface GachaLog {
  cardId: string; cardName: string; rarity: string; name?: string; scene: string; createdAt: string;
}

const stats = reactive<GachaStats>({});
const cards = ref<GachaCard[]>([]);
const memberQuery = ref('');
const summary = ref('正在看全站图鉴');
const logs = ref<GachaLog[]>([]);
const logRarity = ref('');
const logUser = ref('');
const logLimit = ref('50');
const logError = ref('');

function rarityBadge(rarity: string): string {
  return String(rarity || 'N');
}
function cardSrc(id: string): string {
  return `/cards/${encodeURIComponent(id)}.png`;
}

const statRate = computed(() => {
  const ssr = Number(stats.byRarity?.SSR || 0);
  return stats.total ? `${(ssr / stats.total * 100).toFixed(1)}%` : '—';
});
const ownedMap = computed<Map<string, number>>(() => {
  const list = (stats.byCard || []) as { cardId: string; count: number }[];
  const map = new Map<string, number>();
  for (const item of list) map.set(item.cardId, item.count);
  return map;
});
const statOwned = computed(() => `${ownedMap.value.size}/${cards.value.length}`);
const allMembers = ref<string[]>([]);
let membersLoaded = false;

async function loadGachaLogs(): Promise<void> {
  try {
    const params = new URLSearchParams();
    params.set('limit', logLimit.value);
    if (logRarity.value) params.set('rarity', logRarity.value);
    const user = logUser.value.trim();
    if (user) params.set('user', user);
    const data = await api<{ logs?: GachaLog[] }>(`/api/gacha/logs?${params.toString()}`);
    logs.value = data.logs || [];
    logError.value = '';
  } catch (error) {
    logError.value = (error as Error).message;
  }
}

async function loadGachaMembers(): Promise<void> {
  if (membersLoaded) return;
  try {
    const data = await api<{ members?: { name?: string }[] }>('/api/members?limit=500&sort=messages');
    const seen = new Set<string>();
    allMembers.value = (data.members || [])
      .map((m) => String(m.name || '').trim())
      .filter((name) => {
        if (!name || seen.has(name)) return false;
        seen.add(name);
        return true;
      });
    membersLoaded = true;
  } catch { /* 下拉数据失败不影响图鉴主流程 */ }
}

async function loadGacha(): Promise<void> {
  try {
    const user = memberQuery.value.trim();
    await loadGachaMembers();
    const [statsRes, cardsRes] = await Promise.all([
      api<{ stats?: GachaStats }>('/api/gacha/stats'),
      api<{ cards?: GachaCard[]; stats?: GachaStats }>(`/api/gacha/cards${user ? `?user=${encodeURIComponent(user)}` : ''}`),
    ]);
    Object.assign(stats, statsRes.stats || {});
    cards.value = cardsRes.cards || [];
    const scope = user ? cardsRes.stats : null;
    const list = (scope ? scope.byCard : stats.byCard) || [];
    const owned = new Map<string, number>();
    for (const item of list as { cardId: string; count: number }[]) owned.set(item.cardId, item.count);
    const total = Number((scope ? scope.total : stats.total) || 0);
    const ssrCount = Number(((scope ? scope.byRarity : stats.byRarity) || {}).SSR || 0);
    summary.value = scope
      ? `正在看「${user}」的图鉴 · 累计 ${total} 抽 · SSR ${ssrCount} 张 · 已收集 ${owned.size}/${cards.value.length}`
      : `正在看全站图鉴 · 卡池 ${cards.value.length} 张`;
    await loadGachaLogs();
  } catch (error) {
    showAlert((error as Error).message, 'err');
  }
}
function showAll(): void {
  memberQuery.value = '';
  logUser.value = '';
  void loadGacha();
}
function pickMember(): void {
  logUser.value = memberQuery.value;
  void loadGacha();
}
watch([logRarity, logLimit], () => void loadGachaLogs());
watch(logUser, () => void loadGachaLogs());

onMounted(loadGacha);
</script>

<template>
  <section class="tab">
    <div class="section">
      <div class="btn-row" style="justify-content: space-between">
        <h2 style="margin: 0">抽卡图鉴</h2>
        <button class="btn sm" @click="loadGacha">刷新</button>
      </div>
      <div class="grid" style="margin-top: 10px">
        <div class="card">
          <h3>累计抽卡</h3>
          <div class="stat">{{ stats.total || 0 }}</div>
          <div class="hint">全部抽卡流水</div>
        </div>
        <div class="card">
          <h3>参与人数</h3>
          <div class="stat">{{ stats.users || 0 }}</div>
          <div class="hint">抽过卡的群友</div>
        </div>
        <div class="card">
          <h3>SSR 出货</h3>
          <div class="stat">{{ Number(stats.byRarity?.SSR || 0) }}</div>
          <div class="hint">传说卡次数</div>
        </div>
        <div class="card">
          <h3>实际 SSR 率</h3>
          <div class="stat">{{ statRate }}</div>
          <div class="hint">按流水统计</div>
        </div>
        <div class="card">
          <h3>收集进度</h3>
          <div class="stat">{{ statOwned }}</div>
          <div class="hint">已获得的卡牌种类</div>
        </div>
      </div>

      <h2 style="margin: 18px 0 10px">卡牌图鉴</h2>
      <div class="member-toolbar">
        <input
          v-model="memberQuery"
          type="search"
          list="gachaMemberList"
          placeholder="按群友检索：输入昵称或点右侧下拉选择"
          @change="pickMember"
          @keydown.enter="pickMember"
        >
        <datalist id="gachaMemberList">
          <option v-for="name in allMembers" :key="name" :value="name"></option>
        </datalist>
        <button class="btn sm" @click="showAll">看全部</button>
        <span class="hint">{{ summary }}</span>
      </div>
      <div class="gacha-grid">
        <div v-if="!cards.length" class="hint">卡池为空</div>
        <div
          v-for="card in cards"
          :key="card.id"
          class="gacha-card"
          :class="{ locked: !ownedMap.get(card.id) }"
        >
          <span v-if="ownedMap.get(card.id)" class="cnt">×{{ ownedMap.get(card.id) }}</span>
          <img :src="cardSrc(card.id)" :alt="card.name">
          <b>{{ card.name }}</b>
          <span class="rarity-badge" :class="`rarity-${rarityBadge(card.rarity)}`">{{ rarityBadge(card.rarity) }}</span>
        </div>
      </div>

      <h2 style="margin: 18px 0 10px">抽卡流水</h2>
      <div class="member-toolbar">
        <select v-model="logRarity">
          <option value="">全部稀有度</option>
          <option value="SSR">SSR · 传说</option>
          <option value="SR">SR · 史诗</option>
          <option value="R">R · 稀有</option>
          <option value="N">N · 常见</option>
        </select>
        <input v-model="logUser" type="search" placeholder="按群友昵称筛选">
        <select v-model="logLimit">
          <option value="50">最近 50 条</option>
          <option value="100">最近 100 条</option>
          <option value="200">最近 200 条</option>
        </select>
      </div>
      <div class="card table-wrap" style="margin-top: 10px">
        <table class="member-table">
          <thead>
            <tr>
              <th>卡面</th>
              <th>卡牌</th>
              <th>稀有度</th>
              <th>群友</th>
              <th>场景</th>
              <th>时间</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="logError"><td colspan="6">{{ logError }}</td></tr>
            <tr v-else-if="!logs.length"><td colspan="6">还没有抽卡记录，去群里发 /抽卡 试试</td></tr>
            <tr v-for="(log, i) in logs" :key="i">
              <td><img class="gacha-thumb" :src="cardSrc(log.cardId)" alt=""></td>
              <td>{{ log.cardName }}</td>
              <td><span class="rarity-badge" :class="`rarity-${rarityBadge(log.rarity)}`">{{ rarityBadge(log.rarity) }}</span></td>
              <td>{{ log.name || '未知群友' }}</td>
              <td>{{ log.scene }}</td>
              <td class="mono">{{ log.createdAt }}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <div class="hint">
        积分只有一份：签到和钓鱼都加在同一个余额里。每次 /抽卡 消耗 10 积分，每人每天最多 3 次；每次抽卡都会写入流水，发图失败也照常记录，卡牌不会丢。
      </div>
    </div>
  </section>
</template>
