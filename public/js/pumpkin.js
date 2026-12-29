'use strict';

  // ---- 服务器 · 兑换南瓜币：选群绑定玩家榜 + 紧凑配置 + 双分页 + 推送 ----
  var peState = {
    groups: [],
    boardPage: 1,
    boardSize: 20,
    boardTotal: 0,
    boardReady: 0,
    page: 1,
    size: 20,
    total: 0,
  };

  function pe$(id) { return document.getElementById(id); }
  function peEsc(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
    });
  }
  function peSetVal(id, value) { var el = pe$(id); if (el) el.value = value == null ? '' : String(value); }
  function peText(id, text) { var el = pe$(id); if (el) el.textContent = text; }

  function pePickedPushGroups() {
    var box = pe$('pePushGroups');
    return box ? Array.prototype.slice.call(box.querySelectorAll('input[type="checkbox"]:checked'))
      .map(function (input) { return input.value; }) : [];
  }

  function peUpdatePushHint() {
    var count = pePickedPushGroups().length;
    peText('pePushHint', count ? '已选 ' + count + ' 个群' : '未勾选 = 不推送');
  }

  function peRenderGroupOptions(selected) {
    var sel = pe$('peGroup');
    if (!sel) return;
    var groups = peState.groups || [];
    var known = new Set(groups.map(function (g) { return g.groupOpenid; }));
    var html = '<option value="">全部群（总积分榜）</option>';
    groups.forEach(function (g) {
      var id = g.groupOpenid;
      var label = g.displayName || g.name || ('群 ' + id.slice(-6));
      html += '<option value="' + peEsc(id) + '">' + peEsc(label) + '</option>';
    });
    if (selected && !known.has(selected)) {
      html += '<option value="' + peEsc(selected) + '">未知群 ' + peEsc(selected.slice(-6)) + '</option>';
    }
    sel.innerHTML = html;
    sel.value = selected || '';
    if (sel.value !== (selected || '')) sel.value = '';
  }

  function peRenderPushGroups(picked) {
    var box = pe$('pePushGroups');
    if (!box) return;
    var selected = new Set(picked || []);
    var known = new Set((peState.groups || []).map(function (g) { return g.groupOpenid; }));
    var extra = Array.from(selected).filter(function (id) { return !known.has(id); })
      .map(function (id) { return { groupOpenid: id, displayName: '未知群 ' + id.slice(-6) }; });
    var list = (peState.groups || []).concat(extra);
    if (!list.length) {
      box.innerHTML = '<span class="hint">还没见到任何群，去「消息记录 / 群目录」刷新一下再选</span>';
    } else {
      box.innerHTML = list.map(function (group) {
        var id = group.groupOpenid;
        var label = group.displayName || group.name || ('群 ' + id.slice(-6));
        return '<label title="' + peEsc(id) + '"><input type="checkbox" value="' + peEsc(id) + '"' +
          (selected.has(id) ? ' checked' : '') + '> ' + peEsc(label) + '</label>';
      }).join('');
    }
    peUpdatePushHint();
  }

  function peRenderConfig(data) {
    var c = data.config || {};
    var servers = data.servers || [];
    peRenderGroupOptions(c.groupId || '');
    peSetVal('pePushEnabled', c.pushEnabled === false ? '0' : '1');
    peRenderPushGroups(c.pushGroups || []);
    peSetVal('peEnabled', c.enabled ? '1' : '0');
    peSetVal('peRate', c.rate == null ? 2 : c.rate);
    peSetVal('peMinPoints', c.minPoints == null ? 1 : c.minPoints);
    peSetVal('peDailyEnabled', c.dailyEnabled ? '1' : '0');
    peSetVal('peDailyTime', c.dailyTime || '20:00');
    peSetVal('peIntervalEnabled', c.intervalEnabled ? '1' : '0');
    peSetVal('peIntervalMin', c.intervalMin == null ? 60 : c.intervalMin);
    var sel = pe$('peServer');
    if (sel) {
      var html = '<option value="">自动选第一台在线服</option>';
      servers.forEach(function (s) {
        html += '<option value="' + peEsc(s.id) + '">' + peEsc(s.name || s.id)
          + (s.connected ? '（在线）' : '（离线）') + '</option>';
      });
      sel.innerHTML = html;
      sel.value = c.serverId || '';
      if (sel.value !== (c.serverId || '')) sel.value = '';
    }
    var online = servers.filter(function (s) { return s.connected; }).length;
    peText('peHint', '总积分（签到 / 钓鱼 / 游戏 / 活动全部累加，含群聊与私聊账户）按 1 积分 = '
      + (c.rate || 2) + ' 南瓜币兑换 · 通过 MCQQBotBridge 执行 eco give'
      + (servers.length ? ' · 在线服务器 ' + online + '/' + servers.length : ' · 暂无桥接服务器'));
    if (c.lastAt) peText('peSaveHint', '上次执行 ' + c.lastAt + '：' + (c.lastSummary || ''));
    peSetVal('peBoardSize', String(peState.boardSize));
    peSetVal('peSize', String(peState.size));
  }

  function pePlatformLabel(platform) {
    if (platform === 'java') return 'Java';
    if (platform === 'bedrock') return '基岩';
    return platform || '';
  }

  function peRenderBoard(rows, config, total, ready) {
    var body = pe$('peBoardBody');
    if (!body) return;
    var rate = (config && config.rate) || 2;
    var grouped = Boolean(config && config.groupId);
    if (!rows || !rows.length) {
      body.innerHTML = '<tr><td colspan="7">' + (grouped ? '该群还没有角色绑定的玩家' : '还没有总积分数据') + '</td></tr>';
      peText('peBoardHint', (grouped ? '群内绑定 0 人' : '总积分 0 人') + ' · 比例 1:' + rate);
    } else {
      peText('peBoardHint', (grouped ? '群内绑定玩家 ' : '总积分玩家 ') + total + ' 人 · 可兑换 ' + ready + ' 人 · 比例 1:' + rate + ' · 单人兑换后 @ 通知');
      body.innerHTML = rows.map(function (r) {
        var status = r.canExchange
          ? '<span style="color: var(--accent)">可兑换</span>'
          : '<span class="hint">' + peEsc(r.reason) + '</span>';
        var platform = pePlatformLabel(r.platform);
        var bound = r.playerName
          ? peEsc(r.playerName) + (platform ? ' <span class="hint">' + peEsc(platform) + '</span>' : '')
          : '—';
        var action = r.canExchange
          ? '<button class="btn sm primary pe-one-btn" type="button" data-openid="' + peEsc(r.openid) + '"'
            + ' data-name="' + peEsc(r.name || '') + '" data-points="' + peEsc(r.points) + '"'
            + ' data-coins="' + peEsc(r.coins) + '" data-player="' + peEsc(r.playerName) + '">兑换</button>'
          : '<span class="hint">—</span>';
        return '<tr>'
          + '<td>' + peEsc(r.rank) + '</td>'
          + '<td>' + peEsc(r.name || r.openid || r.key) + '</td>'
          + '<td class="mono">' + peEsc(r.points) + '</td>'
          + '<td class="mono">' + peEsc(r.coins) + '</td>'
          + '<td class="mono">' + bound + '</td>'
          + '<td>' + status + '</td>'
          + '<td>' + action + '</td>'
          + '</tr>';
      }).join('');
    }
    var pages = Math.max(1, Math.ceil((total || 0) / peState.boardSize));
    peText('peBoardPageHint', peState.boardPage + ' / ' + pages);
  }

  function peRenderRecords(rows) {
    var body = pe$('peRecordsBody');
    if (!body) return;
    if (!rows || !rows.length) {
      body.innerHTML = '<tr><td colspan="9">还没有兑换记录</td></tr>';
      return;
    }
    var modeName = { manual: '手动', daily: '每日定时', interval: '周期定时', single: '单人兑换' };
    body.innerHTML = rows.map(function (r) {
      var status = r.status === 'success'
        ? '<span style="color: var(--accent)">成功</span>'
        : '<span style="color: var(--red)">失败</span>';
      return '<tr>'
        + '<td class="mono">' + peEsc(r.createdAt) + '</td>'
        + '<td>' + peEsc(r.name || r.key) + '</td>'
        + '<td class="mono">' + peEsc(r.playerName) + '</td>'
        + '<td class="mono">' + peEsc(r.serverId) + '</td>'
        + '<td class="mono">' + peEsc(r.points) + '</td>'
        + '<td class="mono">' + peEsc(r.coins) + '</td>'
        + '<td>' + peEsc(modeName[r.mode] || r.mode) + '</td>'
        + '<td>' + status + '</td>'
        + '<td class="hint" title="' + peEsc(r.detail) + '">' + peEsc(String(r.detail || '').slice(0, 60)) + '</td>'
        + '</tr>';
    }).join('');
  }

  async function peLoadGroups() {
    try {
      var groupData = await api('/api/groups');
      peState.groups = groupData.groups || [];
    } catch (error) { /* 群列表拉取失败时保留已有勾选 */ }
  }

  async function loadPumpkinExchange() {
    try {
      if (!peState.groups.length) await peLoadGroups();
      var params = new URLSearchParams({
        boardLimit: String(peState.boardSize),
        boardOffset: String((peState.boardPage - 1) * peState.boardSize),
        limit: String(peState.size),
        offset: String((peState.page - 1) * peState.size),
      });
      var data = await api('/api/pumpkin/overview?' + params.toString());
      peState.boardTotal = Number(data.boardTotal) || 0;
      peState.boardReady = Number(data.boardReady) || 0;
      peState.total = Number(data.total) || 0;
      peRenderConfig(data);
      peRenderBoard(data.board, data.config, peState.boardTotal, peState.boardReady);
      peRenderRecords(data.records);
      peRenderAudit(data.audit);
      peText('peRecordsHint', '共 ' + peState.total + ' 条记录');
      peText('pePageHint', peState.page + ' / ' + Math.max(1, Math.ceil(peState.total / peState.size)));
    } catch (error) {
      peText('peHint', '加载失败：' + error.message);
      showAlert('加载兑换南瓜币配置失败：' + error.message, 'err');
    }
  }

  function peRenderAudit(audit) {
    var rows = (audit && audit.rows) || [];
    var totals = (audit && audit.totals) || {};
    var gap = Number(audit && audit.totalGap) || 0;
    peText('peAuditHint', gap > 0 ? ('发现 ' + rows.length + ' 个账户漏算 ' + gap + ' 分，建议补回') : '全部积分账户自洽，无漏算');
    peText('peAuditTotals', '全库当前积分 ' + (totals.points || 0) + ' · 已花 ' + (totals.spentPoints || 0) +
      ' · 累计获得 ' + (totals.earnedPoints || 0) + ' · 钓鱼累计 ' + (totals.fishPoints || 0));
    var details = pe$('peAuditDetails');
    var body = pe$('peAuditBody');
    if (details) details.hidden = rows.length === 0;
    if (body) {
      body.innerHTML = rows.map(function (row) {
        return '<tr><td class="mono">' + peEsc(row.key) + '</td><td>' + peEsc(row.name) +
          '</td><td class="mono">' + peEsc(row.points) + '</td><td class="mono">' + peEsc(row.spentPoints) +
          '</td><td class="mono">' + peEsc(row.fishPoints) + '</td><td class="mono" style="color:var(--orange)">+' +
          peEsc(row.gap) + '</td></tr>';
      }).join('');
    }
    var repairBtn = pe$('peRepairBtn');
    if (repairBtn) repairBtn.disabled = gap <= 0;
  }

  async function peRunAudit() {
    try {
      var data = await api('/api/pumpkin/audit');
      peRenderAudit(data.audit);
      return data.audit;
    } catch (error) {
      peText('peAuditHint', '自检失败：' + error.message);
      return null;
    }
  }

  function peCollectConfig() {
    return {
      groupId: pe$('peGroup') ? pe$('peGroup').value : '',
      enabled: pe$('peEnabled') ? pe$('peEnabled').value === '1' : true,
      rate: Number(pe$('peRate') ? pe$('peRate').value : 2),
      serverId: pe$('peServer') ? pe$('peServer').value : '',
      minPoints: Number(pe$('peMinPoints') ? pe$('peMinPoints').value : 1),
      dailyEnabled: pe$('peDailyEnabled') ? pe$('peDailyEnabled').value === '1' : false,
      dailyTime: pe$('peDailyTime') ? pe$('peDailyTime').value : '20:00',
      intervalEnabled: pe$('peIntervalEnabled') ? pe$('peIntervalEnabled').value === '1' : false,
      intervalMin: Number(pe$('peIntervalMin') ? pe$('peIntervalMin').value : 60),
      pushEnabled: pe$('pePushEnabled') ? pe$('pePushEnabled').value === '1' : true,
      pushGroups: Array.from(new Set(pePickedPushGroups())),
    };
  }

  var pePushBox = pe$('pePushGroups');
  if (pePushBox) pePushBox.onchange = peUpdatePushHint;
  var pePushAll = pe$('pePushAll');
  if (pePushAll) pePushAll.onclick = function () {
    var box = pe$('pePushGroups');
    if (box) box.querySelectorAll('input[type="checkbox"]').forEach(function (input) { input.checked = true; });
    peUpdatePushHint();
  };
  var pePushNone = pe$('pePushNone');
  if (pePushNone) pePushNone.onclick = function () {
    var box = pe$('pePushGroups');
    if (box) box.querySelectorAll('input[type="checkbox"]').forEach(function (input) { input.checked = false; });
    peUpdatePushHint();
  };

  var peGroupSel = pe$('peGroup');
  if (peGroupSel) peGroupSel.onchange = async function () {
    try {
      peText('peSaveHint', '正在切换群…');
      await api('/api/pumpkin/settings', { method: 'POST', body: JSON.stringify({ groupId: peGroupSel.value || '' }) });
      peState.boardPage = 1;
      peText('peSaveHint', '已切换群并保存');
      await loadPumpkinExchange();
    } catch (error) {
      peText('peSaveHint', '切换群失败：' + error.message);
      showAlert('切换群失败：' + error.message, 'err');
    }
  };

  var peSaveBtn = pe$('peSaveBtn');
  if (peSaveBtn) peSaveBtn.onclick = async function () {
    try {
      peSaveBtn.disabled = true;
      peText('peSaveHint', '保存中…');
      await api('/api/pumpkin/settings', { method: 'POST', body: JSON.stringify(peCollectConfig()) });
      peText('peSaveHint', '已保存，立即生效');
      showAlert('兑换南瓜币配置已保存', 'ok');
      await loadPumpkinExchange();
    } catch (error) {
      peText('peSaveHint', '保存失败：' + error.message);
      showAlert('保存失败：' + error.message, 'err');
    } finally { peSaveBtn.disabled = false; }
  };

  var peRunBtn = pe$('peRunBtn');
  if (peRunBtn) peRunBtn.onclick = async function () {
    try {
      peRunBtn.disabled = true;
      peText('peSaveHint', '正在转换…');
      var data = await api('/api/pumpkin/run', { method: 'POST', body: '{}' });
      var r = data.result || {};
      var msg = r.ran
        ? '兑换完成：成功 ' + (r.succeeded || 0) + '/' + (r.total || 0) + ' 人，发放 ' + (r.coins || 0) + ' 南瓜币'
          + (r.failed ? '，失败 ' + r.failed : '') + (r.skipped ? '，跳过 ' + r.skipped : '')
        : '未执行：' + (r.reason || '条件不满足');
      peText('peSaveHint', msg);
      showAlert(msg, r.ran ? 'ok' : 'err');
      peState.page = 1;
      peState.boardPage = 1;
      await loadPumpkinExchange();
    } catch (error) {
      peText('peSaveHint', '转换失败：' + error.message);
      showAlert('手动转换失败：' + error.message, 'err');
    } finally { peRunBtn.disabled = false; }
  };

  var peBoardBody = pe$('peBoardBody');
  if (peBoardBody) peBoardBody.addEventListener('click', async function (event) {
    var btn = event.target && event.target.closest ? event.target.closest('.pe-one-btn') : null;
    if (!btn || btn.disabled) return;
    var openid = btn.getAttribute('data-openid') || '';
    if (!openid) return;
    var name = btn.getAttribute('data-name') || '该群友';
    var coins = btn.getAttribute('data-coins') || '0';
    var points = btn.getAttribute('data-points') || '0';
    var player = btn.getAttribute('data-player') || '';
    var confirmed = typeof uiConfirm === 'function'
      ? await uiConfirm('确定给「' + name + '」兑换吗？将扣除总积分 ' + points + ' 分，向游戏角色「' + player + '」发放 ' + coins + ' 南瓜币，并在群里 @ 通知本人。')
      : true;
    if (!confirmed) return;
    try {
      btn.disabled = true;
      peText('peSaveHint', '正在为 ' + name + ' 兑换…');
      var data = await api('/api/pumpkin/exchange-one', { method: 'POST', body: JSON.stringify({ openid: openid }) });
      var r = data.result || {};
      var msg = '已为 ' + name + ' 兑换 ' + r.coins + ' 南瓜币（扣 ' + r.points + ' 积分）'
        + (r.notified ? '，已在 ' + r.notified + ' 个群 @ 通知本人' : '，无可推送群，未发 @ 通知');
      peText('peSaveHint', msg);
      showAlert(msg, 'ok');
      await loadPumpkinExchange();
    } catch (error) {
      peText('peSaveHint', '单人兑换失败：' + error.message);
      showAlert('单人兑换失败：' + error.message, 'err');
    } finally { btn.disabled = false; }
  });

  var peReloadBtn = pe$('peReloadBtn');
  if (peReloadBtn) peReloadBtn.onclick = function () { loadPumpkinExchange(); };
  var peAuditBtn = pe$('peAuditBtn');
  if (peAuditBtn) peAuditBtn.onclick = function () { peRunAudit(); };
  var peRepairBtn = pe$('peRepairBtn');
  if (peRepairBtn) peRepairBtn.onclick = async function () {
    var audit = await peRunAudit();
    var gap = Number(audit && audit.totalGap) || 0;
    if (gap <= 0) { showAlert('没有漏算积分，无需补回'); return; }
    var ok = await uiConfirm('确定把 ' + (audit.rows || []).length + ' 个账户漏算的 ' + gap + ' 分补回积分账户吗？补回后可用于兑换南瓜币。');
    if (!ok) return;
    peRepairBtn.disabled = true;
    try {
      var data = await api('/api/pumpkin/repair', { method: 'POST', body: JSON.stringify({}) });
      peRenderAudit(data.audit);
      showAlert('已补回 ' + data.result.totalGap + ' 分（' + data.result.repaired.length + ' 个账户）');
      await loadPumpkinExchange();
    } catch (error) {
      showAlert('补回失败：' + error.message, 'err');
    } finally {
      peRepairBtn.disabled = false;
    }
  };

  // ---- 玩家积分榜分页 ----
  var peBoardSizeSel = pe$('peBoardSize');
  if (peBoardSizeSel) peBoardSizeSel.onchange = function () {
    peState.boardSize = Number(peBoardSizeSel.value) || 20;
    peState.boardPage = 1;
    loadPumpkinExchange();
  };
  var peBoardPrev = pe$('peBoardPrev');
  if (peBoardPrev) peBoardPrev.onclick = function () {
    if (peState.boardPage > 1) { peState.boardPage -= 1; loadPumpkinExchange(); }
  };
  var peBoardNext = pe$('peBoardNext');
  if (peBoardNext) peBoardNext.onclick = function () {
    var pages = Math.max(1, Math.ceil(peState.boardTotal / peState.boardSize));
    if (peState.boardPage < pages) { peState.boardPage += 1; loadPumpkinExchange(); }
  };

  // ---- 兑换记录分页 ----
  var peSizeSel = pe$('peSize');
  if (peSizeSel) peSizeSel.onchange = function () {
    peState.size = Number(peSizeSel.value) || 20;
    peState.page = 1;
    loadPumpkinExchange();
  };
  var pePrevBtn = pe$('pePrevBtn');
  if (pePrevBtn) pePrevBtn.onclick = function () {
    if (peState.page > 1) { peState.page -= 1; loadPumpkinExchange(); }
  };
  var peNextBtn = pe$('peNextBtn');
  if (peNextBtn) peNextBtn.onclick = function () {
    var pages = Math.max(1, Math.ceil(peState.total / peState.size));
    if (peState.page < pages) { peState.page += 1; loadPumpkinExchange(); }
  };
