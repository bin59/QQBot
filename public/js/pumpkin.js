'use strict';

  // ---- 服务器 · 兑换南瓜币：积分榜 + 比例与定时配置 + 手动转换 + 兑换记录 ----
  var peState = { page: 1, size: 20, total: 0, groups: [] };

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
    peText('peHint', '1 积分 = ' + (c.rate || 2) + ' 南瓜币 · 通过 MCQQBotBridge 执行 eco give'
      + (servers.length ? ' · 在线服务器 ' + online + '/' + servers.length : ' · 暂无桥接服务器'));
    if (c.lastAt) peText('peSaveHint', '上次执行 ' + c.lastAt + '：' + (c.lastSummary || ''));
  }

  function peRenderBoard(rows, config) {
    var body = pe$('peBoardBody');
    if (!body) return;
    var rate = (config && config.rate) || 2;
    if (!rows || !rows.length) {
      body.innerHTML = '<tr><td colspan="6">还没有积分数据</td></tr>';
      peText('peBoardHint', '0 人');
      return;
    }
    var ready = rows.filter(function (r) { return r.canExchange; }).length;
    peText('peBoardHint', '共 ' + rows.length + ' 人 · 可兑换 ' + ready + ' 人 · 比例 1:' + rate);
    body.innerHTML = rows.map(function (r) {
      var status = r.canExchange ? '<span style="color: var(--accent)">可兑换</span>' : '<span class="hint">' + peEsc(r.reason) + '</span>';
      return '<tr>'
        + '<td>' + peEsc(r.rank) + '</td>'
        + '<td>' + peEsc(r.name || r.key) + '</td>'
        + '<td class="mono">' + peEsc(r.points) + '</td>'
        + '<td class="mono">' + peEsc(r.coins) + '</td>'
        + '<td class="mono">' + peEsc(r.playerName || '—') + '</td>'
        + '<td>' + status + '</td>'
        + '</tr>';
    }).join('');
  }

  function peRenderRecords(rows) {
    var body = pe$('peRecordsBody');
    if (!body) return;
    if (!rows || !rows.length) {
      body.innerHTML = '<tr><td colspan="9">还没有兑换记录</td></tr>';
      return;
    }
    var modeName = { manual: '手动', daily: '每日定时', interval: '周期定时' };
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

  async function loadPumpkinExchange() {
    try {
      var params = new URLSearchParams({ limit: String(peState.size), offset: String((peState.page - 1) * peState.size) });
      var data = await api('/api/pumpkin/overview?' + params.toString());
      if (!peState.groups.length) {
        try {
          var groupData = await api('/api/groups');
          peState.groups = groupData.groups || [];
        } catch (error) { /* 群列表拉取失败时保留已选群的兜底项 */ }
      }
      peRenderConfig(data);
      peRenderBoard(data.board, data.config);
      peRenderRecords(data.records);
      peState.total = Number(data.total) || 0;
      var pages = Math.max(1, Math.ceil(peState.total / peState.size));
      peText('peRecordsHint', '共 ' + peState.total + ' 条记录');
      peText('pePageHint', peState.page + ' / ' + pages);
    } catch (error) {
      peText('peHint', '加载失败：' + error.message);
      showAlert('加载兑换南瓜币配置失败：' + error.message, 'err');
    }
  }

  function peCollectConfig() {
    return {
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
      await loadPumpkinExchange();
    } catch (error) {
      peText('peSaveHint', '转换失败：' + error.message);
      showAlert('手动转换失败：' + error.message, 'err');
    } finally { peRunBtn.disabled = false; }
  };

  var peReloadBtn = pe$('peReloadBtn');
  if (peReloadBtn) peReloadBtn.onclick = function () { loadPumpkinExchange(); };
  var pePrevBtn = pe$('pePrevBtn');
  if (pePrevBtn) pePrevBtn.onclick = function () { if (peState.page > 1) { peState.page -= 1; loadPumpkinExchange(); } };
  var peNextBtn = pe$('peNextBtn');
  if (peNextBtn) peNextBtn.onclick = function () {
    var pages = Math.max(1, Math.ceil(peState.total / peState.size));
    if (peState.page < pages) { peState.page += 1; loadPumpkinExchange(); }
  };
