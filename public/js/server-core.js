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
      : name === 'exchange' ? '群内积分按 1:N 兑换南瓜币，兑换记录存本地 MySQL'
      : '数据来自 Plan 只读库，不连服务器进程';
    if (currentTab === 'server' && typeof tabRender === 'function') {
      tabSave();
      tabRender();
    }
    svLoad(name);
  }

  function loadServerModule() {
    var allowed = ['overview', 'players', 'ranks', 'groups', 'commands', 'guild', 'mcbind', 'bridge', 'mcsm', 'exchange'];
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
      else if (name === 'exchange' && typeof loadPumpkinExchange === 'function') await loadPumpkinExchange();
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

