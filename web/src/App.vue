<!--
  管理后台外壳（真 Vue 3 渲染）：侧栏导航、顶部页签、全局提示、登录遮罩、
  统一对话框与右下角消息气泡全部响应式驱动；各页面为懒加载 + KeepAlive 的 SFC。
-->
<script setup lang="ts">
import { computed, defineAsyncComponent, onBeforeUnmount, onMounted, watch } from 'vue';
import ModuleCenter from '@/views/ModuleCenter.vue';
import { session, setToken, showAlert, toggleTheme, uiPrompt } from '@/stores/session';
import { status, loadOverview } from '@/stores/status';
import {
  TITLES, SV_SUBS, initTabs, navServerClick, navServerSub, navToggleGroup,
  switchTab, tabClose, tabMenuAction, tabShowMenu, tabs,
} from '@/stores/tabs';
import UDialog from '@/ui/UDialog.vue';
import MsgBubble from '@/ui/MsgBubble.vue';
import LoginMask from '@/ui/LoginMask.vue';

const MODULE_VIEWS: Record<string, () => Promise<{ default: unknown }>> = {
  overview: () => import('@/views/TabOverview.vue'),
  send: () => import('@/views/TabSend.vue'),
  commands: () => import('@/views/TabCommands.vue'),
  custom: () => import('@/views/TabCustom.vue'),
  rules: () => import('@/views/TabRules.vue'),
  countdown: () => import('@/views/TabCountdown.vue'),
  datareset: () => import('@/views/TabDatareset.vue'),
  server: () => import('@/views/TabServer.vue'),
  activity: () => import('@/views/TabActivity.vue'),
  schedule: () => import('@/views/TabSchedule.vue'),
  gallery: () => import('@/views/TabGallery.vue'),
  messages: () => import('@/views/TabMessages.vue'),
  ai: () => import('@/views/TabAi.vue'),
  events: () => import('@/views/TabEvents.vue'),
  members: () => import('@/views/TabMembers.vue'),
  gacha: () => import('@/views/TabGacha.vue'),
  favor: () => import('@/views/TabFavor.vue'),
  minigames: () => import('@/views/TabMinigames.vue'),
  welcome: () => import('@/views/TabWelcome.vue'),
  mcres: () => import('@/views/TabMcres.vue'),
  mcitems: () => import('@/views/TabMcitems.vue'),
  usage: () => import('@/views/TabUsage.vue'),
  logs: () => import('@/views/TabLogs.vue'),
  settings: () => import('@/views/TabSettings.vue'),
  runtime: () => import('@/views/TabRuntime.vue'),
};

const VIEWS: Record<string, unknown> = { 'vue-modules': ModuleCenter };
for (const [key, loader] of Object.entries(MODULE_VIEWS)) {
  VIEWS[key] = defineAsyncComponent(loader);
}

/** 左侧手风琴分组导航数据 */
const NAV_GROUPS: { key: string; ico: string; label: string; items: { key: string; ico: string; label: string }[] }[] = [
  { key: 'chat', ico: '💬', label: '信息互动', items: [
    { key: 'send', ico: '➤', label: '发消息' },
    { key: 'messages', ico: '✉', label: '消息记录' },
    { key: 'events', ico: '⚡', label: '事件记录' },
    { key: 'ai', ico: '✧', label: 'AI 对话' },
  ] },
  { key: 'play', ico: '🎮', label: '群玩法', items: [
    { key: 'activity', ico: '📅', label: '活动' },
    { key: 'schedule', ico: '⏰', label: '定时' },
    { key: 'members', ico: '☺', label: '群友档案' },
    { key: 'gacha', ico: '🃏', label: '抽卡图鉴' },
    { key: 'favor', ico: '💗', label: '好感度' },
    { key: 'minigames', ico: '🎲', label: '小游戏' },
    { key: 'welcome', ico: '👋', label: '新人欢迎' },
    { key: 'vue-modules', ico: '🧩', label: '模块中心' },
  ] },
  { key: 'mctools', ico: '🧰', label: 'MC工具与资源', items: [
    { key: 'mcres', ico: '🔗', label: '资源导航' },
    { key: 'mcitems', ico: '🔎', label: '全物品查询' },
  ] },
  { key: 'settings', ico: '⚙', label: '设置', items: [
    { key: 'settings', ico: '🎛', label: '参数设置' },
    { key: 'runtime', ico: '▤', label: '运行配置' },
    { key: 'commands', ico: '▷', label: '命令列表' },
    { key: 'custom', ico: '✦', label: '自定义命令' },
    { key: 'rules', ico: '❝', label: '本地台词' },
    { key: 'usage', ico: '📈', label: '命令统计' },
    { key: 'countdown', ico: '⏳', label: '倒计时列表' },
    { key: 'datareset', ico: '⚠', label: '清空积分与倒计时' },
  ] },
];

const activeView = computed(() => (tabs.currentTab ? VIEWS[tabs.currentTab] : null));
const openTabKeys = computed(() => tabs.openTabs.filter((key) => !!VIEWS[key]));

function tabLabel(key: string): string {
  return tabs.titleOverride[key] || (TITLES[key] ? TITLES[key][0] : key);
}

async function openTokenDialog(): Promise<void> {
  const value = await uiPrompt('输入 X-Local-Token（留空表示清除）：', session.token);
  if (value === null) return;
  setToken(value);
  showAlert('Token 已保存到当前浏览器');
  void loadOverview();
}

function hideMenu(): void {
  tabs.menuVisible = false;
  tabs.menuKey = '';
}

function onDocClick(event: MouseEvent): void {
  const target = event.target as HTMLElement | null;
  if (!target || !target.closest('#tabMenu')) hideMenu();
}
function onDocKeydown(event: KeyboardEvent): void {
  if (event.key === 'Escape') hideMenu();
}

let overviewTimer: ReturnType<typeof setInterval> | null = null;

watch(() => tabs.navCollapsed, (collapsed) => {
  document.body.classList.toggle('nav-collapsed', collapsed);
}, { immediate: true });

onMounted(() => {
  document.addEventListener('click', onDocClick);
  document.addEventListener('keydown', onDocKeydown);
  void loadOverview();
  // 概览页激活时每 10 秒自动刷新
  overviewTimer = setInterval(() => {
    if (tabs.currentTab === 'overview' && !document.hidden) void loadOverview();
  }, 10000);
});
onBeforeUnmount(() => {
  document.removeEventListener('click', onDocClick);
  document.removeEventListener('keydown', onDocKeydown);
  if (overviewTimer) clearInterval(overviewTimer);
});
</script>

<template>
  <div class="app">
    <aside class="sidebar">
      <div class="brand">
        <div class="cube"></div>
        <div class="brand-text">
          <b>🎃猫娘机器人</b><small>本地管理后台</small>
        </div>
        <button
          class="side-toggle"
          type="button"
          :title="tabs.navCollapsed ? '展开左侧菜单' : '收起左侧菜单'"
          aria-label="收起或展开左侧菜单"
          @click="tabs.navCollapsed = !tabs.navCollapsed"
        >
          {{ tabs.navCollapsed ? '»' : '«' }}
        </button>
      </div>
      <nav class="nav">
        <!-- 概览 -->
        <button
          class="nav-item"
          :class="{ active: tabs.currentTab === 'overview' }"
          title="概览"
          @click="switchTab('overview')"
        >
          <span class="ico">▦</span><span class="lbl">概览</span>
        </button>

        <!-- 服务器（带子菜单） -->
        <button
          class="nav-item"
          :class="{ active: tabs.currentTab === 'server' }"
          title="服务器"
          @click="navServerClick"
        >
          <span class="ico">🖥</span><span class="lbl">服务器</span><span class="nav-caret">▾</span>
        </button>
        <div class="nav-sub" :class="{ open: tabs.serverSubOpen }">
          <button
            v-for="sub in SV_SUBS"
            :key="sub.key"
            class="nav-sub-item"
            :class="{ active: tabs.currentTab === 'server' && tabs.serverTab === sub.key }"
            :title="sub.label"
            @click="navServerSub(sub.key)"
          >
            <span class="ico">{{ sub.ico }}</span><span class="lbl">{{ sub.label }}</span>
          </button>
        </div>

        <!-- 手风琴分组 -->
        <div
          v-for="group in NAV_GROUPS"
          :key="group.key"
          class="nav-group"
          :class="{ open: tabs.openGroup === group.key }"
        >
          <button class="nav-item nav-group-head" type="button" :title="group.label" @click="navToggleGroup(group.key)">
            <span class="ico">{{ group.ico }}</span><span class="lbl">{{ group.label }}</span><span class="nav-caret">▾</span>
          </button>
          <div class="nav-group-body">
            <button
              v-for="sub in group.items"
              :key="sub.key"
              class="nav-item"
              :class="{ active: tabs.currentTab === sub.key }"
              :title="sub.label"
              @click="switchTab(sub.key)"
            >
              <span class="ico">{{ sub.ico }}</span><span class="lbl">{{ sub.label }}</span>
            </button>
          </div>
        </div>

        <!-- 顶级：图库 / 运行日志 -->
        <button
          class="nav-item"
          :class="{ active: tabs.currentTab === 'gallery' }"
          title="图库"
          @click="switchTab('gallery')"
        >
          <span class="ico">🖼</span><span class="lbl">图库</span>
        </button>
        <button
          class="nav-item"
          :class="{ active: tabs.currentTab === 'logs' }"
          title="运行日志"
          @click="switchTab('logs')"
        >
          <span class="ico">☰</span><span class="lbl">运行日志</span>
        </button>
      </nav>
      <div class="side-foot">
        仅监听本机 · 不要暴露到公网<br>WorkBuddy QQBot Bridge
      </div>
    </aside>

    <main class="main">
      <div class="topbar">
        <div class="tabbar" role="tablist" aria-label="页面页签">
          <span v-if="!openTabKeys.length" class="tab-empty">所有页签已关闭，从左侧菜单点开任意页面</span>
          <div
            v-for="key in openTabKeys"
            :key="key"
            class="tab-chip"
            :class="{ active: tabs.currentTab === key }"
            role="tab"
            tabindex="0"
            :aria-selected="tabs.currentTab === key ? 'true' : 'false'"
            :title="`${tabLabel(key)}（右键更多操作）`"
            @click="switchTab(key)"
            @keydown.enter.prevent="switchTab(key)"
            @keydown.space.prevent="switchTab(key)"
            @contextmenu="tabShowMenu($event, key)"
          >
            <span>{{ tabLabel(key) }}</span>
            <button type="button" class="tab-x" title="关闭此页签" :aria-label="`关闭 ${tabLabel(key)}`" @click.stop="tabClose(key)">×</button>
          </div>
        </div>
        <div class="top-actions">
          <span class="pill">
            <span class="dot" :class="status.connected ? 'on' : 'off'"></span>
            <span>{{ status.connected ? '网关在线' : '网关离线' }}</span>
          </span>
          <button class="btn sm" title="切换主题" @click="toggleTheme">◐ 主题</button>
          <button class="btn sm" title="设置访问 Token" @click="openTokenDialog">🔑 Token</button>
        </div>
      </div>

      <div
        class="tab-menu"
        :class="{ show: tabs.menuVisible }"
        role="menu"
        :style="tabs.menuVisible ? { left: `${tabs.menuX}px`, top: `${tabs.menuY}px` } : undefined"
      >
        <button type="button" @click="tabMenuAction('close')">关闭此页签</button>
        <button type="button" @click="tabMenuAction('others')">关闭其他页签</button>
        <button type="button" @click="tabMenuAction('right')">关闭右侧页签</button>
        <button type="button" @click="tabMenuAction('all')">关闭全部页签</button>
      </div>

      <div class="alert" :class="[session.alert.kind, { show: session.alert.show }]">{{ session.alert.message }}</div>
      <div v-show="!tabs.currentTab" class="card" style="text-align: center; color: var(--muted)">
        所有页签已关闭，从左侧菜单点开任意页面即可继续。
      </div>

      <!-- 页面内容：懒加载 + KeepAlive（切换页签保留各页状态，与旧行为一致）。
           key 必须绑页签名：编译器会给 :is 动态组件自动补 key:0，全部页签共享一个
           KeepAlive 缓存槽，切页签时拿 A 页缓存实例去 patch B 页 vnode 会报
           "ctx.deactivate is not a function"。 -->
      <KeepAlive>
        <component :is="activeView" v-if="activeView" :key="tabs.currentTab" class="active" />
      </KeepAlive>
    </main>

    <!-- 访问 Token 登录遮罩 -->
    <div class="login-mask" :class="{ show: session.loginVisible }">
      <div class="login-box">
        <h2>需要访问 Token</h2>
        <p>
          服务端开启了 <span class="mono">QQBOT_HTTP_TOKEN</span> 校验，请输入后继续。
          Token 只保存在此浏览器。
        </p>
        <LoginMask />
      </div>
    </div>

    <UDialog />
    <MsgBubble />
  </div>
</template>
