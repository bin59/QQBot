'use strict';

  // ---- MCSM 面板：iframe 嵌入已部署的 MCSManager 网页 ----
  var mcsmState = { url: '', loaded: '' };

  // HTTPS 后台嵌 http 地址会被浏览器按混合内容拦掉，提前拦下来给提示
  function mcsmMixed(url) {
    return location.protocol === 'https:' && String(url || '').toLowerCase().indexOf('http://') === 0;
  }
  function mcsmShowMixed(url) {
    $('mcsmFrame').hidden = true;
    $('mcsmFrame').src = 'about:blank';
    $('mcsmEmpty').hidden = false;
    $('mcsmEmpty').textContent = '当前后台是 HTTPS，浏览器会拦截 http 地址的嵌入（混合内容）：' + url + '。请在上面换成 https:// 地址再保存；临时可点「新窗口打开」。';
    mcsmState.loaded = '';
    $('mcsmHint').textContent = '混合内容被拦截 · 需要 https 地址';
    $('mcsmReload').disabled = true;
    $('mcsmFull').disabled = true;
    $('mcsmOpen').disabled = false;
  }

  function mcsmSetLoaded(url) {
    var frame = $('mcsmFrame');
    var empty = $('mcsmEmpty');
    var hasUrl = !!url;
    frame.hidden = !hasUrl;
    empty.hidden = hasUrl;
    if (!hasUrl) {
      frame.src = 'about:blank';
      mcsmState.loaded = '';
      empty.textContent = '还没有配置 MCSM 地址，在上面填好后点「保存并加载」。';
      $('mcsmHint').textContent = '未配置';
    } else {
      frame.src = url;
      mcsmState.loaded = url;
      $('mcsmHint').textContent = '已加载 · 登录用 MCSM 自己的账号';
    }
    ['mcsmReload', 'mcsmOpen', 'mcsmFull'].forEach(function (id) { $(id).disabled = !hasUrl; });
  }

  async function svLoadMcsm(force) {
    var settings = await api('/api/settings');
    mcsmState.url = (settings.settings.serverInfo && settings.settings.serverInfo.mcsmUrl) || '';
    if ($('mcsmUrlInput') !== document.activeElement) $('mcsmUrlInput').value = mcsmState.url;
    if (!mcsmState.url) { mcsmSetLoaded(''); return; }
    if (mcsmMixed(mcsmState.url)) { mcsmShowMixed(mcsmState.url); return; }
    if (force || mcsmState.loaded !== mcsmState.url) {
      // 同一个地址切来切去不重载，保住面板里的登录态和当前页面
      var frame = $('mcsmFrame');
      if (force && mcsmState.loaded === mcsmState.url && !frame.hidden) frame.src = 'about:blank';
      mcsmSetLoaded(mcsmState.url);
    }
  }

  $('mcsmSave').onclick = async function () {
    var raw = $('mcsmUrlInput').value.trim();
    if (raw && !/^https?:\/\/[^\s]+$/i.test(raw)) {
      showAlert('MCSM 地址需要以 http:// 或 https:// 开头，不能带空格', 'err');
      return;
    }
    if (raw && mcsmMixed(raw)) {
      showAlert('当前后台是 HTTPS，浏览器会按混合内容拦截 http 地址的嵌入。请改填 https:// 地址（给 MCSM 配个 HTTPS 反代，比如 https://mcsm.你的域名），不要填 http://IP:端口', 'err');
      return;
    }
    try {
      var res = await api('/api/settings', { method: 'POST', body: JSON.stringify({ serverInfo: { mcsmUrl: raw } }) });
      var saved = (res.settings && res.settings.serverInfo && res.settings.serverInfo.mcsmUrl) || '';
      mcsmState.url = saved;
      $('mcsmUrlInput').value = saved;
      var frame = $('mcsmFrame');
      if (saved) {
        if (mcsmState.loaded === saved && !frame.hidden) frame.src = 'about:blank';
        mcsmSetLoaded(saved);
      } else {
        mcsmSetLoaded('');
      }
      showAlert(saved ? 'MCSM 地址已保存并加载' : '已清空 MCSM 地址', 'ok');
    } catch (error) { showAlert(error.message, 'err'); }
  };
  $('mcsmReload').onclick = function () {
    if (!mcsmState.url || mcsmMixed(mcsmState.url)) return;
    var frame = $('mcsmFrame');
    frame.hidden = false;
    $('mcsmEmpty').hidden = true;
    frame.src = 'about:blank';
    setTimeout(function () { frame.src = mcsmState.url; }, 30);
  };
  $('mcsmOpen').onclick = function () {
    if (mcsmState.url) window.open(mcsmState.url, '_blank', 'noopener');
  };
  function mcsmSetFull(open) {
    $('mcsmWrap').classList.toggle('full', open);
    $('mcsmExit').hidden = !open;
    $('mcsmFull').textContent = open ? '⛶ 退出全屏' : '⛶ 全屏';
  }
  $('mcsmFull').onclick = function () { mcsmSetFull(!$('mcsmWrap').classList.contains('full')); };
  $('mcsmExit').onclick = function () { mcsmSetFull(false); };

  document.querySelectorAll('#svTabs .sv-tab').forEach(function (btn) {
    btn.onclick = function () { svSwitchTab(btn.getAttribute('data-sv-tab')); };
  });
  document.querySelectorAll('.nav-sub-item').forEach(function (btn) {
    btn.onclick = function () {
      var target = btn.getAttribute('data-sv-go');
      if (currentTab !== 'server') {
        pendingServerTab = target;
        switchTab('server');
      } else {
        svSwitchTab(target);
      }
    };
  });
  $('svRefresh').onclick = function () { svLoad(svState.tab, true); };
  if ($('svPlayerReload')) {
    $('svPlayerReload').onclick = function () { svState.playerPage = 1; svLoadPlayers(); };
    $('svPlayerQuery').oninput = function () { svState.playerPage = 1; svRenderPlayers(); };
    $('svPlayerSort').onchange = function () { svState.playerPage = 1; svRenderPlayers(); };
    $('svPlayerPrev').onclick = function () { if (svState.playerPage > 1) { svState.playerPage -= 1; svRenderPlayers(); } };
    $('svPlayerNext').onclick = function () { svState.playerPage += 1; svRenderPlayers(); };
    $('svPlayerBody').addEventListener('click', function (event) {
      var tr = event.target && event.target.closest ? event.target.closest('tr.sv-player-row') : null;
      if (tr && tr.getAttribute('data-player')) svOpenPlayerDetail(tr.getAttribute('data-player'));
    });
  }
  $('svGoGroups').onclick = function () { svSwitchTab('groups'); };
  $('svGoCommands').onclick = function () { svSwitchTab('commands'); };
  $('svRankReload').onclick = function () { svState.rankPage = 1; svLoadRanks(); };
  $('svRankKind').onchange = function () { svState.rankPage = 1; svLoadRanks(); };
  $('svRankPrev').onclick = function () { if (svState.rankPage > 1) { svState.rankPage -= 1; svLoadRanks(); } };
  $('svRankNext').onclick = function () { svState.rankPage += 1; svLoadRanks(); };
  $('svGroupReload').onclick = svLoadGroups;
  $('svGroupBox').onchange = function (event) {
    if (!event.target || event.target.type !== 'checkbox') return;
    svState.picked = Array.prototype.slice.call(document.querySelectorAll('#svGroupBox input:checked'))
      .map(function (input) { return input.value; });
  };
  $('svGroupSave').onclick = async function () {
    var groups = Array.prototype.slice.call(document.querySelectorAll('#svGroupBox input:checked'))
      .map(function (input) { return input.value; });
    try {
      await api('/api/settings', { method: 'POST', body: JSON.stringify({ serverInfo: { groups: groups } }) });
      svState.picked = groups;
      showAlert(groups.length ? '已保存：只有这 ' + groups.length + ' 个群能查服务器数据' : '已保存：所有群都能查服务器数据');
    } catch (error) { showAlert(error.message, 'err'); }
  };

  function setServerSub(open) {
    var navSub = $('navSubServer');
    var navBtn = $('navServer');
    if (navSub) navSub.classList.toggle('open', open);
    if (navBtn) navBtn.classList.toggle('sub-open', open);
  }

