/**
 * Vue 3 应用入口：整棵后台（外壳 + 各页面）由 Vue 渲染。
 * 启动顺序：恢复页签状态与深链 → 拉一次概览（顶部状态点）→ 挂载根组件。
 */
import { createApp } from 'vue';
import './styles/base.scss';
import './styles/admin.scss';
import App from './App.vue';
import { initTabs } from '@/stores/tabs';
import { loadOverview } from '@/stores/status';

initTabs();
void loadOverview();
createApp(App).mount('#app');
