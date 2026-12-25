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
    document.querySelectorAll('#svTabs .gwar-tab').forEach(function (btn) {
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
      : name === 'bridge' ? 'EasyBot 插件连本机 /bridge，保存后立即重连'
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
      else if (name === 'players') await svLoadPlayers();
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
      ? '在线来自 EasyBot PLAYER_LIST 实时查询'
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
        // Plan 未连上时，在线玩家仍用 EasyBot 的实时名单
        $('svOnline').textContent = svNum(bridge.onlineCount) + ' 人';
        $('svOnlineHint').textContent = '群服互通实时（EasyBot PLAYER_LIST）';
        var onlyBridge = [];
        (bridge.servers || []).forEach(function (srv) {
          if (!srv.connected) return;
          (srv.players || []).forEach(function (p) {
            onlyBridge.push({ name: p.name, serverId: srv.id, serverName: srv.name, platform: p.bedrock ? 'bedrock' : 'java', seconds: null, ping: null });
          });
        });
        $('svOnlineBody').innerHTML = svOnlineRowsHtml(onlyBridge);
        $('svOnlineSource').textContent = '来自 EasyBot 实时查询';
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
      $('svOnlineHint').textContent = '群服互通实时（EasyBot PLAYER_LIST）· ' +
        (bridge.connected + ' / ' + bridge.total + ' 台插件已连接') +
        ' · Plan 采样在线 ' + svNum(data.planOnlineCount) + ' 人';
      $('svOnlineSource').textContent = '来自 EasyBot 实时查询';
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

  async function svLoadPlayers() {
    var offset = (svState.playerPage - 1) * svState.size;
    var data = await api('/api/server/players?limit=' + svState.size + '&offset=' + offset);
    if (!data.available) {
      $('svPlayerBody').innerHTML = '<tr><td colspan="6">' + svUnavailable(data.reason) + '</td></tr>';
      return;
    }
    var rows = data.rows || [];
    var onlineNames = {};
    (data.onlineNames || []).forEach(function (name) { onlineNames[name] = true; });
    $('svPlayerBody').innerHTML = rows.length ? rows.map(function (row, index) {
      return '<tr><td>' + (offset + index + 1) + '</td><td>' + esc(row.name) + '</td><td>' +
        (row.platform === 'bedrock' ? '基岩' : 'Java') + '</td><td>' + svWhen(row.lastSeen) + '</td><td>' +
        svDuration(row.totalSeconds) + '</td><td>' + ((row.online || onlineNames[row.name]) ? '<b style="color:var(--accent)">在线</b>' : '—') + '</td></tr>';
    }).join('') : '<tr><td colspan="6">还没有玩家记录</td></tr>';
    $('svPlayerPage').textContent = '第 ' + svState.playerPage + ' / ' + svPages(data.total) + ' 页 · 共 ' + svNum(data.total) + ' 人 · 在线 ' + svNum(data.onlineCount);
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

  // ---- 群服互通（自研 EasyBot 替代）----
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
  function mcField(label, name, value, type) {
    return '<div class="field"><label>' + label + '</label><input type="' + (type || 'text') +
      '" data-mc-field="' + name + '" value="' + esc(value === null || value === undefined ? '' : String(value)) + '"></div>';
  }
  function mcCheck(label, name, checked) {
    return '<label><input type="checkbox" data-mc-field="' + name + '"' + (checked ? ' checked' : '') + '> ' + label + '</label>';
  }
  function mcBridgeRender() {
    var list = $('mcBridgeList');
    if (!mcBridgeState.servers.length) {
      list.innerHTML = '<div class="card"><div class="hint">还没有配置服务器。点「＋ 添加服务器」，填好 token、选对应 QQ 群，再点「保存全部」。</div></div>';
      return;
    }
    list.innerHTML = mcBridgeState.servers.map(function (srv, idx) {
      var status = srv.connected ? '<span class="tag green">插件在线</span>' : '<span class="tag orange">未连接</span>';
      var runtime = srv.connected
        ? '<span class="hint">插件 ' + esc(srv.pluginVersion || '?') + ' · 在线玩家 ' + ((srv.players || []).length) +
          ((srv.players && srv.players.length) ? '（' + esc(srv.players.join('、')) + '）' : '') + '</span>'
        : '<span class="hint">等待插件连接：把下面的 token 填进插件 config.yml</span>';
      return '<div class="card mcb-card" data-mc-idx="' + idx + '">' +
        '<div class="mcb-head"><h3 style="margin:0">' + esc(srv.name || srv.id || '新服务器') + ' ' + status + '</h3>' + runtime + '</div>' +
        '<div class="mcb-grid">' +
          mcField('标识（英文/数字）', 'id', srv.id) +
          mcField('显示名称', 'name', srv.name) +
          mcField('Token（填插件 service.token）', 'token', srv.token) +
          '<div class="field"><label>对应 QQ 群</label><select data-mc-field="groupOpenid">' + mcGroupOptions(srv.groupOpenid || '') + '</select></div>' +
          '<div class="field"><label>绑定平台（可多选；Java 基岩互通服两个都勾）</label><div class="mcb-plats">' +
            ['java', 'bedrock'].map(function (p) {
              var on = (srv.platforms && srv.platforms.length ? srv.platforms : ['java']).indexOf(p) >= 0;
              return '<label><input type="checkbox" data-mc-plat="' + p + '"' + (on ? ' checked' : '') + '> ' +
                (p === 'java' ? 'Java' : '基岩') + '</label>';
            }).join('') +
          '</div></div>' +
          mcField('验证码有效期（分钟）', 'bindMinutes', srv.bindMinutes || 5, 'number') +
          mcField('QQ→游戏 转发间隔（秒，0=不限）', 'qqCooldownSec', srv.qqCooldownSec || 0, 'number') +
          mcField('群里绑定关键词（默认 绑定）', 'bindKeyword', srv.bindKeyword || '绑定') +
        '</div>' +
        '<div class="mcb-checks">' +
          mcCheck('启用这台服务器', 'enabled', srv.enabled !== false) +
          mcCheck('游戏聊天 → QQ', 'relayGameToQQ', srv.relayGameToQQ !== false) +
          mcCheck('QQ 聊天 → 游戏', 'relayQQToGame', srv.relayQQToGame !== false) +
          mcCheck('进退服播报', 'relayJoinLeave', srv.relayJoinLeave !== false) +
          mcCheck('死亡播报', 'relayDeath', srv.relayDeath !== false) +
          mcCheck('允许游戏内绑定', 'allowBind', srv.allowBind !== false) +
          mcCheck('强制绑定（未绑定踢出）', 'forceBind', srv.forceBind === true) +
        '</div>' +
        '<div class="field mcb-kick"><label>强制绑定踢出提示</label><input data-mc-field="bindKickMessage" value="' + esc(srv.bindKickMessage || '') + '"></div>' +
        '<div class="mcb-grid mcb-tpl" style="margin-top:10px">' +
          mcField('游戏→QQ 模板（{server} {player} {message}）', 'relayGameFormat', srv.relayGameFormat || '') +
          mcField('QQ→游戏 模板（{server} {name} {content}）', 'relayQQFormat', srv.relayQQFormat || '') +
          mcField('进服播报模板（{server} {player}）', 'joinFormat', srv.joinFormat || '') +
          mcField('退服播报模板（{server} {player}）', 'leaveFormat', srv.leaveFormat || '') +
          mcField('死亡播报模板（{server} {player} {killer} {message}）', 'deathFormat', srv.deathFormat || '') +
          mcField('绑定成功回复模板（{server} {player} {member} {platform} {uuidNote}）', 'bindSuccessReply', srv.bindSuccessReply || '') +
        '</div>' +
        '<div class="mcb-grid" style="margin-top:10px">' +
          mcField('QQ→游戏 屏蔽词（逗号分隔）', 'qqBlockWords', (srv.qqBlockWords || []).join(', ')) +
          mcField('游戏→QQ 屏蔽词（逗号分隔）', 'gameBlockWords', (srv.gameBlockWords || []).join(', ')) +
        '</div>' +
        '<div class="hint" style="margin-top:4px">模板留空 = 用默认；占位符不认识的会原样保留。屏蔽词不分大小写，命中任意一个就不转（QQ→游戏看群消息，游戏→QQ看聊天和死亡播报）。</div>' +
        '<div class="act-toolbar" style="border:0;padding:0;margin:10px 0 0">' +
          '<button class="btn sm mc-test" data-idx="' + idx + '">发测试消息到游戏</button>' +
          '<button class="btn sm danger mc-del" data-idx="' + idx + '">删除这台</button>' +
          '<span class="hint grow">待绑定验证码：' + (srv.pendingBinds || 0) + '</span>' +
        '</div></div>';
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
      // 绑定平台多选：至少留一个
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
      return;
    }
    var field = target.getAttribute('data-mc-field');
    if (!field) return;
    if (target.type === 'checkbox') srv[field] = target.checked;
    else if (field === 'bindMinutes') srv[field] = Number(target.value) || 5;
    else if (field === 'qqCooldownSec') srv[field] = Number(target.value) || 0;
    else if (field === 'qqBlockWords' || field === 'gameBlockWords') srv[field] = target.value;
    else srv[field] = target.value;
    $('mcBridgeHint').textContent = '有改动，点「保存全部」生效';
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
        bindKeyword: s.bindKeyword || '绑定'
      };
    });
  }
  async function svLoadBridge() {
    $('mcBridgeUrl').textContent = (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/bridge';
    var state = await api('/api/mcbridge/state');
    var groupsData = await api('/api/groups');
    mcBridgeState.groups = groupsData.groups || [];
    mcBridgeState.servers = (state.servers || []).map(function (srv) { return Object.assign({}, srv); });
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
  $('mcBridgeList').addEventListener('click', async function (e) {
    var btn = e.target.closest ? e.target.closest('button') : null;
    if (!btn) return;
    var idx = Number(btn.getAttribute('data-idx'));
    var srv = mcBridgeState.servers[idx];
    if (!srv) return;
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
      allowBind: true, forceBind: false, bindKickMessage: '请先在 QQ 群绑定账号后再进服：游戏内输入 /easybot bind',
      bindMinutes: 5, platforms: ['java'], enabled: true, relayGameFormat: '', relayQQFormat: '',
      joinFormat: '', leaveFormat: '', deathFormat: '', bindSuccessReply: '',
      qqBlockWords: [], gameBlockWords: [], qqCooldownSec: 0, bindKeyword: '绑定',
      connected: false, players: [], pendingBinds: 0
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

  document.querySelectorAll('#svTabs .gwar-tab').forEach(function (btn) {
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
  $('svGoGroups').onclick = function () { svSwitchTab('groups'); };
  $('svGoCommands').onclick = function () { svSwitchTab('commands'); };
  $('svPlayerPrev').onclick = function () { if (svState.playerPage > 1) { svState.playerPage -= 1; svLoadPlayers(); } };
  $('svPlayerNext').onclick = function () { svState.playerPage += 1; svLoadPlayers(); };
  $('svPlayerSearch').onclick = async function () {
    var keyword = $('svPlayerQuery').value.trim();
    if (!keyword) { showAlert('先填游戏 ID / 昵称', 'err'); return; }
    try {
      var data = await api('/api/server/player?keyword=' + encodeURIComponent(keyword));
      var p = data.profile;
      $('svProfile').innerHTML = !p ? '<div class="hint">没找到这个人</div>'
        : '<h3>' + esc(p.name) + (p.platform === 'bedrock' ? ' ·基岩' : '') + '</h3>' +
          '<div class="hint">南瓜币 ' + esc(String(p.balance)) + ' · 排名 ' + svNum(p.balanceRank) +
          ' · 累计 ' + svDuration(p.totalSeconds) + ' · ' + svNum(p.sessions) + ' 次登录' +
          ' · 击杀 ' + svNum(p.mobKills + p.pvpKills) + ' · 阵亡 ' + svNum(p.deaths) + '</div>';
    } catch (error) { showAlert(error.message, 'err'); }
  };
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

