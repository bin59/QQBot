'use strict';

  // ---------- 定时任务 ----------
  var schState = {
    page: 1, size: 20, pages: 1, total: 0, items: [], editing: 0,
    group: 'type', contentType: '', activityId: 0, categories: null,
  };

  function schRel(ms) {
    if (ms === null || ms === undefined) return '—';
    if (ms <= 0) return '已到点，等下一轮扫描';
    if (ms < 60000) return '不到 1 分钟';
    if (ms < 3600000) return Math.round(ms / 60000) + ' 分钟后';
    if (ms < 86400000) return Math.round(ms / 3600000) + ' 小时后';
    return Math.round(ms / 86400000) + ' 天后';
  }

  /** '2026-12-11 08:00:00' → '12-11 08:00' */
  function schShortTime(value) {
    if (!value) return '—';
    return String(value).slice(5, 16);
  }

  function renderScheduleList() {
    var box = $('schList');
    if (!schState.items.length) {
      box.innerHTML = '<div class="guild-empty">没有符合条件的定时任务</div>';
      return;
    }
    box.innerHTML = schState.items.map(function (row) {
      var stateCls = row.enabled ? (row.overdue ? 'sch-state warn' : 'sch-state on') : 'sch-state';
      var stateText = row.enabled ? (row.overdue ? '启用 · 已过点' : '启用') : '停用';
      var when = row.kind === 'daily' ? ('每天 ' + row.spec)
        : row.kind === 'every' ? ('每 ' + row.spec + ' 分钟')
        : ('一次性 ' + String(row.spec || '').replace('T', ' '));
      var next = row.nextRun ? (schShortTime(row.nextRun) + '（' + schRel(row.untilNext) + '）') : '—';
      var last = row.lastRun ? schShortTime(row.lastRun) : '还没跑过';
      return '<div class="sch-row">'
        + '<div class="sch-row-main">'
        + '<div class="sch-row-top">'
        + '<span class="sch-id">#' + row.id + '</span>'
        + '<span class="sch-badge ' + esc(row.contentType) + '">' + esc(row.contentLabel) + '</span>'
        + '<span class="' + stateCls + '">' + stateText + '</span>'
        + '</div>'
        + '<div class="sch-meta">' + esc(when) + ' · ' + (row.scene === 'group' ? '群聊' : '私聊')
        + ' · <span class="sch-oid">' + esc(row.openid) + '</span><br>下次 ' + esc(next) + ' · 上次 ' + esc(last) + '</div>'
        + '<div class="sch-preview">' + esc(row.preview) + '</div>'
        + '</div>'
        + '<div class="sch-ops">'
        + '<button class="btn sm" data-act="run" data-id="' + row.id + '">立即发</button>'
        + '<button class="btn sm" data-act="toggle" data-id="' + row.id + '" data-enabled="' + (row.enabled ? '0' : '1') + '">'
        + (row.enabled ? '停用' : '启用') + '</button>'
        + '<button class="btn sm" data-act="edit" data-id="' + row.id + '">编辑</button>'
        + '<button class="btn sm danger" data-act="del" data-id="' + row.id + '">删除</button>'
        + '</div></div>';
    }).join('');
  }

  async function loadScheduleOverview() {
    try {
      var data = await api('/api/schedule/overview');
      var o = data.overview || {};
      $('schStatTotal').textContent = o.total || 0;
      $('schStatSplit').textContent = '一次性 ' + (o.atCount || 0) + ' · 每天 ' + (o.dailyCount || 0) + ' · 每隔 ' + (o.everyCount || 0);
      $('schStatEnabled').textContent = (o.enabled || 0) + ' / ' + (o.total || 0);
      $('schStatDisabled').textContent = '停用 ' + (o.disabled || 0);
      $('schStatSoon').textContent = o.soon || 0;
      $('schStatNext').textContent = o.nextAt ? ('下次 ' + schShortTime(o.nextAt)) : '暂无排期';
    } catch (error) { /* 概览挂了不影响列表 */ }
  }

  /** 表单里的 OpenID 下拉：直接读「群目录」已经保存的群聊，不用手抄 32 位。 */
  var schGroups = [];
  async function loadSchGroups() {
    try {
      var data = await api('/api/groups');
      schGroups = data.groups || [];
    } catch (error) {
      schGroups = [];
    }
    var pick = $('schTargetPick');
    var head = '<option value="">📋 从已保存的群聊选…</option>';
    if (!schGroups.length) {
      pick.innerHTML = head + '<option value="" disabled>群目录还没记录，先手动填 OpenID</option>';
      return;
    }
    pick.innerHTML = head + schGroups.map(function (group) {
      var name = group.displayName || group.name || ('群 ' + String(group.groupOpenid || '').slice(-6));
      var meta = group.memberCount ? (' · ' + group.memberCount + ' 人') : '';
      return '<option value="' + esc(group.groupOpenid || '') + '">' + esc(name + meta) + '</option>';
    }).join('');
  }

  /** 顶部两组页签的计数：一次性/每天/每隔 + 早安/晚安/活动/普通 + 每个活动。 */
  async function loadSchCategories() {
    try {
      var data = await api('/api/schedule/categories');
      schState.categories = data.categories || null;
    } catch (error) {
      schState.categories = null;
    }
    renderSchChips();
  }

  function schChip(label, active, count, attrs) {
    return '<button class="sch-chip' + (active ? ' active' : '') + '" ' + attrs + '>'
      + esc(label) + '<span class="n">' + (count === undefined ? '' : count) + '</span></button>';
  }

  function renderSchChips() {
    var c = schState.categories || {};
    var kinds = c.kinds || {};
    var types = c.contentTypes || {};
    var kindValue = $('schFilterKind').value;
    var typeValue = schState.contentType;
    var html = schChip('全部', !kindValue && !typeValue, c.total || 0, 'data-sch-kind="" data-sch-content=""');
    [
      ['at', '一次性'], ['daily', '每天'], ['every', '每隔'],
    ].forEach(function (item) {
      html += schChip(item[1], !typeValue && kindValue === item[0], kinds[item[0]] || 0,
        'data-sch-kind="' + item[0] + '" data-sch-content=""');
    });
    [
      ['activity', '📅 活动'], ['morning', '☀️ 早安'],
      ['night', '🌙 晚安'], ['text', '💬 普通'],
    ].forEach(function (item) {
      html += schChip(item[1], typeValue === item[0] && !kindValue, types[item[0]] || 0,
        'data-sch-kind="" data-sch-content="' + item[0] + '"');
    });
    $('schTypeChips').innerHTML = html;

    var activities = c.activities || [];
    var activeId = schState.activityId;
    var actHtml = schChip('全部活动', !activeId, c.total || 0, 'data-sch-activity="0"');
    activities.forEach(function (item) {
      actHtml += schChip('#' + item.id + ' ' + item.title, activeId === item.id, item.count || 0,
        'data-sch-activity="' + item.id + '"');
    });
    if (!activities.length) {
      actHtml += '<span class="hint">还没有活动，群里 /活动发起 后会出现在这里</span>';
    }
    $('schActivityChips').innerHTML = actHtml;

    $('schTypeChips').hidden = schState.group !== 'type';
    $('schActivityChips').hidden = schState.group !== 'activity';
    $('schChipHint').textContent = schState.group === 'type'
      ? '按任务类型 / 内容类型分，计数含所有群'
      : '按活动分，点一下只看这个活动的提醒';
  }

  async function loadSchedules() {
    if (!schState.categories) loadSchCategories();
    var params = new URLSearchParams();
    params.set('page', String(schState.page));
    params.set('size', String(schState.size));
    var scene = $('schFilterScene').value;
    if (scene) params.set('scene', scene);
    var kind = $('schFilterKind').value;
    if (kind) params.set('kind', kind);
    if (schState.contentType) params.set('contentType', schState.contentType);
    if (schState.activityId) params.set('activityId', String(schState.activityId));
    var enabled = $('schFilterEnabled').value;
    if (enabled !== '') params.set('enabled', enabled);
    var keyword = $('schFilterKeyword').value.trim();
    if (keyword) params.set('keyword', keyword);

    try {
      var data = await api('/api/schedule/list?' + params.toString());
      schState.items = data.items || [];
      schState.total = data.total || 0;
      schState.pages = data.pages || 1;
      schState.page = data.page || 1;
      renderScheduleList();
      $('schPageInfo').textContent = '第 ' + schState.page + ' / ' + schState.pages + ' 页 · 共 ' + schState.total + ' 条';
      $('schListHint').textContent = keyword ? ('筛选出 ' + schState.total + ' 条') : '';
      $('schPrev').disabled = schState.page <= 1;
      $('schNext').disabled = schState.page >= schState.pages;
    } catch (error) {
      $('schList').innerHTML = '<div class="guild-empty">' + esc(error.message) + '</div>';
    }
    loadScheduleOverview();
    loadSchTargets();
  }

  /** 类型切换时换时间输入的提示语，省得填错格式。 */
  function syncSchSpecPlaceholder() {
    var kind = $('schKind').value;
    var input = $('schSpec');
    if (kind === 'daily') input.placeholder = '08:00（每天这个点）';
    else if (kind === 'every') input.placeholder = '30（每隔多少分钟）';
    else input.placeholder = '2026-12-12T20:00（未来时刻）';
  }

  function resetSchForm() {
    schState.editing = 0;
    $('schFormTitle').textContent = '新建任务';
    $('schSaveBtn').textContent = '保存';
    $('schCancelBtn').hidden = true;
    $('schContent').value = '';
    $('schFormHint').textContent = '';
    $('schTargetPick').value = '';
    syncSchSpecPlaceholder();
  }

  function fillSchForm(row) {
    schState.editing = row.id;
    $('schFormTitle').textContent = '编辑任务 #' + row.id;
    $('schSaveBtn').textContent = '保存修改';
    $('schCancelBtn').hidden = false;
    $('schScene').value = row.scene;
    $('schOpenid').value = row.openid;
    $('schKind').value = row.kind;
    $('schSpec').value = row.spec;
    $('schContent').value = row.content;
    syncSchSpecPlaceholder();
    $('schFormHint').textContent = '改类型或时间会重算下次执行';
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function saveSchedule() {
    var body = {
      scene: $('schScene').value,
      openid: $('schOpenid').value.trim(),
      kind: $('schKind').value,
      spec: $('schSpec').value.trim(),
      content: $('schContent').value.trim(),
    };
    if (!body.openid) { showAlert('OpenID 不能为空', 'err'); return; }
    if (!body.content) { showAlert('内容不能为空', 'err'); return; }
    var url = schState.editing ? '/api/schedule/update' : '/api/schedule/create';
    if (schState.editing) body.id = schState.editing;
    try {
      var data = await api(url, { method: 'POST', body: JSON.stringify(body) });
      showAlert(schState.editing ? '已保存' : '已创建，下次 ' + schShortTime((data.item || {}).nextRun), 'ok');
      resetSchForm();
      schState.page = 1;
      schState.categories = null;
      loadSchedules();
    } catch (error) {
      $('schFormHint').textContent = error.message;
      showAlert(error.message, 'err');
    }
  }

  async function schAction(action, id, enabled) {
    if (action === 'edit') {
      var row = schState.items.filter(function (item) { return item.id === id; })[0];
      if (row) fillSchForm(row);
      return;
    }
    if (action === 'del') {
      if (!await uiConfirm('删除定时任务 #' + id + '？删了就再也发不出来了。')) return;
      try {
        await api('/api/schedule/delete', { method: 'POST', body: JSON.stringify({ id: id }) });
        showAlert('已删除任务 #' + id, 'ok');
        schState.categories = null;
        loadSchedules();
      } catch (error) { showAlert(error.message, 'err'); }
      return;
    }
    if (action === 'toggle') {
      try {
        await api('/api/schedule/toggle', { method: 'POST', body: JSON.stringify({ id: id, enabled: !!enabled }) });
        loadSchedules();
      } catch (error) { showAlert(error.message, 'err'); }
      return;
    }
    if (action === 'run') {
      if (!await uiConfirm('立刻发送一次 #' + id + '？会真的发到群里。')) return;
      try {
        var data = await api('/api/schedule/run', { method: 'POST', body: JSON.stringify({ id: id }) });
        showAlert('已发送（' + (data.sent || 'ok') + '）', 'ok');
        loadSchedules();
      } catch (error) { showAlert(error.message, 'err'); }
    }
  }

