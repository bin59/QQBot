'use strict';

  // ---- 新人入群欢迎：配置 / 预览 / 统计 / 最近入群 ----
  var wcState = { groups: [], picked: [], testGroups: [] };

  function wcPicked() {
    return Array.prototype.slice.call(document.querySelectorAll('#wcGroups input:checked'))
      .map(function (input) { return input.value; });
  }

  function wcFormValues() {
    return {
      enabled: $('wcEnabled').value === '1',
      buttons: $('wcButtons').value === '1',
      title: $('wcTitle').value.trim(),
      greeting: $('wcGreeting').value.trim(),
      notes: $('wcNotes').value.trim(),
      image: $('wcImage').value.trim(),
      groups: wcPicked(),
    };
  }

  function wcRenderGroups() {
    var box = $('wcGroups');
    if (!wcState.groups.length) {
      box.innerHTML = '<span class="hint">还没见到任何群，去「消息记录 / 群目录」刷新一下再试</span>';
    } else {
      box.innerHTML = wcState.groups.map(function (group) {
        var id = group.groupOpenid;
        return '<label><input type="checkbox" value="' + esc(id) + '"' +
          (wcState.picked.indexOf(id) >= 0 ? ' checked' : '') + '> ' +
          esc(group.displayName || group.name || ('群 ' + id.slice(-6))) + '</label>';
      }).join('');
    }
    var sel = $('wcTestGroup');
    var current = sel.value;
    sel.innerHTML = '<option value="">选个群…</option>' + wcState.groups.map(function (group) {
      var id = group.groupOpenid;
      return '<option value="' + esc(id) + '">' + esc(group.displayName || group.name || ('群 ' + id.slice(-6))) + '</option>';
    }).join('');
    if (wcState.groups.some(function (g) { return g.groupOpenid === current; })) sel.value = current;
  }

  function wcFillConfig(settings) {
    $('wcEnabled').value = settings.enabled ? '1' : '0';
    $('wcButtons').value = settings.buttons === false ? '0' : '1';
    $('wcTitle').value = settings.title || '';
    $('wcGreeting').value = settings.greeting || '';
    $('wcNotes').value = settings.notes || '';
    $('wcImage').value = settings.image || '';
    wcState.picked = (settings.groups || []).slice();
  }

  function wcShowPreview(preview) {
    $('wcPreviewBox').textContent = (preview && preview.markdown) || '—';
    var notes = [];
    if (preview && preview.buttons === 0) notes.push('当前不发按钮');
    if (preview && preview.imageNeedsBase) notes.push('配图是本站路径但还没配「媒体基址」：发的时候会自动不带图');
    else if (preview && preview.imageUrl) notes.push('配图：' + preview.imageUrl);
    $('wcPreviewHint').textContent = notes.join(' · ');
  }

  async function loadWelcome() {
    try {
      var data = await api('/api/welcome/overview');
      wcState.groups = data.groups || [];
      wcFillConfig(data.settings || {});
      wcRenderGroups();
      var stats = data.stats || {};
      $('wcState').textContent = (data.settings && data.settings.enabled)
        ? ('开启中 · ' + (stats.activeGroups ?? 0) + ' 个群会发')
        : '已关闭';
      $('wcStatToday').textContent = String(stats.todayJoins ?? 0);
      $('wcStatTotal').textContent = String(stats.totalJoins ?? 0);
      $('wcStatActive').textContent = String(stats.activeGroups ?? 0) + ' / ' + String(stats.groups ?? 0);
      $('wcStatScope').textContent = stats.scopeAll ? '所有群都发（未指定群）' : '只在勾选的群里发';
      var recent = data.recent || [];
      $('wcStatLast').textContent = recent.length ? String(recent[0].receivedAt || '—').slice(5, 16) : '暂无记录';
      $('wcRecentBody').innerHTML = recent.map(function (row) {
        return '<tr><td class="mono">' + esc(row.receivedAt || '') + '</td><td>' + esc(row.groupName || '—') +
          '</td><td>' + esc(row.name || '群友') + ' <span class="hint mono">' + esc(String(row.userOpenid || '').slice(0, 10)) + '…</span></td></tr>';
      }).join('') || '<tr><td colspan="3">还没有新人进群的记录（或者事件里没收到 GROUP_MEMBER_ADD）</td></tr>';
      wcShowPreview(data.preview || {});
      $('wcHint').textContent = '';
    } catch (error) { showAlert(error.message, 'err'); }
  }

  async function saveWelcomeConfig() {
    var payload = { welcome: wcFormValues() };
    try {
      var result = await api('/api/settings', { method: 'POST', body: JSON.stringify(payload) });
      wcState.picked = (result.settings && result.settings.welcome && result.settings.welcome.groups || []).slice();
      $('wcHint').textContent = '已保存：' + (payload.welcome.enabled ? '开启' : '关闭') + ' · ' +
        (payload.welcome.groups.length ? (payload.welcome.groups.length + ' 个群') : '所有群');
      await loadWelcome();
      $('wcHint').textContent = '已保存 ✅ 新人进群就会按这份发';
    } catch (error) {
      $('wcHint').textContent = error.message;
      showAlert(error.message, 'err');
    }
  }

  async function previewWelcome() {
    try {
      var data = await api('/api/welcome/preview', { method: 'POST', body: JSON.stringify({ welcome: wcFormValues() }) });
      wcShowPreview(data);
      $('wcHint').textContent = '这是预览（还没保存）';
    } catch (error) {
      $('wcHint').textContent = error.message;
      showAlert(error.message, 'err');
    }
  }

  async function sendWelcomeTest() {
    var groupOpenid = $('wcTestGroup').value;
    if (!groupOpenid) { showAlert('先选一个群', 'err'); return; }
    try {
      var data = await api('/api/welcome/test', { method: 'POST', body: JSON.stringify({ groupOpenid: groupOpenid }) });
      $('wcHint').textContent = '已发示例欢迎卡到群（' + (data.mode === 'markdown' ? 'Markdown + 按钮' : '纯文本') + '）✅';
    } catch (error) {
      $('wcHint').textContent = error.message;
      showAlert(error.message, 'err');
    }
  }

  $('reloadWelcomeBtn').onclick = loadWelcome;
  $('wcSaveBtn').onclick = saveWelcomeConfig;
  $('wcPreviewBtn').onclick = previewWelcome;
  $('wcTestBtn').onclick = sendWelcomeTest;
  $('wcGroups').onchange = function () { wcState.picked = wcPicked(); };

// ---- 海龟汤（群玩法 → 🕵️ 海龟汤） ----
  var soupLibState = { page: 0, size: 20, q: '', total: 0 };

  function soupStatusLabel(status) {
    if (status === 'playing') return { text: '进行中', cls: 'green' };
    if (status === 'solved') return { text: '已猜中', cls: 'orange' };
    if (status === 'revealed') return { text: '已揭底', cls: '' };
    if (status === 'abandoned') return { text: '已放弃', cls: 'ghost' };
    return { text: status || '—', cls: '' };
  }

  function soupSceneLabel(sceneKey) {
    var key = String(sceneKey || '');
    if (key.indexOf('group:') === 0) return groupLabelOf(key.slice(6));
    if (key.indexOf('c2c:') === 0) return '私聊 · ' + key.slice(4, 12) + '…';
    return key || '—';
  }

  async function loadSoup() {
    try {
      var data = await api('/api/soup/overview');
      var s = data.settings || {};
      $('soupEnabled').value = s.enabled === false ? '0' : '1';
      $('soupAiJudge').value = s.aiJudge === false ? '0' : '1';
      $('soupMaxQuestions').value = s.maxQuestions ?? 30;
      $('soupMaxHints').value = s.maxHints ?? 3;
      $('soupReward').value = s.rewardPoints ?? 15;
      $('soupCooldown').value = s.cooldownSec ?? 3;
      var stats = data.stats || {};
      var lib = data.library || {};
      $('soupState').textContent = (s.enabled === false ? '已关闭' : '开启中') +
        (data.aiReady ? '' : ' · 没配大模型（裁判 / 猜底只能走本地判断）');
      $('soupStatLibrary').textContent = guildNum(lib.total || 0);
      $('soupStatLibHint').textContent = (Object.keys(lib.bySource || {}).length || 0) + ' 个开源题库 · 简单 ' +
        (lib.byDifficulty && lib.byDifficulty['1'] ? guildNum(lib.byDifficulty['1']) : 0) + ' / 中等 ' +
        (lib.byDifficulty && lib.byDifficulty['2'] ? guildNum(lib.byDifficulty['2']) : 0) + ' / 烧脑 ' +
        (lib.byDifficulty && lib.byDifficulty['3'] ? guildNum(lib.byDifficulty['3']) : 0);
      $('soupStatToday').textContent = guildNum(stats.todayTotal || 0);
      $('soupStatTodayHint').textContent = '今日猜中 ' + guildNum(stats.todaySolved || 0) + ' 局';
      $('soupStatPlaying').textContent = guildNum(stats.playing || 0);
      $('soupStatTotal').textContent = guildNum(stats.total || 0);
      $('soupStatTotalHint').textContent = '猜中 ' + guildNum(stats.solved || 0) + ' · 揭底 ' + guildNum(stats.revealed || 0);
      $('soupLibCount').textContent = guildNum(lib.total || 0);
      $('soupHint').textContent = '';
      var blockedIds = (s && s.blocked) ? s.blocked : [];
      $('soupBlockedInput').value = blockedIds.join(', ');
      var blockedCount = (data.blocked && data.blocked.count) || blockedIds.length;
      var available = (data.blocked && data.blocked.available !== undefined) ? data.blocked.available : (Number(lib.total || 0) - blockedCount);
      $('soupStatAvailable').textContent = guildNum(available);
      $('soupStatBlockedHint').textContent = '已屏蔽 ' + guildNum(blockedCount) + ' 道 · 题库 ' + guildNum(lib.total || 0) + ' 道';
      $('soupBlockedSummary').textContent = '已屏蔽 ' + guildNum(blockedCount) + ' 道 · 可用 ' + guildNum(available) + ' 道（上限 ' + guildNum((data.blocked && data.blocked.max) || 5000) + '）';
      loadSoupBlockedList();
    } catch (error) { showAlert(error.message, 'err'); }
  }

  // ---- 海龟汤：屏蔽 / 下架题号 ----
  async function loadSoupBlockedList() {
    try {
      var data = await api('/api/soup/blocked?limit=200');
      var rows = data.rows || [];
      $('soupBlockedCard').style.display = rows.length ? '' : 'none';
      $('soupBlockedEmpty').style.display = rows.length ? 'none' : '';
      $('soupBlockedEmpty').textContent = rows.length ? '' : '还没有屏蔽任何题。';
      $('soupBlockedBody').innerHTML = rows.map(function (row) {
        return '<tr><td class="mono">#' + row.id + '</td><td>' + esc(row.riddle) + '</td><td style="white-space:nowrap"><span class="tag">' +
          esc(row.difficultyLabel || '') + '</span></td><td class="hint" style="white-space:nowrap" title="' + esc(row.sourceLabel || '') + '">' +
          esc(row.source || '') + '</td>' +
          '<td style="white-space:nowrap"><button class="btn sm" data-soup-puzzle="' + row.id + '">看汤底</button> ' +
          '<button class="btn sm" data-soup-unblock="' + row.id + '">解禁</button></td></tr>';
      }).join('');
      $('soupBlockedBody').querySelectorAll('[data-soup-puzzle]').forEach(function (btn) {
        btn.onclick = function () { showSoupPuzzle(btn.getAttribute('data-soup-puzzle')); };
      });
      $('soupBlockedBody').querySelectorAll('[data-soup-unblock]').forEach(function (btn) {
        btn.onclick = function () { toggleSoupBlock(btn.getAttribute('data-soup-unblock'), true); };
      });
      if (data.total > rows.length) {
        $('soupBlockedEmpty').style.display = '';
        $('soupBlockedEmpty').textContent = '只列出前 200 道，共 ' + data.total + ' 道（剩下的可在上面的输入框里按题号解禁）。';
      }
    } catch (error) { /* 列表加载失败不影响配置 */ }
  }

  function soupBlockedHint(text, isErr) {
    $('soupBlockedHint').textContent = text || '';
    if (isErr) showAlert(text, 'err');
  }

  async function saveSoupBlocked() {
    var text = String($('soupBlockedInput').value || '').trim();
    if (!text) { soupBlockedHint('要屏蔽哪些题？先填题号再保存（全部解禁要点右边的按钮）', true); return; }
    try {
      var data = await api('/api/soup/block', { method: 'POST', body: JSON.stringify({ ids: text }) });
      await loadSoup();
      await loadSoupLibrary();
      soupBlockedHint('已保存 ✅ 现在共屏蔽 ' + guildNum(data.blockedCount) + ' 道，可用 ' + guildNum(data.available) + ' 道（新增 ' + (data.added || 0) + ' 道）');
    } catch (error) { soupBlockedHint(error.message, true); }
  }

  async function clearSoupBlocked() {
    if (!await uiConfirm('把屏蔽 / 下架的题号全部解禁？（所有题都会重新能被抽到）')) return;
    try {
      var data = await api('/api/soup/unblock', { method: 'POST', body: JSON.stringify({ all: true }) });
      await loadSoup();
      await loadSoupLibrary();
      soupBlockedHint('已全部解禁 ✅ 可用 ' + guildNum(data.available) + ' 道');
    } catch (error) { soupBlockedHint(error.message, true); }
  }

  async function toggleSoupBlock(id, unblock) {
    try {
      var data = await api(unblock ? '/api/soup/unblock' : '/api/soup/block', {
        method: 'POST', body: JSON.stringify({ ids: [Number(id)] }),
      });
      await loadSoup();
      await loadSoupLibrary();
      soupBlockedHint((unblock ? '已解禁 #' : '已屏蔽 #') + id + ' · 现在共屏蔽 ' + guildNum(data.blockedCount) + ' 道');
    } catch (error) { soupBlockedHint(error.message, true); }
  }

  async function saveSoupConfig() {
    var payload = {
      soup: {
        enabled: $('soupEnabled').value === '1',
        aiJudge: $('soupAiJudge').value === '1',
        maxQuestions: Number($('soupMaxQuestions').value || 0),
        maxHints: Number($('soupMaxHints').value || 0),
        rewardPoints: Number($('soupReward').value || 0),
        cooldownSec: Number($('soupCooldown').value || 0),
      },
    };
    try {
      await api('/api/settings', { method: 'POST', body: JSON.stringify(payload) });
      await loadSoup();
      $('soupHint').textContent = '已保存 ✅ 立即生效';
    } catch (error) {
      $('soupHint').textContent = error.message;
      showAlert(error.message, 'err');
    }
  }

  async function loadSoupGames() {
    try {
      var params = new URLSearchParams();
      if ($('soupGameStatus').value) params.set('status', $('soupGameStatus').value);
      if ($('soupGameDay').value) params.set('day', $('soupGameDay').value);
      params.set('limit', '30');
      var data = await api('/api/soup/games?' + params.toString());
      $('soupGameHint').textContent = '共 ' + guildNum(data.total || 0) + ' 局，显示最近 ' + ((data.rows || []).length) + ' 局';
      $('soupGameBody').innerHTML = (data.rows || []).map(function (row, index) {
        var st = soupStatusLabel(row.status);
        return '<tr><td>' + (index + 1) + '</td><td>' + esc(soupSceneLabel(row.sceneKey)) + '</td><td><span class="mono">#' +
          row.puzzleId + '</span> ' + esc(row.title || '') + ' <span class="tag">' + esc(row.difficultyLabel || '') + '</span></td><td><span class="tag ' +
          st.cls + '">' + st.text + '</span></td><td>' + esc(row.startedByName || '—') + '</td><td>问 ' +
          (row.questions || 0) + ' · 提示 ' + (row.hints || 0) + '</td><td>' + esc(row.solvedByName || '—') +
          '</td><td class="mono">' + esc(String(row.createdAt || '').slice(5, 16)) + '</td></tr>';
      }).join('') || '<tr><td colspan="8">还没有海龟汤对局～ 去群里发 /海龟汤 试试</td></tr>';
    } catch (error) {
      $('soupGameBody').innerHTML = '<tr><td colspan="8">' + esc(error.message) + '</td></tr>';
    }
  }

  async function showSoupPuzzle(id) {
    try {
      var row = await api('/api/soup/puzzle?id=' + encodeURIComponent(id));
      $('soupPuzzleCard').style.display = '';
      $('soupPuzzleCard').innerHTML =
        '<div class="btn-row" style="justify-content:space-between"><h3 style="margin:0">#' + row.id + ' · ' +
        esc(row.difficultyLabel || '') + ' · ' + esc(row.sourceLabel || row.source || '') +
        (row.blocked ? ' <span class="tag red">已屏蔽 / 下架</span>' : '') + '</h3>' +
        '<div class="btn-row"><button class="btn sm" id="soupPuzzleToggle">' + (row.blocked ? '解禁' : '屏蔽 / 下架') +
        '</button><button class="btn sm" id="soupPuzzleClose">收起</button></div></div>' +
        '<div style="margin-top:8px"><b>汤面</b><div style="white-space:pre-wrap">' + esc(row.riddle) + '</div></div>' +
        '<div style="margin-top:8px"><b>汤底</b><div style="white-space:pre-wrap">' + esc(row.answer) + '</div></div>' +
        ((row.clues && row.clues.length) ? '<div style="margin-top:8px"><b>提示</b><div>' +
          row.clues.map(function (c) { return esc(c); }).join('<br>') + '</div></div>' : '');
      $('soupPuzzleClose').onclick = function () { $('soupPuzzleCard').style.display = 'none'; };
      $('soupPuzzleToggle').onclick = function () {
        toggleSoupBlock(row.id, !!row.blocked).then(function () {
          $('soupPuzzleCard').style.display = 'none';
        });
      };
    } catch (error) { showAlert(error.message, 'err'); }
  }

  async function loadSoupLibrary() {
    try {
      var params = new URLSearchParams();
      params.set('limit', soupLibState.size);
      params.set('offset', soupLibState.page * soupLibState.size);
      if (soupLibState.q) params.set('q', soupLibState.q);
      var data = await api('/api/soup/search?' + params.toString());
      soupLibState.total = Number(data.total || 0);
      var pages = Math.max(1, Math.ceil(soupLibState.total / soupLibState.size));
      $('soupLibHint').textContent = (soupLibState.q ? '匹配 ' : '共 ') + guildNum(soupLibState.total) +
        ' 题 · 第 ' + (soupLibState.page + 1) + ' / ' + pages + ' 页';
      $('soupLibBody').innerHTML = (data.rows || []).map(function (row) {
        return '<tr' + (row.blocked ? ' style="opacity:.55"' : '') + '><td class="mono">#' + row.id +
          (row.blocked ? ' <span class="tag red">已屏蔽</span>' : '') + '</td><td>' + esc(row.riddle) +
          '</td><td style="white-space:nowrap"><span class="tag">' +
          esc(row.difficultyLabel || '') + '</span></td><td class="hint" style="white-space:nowrap" title="' + esc(row.sourceLabel || '') + '">' +
          esc(row.source || '') + '</td>' +
          '<td style="white-space:nowrap"><button class="btn sm" data-soup-puzzle="' + row.id + '">看汤底</button> ' +
          '<button class="btn sm" data-soup-toggle="' + row.id + '" data-soup-blocked="' + (row.blocked ? '1' : '') + '">' +
          (row.blocked ? '解禁' : '屏蔽') + '</button></td></tr>';
      }).join('') || '<tr><td colspan="5">没有匹配的题</td></tr>';
      $('soupLibBody').querySelectorAll('[data-soup-puzzle]').forEach(function (btn) {
        btn.onclick = function () { showSoupPuzzle(btn.getAttribute('data-soup-puzzle')); };
      });
      $('soupLibBody').querySelectorAll('[data-soup-toggle]').forEach(function (btn) {
        btn.onclick = function () {
          toggleSoupBlock(btn.getAttribute('data-soup-toggle'), btn.getAttribute('data-soup-blocked') === '1');
        };
      });
    } catch (error) {
      $('soupLibBody').innerHTML = '<tr><td colspan="5">' + esc(error.message) + '</td></tr>';
    }
  }

  $('reloadSoupBtn').onclick = function () { loadSoup(); loadSoupGames(); loadSoupLibrary(); };
  $('soupSaveBtn').onclick = saveSoupConfig;
  $('soupBlockedSaveBtn').onclick = saveSoupBlocked;
  $('soupBlockedClearBtn').onclick = clearSoupBlocked;
  $('soupGameSearchBtn').onclick = loadSoupGames;
  $('soupGameStatus').onchange = loadSoupGames;
  $('soupSearchBtn').onclick = function () {
    soupLibState.q = $('soupSearchInput').value.trim();
    soupLibState.page = 0;
    loadSoupLibrary();
  };
  $('soupSearchInput').onkeydown = function (event) { if (event.key === 'Enter') $('soupSearchBtn').click(); };
  $('soupSearchSize').onchange = function () { soupLibState.size = Number(this.value) || 20; soupLibState.page = 0; loadSoupLibrary(); };
  $('soupLibPrev').onclick = function () { if (soupLibState.page > 0) { soupLibState.page -= 1; loadSoupLibrary(); } };
  $('soupLibNext').onclick = function () {
    var pages = Math.max(1, Math.ceil(soupLibState.total / soupLibState.size));
    if (soupLibState.page + 1 < pages) { soupLibState.page += 1; loadSoupLibrary(); }
  };
  $('soupSearchId').onkeydown = function (event) {
    if (event.key !== 'Enter') return;
    var id = Number(String(this.value || '').trim());
    if (!Number.isFinite(id) || id < 1) { showAlert('填正确的题号（1 ~ 题库总数）', 'err'); return; }
    showSoupPuzzle(Math.trunc(id));
  };

  $('reloadFavorBtn').onclick = loadFavor;
  $('reloadFunBtn').onclick = function () { loadFun(); loadFunDigestConfig(); };
  $('funDigestReloadBtn').onclick = loadFunDigestConfig;
  $('funConfigSaveBtn').onclick = saveFunConfig;
  $('funDigestSendBtn').onclick = sendFunDigestNow;
  $('funDigestGroups').onchange = function () {
    funConfig.picked = funConfigPicked();
  };
  loadFunDigestConfig();
  $('favorBoardKind').onchange = function () { favorState.board.page = 1; loadFavorBoard(); };
  $('favorBoardSize').onchange = function () { tblSetSize('favorBoard', favorState.board, this.value); loadFavorBoard(); };
  $('favorLogKind').onchange = function () { favorState.log.page = 1; loadFavorLogs(); };
  $('favorLogSize').onchange = function () { tblSetSize('favorLog', favorState.log, this.value); loadFavorLogs(); };
  $('favorLogKeyword').onkeydown = function (event) {
    if (event.key !== 'Enter') return;
    favorState.log.page = 1;
    loadFavorLogs();
  };
  $('reloadGachaBtn').onclick = loadGacha;
  $('gachaMember').onchange = function () { $('gachaUser').value = $('gachaMember').value; loadGacha(); };
  $('gachaMember').onkeydown = function (event) {
    if (event.key === 'Enter') { $('gachaUser').value = $('gachaMember').value; loadGacha(); }
  };
  $('gachaMemberAll').onclick = function () {
    $('gachaMember').value = '';
    $('gachaUser').value = '';
    loadGacha();
  };
  $('gachaRarity').onchange = loadGachaLogs;
  $('gachaLimit').onchange = loadGachaLogs;
  $('gachaUser').oninput = loadGachaLogs;
  $('memberDrawerClose').onclick = closeDrawer;
  var refreshAvatarBtn = $('memberDrawerRefreshAvatar');
  if (refreshAvatarBtn) refreshAvatarBtn.onclick = async function () {
    var parts = String(memberDrawerKey || '').split('|');
    var openid = parts[0];
    if (!openid) { showAlert('先打开一个群友档案', 'err'); return; }
    refreshAvatarBtn.disabled = true;
    try {
      var res = await api('/api/member/avatar/refresh', { method: 'POST', body: JSON.stringify({ openid: openid }) });
      var box = $('memberDrawerAvatar');
      if (box && res.url) box.innerHTML = '<img class="avatar avatar-img big" src="' + esc(res.url) + '" alt="头像">';
      showAlert('头像已刷新');
    } catch (error) { showAlert(error.message, 'err'); }
    finally { refreshAvatarBtn.disabled = false; }
  };
  var uploadAvatarBtn = $('memberDrawerUploadAvatar');
  var memberAvatarFile = $('memberAvatarFile');
  if (uploadAvatarBtn && memberAvatarFile) {
    uploadAvatarBtn.onclick = function () { memberAvatarFile.click(); };
    memberAvatarFile.onchange = async function () {
      var file = memberAvatarFile.files && memberAvatarFile.files[0];
      memberAvatarFile.value = '';
      if (!file) return;
      var parts = String(memberDrawerKey || '').split('|');
      var openid = parts[0];
      if (!openid) { showAlert('先打开一个群友档案', 'err'); return; }
      if (file.size > 4 * 1024 * 1024) { showAlert('图片不能超过 4MB', 'err'); return; }
      uploadAvatarBtn.disabled = true;
      try {
        var base64 = await new Promise(function (resolve, reject) {
          var reader = new FileReader();
          reader.onload = function () { resolve(String(reader.result || '').replace(/^data:[^;]+;base64,/, '')); };
          reader.onerror = function () { reject(new Error('读图失败')); };
          reader.readAsDataURL(file);
        });
        var res = await api('/api/member/avatar/upload', { method: 'POST', body: JSON.stringify({ openid: openid, data: base64 }) });
        var box = $('memberDrawerAvatar');
        if (box && res.url) box.innerHTML = '<img class="avatar avatar-img big" src="' + esc(res.url) + '" alt="头像">';
        showAlert('头像已上传（本地保存，无需好友关系）');
      } catch (error) { showAlert(error.message, 'err'); }
      finally { uploadAvatarBtn.disabled = false; }
    };
  }
  $('memberDrawerMask').onclick = closeDrawer;
  document.addEventListener('keydown', function (event) {
    if (event.key === 'Escape' && $('memberDrawer').classList.contains('show')) closeDrawer();
    if (event.key === 'Escape' && $('mcsmWrap').classList.contains('full')) mcsmSetFull(false);
  });
  $('reloadUsageBtn').onclick = loadUsage;
  $('reloadLogsBtn').onclick = function () { loadLogs(0); };
  $('logSearchBtn').onclick = function () { loadLogs(0); };
  $('logResetBtn').onclick = function () { resetRecord('log'); loadLogs(0); };
  $('logPrev').onclick = function () { loadLogs(recordPage.log - 1); };
  $('logNext').onclick = function () { loadLogs(recordPage.log + 1); };
  $('logLevel').onchange = function () { loadLogs(0); };
  $('logPageSize').onchange = function () { loadLogs(0); };
  $('logKeyword').onkeydown = function (event) { if (event.key === 'Enter') loadLogs(0); };
  $('logAuto').onchange = startLogTimer;

  $('clearLogsBtn').onclick = async function () {
    if (!await uiConfirm('确定清空数据库中的运行日志吗？日志文件存档不受影响。')) return;
    api('/api/logs', { method: 'DELETE' }).then(function () { loadLogs(0); showAlert('日志已清空'); })
      .catch(function (error) { showAlert(error.message, 'err'); });
  };

  $('resetDataBtn').onclick = async function () {
    if (!await uiConfirm('这会清空全部签到积分和倒计时，且无法恢复。继续吗？')) return;
    var answer = await uiPrompt('请输入 RESET 确认：');
    if (answer !== 'RESET') return;
    api('/api/data/reset', { method: 'POST', body: JSON.stringify({ confirm: 'RESET' }) })
      .then(function () { loadCountdowns(); loadOverview(); showAlert('数据已清空'); })
      .catch(function (error) { showAlert(error.message, 'err'); });
  };

