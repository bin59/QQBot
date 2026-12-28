'use strict';

  // ---- MC工具与资源 · 全物品查询：嵌入云端/内置独立网页 ----
  var mcitemsState = { url: '', loaded: '' };
  var MCITEMS_DEFAULT = '/mc-items/index.html?embed=1';

  function mcitemsMixed(url) {
    return location.protocol === 'https:' && String(url || '').toLowerCase().indexOf('http://') === 0;
  }

  function mcitemsNormalize(raw) {
    var value = String(raw || '').trim();
    if (!value) return MCITEMS_DEFAULT;
    if (value.indexOf('/mc-items/') === 0) return value;
    if (/^https?:\/\/[^\s]+$/i.test(value)) return value.replace(/\/+$/, '');
    return null;
  }

  function mcitemsSetLoaded(url) {
    var frame = $('mcitemsFrame');
    var empty = $('mcitemsEmpty');
    var hasUrl = !!url;
    frame.hidden = !hasUrl;
    empty.hidden = hasUrl;
    if (!hasUrl) {
      frame.src = 'about:blank';
      mcitemsState.loaded = '';
      empty.textContent = '还没有配置全物品查询地址，在上面填好后点「保存并加载」。';
      $('mcitemsHint').textContent = '未配置';
    } else {
      frame.src = url;
      mcitemsState.loaded = url;
      $('mcitemsHint').textContent = url === MCITEMS_DEFAULT ? '已加载 · 内置静态副本（离线可用）' : '已加载 · 云端独立网页';
    }
    ['mcitemsReload', 'mcitemsOpen', 'mcitemsFull'].forEach(function (id) { $(id).disabled = !hasUrl; });
  }

  function mcitemsShowMixed(url) {
    $('mcitemsFrame').hidden = true;
    $('mcitemsFrame').src = 'about:blank';
    $('mcitemsEmpty').hidden = false;
    $('mcitemsEmpty').textContent = '当前后台是 HTTPS，浏览器会拦截 http 地址的嵌入（混合内容）：' + url + '。请在上面换成 https:// 云端地址再保存；临时可点「新窗口打开」。';
    mcitemsState.loaded = '';
    $('mcitemsHint').textContent = '混合内容被拦截 · 需要 https 地址';
    $('mcitemsReload').disabled = true;
    $('mcitemsFull').disabled = true;
    $('mcitemsOpen').disabled = false;
  }

  async function loadMcItems(force) {
    try {
      var settings = await api('/api/settings');
      var info = (settings && settings.settings && settings.settings.serverInfo) || {};
      mcitemsState.url = mcitemsNormalize(info.mcItemsUrl) || MCITEMS_DEFAULT;
      if ($('mcitemsUrlInput') !== document.activeElement) $('mcitemsUrlInput').value = mcitemsState.url;
      if (mcitemsMixed(mcitemsState.url)) { mcitemsShowMixed(mcitemsState.url); return; }
      if (force || mcitemsState.loaded !== mcitemsState.url) mcitemsSetLoaded(mcitemsState.url);
    } catch (error) {
      if (mcitemsState.loaded !== MCITEMS_DEFAULT) {
        mcitemsState.url = MCITEMS_DEFAULT;
        $('mcitemsUrlInput').value = MCITEMS_DEFAULT;
        mcitemsSetLoaded(MCITEMS_DEFAULT);
      }
      $('mcitemsHint').textContent = '读取配置失败，使用内置静态副本';
    }
  }

  $('mcitemsSave').onclick = async function () {
    var raw = $('mcitemsUrlInput').value.trim();
    var url = mcitemsNormalize(raw);
    if (!url) {
      showAlert('地址需要以 http://、https:// 或 /mc-items/ 开头，不能带空格', 'err');
      return;
    }
    if (mcitemsMixed(url)) {
      showAlert('当前后台是 HTTPS，浏览器会拦截 http 地址的嵌入。请填 https:// 云端地址，或留空使用内置静态副本', 'err');
      return;
    }
    var saveValue = url === MCITEMS_DEFAULT ? '' : url;
    try {
      await api('/api/settings', { method: 'POST', body: JSON.stringify({ serverInfo: { mcItemsUrl: saveValue } }) });
      mcitemsState.url = url;
      $('mcitemsUrlInput').value = url;
      mcitemsSetLoaded(url);
      showAlert(saveValue ? '全物品查询云端地址已保存并加载' : '已恢复内置静态副本', 'ok');
    } catch (error) { showAlert(error.message, 'err'); }
  };

  $('mcitemsReload').onclick = function () {
    if (!mcitemsState.url || mcitemsMixed(mcitemsState.url)) return;
    var frame = $('mcitemsFrame');
    frame.hidden = false;
    $('mcitemsEmpty').hidden = true;
    frame.src = 'about:blank';
    setTimeout(function () { frame.src = mcitemsState.url; }, 30);
  };

  $('mcitemsOpen').onclick = function () {
    if (mcitemsState.url) window.open(mcitemsState.url, '_blank', 'noopener');
  };

  function mcitemsSetFull(open) {
    $('mcitemsWrap').classList.toggle('full', open);
    $('mcitemsExit').hidden = !open;
    $('mcitemsFull').textContent = open ? '⛶ 退出全屏' : '⛶ 全屏';
  }
  $('mcitemsFull').onclick = function () { mcitemsSetFull(!$('mcitemsWrap').classList.contains('full')); };
  $('mcitemsExit').onclick = function () { mcitemsSetFull(false); };
