<!--
  服务器页外壳：顶部子页签 + 左侧子菜单（App.vue 的 navServerSub）联动。
  十个子页拆成 server/ 下的独立组件；KeepAlive 下首次切到某子页才发请求加载。
-->
<script setup lang="ts">
import { onActivated, onMounted, reactive, ref, watch } from 'vue';
import { SV_SUBS, setTabTitleOverride, tabs } from '@/stores/tabs';
import SvOverview from './server/SvOverview.vue';
import SvPlayers from './server/SvPlayers.vue';
import SvRanks from './server/SvRanks.vue';
import SvGroups from './server/SvGroups.vue';
import SvCommands from './server/SvCommands.vue';
import SvGuild from './server/SvGuild.vue';
import SvMcbind from './server/SvMcbind.vue';
import SvBridge from './server/SvBridge.vue';
import SvMcsm from './server/SvMcsm.vue';
import SvExchange from './server/SvExchange.vue';

const ACTIVE_KEYS = SV_SUBS.map((s) => s.key);

const MENU_HINTS: Record<string, string> = {
  overview: '数据来自 Plan 只读库，不连服务器进程',
  groups: '保存后立即生效，不用重启',
  bridge: 'MCQQBotBridge 插件连本机 /bridge，保存后立即重连',
  players: 'Plan 玩家档案 + 加入时间快照 + 南瓜币曲线，数据来源 BlockJournal 的查询逻辑',
  mcsm: '内嵌已部署的 MCSManager 网页，登录用面板自己的账号',
  guild: '公会数据存在本地 MySQL，不走 Plan',
  mcbind: '绑定关系存在本地 MySQL，不走 Plan',
  exchange: '群内积分按 1:N 兑换南瓜币，兑换记录存本地 MySQL',
};

const active = ref('overview');
const svStatus = ref('数据来自 Plan 只读库');
const loaded = reactive<Record<string, boolean>>({});

const paneRefs = {
  overview: ref<{ reload: () => void } | null>(null),
  players: ref<{ reload: () => void } | null>(null),
  ranks: ref<{ reload: () => void } | null>(null),
  groups: ref<{ reload: () => void } | null>(null),
  commands: ref<{ reload: () => void } | null>(null),
  guild: ref<{ reload: () => void } | null>(null),
  mcbind: ref<{ reload: () => void } | null>(null),
  bridge: ref<{ reload: () => void } | null>(null),
  mcsm: ref<{ reload: () => void } | null>(null),
  exchange: ref<{ reload: () => void } | null>(null),
};

function subLabel(key: string): string {
  return (SV_SUBS.find((s) => s.key === key) || {} as { label?: string }).label || key;
}

function activate(key: string, force = false): void {
  if (!ACTIVE_KEYS.includes(key)) key = 'overview';
  active.value = key;
  tabs.serverTab = key;
  setTabTitleOverride('server', '服务器 · ' + subLabel(key));
  if (loaded[key] && !force) return;
  loaded[key] = true;
  const child = paneRefs[key as keyof typeof paneRefs].value;
  if (child && child.reload) child.reload();
}

function switchSub(key: string): void { activate(key); }
function refresh(): void { activate(active.value, true); }

watch(() => tabs.serverTab, (next) => {
  if (next && next !== active.value) activate(next);
});

onMounted(() => {
  // 旧深链 ?svtab= 仍生效（?tab=mcbind / guild 已由 switchTab 映射到 serverTab）
  const requested = new URLSearchParams(location.search).get('svtab');
  activate(requested && ACTIVE_KEYS.includes(requested) ? requested : tabs.serverTab || 'overview');
});
onActivated(() => {
  // KeepAlive 回来时若子页没变就不重复加载；变了（左侧子菜单跳转）跟着切
  if (tabs.serverTab !== active.value) activate(tabs.serverTab);
});
</script>

<template>
  <section class="tab" id="tab-server">
    <div class="sv-head">
      <nav class="sv-tabs" role="tablist" aria-label="服务器模块导航">
        <button
          v-for="sub in SV_SUBS"
          :key="sub.key"
          class="sv-tab"
          :class="{ active: active === sub.key }"
          role="tab"
          @click="switchSub(sub.key)"
        >
          {{ sub.ico }} {{ sub.label }}
        </button>
      </nav>
      <span class="sv-status">{{ svStatus }}</span>
    </div>
    <div class="act-toolbar sv-toolbar">
      <button class="btn sm" @click="refresh">↻ 刷新数据</button>
      <button class="btn sm" @click="switchSub('groups')">👥 改展示群</button>
      <button class="btn sm" @click="switchSub('commands')">⌘ 群内命令速查</button>
      <span class="hint grow">{{ MENU_HINTS[active] || '数据来自 Plan 只读库，不连服务器进程' }}</span>
    </div>

    <div v-show="active === 'overview'" class="section">
      <SvOverview :ref="(el: any) => (paneRefs.overview = el)" @status="svStatus = $event || '数据来自 Plan 只读库'" />
    </div>
    <div v-show="active === 'players'" class="section">
      <SvPlayers :ref="(el: any) => (paneRefs.players = el)" />
    </div>
    <div v-show="active === 'ranks'" class="section">
      <SvRanks :ref="(el: any) => (paneRefs.ranks = el)" />
    </div>
    <div v-show="active === 'groups'" class="section">
      <SvGroups :ref="(el: any) => (paneRefs.groups = el)" />
    </div>
    <div v-show="active === 'commands'" class="section">
      <SvCommands :ref="(el: any) => (paneRefs.commands = el)" />
    </div>
    <div v-show="active === 'guild'" class="section">
      <SvGuild :ref="(el: any) => (paneRefs.guild = el)" />
    </div>
    <div v-show="active === 'mcbind'" class="section">
      <SvMcbind :ref="(el: any) => (paneRefs.mcbind = el)" />
    </div>
    <div v-show="active === 'bridge'" class="section">
      <SvBridge :ref="(el: any) => (paneRefs.bridge = el)" @status="svStatus = $event || '数据来自 Plan 只读库'" />
    </div>
    <div v-show="active === 'mcsm'" class="section">
      <SvMcsm :ref="(el: any) => (paneRefs.mcsm = el)" />
    </div>
    <div v-show="active === 'exchange'" class="section">
      <SvExchange :ref="(el: any) => (paneRefs.exchange = el)" />
    </div>
  </section>
</template>
