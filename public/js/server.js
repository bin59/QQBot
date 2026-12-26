'use strict';

  // ---- 服务器模块：顶部页签 + 左侧子菜单，数据走 /api/server，展示群复用 /api/settings ----
  var svState = { tab: 'overview', playerPage: 1, rankPage: 1, size: 15, groups: [], picked: [] };

  function svNum(value, digits) {
    return value === null || value === undefined || value === '' ? '—' : Number(value).toFixed(digits === undefined ? 0 : digits);
  }
  function svDuration(seconds) {
    var s = Math.max(0, Math.floor(Number(seconds) || 0));
    var d = Math.floor(s / 86400); s -= d * 86400;
    var h = Math.floor(s / 3600); s -= h * 3600;
    var m = Math.floor(s / 60);
    return d ? (d + ' 天 ' + h + ' 小时') : (h ? (h + ' 小时 ' + m + ' 分') : (m + ' 分'));
  }
  function svWhen(ms) {
    if (!ms) return '无记录';
    try { return new Date(ms).toLocaleString('zh-CN', { hour12: false }).slice(0, 16); }
    catch (error) { return '无记录'; }
  }
  function svPages(total) { return Math.max(1, Math.ceil((Number(total) || 0) / svState.size)); }
  function svUnavailable(hint) {
    $('svStatus').textContent = 'Plan 未连接';
    return '<div class="hint">' + esc(hint) + '</div>';
  }

  function svSwitchTab(name) {
    svState.tab = name;
    document.querySelectorAll('#svTabs .sv-tab').forEach(function (btn) {
      btn.classList.toggle('active', btn.getAttribute('data-sv-tab') === name);
    });
    document.querySelectorAll('.nav-sub-item').forEach(function (btn) {
      btn.classList.toggle('active', btn.getAttribute('data-sv-go') === name);
    });
    document.querySelectorAll('.sv-pane').forEach(function (pane) {
      pane.hidden = pane.id !== 'svPane-' + name;
    });
    if (name !== 'mcsm') $('mcsmWrap').classList.remove('full');
    $('svMenuHint').textContent = name === 'groups' ? '保存后立即生效，不用重启'
      : name === 'bridge' ? 'MCQQBotBridge 插件连本机 /bridge，保存后立即重连'
      : name === 'players' ? 'Plan 玩家档案 + 加入时间快照 + 南瓜币曲线，数据来源 BlockJournal 的查询逻辑'
      : name === 'mcsm' ? '内嵌已部署的 MCSManager 网页，登录用面板自己的账号'
      : name === 'guild' ? '公会数据存在本地 MySQL，不走 Plan'
      : name === 'mcbind' ? '绑定关系存在本地 MySQL，不走 Plan'
      : '数据来自 Plan 只读库，不连服务器进程';
    var meta = SV_TITLES[name];
    if (meta && currentTab === 'server') {
      $('pageTitle').textContent = meta[0];
      $('pageSub').textContent = meta[1];
    }
    svLoad(name);
  }

  function loadServerModule() {
    var allowed = ['overview', 'players', 'ranks', 'groups', 'commands', 'guild', 'mcbind', 'bridge', 'mcsm'];
    var requested = pendingServerTab || new URLSearchParams(location.search).get('svtab') || 'overview';
    pendingServerTab = null;
    svSwitchTab(allowed.indexOf(requested) >= 0 ? requested : 'overview');
  }

  async function svLoad(name, force) {
    try {
      if (name === 'overview') await svLoadOverview();
      else if (name === 'players') await svMountBjPortal();
      else if (name === 'ranks') await svLoadRanks();
      else if (name === 'groups') await svLoadGroups();
      else if (name === 'commands') await svLoadCommands();
      else if (name === 'guild') await loadGuilds();
      else if (name === 'mcbind') await loadMcBind();
      else if (name === 'bridge') await svLoadBridge();
      else if (name === 'mcsm') await svLoadMcsm(force);
    } catch (error) {
      $('svStatus').textContent = '加载失败';
      showAlert(error.message, 'err');
    }
  }

  function svServerHost(webAddress) {
    var text = String(webAddress || '').replace(/^https?:\/\//i, '').replace(/\/+$/, '');
    return text;
  }
  function svServerCardHtml(srv, duplicateName) {
    var displayName = srv.name || ('服务器 #' + srv.id);
    if (duplicateName) {
      var host = svServerHost(srv.webAddress);
      if (host) displayName = srv.name + ' @ ' + host;
    }
    var liveTag = srv.live
      ? '<span class="tag green">运行中</span>'
      : (srv.lastSampleAt ? '<span class="tag red">离线</span>' : '<span class="tag ghost">无采样</span>');
    var players = srv.onlinePlayers || [];
    var playerHtml = players.length
      ? players.map(function (p) {
          var tip = '已在线 ' + svDuration(p.seconds) + (p.ping === null || p.ping === undefined ? '' : ' · ' + svNum(p.ping) + 'ms');
          return '<span class="tag green" title="' + esc(tip) + '">' + esc(p.name) +
            (p.platform === 'bedrock' ? ' ·基岩' : '') + '</span>';
        }).join('')
      : '<span class="sv-srv-empty">' + (srv.online > 0 ? '在线 ' + svNum(srv.online) + ' 人（名单采样滞后）' : '当前没人在线') + '</span>';
    var todayNames = srv.todayPlayers || [];
    var todayLine = srv.todayActive
      ? '今日活跃（' + svNum(srv.todayActive) + ' 人）：' + todayNames.map(esc).join('、') +
        (srv.todayActive > todayNames.length ? ' …等' : '')
      : '今日活跃：今天还没人登录';
    var sampleLine = srv.lastSampleAt
      ? '最近采样：' + esc(svWhen(srv.lastSampleAt)) + (srv.live ? '' : '（采样已过期，服务器可能没开）') +
        (srv.mspt === null || srv.mspt === undefined ? '' : ' · MSPT ' + svNum(srv.mspt, 1)) +
        (srv.cpu === null || srv.cpu === undefined ? '' : ' · CPU ' + svNum(srv.cpu, 1) + '%')
      : '还没有 TPS 采样';
    return '<div class="card sv-srv-card">' +
      '<div class="sv-srv-head"><h3>🖥 ' + esc(displayName) + '</h3>' + liveTag +
        '<span class="sv-srv-meta">' + esc((duplicateName ? '' : (srv.webAddress || '')) +
          (srv.version ? (duplicateName ? '' : ' · ') + 'Plan ' + srv.version : '')) + '</span></div>' +
      '<div class="sv-srv-stats">' +
        '<div><b style="color:var(--accent)">' + svNum(srv.online) + '</b><span>在线</span></div>' +
        '<div><b>' + svNum(srv.todayActive) + '</b><span>今日活跃</span></div>' +
        '<div><b>' + svNum(srv.totalPlayers) + '</b><span>总玩家</span></div>' +
        '<div><b>' + (srv.tps === null || srv.tps === undefined ? '—' : Number(srv.tps).toFixed(1)) + '</b><span>TPS</span></div>' +
      '</div>' +
      '<div class="sv-srv-players">' + playerHtml + '</div>' +
      '<div class="sv-srv-line">' + esc(todayLine) + '</div>' +
      '<div class="sv-srv-line">' + sampleLine + '</div>' +
      '</div>';
  }

  function svBridgeCardHtml(b) {
    var info = b.serverInfo || {};
    var title = b.name || b.id || '服务器';
    var subParts = [];
    if (info.serverName && info.serverName !== title) subParts.push(info.serverName);
    if (info.serverVersion) subParts.push(info.serverVersion);
    if (b.pluginVersion) subParts.push('插件 ' + b.pluginVersion);
    if (info.hasGeyser) subParts.push('Geyser 互通');
    var status = b.connected
      ? '<span class="tag green">插件在线</span>'
      : '<span class="tag orange">未连接</span>';
    var players = b.players || [];
    var playerHtml = players.length
      ? players.map(function (p) {
          return '<span class="tag green">' + esc(p.name) + (p.bedrock ? ' ·基岩' : '') + '</span>';
        }).join('')
      : '<span class="sv-srv-empty">' + (b.connected ? '当前没人在线' : '插件未连接（去「群服互通」子页看怎么接）') + '</span>';
    var sourceText = b.source === 'live'
      ? '在线来自 MCQQBotBridge PLAYER_LIST 实时查询'
      : (b.source === 'events' ? '在线来自插件进退服事件（该插件版本不支持 PLAYER_LIST）' : '等待插件连接');
    var meta = b.connected ? subParts.join(' · ') : ('最后连接 ' + (b.lastSeen ? svWhen(b.lastSeen) : '无记录'));
    return '<div class="card sv-srv-card">' +
      '<div class="sv-srv-head"><h3>🟢 ' + esc(title) + '</h3>' + status +
        '<span class="sv-srv-meta">' + esc(meta) + '</span></div>' +
      '<div class="sv-srv-stats two">' +
        '<div><b style="color:var(--accent)">' + svNum(b.count) + '</b><span>在线玩家</span></div>' +
        '<div><b>' + (b.source === 'live' ? '实时' : b.source === 'events' ? '事件' : '—') + '</b><span>数据来源</span></div>' +
      '</div>' +
      '<div class="sv-srv-players">' + playerHtml + '</div>' +
      '<div class="sv-srv-line">' + esc(sourceText) + '</div>' +
      '</div>';
  }

  function svBridgeCardsHtml(bridge) {
    if (!bridge || !bridge.available) {
      return '<div class="hint">还没有配置群服互通服务器：去「服务器 → 群服互通」子页添加（填 token、选对应的 QQ 群，插件连上后这里就会显示实时在线玩家）。</div>';
    }
    var servers = bridge.servers || [];
    return servers.map(svBridgeCardHtml).join('') +
      (bridge.enabled === false ? '<div class="hint">群服互通总开关现在是关闭的（去「群服互通」子页打开）</div>' : '');
  }

  function svOnlineRowsHtml(rows) {
    if (!rows.length) return '<tr><td colspan="5">当前没人在线</td></tr>';
    return rows.map(function (row) {
      return '<tr><td>' + esc(row.name) + '</td><td>' +
        esc(row.serverName || ('服务器 #' + (row.serverId || '?'))) + '</td><td>' +
        (row.platform === 'bedrock' ? '基岩' : 'Java') + '</td><td>' +
        (row.seconds === null || row.seconds === undefined ? '—' : svDuration(row.seconds)) + '</td><td>' +
        (row.ping === null || row.ping === undefined ? '—' : svNum(row.ping) + ' ms') + '</td></tr>';
    }).join('');
  }

  async function svLoadOverview() {
    var data = await api('/api/server/overview');
    var bridge = data.bridge || { available: false, enabled: false, total: 0, connected: 0, onlineCount: 0, servers: [] };
    $('svBridgeCount').textContent = bridge.available
      ? '共 ' + bridge.total + ' 台 · 已连接 ' + bridge.connected + ' 台 · 在线 ' + svNum(bridge.onlineCount) + ' 人'
      : '';
    $('svBridgeCards').innerHTML = svBridgeCardsHtml(bridge);

    if (!data.available) {
      ['svToday', 'svPlayers', 'svTps', 'svCpu', 'svEntities'].forEach(function (id) { $(id).textContent = '—'; });
      ['svTodayHint', 'svPlayersHint', 'svMspt', 'svRam', 'svChunks'].forEach(function (id) { $(id).textContent = '未连接'; });
      if (bridge.connected > 0) {
        // Plan 未连上时，在线玩家仍用 MCQQBotBridge 的实时名单
        $('svOnline').textContent = svNum(bridge.onlineCount) + ' 人';
        $('svOnlineHint').textContent = '群服互通实时（MCQQBotBridge PLAYER_LIST）';
        var onlyBridge = [];
        (bridge.servers || []).forEach(function (srv) {
          if (!srv.connected) return;
          (srv.players || []).forEach(function (p) {
            onlyBridge.push({ name: p.name, serverId: srv.id, serverName: srv.name, platform: p.bedrock ? 'bedrock' : 'java', seconds: null, ping: null });
          });
        });
        $('svOnlineBody').innerHTML = svOnlineRowsHtml(onlyBridge);
        $('svOnlineSource').textContent = '来自 MCQQBotBridge 实时查询';
      } else {
        $('svOnline').textContent = '—';
        $('svOnlineHint').textContent = '未连接';
        $('svOnlineBody').innerHTML = '<tr><td colspan="5">' + svUnavailable(data.reason) + '</td></tr>';
        $('svOnlineSource').textContent = '';
      }
      $('svServerCards').innerHTML = '<div class="hint">' + esc(data.reason || 'Plan 未连接') + '</div>';
      return;
    }

    var sum = data.summary || {};
    var servers = data.servers || [];
    $('svStatus').textContent = (sum.serverName || '服务器') + ' · Plan ' + (sum.version || '—');
    // 三张玩家卡分开展示：在线 / 今日活跃 / 总玩家 各是各的数
    $('svOnline').textContent = svNum(data.onlineCount) + ' 人';
    if (data.onlineSource === 'bridge') {
      $('svOnlineHint').textContent = '群服互通实时（MCQQBotBridge PLAYER_LIST）· ' +
        (bridge.connected + ' / ' + bridge.total + ' 台插件已连接') +
        ' · Plan 采样在线 ' + svNum(data.planOnlineCount) + ' 人';
      $('svOnlineSource').textContent = '来自 MCQQBotBridge 实时查询';
    } else {
      var busy = servers.filter(function (item) { return item.online > 0; }).length;
      $('svOnlineHint').textContent = 'Plan 采样在线' + (servers.length > 1 ? ' · ' + busy + ' / ' + servers.length + ' 台有人' : '') +
        (bridge.available ? ' · 群服互通插件未连接，显示的是 Plan 的采样' : '');
      $('svOnlineSource').textContent = '来自 Plan 采样';
    }
    $('svToday').textContent = svNum(sum.todayActive) + ' 人';
    $('svTodayHint').textContent = '今天登录过的玩家（去重）';
    $('svPlayers').textContent = svNum(sum.players) + ' 人';
    $('svPlayersHint').textContent = '注册玩家总数 · 7 天新增 ' + svNum(sum.weekNew);
    $('svTps').textContent = sum.tps === null || sum.tps === undefined ? '—' : Number(sum.tps).toFixed(1);
    $('svMspt').textContent = 'MSPT ' + svNum(sum.mspt, 1) + ' · 主服务器';
    $('svCpu').textContent = svNum(sum.cpu, 1) + '%';
    $('svRam').textContent = '内存 ' + (sum.ramMb ? svNum(sum.ramMb / 1024, 1) + ' GB' : '—');
    $('svEntities').textContent = svNum(sum.entities);
    $('svChunks').textContent = '区块 ' + svNum(sum.chunks);

    $('svServerCount').textContent = servers.length ? '共 ' + servers.length + ' 台' : '';
    var nameCount = {};
    servers.forEach(function (srv) { var n = srv.name || ''; nameCount[n] = (nameCount[n] || 0) + 1; });
    $('svServerCards').innerHTML = servers.length
      ? servers.map(function (srv) { return svServerCardHtml(srv, (nameCount[srv.name || ''] || 0) > 1); }).join('')
      : '<div class="hint">Plan 库里还没有服务器记录</div>';

    $('svOnlineBody').innerHTML = svOnlineRowsHtml(data.online || []);
  }

  // ---- BlockJournal 玩家板块（玩家列表 / 皮肤墙 / 加入时间），Shadow DOM 隔离样式 ----
  var bjPortalReady = false;
  var bjPortalLoading = null;
  var bjThemeStyle = null;
  // 把 QQBot 当前主题色映射进 BJ 面板的变量体系，让面板跟随后台的深/浅色主题
  function bjPortalThemeCss() {
    var root = document.documentElement;
    var cs = getComputedStyle(root);
    function v(name, fallback) { var x = cs.getPropertyValue(name).trim(); return x || fallback; }
    var light = root.dataset.theme === 'light';
    var bg = v('--bg', light ? '#eaf1f8' : '#070b14');
    var surface = v('--surface', light ? '#ffffff' : '#0e1626');
    var surface2 = v('--surface-2', light ? '#dfe9f4' : '#131e33');
    var border = v('--border', light ? '#bfd0e2' : '#223450');
    var text = v('--text', light ? '#102a42' : '#d6e7f5');
    var muted = v('--muted', light ? '#5b7691' : '#7d93b0');
    var accent = v('--accent', light ? '#0090c4' : '#00d9ff');
    var accentSoft = v('--accent-soft', light ? 'rgba(0,144,196,.12)' : 'rgba(0,217,255,.13)');
    var blue = v('--blue', light ? '#2f6fd0' : '#5b9dff');
    var orange = v('--orange', light ? '#c77600' : '#ffb547');
    var red = v('--red', light ? '#d43e63' : '#ff5f82');
    var purple = v('--purple', light ? '#7c50d0' : '#a678ff');
    var grid = v('--bg-grid', light ? 'rgba(0,110,160,.07)' : 'rgba(0,217,255,.05)');
    var redSoft = light ? 'rgba(212,62,99,.12)' : 'rgba(255,95,130,.16)';
    var blueSoft = light ? 'rgba(47,111,208,.12)' : 'rgba(91,157,255,.16)';
    var tapeYellow = light ? 'rgba(199,118,0,.14)' : 'rgba(255,181,71,.18)';
    var tapePink = light ? 'rgba(212,62,99,.14)' : 'rgba(255,95,130,.18)';
    var tapeGreen = accentSoft;
    var tapeBlue = blueSoft;
    var onAccent = light ? '#ffffff' : '#04121b';
    return '.bj-portal-shell{' +
      '--bg:' + bg + ';--paper:' + surface + ';--paper-solid:' + surface2 + ';--paper-warm:' + surface2 + ';--card:' + surface + ';' +
      '--ink:' + text + ';--ink-soft:' + text + ';--muted:' + muted + ';' +
      '--line:' + border + ';--dash:' + border + ';' +
      '--accent:' + accent + ';--accent-strong:' + accent + ';--accent-soft:' + accentSoft + ';' +
      '--yellow:' + orange + ';--orange:' + orange + ';--orange-strong:' + orange + ';' +
      '--blue:' + blue + ';--blue-strong:' + blue + ';--blue-soft:' + blueSoft + ';' +
      '--violet:' + purple + ';--red:' + red + ';--red-soft:' + redSoft + ';' +
      '--chip-1:' + accent + ';--chip-2:' + blue + ';--chip-3:' + blue + ';--chip-4:' + orange + ';' +
      '--chip-5:' + red + ';--chip-6:' + blue + ';--chip-7:' + purple + ';--chip-8:' + orange + ';' +
      '--tape-yellow:' + tapeYellow + ';--tape-pink:' + tapePink + ';--tape-green:' + tapeGreen + ';--tape-blue:' + tapeBlue + ';' +
      '--grid-line:' + grid + ';--shadow-rgb:' + (light ? '16,42,66' : '0,0,0') + ';' +
      '--btn-bg:' + surface2 + ';--btn-hover:' + border + ';--input-bg:' + bg + ';' +
      '--gold:' + orange + ';--pumpkin:' + orange + ';' +
      '--text:' + text + ';--text-soft:' + text + ';--text-dim:' + muted + ';--grass:' + accent + ';' +
      'color-scheme:' + (light ? 'light' : 'dark') + ';' +
      '}' +
      '.bj-portal-shell .btn-primary,.bj-portal-shell .gate-btn,.bj-portal-shell .btn.accent{color:' + onAccent + ' !important;}' +
      '.bj-portal-shell .btn-primary:hover{color:' + onAccent + ' !important;}';
  }
  function bjApplyTheme() {
    if (!bjThemeStyle) return;
    bjThemeStyle.textContent = bjPortalThemeCss();
  }
  function svMountBjPortal() {
    if (bjPortalReady) return Promise.resolve();
    if (bjPortalLoading) return bjPortalLoading;
    var host = $('bjPortalHost');
    if (!host) return Promise.resolve();
    bjPortalLoading = Promise.all([
      fetch('/bj-portal/assets/portal.css').then(function (r) { if (!r.ok) throw new Error('CSS 加载失败'); return r.text(); }),
      import('/bj-portal/portal.js')
    ]).then(function (res) {
      var css = res[0].replace(/:root/g, ':host');
      var shadow = host.shadowRoot || host.attachShadow({ mode: 'open' });
      shadow.innerHTML = '<style>' + css + '</style><style id="bjThemeVars"></style><div id="bj-app"></div>';
      bjThemeStyle = shadow.getElementById('bjThemeVars');
      bjApplyTheme();
      if (!window.__bjThemeWatch) {
        window.__bjThemeWatch = true;
        new MutationObserver(bjApplyTheme).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
      }
      return res[1].mountBjPortal(shadow.getElementById('bj-app'));
    }).then(function () {
      bjPortalReady = true;
    }).catch(function (e) {
      bjPortalLoading = null;
      host.textContent = '玩家面板加载失败：' + (e && e.message ? e.message : String(e));
    });
    return bjPortalLoading;
  }

  async function svLoadPlayers() {
    var data = await api('/api/bj/players');
    svState.bjPlayers = data.players || [];
    try {
      var live = await api('/api/server/players?limit=1');
      svState.onlineNames = live.onlineNames || [];
    } catch (error) { svState.onlineNames = []; }
    svRenderPlayers();
  }
  function svRenderPlayers() {
    var all = svState.bjPlayers || [];
    var q = ($('svPlayerQuery') ? $('svPlayerQuery').value : '').trim().toLowerCase();
    var rows = q ? all.filter(function (p) {
      return String(p.name || '').toLowerCase().indexOf(q) >= 0
        || String(p.uuid || '').toLowerCase().indexOf(q) >= 0;
    }) : all.slice();
    var sort = $('svPlayerSort') ? $('svPlayerSort').value : 'lastSeen';
    rows.sort(function (a, b) {
      if (sort === 'name') return String(a.name || '').localeCompare(String(b.name || ''));
      return Number(b[sort] || 0) - Number(a[sort] || 0);
    });
    var pages = Math.max(1, Math.ceil(rows.length / svState.size));
    if (svState.playerPage > pages) svState.playerPage = pages;
    var start = (svState.playerPage - 1) * svState.size;
    var view = rows.slice(start, start + svState.size);
    $('svPlayerBody').innerHTML = view.length ? view.map(function (row, index) {
      var badge = row.joinRank ? ' <span class="tag ghost" title="第 ' + svNum(row.joinRank) + ' 位加入">#' + svNum(row.joinRank) + '</span>' : '';
      return '<tr class="sv-player-row" data-player="' + esc(row.uuid || row.name) + '" title="点击查看完整档案">' +
        '<td>' + (start + index + 1) + '</td><td><b>' + esc(row.name) + '</b>' + badge + '</td><td class="mono" style="font-size:11px;color:var(--muted)">' +
        esc(String(row.uuid || '').slice(0, 13)) + '…</td><td>' + svWhen(row.joinFirst || row.registered) + '</td><td>' +
        svDuration(Math.round((row.totalPlayMs || 0) / 1000)) + '</td><td>' + svNum(row.sessionCount) + '</td><td>' +
        svWhen(row.lastSeen) + '</td><td>' + (row.balance == null ? '—' : svNum(row.balance)) + '</td><td>' +
        ((svState.onlineNames || []).indexOf(row.name) >= 0
          ? '<b style="color:var(--accent)">在线</b>' : '—') + '</td></tr>';
    }).join('') : '<tr><td colspan="9">没有匹配的玩家</td></tr>';
    $('svPlayerPage').textContent = '第 ' + svState.playerPage + ' / ' + pages + ' 页 · 共 ' + svNum(rows.length) + ' / ' + svNum(all.length) + ' 人';
  }

  // ---- 玩家完整档案弹窗（Plan 只读库） ----
  var svDetailMask = null;
  function svEnsureDetailMask() {
    if (svDetailMask) return svDetailMask;
    svDetailMask = document.createElement('div');
    svDetailMask.id = 'svDetailMask';
    svDetailMask.className = 'ui-detail-mask';
    svDetailMask.innerHTML = '<div class="ui-detail" role="dialog" aria-modal="true">' +
      '<div class="ui-detail-head"><div><h3 id="svDetailTitle">玩家档案</h3><div class="hint" id="svDetailSub"></div></div>' +
      '<button type="button" class="btn sm" id="svDetailClose">✕ 关闭</button></div>' +
      '<div class="ui-detail-body" id="svDetailBody"><div class="hint">加载中…</div></div></div>';
    document.body.appendChild(svDetailMask);
    $('svDetailClose').onclick = svClosePlayerDetail;
    svDetailMask.onclick = function (event) { if (event.target === svDetailMask) svClosePlayerDetail(); };
    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && svDetailMask && svDetailMask.classList.contains('show')) svClosePlayerDetail();
    });
    return svDetailMask;
  }
  function svClosePlayerDetail() {
    if (svDetailMask) svDetailMask.classList.remove('show');
  }
  function svDetailKv(label, value) {
    return '<div class="sv-detail-kv"><span>' + esc(label) + '</span><b>' +
      esc(value == null || value === '' ? '—' : String(value)) + '</b></div>';
  }
  function svDetailSec(title, body) {
    return '<section class="sv-detail-sec"><h4>' + esc(title) + '</h4>' + body + '</section>';
  }
  function svDetailTable(headers, rows) {
    if (!rows.length) return '<div class="hint">无记录</div>';
    return '<div class="table-wrap"><table><thead><tr>' +
      headers.map(function (h) { return '<th>' + esc(h) + '</th>'; }).join('') +
      '</tr></thead><tbody>' + rows.join('') + '</tbody></table></div>';
  }
  function svFmtMoney(v) {
    var n = Number(v || 0);
    return (Math.round(n * 100) / 100).toLocaleString('zh-CN');
  }
  function svBjChartSVG(history) {
    var pts = (history || []).filter(function (x) { return Number.isFinite(Number(x.balance)); });
    if (pts.length < 2) return '<div class="hint">暂无南瓜币历史采样</div>';
    var W = 760, H = 150, pad = 28;
    var vals = pts.map(function (x) { return Number(x.balance); });
    var min = Math.min.apply(null, vals), max = Math.max.apply(null, vals);
    if (max === min) { max += 1; min -= 1; }
    var t0 = Number(pts[0].t), t1 = Number(pts[pts.length - 1].t);
    var span = Math.max(1, t1 - t0);
    var coords = pts.map(function (x) {
      var px = pad + (Number(x.t) - t0) / span * (W - pad * 2);
      var py = H - pad - (Number(x.balance) - min) / (max - min) * (H - pad * 2);
      return px.toFixed(1) + ',' + py.toFixed(1);
    });
    var line = coords.join(' ');
    var area = pad + ',' + (H - pad) + ' ' + line + ' ' + (W - pad) + ',' + (H - pad);
    return '<svg class="sv-chart" viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none">' +
      '<polygon points="' + area + '" fill="var(--accent-soft)" opacity=".55"></polygon>' +
      '<polyline points="' + line + '" fill="none" stroke="var(--accent)" stroke-width="2"></polyline>' +
      '<text x="' + pad + '" y="16" fill="var(--muted)" font-size="11">' + svFmtMoney(max) + '</text>' +
      '<text x="' + pad + '" y="' + (H - 6) + '" fill="var(--muted)" font-size="11">' + svFmtMoney(min) + '</text>' +
      '</svg><div class="hint" style="display:flex;justify-content:space-between">' +
      '<span>' + svWhen(t0) + '</span><span>共 ' + svNum(pts.length) + ' 个采样点 · 当前 ' + svFmtMoney(vals[vals.length - 1]) + '</span><span>' + svWhen(t1) + '</span></div>';
  }
  function svBjWorldBars(worlds) {
    if (!worlds || !worlds.length) return '<div class="hint">暂无世界时长记录</div>';
    var total = worlds.reduce(function (s, w) { return s + (w.totalMs || 0); }, 0) || 1;
    var colors = ['var(--accent)', '#6fa67c', '#c99a4b', '#8a7cc0', '#5b9bb5'];
    return '<div class="sv-bars">' + worlds.map(function (w, i) {
      var pct = Math.max(0.5, (w.totalMs || 0) / total * 100);
      return '<div class="sv-bar-row"><span class="sv-bar-name">' + esc(w.name || w.key) + '</span>' +
        '<div class="sv-bar-track"><div class="sv-bar-fill" style="width:' + pct.toFixed(1) + '%;background:' + colors[i % colors.length] + '"></div></div>' +
        '<span class="sv-bar-val">' + svDuration(Math.round((w.totalMs || 0) / 1000)) + '</span></div>';
    }).join('') + '</div>';
  }
  function svBjDetailHtml(data) {
    var bj = data.profile || {};
    var d = data.details || {};
    var join = data.join || {};
    var skin = data.skin || {};
    var out = '';
    var avatar = skin.skinUrl ? '<img class="sv-skin-avatar" src="' + esc(skin.skinUrl) + '" alt="皮肤">' : '';
    out += '<div class="sv-skin-hero">' + avatar + '<div class="grow">' +
      '<div style="font-size:18px;font-weight:700">' + esc(bj.name || '未知玩家') +
      (join.rank ? ' <span class="tag ghost">第 ' + svNum(join.rank) + ' 位加入</span>' : '') + '</div>' +
      '<div class="hint mono" style="margin-top:4px">' + esc(bj.uuid || '') + '</div>' +
      '<div class="hint" style="margin-top:6px">' + svWhen(join.first) + ' 加入 · 累计游玩 ' +
      svDuration(Math.round((bj.totalPlayMs || 0) / 1000)) + ' · ' + svNum(bj.sessionCount) + ' 次上线' +
      (skin.source && skin.source !== 'none' ? ' · 皮肤来源 ' + esc(skin.source) : '') + '</div></div></div>';

    var base = [
      svDetailKv('游戏 ID', bj.name),
      svDetailKv('UUID', bj.uuid),
      svDetailKv('平台', bj.name && bj.name.startsWith('.') ? '基岩' : 'Java'),
      svDetailKv('首次加入', svWhen(join.first) + (join.rank ? '（第 ' + svNum(join.rank) + ' 位 · ' + esc(join.source) + '）' : '')),
      svDetailKv('Plan 注册', svWhen(bj.registered)),
      svDetailKv('最近上线', svWhen(bj.lastSeen)),
      svDetailKv('累计游玩', svDuration(Math.round((bj.totalPlayMs || 0) / 1000))),
      svDetailKv('累计 AFK', svDuration(Math.round((bj.afkMs || 0) / 1000))),
      svDetailKv('有效游玩', svDuration(Math.round(Math.max(0, (bj.totalPlayMs || 0) - (bj.afkMs || 0)) / 1000))),
      svDetailKv('平均单次', svDuration(Math.round((bj.avgSessionMs || 0) / 1000))),
      svDetailKv('登录次数', svNum(bj.sessionCount)),
      svDetailKv('被踢次数', svNum(bj.timesKicked)),
      svDetailKv('OP / 封禁', (bj.opped ? 'OP' : '普通') + ' / ' + (bj.banned ? '已封禁' : '正常')),
      svDetailKv('权限组', (bj.groups && bj.groups.length) ? bj.groups.join('、') : '—'),
    ];
    out += svDetailSec('基本资料与游玩时间', '<div class="sv-detail-kvs">' + base.join('') + '</div>');

    var combat = [
      svDetailKv('南瓜币', svFmtMoney(d.balance == null ? 0 : d.balance) + (d.balanceRank ? '（排名 ' + svNum(d.balanceRank) + '）' : '')),
      svDetailKv('怪物击杀', svNum(bj.mobKills)),
      svDetailKv('总阵亡', svNum(bj.deaths)),
      svDetailKv('PVP 击杀', svNum(d.pvpKills)),
      svDetailKv('PVP 阵亡', svNum(d.pvpDeaths)),
      svDetailKv('平均延迟', bj.avgPing == null ? '—' : Math.round(bj.avgPing) + ' ms'),
    ];
    if (d.ping) combat.push(svDetailKv('延迟最低 / 最高', (d.ping.min == null ? '—' : d.ping.min + ' / ' + d.ping.max + ' ms')));
    out += svDetailSec('战斗 · 经济 · 延迟', '<div class="sv-detail-kvs">' + combat.join('') + '</div>');

    out += svDetailSec('世界时长分布', svBjWorldBars(bj.worlds));
    out += svDetailSec('南瓜币曲线', svBjChartSVG(data.balanceHistory || []));

    var ledger = data.balanceLedger || {};
    var entries = ledger.entries || [];
    var ledgerHtml = '<div class="hint" style="margin-bottom:8px">收入 ' + svFmtMoney(ledger.summary && ledger.summary.income) +
      ' · 支出 ' + svFmtMoney(ledger.summary && ledger.summary.expense) +
      ' · 净额 ' + svFmtMoney(ledger.summary && ledger.summary.net) +
      ' · 交易 ' + svNum(ledger.summary && ledger.summary.trades) + ' 笔</div>';
    ledgerHtml += svDetailTable(['时间', '类型', '变动', '余额', '对象 / 备注'], entries.slice(0, 50).map(function (e) {
      var color = e.amount > 0 ? 'var(--red)' : e.amount < 0 ? 'var(--green)' : 'var(--muted)';
      return '<tr><td>' + svWhen(e.t) + '</td><td>' + esc(e.type) + '</td><td style="color:' + color + '">' +
        (e.amount > 0 ? '+' : '') + svFmtMoney(e.amount) + '</td><td>' + svFmtMoney(e.balance) + '</td><td>' +
        esc([e.counterpart, e.note].filter(Boolean).join(' · ') || '—') + '</td></tr>';
    }));
    out += svDetailSec('南瓜币变化明细', ledgerHtml);

    // 网络 / IP / 客户端 / 扩展资料 / 世界 / 统计（沿用 Plan 深度资料）
    if ((d.ips || []).length) {
      out += svDetailSec('登录 IP', svDetailTable(['登录 IP', '首次出现', '最近出现'], d.ips.map(function (x) {
        return '<tr><td class="mono">' + esc(x.ip) + '</td><td>' + svWhen(x.first) + '</td><td>' + svWhen(x.last) + '</td></tr>';
      })));
    }
    if ((d.geolocations || []).length) {
      out += svDetailSec('地理位置', svDetailTable(['IP', '国家 / 地区', '城市', 'ASN'], d.geolocations.map(function (x) {
        return '<tr><td class="mono">' + esc(x.ip) + '</td><td>' + esc(x.country || '—') + '</td><td>' + esc(x.city || '—') + '</td><td>' + esc(x.asn || '—') + '</td></tr>';
      })));
    }
    if ((d.platforms || []).length) {
      out += svDetailSec('客户端与身份', svDetailTable(['平台', 'Java 账号', '基岩账号', '语言', '客户端版本'], d.platforms.map(function (x) {
        return '<tr><td>' + esc(x.platform) + '</td><td>' + esc(x.javaName || '—') + '</td><td>' + esc(x.bedrockName || '—') +
          '</td><td>' + esc(x.language || '—') + '</td><td>' + esc(x.clientVersion || '—') + '</td></tr>';
      })));
    }
    if (d.protocolVersion) {
      out += svDetailSec('协议版本', '<div class="sv-detail-kvs">' + svDetailKv('协议版本', d.protocolVersion) +
        (d.extension && d.extension.length ? svDetailKv('扩展字段', d.extension.length + ' 项') : '') + '</div>');
    }
    if (bj.extension && Object.keys(bj.extension).length) {
      out += svDetailSec('扩展资料（权限 / 家 / 监禁 / 余额等）', svDetailTable(['项目', '值'],
        Object.keys(bj.extension).map(function (k) {
          return '<tr><td>' + esc(k) + '</td><td>' + esc(String(bj.extension[k])) + '</td></tr>';
        })));
    }
    if (d.extensions && d.extensions.length) {
      out += svDetailSec('Plan 扩展资料', svDetailTable(['项目', '名称', '值'], d.extensions.map(function (x) {
        return '<tr><td>' + esc(x.key) + '</td><td>' + esc(x.name) + '</td><td>' + esc(x.value) + '</td></tr>';
      })));
    }
    out += svDetailSec('最近 12 次登录记录', svDetailTable(['开始', '结束', '时长', 'AFK', '击杀', '死亡'], (bj.sessions || []).map(function (x) {
      return '<tr><td>' + svWhen(x.start) + '</td><td>' + svWhen(x.end) + '</td><td>' + svDuration(Math.round((x.durationMs || 0) / 1000)) +
        '</td><td>' + svDuration(Math.round((x.afkMs || 0) / 1000)) + '</td><td>' + svNum(x.mobKills) + '</td><td>' + svNum(x.deaths) + '</td></tr>';
    })));
    if ((bj.kills || []).length) {
      out += svDetailSec('最近击杀', svDetailTable(['对手', '武器', '时间'], bj.kills.map(function (x) {
        return '<tr><td>' + esc(x.victimName || x.victimUuid || '—') + '</td><td>' + esc(x.weapon) + '</td><td>' + svWhen(x.date) + '</td></tr>';
      })));
    }
    if ((bj.nicknames || []).length) {
      out += svDetailSec('历史昵称（' + bj.nicknames.length + '）', '<div class="sv-detail-tags">' +
        bj.nicknames.map(function (x) { return '<span class="sv-detail-tag">' + esc(x.nickname) + '</span>'; }).join('') + '</div>');
    }
    if ((data.skinVersions || []).length) {
      out += svDetailSec('皮肤历史（' + data.skinVersions.length + '）', '<div class="sv-skin-thumbs">' +
        data.skinVersions.slice(0, 12).map(function (v) {
          return '<a href="' + esc(v.skinUrl) + '" target="_blank" rel="noopener" title="' + svWhen(v.capturedAt) + ' · ' + esc(v.source) + '">' +
            '<img src="' + esc(v.skinUrl) + '" alt="皮肤"></a>';
        }).join('') + '</div>');
    }
    if ((d.statTotals || []).length) {
      out += svDetailSec('MC 原版统计 · 分类汇总', '<div class="sv-detail-kvs">' +
        d.statTotals.map(function (x) { return svDetailKv(x.category, svNum(x.value)); }).join('') + '</div>');
    }
    if ((d.stats || []).length) {
      out += svDetailSec('MC 原版统计 · Top 30', svDetailTable(['统计项', '数值'], d.stats.map(function (x) {
        return '<tr><td>' + esc(x.label) + '</td><td>' + svNum(x.value) + '</td></tr>';
      })));
    }
    if ((d.extTables || []).length) {
      out += svDetailSec('扩展表格', svDetailTable(['表', '项目', '值'], d.extTables.map(function (x) {
        return '<tr><td>' + esc(x.table) + '</td><td>' + esc(x.col1) + '</td><td>' + esc(x.col2) + '</td></tr>';
      })));
    }
    if ((data.bindings || []).length) {
      out += svDetailSec('QQ 绑定（本机器人）', svDetailTable(['QQ 群昵称', 'QQ OpenID', '平台', '角色名', '绑定时间', '备注'],
        data.bindings.map(function (b) {
          return '<tr><td>' + esc(b.memberName || '—') + '</td><td class="mono">' + esc(b.qqOpenid) + '</td><td>' +
            esc(b.platform) + '</td><td>' + esc(b.playerName) + '</td><td>' + svWhen(b.boundAt) + '</td><td>' + esc(b.note || '—') + '</td></tr>';
        })));
    }
    return out;
  }
  async function svOpenPlayerDetail(keyword) {
    var mask = svEnsureDetailMask();
    $('svDetailTitle').textContent = '玩家档案 · ' + keyword;
    $('svDetailSub').textContent = 'Plan + 南瓜币只读库';
    $('svDetailBody').innerHTML = '<div class="hint">加载中…</div>';
    mask.classList.add('show');
    try {
      var uuid = keyword;
      if (!/^[0-9a-fA-F-]{36}$/.test(uuid)) {
        var hit = (svState.bjPlayers || []).find(function (p) {
          return String(p.name || '').toLowerCase() === String(keyword || '').toLowerCase()
            || String(p.name || '').toLowerCase().indexOf(String(keyword || '').toLowerCase()) >= 0;
        });
        if (hit) uuid = hit.uuid;
      }
      var data = await api('/api/bj/player?uuid=' + encodeURIComponent(uuid));
      $('svDetailTitle').textContent = '玩家档案 · ' + (data.profile ? data.profile.name : keyword);
      $('svDetailSub').textContent = data.profile ? ('UUID ' + data.profile.uuid) : '未找到';
      $('svDetailBody').innerHTML = svBjDetailHtml(data);
    } catch (error) {
      $('svDetailBody').innerHTML = '<div class="hint" style="color:var(--red)">加载失败：' + esc(error.message) + '</div>';
    }
  }

  async function svLoadRanks() {
    var kind = $('svRankKind').value;
    var offset = (svState.rankPage - 1) * svState.size;
    var data = await api('/api/server/ranks?kind=' + encodeURIComponent(kind) + '&limit=' + svState.size + '&offset=' + offset);
    if (!data.available) {
      $('svRankBody').innerHTML = '<tr><td colspan="4">' + svUnavailable(data.reason) + '</td></tr>';
      return;
    }
    var rows = data.rows || [];
    $('svRankBody').innerHTML = rows.length ? rows.map(function (row, index) {
      var value = kind === 'balance' ? svNum(row.balance, 2)
        : kind === 'playtime' ? svDuration(row.value)
        : svNum(row.value);
      var extra = kind === 'playtime' ? svNum(row.extra) + ' 次登录'
        : kind === 'deaths' ? '玩家击杀 ' + svNum(row.extra)
        : kind === 'kills' ? '玩家击杀 ' + svNum(row.extra) : '';
      return '<tr><td>' + (offset + index + 1) + '</td><td>' + esc(row.name) + '</td><td>' +
        (row.platform === 'bedrock' ? '基岩' : 'Java') + '</td><td>' + value + (extra ? ' <span class="hint">' + extra + '</span>' : '') + '</td></tr>';
    }).join('') : '<tr><td colspan="4">这个榜单还没有数据</td></tr>';
    $('svRankPage').textContent = '第 ' + svState.rankPage + ' / ' + svPages(data.total) + ' 页 · 共 ' + svNum(data.total) + ' 人';
  }

  function svRenderGroups() {
    var box = $('svGroupBox');
    if (!svState.groups.length) {
      box.innerHTML = '<span class="hint">还没见到任何群，点「刷新群列表」再试</span>';
      return;
    }
    box.innerHTML = svState.groups.map(function (group) {
      var id = group.groupOpenid;
      return '<label><input type="checkbox" value="' + esc(id) + '"' +
        (svState.picked.indexOf(id) >= 0 ? ' checked' : '') + '> ' +
        esc(group.displayName || ('群 ' + id.slice(-6))) + '</label>';
    }).join('');
  }

  async function svLoadGroups() {
    var settings = await api('/api/settings');
    svState.picked = ((settings.settings.serverInfo && settings.settings.serverInfo.groups) || []).slice();
    var data = await api('/api/groups');
    svState.groups = data.groups || [];
    svRenderGroups();
  }

  async function svLoadCommands() {
    var data = await api('/api/server/commands');
    $('svCommandBody').innerHTML = (data.commands || []).map(function (cmd) {
      return '<tr><td><span class="mono">/' + esc(cmd.name) + '</span></td><td>' +
        esc((cmd.aliases || []).map(function (a) { return '/' + a; }).join(' ')) + '</td><td>' + esc(cmd.description) + '</td></tr>';
    }).join('') || '<tr><td colspan="3">没找到服务器命令</td></tr>';
  }

  // ---- 群服互通（MCQQBotBridge 自研插件）----
  var mcBridgeState = { servers: [], groups: [] };

  function mcToken() {
    var s = 'mc_';
    for (var i = 0; i < 24; i += 1) s += '0123456789abcdef'[Math.floor(Math.random() * 16)];
    return s;
  }
  function mcGroupOptions(current) {
    var html = '<option value="">— 选 QQ 群 —</option>';
    mcBridgeState.groups.forEach(function (group) {
      var id = group.groupOpenid;
      html += '<option value="' + esc(id) + '"' + (id === current ? ' selected' : '') + '>' +
        esc(group.displayName || group.name || ('群 ' + id.slice(-6))) + '</option>';
    });
    if (current && !mcBridgeState.groups.some(function (g) { return g.groupOpenid === current; })) {
      html += '<option value="' + esc(current) + '" selected>未知群 ' + esc(current.slice(-8)) + '</option>';
    }
    return html;
  }
  function mcField(label, name, value, type, title) {
    return '<div class="field"><label' + (title ? ' title="' + esc(title) + '"' : '') + '>' + label + '</label><input type="' + (type || 'text') +
      '" data-mc-field="' + name + '" value="' + esc(value === null || value === undefined ? '' : String(value)) + '"></div>';
  }

  function mcCheck(label, name, checked) {
    return '<label><input type="checkbox" data-mc-field="' + name + '"' + (checked ? ' checked' : '') + '> ' + label + '</label>';
  }
  function mcMemberName(openid) {
    var list = mcBridgeState.members || [];
    for (var i = 0; i < list.length; i += 1) {
      if (list[i].openid === openid) {
        return list[i].groupName || list[i].name || list[i].c2cName || ('群友 ' + String(openid).slice(-4));
      }
    }
    return 'OpenID ' + String(openid || '').slice(-6);
  }
  function mcGroupMembers() {
    var seen = {}, out = [];
    (mcBridgeState.members || []).forEach(function (m) {
      if (!m || !m.openid || seen[m.openid]) return;
      seen[m.openid] = 1;
      out.push(m);
    });
    return out;
  }
  function mcGroupName(openid) {
    if (!openid) return '';
    var list = mcBridgeState.groups || [];
    for (var i = 0; i < list.length; i += 1) {
      if (list[i].groupOpenid === openid) return list[i].displayName || list[i].name || ('群 ' + String(openid).slice(-6));
    }
    return '未知群 ' + String(openid).slice(-8);
  }
  function mcPlatLabel(srv) {
    var plats = (srv.platforms && srv.platforms.length) ? srv.platforms : ['java'];
    return plats.map(function (p) { return p === 'bedrock' ? '基岩' : 'Java'; }).join(' + ');
  }
  function mcIsOpen(srv) {
    if (srv.__open !== undefined) return !!srv.__open;
    return mcBridgeState.servers.length === 1;
  }
  function mcRelayBlock(srv) {
    return '<div class="mcb-checks">' +
        mcCheck('游戏聊天 → QQ', 'relayGameToQQ', srv.relayGameToQQ !== false) +
        mcCheck('QQ 聊天 → 游戏', 'relayQQToGame', srv.relayQQToGame !== false) +
        mcCheck('进退服播报', 'relayJoinLeave', srv.relayJoinLeave !== false) +
        mcCheck('死亡播报', 'relayDeath', srv.relayDeath !== false) +
      '</div>' +
      '<div class="mcb-grid">' +
        mcField('QQ→游戏 冷却（秒，0=不限）', 'qqCooldownSec', srv.qqCooldownSec || 0, 'number') +
        mcField('QQ→游戏 屏蔽词（逗号分隔）', 'qqBlockWords', mcWords(srv.qqBlockWords).join(', ')) +
        mcField('游戏→QQ 屏蔽词（逗号分隔）', 'gameBlockWords', mcWords(srv.gameBlockWords).join(', ')) +
      '</div>' +
      '<div class="mcb-grid mcb-tpl" style="margin-top:10px">' +
        mcField('游戏→QQ 模板（{server} {player} {message}）', 'relayGameFormat', srv.relayGameFormat || '') +
        mcField('QQ→游戏 模板（{server} {name} {content}）', 'relayQQFormat', srv.relayQQFormat || '') +
        mcField('进服播报模板（{server} {player}）', 'joinFormat', srv.joinFormat || '') +
        mcField('退服播报模板（{server} {player}）', 'leaveFormat', srv.leaveFormat || '') +
        mcField('死亡播报模板（{server} {player} {killer} {message}）', 'deathFormat', srv.deathFormat || '') +
        mcField('绑定成功回复模板（{server} {player} {member} {platform} {uuidNote}）', 'bindSuccessReply', srv.bindSuccessReply || '') +
      '</div>' +
      '<div class="hint">模板留空 = 用默认；占位符不认识的会原样保留。屏蔽词不分大小写，命中任意一个就不转（QQ→游戏看群消息，游戏→QQ看聊天和死亡播报）。</div>';
  }
  function mcCmdBlock(srv, idx) {
    return '<div class="hint" style="margin:0 0 8px">群里发「前缀+指令」由插件执行；同群配了多台服务器会同时发给每台、分别回结果。普通群友可发「普通群友可用指令」和选「所有人可用」的自定义指令；游戏管理员可执行任意指令。</div>' +
      '<div class="mcb-checks">' +
        mcCheck('允许群里输入 MC 指令', 'mcCommandsEnabled', srv.mcCommandsEnabled !== false) +
      '</div>' +
      '<div class="mcb-grid">' +
        mcField('群内指令前缀（默认 !）', 'mcCommandPrefix', srv.mcCommandPrefix || '!') +
        mcField('普通群友可用指令（逗号分隔，默认 list, help；可写 time query 这种多词指令）', 'mcPublicCommands', (srv.mcPublicCommands == null ? ['list', 'help'] : mcWords(srv.mcPublicCommands)).join(', ')) +
      '</div>' +
      mcAdminsBlock(srv, idx) +
      mcCommandsBlock(srv, idx);
  }
  function mcAdminsBlock(srv, idx) {
    var admins = Array.isArray(srv.mcAdmins) ? srv.mcAdmins : [];
    var chips = admins.map(function (openid) {
      return '<span class="mcb-chip">' + esc(mcMemberName(openid)) +
        '<button type="button" class="mcb-chip-x" data-mc-admin-remove="' + idx + '" data-openid="' + esc(openid) + '" title="移出游戏管理员">×</button></span>';
    }).join('');
    var options = mcGroupMembers().filter(function (m) { return admins.indexOf(m.openid) < 0; }).map(function (m) {
      var label = m.groupName || m.name || m.c2cName || ('群友 ' + String(m.openid).slice(-4));
      return '<option value="' + esc(m.openid) + '">' + esc(label) + '</option>';
    }).join('');
    return '<div class="field mcb-admins-field"><label>游戏管理员（可执行任意 MC 指令；普通群友可发下面的「普通群友可用指令」与选「所有人可用」的自定义指令）</label>' +
      '<div class="mcb-chips">' + (chips || '<span class="hint">还没设游戏管理员</span>') + '</div>' +
      '<div class="mcb-admin-add">' +
        '<select data-mc-admin-pick="' + idx + '"><option value="">— 从群友里选 —</option>' + options + '</select>' +
        '<button type="button" class="btn sm" data-mc-admin-add="' + idx + '">＋ 加为游戏管理员</button>' +
        '<input type="text" data-mc-admin-manual="' + idx + '" placeholder="或粘贴 OpenID 后点右边按钮">' +
        '<button type="button" class="btn sm" data-mc-admin-manual-add="' + idx + '">＋ 按 OpenID 加</button>' +
      '</div></div>';
  }
  function mcCommandsBlock(srv, idx) {
    var cmds = Array.isArray(srv.mcCommands) ? srv.mcCommands : [];
    var rows = cmds.map(function (cmd, ci) {
      return '<div class="mcb-cmd-row">' +
        '<input type="text" data-mc-cmd="name" data-mc-cmd-idx="' + ci + '" placeholder="触发词（如 在线）" value="' + esc(cmd.name || '') + '">' +
        '<input type="text" data-mc-cmd="command" data-mc-cmd-idx="' + ci + '" placeholder="MC 指令（如 list、time set day，可写 {args}）" value="' + esc(cmd.command || '') + '">' +
        '<select data-mc-cmd="permission" data-mc-cmd-idx="' + ci + '" title="权限">' +
          '<option value="all"' + (cmd.permission === 'admin' ? '' : ' selected') + '>所有人可用</option>' +
          '<option value="admin"' + (cmd.permission === 'admin' ? ' selected' : '') + '>仅游戏管理员</option>' +
        '</select>' +
        '<button type="button" class="btn sm danger" data-mc-cmd-del="' + idx + '" data-cmd-idx="' + ci + '">删</button>' +
      '</div>';
    }).join('');
    return '<div class="field mcb-cmds-field"><label>自定义 MC 指令（群里发「前缀+触发词」执行；权限选「仅游戏管理员」的只有游戏管理员能用）</label>' +
      '<div class="mcb-cmds">' + (rows || '<div class="hint">还没有自定义指令</div>') + '</div>' +
      '<button type="button" class="btn sm" data-mc-cmd-add="' + idx + '">＋ 加一条自定义指令</button></div>';
  }
  function mcBridgeRender() {
    var list = $('mcBridgeList');
    if (!mcBridgeState.servers.length) {
      list.innerHTML = '<div class="card"><div class="hint" style="margin:0">还没有配置服务器。点「＋ 添加服务器」，填好 token、选对应 QQ 群，再点「保存全部」。</div></div>';
      return;
    }
    list.innerHTML = mcBridgeState.servers.map(function (srv, idx) {
      var open = mcIsOpen(srv);
      var fold = srv.__fold || {};
      var connected = srv.connected === true;
      var players = srv.players || [];
      var status = connected
        ? '<span class="tag green">插件在线</span>'
        : '<span class="tag orange" title="插件未连接：确认该服 plugins/MCQQBotBridge/config.yml 里的 bridge.url 与 token">未连接</span>';
      var playerText = '';
      if (connected) {
        playerText = '在线 ' + players.length + ' 人' + (players.length ? '（' + players.slice(0, 2).join('、') + (players.length > 2 ? ' 等' : '') + '）' : '');
      } else if (srv.pluginVersion) {
        playerText = '插件 ' + srv.pluginVersion;
      }
      var meta = '<span class="mcb-meta">' + esc(mcGroupName(srv.groupOpenid) || '未选群') + '</span>' +
        '<span class="mcb-meta">' + esc(mcPlatLabel(srv)) + '</span>' +
        (playerText ? '<span class="mcb-meta"' + (connected && players.length > 2 ? ' title="' + esc(players.join('、')) + '"' : '') + '>' + esc(playerText) + '</span>' : '');
      var flags = '';
      if (srv.enabled === false) flags += '<span class="mcb-flag off">已停用</span>';
      if (!srv.groupOpenid) flags += '<span class="mcb-flag warn">未选 QQ 群</span>';
      if (srv.forceBind === true) flags += '<span class="mcb-flag warn">强制绑定</span>';
      if (srv.pendingBinds > 0) flags += '<span class="mcb-flag">待绑定 ' + srv.pendingBinds + '</span>';

      var relayCount = 0;
      if (srv.relayGameToQQ !== false) relayCount += 1;
      if (srv.relayQQToGame !== false) relayCount += 1;
      if (srv.relayJoinLeave !== false) relayCount += 1;
      if (srv.relayDeath !== false) relayCount += 1;
      var blockCount = mcWords(srv.qqBlockWords).length + mcWords(srv.gameBlockWords).length;
      var relaySum = '转发/播报开 ' + relayCount + '/4' + (blockCount ? ' · 屏蔽词 ' + blockCount : '');
      var adminCount = mcWords(srv.mcAdmins).length;
      var cmdCount = Array.isArray(srv.mcCommands) ? srv.mcCommands.length : 0;
      var cmdSum = '群指令' + (srv.mcCommandsEnabled === false ? '关' : '开') + ' · 前缀 ' + (srv.mcCommandPrefix || '!') +
        (adminCount ? ' · 管理员 ' + adminCount : '') + (cmdCount ? ' · 自定义 ' + cmdCount : '');

      var body = '';
      if (open) {
        body = '<div class="mcb-body">' +
          '<div class="mcb-grid">' +
            mcField('标识（英文/数字）', 'id', srv.id) +
            mcField('显示名称', 'name', srv.name) +
            mcField('Token（插件 service.token）', 'token', srv.token) +
            '<div class="field"><label>对应 QQ 群</label><select data-mc-field="groupOpenid">' + mcGroupOptions(srv.groupOpenid || '') + '</select></div>' +
            '<div class="field"><label>绑定平台（Java / 基岩）</label><div class="mcb-plats">' +
              ['java', 'bedrock'].map(function (p) {
                var on = (srv.platforms && srv.platforms.length ? srv.platforms : ['java']).indexOf(p) >= 0;
                return '<label><input type="checkbox" data-mc-plat="' + p + '"' + (on ? ' checked' : '') + '> ' +
                  (p === 'java' ? 'Java' : '基岩') + '</label>';
              }).join('') +
            '</div></div>' +
            mcField('验证码有效期（分）', 'bindMinutes', srv.bindMinutes || 5, 'number', '游戏内 /qqbot bind 申请到的验证码有效期，默认 5 分钟') +
            mcField('踢出码有效期（分）', 'loginCodeMinutes', srv.loginCodeMinutes || 15, 'number', '强制绑定踢出提示里的 4 位数字绑定码有效期，默认 15 分钟') +
            mcField('绑定关键词', 'bindKeyword', srv.bindKeyword || '绑定', 'text', 'QQ 群里发「关键词 #码」完成绑定，默认 绑定') +
          '</div>' +
          '<div class="mcb-checks">' +
            mcCheck('启用这台服务器', 'enabled', srv.enabled !== false) +
            mcCheck('允许游戏内绑定', 'allowBind', srv.allowBind !== false) +
            mcCheck('强制绑定（未绑定踢出）', 'forceBind', srv.forceBind === true) +
          '</div>' +
          '<div class="field mcb-kick"><label>强制绑定踢出提示（{code} 绑定码 / {player} 玩家名 / {minutes} 有效期分钟）</label>' +
            '<input data-mc-field="bindKickMessage" value="' + esc(srv.bindKickMessage || '') + '"></div>' +
          '<div class="mcb-fold">' +
            '<button type="button" class="mcb-fold-btn" data-mc-fold="relay" aria-expanded="' + (fold.relay ? 'true' : 'false') + '">' +
              '<span class="mcb-caret">' + (fold.relay ? '▾' : '▸') + '</span>转发、模板与屏蔽词' +
              '<span class="mcb-fold-sum">' + esc(relaySum) + '</span></button>' +
            (fold.relay ? '<div class="mcb-fold-body">' + mcRelayBlock(srv) + '</div>' : '') +
          '</div>' +
          '<div class="mcb-fold">' +
            '<button type="button" class="mcb-fold-btn" data-mc-fold="cmd" aria-expanded="' + (fold.cmd ? 'true' : 'false') + '">' +
              '<span class="mcb-caret">' + (fold.cmd ? '▾' : '▸') + '</span>群内 MC 指令' +
              '<span class="mcb-fold-sum">' + esc(cmdSum) + '</span></button>' +
            (fold.cmd ? '<div class="mcb-fold-body">' + mcCmdBlock(srv, idx) + '</div>' : '') +
          '</div>' +
          '<div class="act-toolbar mcb-acts">' +
            '<button class="btn sm mc-test" data-idx="' + idx + '">发测试消息到游戏</button>' +
            '<button class="btn sm danger mc-del" data-idx="' + idx + '">删除这台</button>' +
            '<span class="hint grow" style="margin:0">待绑定验证码：' + (srv.pendingBinds || 0) + '</span>' +
          '</div>' +
        '</div>';
      }
      return '<div class="card mcb-card' + (open ? ' open' : '') + '" data-mc-idx="' + idx + '">' +
        '<div class="mcb-head" role="button" tabindex="0" aria-expanded="' + (open ? 'true' : 'false') + '">' +
          '<span class="mcb-caret">' + (open ? '▾' : '▸') + '</span>' +
          '<span class="mcb-dot' + (connected ? ' on' : '') + '"></span>' +
          '<h3 class="mcb-title">' + esc(srv.name || srv.id || '新服务器') + ' <span class="mcb-id mono">' + esc(srv.id || '') + '</span></h3>' +
          status + meta + flags +
        '</div>' + body + '</div>';
    }).join('');
  }

  function mcBridgeOnEdit(e) {
    var target = e.target;
    var card = target.closest ? target.closest('.mcb-card') : null;
    if (!card) return;
    var idx = Number(card.getAttribute('data-mc-idx'));
    var srv = mcBridgeState.servers[idx];
    if (!srv) return;
    var plat = target.getAttribute('data-mc-plat');
    if (plat) {
      var plats = [];
      card.querySelectorAll('[data-mc-plat]').forEach(function (box) {
        if (box.checked) plats.push(box.getAttribute('data-mc-plat'));
      });
      if (!plats.length) {
        target.checked = true;
        plats = [plat];
        showAlert('绑定平台至少要选一个（Java / 基岩）', 'err');
      }
      srv.platforms = plats;
      $('mcBridgeHint').textContent = '有改动，点「保存全部」生效';
      if (e.type === 'change') mcBridgeRender();
      return;
    }
    var cmdField = target.getAttribute('data-mc-cmd');
    if (cmdField) {
      var cmdIdx = Number(target.getAttribute('data-mc-cmd-idx'));
      if (!Array.isArray(srv.mcCommands)) srv.mcCommands = [];
      if (!srv.mcCommands[cmdIdx]) srv.mcCommands[cmdIdx] = { name: '', command: '', permission: 'all' };
      srv.mcCommands[cmdIdx][cmdField] = target.value;
      $('mcBridgeHint').textContent = '有改动，点「保存全部」生效';
      return;
    }
    var field = target.getAttribute('data-mc-field');
    if (!field) return;
    if (target.type === 'checkbox') srv[field] = target.checked;
    else if (field === 'bindMinutes') srv[field] = Number(target.value) || 5;
    else if (field === 'loginCodeMinutes') srv[field] = Number(target.value) || 15;
    else if (field === 'qqCooldownSec') srv[field] = Number(target.value) || 0;
    else srv[field] = target.value;
    $('mcBridgeHint').textContent = '有改动，点「保存全部」生效';
    if (e.type === 'change' && (target.type === 'checkbox' || target.tagName === 'SELECT')) mcBridgeRender();
  }

  function mcWords(value) {
    if (Array.isArray(value)) return value;
    return String(value || '').split(/[,，、;；\n]+/).map(function (item) { return item.trim(); }).filter(Boolean);
  }
  function mcBridgePayload() {
    return mcBridgeState.servers.map(function (s) {
      return {
        id: s.id, name: s.name, token: s.token, groupOpenid: s.groupOpenid || '',
        enabled: s.enabled !== false,
        relayGameToQQ: s.relayGameToQQ !== false,
        relayQQToGame: s.relayQQToGame !== false,
        relayJoinLeave: s.relayJoinLeave !== false,
        relayDeath: s.relayDeath !== false,
        allowBind: s.allowBind !== false,
        forceBind: s.forceBind === true,
        bindKickMessage: s.bindKickMessage || '',
        bindMinutes: Number(s.bindMinutes) || 5,
        loginCodeMinutes: Number(s.loginCodeMinutes) || 15,
        platforms: (s.platforms && s.platforms.length) ? s.platforms : ['java'],
        relayGameFormat: s.relayGameFormat || '',
        relayQQFormat: s.relayQQFormat || '',
        joinFormat: s.joinFormat || '',
        leaveFormat: s.leaveFormat || '',
        deathFormat: s.deathFormat || '',
        bindSuccessReply: s.bindSuccessReply || '',
        qqBlockWords: mcWords(s.qqBlockWords),
        gameBlockWords: mcWords(s.gameBlockWords),
        qqCooldownSec: Number(s.qqCooldownSec) || 0,
        bindKeyword: s.bindKeyword || '绑定',
        mcCommandsEnabled: s.mcCommandsEnabled !== false,
        mcCommandPrefix: s.mcCommandPrefix || '!',
        mcAdmins: Array.isArray(s.mcAdmins) ? s.mcAdmins : mcWords(s.mcAdmins),
        mcPublicCommands: mcWords(s.mcPublicCommands == null ? ['list', 'help'] : s.mcPublicCommands),
        mcCommands: (Array.isArray(s.mcCommands) ? s.mcCommands : []).map(function (cmd) {
          return { name: cmd.name || '', command: cmd.command || '', permission: cmd.permission === 'admin' ? 'admin' : 'all' };
        }).filter(function (cmd) { return cmd.name || cmd.command; })
      };
    });
  }
  async function svLoadBridge() {
    var mcBridgeUrlEl = $('mcBridgeUrl');
    if (mcBridgeUrlEl) mcBridgeUrlEl.textContent = (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/bridge';
    var state = await api('/api/mcbridge/state');
    var groupsData = await api('/api/groups');
    mcBridgeState.groups = groupsData.groups || [];
    try {
      var membersData = await api('/api/members?limit=all&sort=messages');
      mcBridgeState.members = membersData.members || [];
    } catch (error) { mcBridgeState.members = []; }
    var prevServers = {};
    mcBridgeState.servers.forEach(function (s) { if (s.id) prevServers[s.id] = s; });
    mcBridgeState.servers = (state.servers || []).map(function (srv) {
      var copy = Object.assign({}, srv);
      var old = prevServers[srv.id];
      if (old) { copy.__open = old.__open; copy.__fold = old.__fold; }
      return copy;
    });
    var gcfg = state.config || {};
    $('mcBridgeEnabled').value = gcfg.enabled === false ? '0' : '1';
    $('mcBridgeHeartbeat').value = gcfg.heartbeatSec || 120;
    mcBridgeRender();
    $('mcBridgeHint').textContent = state.enabled
      ? ('已配置 ' + mcBridgeState.servers.length + ' 台服务器，在线 ' + mcBridgeState.servers.filter(function (s) { return s.connected; }).length + ' 台')
      : '群服互通网关未启用';
  }
  $('mcBridgeList').addEventListener('input', mcBridgeOnEdit);
  $('mcBridgeList').addEventListener('change', mcBridgeOnEdit);
  $('mcBridgeList').addEventListener('keydown', function (e) {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    var head = e.target.closest ? e.target.closest('.mcb-head') : null;
    if (!head || e.target !== head) return;
    e.preventDefault();
    head.click();
  });
  $('mcBridgeList').addEventListener('click', async function (e) {
    var card = e.target.closest ? e.target.closest('.mcb-card') : null;
    if (!card) return;
    var idx = Number(card.getAttribute('data-mc-idx'));
    var srv = mcBridgeState.servers[idx];
    if (!srv) return;
    var foldBtn = e.target.closest ? e.target.closest('[data-mc-fold]') : null;
    if (foldBtn) {
      if (!srv.__fold) srv.__fold = {};
      var foldKey = foldBtn.getAttribute('data-mc-fold');
      srv.__fold[foldKey] = !srv.__fold[foldKey];
      mcBridgeRender();
      return;
    }
    var btn = e.target.closest ? e.target.closest('button') : null;
    if (!btn) {
      if (e.target.closest && e.target.closest('.mcb-head')) {
        srv.__open = !mcIsOpen(srv);
        mcBridgeRender();
      }
      return;
    }
    if (btn.hasAttribute('data-mc-cmd-add')) {
      if (!Array.isArray(srv.mcCommands)) srv.mcCommands = [];
      srv.mcCommands.push({ name: '', command: '', permission: 'all' });
      mcBridgeRender();
      $('mcBridgeHint').textContent = '有改动，点「保存全部」生效';
      return;
    }
    if (btn.hasAttribute('data-mc-cmd-del')) {
      var delIdx = Number(btn.getAttribute('data-cmd-idx'));
      if (Array.isArray(srv.mcCommands)) srv.mcCommands.splice(delIdx, 1);
      mcBridgeRender();
      $('mcBridgeHint').textContent = '有改动，点「保存全部」生效';
      return;
    }
    if (btn.hasAttribute('data-mc-admin-add')) {
      var pick = card.querySelector('[data-mc-admin-pick="' + idx + '"]');
      var picked = pick ? pick.value : '';
      if (!picked) { showAlert('先在下拉里选一个群友', 'err'); return; }
      if (!Array.isArray(srv.mcAdmins)) srv.mcAdmins = [];
      if (srv.mcAdmins.indexOf(picked) < 0) srv.mcAdmins.push(picked);
      mcBridgeRender();
      $('mcBridgeHint').textContent = '有改动，点「保存全部」生效';
      return;
    }
    if (btn.hasAttribute('data-mc-admin-manual-add')) {
      var manual = card.querySelector('[data-mc-admin-manual="' + idx + '"]');
      var value = manual ? String(manual.value || '').trim() : '';
      if (!value) { showAlert('先填 OpenID', 'err'); return; }
      if (!Array.isArray(srv.mcAdmins)) srv.mcAdmins = [];
      value.split(/[,，、;；\s]+/).forEach(function (one) {
        var id = one.trim();
        if (id && srv.mcAdmins.indexOf(id) < 0) srv.mcAdmins.push(id);
      });
      mcBridgeRender();
      $('mcBridgeHint').textContent = '有改动，点「保存全部」生效';
      return;
    }
    if (btn.hasAttribute('data-mc-admin-remove')) {
      var removeId = btn.getAttribute('data-openid');
      if (Array.isArray(srv.mcAdmins)) srv.mcAdmins = srv.mcAdmins.filter(function (one) { return one !== removeId; });
      mcBridgeRender();
      $('mcBridgeHint').textContent = '有改动，点「保存全部」生效';
      return;
    }
    if (btn.classList.contains('mc-del')) {
      if (!await uiConfirm('删除服务器「' + (srv.name || srv.id) + '」？记得点「保存全部」才会生效。')) return;
      mcBridgeState.servers.splice(idx, 1);
      mcBridgeRender();
      $('mcBridgeHint').textContent = '已删除，点「保存全部」生效';
      return;
    }
    if (btn.classList.contains('mc-test')) {
      var text = await uiPrompt('发到【' + (srv.name || srv.id) + '】游戏里的测试消息：', '后台测试消息');
      if (!text) return;
      try {
        await api('/api/mcbridge/send', { method: 'POST', body: JSON.stringify({ serverId: srv.id, text: text }) });
        showAlert('已发送到游戏内聊天', 'ok');
      } catch (error) { showAlert(error.message, 'err'); }
    }
  });
  $('mcBridgeAdd').onclick = function () {
    var n = mcBridgeState.servers.length + 1;
    mcBridgeState.servers.push({
      id: 'server' + n, name: '新服务器 ' + n, token: mcToken(), groupOpenid: '',
      relayGameToQQ: true, relayQQToGame: true, relayJoinLeave: true, relayDeath: true,
      allowBind: true, forceBind: false, bindKickMessage: '请先在 QQ 群绑定账号后再进服：在群里发送「绑定 {code}」（{minutes} 分钟内有效）',
      bindMinutes: 5, loginCodeMinutes: 15, platforms: ['java'], enabled: true, relayGameFormat: '', relayQQFormat: '',
      joinFormat: '', leaveFormat: '', deathFormat: '', bindSuccessReply: '',
      qqBlockWords: [], gameBlockWords: [], qqCooldownSec: 0, bindKeyword: '绑定',
      mcCommandsEnabled: true, mcCommandPrefix: '!', mcAdmins: [], mcCommands: [], mcPublicCommands: ['list', 'help'],
      connected: false, players: [], pendingBinds: 0, __open: true, __fold: {}
    });
    mcBridgeRender();
    $('mcBridgeHint').textContent = '已添加，填好后点「保存全部」';
  };
  $('mcBridgeSave').onclick = async function () {
    try {
      await api('/api/mcbridge/settings', {
        method: 'POST',
        body: JSON.stringify({
          servers: mcBridgePayload(),
          enabled: $('mcBridgeEnabled').value !== '0',
          heartbeatSec: Number($('mcBridgeHeartbeat').value) || 120,
        }),
      });
      await svLoadBridge();
      showAlert('群服互通配置已保存', 'ok');
    } catch (error) { showAlert(error.message, 'err'); }
  };
  $('mcBridgeReload').onclick = function () { svLoadBridge().catch(function (error) { showAlert(error.message, 'err'); }); };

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

