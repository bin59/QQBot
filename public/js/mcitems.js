'use strict';

  // ---- MC工具与资源 · 全物品查询：固定嵌入内置独立网页 ----
  var MCITEMS_URL = '/mc-items/index.html?embed=1';

  function mcitemsSetLoaded() {
    var frame = $('mcitemsFrame');
    var empty = $('mcitemsEmpty');
    frame.hidden = false;
    empty.hidden = true;
    frame.src = MCITEMS_URL;
    $('mcitemsHint').textContent = '已加载 · 内置静态副本（离线可用）';
    ['mcitemsReload', 'mcitemsOpen', 'mcitemsFull'].forEach(function (id) { $(id).disabled = false; });
  }

  function loadMcItems() {
    mcitemsSetLoaded();
  }

  $('mcitemsReload').onclick = function () {
    var frame = $('mcitemsFrame');
    frame.hidden = false;
    $('mcitemsEmpty').hidden = true;
    frame.src = 'about:blank';
    setTimeout(function () { frame.src = MCITEMS_URL; }, 30);
  };

  $('mcitemsOpen').onclick = function () { window.open(MCITEMS_URL, '_blank', 'noopener'); };

  function mcitemsSetFull(open) {
    $('mcitemsWrap').classList.toggle('full', open);
    $('mcitemsExit').hidden = !open;
    $('mcitemsFull').textContent = open ? '⛶ 退出全屏' : '⛶ 全屏';
  }
  $('mcitemsFull').onclick = function () { mcitemsSetFull(!$('mcitemsWrap').classList.contains('full')); };
  $('mcitemsExit').onclick = function () { mcitemsSetFull(false); };
