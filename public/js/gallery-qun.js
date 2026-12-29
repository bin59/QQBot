'use strict';

  // ---------- Q 群管家（qun.qq.com）导入 ----------
  var QUN_COOKIE_KEY = 'qqbot.qun.cookie';
  var QUN_GROUPCODE_KEY = 'qqbot.qun.groupcode';
  /** 前端只用来做「识别提示」，真正的归一在服务端 parseCookieInput 里 */
  function qunCookieInfo(raw) {
    var text = String(raw || '').replace(/\r/g, '\n').trim().replace(/^[`"']+|[`"']+$/g, '');
    var lines = text ? text.split('\n').map(function (line) { return line.trim(); }).filter(Boolean) : [];
    var hit = null;
    for (var i = 0; i < lines.length; i += 1) {
      if (/^cookie\s*:/i.test(lines[i])) { hit = lines[i].replace(/^cookie\s*:\s*/i, ''); break; }
    }
    var joined = (hit || lines.join('; ')).trim();
    var map = {};
    joined.split(';').forEach(function (part) {
      var at = part.indexOf('=');
      if (at <= 0) return;
      var key = part.slice(0, at).trim().toLowerCase();
      if (!(key in map)) map[key] = part.slice(at + 1).trim();
    });
    var uin = String(map.uin || map.o_uin || map.p_uin || map.uin2 || '').replace(/^o/i, '').replace(/\D/g, '');
    var skey = map.skey || map.p_skey || map.skey2 || '';
    return { uin: uin, skey: skey, hasCookie: !!joined };
  }
  function maskSkey(value) {
    var text = String(value || '');
    if (text.length <= 8) return text ? text.slice(0, 2) + '***' : '';
    return text.slice(0, 4) + '…' + text.slice(-3);
  }
  function renderQunCookieHint() {
    var box = $('qunCookieHint');
    if (!box) return;
    var raw = $('qunCookie').value;
    var info = qunCookieInfo(raw);
    if (!info.hasCookie) {
      box.className = 'qun-cookie-hint';
      box.textContent = '还没填。点上面「打开 Q群管家」登录，抄一行 Cookie 过来就行。';
      return;
    }
    var parts = [];
    if (info.uin) parts.push('QQ ' + info.uin);
    if (info.skey) parts.push('skey ' + maskSkey(info.skey));
    if (info.uin && info.skey) {
      box.className = 'qun-cookie-hint ok';
      box.innerHTML = '已识别：<span class="mono">' + esc(parts.join(' · ')) + '</span>，可以点「检查登录」或直接「拉取并导入」';
    } else {
      box.className = 'qun-cookie-hint bad';
      box.innerHTML = '识别到 <span class="mono">' + esc(parts.join(' · ') || '空') + '</span>，还缺 ' +
        (!info.uin ? '<span class="mono">uin</span> ' : '') + (!info.skey ? '<span class="mono">skey</span>' : '') +
        '：要复制 Cookie <b>整行</b>，不是某一段';
    }
  }
  function qunGroupCodeValue() {
    var typed = $('qunGroupCode').value.trim();
    if (typed) return typed;
    var option = $('qunGroup').selectedOptions && $('qunGroup').selectedOptions[0];
    return option ? (option.getAttribute('data-code') || '') : '';
  }
  // 群号记在本机，下次打开面板不用重敲
  function rememberQunGroupCode() {
    var code = $('qunGroupCode').value.trim();
    try {
      if (/^\d{5,12}$/.test(code)) localStorage.setItem(QUN_GROUPCODE_KEY, code);
      else localStorage.removeItem(QUN_GROUPCODE_KEY);
    } catch (error) { /* 隐身模式下存不了，忽略 */ }
  }
  function recallQunGroupCode() {
    try { return localStorage.getItem(QUN_GROUPCODE_KEY) || ''; } catch (error) { return ''; }
  }
  function openQunTarget() {
    var code = qunGroupCodeValue();
    window.open('https://qun.qq.com/member.html' + (code ? '#gid=' + encodeURIComponent(code) : ''), '_blank', 'noopener');
  }
  async function readClipboardToCookie() {
    try {
      if (!navigator.clipboard || !navigator.clipboard.readText) throw new Error('no-api');
      var text = await navigator.clipboard.readText();
      if (!text || !text.trim()) throw new Error('剪贴板是空的');
      $('qunCookie').value = text.trim();
      renderQunCookieHint();
    } catch (error) {
      showAlert('读不到剪贴板：浏览器要 https / localhost 才允许，手动 Ctrl+V 贴进来也一样' +
        (error && error.message === '剪贴板是空的' ? '（现在是空的）' : ''), 'err');
    }
  }
  function qunBknValue() {
    var raw = ($('qunBkn') && $('qunBkn').value || '').trim();
    if (!raw) return undefined;
    var num = Number(raw);
    return Number.isFinite(num) && num > 0 ? Math.trunc(num) : undefined;
  }
  async function probeQunLogin() {
    var groupOpenid = qunSelectedGroup();
    var cookie = $('qunCookie').value.trim();
    var curlText = ($('qunCurl').value || '').trim();
    if (!groupOpenid) { showAlert('先选一个群', 'err'); return; }
    if (!cookie && !curlText) { showAlert('先把 Cookie 贴上（或粘一段 cURL）', 'err'); return; }
    var btn = $('qunProbeBtn');
    btn.disabled = true;
    var label = btn.textContent;
    btn.textContent = '检查中…';
    try {
      var data = await api('/api/members/qun/probe', {
        method: 'POST',
        body: JSON.stringify({ groupOpenid: groupOpenid, groupCode: qunGroupCodeValue(), cookie: cookie, bkn: qunBknValue(), curl: curlText }),
      });
      var sample = (data.sample || []).map(function (row) {
        return esc(row.label || row.uin) + (row.uin ? '（' + esc(row.uin) + '）' : '');
      }).join('、');
      $('qunProbeResult').innerHTML = '<div class="qun-probe">' +
        (data.total
          ? '登录可用 · 群 <b>' + esc(data.groupCode) + '</b> 共 <b>' + guildNum(data.total) + '</b> 人' +
            (data.uin ? '，当前 QQ <b>' + esc(data.uin) + '</b>' : '') + (sample ? '<br>前几位：' + sample : '')
          : '<span style="color:var(--red)">登录通了，但接口回 <b>0 人</b>：' + esc(data.hint || '群号或权限不对') + '</span>') +
        (data.debug ? '<br><span class="mono" style="color:var(--muted)">' + esc(data.debug) + '</span>' : '') +
        '</div>';
    } catch (error) {
      var detail = error.data && error.data.debug;
      $('qunProbeResult').innerHTML = '<div class="qun-probe" style="color:var(--red)">' + esc(error.message) +
        (detail ? '<br><span class="mono" style="color:var(--muted)">' + esc(detail) + '</span>' : '') + '</div>';
    }
    btn.disabled = false;
    btn.textContent = label;
  }
  function syncQunRemember() {
    try {
      if ($('qunRemember').checked) localStorage.setItem(QUN_COOKIE_KEY, $('qunCookie').value);
      else localStorage.removeItem(QUN_COOKIE_KEY);
    } catch (error) { /* 隐身模式下存不了，忽略 */ }
  }
  function qunSelectedGroup() {
    var select = $('qunGroup');
    var option = select && select.selectedOptions && select.selectedOptions[0];
    return (option && option.value) || '';
  }
  function syncQunGroupCode() {
    var select = $('qunGroup');
    var option = select && select.selectedOptions && select.selectedOptions[0];
    var code = option ? (option.getAttribute('data-code') || '') : '';
    if (code) {
      // 群记录里有群号就以它为准，顺手记下来
      $('qunGroupCode').value = code;
      rememberQunGroupCode();
    } else if (!$('qunGroupCode').value.trim()) {
      // 群还没存群号：回填上次手填过的
      $('qunGroupCode').value = recallQunGroupCode();
    }
  }
  async function openQunImport() {
    var panel = $('qunImportPanel');
    panel.hidden = false;
    var list = await fetchGroups();
    var keep = qunSelectedGroup() || scopeGroup($('memberScope').value) || '';
    $('qunGroup').innerHTML = list.length
      ? list.map(function (g) {
        return '<option value="' + esc(g.groupOpenid) + '" data-code="' + esc(g.groupCode || '') + '">' +
          esc(groupLabel(g)) + (g.groupCode ? '（' + esc(g.groupCode) + '）' : '') + '</option>';
      }).join('')
      : '<option value="">（还没有群记录，先在群里正常聊一句）</option>';
    if (keep) $('qunGroup').value = keep;
    syncQunGroupCode();
    $('qunResult').innerHTML = '';
    $('qunProbeResult').innerHTML = '';
    try {
      var saved = localStorage.getItem(QUN_COOKIE_KEY);
      if (saved && !$('qunCookie').value.trim()) {
        $('qunCookie').value = saved;
        $('qunRemember').checked = true;
      }
    } catch (error) { /* ignore */ }
    renderQunCookieHint();
    if (panel.scrollIntoView) panel.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
  function renderQunResult(data, dryRun) {
    var result = data.result || {};
    var cells = [
      ['名单人数', result.fetched], ['新建档案', result.added], ['认领老档案', result.claimed],
      ['补 QQ 号', result.updated], ['改回在群', result.rejoined], ['标成退群', result.left],
    ];
    var html = '<div class="qun-stat">' + cells.map(function (cell) {
      return '<div>' + cell[0] + '<b>' + guildNum(cell[1]) + '</b></div>';
    }).join('') + '</div>';
    if (data.warning) html += '<div class="hint" style="color:var(--orange)">' + esc(data.warning) + '</div>';
    if (!result.fetched) {
      html += '<div class="hint" style="color:var(--red)">一条都没认出来。' +
        (data.pulled ? '' : '检查登录能用、拉取却是 0，基本是<b>接口没给成员</b>——群号不对，或者当前登录的 QQ 不是这个群的管理员。') +
        '可以先用方式②把名单贴进来，效果一样。</div>';
    }
    if (data.debug) {
      html += '<div class="qun-probe"><b>接口原话</b>（排错用，可以整段发我）：<br><span class="mono">' +
        esc(data.debug) + '</span></div>';
    }
    if (data.pulled) {
      html += '<div class="hint">Q 群名单 ' + guildNum(data.pulled) + ' 人' +
        (data.complete === false ? '（这次没拉全，可继续分批导入）' : '') + '</div>';
    }
    if (data.session && !dryRun) {
      html += '<div class="hint" style="color:var(--accent)">已累积 ' + guildNum(data.session.uins) + ' 人 / ' +
        data.session.batches + ' 次导入。全部导完后点「✅ 全部导入完成，统一标记退群」，才算一次完整对账。</div>';
    }
    var samples = result.samples || [];
    if (samples.length) {
      html += '<div class="qun-sample">前 ' + samples.length + ' 条：' + samples.map(function (row) {
        var tag = row.action === 'added' ? '新建' : row.action === 'claimed' ? '认领' : '更新';
        return '<code>' + esc(row.label) + '</code>（' + tag + ' · ' + esc(row.uin) + '）';
      }).join('、') + '</div>';
    }
    html += dryRun
      ? '<div class="hint" style="color:var(--orange)">这是预览，一行都没写进去。确认没问题就取消勾选「只预览不写库」再点一次。</div>'
      : '<div class="hint">已经写进档案，列表马上刷新。</div>';
    $('qunResult').innerHTML = html;
  }
  var qunReconcileBtn = $('qunReconcileBtn');
  if (qunReconcileBtn) qunReconcileBtn.onclick = async function () {
    var groupOpenid = qunSelectedGroup();
    if (!groupOpenid) { showAlert('先选一个群', 'err'); return; }
    if (!await uiConfirm('按累积的全部导入名单统一标记本群已退出的人？只影响当前这个群，其他群不受影响。')) return;
    qunReconcileBtn.disabled = true;
    try {
      var res = await api('/api/members/qun/import', {
        method: 'POST', body: JSON.stringify({ action: 'reconcile', groupOpenid: groupOpenid })
      });
      $('qunResult').innerHTML = '<div class="hint" style="color:var(--accent)">' +
        '已按累积的 ' + guildNum(res.fetched || 0) + ' 人名单（' + (res.batches || 0) + ' 次导入）统一对账：' +
        (res.skipped ? esc(res.skipped) : '本群标记已退出 ' + (res.left || 0) + ' 人') + '</div>';
      groupCache = [];
      await loadMembers();
    } catch (error) { showAlert(error.message, 'err'); }
    finally { qunReconcileBtn.disabled = false; }
  };

  async function runQunImport(kind) {
    var groupOpenid = qunSelectedGroup();
    if (!groupOpenid) { showAlert('先选一个群', 'err'); return; }
    var dryRun = $('qunDryRun').checked;
    var payload = {
      groupOpenid: groupOpenid,
      groupCode: $('qunGroupCode').value.trim(),
      dryRun: dryRun,
    };
    var btn = kind === 'cookie' ? $('qunPullBtn') : $('qunTextBtn');
    var label = btn.textContent;
    btn.disabled = true;
    btn.textContent = '处理中…';
    try {
      var data;
      if (kind === 'cookie') {
        payload.cookie = $('qunCookie').value.trim();
        payload.bkn = qunBknValue();
        payload.curl = ($('qunCurl').value || '').trim();
        if (!payload.cookie && !payload.curl) throw new Error('贴 Cookie 或粘一段 cURL，至少给一个');
        data = await api('/api/members/qun/pull', { method: 'POST', body: JSON.stringify(payload) });
      } else {
        payload.text = $('qunText').value;
        data = await api('/api/members/qun/import', { method: 'POST', body: JSON.stringify(payload) });
      }
      renderQunResult(data, dryRun);
      if (!dryRun) { syncQunRemember(); groupCache = []; await loadMembers(); }
    } catch (error) {
      var detail = error.data && error.data.debug;
      $('qunResult').innerHTML = '<div class="hint" style="color:var(--red)">' + esc(error.message) +
        (detail ? '<br><span class="mono" style="color:var(--muted)">' + esc(detail) + '</span>' : '') + '</div>';
    }
    btn.disabled = false;
    btn.textContent = label;
  }
  $('memberQunBtn').onclick = openQunImport;
  $('qunImportClose').onclick = function () { $('qunImportPanel').hidden = true; };
  $('qunGroup').onchange = syncQunGroupCode;
  $('qunGroupCode').addEventListener('input', rememberQunGroupCode);
  $('qunCookie').addEventListener('input', renderQunCookieHint);
  $('qunOpenBtn').onclick = openQunTarget;
  $('qunPasteBtn').onclick = readClipboardToCookie;
  $('qunProbeBtn').onclick = probeQunLogin;
  $('qunRemember').onchange = syncQunRemember;
  $('qunPullBtn').onclick = function () { runQunImport('cookie'); };
  $('qunTextBtn').onclick = function () { runQunImport('text'); };
  Array.prototype.forEach.call(document.querySelectorAll('[data-qunmode]'), function (btn) {
    btn.onclick = function () {
      var mode = btn.getAttribute('data-qunmode');
      Array.prototype.forEach.call(document.querySelectorAll('[data-qunmode]'), function (item) {
        item.classList.toggle('active', item === btn);
      });
      Array.prototype.forEach.call(document.querySelectorAll('[data-qunbody]'), function (body) {
        body.hidden = body.getAttribute('data-qunbody') !== mode;
      });
    };
  });
  $('memberGroupNamesBtn').onclick = async function () {
    var btn = $('memberGroupNamesBtn');
    btn.disabled = true;
    try {
      var result = await api('/api/groups/refresh', { method: 'POST', body: '{}' });
      groupCache = [];
      groupNamesTried = true;
      await loadMembers();
      var updated = (result && result.updated) || [];
      showAlert(updated.length
        ? '已刷新 ' + updated.length + ' 个群名：' + updated.map(function (g) { return g.name; }).join('、')
        : '没拿到群名，先确认机器人还在群里、且有群信息权限', updated.length ? '' : 'err');
    } catch (error) { showAlert(error.message, 'err'); }
    btn.disabled = false;
  };
  $('reloadFortuneBtn').onclick = loadFortune;
  $('ftBoardLimit').onchange = loadFortuneBoard;
  var ftBoardTimer = 0;
  $('ftBoardKeyword').oninput = function () {
    clearTimeout(ftBoardTimer);
    ftBoardTimer = setTimeout(loadFortuneBoard, 220);
  };
  $('ftBoardKeyword').onkeydown = function (event) { if (event.key === 'Enter') loadFortuneBoard(); };
  $('ftBoardBody').addEventListener('click', function (event) {
    var tr = event.target.closest('tr[data-ft-openid]');
    if (tr) loadFortuneMember(tr.getAttribute('data-ft-openid'));
  });
  var ftLookupPicker = createMemberPicker({
    input: $('ftLookupInput'),
    menu: $('ftLookupMenu'),
    onPick: function (item) {
      var name = item.name || item.groupName || item.c2cName || '群友';
      $('ftLookupInput').value = name;
      loadFortuneMember(item.openid, name);
    }
  });
