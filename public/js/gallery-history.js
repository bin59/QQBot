'use strict';

  // ---------- 图库 · 历史资源（消息记录里收到过的图片） ----------
  var galHist = [];
  var galHistBusy = false;

  function galHistCardHtml(item, idx) {
    var src = esc(item.url || '');
    var from = item.scene === 'c2c' ? '私聊' : (item.groupName || ('群 ' + String(item.groupOpenid || '').slice(-6)));
    var dims = item.width && item.height ? ' · ' + item.width + '×' + item.height : '';
    var meta = esc(from) + ' · ' + esc(item.authorName || '未知群友') + dims + '<br>' + esc(String(item.receivedAt || '').slice(5, 16));
    var done = item.imported || item.inGallery;
    var badge = item.imported ? '<span class="tag green">已导入</span>' : (item.inGallery ? '<span class="tag">已在图库</span>' : '');
    var btnText = item.importing ? '导入中…' : item.imported ? '已导入' : item.inGallery ? '已在图库' : '导入（仅链接）';
    var expInfo = '';
    if (item.expiresAt) {
      var expMs = Date.parse(String(item.expiresAt).replace(' ', 'T'));
      var expGone = isFinite(expMs) && expMs < Date.now();
      expInfo = '<br><span class="gal-exp' + (expGone ? ' expired' : '') + '" title="按 QQ 附件链接常见 2 小时有效期估算">'
        + (expGone ? '链接已过期' : '有效期至 ' + esc(String(item.expiresAt).slice(5, 16))) + '</span>';
    }
    var mt = String(item.mediaType || 'image');
    var mtLabel = item.mediaTypeLabel || (mt === 'video' ? '视频' : mt === 'audio' ? '语音' : mt === 'file' ? '文件' : '图片');
    return '<div class="gal-card' + (done ? ' off' : '') + '">'
      + '<div class="gal-shot">' + galThumbHtml({ url: item.local || item.url, mediaType: mt, name: item.filename }) + '</div>'
      + '<div class="gal-meta">' + badge + ' <span class="tag">' + esc(mtLabel) + '</span> ' + meta + expInfo + '</div>'
      + '<div class="gal-acts"><button class="btn sm primary" data-hidx="' + idx + '"' + (done || item.importing ? ' disabled' : '') + '>'
      + btnText + '</button></div></div>';
  }

  function renderGalHistory() {
    var box = $('galHistGrid');
    if (!galHist.length) {
      box.innerHTML = '<div class="guild-empty">没扫到媒体：消息记录里暂时没有附件（或改完后还没收到带附件的新消息）。</div>';
      $('galHistImportAll').disabled = true;
      return;
    }
    box.innerHTML = galHist.map(galHistCardHtml).join('');
    var pending = galHist.filter(function (x) { return !x.imported && !x.inGallery; }).length;
    $('galHistImportAll').disabled = pending === 0 || galHistBusy;
    $('galHistStatus').textContent = '共 ' + galHist.length + ' 张，待导入 ' + pending + ' 张';
  }

  async function scanGalHistory() {
    $('galHistGrid').innerHTML = '<div class="guild-empty">扫描消息记录里的图片…</div>';
    $('galHistStatus').textContent = '';
    try {
      var data = await api('/api/greeting/history?limit=60');
      galHist = data.items || [];
      $('galHistHint').textContent = '消息里收到过的媒体（图片 / 视频 / 语音 / 文件，按 url 去重，新的在前）';
      renderGalHistory();
    } catch (error) {
      $('galHistGrid').innerHTML = '<div class="guild-empty">扫描失败：' + esc(error.message) + '</div>';
    }
  }

  async function importGalHistoryItem(idx) {
    var item = galHist[idx];
    if (!item || item.importing || item.imported || item.inGallery) return;
    item.importing = true;
    renderGalHistory();
    try {
      var data = await api('/api/greeting/add', {
        method: 'POST',
        body: JSON.stringify({ url: item.url, kind: 'media', from: 'history', mediaType: item.mediaType || '', name: item.filename || '', expiresAt: item.expiresAt || '' }),
      });
      item.imported = true;
      showAlert('已加入图库（只记链接）'
        + (data.note ? '：' + data.note : '')
        + '\n要留到本地的话，在图库列表里勾选后点「缓存到磁盘」。');
      loadGallery();
    } catch (error) { showAlert(error.message, 'err'); }
    item.importing = false;
    renderGalHistory();
  }

  if ($('galHistScan')) {
    $('galHistScan').onclick = scanGalHistory;
    $('galHistGrid').onclick = function (event) {
      var btn = event.target.closest && event.target.closest('[data-hidx]');
      if (!btn) return;
      importGalHistoryItem(Number(btn.dataset.hidx));
    };
    $('galHistImportAll').onclick = async function () {
      var targets = [];
      galHist.forEach(function (x, i) { if (!x.imported && !x.inGallery) targets.push(i); });
      if (!targets.length) return;
      if (!await uiConfirm('把这 ' + targets.length + ' 个媒体导入图库？\n图片会下载转存（单张最大 8MB），视频 / 语音 / 文件只记链接，稍等一下…')) return;
      galHistBusy = true;
      renderGalHistory();
      var okN = 0;
      var failN = 0;
      for (var k = 0; k < targets.length; k += 1) {
        $('galHistStatus').textContent = '导入中 ' + (k + 1) + ' / ' + targets.length + '…';
        var item = galHist[targets[k]];
        try {
          await api('/api/greeting/add', {
            method: 'POST',
            body: JSON.stringify({ url: item.url, kind: 'media', from: 'history', mediaType: item.mediaType || '', name: item.filename || '', expiresAt: item.expiresAt || '' }),
          });
          item.imported = true;
          okN += 1;
        } catch (error) { failN += 1; }
        renderGalHistory();
      }
      galHistBusy = false;
      renderGalHistory();
      showAlert('导入完成：成功 ' + okN + ' 个' + (failN ? '，失败 ' + failN + ' 个' : ''));
      loadGallery();
    };
  }

  // 事件绑定
  navGroupsInit();
  document.querySelectorAll('.nav-item[data-tab]').forEach(function (btn) {
    btn.onclick = function () {
      if (btn.dataset.tab === 'server' && currentTab === 'server') {
        var willOpen = !$('navSubServer').classList.contains('open');
        if (willOpen) {
          // 手风琴：展开服务器子菜单时合上其它分组
          document.querySelectorAll('.nav-group.open').forEach(function (group) { group.classList.remove('open'); });
          navGroupSave();
        }
        if (navIsCollapsed()) navSetCollapsed(false);
        setServerSub(willOpen);
        return;
      }
      navExpandIfCollapsed();
      switchTab(btn.dataset.tab);
    };
  });
  document.querySelectorAll('[data-go]').forEach(function (btn) {
    btn.onclick = function () { switchTab(btn.dataset.go); };
  });

  var PERM_LABELS = { remove_member: '移出成员', recall_others_message: '撤回他人消息', at_all_members: '@全部成员' };
  var SCOPE_LABELS = { all: '全部消息', only_mention: '仅 @机器人 消息', mention_and_context: '@机器人 消息及上下文' };
  function ovShort(v) { var x = String(v || ''); return x ? x.slice(0, 8) + '…' : '接口未返回'; }
  function ovPerm(list) {
    if (!Array.isArray(list) || !list.length) return '无权限快照';
    return list.map(function (p) {
      var ok = p.group_authorized === undefined ? p.enabled : p.group_authorized;
      return (PERM_LABELS[p.permission] || p.permission || '未知') + (ok === undefined ? '' : ok ? '（已授权）' : '（未授权）');
    }).join('、');
  }
  function ovGroupId() {
    var v = $('ovGroupPick').value;
    if (!v) { showAlert('先在下拉里选个群', 'err'); return ''; }
    return v;
  }
  function ovLoadGroups() {
    api('/api/groups').then(function (data) {
      var sel = $('ovGroupPick');
      var old = sel.value;
      sel.innerHTML = '<option value="">选择群…</option>';
      (data.groups || []).forEach(function (g) {
        var opt = document.createElement('option');
        opt.value = g.groupOpenid;
        opt.textContent = g.displayName || ('群 ' + String(g.groupOpenid).slice(-6));
        sel.appendChild(opt);
      });
      sel.value = old;
    }).catch(function () {});
  }
  $('ovGroupStateBtn').onclick = function () {
    var g = ovGroupId(); if (!g) return;
    $('ovGroupOut').textContent = '查询中…';
    api('/api/groups/state?groupOpenid=' + encodeURIComponent(g)).then(function (data) {
      var info = data.info || {}, state = data.state || {};
      var lines = [
        '群名：' + (info.group_name || info.name || '接口未返回'),
        '群主：' + (info.owner_openid ? ovShort(info.owner_openid) : '接口未返回') + (info.owner_union_openid ? '（union ' + ovShort(info.owner_union_openid) + '）' : ''),
      ];
      if (info.union_group_openid) lines.push('群统一标识：' + ovShort(info.union_group_openid));
      if (state.admin_permissions !== undefined) lines.push('管理员权限：' + ovPerm(state.admin_permissions));
      if (state.allow_proactive_msg !== undefined) lines.push('主动消息：' + (state.allow_proactive_msg ? '允许' : '关闭'));
      if (state.recv_msg_setting !== undefined) lines.push('接收范围：' + (SCOPE_LABELS[state.recv_msg_setting] || state.recv_msg_setting));
      $('ovGroupOut').textContent = lines.join(String.fromCharCode(10));
    }).catch(function (error) { $('ovGroupOut').textContent = '失败：' + error.message; });
  };
  $('ovGroupAnnBtn').onclick = function () {
    var g = ovGroupId(); if (!g) return;
    $('ovGroupOut').textContent = '查询中…';
    api('/api/groups/announces?groupOpenid=' + encodeURIComponent(g) + '&limit=20').then(function (data) {
      var list = data.announces || [];
      if (!list.length) { $('ovGroupOut').textContent = '本群没有公告或入群须知'; return; }
      var lines = list.map(function (a, i) {
        var kind = a.type === 'instruction' ? '入群须知' : '公告';
        return (i + 1) + '. [' + kind + ']' + (a.pinned ? ' [置顶]' : '') + ' ' + String(a.content || '').replace(/\s+/g, ' ') +
          (a.type === 'instruction' ? '' : ' · ' + Number(a.read_count || 0) + ' 人已读') + String.fromCharCode(10) +
          '   ' + (a.publisher_name || '') + ' · ' + String(a.publish_time || '').replace('T', ' ').slice(0, 16);
      });
      if (data.nextCursor) lines.push('还有更多（接口支持游标分页）');
      $('ovGroupOut').textContent = lines.join(String.fromCharCode(10));
    }).catch(function (error) { $('ovGroupOut').textContent = '失败：' + error.message; });
  };
  ovLoadGroups();

  $('refreshBtn').onclick = function () { loadOverview(); showAlert('已刷新'); };
  $('reloadDataBtn').onclick = loadCountdowns;
  $('reloadEventsBtn').onclick = function () { loadEvents(0); };
  $('reloadMcBtn').onclick = loadMcBind;
  $('reloadGuildBtn').onclick = loadGuilds;
  $('guildFilter').oninput = renderGuildList;
  $('guildDetail').onclick = onGuildDetailClick;
  $('guildDetail').onchange = function (event) {
    var laneSel = event.target.closest('[data-gwar-lane]');
    if (!laneSel || !guildState.detail || !guildState.war || !guildState.war.war) return;
    guildWarPost('/api/guild/war/lane', {
      guildId: guildState.detail.guild.id,
      openid: laneSel.getAttribute('data-gwar-lane'),
      lane: laneSel.value
    });
  };
  $('guildListBody').onclick = function (event) {
    var item = event.target.closest('[data-guild-id]');
    if (item) loadGuildDetail(item.dataset.guildId);
  };
  $('mcFilter').onkeydown = function (event) { if (event.key === 'Enter') loadMcBind(); };
  $('mcBindForm').onsubmit = function (event) {
    event.preventDefault();
    var body = {
      qqOpenid: $('mcBindQq').value.trim(),
      platform: $('mcBindPlatform').value,
      playerName: $('mcBindName').value.trim(),
      uuid: $('mcBindUuid').value.trim()
    };
    api('/api/mc/binding/add', { method: 'POST', body: JSON.stringify(body) })
      .then(function (result) {
        showAlert(result.message || '添加成功');
        $('mcBindName').value = '';
        $('mcBindUuid').value = '';
        loadMcBind();
      })
      .catch(function (error) { showAlert(error.message, 'err'); });
  };
  $('mcQuotaForm').onsubmit = function (event) {
    event.preventDefault();
    var body = {
      qqOpenid: $('mcQuotaQq').value.trim(),
      javaLimit: Number($('mcQuotaJava').value),
      bedrockLimit: Number($('mcQuotaBedrock').value),
      note: $('mcQuotaNote').value.trim()
    };
    api('/api/mc/quota/set', { method: 'POST', body: JSON.stringify(body) })
      .then(function () { showAlert('名额已保存'); loadMcBind(); })
      .catch(function (error) { showAlert(error.message, 'err'); });
  };
  $('reloadMessagesBtn').onclick = function () { loadMessages(); };
  $('msgPruneBtn').onclick = async function () {
    var raw = await uiPrompt('清理超过多少天的消息附件 / 卡片 JSON？（正文永久保留；填 0 关闭策略）', '7');
    if (raw === null) return;
    var days = Number(raw);
    if (!isFinite(days) || days < 0 || days > 365) { showAlert('请输入 0 ~ 365 之间的天数', 'err'); return; }
    var pruneDays = Math.trunc(days);
    if (pruneDays > 0 && !await uiConfirm('确定删除超过 ' + pruneDays + ' 天的消息附件 / 卡片内容吗？消息正文会保留，删掉的内容无法恢复。')) return;
    try {
      var data = await api('/api/messages/prune', {
        method: 'POST', body: JSON.stringify({ olderThanDays: pruneDays }),
      });
      showAlert(data.retentionDays === 0
        ? '已关闭旧附件清理策略'
        : '已按 ' + data.retentionDays + ' 天策略清理：扫描 ' + (data.scanned || 0) + ' 条，清掉附件 JSON ' + (data.cleared || 0) + ' 条');
      loadMessages();
    } catch (error) { showAlert(error.message, 'err'); }
  };
  $('messageSearchBtn').onclick = function () { loadMessages(); };
  $('messageResetBtn').onclick = function () { resetRecord('message'); loadMessages(); };
  $('messagePageSize').onchange = function () { loadMessages(); };
  $('messageScene').onchange = function () { loadMessages(); };
  $('messageKeyword').onkeydown = function (event) { if (event.key === 'Enter') loadMessages(); };
  $('eventSearchBtn').onclick = function () { loadEvents(0); };
  $('eventResetBtn').onclick = function () { resetRecord('event'); loadEvents(0); };
  $('eventPrev').onclick = function () { loadEvents(recordPage.event - 1); };
  $('eventNext').onclick = function () { loadEvents(recordPage.event + 1); };
  $('eventPageSize').onchange = function () { loadEvents(0); };
  $('eventType').onchange = function () { loadEvents(0); };
  $('eventKeyword').onkeydown = function (event) { if (event.key === 'Enter') loadEvents(0); };
  $('reloadAiBtn').onclick = function () { loadAiLogs(recordPage.ai || 0); };
  $('aiSearchBtn').onclick = function () { loadAiLogs(0); };
  $('aiResetBtn').onclick = function () { resetRecord('ai'); loadAiLogs(0); };
  $('aiPrev').onclick = function () { loadAiLogs(Math.max(0, (recordPage.ai || 0) - 1)); };
  $('aiNext').onclick = function () { loadAiLogs((recordPage.ai || 0) + 1); };
  $('aiKeyword').addEventListener('keydown', function (event) { if (event.key === 'Enter') loadAiLogs(0); });
  $('aiUser').addEventListener('keydown', function (event) { if (event.key === 'Enter') loadAiLogs(0); });
  $('aiBody').onclick = function (event) {
    var tr = event.target.closest('tr[data-ai]');
    if (tr) showAiDetail(Number(tr.dataset.ai));
  };
  $('clearAiBtn').onclick = async function () {
    if (!await uiConfirm('确定清空全部 AI 对话记录吗？只删记录，不影响群友的对话记忆。')) return;
    try {
      var res = await api('/api/ai/logs/clear', { method: 'POST', body: '{}' });
      showAlert('已清空 ' + (res.deleted || 0) + ' 条 AI 记录');
      loadAiLogs(0);
    } catch (error) { showAlert(error.message, 'err'); }
  };
  $('reloadMembersBtn').onclick = loadMembers;
  $('reloadMutesBtn').onclick = loadMutes;
  $('cmdRunBtn').onclick = runCommandConsole;
  $('cmdClearBtn').onclick = function () { $('cmdOutput').textContent = '等待执行命令…'; };
  $('cmdTargetPick').onchange = function () { if (this.value) $('cmdTarget').value = this.value; };
  document.querySelectorAll('input[name="cmdScene"]').forEach(function (radio) {
    radio.onchange = function () { $('cmdTarget').value = ''; loadCmdTargets(); };
  });
  $('cmdInput').addEventListener('keydown', function (event) {
    if (event.key === 'Enter') {
      event.preventDefault();
      runCommandConsole();
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      if (cmdHistoryIndex > 0) {
        cmdHistoryIndex -= 1;
        $('cmdInput').value = cmdHistory[cmdHistoryIndex] || '';
      }
    } else if (event.key === 'ArrowDown') {
      event.preventDefault();
      if (cmdHistoryIndex < cmdHistory.length - 1) {
        cmdHistoryIndex += 1;
        $('cmdInput').value = cmdHistory[cmdHistoryIndex] || '';
      } else {
        cmdHistoryIndex = cmdHistory.length;
        $('cmdInput').value = '';
      }
    }
  });
  $('memberSearch').oninput = function () { resetMemberPage(); renderMemberTable(); };
  $('memberSort').onchange = function () { resetMemberPage(); loadMembers(); };
  $('memberFavOnly').onchange = function () { resetMemberPage(); renderMemberTable(); };
  $('memberBoundOnly').onchange = function () { resetMemberPage(); renderMemberTable(); };
  $('memberExportBtn').onclick = exportMembersCsv;
  // 用官方名单对账：新人补档 + 官方没有的人标成已退群（进群/退群事件没订阅时的兜底）
  $('memberSyncBtn').onclick = async function () {
    var btn = $('memberSyncBtn');
    var scope = scopeGroup($('memberScope').value);
    btn.disabled = true;
    btn.textContent = '同步中…';
    try {
      var result = await api('/api/members/sync', {
        method: 'POST',
        body: JSON.stringify(scope ? { groupOpenid: scope } : { allGroups: true }),
      });
      groupCache = [];
      await loadMembers();
      var scopeText = scope ? '「' + groupLabelOf(scope) + '」' : (result.groups || 1) + ' 个群';
      var failed = (result.failed || []).length;
      showAlert(
        '已对齐 ' + scopeText + '（官方名单 ' + (result.fetched || 0) + ' 人）\n' +
        '新增 ' + (result.added || 0) + ' 人，标记退群 ' + (result.left || 0) + ' 人' +
        (failed ? '\n' + failed + ' 个群拉取失败（机器人可能不在群里）' : ''),
        failed ? 'err' : '',
      );
    } catch (error) { showAlert(error.message, 'err'); }
    btn.disabled = false;
    btn.textContent = '同步群成员';
  };

  // 一键修复历史错标：恢复在群 + 回填 QQ 号 + 合并 qun:QQ号 占位同人
  $('memberRepairBtn').onclick = async function () {
    var btn = $('memberRepairBtn');
    var scope = scopeGroup($('memberScope').value);
    var scopeText = scope ? '当前群「' + groupLabelOf(scope) + '」' : '全部群';
    if (!await uiConfirm('修复' + scopeText + '的历史错标？\n把有发言/近 30 天活跃却被标「已退出」的人改回在群，并按本群/跨群名片与 qun:QQ号 占位回填 QQ 号、合并同人占位档案。')) return;
    btn.disabled = true;
    btn.textContent = '修复中…';
    try {
      var res = await api('/api/members/repair', {
        method: 'POST',
        body: JSON.stringify(scope ? { groupOpenid: scope } : { allGroups: true }),
      });
      groupCache = [];
      await loadMembers();
      showAlert('修复完成：恢复在群 ' + (res.rejoined || 0) + ' 人 · 回填 QQ 号 ' + (res.qqBackfilled || 0) +
        ' 人 · 合并占位 ' + (res.placeholdersMerged || 0) + ' 人');
    } catch (error) { showAlert(error.message, 'err'); }
    btn.disabled = false;
    btn.textContent = '🔧 修复错标与 QQ 号';
  };
