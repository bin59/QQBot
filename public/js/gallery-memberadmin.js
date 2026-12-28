'use strict';

  // ---- 群友档案 v2：一键获取群成员 / 勾选批量踢出 / 按维度筛人踢出 ----
  $('memberFetchAllBtn').onclick = async function () {
    var btn = $('memberFetchAllBtn');
    var scope = scopeGroup($('memberScope').value);
    btn.disabled = true;
    btn.textContent = '获取中…';
    try {
      var result = await api('/api/members/sync', {
        method: 'POST',
        body: JSON.stringify(scope ? { groupOpenid: scope } : { allGroups: true }),
      });
      groupCache = [];
      await loadMembers();
      var failed = (result.failed || []).length;
      showAlert(
        '已获取 ' + (scope ? '「' + groupLabelOf(scope) + '」' : (result.groups || 1) + ' 个群') + ' 的成员名单（官方 ' + (result.fetched || 0) + ' 人）\n' +
        '新增 ' + (result.added || 0) + ' 人 · 标记已退出 ' + (result.left || 0) + ' 人 · 资料变更已写进「资料变更历史」' +
        (failed ? '\n' + failed + ' 个群拉取失败（机器人可能不在群里 / 没权限）' : ''),
        failed ? 'err' : '',
      );
    } catch (error) { showAlert(error.message, 'err'); }
    btn.disabled = false;
    btn.textContent = '⚡ 一键获取群成员';
  };
  $('memberKickBtn').onclick = function () {
    var items = memberPickedList().map(function (p) { return { openid: p.openid, name: p.name }; });
    openKickConfirm($('kickGroup').value, items);
  };
  $('memberPickClearBtn').onclick = function () { memberPicked = {}; renderMemberTable(); };
  $('kickPreviewBtn').onclick = kickPreview;
  if ($('kickGroup')) $('kickGroup').onchange = function () { kickLoadActivities(''); };
  $('kickClearBtn').onclick = function () {
    ['kickLastSpeakDays', 'kickLastSeenDays', 'kickJoinedBeforeDays', 'kickMaxMessages', 'kickMaxPoints', 'kickLastMcOnlineDays']
      .forEach(function (id) { $(id).value = ''; });
    $('kickNeverSpoke').checked = false;
    $('kickActivity').value = '';
    kickResetResult();
  };
  $('kickSelectedBtn').onclick = function () {
    var items = kickCandidateRows.filter(function (r) { return kickCandidatePicked[r.openid]; })
      .map(function (r) { return { openid: r.openid, name: r.name }; });
    openKickConfirm($('kickGroup').value, items);
  };
  ['kickPickAll', 'kickPickAllHead'].forEach(function (id) {
    var el = $(id);
    if (el) el.onchange = function () { kickToggleAll(el.checked); };
  });
  $('kickCancelBtn').onclick = function () { kickPending = null; $('kickConfirmBox').hidden = true; };
  $('kickDoBtn').onclick = async function () {
    if (!kickPending) return;
    var confirmText = $('kickConfirmText').value.trim();
    if (confirmText !== (kickMeta.confirmText || '确认踢出')) {
      showAlert('请输入「' + (kickMeta.confirmText || '确认踢出') + '」完成二次确认', 'err');
      $('kickConfirmText').focus();
      return;
    }
    var btn = $('kickDoBtn');
    btn.disabled = true;
    btn.textContent = '踢出中…';
    try {
      var data = await api('/api/members/kick', {
        method: 'POST',
        body: JSON.stringify({
          groupOpenid: kickPending.groupOpenid,
          openids: kickPending.items.map(function (it) { return it.openid; }),
          confirm: confirmText,
          password: $('kickPasswordInput').value,
        }),
      });
      var removed = data.removed || [];
      var failed = data.failed || [];
      var msg = '已踢出 ' + removed.length + ' 人（官方分 ' + (data.batches || 0) + ' 批，每批最多 20 人）';
      if (failed.length) {
        msg += '\n失败 ' + failed.length + ' 人：' + failed.slice(0, 3).map(function (f) {
          return String(f.openid).slice(0, 10) + '… ' + f.error;
        }).join('；');
      }
      showAlert(msg, failed.length ? 'err' : '');
      $('kickConfirmHint').textContent = msg;
      if (failed.length === 0) $('kickConfirmBox').hidden = true;
      kickPending = null;
      memberPicked = {};
      kickCandidatePicked = {};
      kickRenderCandidates();
      loadMembers();
    } catch (error) {
      showAlert(error.message, 'err');
    }
    btn.disabled = false;
    btn.textContent = '确认执行踢出';
  };
  $('kickPasswordSaveBtn').onclick = async function () {
    var value = $('kickPasswordSet').value.trim();
    var btn = $('kickPasswordSaveBtn');
    btn.disabled = true;
    try {
      var data = await api('/api/settings', { method: 'POST', body: JSON.stringify({ memberAdmin: { kickPassword: value } }) });
      var set = !!(data.settings && data.settings.memberAdmin && data.settings.memberAdmin.kickPassword);
      $('kickPasswordHint').textContent = set ? '已设置：踢人时必须输入密码' : '未设置：只需输入「确认踢出」';
      kickMeta.passwordRequired = set;
      $('kickPasswordSet').value = '';
      showAlert(set ? '踢人确认密码已保存' : '踢人确认密码已清除');
    } catch (error) { showAlert(error.message, 'err'); }
    btn.disabled = false;
  };

