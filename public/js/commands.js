'use strict';


  function cmdSceneValue() {
    var checked = document.querySelector('input[name="cmdScene"]:checked');
    return checked ? checked.value : 'group';
  }
  async function loadCmdTargets() {
    try {
      var data = await api('/api/send/targets?scene=' + encodeURIComponent(cmdSceneValue()));
      var targets = data.targets || [];
      var pick = $('cmdTargetPick');
      pick.innerHTML = targets.length
        ? '<option value="">选择常用目标…</option>' + targets.map(function (item) {
            return '<option value="' + esc(item.openid) + '">' +
              esc(item.label || (String(item.openid).slice(0, 10) + '…')) + '</option>';
          }).join('')
        : '<option value="">还没有保存的目标</option>';
      if (!$('cmdTarget').value.trim() && targets.length) $('cmdTarget').value = targets[0].openid;
    } catch (error) {
      $('cmdTargetPick').innerHTML = '<option value="">读取目标失败</option>';
    }
  }
  function appendCmdOutput(text) {
    var box = $('cmdOutput');
    if (box.textContent === '等待执行命令…') box.textContent = '';
    box.textContent += (box.textContent ? '\n\n' : '') + text;
    box.scrollTop = box.scrollHeight;
  }
  async function runCommandConsole() {
    var input = $('cmdInput').value.trim();
    if (!input) { $('cmdInput').focus(); return; }
    var scene = cmdSceneValue();
    var target = $('cmdTarget').value.trim();
    if (scene === 'group' && !target) { showAlert('群聊命令要先填群 OpenID', 'err'); return; }
    var btn = $('cmdRunBtn');
    btn.disabled = true;
    appendCmdOutput('$ ' + input);
    cmdHistory.push(input);
    cmdHistoryIndex = cmdHistory.length;
    try {
      var res = await api('/api/command', {
        method: 'POST',
        body: JSON.stringify({ input: input, scene: scene, targetOpenid: target }),
      });
      appendCmdOutput((res.ok ? '✅ ' : '⚠️ ') + (res.output || res.error || '（无输出）'));
      if (res.hint) appendCmdOutput(res.hint);
    } catch (error) {
      appendCmdOutput('❌ ' + error.message);
    }
    btn.disabled = false;
    $('cmdInput').focus();
  }

  async function loadCommands() {
    try {
      var data = await api('/api/commands');
      $('commandBody').innerHTML = data.commands.map(function (cmd) {
        var aliases = cmd.aliases.length ? cmd.aliases.map(function (a) { return '<span class="tag">' + esc(a) + '</span>'; }).join(' ') : '<span class="tag">—</span>';
        var perm = cmd.adminOnly ? '<span class="tag orange">管理员</span>' : '<span class="tag green">所有人</span>';
        return '<tr><td class="mono"><b>/' + esc(cmd.name) + '</b></td><td>' + aliases + '</td><td>' + esc(cmd.description) + '</td><td>' + perm + '</td><td class="mono">' + cmd.cooldownMs + 'ms</td></tr>';
      }).join('') || '<tr><td colspan="5">暂无命令</td></tr>';
    } catch (error) { showAlert(error.message, 'err'); }
  }

  // ---------- 本地台词（没配 AI 时的接话表） ----------
  var chatRules = [];
  var defaultChatRules = [];
  var crEditingIndex = -1;

  function crResetForm() {
    crEditingIndex = -1;
    $('crForm').reset();
    $('crEnabled').value = '1';
    $('crFormTitle').textContent = '添加台词规则';
    $('crSubmit').textContent = '添加规则';
    $('crCancel').style.display = 'none';
  }

  async function loadChatRules() {
    try {
      var data = await api('/api/settings');
      chatRules = data.settings.chat.rules || [];
      defaultChatRules = data.defaults.chat.rules || [];
      renderChatRules();
    } catch (error) { showAlert(error.message, 'err'); }
  }

  function renderChatRules() {
    $('crCount').textContent = chatRules.length + ' 条';
    $('crBody').innerHTML = chatRules.map(function (rule, index) {
      var preview = rule.replies.join(' / ');
      if (preview.length > 80) preview = preview.slice(0, 80) + '…';
      var ops = '<button class="btn sm" data-cr="up" data-i="' + index + '">↑</button> '
        + '<button class="btn sm" data-cr="down" data-i="' + index + '">↓</button> '
        + '<button class="btn sm" data-cr="edit" data-i="' + index + '">编辑</button> '
        + '<button class="btn sm" data-cr="toggle" data-i="' + index + '">' + (rule.enabled ? '停用' : '启用') + '</button> '
        + '<button class="btn sm danger" data-cr="del" data-i="' + index + '">删除</button>';
      return '<tr>'
        + '<td class="mono">' + (index + 1) + '</td>'
        + '<td><b>' + esc(rule.name) + '</b></td>'
        + '<td class="mono">' + esc(rule.pattern) + '</td>'
        + '<td>' + esc(preview) + '</td>'
        + '<td>' + (rule.enabled ? '<span class="tag green">启用</span>' : '<span class="tag red">停用</span>') + '</td>'
        + '<td>' + ops + '</td></tr>';
    }).join('') || '<tr><td colspan="6">还没有台词规则，用上面的表单添加一条</td></tr>';
  }

  async function saveChatRules(next, message) {
    try {
      var res = await api('/api/settings', { method: 'POST', body: JSON.stringify({ chat: { rules: next } }) });
      chatRules = res.settings.chat.rules || [];
      renderChatRules();
      if (message) showAlert(message);
    } catch (error) { showAlert(error.message, 'err'); }
  }

  $('crCancel').onclick = crResetForm;
  $('crRefresh').onclick = loadChatRules;

  $('crForm').onsubmit = async function (event) {
    event.preventDefault();
    var replies = $('crReplies').value.split(/\r?\n/).map(function (line) { return line.trim(); }).filter(Boolean);
    var rule = {
      name: $('crName').value.trim(),
      pattern: $('crPattern').value.trim(),
      replies: replies,
      enabled: $('crEnabled').value === '1'
    };
    if (!rule.name || !rule.pattern || !replies.length) { showAlert('规则名、触发正则、候选回复都要填', 'err'); return; }
    var editing = crEditingIndex >= 0;
    var next = chatRules.slice();
    if (editing) next[crEditingIndex] = rule; else next.push(rule);
    await saveChatRules(next, editing ? '台词规则已更新' : '台词规则已添加');
    crResetForm();
  };

  $('crBody').onclick = async function (event) {
    var btn = event.target.closest('button[data-cr]');
    if (!btn) return;
    var action = btn.dataset.cr;
    var index = Number(btn.dataset.i);
    if (!Number.isInteger(index) || index < 0 || index >= chatRules.length) return;
    if (action === 'edit') {
      var rule = chatRules[index];
      crEditingIndex = index;
      $('crName').value = rule.name;
      $('crPattern').value = rule.pattern;
      $('crReplies').value = rule.replies.join('\n');
      $('crEnabled').value = rule.enabled ? '1' : '0';
      $('crFormTitle').textContent = '编辑台词规则 #' + (index + 1);
      $('crSubmit').textContent = '保存修改';
      $('crCancel').style.display = '';
      $('crName').focus();
      return;
    }
    var next = chatRules.slice();
    if (action === 'del') {
      if (!await uiConfirm('确定删除台词规则「' + next[index].name + '」吗？')) return;
      next.splice(index, 1);
      saveChatRules(next, '已删除');
      return;
    }
    if (action === 'toggle') {
      next[index] = Object.assign({}, next[index], { enabled: !next[index].enabled });
      saveChatRules(next);
      return;
    }
    var target = index + (action === 'up' ? -1 : 1);
    if (target < 0 || target >= next.length) return;
    var tmp = next[index]; next[index] = next[target]; next[target] = tmp;
    saveChatRules(next);
  };

  $('crResetDefaults').onclick = async function () {
    if (!await uiConfirm('恢复成代码内置的台词表？当前自定义规则会被覆盖。')) return;
    await saveChatRules(defaultChatRules.slice(), '已恢复内置台词');
  };

  // ---------- 自定义命令（/名字 回固定内容） ----------
  var ccRows = {};
  var ccEditingId = 0;

  function ccResetForm() {
    ccEditingId = 0;
    $('ccForm').reset();
    $('ccScope').value = 'all';
    $('ccGroup').style.display = 'none';
    $('ccFormTitle').textContent = '添加自定义命令';
    $('ccSubmit').textContent = '添加命令';
    $('ccCancel').style.display = 'none';
  }

  $('ccScope').onchange = function () {
    $('ccGroup').style.display = this.value === 'group' ? '' : 'none';
  };
  $('ccCancel').onclick = ccResetForm;
  $('ccRefresh').onclick = function () { loadCustomCommands(); };
  $('ccFilter').oninput = function () { loadCustomCommands(); };
  $('ccScopeFilter').onchange = function () { loadCustomCommands(); };
  $('ccForm').onsubmit = async function (event) {
    event.preventDefault();
    var payload = {
      name: $('ccName').value.trim(),
      aliases: $('ccAliases').value,
      reply: $('ccReply').value,
      scope: $('ccScope').value,
      groupOpenid: $('ccGroup').value.trim()
    };
    if (!payload.name || !payload.reply.trim()) { showAlert('命令名和回复内容都要填', 'err'); return; }
    var path = ccEditingId ? '/api/custom-commands/update' : '/api/custom-commands';
    if (ccEditingId) payload.id = ccEditingId;
    try {
      await api(path, { method: 'POST', body: JSON.stringify(payload) });
      showAlert(ccEditingId ? '命令已更新' : '命令已添加');
      ccResetForm();
      loadCustomCommands();
    } catch (error) { showAlert(error.message, 'err'); }
  };

  async function loadCustomCommands() {
    try {
      var params = [];
      var q = $('ccFilter').value.trim();
      var scope = $('ccScopeFilter').value;
      if (q) params.push('keyword=' + encodeURIComponent(q));
      if (scope) params.push('scope=' + encodeURIComponent(scope));
      var data = await api('/api/custom-commands' + (params.length ? '?' + params.join('&') : ''));
      var rows = data.commands || [];
      ccRows = {};
      $('ccCount').textContent = rows.length + ' 条';
      $('ccBody').innerHTML = rows.map(function (row) {
        ccRows[row.id] = row;
        var reply = row.reply.length > 70 ? row.reply.slice(0, 70) + '…' : row.reply;
        var scopeText = row.scope === 'group'
          ? '本群 ' + esc((row.groupOpenid || '').slice(0, 8)) + '…'
          : '全局';
        return '<tr>'
          + '<td class="mono">' + row.id + '</td>'
          + '<td><b>/' + esc(row.name) + '</b>'
          + (row.aliases || []).map(function (alias) { return ' <span class="tag">/' + esc(alias) + '</span>'; }).join('')
          + '</td>'
          + '<td class="kw-reply">' + esc(reply).replace(/\n/g, '<br>') + '</td>'
          + '<td>' + scopeText + '</td>'
          + '<td class="mono">' + row.hitCount + '</td>'
          + '<td>' + (row.enabled ? '<span class="tag green">启用</span>' : '<span class="tag red">停用</span>') + '</td>'
          + '<td class="kw-ops">'
          + '<button class="btn sm" data-cc-edit="' + row.id + '">编辑</button> '
          + '<button class="btn sm" data-cc-toggle="' + row.id + '" data-on="' + (row.enabled ? '1' : '0') + '">' + (row.enabled ? '停用' : '启用') + '</button> '
          + '<button class="btn sm danger" data-cc-del="' + row.id + '">删除</button>'
          + '</td></tr>';
      }).join('') || '<tr><td colspan="7">还没有自定义命令，用上面的表单添加一条</td></tr>';

      document.querySelectorAll('[data-cc-edit]').forEach(function (btn) {
        btn.onclick = function () {
          var row = ccRows[btn.dataset.ccEdit];
          if (!row) return;
          ccEditingId = row.id;
          $('ccName').value = row.name;
          $('ccAliases').value = (row.aliases || []).join(', ');
          $('ccReply').value = row.reply;
          $('ccScope').value = row.scope;
          $('ccGroup').value = row.groupOpenid || '';
          $('ccGroup').style.display = row.scope === 'group' ? '' : 'none';
          $('ccFormTitle').textContent = '编辑命令 /' + row.name;
          $('ccSubmit').textContent = '保存修改';
          $('ccCancel').style.display = '';
          $('ccName').focus();
        };
      });
      document.querySelectorAll('[data-cc-toggle]').forEach(function (btn) {
        btn.onclick = function () {
          api('/api/custom-commands/toggle', {
            method: 'POST',
            body: JSON.stringify({ id: Number(btn.dataset.ccToggle), enabled: btn.dataset.on !== '1' })
          }).then(loadCustomCommands).catch(function (error) { showAlert(error.message, 'err'); });
        };
      });
      document.querySelectorAll('[data-cc-del]').forEach(function (btn) {
        btn.onclick = async function () {
          var id = btn.dataset.ccDel;
          if (!await uiConfirm('确定删除命令 #' + id + ' 吗？')) return;
          api('/api/custom-commands/delete', { method: 'POST', body: JSON.stringify({ id: Number(id) }) })
            .then(function () { showAlert('已删除'); loadCustomCommands(); })
            .catch(function (error) { showAlert(error.message, 'err'); });
        };
      });
    } catch (error) { showAlert(error.message, 'err'); }
  }

  async function loadData() {
    try {
      var data = await api('/api/data');
      $('checkinBody').innerHTML = data.checkins.map(function (item, index) {
        return '<tr><td>' + (index + 1) + '</td><td>' + esc(item.name) + '</td><td class="mono"><b>' + item.points + '</b></td><td class="mono">' + item.streak + '</td><td class="mono">' + item.total + '</td><td class="mono">' + esc(item.last) + '</td></tr>';
      }).join('') || '<tr><td colspan="6">还没有人签到</td></tr>';

      $('countdownBody').innerHTML = data.countdowns.map(function (item) {
        var days = item.days;
        var tag = days == null ? '<span class="tag red">无效日期</span>'
          : days < 0 ? '<span class="tag red">已过期</span>'
          : '<span class="tag green">' + days + ' 天</span>';
        return '<tr><td class="mono">' + esc(item.id) + '</td><td>' + esc(item.name) + '</td><td class="mono">' + esc(item.target) + '</td><td>' + tag + '</td><td class="mono">' + esc(item.owner) + '</td><td><button class="btn sm danger" data-del-cd="' + esc(item.id) + '">删除</button></td></tr>';
      }).join('') || '<tr><td colspan="6">还没有倒计时</td></tr>';

      document.querySelectorAll('[data-del-cd]').forEach(function (btn) {
        btn.onclick = async function () {
          var id = btn.dataset.delCd;
          if (!await uiConfirm('确定删除倒计时 ' + id + ' 吗？')) return;
          api('/api/data/countdown/delete', { method: 'POST', body: JSON.stringify({ id: id }) })
            .then(function () { showAlert('已删除'); loadData(); })
            .catch(function (error) { showAlert(error.message, 'err'); });
        };
      });
    } catch (error) { showAlert(error.message, 'err'); }
  }

  // ---- MC 绑定页：角色绑定 / 玩家信息（登录上报）/ 绑定名额：筛选 + 列排序 + 分页（10~1000 条/页） ----
  var mcState = {
    bind: tblReadPref('mcBind', { size: 20, sort: 'boundAt', dir: 'desc' }),
    player: tblReadPref('mcPlayer', { size: 20, sort: 'lastSeen', dir: 'desc' }),
    quota: tblReadPref('mcQuota', { size: 20, sort: 'memberName', dir: 'asc' })
  };
  var mcRaw = { bindings: [], players: [], quotas: [], playerError: '', quotaError: '' };

  function mcQuery() {
    return ($('mcFilter') ? $('mcFilter').value : '').trim().toLowerCase();
  }
  function mcHas(q, item, fields) {
    return fields.some(function (key) {
      return String(item[key] == null ? '' : item[key]).toLowerCase().indexOf(q) >= 0;
    });
  }
  function mcPlatformTag(platform) {
    return platform === 'java'
      ? '<span class="tag green">Java</span>'
      : '<span class="tag orange">基岩</span>';
  }
  function mcWireSize(selectId, prefKey, st) {
    var el = $(selectId);
    if (!el) return;
    el.innerHTML = tblSizeHtml(st.size);
    if (el._mcWired) return;
    el._mcWired = true;
    el.onchange = function () {
      tblSetSize(prefKey, st, el.value);
      mcRenderAll();
    };
  }
  function mcWireTable() {
    mcWireSize('mcBindSize', 'mcBind', mcState.bind);
    mcWireSize('mcPlayerSize', 'mcPlayer', mcState.player);
    mcWireSize('mcQuotaSize', 'mcQuota', mcState.quota);
    tblWireSort($('mcBindTable'), 'mcBind', mcState.bind, mcRenderBind);
    tblWireSort($('mcPlayerTable'), 'mcPlayer', mcState.player, mcRenderPlayer);
    tblWireSort($('mcQuotaTable'), 'mcQuota', mcState.quota, mcRenderQuota);
    tblWirePager('mcBind', mcState.bind, mcRenderBind);
    tblWirePager('mcPlayer', mcState.player, mcRenderPlayer);
    tblWirePager('mcQuota', mcState.quota, mcRenderQuota);
    var filter = $('mcFilter');
    if (filter && !filter._mcWired) {
      filter._mcWired = true;
      filter.oninput = function () {
        mcState.bind.page = 1;
        mcState.player.page = 1;
        mcState.quota.page = 1;
        mcRenderAll();
      };
    }
  }

  function mcRenderBind() {
    var body = $('mcBindingBody');
    if (!body) return;
    var q = mcQuery();
    var rows = mcRaw.bindings.filter(function (item) {
      return !q || mcHas(q, item, ['memberName', 'playerName', 'boundBy', 'uuid', 'platform']);
    });
    var view = tblSlice(tblSortRows(rows, mcState.bind), mcState.bind);
    body.innerHTML = view.rows.map(function (item) {
      return '<tr><td class="mono">' + item.id + '</td><td>' + esc(item.memberName || '未命名群友') +
        '</td><td>' + mcPlatformTag(item.platform) + '</td><td>' + esc(item.playerName) +
        '</td><td class="mono">' + esc(item.uuid || '—') + '</td><td>' + esc(item.boundBy || '—') +
        '</td><td class="mono">' + esc(item.boundAt) +
        '</td><td><button class="btn sm danger" data-del-mc="' + item.id + '">解绑</button></td></tr>';
    }).join('') || '<tr><td colspan="8">' + (q ? '没有匹配的绑定' : '暂无绑定') + '</td></tr>';

    body.querySelectorAll('[data-del-mc]').forEach(function (btn) {
      btn.onclick = async function () {
        if (!await uiConfirm('确定解绑 #' + btn.dataset.delMc + ' 吗？')) return;
        api('/api/mc/binding/delete', { method: 'POST', body: JSON.stringify({ id: Number(btn.dataset.delMc) }) })
          .then(function () { showAlert('已解绑'); loadMcBind(); })
          .catch(function (error) { showAlert(error.message, 'err'); });
      };
    });
    tblPaintSort($('mcBindTable'), mcState.bind);
    tblPaintPager('mcBind', view);
  }

  function mcRenderPlayer() {
    var body = $('mcPlayerBody');
    if (!body) return;
    if (mcRaw.playerError) {
      body.innerHTML = '<tr><td colspan="8">玩家信息加载失败：' + esc(mcRaw.playerError) + '</td></tr>';
      tblPaintSort($('mcPlayerTable'), mcState.player);
      tblPaintPager('mcPlayer', { page: 1, pages: 1, total: 0, start: 0, rows: [] });
      return;
    }
    var q = mcQuery();
    var rows = mcRaw.players.filter(function (item) {
      return !q || mcHas(q, item, ['playerName', 'uuid', 'memberName', 'lastServer', 'lastIp']);
    });
    var view = tblSlice(tblSortRows(rows, mcState.player), mcState.player);
    body.innerHTML = view.rows.map(function (item) {
      var owner = item.qqOpenid ? esc(item.memberName || item.qqOpenid) : '—';
      return '<tr><td>' + esc(item.playerName) + '</td><td>' + mcPlatformTag(item.platform) + '</td><td class="mono">' +
        esc(item.uuid || '—') + '</td><td class="mono">' + esc(item.lastIp || '—') + '</td><td>' +
        esc(item.lastServer || '—') + '</td><td class="mono">' + (item.loginCount || 0) + '</td><td class="mono">' +
        esc(item.lastSeen || '—') + '</td><td>' + owner + '</td></tr>';
    }).join('') || '<tr><td colspan="8">' + (q ? '没有匹配的玩家' : '暂无玩家登录记录（等 MCQQBotBridge 插件上报）') + '</td></tr>';
    tblPaintSort($('mcPlayerTable'), mcState.player);
    tblPaintPager('mcPlayer', view);
  }

  function mcRenderQuota() {
    var body = $('mcQuotaBody');
    if (!body) return;
    if (mcRaw.quotaError) {
      body.innerHTML = '<tr><td colspan="4">名额配置加载失败：' + esc(mcRaw.quotaError) + '</td></tr>';
      tblPaintSort($('mcQuotaTable'), mcState.quota);
      tblPaintPager('mcQuota', { page: 1, pages: 1, total: 0, start: 0, rows: [] });
      return;
    }
    var q = mcQuery();
    var rows = mcRaw.quotas.filter(function (item) {
      return !q || mcHas(q, item, ['memberName', 'note']);
    });
    var view = tblSlice(tblSortRows(rows, mcState.quota), mcState.quota);
    body.innerHTML = view.rows.map(function (item) {
      return '<tr><td>' + esc(item.memberName || '未命名群友') + '</td><td class="mono">' + item.javaLimit +
        '</td><td class="mono">' + item.bedrockLimit + '</td><td>' + esc(item.note || '—') + '</td></tr>';
    }).join('') || '<tr><td colspan="4">' + (q ? '没有匹配的名额配置' : '暂无单独配置（使用全局默认）') + '</td></tr>';
    tblPaintSort($('mcQuotaTable'), mcState.quota);
    tblPaintPager('mcQuota', view);
  }

  function mcRenderAll() {
    mcRenderBind();
    mcRenderPlayer();
    mcRenderQuota();
  }

  async function loadMcBind() {
    try {
      mcWireTable();
      var results = await Promise.all([
        api('/api/mc/bindings?limit=1000').catch(function (error) { return { __error: error.message }; }),
        api('/api/mc/players?limit=1000').catch(function (error) { return { __error: error.message }; }),
        api('/api/mc/quota?limit=1000').catch(function (error) { return { __error: error.message }; }),
      ]);
      if (results[0].__error) { showAlert(results[0].__error, 'err'); return; }
      mcRaw.bindings = results[0].bindings || [];
      mcRaw.playerError = results[1].__error || '';
      mcRaw.players = results[1].players || [];
      mcRaw.quotaError = results[2].__error || '';
      mcRaw.quotas = results[2].quotas || [];
      mcRenderAll();
    } catch (error) { showAlert(error.message, 'err'); }
  }

