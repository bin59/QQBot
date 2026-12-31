/**
 * 页签与导航状态：可关闭的顶部页签、右键菜单、左侧手风琴分组与侧栏收起。
 * 替代旧 shared.ts 里的 tabRender / navGroupToggle / switchTab 系列直接 DOM 操作。
 */
import { reactive } from 'vue';

export const TITLES: Record<string, [string, string]> = {
  overview: ['概览', '机器人运行状态一览'],
  send: ['发消息', '以机器人身份向群聊或私聊发送消息'],
  commands: ['命令列表', '当前已注册的全部命令'],
  custom: ['自定义命令', '新增没用过的命令名，群里发 /命令名 就回你配好的内容'],
  rules: ['本地台词', '没配 AI 时的接话表：触发正则、候选回复、启停与优先级都能改'],
  runtime: ['运行配置', '运行配置（只读，脱敏）与浏览器访问 Token'],
  countdown: ['倒计时列表', '群里创建的倒计时，可按 ID 删除'],
  datareset: ['清空积分与倒计时', '危险操作：清空全部签到积分与倒计时，需输入 RESET 确认'],
  server: ['服务器', 'Plan 数据 / 公会 / MC 绑定，页签在顶部、子菜单在左侧'],
  activity: ['活动', '发起 / 通知 / 报名 / 签到 / 统计，和群里命令同一套数据'],
  schedule: ['定时任务', '提醒 / 每天 / 每隔 / 早安 / 晚安 / 活动提醒，全在这里管'],
  gallery: ['图库', '早安 / 晚安配图池，每发一次换一张，自动等比缩放'],
  messages: ['消息记录', '全部消息永久入库，支持关键词与时间范围检索'],
  ai: ['AI 对话', '每次调用大模型的问题、回复、耗时与失败原因都留档'],
  events: ['事件记录', '成员进出、入群申请、按钮交互与审核事件，可按类型/关键词/时间检索'],
  members: ['群友档案', '发言 / 签到 / 命令 / MC 绑定 / 备注，一站式查看每位群友'],
  gacha: ['抽卡图鉴', '20 张卡面收集进度、抽卡流水与实际出货率'],
  favor: ['好感度', '群友 ↔ 机器人 / 群友之间的好感、等级与流水'],
  minigames: ['小游戏', '全部小游戏统一菜单：赛马 / 转盘 / 炸弹 / 投票 / 宠物 / 结缘 / 成就 / 钓鱼 / 抽卡 / 成语 / 真心话 / 塔罗 / 骰子 / 海龟汤 / 戳一戳 / 心动物语 / 运势'],
  welcome: ['新人欢迎', '新人进群自动发欢迎卡：标题 / 欢迎语 / 配图 / 按钮 / 在哪些群发'],
  'vue-modules': ['模块中心', 'Vue 3 功能模块总览：命令 / 路由 / 后台页 / 脚本 / 数据表一目了然，附架构校验'],
  usage: ['命令统计', '每条命令的调用记录'],
  logs: ['运行日志', 'MySQL + 按天文件双存档，可按级别、关键词、时间检索'],
  settings: ['参数设置', '闲聊 / 大模型 / 小游戏 / 自动禁言 / 词云屏蔽词参数（可改，即时生效）'],
  mcres: ['MC工具与资源', 'MC 工具 / 文档 / 社区导航：分类小卡片，可搜索、可后台增删改'],
  mcitems: ['全物品查询', 'Minecraft 全物品查询：1686 个原版物品 / 1247 张图标，搜索筛选与属性速查'],
};

/** 服务器子页（TabServer 内部的二级页签，左侧子菜单与页签标题联动）。 */
export const SV_SUBS: { key: string; label: string; ico: string }[] = [
  { key: 'overview', label: '概况', ico: '📊' },
  { key: 'players', label: '玩家', ico: '👤' },
  { key: 'ranks', label: '排行榜', ico: '🏆' },
  { key: 'groups', label: '展示群', ico: '👥' },
  { key: 'commands', label: '群内命令', ico: '⌨' },
  { key: 'guild', label: '公会', ico: '🏰' },
  { key: 'mcbind', label: 'MC 绑定', ico: '🔗' },
  { key: 'bridge', label: '群服互通', ico: '🌉' },
  { key: 'mcsm', label: 'MCSM 面板', ico: '🖥' },
  { key: 'exchange', label: '兑换南瓜币', ico: '🎃' },
];

const NAV_GROUP_OF: Record<string, string> = {
  send: 'chat', messages: 'chat', events: 'chat', ai: 'chat',
  activity: 'play', schedule: 'play', members: 'play', gacha: 'play',
  favor: 'play', minigames: 'play', welcome: 'play', 'vue-modules': 'play',
  settings: 'settings', runtime: 'settings', commands: 'settings', custom: 'settings',
  rules: 'settings', usage: 'settings', countdown: 'settings', datareset: 'settings',
  mcres: 'mctools', mcitems: 'mctools',
};

// 旧深链（?tab=soup/poke/love/fortune/fun）统一迁到「小游戏」对应子页
const MG_LEGACY_TABS: Record<string, string> = { fun: 'overview', soup: 'soup', poke: 'poke', love: 'love', fortune: 'fortune' };

const TAB_KEY = 'qqbot.openTabs';
const NAV_COLLAPSED_KEY = 'qqbot.navCollapsed';

export const tabs = reactive({
  openTabs: ['overview'] as string[],
  currentTab: 'overview',
  /** 页签标题覆盖（server / minigames 显示子页名） */
  titleOverride: {} as Record<string, string>,
  /** 服务器当前子页（TabServer 与左侧子菜单联动） */
  serverTab: 'overview',
  serverSubOpen: false,
  /** 小游戏初始子页（旧深链 ?tab=soup/poke/love/fortune 兜底，进页消费一次） */
  mgInitialSub: '',
  /** 手风琴：当前展开的导航分组（同一时间只允许一个） */
  openGroup: '',
  navCollapsed: false,
  /** 页签右键菜单 */
  menuVisible: false,
  menuKey: '',
  menuX: 0,
  menuY: 0,
});

function tabTitleOf(key: string): string {
  return tabs.titleOverride[key] || (TITLES[key] ? TITLES[key][0] : key);
}

function tabSave(): void {
  try {
    localStorage.setItem(TAB_KEY, JSON.stringify({ list: tabs.openTabs, active: tabs.currentTab }));
  } catch { /* ignore */ }
}

function tabLoad(): void {
  let saved: { list?: unknown; active?: unknown } | null = null;
  try { saved = JSON.parse(localStorage.getItem(TAB_KEY) || 'null'); } catch { /* ignore */ }
  if (saved && Array.isArray(saved.list)) {
    const clean = (saved.list as unknown[]).filter((k): k is string => typeof k === 'string' && !!TITLES[k]);
    if (clean.length) tabs.openTabs = clean;
    if (typeof saved.active === 'string' && tabs.openTabs.includes(saved.active)) tabs.currentTab = saved.active;
  }
}

/** 打开并切换到某个页签；返回 true 表示发生了切换。 */
export function switchTab(name: string): boolean {
  let key = name;
  if (MG_LEGACY_TABS[key]) {
    tabs.mgInitialSub = MG_LEGACY_TABS[key];
    key = 'minigames';
  }
  if (key === 'data') key = 'countdown';
  if (key === 'mcbind' || key === 'guild') {
    tabs.serverTab = key;
    key = 'server';
  }
  if (!TITLES[key]) return false;
  if (!tabs.openTabs.includes(key)) tabs.openTabs.push(key);
  tabs.currentTab = key;
  if (key === 'server') tabs.serverSubOpen = true;
  // 页签所在分组展开
  const group = NAV_GROUP_OF[key];
  if (group) tabs.openGroup = group;
  else tabs.openGroup = '';
  tabSave();
  return true;
}

export function tabClose(key: string): void {
  const idx = tabs.openTabs.indexOf(key);
  if (idx < 0) return;
  tabs.openTabs.splice(idx, 1);
  if (key === tabs.currentTab) {
    const next = tabs.openTabs[idx] || tabs.openTabs[idx - 1] || '';
    if (next) { switchTab(next); return; }
    tabClearAll();
    return;
  }
  tabSave();
}

export function tabClearAll(): void {
  tabs.openTabs = [];
  tabs.currentTab = '';
  tabSave();
}

export function tabMenuAction(action: string): void {
  const key = tabs.menuKey;
  tabs.menuVisible = false;
  if (!key || !tabs.openTabs.includes(key)) return;
  const idx = tabs.openTabs.indexOf(key);
  if (action === 'close') tabClose(key);
  else if (action === 'others') {
    tabs.openTabs = [key];
    if (tabs.currentTab !== key) switchTab(key); else tabSave();
  } else if (action === 'right') {
    tabs.openTabs = tabs.openTabs.slice(0, idx + 1);
    if (!tabs.openTabs.includes(tabs.currentTab)) switchTab(key); else tabSave();
  } else if (action === 'all') {
    tabClearAll();
  }
}

export function tabShowMenu(event: MouseEvent, key: string): void {
  event.preventDefault();
  tabs.menuKey = key;
  tabs.menuVisible = true;
  // 菜单渲染后再定位（约 150×130），先按估算值 clamp
  tabs.menuX = Math.max(4, Math.min(event.clientX || 0, window.innerWidth - 156));
  tabs.menuY = Math.max(4, Math.min(event.clientY || 0, window.innerHeight - 136));
}

export function navToggleGroup(name: string): void {
  if (tabs.navCollapsed) tabs.navCollapsed = false;
  tabs.openGroup = tabs.openGroup === name ? '' : name;
}

/** 点击「服务器」：已是当前页则切换子菜单展开，否则打开服务器页。 */
export function navServerClick(): void {
  if (tabs.currentTab === 'server') {
    tabs.serverSubOpen = !tabs.serverSubOpen;
    tabs.openGroup = '';
  } else {
    switchTab('server');
    tabs.serverSubOpen = true;
  }
  if (tabs.navCollapsed) tabs.navCollapsed = false;
}

/** 点击服务器子菜单项：切到服务器页并定位到该子页。 */
export function navServerSub(subKey: string): void {
  tabs.serverTab = subKey;
  switchTab('server');
  tabs.serverSubOpen = true;
  if (tabs.navCollapsed) tabs.navCollapsed = false;
}

export function navSetCollapsed(collapsed: boolean): void {
  tabs.navCollapsed = collapsed;
  try { localStorage.setItem(NAV_COLLAPSED_KEY, collapsed ? '1' : '0'); } catch { /* ignore */ }
}

export function setTabTitleOverride(key: string, title: string): void {
  if (title) tabs.titleOverride[key] = title;
  else delete tabs.titleOverride[key];
}

/** 初始化：恢复上次打开的页签 + 处理 URL 深链（?tab= & wtab= & qun=）。 */
export function initTabs(): void {
  tabLoad();
  try { tabs.navCollapsed = localStorage.getItem(NAV_COLLAPSED_KEY) === '1'; } catch { /* ignore */ }
  const params = new URLSearchParams(location.search);
  const initialTab = params.get('tab') || '';
  if (initialTab && TITLES[initialTab]) switchTab(initialTab);
  else if (MG_LEGACY_TABS[initialTab]) {
    tabs.mgInitialSub = MG_LEGACY_TABS[initialTab];
    switchTab('minigames');
  }
}

export { tabTitleOf };
