'use strict';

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

