'use strict';

  // ---- AI 对话记录：每次调用大模型都留档，点行看完整问答 ----
  var aiCache = [];

  function aiSourceLabel(source) {
    if (source === 'chat') return { text: '闲聊', cls: 'green' };
    if (source === 'ai') return { text: '/ai', cls: 'orange' };
    if (source === 'auto') return { text: '自动回复', cls: '' };
    if (source === 'soup') return { text: '海龟汤裁判', cls: 'green' };
    return { text: source || '—', cls: '' };
  }

  function fmtLatency(ms) {
    var value = Number(ms) || 0;
    if (value <= 0) return '—';
    return value < 1000 ? value + 'ms' : (value / 1000).toFixed(1) + 's';
  }

  async function loadAiLogs(page) {
    try {
      page = Math.max(0, page || 0);
      var query = recordQuery('ai', page);
      var user = $('aiUser').value.trim();
      if (user) query.params.set('user', user);
      var source = $('aiSource').value;
      if (source) query.params.set('source', source);
      var ok = $('aiOk').value;
      if (ok) query.params.set('ok', ok);
      var data = await api('/api/ai/logs?' + query.params.toString());
      aiCache = data.logs || [];
      $('aiBody').innerHTML = aiCache.map(function (row, index) {
        var tag = aiSourceLabel(row.source);
        var badge = row.ok
          ? '<span class="tag ' + tag.cls + '">' + esc(tag.text) + '</span>'
          : '<span class="tag red">失败</span>';
        var who = row.userName || (String(row.userOpenid || '').slice(0, 8) + '…');
        var answerText = row.ok ? row.answer : (row.error || '调用失败');
        return '<tr data-ai="' + index + '" style="cursor:pointer">' +
          '<td class="mono">' + esc(String(row.createdAt).slice(5, 19)) + '</td>' +
          '<td>' + esc(who) + '</td>' +
          '<td>' + badge + '</td>' +
          '<td class="mono">' + esc(row.model || '—') + '</td>' +
          '<td class="mono">' + esc(fmtLatency(row.latencyMs)) + '</td>' +
          '<td>' + esc(String(row.question || '').slice(0, 60)) + '</td>' +
          '<td>' + esc(String(answerText).slice(0, 90)) + '</td>' +
          '</tr>';
      }).join('') || '<tr><td colspan="7">还没有 AI 对话记录</td></tr>';
      $('aiDetail').innerHTML = '<div class="hint">点击任意一行查看完整问答（失败的行会显示错误原因）</div>';
      updatePager('ai', page, query.limit, data.total || 0);
    } catch (error) { showAlert(error.message, 'err'); }
  }

  function showAiDetail(index) {
    var row = aiCache[index];
    if (!row) return;
    var tag = aiSourceLabel(row.source);
    var who = row.userName || (String(row.userOpenid || '').slice(0, 8) + '…');
    var head = '<div class="hint">' + esc(String(row.createdAt)) + ' · ' + esc(who) +
      ' · ' + esc(tag.text) + ' · ' + esc(row.model || '—') +
      ' · ' + esc(fmtLatency(row.latencyMs)) +
      (row.scene ? ' · ' + esc(row.scene === 'group' ? '群聊' : '私聊') : '') + '</div>';
    var question = '<div class="detail-item" style="margin-top:8px;white-space:pre-wrap">' +
      '<b>问题</b><br>' + esc(row.question || '') + '</div>';
    var answer = '<div class="detail-item" style="margin-top:6px;white-space:pre-wrap' +
      (row.ok ? '' : ';color:var(--red)') + '">' +
      '<b>' + (row.ok ? 'AI 回复' : '错误') + '</b><br>' + esc(row.ok ? row.answer : (row.error || '调用失败')) + '</div>';
    $('aiDetail').innerHTML = head + question + answer;
  }

  async function loadEvents(page) {
    try {
      page = Math.max(0, page || 0);
      var query = recordQuery('event', page);
      var type = $('eventType').value;
      if (type) query.params.set('type', type);
      var data = await api('/api/events?' + query.params.toString());
      $('eventBody').innerHTML = data.events.map(function (e) {
        return '<tr><td class="mono">' + esc(String(e.receivedAt).slice(0, 19)) + '</td><td class="mono">' +
          esc(e.eventType) + '</td><td>' + esc(e.scene || '—') + '</td><td>' + esc(e.summary) + '</td></tr>';
      }).join('') || '<tr><td colspan="4">没有符合条件的事件</td></tr>';
      updatePager('event', page, query.limit, data.total || 0);
    } catch (error) { showAlert(error.message, 'err'); }
  }

  async function loadEventTypes() {
    try {
      var data = await api('/api/events?limit=500');
      var seen = {};
      (data.events || []).forEach(function (e) { if (e.eventType) seen[e.eventType] = true; });
      var select = $('eventType');
      var current = select.value;
      select.innerHTML = '<option value="">全部类型</option>' + Object.keys(seen).sort().map(function (type) {
        return '<option value="' + esc(type) + '">' + esc(type) + '</option>';
      }).join('');
      select.value = seen[current] ? current : '';
    } catch (error) { /* 类型下拉失败不影响主表 */ }
  }

