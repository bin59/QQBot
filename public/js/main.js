'use strict';

  // 所有模块加载完后初始化顶部页签（恢复上次打开状态 / 绑定右键菜单）
  tabInit();
  var params = new URLSearchParams(location.search);
  var initialWarTab = params.get('wtab');
  if (initialWarTab) guildState.warTab = initialWarTab;
  var initialTab = params.get('tab');
  if (initialTab === 'data') initialTab = 'countdown';
  // 旧深链（?tab=soup/poke/love/fortune/fun）统一迁到「小游戏」对应子页
  if (initialTab && typeof MG_LEGACY_TABS !== 'undefined' && MG_LEGACY_TABS[initialTab]) {
    if (typeof mgState !== 'undefined' && mgState) mgState.sub = MG_LEGACY_TABS[initialTab];
    initialTab = 'minigames';
  }
  if (initialTab && TITLES[initialTab]) switchTab(initialTab);
  // ?tab=members&qun=1 直接展开「从 Q群 导入」面板（截图 / 收藏都方便）
  if (params.get('qun') === '1') setTimeout(function () { openQunImport(); }, 600);
  overviewTimer = setInterval(function () { if (currentTab === 'overview' && !document.hidden) loadOverview(); }, 10000);
  // 全局右下角消息气泡：定时拉最新 20 条消息记录，有新的就亮角标
  if ($('msgBubbleToggle')) {
    $('msgBubbleToggle').onclick = function () { msgBubblePanelToggle(!msgBubbleOpen); };
    $('msgBubbleRefresh').onclick = function () { loadMsgBubble(true); };
    $('msgBubbleGo').onclick = function () { msgBubblePanelToggle(false); switchTab('messages'); };
    // 增量轮询（不是每次拉 20 条全量）；切回前台时立即补一次
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) return;
      if (token) loadMsgBubble(false);
      msgBubbleSchedule();
    });
    msgBubbleSchedule();
    setTimeout(function () { if (token) loadMsgBubble(true); }, 800);
  }
