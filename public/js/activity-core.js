'use strict';

  // ---------- 活动面板 ----------
  var actState = {
    list: [], groups: [], overview: {}, selected: 0, detail: null,
    mode: 'detail', tplGroup: '', editing: null, formOptions: [], editingSignup: ''
  };

  var ACT_STATUS_META = {
    open: ['🟢', '报名中', 'green'],
    closed: ['🟡', '已截止', 'orange'],
    ongoing: ['🎬', '进行中', 'green'],
    finished: ['🏁', '已结束', ''],
    canceled: ['⚪', '已取消', 'ghost']
  };

  function actNum(value) {
    return String(Math.max(0, Math.trunc(Number(value) || 0))).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }

  function actTime(value) {
    var text = String(value || '').replace('T', ' ');
    return text ? text.slice(5, 16) : '—';
  }

  /** 'YYYY-MM-DD HH:mm:ss' → datetime-local 的 'YYYY-MM-DDTHH:mm'（不做时区换算） */
  function actInputFromText(value) {
    return String(value || '').replace('T', ' ').slice(0, 16).replace(' ', 'T');
  }

  function actInputFromMs(ms) {
    var d = new Date(ms);
    var pad = function (n) { return (n < 10 ? '0' : '') + n; };
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate())
      + 'T' + pad(d.getHours()) + ':' + pad(d.getMinutes());
  }

  /** 3 位显隐码 → 文案，缺省 '111' */
  function actShowDetailFlags(value) {
    var text = String(value == null ? '' : value).trim();
    return /^[01]{3}$/.test(text) ? text : '111';
  }
  function actShowDetailLabel(value) {
    var flags = actShowDetailFlags(value);
    var names = ['🕗 开始', '🏁 结束', '⏳ 截止'];
    var shown = names.filter(function (name, i) { return flags[i] === '1'; });
    return shown.length ? shown.join(' · ') : '全部隐藏';
  }

  function actGroupLabel(openid) {
    var group = actState.groups.find(function (item) { return item.groupOpenid === openid; });
    if (!group) return openid ? String(openid).slice(0, 8) : '—';
    return group.name || (group.groupCode ? '群 ' + group.groupCode : String(openid).slice(0, 8));
  }

  // ---------- 多选群 & 报名选项 ----------
  var ACT_DEFAULT_OPTIONS = [
    { id: 'player', label: '参赛', enabled: true, countsCapacity: true },
    { id: 'spectator', label: '旁观', enabled: false, countsCapacity: false },
    { id: 'judge', label: '评委', enabled: false, countsCapacity: false },
  ];

  function actParseOptions(raw) {
    try {
      var parsed = JSON.parse(String(raw || ''));
      if (Array.isArray(parsed) && parsed.length) {
        return parsed.map(function (item, i) {
          return {
            id: item.id || ('custom_' + (i + 1)),
            label: String(item.label || '').slice(0, 12),
            enabled: item.enabled !== false,
            countsCapacity: item.countsCapacity !== false,
          };
        }).filter(function (item) { return item.label; });
      }
    } catch (error) { /* 老活动无配置，用默认 */ }
    return ACT_DEFAULT_OPTIONS.map(function (o) { return Object.assign({}, o); });
  }

  function actEnabledOptions() {
    return actState.formOptions.filter(function (o) { return o.enabled; });
  }

  function actOptLabelsOf(raw, options) {
    var text = String(raw || '').trim();
    var enabled = (options || []).filter(function (o) { return o.enabled; });
    var valid = enabled.map(function (o) { return o.label; });
    if (!text) {
      var first = enabled.filter(function (o) { return o.id === 'player'; })[0] || enabled[0];
      return first ? [first.label] : [];
    }
    return text.split(/[,，、;；|]+/).map(function (x) { return x.trim(); })
      .filter(function (x) { return valid.indexOf(x) >= 0; });
  }

  function actGroupBtnLabel(ids, groups) {
    var picked = String(ids || '').split(',').map(function (x) { return x.trim(); }).filter(Boolean);
    if (!picked.length) return '全部群 ▾';
    if (picked.length === 1) return actGroupLabel(picked[0]) + ' ▾';
    return '已选 ' + picked.length + ' 群 ▾';
  }

  function actRenderGroupPop(popId, inputId, btnId, groups, selected) {
    var pop = $(popId), input = $(inputId), btn = $(btnId);
    if (!pop || !input || !btn) return;
    var picked = String(selected || '').split(',').map(function (x) { return x.trim(); }).filter(Boolean);
    input.value = picked.join(',');
    btn.textContent = actGroupBtnLabel(picked.join(','), groups);
    var html = '<div class="act-gp-ops"><button type="button" data-gp="all">全选</button><button type="button" data-gp="none">清空</button></div>';
    html += groups.map(function (item) {
      var label = item.name || (item.groupCode ? '群 ' + item.groupCode : String(item.groupOpenid).slice(0, 8));
      return '<label><input type="checkbox" value="' + esc(item.groupOpenid) + '"'
        + (picked.indexOf(item.groupOpenid) >= 0 ? ' checked' : '') + '> ' + esc(label) + '</label>';
    }).join('');
    pop.innerHTML = html || '<span class="hint">还没有群数据</span>';
    pop.onchange = function (event) {
      var box = event.target;
      if (!box || box.type !== 'checkbox') return;
      var chosen = Array.prototype.slice.call(pop.querySelectorAll('input[type="checkbox"]:checked'))
        .map(function (b) { return b.value; });
      input.value = chosen.join(',');
      btn.textContent = actGroupBtnLabel(input.value, groups);
      if (inputId === 'actGroup') loadActivities();
    };
    pop.onclick = function (event) {
      var op = event.target.closest('[data-gp]');
      if (!op) return;
      var all = op.dataset.gp === 'all';
      Array.prototype.slice.call(pop.querySelectorAll('input[type="checkbox"]')).forEach(function (b) { b.checked = all; });
      var chosen = all ? groups.map(function (g) { return g.groupOpenid; }) : [];
      input.value = chosen.join(',');
      btn.textContent = actGroupBtnLabel(input.value, groups);
      if (inputId === 'actGroup') loadActivities();
    };
  }

  function actRenderFormOptions() {
    var box = $('actFormOptions');
    if (!box) return;
    box.innerHTML = actState.formOptions.map(function (opt, i) {
      return '<span class="act-opt-item' + (opt.enabled ? '' : ' off') + '">'
        + '<label class="check"><input type="checkbox" data-opt-enabled="' + i + '"' + (opt.enabled ? ' checked' : '') + '> ' + esc(opt.label) + '</label>'
        + '<label class="check" title="勾选后占用活动名额（旁观 / 评委默认不占）"><input type="checkbox" data-opt-cap="' + i + '"' + (opt.countsCapacity ? ' checked' : '') + '> 占名额</label>'
        + (opt.id.indexOf('custom_') === 0 ? '<button type="button" class="act-opt-del" data-act="del-opt" data-index="' + i + '" title="删除">×</button>' : '')
        + '</span>';
    }).join('');
  }

  async function loadActivities() {
    try {
      var params = ['limit=100'];
      var group = $('actGroup').value;
      if (group) params.push('groupOpenid=' + encodeURIComponent(group));
      var status = $('actStatus').value;
      if (status) params.push('status=' + encodeURIComponent(status));
      var data = await api('/api/activities?' + params.join('&'));
      actState.list = data.activities || [];
      actState.overview = data.overview || {};
      actState.groups = data.groups || [];
      fillActGroups(group);
      renderActStats();
      if (!actState.list.some(function (item) { return item.id === actState.selected; })) {
        actState.selected = actState.list.length ? actState.list[0].id : 0;
      }
      renderActList();
      if (actState.mode === 'templates') { await loadActTemplates(); return; }
      if (actState.mode === 'create' || actState.mode === 'edit') { renderActForm(actState.mode === 'edit' ? actState.editing : null); return; }
      if (actState.selected) await loadActDetail(actState.selected);
      else {
        actState.detail = null;
        $('actDetail').innerHTML = '<div class="card guild-empty">当前筛选下没有活动。点右上「➕ 发起活动」开一场。</div>';
      }
    } catch (error) { showAlert(error.message, 'err'); }
  }

  function fillActGroups(current) {
    actRenderGroupPop('actGroupPop', 'actGroup', 'actGroupBtn', actState.groups,
      current === undefined ? $('actGroup').value : current);
  }

  function renderActStats() {
    var o = actState.overview || {};
    $('actStatOpen').textContent = actNum((o.open || 0) + (o.closed || 0));
    $('actStatOpenHint').textContent = '报名中 ' + actNum(o.open) + ' · 已截止 ' + actNum(o.closed);
    $('actStatOngoing').textContent = actNum(o.ongoing);
    $('actStatFinished').textContent = actNum(o.finished);
    $('actStatCanceledHint').textContent = '历史场次 · 取消 ' + actNum(o.canceled);
    $('actStatSignups').textContent = actNum(o.present) + ' / ' + actNum(o.signups);
    $('actStatRate').textContent = '平均出勤率 ' + ((o.rate || 0) * 100).toFixed(0) + '%';
  }

  function renderActList() {
    var keyword = ($('actFilter').value || '').trim().toLowerCase();
    var rows = actState.list.filter(function (item) {
      if (!keyword) return true;
      var hay = (item.title + ' #' + item.id + ' ' + actGroupLabel(item.groupOpenid)).toLowerCase();
      return hay.indexOf(keyword) >= 0;
    });
    if (!rows.length) {
      $('actListBody').innerHTML = '<div class="guild-empty">' + (actState.list.length ? '没有匹配的活动' : '还没有活动') + '</div>';
      return;
    }
    $('actListBody').innerHTML = rows.map(function (item) {
      var meta = ACT_STATUS_META[item.status] || ACT_STATUS_META.open;
      var stats = item.stats || {};
      var cap = item.capacity > 0 ? actNum(stats.signed) + '/' + item.capacity : actNum(stats.signed) + ' 人';
      return '<button class="guild-item' + (item.id === actState.selected ? ' active' : '') + '" data-act-id="' + item.id + '">'
        + '<div class="guild-item-title"><span class="rank">#' + item.id + '</span>' + meta[0] + ' ' + esc(item.title) + '</div>'
        + '<div class="guild-item-note">' + esc(actTime(item.startAt)) + ' 开始 · 报名 <b>' + esc(cap) + '</b>'
        + ((stats.waitlist || 0) > 0 ? ' · 候补 ' + actNum(stats.waitlist) : '')
        + (item.mentionAll ? ' · 📣' : '') + '</div>'
        + '<div class="guild-item-note">' + esc(actGroupLabel(item.groupOpenid))
        + ' · <span class="tag ' + meta[2] + '">' + meta[1] + '</span></div>'
        + '</button>';
    }).join('');
  }

  async function loadActDetail(id) {
    actState.selected = Number(id);
    actState.mode = 'detail';
    renderActList();
    $('actDetail').innerHTML = '<div class="card guild-empty">加载详情…</div>';
    try {
      var data = await api('/api/activity/detail?id=' + encodeURIComponent(id));
      actState.detail = data;
      renderActDetail();
    } catch (error) { showAlert(error.message, 'err'); }
  }

  function renderActDetail() {
    var data = actState.detail;
    if (!data) return;
    var a = data.activity, s = data.stats || {};
    var meta = ACT_STATUS_META[a.status] || ACT_STATUS_META.open;
    var info = '<div class="card">'
      + '<div class="guild-section-title"><h3>' + meta[0] + ' ' + esc(a.title)
      + ' <span class="tag ' + meta[2] + '">' + meta[1] + '</span>'
      + (a.mentionAll ? ' <span class="tag orange">@全体</span>' : '') + '</h3>'
      + '<span class="hint">活动 #' + a.id + ' · ' + esc(actGroupLabel(a.groupOpenid)) + '</span></div>'
      + '<div class="act-meta">'
      + '<div><span>开始</span><b>' + esc(actTime(a.startAt)) + '</b></div>'
      + '<div><span>结束</span><b>' + esc(a.endAt ? actTime(a.endAt) : '未设置') + '</b></div>'
      + '<div><span>报名截止</span><b>' + esc(a.signupUntil ? actTime(a.signupUntil) : '开始为止') + '</b></div>'
      + '<div><span>名额</span><b>' + (a.capacity > 0 ? a.capacity + ' 人' : '不限') + '</b></div>'
      + '<div><span>报名 / 候补</span><b>' + actNum(s.signed) + ' / ' + actNum(s.waitlist) + '</b></div>'
      + '<div><span>到场 / 出勤率</span><b>' + actNum(s.present) + ' / ' + ((s.rate || 0) * 100).toFixed(0) + '%</b></div>'
      + '</div>'
      + (a.description ? '<div class="guild-intro">' + esc(a.description) + '</div>' : '')
      + '<div class="hint">提前提醒：' + (String(a.remindBefore || '').trim() || '未设置') + ' 分钟 · 已群发 ' + actNum(a.notifyCount) + ' 次</div>'
      + '<div class="hint">通知卡片时间：' + actShowDetailLabel(a.showDetail) + '</div>'
      + '<div class="hint">报名选项：' + (data.signupOptions || []).map(function (opt) {
        var n = (data.optionStats || {})[opt.label] || 0;
        return (opt.enabled ? '✅ ' : '⬜ ') + esc(opt.label) + ' ' + n + ' 人' + (opt.countsCapacity ? '（占名额）' : '');
      }).join(' · ') + '</div>'
      + '<div class="btn-row" style="margin-top:12px">'
      + '<button class="btn sm primary" data-act="notify" data-id="' + a.id + '">📣 群发通知</button>'
      + '<button class="btn sm" data-act="edit" data-id="' + a.id + '">✎ 修改</button>'
      + '<button class="btn sm" data-act="save-tpl" data-id="' + a.id + '">🧩 存为模板</button>'
      + '<button class="btn sm" data-act="finish" data-id="' + a.id + '">🏁 结束</button>'
      + '<button class="btn sm danger" data-act="cancel" data-id="' + a.id + '">🚫 取消</button>'
      + '<button class="btn sm danger" data-act="delete" data-id="' + a.id + '">🗑 删除</button>'
      + '</div></div>';

    var rows = data.signups || [];
    var active = rows.filter(function (row) { return row.status !== 'canceled'; });
    var listCard = '<div class="card">'
      + '<div class="guild-section-title"><h3>报名名单（有效 ' + active.length + ' · 共 ' + rows.length + '）</h3>'
      + '<span class="hint">🎟 已报名 · ⏳ 候补 · ✅ 已签到 · ❌ 缺席 · ⚪ 已取消</span></div>'
      + (rows.length
        ? '<div class="table-wrap"><table><thead><tr><th>状态</th><th>群友</th><th>报名选项</th><th>备注</th><th>报名时间</th><th>操作</th></tr></thead><tbody>'
          + rows.map(function (row) {
            var badge = row.status === 'present' ? '✅' : row.status === 'waitlist' ? '⏳' : row.status === 'absent' ? '❌' : row.status === 'canceled' ? '⚪' : '🎟';
            var cell = function (label, status, cls) {
              return '<button class="btn sm ' + (cls || '') + '" data-act="signup-status" data-id="' + a.id
                + '" data-openid="' + esc(row.openid) + '" data-status="' + status + '">' + label + '</button>';
            };
            var optLabels = row.optionLabels || actOptLabelsOf(row.options, data.signupOptions || []);
            var editingRow = actState.editingSignup === row.openid;
            var optCell = editingRow
              ? '<div class="act-signup-edit">'
                + (data.signupOptions || []).filter(function (o) { return o.enabled; }).map(function (o) {
                  return '<label class="check"><input type="checkbox" data-edit-opt="' + esc(o.label) + '"'
                    + (optLabels.indexOf(o.label) >= 0 ? ' checked' : '') + '> ' + esc(o.label) + '</label>';
                }).join('')
                + '<button class="btn sm primary" data-act="save-signup-options" data-id="' + a.id + '" data-openid="' + esc(row.openid) + '">保存</button>'
                + '<button class="btn sm" data-act="cancel-signup-options">取消</button></div>'
              : '<div class="act-opt-tags">' + optLabels.map(function (label) {
                  return '<span class="act-opt-tag">' + esc(label) + '</span>';
                }).join('') + '</div>';
            var acts = '<div class="act-acts">'
              + (row.status !== 'canceled' ? '<button class="btn sm" data-act="signup-options" data-openid="' + esc(row.openid) + '">改选项</button>' : '')
              + (row.status === 'canceled' ? cell('恢复报名', 'signed') : '')
              + (row.status !== 'canceled' && row.status !== 'present' ? cell('签到', 'present') : '')
              + (row.status === 'waitlist' ? cell('转正', 'signed') : '')
              + (row.status !== 'canceled' && row.status !== 'absent' ? cell('记缺席', 'absent') : '')
              + (row.status !== 'canceled' ? '<button class="btn sm danger" data-act="signup-remove" data-id="' + a.id + '" data-openid="' + esc(row.openid) + '">移除</button>' : '')
              + '</div>';
            return '<tr><td>' + badge + ' ' + esc(row.statusLabel || row.status) + '</td>'
              + '<td class="act-signup-name">' + esc(row.name || String(row.openid).slice(0, 8)) + '</td>'
              + '<td>' + optCell + '</td>'
              + '<td>' + esc(row.note || '') + '</td>'
              + '<td>' + esc(actTime(row.signedAt)) + '</td>'
              + '<td>' + acts + '</td></tr>';
          }).join('')
          + '</tbody></table></div>'
        : '<div class="act-empty">还没有人报名</div>')
      + '<div class="act-tpl" style="border-bottom:0;margin-top:8px">'
      + '<div class="act-tpl-main"><input id="actAddOpenid" placeholder="补录 openid（聚焦可选群友）" style="min-width:200px" data-pick="member" data-pick-name="actAddName"> '
      + '<input id="actAddName" placeholder="昵称（可选）" style="min-width:120px">'
      + '<div class="act-signup-edit" style="margin-top:6px">' + (data.signupOptions || []).filter(function (o) { return o.enabled; }).map(function (o) {
        return '<label class="check"><input type="checkbox" class="act-add-opt" value="' + esc(o.label) + '"'
          + (o.id === 'player' ? ' checked' : '') + '> ' + esc(o.label) + '</label>';
      }).join('') + '</div></div>'
      + '<button class="btn sm" data-act="add-signup" data-id="' + a.id + '">➕ 补录</button></div>'
      + '</div>';

    var plan = data.plan || [];
    var planCard = '<div class="card"><h3>提醒计划</h3>'
      + (plan.length
        ? '<div class="hint">' + plan.map(function (item) {
          return esc(item.label) + ' · ' + esc(actTime(item.at));
        }).join('<br>') + '</div>'
        : '<div class="act-empty">没有未来提醒（活动已结束或时间都过了）</div>')
      + '</div>';

    $('actDetail').innerHTML = info + listCard + planCard;
  }

  function renderActForm(activity) {
    var editing = Boolean(activity);
    actState.mode = editing ? 'edit' : 'create';
    actState.editing = activity || null;
    var startValue = editing ? actInputFromText(activity.startAt) : actInputFromMs(Date.now() + 3600_000);
    var duration = 120;
    if (editing && activity.endAt) {
      var startMs = new Date(actInputFromText(activity.startAt)).getTime();
      var endMs = new Date(actInputFromText(activity.endAt)).getTime();
      if (isFinite(startMs) && isFinite(endMs) && endMs > startMs) {
        duration = Math.max(15, Math.round((endMs - startMs) / 60000));
      }
    }
    var groupOptions = '';
    if (editing) {
      groupOptions = '<input id="actFormGroup" value="' + esc(activity.groupOpenid) + '" disabled>';
    } else {
      var current = ($('actGroup').value || '').split(',').map(function (x) { return x.trim(); }).filter(Boolean);
      if (!current.length && actState.groups[0]) current = [actState.groups[0].groupOpenid];
      groupOptions = '<div class="act-group-pick">'
        + '<button class="btn sm" type="button" id="actFormGroupBtn">选群 ▾</button>'
        + '<div class="act-group-pop" id="actFormGroupPop" hidden></div>'
        + '<input type="hidden" id="actFormGroup" value="' + esc(current.join(',')) + '"></div>';
    }
    actState.formOptions = actParseOptions(editing ? activity.signupOptions : '');
    $('actDetail').innerHTML = '<div class="card act-form">'
      + '<div class="guild-section-title"><h3>' + (editing ? '✎ 修改活动 #' + activity.id : '➕ 发起活动') + '</h3>'
      + '<span class="hint">' + (editing ? '改完提醒会自动重排' : '等价于群里 /活动发起') + '</span></div>'
      + '<div class="field"><label>群（可多选，一次给多个群各开一场）</label>' + groupOptions + '</div>'
      + '<div class="field"><label>标题</label><input id="actFormTitle" maxlength="30" value="' + esc(editing ? activity.title : '') + '" placeholder="周六副本团"></div>'
      + '<div class="act-form-row">'
      + '<div class="field"><label>开始时间</label><input type="datetime-local" id="actFormStart" value="' + esc(startValue) + '"></div>'
      + '<div class="field"><label>时长（分钟）</label><input type="number" id="actFormDuration" min="15" max="1440" value="' + duration + '"></div>'
      + '</div>'
      + '<div class="act-form-row">'
      + '<div class="field"><label>名额（0 = 不限）</label><input type="number" id="actFormCapacity" min="0" max="10000" value="' + (editing ? activity.capacity : 0) + '"></div>'
      + '<div class="field"><label>提前提醒（分钟，逗号分隔）</label><input id="actFormRemind" value="' + esc(editing ? activity.remindBefore : '30,5') + '"></div>'
      + '</div>'
      + '<div class="field"><label>说明</label><textarea id="actFormDesc" maxlength="500" placeholder="带什么、在哪集合、注意事项…">' + esc(editing ? activity.description : '') + '</textarea></div>'
      + '<div class="field"><label>报名选项（勾选启用；默认只有「参赛」，可勾选旁观 / 评委或自由添加；多选时群内可一次报多个身份）</label>'
      + '<div id="actFormOptions" class="act-opt-grid"></div>'
      + '<div class="act-opt-add"><input id="actFormOptNew" maxlength="12" placeholder="自由添加选项，如 主持 / 摄影">'
      + '<button class="btn sm" type="button" data-act="add-opt">➕ 添加选项</button></div></div>'
      + '<div class="field">'
      + '<label class="check"><input type="checkbox" id="actFormAt"' + (editing && activity.mentionAll ? ' checked' : '') + '> 通知里 @全体成员</label>'
      + '<label class="check"><input type="checkbox" id="actFormNotify"' + (editing ? '' : ' checked') + '> ' + (editing ? '保存后群里再通知一次' : '创建后立刻群发') + '</label>'
      + '</div>'
      + '<div class="field"><label>通知卡片显示时间（🕗 开始 / 🏁 结束 / ⏳ 截止）</label>'
      + '<div class="act-show-times">'
      + [['start', '🕗 开始'], ['end', '🏁 结束'], ['signup', '⏳ 截止']].map(function (pair, i) {
        var checked = editing ? actShowDetailFlags(activity.showDetail)[i] === '1' : true;
        return '<label class="check"><input type="checkbox" id="actFormShow' + pair[0][0].toUpperCase() + pair[0].slice(1)
          + '"' + (checked ? ' checked' : '') + '> ' + pair[1] + '</label>';
      }).join('')
      + '</div></div>'
      + '<div class="btn-row">'
      + '<button class="btn sm primary" data-act="submit-form" data-id="' + (editing ? activity.id : 0) + '">' + (editing ? '保存' : '创建活动') + '</button>'
      + '<button class="btn sm" data-act="close-form" data-id="' + (editing ? activity.id : 0) + '">取消</button>'
      + '</div></div>';
    actRenderFormOptions();
    if (!editing) actRenderGroupPop('actFormGroupPop', 'actFormGroup', 'actFormGroupBtn', actState.groups, current.join(','));
  }

  async function submitActForm(id) {
    var groupIds = $('actFormGroup').value.split(',').map(function (x) { return x.trim(); }).filter(Boolean);
    var body = {
      groupOpenid: groupIds[0] || '',
      groupOpenids: groupIds,
      signupOptions: actState.formOptions,
      title: ($('actFormTitle').value || '').trim(),
      startAt: $('actFormStart').value,
      durationMin: Number($('actFormDuration').value) || 120,
      capacity: Number($('actFormCapacity').value) || 0,
      remindBefore: ($('actFormRemind').value || '').trim(),
      description: ($('actFormDesc').value || '').trim(),
      mentionAll: $('actFormAt').checked,
      showDetail: ['start', 'end', 'signup'].map(function (key) {
        return $('actFormShow' + key[0].toUpperCase() + key.slice(1)).checked ? '1' : '0';
      }).join(''),
      notify: $('actFormNotify').checked,
      createdBy: 'web'
    };
    if (!body.title) { showAlert('标题不能为空', 'err'); return; }
    if (!body.startAt) { showAlert('选个开始时间', 'err'); return; }
    try {
      if (id) {
        await api('/api/activity/update', { method: 'POST', body: JSON.stringify(Object.assign({ id: id }, body)) });
        showAlert('已保存');
        actState.mode = 'detail';
        if (body.notify) await notifyAct(id, '');
        await loadActivities();
        await loadActDetail(id);
      } else {
        if (!body.groupOpenid) { showAlert('先选一个群', 'err'); return; }
        var created = await api('/api/activity/create', { method: 'POST', body: JSON.stringify(body) });
        var count = (created.activities || [created.activity]).length;
        showAlert((count > 1 ? '已在 ' + count + ' 个群发起' : '活动已发起')
          + (created.pushed && created.pushed !== 'skipped' ? '，群里已通知' : '（未群发）'));
        actState.mode = 'detail';
        actState.selected = created.activity.id;
        await loadActivities();
        await loadActDetail(created.activity.id);
      }
    } catch (error) { showAlert(error.message, 'err'); }
  }

  async function notifyAct(id, preset) {
    var notice = preset === undefined ? await uiPrompt('群发公告内容（可留空，只把活动再发一次）。要 @全体 就在内容里写 @全体：', '') : preset;
    if (notice === null) return;
    var at = /[@＠]\s*全体/.test(notice);
    var cleaned = notice.replace(/[@＠]\s*全体(?:成员)?/g, '').trim();
    try {
      var data = await api('/api/activity/notify', { method: 'POST', body: JSON.stringify({ id: id, notice: cleaned, mentionAll: at }) });
      showAlert(data.pushed === 'markdown' ? '已群发（markdown + 按钮' + (at ? ' + @全体' : '') + '）' : '已群发（纯文本，@全体 不生效）');
    } catch (error) { showAlert(error.message, 'err'); }
  }

  async function saveActAsTemplate(id) {
    var name = await uiPrompt('模板名字（10 字内，同群同名会覆盖）：', '');
    if (!name) return;
    try {
      var data = await api('/api/activity/template/save', { method: 'POST', body: JSON.stringify({ id: id, name: name.trim(), createdBy: 'web' }) });
      showAlert('已存为模板「' + data.template.name + '」，群里 /活动模板用 ' + data.template.name + ' 就能开');
    } catch (error) { showAlert(error.message, 'err'); }
  }

  async function loadActTemplates() {
    actState.mode = 'templates';
    var group = $('actGroup').value || (actState.groups[0] ? actState.groups[0].groupOpenid : '');
    actState.tplGroup = group;
    if (!group) {
      $('actDetail').innerHTML = '<div class="card"><div class="guild-section-title"><h3>🧩 活动模板</h3>'
        + '<button class="btn sm" data-act="close-form">返回</button></div>'
        + '<div class="act-empty">还没有群数据。先在群里发一条消息让机器人记下群，再回来。</div></div>';
      return;
    }
    $('actDetail').innerHTML = '<div class="card guild-empty">加载模板…</div>';
    try {
      var data = await api('/api/activity/templates?groupOpenid=' + encodeURIComponent(group));
      var builtin = data.builtin || [], custom = data.custom || [];
      var html = '<div class="card"><div class="guild-section-title"><h3>🧩 活动模板</h3>'
        + '<button class="btn sm" data-act="close-form">返回</button></div>'
        + '<div class="hint" style="margin-bottom:8px">群：' + esc(actGroupLabel(group)) + ' · 点「一键开」立刻发起并群发通知（默认下一个 20:00，可在群命令里指定时间）</div>'
        + '<h3 style="margin-top:10px">内置模板</h3>';
      html += builtin.map(function (item) {
        return '<div class="act-tpl"><div class="act-tpl-main">'
          + '<div class="act-tpl-title">' + item.icon + ' ' + esc(item.name) + '</div>'
          + '<div class="act-tpl-note">' + esc(item.title) + ' · ' + esc(item.summary) + '</div>'
          + '<div class="act-tpl-note">' + esc(item.description) + '</div></div>'
          + '<button class="btn sm primary" data-act="use-tpl" data-key="' + esc(item.name) + '">⚡ 一键开</button></div>';
      }).join('');
      html += '<h3 style="margin-top:14px">本群自存（' + custom.length + '）</h3>';
      html += custom.length ? custom.map(function (row) {
        return '<div class="act-tpl"><div class="act-tpl-main">'
          + '<div class="act-tpl-title">⭐ ' + esc(row.name) + '</div>'
          + '<div class="act-tpl-note">' + esc(row.title) + ' · ' + esc(row.summary) + ' · 用过 ' + actNum(row.useCount) + ' 次</div>'
          + '<div class="act-tpl-note">' + esc(row.description) + '</div></div>'
          + '<div class="act-acts">'
          + '<button class="btn sm primary" data-act="use-tpl" data-key="' + esc(row.name) + '">⚡ 一键开</button>'
          + '<button class="btn sm danger" data-act="del-tpl" data-tpl-id="' + row.id + '" data-key="' + esc(row.name) + '">删除</button>'
          + '</div></div>';
      }).join('') : '<div class="act-empty">还没有自存模板。在群里 /活动模板存 名字，或在活动详情点「存为模板」。</div>';
      html += '</div>';
      $('actDetail').innerHTML = html;
    } catch (error) { showAlert(error.message, 'err'); }
  }

  async function useActTemplate(key) {
    var group = actState.tplGroup || $('actGroup').value;
    if (!group) { showAlert('先选一个群', 'err'); return; }
    try {
      var data = await api('/api/activity/template/use', {
        method: 'POST',
        body: JSON.stringify({ groupOpenid: group, key: key, notify: true, createdBy: 'web' })
      });
      showAlert('已用模板「' + key + '」发起 #' + data.activity.id + (data.pushed !== 'skipped' ? '，群里已通知' : ''));
      actState.mode = 'detail';
      actState.selected = data.activity.id;
      await loadActivities();
      await loadActDetail(data.activity.id);
    } catch (error) { showAlert(error.message, 'err'); }
  }

  async function actAction(path, body, message) {
    try {
      var data = await api(path, { method: 'POST', body: JSON.stringify(body) });
      showAlert(message || '已处理');
      var id = body.id;
      if (actState.mode === 'templates') { await loadActTemplates(); return data; }
      await loadActivities();
      if (id) await loadActDetail(id);
      return data;
    } catch (error) { showAlert(error.message, 'err'); return null; }
  }

  $('actListBody').onclick = function (event) {
    var item = event.target.closest('[data-act-id]');
    if (item) loadActDetail(item.dataset.actId);
  };
  $('actDetail').onclick = async function (event) {
    var groupBtn = event.target.closest('#actFormGroupBtn');
    if (groupBtn) {
      var pop = $('actFormGroupPop'); if (pop) pop.hidden = !pop.hidden;
      var topPop = $('actGroupPop'); if (topPop) topPop.hidden = true;
      return;
    }
    var btn = event.target.closest('[data-act]');
    if (!btn) return;
    var action = btn.dataset.act;
    var id = Number(btn.dataset.id || 0);
    if (action === 'close-form') { loadActDetail(id || actState.selected); return; }
    if (action === 'edit') {
      var row = actState.list.find(function (item) { return item.id === id; });
      var detail = actState.detail && actState.detail.activity && actState.detail.activity.id === id ? actState.detail.activity : row;
      if (!detail || !detail.startAt) { showAlert('先点开这个活动再改', 'err'); return; }
      renderActForm(detail);
      return;
    }
    if (action === 'submit-form') { submitActForm(id); return; }
    if (action === 'add-opt') {
      var input = $('actFormOptNew');
      var label = ((input && input.value) || '').trim().slice(0, 12);
      if (!label) { showAlert('填一个选项名字', 'err'); return; }
      if (actState.formOptions.some(function (o) { return o.label === label; })) { showAlert('已经有这个选项了', 'err'); return; }
      if (actState.formOptions.length >= 12) { showAlert('最多加 12 个选项', 'err'); return; }
      actState.formOptions.push({ id: 'custom_' + Date.now(), label: label, enabled: true, countsCapacity: true });
      if (input) input.value = '';
      actRenderFormOptions();
      return;
    }
    if (action === 'del-opt') {
      var idx = Number(btn.dataset.index);
      var item = actState.formOptions[idx];
      if (!item) return;
      if (!await uiConfirm('删除报名选项「' + item.label + '」？')) return;
      actState.formOptions.splice(idx, 1);
      actRenderFormOptions();
      return;
    }
    if (action === 'signup-options') {
      actState.editingSignup = btn.dataset.openid || '';
      renderActDetail();
      return;
    }
    if (action === 'cancel-signup-options') {
      actState.editingSignup = '';
      renderActDetail();
      return;
    }
    if (action === 'save-signup-options') {
      var pickedOpts = Array.prototype.slice.call($('actDetail').querySelectorAll('[data-edit-opt]:checked'))
        .map(function (b) { return b.dataset.editOpt; });
      if (!pickedOpts.length) { showAlert('至少选一个报名选项', 'err'); return; }
      actState.editingSignup = '';
      actAction('/api/activity/signup/options', { id: id, openid: btn.dataset.openid, options: pickedOpts }, '报名选项已更新');
      return;
    }
    if (action === 'notify') { notifyAct(id).then(function () { loadActDetail(id); }); return; }
    if (action === 'save-tpl') { saveActAsTemplate(id); return; }
    if (action === 'use-tpl') { useActTemplate(btn.dataset.key); return; }
    if (action === 'del-tpl') {
      if (!await uiConfirm('删除模板「' + btn.dataset.key + '」？')) return;
      actAction('/api/activity/template/delete', { id: Number(btn.dataset.tplId), groupOpenid: actState.tplGroup }, '模板已删除');
      return;
    }
    if (action === 'add-signup') {
      var openid = ($('actAddOpenid').value || '').trim();
      if (!openid) { showAlert('填一个 openid', 'err'); return; }
      var addOpts = Array.prototype.slice.call($('actDetail').querySelectorAll('.act-add-opt:checked'))
        .map(function (b) { return b.value; });
      actAction('/api/activity/signup/add', { id: id, openid: openid, name: ($('actAddName').value || '').trim(), options: addOpts }, '已补录');
      return;
    }
    if (action === 'signup-status') {
      actAction('/api/activity/signup/status', { id: id, openid: btn.dataset.openid, status: btn.dataset.status }, '名单已更新');
      return;
    }
    if (action === 'signup-remove') {
      var signupRow = (actState.detail && actState.detail.signups || []).find(function (row) { return row.openid === btn.dataset.openid; });
      var who = (signupRow && (signupRow.name || signupRow.openid)) || btn.dataset.openid || '这个群友';
      if (!await uiConfirm('确定把「' + who + '」移出这场活动的报名名单吗？')) return;
      actAction('/api/activity/signup/remove', { id: id, openid: btn.dataset.openid }, '已移出名单');
      return;
    }
    if (action === 'finish') {
      if (!await uiConfirm('提前结束这场活动？')) return;
      actAction('/api/activity/finish', { id: id }, '活动已结束');
      return;
    }
    if (action === 'cancel') {
      var reason = await uiPrompt('取消原因（可选，会发到群里）：', '');
      if (reason === null) return;
      actAction('/api/activity/cancel', { id: id, reason: reason.trim() }, '活动已取消');
      return;
    }
    if (action === 'delete') {
      if (!await uiConfirm('彻底删除活动 #' + id + ' 和全部报名记录？此操作不可撤销。')) return;
      api('/api/activity/delete', { method: 'POST', body: JSON.stringify({ id: id }) })
        .then(function () { showAlert('已删除'); actState.selected = 0; loadActivities(); })
        .catch(function (error) { showAlert(error.message, 'err'); });
      return;
    }
  };
  $('actDetail').onchange = function (event) {
    var el = event.target;
    if (el && el.dataset && el.dataset.optEnabled !== undefined) {
      var i1 = Number(el.dataset.optEnabled);
      if (actState.formOptions[i1]) actState.formOptions[i1].enabled = el.checked;
      actRenderFormOptions();
    } else if (el && el.dataset && el.dataset.optCap !== undefined) {
      var i2 = Number(el.dataset.optCap);
      if (actState.formOptions[i2]) actState.formOptions[i2].countsCapacity = el.checked;
    }
  };
  $('actGroupBtn').onclick = function () {
    var pop = $('actGroupPop'); if (pop) pop.hidden = !pop.hidden;
    var fp = $('actFormGroupPop'); if (fp) fp.hidden = true;
  };
  document.addEventListener('click', function (event) {
    if (!event.target.closest('.act-group-pick')) {
      var pop = $('actGroupPop'); if (pop) pop.hidden = true;
      var fp = $('actFormGroupPop'); if (fp) fp.hidden = true;
    }
  });
  $('actReloadBtn').onclick = function () { loadActivities(); };
  $('actNewBtn').onclick = function () {
    actState.formOptions = ACT_DEFAULT_OPTIONS.map(function (o) { return Object.assign({}, o); });
    if (actState.groups.length) { renderActForm(null); return; }
    loadActivities().then(function () { renderActForm(null); });
  };
  $('actTplBtn').onclick = function () { loadActTemplates(); };
  $('actGroup').onchange = function () { loadActivities(); };
  $('actStatus').onchange = function () { loadActivities(); };
  $('actFilter').oninput = renderActList;

  $('schReloadBtn').onclick = function () { loadSchGroups(); schState.categories = null; loadSchedules(); };
  $('schSaveBtn').onclick = saveSchedule;
  $('schCancelBtn').onclick = resetSchForm;
  $('schKind').onchange = syncSchSpecPlaceholder;
  $('schTargetPick').onchange = function () {
    var openid = this.value;
    if (!openid) return;
    $('schScene').value = 'group';
    $('schOpenid').value = openid;
    var group = schGroups.filter(function (item) { return item.groupOpenid === openid; })[0];
    var name = group && (group.displayName || group.name) ? (group.displayName || group.name) : openid.slice(-6);
    $('schFormHint').textContent = '已填入群聊：' + name;
  };
  $('schGroupTabs').onclick = function (event) {
    var btn = event.target.closest('[data-sch-group]');
    if (!btn) return;
    schState.group = btn.dataset.schGroup;
    schState.contentType = '';
    schState.activityId = 0;
    $('schFilterKind').value = '';
    schState.page = 1;
    document.querySelectorAll('#schGroupTabs .gwar-tab').forEach(function (tab) {
      tab.classList.toggle('active', tab === btn);
    });
    renderSchChips();
    loadSchedules();
  };
  $('schTypeChips').onclick = $('schActivityChips').onclick = function (event) {
    var btn = event.target.closest('[data-sch-kind],[data-sch-content],[data-sch-activity]');
    if (!btn) return;
    if (btn.dataset.schActivity !== undefined) {
      schState.activityId = Number(btn.dataset.schActivity) || 0;
      schState.contentType = '';
      $('schFilterKind').value = '';
    } else {
      schState.activityId = 0;
      schState.contentType = btn.dataset.schContent || '';
      $('schFilterKind').value = btn.dataset.schKind || '';
    }
    schState.page = 1;
    renderSchChips();
    loadSchedules();
  };
  $('schFillMorning').onclick = function () {
    $('schKind').value = 'daily';
    $('schSpec').value = '08:00';
    $('schContent').value = 'morning:daily';
    syncSchSpecPlaceholder();
    $('schFormHint').textContent = '早安走图库配图，内容填 morning:daily 就行';
  };
  $('schFillNight').onclick = function () {
    $('schKind').value = 'daily';
    $('schSpec').value = '23:30';
    $('schContent').value = 'night:daily';
    syncSchSpecPlaceholder();
    $('schFormHint').textContent = '晚安走图库配图，内容填 night:daily 就行';
  };
  ['schFilterScene', 'schFilterKind', 'schFilterEnabled'].forEach(function (id) {
    $(id).onchange = function () {
      schState.page = 1;
      if (id === 'schFilterKind') {
        schState.contentType = '';
        schState.activityId = 0;
        renderSchChips();
      }
      loadSchedules();
    };
  });
  $('schFilterKeyword').oninput = function () {
    clearTimeout(window.__schTimer);
    window.__schTimer = setTimeout(function () { schState.page = 1; loadSchedules(); }, 320);
  };
  $('schPrev').onclick = function () {
    if (schState.page <= 1) return;
    schState.page -= 1;
    loadSchedules();
  };
  $('schNext').onclick = function () {
    if (schState.page >= schState.pages) return;
    schState.page += 1;
    loadSchedules();
  };
  $('schList').onclick = function (event) {
    var btn = event.target.closest('[data-act]');
    if (!btn) return;
    schAction(btn.dataset.act, Number(btn.dataset.id || 0), btn.dataset.enabled === '1');
  };

