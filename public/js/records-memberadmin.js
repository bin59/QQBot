'use strict';

  // ---- 群友档案 · 批量管理：按维度筛人 + 二次确认批量踢出 ----
  var kickCandidateRows = [];
  var kickCandidatePicked = {};
  var kickPending = null;
  var kickMeta = { passwordRequired: false, confirmText: '确认踢出', maxPerRun: 200 };
  var GROUP_ROLE_LABELS = { 0: '成员', 1: '管理员', 2: '群主' };

  async function ensureKickGroups() {
    var select = $('kickGroup');
    if (!select || select.options.length > 0) return;
    var list = await fetchGroups();
    select.innerHTML = list.map(function (g) {
      return '<option value="' + esc(g.groupOpenid) + '">' +
        esc(groupLabel(g) + '（在群 ' + (g.memberCount || 0) + ' · 已退 ' + (g.leftCount || 0) + '）') + '</option>';
    }).join('') || '<option value="">还没见到任何群</option>';
  }
  function kickFmtTime(value) { return value ? shortTime(value).slice(5, 16) : '—'; }
  function kickFmtMs(ms) {
    if (!ms) return '';
    var d = new Date(Number(ms));
    var p = function (n) { return (n < 10 ? '0' : '') + n; };
    return p(d.getMonth() + 1) + '-' + p(d.getDate()) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
  }
  function kickCriteriaFromInputs() {
    var num = function (id) {
      var raw = $(id).value.trim();
      if (raw === '') return undefined;
      var n = Number(raw);
      return isFinite(n) ? n : undefined;
    };
    var criteria = {
      neverSpoke: $('kickNeverSpoke').checked,
      protectAdmins: $('kickProtectAdmins').checked,
      includeLeft: $('kickIncludeLeft').checked,
    };
    var numeric = {
      lastSpeakDays: num('kickLastSpeakDays'),
      lastSeenDays: num('kickLastSeenDays'),
      joinedBeforeDays: num('kickJoinedBeforeDays'),
      maxMessages: num('kickMaxMessages'),
      maxPoints: num('kickMaxPoints'),
      lastMcOnlineDays: num('kickLastMcOnlineDays'),
    };
    Object.keys(numeric).forEach(function (k) { if (numeric[k] !== undefined) criteria[k] = numeric[k]; });
    var act = $('kickActivity').value;
    if (act) {
      criteria.activityId = Number(act);
      criteria.activityMode = $('kickActivityMode').value;
    }
    return criteria;
  }
  function kickFillActivities(list, keep) {
    var select = $('kickActivity');
    var current = keep === undefined ? select.value : keep;
    select.innerHTML = '<option value="">（不按活动筛）</option>' + (list || []).map(function (a) {
      return '<option value="' + esc(String(a.id)) + '">' +
        esc('#' + a.id + ' ' + a.title + '（' + (a.status || '') + ' · ' + String(a.startAt || '').slice(5, 10) + '）') + '</option>';
    }).join('');
    select.value = current || '';
    if (select.value !== (current || '')) select.value = '';
  }
  /** 活动报名下拉：选完目标群就先把该群的活动列出来（不用等点「筛选候选人」）。 */
  async function kickLoadActivities(keep) {
    var select = $('kickActivity');
    if (!select) return;
    var group = $('kickGroup') ? $('kickGroup').value : '';
    var current = keep === undefined ? select.value : keep;
    if (!group) { kickFillActivities([], current); return; }
    try {
      var data = await api('/api/activities?groupOpenid=' + encodeURIComponent(group) + '&limit=200');
      kickFillActivities(data.activities || [], current);
    } catch (error) {
      kickFillActivities([], current);
    }
  }
  function kickSyncSelected() {
    var n = Object.keys(kickCandidatePicked).length;
    if ($('kickSelectedBtn')) {
      $('kickSelectedBtn').textContent = '踢出所选（' + n + '）';
      $('kickSelectedBtn').disabled = n === 0;
    }
    var all = kickCandidateRows.length > 0 && kickCandidateRows.every(function (r) { return !!kickCandidatePicked[r.openid]; });
    ['kickPickAll', 'kickPickAllHead'].forEach(function (id) { var el = $(id); if (el) el.checked = all; });
  }
  function kickRenderCandidates() {
    var box = $('kickBody');
    box.innerHTML = kickCandidateRows.map(function (r) {
      var picked = !!kickCandidatePicked[r.openid];
      var mc = r.gameNames
        ? esc(r.gameNames) + (r.lastMcOnline === null || r.lastMcOnline === undefined ? ''
          : (r.lastMcOnline ? ' <span class="hint">' + kickFmtMs(r.lastMcOnline) + '</span>' : ' <span class="hint">从未上线</span>'))
        : '—';
      return '<tr data-openid="' + esc(r.openid) + '"' + (picked ? ' class="picked"' : '') + '>' +
        '<td class="pick-cell"><input type="checkbox" class="kick-pick" data-kick-openid="' + esc(r.openid) + '"' + (picked ? ' checked' : '') + '></td>' +
        '<td><b>' + esc(r.name || r.openid) + '</b>' +
          (r.activitySigned === null || r.activitySigned === undefined ? ''
            : ' <span class="tag ' + (r.activitySigned ? 'green' : 'ghost') + '">' + (r.activitySigned ? '已报名活动' : '未报名活动') + '</span>') + '</td>' +
        '<td class="mono">' + esc(r.qqUin || '—') + '</td>' +
        '<td class="mono">' + (r.messageCount || 0) + '</td>' +
        '<td class="mono">' + (r.points || 0) + '</td>' +
        '<td class="mono">' + kickFmtTime(r.lastSpeakAt || r.lastSeen) + '</td>' +
        '<td class="mono">' + kickFmtTime(r.lastSeen) + '</td>' +
        '<td class="mono">' + kickFmtTime(r.joinAt) + '</td>' +
        '<td>' + esc(GROUP_ROLE_LABELS[r.qunRole] || '成员') + '</td>' +
        '<td>' + mc + '</td></tr>';
    }).join('') || '<tr><td colspan="10">没有符合条件的群友</td></tr>';
    box.querySelectorAll('.kick-pick').forEach(function (cb) {
      cb.onchange = function () {
        if (cb.checked) kickCandidatePicked[cb.dataset.kickOpenid] = true;
        else delete kickCandidatePicked[cb.dataset.kickOpenid];
        var tr = cb.closest('tr');
        if (tr) tr.classList.toggle('picked', cb.checked);
        kickSyncSelected();
      };
    });
    kickSyncSelected();
  }
  function kickToggleAll(checked) {
    kickCandidatePicked = {};
    if (checked) kickCandidateRows.forEach(function (r) { kickCandidatePicked[r.openid] = true; });
    kickRenderCandidates();
  }
  async function kickPreview() {
    var group = $('kickGroup').value;
    if (!group) { showAlert('先在「批量管理」里选一个目标群', 'err'); return; }
    var btn = $('kickPreviewBtn');
    btn.disabled = true;
    btn.textContent = '筛选中…';
    try {
      var data = await api('/api/members/kick/candidates', {
        method: 'POST',
        body: JSON.stringify({ groupOpenid: group, criteria: kickCriteriaFromInputs() }),
      });
      kickCandidateRows = data.rows || [];
      kickCandidatePicked = {};
      kickMeta.passwordRequired = !!data.passwordRequired;
      kickMeta.confirmText = data.confirmText || '确认踢出';
      kickMeta.maxPerRun = Number(data.maxPerRun) || 200;
      $('kickPasswordHint').textContent = data.passwordRequired
        ? '已设置：踢人时必须输入密码' : '未设置：只需输入「确认踢出」';
      kickFillActivities(data.activities, $('kickActivity').value);
      $('kickResult').hidden = false;
      var warn = (data.warnings || []).join(' · ');
      $('kickResultHint').textContent = '符合条件 ' + (data.total || 0) + ' 人' +
        (data.protectedCount ? ' · 管理员/群主保护 ' + data.protectedCount + ' 人' : '') +
        (data.filterApplied === false ? ' · 没填条件：列出全部在群成员' : '') +
        (warn ? ' · ⚠ ' + warn : '');
      $('kickPreviewHint').textContent = '共 ' + (data.total || 0) + ' 人符合 · 官方接口每批最多 ' +
        (data.officialBatchSize || 20) + ' 人（自动分批）';
      kickRenderCandidates();
    } catch (error) { showAlert(error.message, 'err'); }
    btn.disabled = false;
    btn.textContent = '筛选候选人';
  }
  function openKickConfirm(groupOpenid, items) {
    if (!groupOpenid) { showAlert('先选目标群（「批量管理」里的群下拉）', 'err'); if ($('kickGroup')) $('kickGroup').focus(); return; }
    if (!items.length) { showAlert('没有选中任何群友', 'err'); return; }
    if (items.length > (kickMeta.maxPerRun || 200)) {
      showAlert('一次最多踢 ' + (kickMeta.maxPerRun || 200) + ' 人，当前选了 ' + items.length + ' 人', 'err');
      return;
    }
    kickPending = { groupOpenid: groupOpenid, items: items };
    $('kickConfirmCount').textContent = String(items.length);
    $('kickConfirmGroup').textContent = '目标群：' + (groupLabelOf(groupOpenid) || groupOpenid.slice(-6));
    $('kickConfirmNames').textContent = '名单：' + items.slice(0, 30).map(function (it) { return it.name || it.openid; }).join('、') +
      (items.length > 30 ? ' …等 ' + items.length + ' 人' : '');
    $('kickConfirmText').value = '';
    $('kickPasswordInput').value = '';
    var box = $('kickConfirmBox');
    box.hidden = false;
    if (box.scrollIntoView) box.scrollIntoView({ behavior: 'smooth', block: 'center' });
    $('kickConfirmText').focus();
  }
  function kickResetResult() {
    kickCandidateRows = [];
    kickCandidatePicked = {};
    kickPending = null;
    $('kickResult').hidden = true;
    $('kickConfirmBox').hidden = true;
    $('kickPreviewHint').textContent = '填至少一个条件再点筛选（不填就直接列出全群在群成员）';
  }

  function openDrawer(openid, scene) {
    memberDrawerKey = openid + '|' + scene;
    $('memberDrawer').classList.add('show');
    $('memberDrawerMask').classList.add('show');
  }
  function closeDrawer() {
    memberDrawerKey = '';
    $('memberDrawer').classList.remove('show');
    $('memberDrawerMask').classList.remove('show');
  }
  async function openMemberDetail(openid, scene, groupOpenid) {
    openDrawer(openid, scene);
    var scope = groupOpenid === undefined ? scopeGroup($('memberScope') ? $('memberScope').value : '') : groupOpenid;
    $('memberDrawerTitle').textContent = '群友档案';
    $('memberDrawerSub').textContent = groupLabelOf(scope) || (scene === 'c2c' ? '私聊' : '群聊');
    $('memberDrawerAvatar').innerHTML = avatarHtml('?', true);
    $('memberDrawerBody').innerHTML = '<div class="hint">加载中…</div>';
    try {
      var url = '/api/member/detail?openid=' + encodeURIComponent(openid) +
        '&scene=' + encodeURIComponent(scene || 'group') +
        (scope ? '&group=' + encodeURIComponent(scope) : '');
      var data = await api(url);
      if (memberDrawerKey !== openid + '|' + scene) return;
      renderMemberDetail(data.detail, data.mute, openid, scope);
    } catch (error) {
      $('memberDrawerBody').innerHTML = '<div class="hint">' + esc(error.message) + '</div>';
    }
  }
  /** 群 OpenID → 展示名（群目录里没有就显示尾号）。 */
  function groupLabelOf(groupOpenid) {
    if (!groupOpenid) return '';
    var found = groupCache.find(function (g) { return g.groupOpenid === groupOpenid; });
    return found ? groupLabel(found) : ('群 ' + String(groupOpenid).slice(-6));
  }
  function renderMemberDetail(d, mute, openid, groupOpenid) {
    var m = d.member || {
      name: '未知群友', scene: d.profile.scene, messageCount: 0, points: 0,
      streak: 0, commandCount: 0, bindingCount: 0, violationCount: 0,
    };
    var tags = parseTags(d.profile.tagsJson);
    // 标题按当前场景取名字：群档案显示群名片，私聊档案显示 QQ 名字
    var primary = (d.profile.scene === 'c2c' ? (m.c2cName || m.name) : (m.groupName || m.name)) || m.name;
    $('memberDrawerTitle').textContent = primary || '未知群友';
    $('memberDrawerSub').textContent = (groupLabelOf(groupOpenid) || (d.profile.scene === 'c2c' ? '私聊' : '群聊')) +
      (m.qqUin ? ' · QQ ' + m.qqUin : '');
    $('memberDrawerAvatar').innerHTML = avatarHtml(primary, true, m.openid || openid);

    var out = [];
    // 状态提醒标签（无 OpenID / 无 QQ 号 / 已退出 / 已被踢出 / 禁言中）：列表行与详情都显示
    var flagHtml = memberFlagTags(m, mute);
    if (flagHtml) out.push('<div style="margin:6px 0 2px">' + flagHtml + '</div>');
    out.push('<div class="kv">' +
      '<div><b>' + (m.messageCount || 0) + '</b><span>总发言</span></div>' +
      '<div><b>' + (d.checkin ? d.checkin.points : 0) + '</b><span>总积分</span></div>' +
      '<div><b>' + (d.checkin ? d.checkin.streak : 0) + '</b><span>连续签到</span></div>' +
      '<div><b>' + d.activeDays + '</b><span>活跃天数</span></div>' +
      '<div><b>' + d.weekMessages + '</b><span>近 7 天发言</span></div>' +
      '<div><b>' + (m.commandCount || 0) + '</b><span>命令调用</span></div>' +
      '<div><b>' + (m.bindingCount || 0) + '</b><span>MC 角色</span></div>' +
      '<div><b>' + (m.violationCount || 0) + '</b><span>违规记录</span></div>' +
      '</div>');

    var memberId = m.openid || openid || '';
    var placeholderId = memberIsPlaceholderOpenid(memberId);
    out.push('<div class="block-title">ID</div>');
    out.push('<div class="detail-list">' +
      (placeholderId
        ? '<div class="detail-item"><span class="tag orange">无 OpenID</span> <span class="hint">未记录真实 OpenID（Q群导入占位：' + esc(memberId) + '）</span></div>'
        : '<div class="detail-item"><span class="tag">OpenID</span> <b class="mono detail-id">' + esc(memberId) + '</b> ' +
          '<button class="btn sm" data-copy="' + esc(memberId) + '">复制</button></div>') +
      (m.qqUin
        ? '<div class="detail-item"><span class="tag">QQ 号</span> <b class="mono">' + esc(m.qqUin) + '</b> ' +
          '<button class="btn sm" data-copy="' + esc(m.qqUin) + '">复制</button></div>'
        : '<div class="detail-item"><span class="tag">QQ 号</span> <span class="hint">未记录（点了「从 Q群 导入」后才有）</span></div>') +
      (groupOpenid
        ? '<div class="detail-item"><span class="tag orange">群 OpenID</span> <b class="mono detail-id">' + esc(groupOpenid) + '</b> ' +
          '<button class="btn sm" data-copy="' + esc(groupOpenid) + '">复制</button></div>'
        : '') +
      '<div class="detail-item"><span class="hint">档案主键：' + esc(String(d.profile.scene || 'group') + ':' + memberId) + '</span></div>' +
      '</div>');

    out.push('<div class="block-title">名字</div>');
    // 每个群的群友名字不一样，按群单独记：从某个群点进来就看那个群的群名片
    var memberGroups = d.groups || [];
    var viewedGroup = groupOpenid ? memberGroups.find(function (g) { return g.groupOpenid === groupOpenid; }) : null;
    var groupName = (viewedGroup && viewedGroup.card) || m.groupName || (m.scene === 'group' ? m.name : '');
    var c2cName = m.c2cName || (m.scene === 'c2c' ? m.name : '');
    var nameLines = [];
    if (groupName) nameLines.push('<div class="detail-item"><span class="tag">群名片</span> <b>' + esc(groupName) + '</b> <span class="hint">' +
      (viewedGroup && viewedGroup.card ? '本群的群名片（每个群单独记）' : '群里显示的名字（每个群单独记）') + '</span></div>');
    if (c2cName) nameLines.push('<div class="detail-item"><span class="tag orange">QQ 名字</span> <b>' + esc(c2cName) + '</b> <span class="hint">私聊显示的名字</span></div>');
    out.push(nameLines.length
      ? '<div class="detail-list">' + nameLines.join('') + '</div>'
      : '<div class="hint">还没拿到名字</div>');

    // 这个人到底在哪些群、各自说了多少、哪个已经退了 —— 群友档案最常问的就是这个
    var activeGroupCount = memberGroups.filter(function (g) { return g.inGroup !== false; }).length;
    out.push('<div class="block-title">所在群' + (memberGroups.length ? ' · ' + memberGroups.length + ' 个（在群 ' + activeGroupCount + '）' : '') +
      (m.c2cName ? ' · 有私聊' : '') + '</div>');
    var qunRoleText = { 1: '管理员', 2: '群主' };
    var groupLines = memberGroups.map(function (g) {
      var label = g.groupName || ('群 ' + String(g.groupOpenid || '').slice(-6));
      var inGroup = g.inGroup !== false;
      var extras = '';
      if (qunRoleText[g.qunRole]) extras += '<span class="tag orange">' + qunRoleText[g.qunRole] + '</span>';
      if (g.card) extras += '<span class="tag" title="在本群的群名片（每个群单独记）">名片 ' + esc(g.card) + '</span>';
      if (g.joinAt) extras += '<span class="hint">入群 ' + esc(shortTime(g.joinAt).slice(0, 10)) + '</span>';
      if (g.lastSpeakAt) extras += '<span class="hint">最后发言 ' + esc(shortTime(g.lastSpeakAt).slice(5, 16)) + '</span>';
      var kicked = g.leaveKind === 'kicked';
      if (kicked) {
        extras += '<span class="hint">踢出 ' + esc(shortTime(g.kickedAt || g.leftAt).slice(5, 16)) +
          (g.kickedBy ? ' · by ' + esc(g.kickedBy) : '') + '</span>';
      }
      return '<div class="detail-item"><span class="tag ' + (inGroup ? 'green' : 'ghost') + '" title="群 OpenID ' + esc(g.groupOpenid || '') + '">' +
        esc(label) + '</span>' +
        (inGroup ? '' : (kicked
          ? '<span class="tag red" title="被踢出去的（档案与历史发言保留）">已被踢出</span>'
          : '<span class="tag ghost" title="自己退出（档案与历史发言保留）">已退出</span>')) + extras +
        '<span>' + (g.messageCount || 0) + ' 条发言</span>' +
        '<span class="time">' + (inGroup
          ? '最近 ' + esc(shortTime(g.lastSeen).slice(5, 16))
          : (kicked ? '踢出 ' : '退群 ') + esc(shortTime(g.leftAt).slice(5, 16))) + '</span></div>';
    });
    if (m.c2cName) {
      groupLines.push('<div class="detail-item"><span class="tag orange">私聊</span>' +
        '<span>' + esc(m.c2cName) + '</span><span class="hint">QQ 名字，只在私聊里显示</span></div>');
    }
    out.push(groupLines.length
      ? '<div class="detail-list">' + groupLines.join('') + '</div>'
      : '<div class="hint">还没在任何群里说过话</div>');

    out.push('<div class="block-title">等级 · Lv.' + d.level + ' ' + esc(d.levelName) + '　经验 ' + d.exp + '</div>');
    var expPct = d.expNext > d.expCurrent ? Math.max(0, Math.min(100, Math.round((d.exp - d.expCurrent) / (d.expNext - d.expCurrent) * 100))) : 100;
    out.push('<div class="exp-track"><i style="width:' + expPct + '%"></i></div>' +
      '<div class="hint">距下一级还差 ' + Math.max(0, d.expNext - d.exp) + ' 经验 · 发言 +1 / 总积分 +2 / 命令 +3 / 钓鱼部分按 20% 计</div>');

    out.push('<div class="block-title">禁言</div>');
    if (mute) {
      out.push('<div class="detail-list"><div class="detail-item">' +
        '<span class="tag orange">禁言中</span> 剩余 <b>' + esc(muteRemaining(mute.expireAt)) + '</b>' +
        '（至 ' + esc(String(mute.expireAt || '').slice(5, 16)) + '）' +
        (mute.reason ? ' · ' + esc(mute.reason) : '') +
        (mute.operatorName ? ' <span class="hint">by ' + esc(mute.operatorName) + '</span>' : '') +
        '</div></div>');
      out.push('<div class="btn-row"><button class="btn primary sm" id="memberUnmuteBtn">解除禁言</button>' +
        '<span class="hint">机器人需是群管理员</span></div>');
    } else {
      out.push('<div class="field"><label for="memberMuteDuration">禁言时长</label>' +
        '<input id="memberMuteDuration" value="10m" placeholder="10m / 2h / 1d / 30d，留空默认 10 分钟">' +
        '<div class="hint">最短 1s，最长 30 天（QQ 官方上限）：30s / 10m / 2h / 1d / 7d / 30d，也认 10分钟、2小时、7天</div></div>' +
        '<div class="field"><label for="memberMuteReason">原因（可选，最多 50 字）</label>' +
        '<input id="memberMuteReason" maxlength="50" placeholder="例如：刷屏 / 广告"></div>' +
        '<div class="btn-row"><button class="btn danger sm" id="memberMuteBtn">禁言</button>' +
        '<span class="hint">机器人需是群管理员；群主/管理员也能提交，能否成功取决于 QQ 群权限</span></div>');
    }

    out.push('<div class="block-title">最近 14 天活跃</div>');
    var maxCount = Math.max.apply(null, [1].concat(d.activity.map(function (a) { return a.count; })));
    out.push('<div class="bars">' + d.activity.map(function (a) {
      var height = Math.max(3, Math.round(a.count / maxCount * 90));
      return '<div style="height:' + height + 'px" data-tip="' + esc(a.date) + ' · ' + a.count + ' 条"></div>';
    }).join('') + '</div>' +
      '<div class="bars-label"><span>' + esc(d.activity.length ? d.activity[0].date : '—') + '</span><span>近 30 天 ' + d.monthMessages + ' 条</span><span>' + esc(d.activity.length ? d.activity[d.activity.length - 1].date : '—') + '</span></div>');

    out.push('<div class="block-title">备注与标签</div>');
    out.push('<div class="field"><label for="memberNoteInput">备注</label><textarea id="memberNoteInput" style="min-height:62px" placeholder="例如：服主 / 建筑党 / 基岩主力">' + esc(d.profile.note) + '</textarea></div>' +
      '<div class="field"><label for="memberTagsInput">标签（逗号分隔，最多 12 个）</label><input id="memberTagsInput" value="' + esc(tags.join(', ')) + '" placeholder="服主, 建筑党, 管理员"></div>' +
      '<div class="btn-row"><label style="margin:0;display:flex;align-items:center;gap:5px"><input type="checkbox" id="memberFavInput" style="width:auto"' + (d.profile.favorite ? ' checked' : '') + '>收藏</label>' +
      '<button class="btn primary sm" id="memberSaveProfileBtn">保存备注</button></div>');

    var history = d.nameHistory || [];
    out.push('<div class="block-title">名称变更' + (history.length ? ' · 共 ' + history.length + ' 次' : '') + '</div>');
    out.push(history.length
      ? '<div class="detail-list">' + history.map(function (h) {
          var kind = h.scene === 'c2c' ? 'QQ 名字' : '群名片';
          return '<div class="detail-item"><span class="time">' + esc(shortTime(h.changedAt).slice(5, 16)) + '</span>' +
            '<span class="tag' + (h.scene === 'c2c' ? ' orange' : '') + '">' + esc(kind) + '</span>' +
            esc(h.oldName || '（空）') + ' <span class="hint">→</span> <b>' + esc(h.newName) + '</b></div>';
        }).join('') + '</div>'
      : '<div class="hint">还没有改过名（群名片和 QQ 名字分开记，同一种名字真的变了才记一次）</div>');

    var changes = d.changes || [];
    var FIELD_LABELS = {
      groupName: '群名片', c2cName: 'QQ 名字', name: '昵称', qqUin: 'QQ 号', joinAt: '入群时间',
      lastSpeakAt: '最后发言', qunRole: '群身份', inGroup: '群状态',
    };
    var SOURCE_LABELS = {
      official: '同步官方名单', qun: 'Q群导入', event: '进/退群事件', sync: '同步对账', kick: '后台踢出', message: '聊天',
    };
    out.push('<div class="block-title">资料变更历史（每项）' + (changes.length ? ' · ' + changes.length + ' 条' : '') + '</div>');
    if (!changes.length) {
      out.push('<div class="hint">还没有资料更新记录：点「⚡ 一键获取群成员」/「从 Q群 导入」/ 成员进出群之后，这里会把每个字段的「改前 → 改后」逐条列出来</div>');
    } else {
      var changeGroups = {};
      var changeOrder = [];
      changes.forEach(function (c) {
        if (!changeGroups[c.field]) { changeGroups[c.field] = []; changeOrder.push(c.field); }
        changeGroups[c.field].push(c);
      });
      out.push('<div class="detail-list">' + changeOrder.map(function (field) {
        var list = changeGroups[field];
        var rowsHtml = list.slice(0, 6).map(function (c) {
          return '<div class="detail-item"><span class="time">' + esc(shortTime(c.changedAt).slice(5, 16)) + '</span>' +
            '<span class="tag">' + esc(FIELD_LABELS[field] || field) + '</span>' +
            (c.groupName ? '<span class="tag ghost" title="群 OpenID ' + esc(c.groupOpenid || '') + '">' + esc(c.groupName) + '</span>' : '') +
            '<span class="hint">' + esc(c.oldValue || '（空）') + '</span> <span class="hint">→</span> <b>' + esc(c.newValue || '（空）') + '</b>' +
            '<span class="time">' + esc(SOURCE_LABELS[c.source] || c.source || '') + '</span></div>';
        }).join('');
        return rowsHtml + (list.length > 6
          ? '<div class="hint" style="padding-left:10px">… 还有 ' + (list.length - 6) + ' 条更早的记录</div>' : '');
      }).join('') + '</div>');
    }

    if (d.checkin) {
      out.push('<div class="block-title">签到 · 全站第 ' + d.checkinRank + ' 名</div>');
      out.push('<div class="detail-list"><div class="detail-item">最近签到 <b>' + esc(d.checkin.last || '—') + '</b> · 累计 <b>' + d.checkin.total + '</b> 次 · 可用积分 <b>' + d.checkin.points + '</b> · 已花 <b>' + (d.checkin.spentPoints || 0) + '</b> · 累计获得 <b>' + (d.checkin.earnedPoints != null ? d.checkin.earnedPoints : (d.checkin.points + (d.checkin.spentPoints || 0))) + '</b> · 钓鱼来源 <b>' + (d.checkin.fishPoints || 0) + '</b></div></div>');
    }

    out.push('<div class="block-title">MC 角色绑定</div>');
    out.push(d.bindings.length
      ? '<div class="detail-list">' + d.bindings.map(function (b) {
          return '<div class="detail-item"><span class="tag ' + (b.platform === 'java' ? 'green' : 'orange') + '">' + esc(b.platform) + '</span> <b>' + esc(b.playerName) + '</b> <span class="time">' + esc(b.uuid) + '</span></div>';
        }).join('') + '</div>'
      : '<div class="hint">还没有绑定 MC 角色</div>');

    out.push('<div class="block-title">常用命令</div>');
    out.push(d.commands.length
      ? '<div class="detail-list">' + d.commands.map(function (c) {
          return '<div class="detail-item"><b>/' + esc(c.command) + '</b> ×' + c.count + '<span class="time">' + esc(shortTime(c.lastUsed).slice(5, 16)) + '</span></div>';
        }).join('') + '</div>'
      : '<div class="hint">还没有命令调用记录</div>');

    out.push('<div class="block-title">最近发言</div>');
    out.push(d.recentMessages.length
      ? '<div class="detail-list">' + d.recentMessages.map(function (msg) {
          return '<div class="detail-item"><span class="time">' + esc(shortTime(msg.receivedAt).slice(5, 16)) + '</span>' + esc(String(msg.content || '').slice(0, 160)) + '</div>';
        }).join('') + '</div>'
      : '<div class="hint">没有入库发言</div>');

    if (d.violations.length) {
      out.push('<div class="block-title">违规记录</div>');
      out.push('<div class="detail-list">' + d.violations.map(function (v) {
        return '<div class="detail-item"><span class="time">' + esc(shortTime(v.createdAt).slice(5, 16)) + '</span><span class="tag red">' + esc(v.action) + '</span> ' + esc(v.reason) + '</div>';
      }).join('') + '</div>');
    }
    if (d.events.length) {
      out.push('<div class="block-title">相关事件</div>');
      out.push('<div class="detail-list">' + d.events.map(function (e) {
        return '<div class="detail-item"><span class="time">' + esc(shortTime(e.receivedAt).slice(5, 16)) + '</span><span class="tag">' + esc(e.eventType) + '</span> ' + esc(e.summary) + '</div>';
      }).join('') + '</div>');
    }
    if (Object.keys(d.gameStats).length) {
      out.push('<details style="margin-top:18px"><summary class="block-title" style="cursor:pointer">游戏战绩原始数据</summary><pre style="white-space:pre-wrap;word-break:break-all;font-size:11px">' + esc(JSON.stringify(d.gameStats, null, 2)) + '</pre></details>');
    }

    $('memberDrawerBody').innerHTML = out.join('');
    $('memberDrawerBody').querySelectorAll('[data-copy]').forEach(function (btn) {
      btn.onclick = function () {
        var text = btn.getAttribute('data-copy') || '';
        var done = function () { btn.textContent = '已复制'; setTimeout(function () { btn.textContent = '复制'; }, 1200); };
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).then(done).catch(function () { showAlert('复制失败，请手动选中复制：' + text, 'err'); });
        } else {
          showAlert('这个浏览器不支持一键复制，请手动复制：' + text);
        }
      };
    });
    $('memberSaveProfileBtn').onclick = function () {
      var openid = d.profile.openid;
      var scene = d.profile.scene;
      api('/api/member/profile', {
        method: 'POST',
        body: JSON.stringify({
          openid: openid, scene: scene,
          note: $('memberNoteInput').value,
          tags: $('memberTagsInput').value.split(/[,，\s]+/).filter(Boolean),
          favorite: $('memberFavInput').checked,
        }),
      }).then(function () {
        showAlert('备注已保存');
        loadMembers();
      }).catch(function (error) { showAlert(error.message, 'err'); });
    };

    var muteBtn = $('memberMuteBtn');
    if (muteBtn) {
      muteBtn.onclick = async function () {
        var target = openid || d.profile.openid;
        var duration = $('memberMuteDuration').value.trim();
        var reason = $('memberMuteReason').value.trim();
        muteBtn.disabled = true;
        try {
          await api('/api/mutes/mute', {
            method: 'POST',
            body: JSON.stringify({ memberOpenid: target, memberName: primary, duration: duration, reason: reason }),
          });
          showAlert('已禁言 ' + (primary || '该群友'));
          loadMutes();
          openMemberDetail(target, d.profile.scene);
        } catch (error) { showAlert(error.message, 'err'); muteBtn.disabled = false; }
      };
    }
    var unmuteBtn = $('memberUnmuteBtn');
    if (unmuteBtn) {
      unmuteBtn.onclick = async function () {
        var target = openid || d.profile.openid;
        unmuteBtn.disabled = true;
        try {
          await api('/api/mutes/unmute', {
            method: 'POST',
            body: JSON.stringify({ memberOpenid: target, memberName: m.name }),
          });
          showAlert('已解除 ' + (m.name || '该群友') + ' 的禁言');
          loadMutes();
          openMemberDetail(target, d.profile.scene);
        } catch (error) { showAlert(error.message, 'err'); unmuteBtn.disabled = false; }
      };
    }
  }
  function exportMembersCsv() {
    var headers = {};
    if (token) headers['X-Local-Token'] = token;
    fetch('/api/member/export.csv', { headers: headers }).then(function (res) {
      if (res.status === 401) { showLogin(); throw new Error('需要访问 Token'); }
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return res.blob();
    }).then(function (blob) {
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url; a.download = '群友档案.csv';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    }).catch(function (error) { showAlert(error.message, 'err'); });
  }

  async function loadUsage() {
    try {
      var data = await api('/api/usage?limit=200');
      $('usageBody').innerHTML = data.usage.map(function (item, index) {
        return '<tr><td>' + (index + 1) + '</td><td class="mono"><b>/' + esc(item.command) +
          '</b></td><td>' + esc(item.memberName || '未知群友') + '</td><td>' + esc(item.scene) +
          '</td><td class="mono">' + esc(String(item.usedAt).slice(11, 23)) + '</td></tr>';
      }).join('') || '<tr><td colspan="5">暂无命令调用记录</td></tr>';
    } catch (error) { showAlert(error.message, 'err'); }
  }

  async function loadLogs(page) {
    try {
      page = Math.max(0, page || 0);
      var query = recordQuery('log', page);
      if ($('logLevel').value) query.params.set('level', $('logLevel').value);
      var data = await api('/api/logs?' + query.params.toString());
      $('logBox').innerHTML = data.entries.map(function (e) {
        var fields = e.fields && Object.keys(e.fields).length ? ' ' + esc(JSON.stringify(e.fields)) : '';
        return '<div class="log-line"><span class="log-time">' + esc(String(e.time).slice(11, 23)) + '</span>' +
          '<span class="log-level ' + esc(e.level) + '">' + esc(e.level.toUpperCase()) + '</span>' +
          '<span class="log-msg">' + esc(e.message) + fields + (e.scope ? ' <span class="log-scope">[' + esc(e.scope) + ']</span>' : '') + '</span></div>';
      }).join('') || '<div class="log-line">没有符合条件的日志</div>';
      updatePager('log', page, query.limit, data.total || 0);
      if (page === 0) $('logBox').scrollTop = $('logBox').scrollHeight;
    } catch (error) { showAlert(error.message, 'err'); }
  }

