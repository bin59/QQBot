'use strict';

  // ---- 运势面板：概览 / 等级分布 / 今日运势榜 / 群友查询 / 语料库 ----
  var FT_LEVEL_CLASS = { 大吉: 'green', 中吉: 'green', 小吉: 'orange', 平: '', 小凶: 'orange', 大凶: 'red' };

  function ftLevelClass(name) {
    return FT_LEVEL_CLASS[name] || '';
  }

  async function loadFortune() {
    try {
      var data = await api('/api/fortune/overview');
      var stats = data.stats || {};
      var library = data.library || {};
      $('ftDateHint').textContent = '东八区 ' + (data.date || '');
      $('ftStatMembers').textContent = String(stats.members ?? 0);
      $('ftStatAvg').textContent = String(stats.avgScore ?? 0);
      $('ftStatBest').textContent = stats.best ? (stats.best.name + ' · ' + stats.best.score + ' 分') : '—';
      $('ftStatBestHint').textContent = stats.best ? ('等级 ' + stats.best.level) : '档案为空';
      $('ftStatWorst').textContent = stats.worst ? (stats.worst.name + ' · ' + stats.worst.score + ' 分') : '—';
      $('ftStatWorstHint').textContent = stats.worst ? ('等级 ' + stats.worst.level) : '档案为空';
      $('ftStatGood').textContent = String(stats.goodCount ?? 0);
      $('ftStatGood').title = '占比 ' + (stats.goodPercent ?? 0) + '%';
      $('ftStatGood').parentNode.querySelector('.hint').textContent = '占比 ' + (stats.goodPercent ?? 0) + '%';
      $('ftStatLibrary').textContent = String(library.total ?? 0);

      renderFortuneLevels(data.levels || []);
      var levelHint = '今日签文：观音灵签 ' + (stats.guanyinCount ?? 0) + ' 人 · 每日三签 ' + (stats.dailySignCount ?? 0) + ' 人';
      if ((data.colors || []).length) {
        levelHint += ' · 今日最多人抽到的幸运色：' + data.colors.map(function (c) { return c.color + '（' + c.count + ' 人）'; }).join('、');
      }
      $('ftLevelHint').textContent = levelHint;
      renderFortuneLibrary(library, data.sources || []);
      await loadFortuneBoard();
    } catch (error) { showAlert(error.message, 'err'); }
  }

  function renderFortuneLevels(levels) {
    $('ftLevelBody').innerHTML = levels.map(function (row) {
      var pct = Math.max(0, Math.min(100, Number(row.percent) || 0));
      return '<tr><td><span class="tag ' + ftLevelClass(row.name) + '">' + esc(row.name) + '</span></td>' +
        '<td class="mono">' + esc(row.min + ' ~ ' + row.max) + '</td>' +
        '<td>' + esc(String(row.count)) + '</td>' +
        '<td style="min-width:130px">' + esc(String(row.percent)) + '%' +
        '<div class="gwar-progress" style="margin-top:4px"><i style="width:' + pct + '%"></i></div></td>' +
        '<td>' + esc(row.comment || '') + '</td></tr>';
    }).join('') || '<tr><td colspan="5">还没有群友档案</td></tr>';
  }

  function renderFortuneLibrary(library, sources) {
    var chips = [
      ['今日一句（金句）', library.sayings],
      ['观音灵签', library.guanyinSigns],
      ['每日三签', library.dailySigns],
      ['分项运势文案', library.dailyCatTexts],
      ['黄历宜词', library.almanacYi],
      ['黄历忌词', library.almanacJi],
      ['现代宜', library.modernYi],
      ['现代忌', library.modernJi],
      ['今日建议', library.advices],
      ['幸运颜色', library.colors],
      ['幸运方位', library.directions],
      ['幸运物', library.items],
      ['黄金时段', library.hours],
      ['等级点评', library.levels]
    ].map(function (pair) {
      return '<span class="tag" style="margin:2px 4px 2px 0">' + esc(pair[0]) + ' ' + esc(String(pair[1] ?? 0)) + '</span>';
    }).join('');
    var rows = (sources || []).map(function (s) {
      return '<tr><td>' + esc(s.name) + '</td><td>' + esc(s.license || '') + '</td><td>' + esc(s.usage || '') + '</td></tr>';
    }).join('');
    $('ftLibraryCard').innerHTML =
      '<div><b>共 ' + esc(String(library.total ?? 0)) + ' 条</b>（全部来自开源项目，运行时不联网）</div>' +
      '<div style="margin-top:6px">' + chips + '</div>' +
      (rows ? '<div class="table-wrap" style="margin-top:10px"><table class="member-table">' +
        '<thead><tr><th>开源项目</th><th>许可</th><th>用在哪</th></tr></thead><tbody>' + rows + '</tbody></table></div>' : '');
  }

  async function loadFortuneBoard() {
    try {
      var params = new URLSearchParams();
      params.set('limit', $('ftBoardLimit').value);
      var keyword = $('ftBoardKeyword').value.trim();
      if (keyword) params.set('q', keyword);
      var data = await api('/api/fortune/board?' + params.toString());
      var rows = data.rows || [];
      $('ftBoardHint').textContent = '匹配 ' + (data.total ?? 0) + ' 人（档案共 ' + (data.overall ?? 0) + ' 人），展示前 ' + rows.length + ' 名';
      $('ftBoardBody').innerHTML = rows.map(function (row) {
        return '<tr data-ft-openid="' + esc(row.openid) + '"><td>' + row.rank + '</td><td>' + esc(row.name) + '</td><td>' +
          esc(String(row.score)) + '</td><td><span class="tag ' + ftLevelClass(row.level) + '">' + esc(row.level) + '</span></td><td>' +
          esc(row.signLabel + ' · ' + row.signTitle + ' · ' + row.signGrade) + '</td><td>' + esc(row.color || '—') +
          '</td><td>' + esc(String(row.number ?? '—')) + '</td></tr>';
      }).join('') || '<tr><td colspan="7">没有匹配的群友</td></tr>';
    } catch (error) { showAlert(error.message, 'err'); }
  }

  async function loadFortuneMember(openid, fallbackName) {
    try {
      var data = await api('/api/fortune/member?openid=' + encodeURIComponent(openid));
      if (!data.name || data.name === '群友') data.name = fallbackName || data.name || '群友';
      renderFortuneMember(data);
    } catch (error) { showAlert(error.message, 'err'); }
  }

  function renderFortuneMember(data) {
    var f = data.fortune || {};
    var sign = f.sign || {};
    var lucky = f.lucky || {};
    var saying = f.saying || {};
    var cats = f.cats || [];
    var pct = Math.max(0, Math.min(100, Number(f.score) || 0));
    var html = '<div class="btn-row" style="justify-content:space-between;align-items:flex-start">' +
      '<div><b style="font-size:16px">' + esc(data.name || '群友') + '</b> ' +
      '<span class="tag ' + ftLevelClass(f.level) + '">' + esc(f.level || '') + '</span> ' +
      '<span class="mono">' + esc(String(f.score ?? '—')) + ' / 100</span></div>' +
      '<span class="hint">' + esc(data.date || '') + '</span></div>' +
      '<div class="gwar-progress" style="margin-top:8px"><i style="width:' + pct + '%"></i></div>' +
      '<div style="margin-top:8px">' + esc(f.levelComment || '') + '</div>';

    html += '<h3 style="margin-top:14px">📜 今日签文 · ' + esc(sign.label || '') + ' · ' + esc(sign.title || '') + ' · ' + esc(sign.grade || '') + '</h3>' +
      '<blockquote style="margin:6px 0;padding:6px 12px;border-left:2px solid var(--accent);background:var(--surface-2)">' + esc(sign.poem || '') + '</blockquote>' +
      '<div><b>签意</b>：' + esc(sign.gist || '') + '</div>' +
      (sign.tip ? '<div><b>提醒</b>：' + esc(sign.tip) + '</div>' : '');

    html += '<h3 style="margin-top:14px">✅ 今日宜 / ⛔ 今日忌</h3>' +
      '<div><b>宜</b>：' + esc((f.yi || []).join('、')) + '</div>' +
      '<div><b>忌</b>：' + esc((f.ji || []).join('、')) + '</div>';

    html += '<h3 style="margin-top:14px">🔮 分项运势</h3>';
    cats.forEach(function (cat) {
      html += '<div style="margin-top:4px"><span class="tag">' + esc(cat.name) + ' ' + esc(String(cat.score)) + '/5</span> ' + esc(cat.text || '') + '</div>';
    });

    html += '<h3 style="margin-top:14px">🍀 幸运锦囊</h3>' +
      '<div>幸运数字：<b>' + esc(String(lucky.number ?? '—')) + '</b> · 幸运颜色：<b>' + esc(lucky.color || '—') + '</b> · 幸运方位：<b>' +
      esc(lucky.direction || '—') + '</b> · 黄金时段：<b>' + esc(lucky.hour || '—') + '</b></div>' +
      '<div style="margin-top:4px">幸运物：<b>' + esc(lucky.item || '—') + '</b>' +
      (lucky.place ? ' · 幸运地点：<b>' + esc(lucky.place) + '</b>' : '') +
      ' · 幸运行动：' + esc(lucky.action || '—') + '</div>';

    html += '<h3 style="margin-top:14px">✨ 今日一句</h3>' +
      '<blockquote style="margin:6px 0;padding:6px 12px;border-left:2px solid var(--accent);background:var(--surface-2)">' +
      esc(saying.text || '') + (saying.source ? '<div class="hint">—— ' + esc(saying.source) + '</div>' : '') + '</blockquote>';

    if (f.advice) html += '<div><b>💡 今日建议</b>：' + esc(f.advice) + '</div>';
    $('ftLookupCard').innerHTML = html;
  }

  async function loadGachaMembers() {
    if (gachaMemberCache.length) return;
    try {
      var data = await api('/api/members?limit=500&sort=messages');
      var seen = {};
      gachaMemberCache = (data.members || []).filter(function (m) {
        var name = String(m.name || '').trim();
        if (!name || seen[name]) return false;
        seen[name] = true;
        return true;
      });
      $('gachaMemberList').innerHTML = gachaMemberCache.map(function (m) {
        return '<option value="' + esc(m.name) + '"></option>';
      }).join('');
    } catch (error) { /* 下拉数据失败不影响图鉴主流程 */ }
  }

  async function loadGacha() {
    try {
      var user = $('gachaMember').value.trim();
      await loadGachaMembers();
      var result = await Promise.all([
        api('/api/gacha/stats'),
        api('/api/gacha/cards' + (user ? '?user=' + encodeURIComponent(user) : '')),
      ]);
      var stats = result[0].stats || {};
      var cards = result[1].cards || [];
      var scope = user ? (result[1].stats || {}) : null;
      var owned = {};
      ((scope ? scope.byCard : stats.byCard) || []).forEach(function (item) { owned[item.cardId] = item.count; });
      var total = Number((scope ? scope.total : stats.total) || 0);
      var ssrCount = Number(((scope ? scope.byRarity : stats.byRarity) || {}).SSR || 0);
      $('gStatTotal').textContent = stats.total || 0;
      $('gStatUsers').textContent = stats.users || 0;
      $('gStatSsr').textContent = Number((stats.byRarity || {}).SSR || 0);
      $('gStatRate').textContent = stats.total ? (Number((stats.byRarity || {}).SSR || 0) / stats.total * 100).toFixed(1) + '%' : '—';
      $('gStatOwned').textContent = Object.keys(owned).length + '/' + cards.length;
      $('gachaMemberSummary').textContent = scope
        ? '正在看「' + user + '」的图鉴 · 累计 ' + total + ' 抽 · SSR ' + ssrCount + ' 张 · 已收集 ' + Object.keys(owned).length + '/' + cards.length
        : '正在看全站图鉴 · 卡池 ' + cards.length + ' 张';
      $('gachaCards').innerHTML = cards.map(function (card) {
        var count = Number(owned[card.id] || 0);
        return '<div class="gacha-card' + (count ? '' : ' locked') + '">' +
          (count ? '<span class="cnt">×' + count + '</span>' : '') +
          '<img src="/cards/' + encodeURIComponent(card.id) + '.png" alt="' + esc(card.name) + '">' +
          '<b>' + esc(card.name) + '</b>' + rarityBadge(card.rarity) + '</div>';
      }).join('') || '<div class="hint">卡池为空</div>';
      await loadGachaLogs();
    } catch (error) { showAlert(error.message, 'err'); }
  }

  async function loadGachaLogs() {
    try {
      var params = new URLSearchParams();
      params.set('limit', $('gachaLimit').value);
      var rarity = $('gachaRarity').value;
      if (rarity) params.set('rarity', rarity);
      var user = $('gachaUser').value.trim();
      if (user) params.set('user', user);
      var data = await api('/api/gacha/logs?' + params.toString());
      $('gachaBody').innerHTML = (data.logs || []).map(function (log) {
        return '<tr>' +
          '<td><img class="gacha-thumb" src="/cards/' + encodeURIComponent(log.cardId) + '.png" alt=""></td>' +
          '<td>' + esc(log.cardName) + '</td>' +
          '<td>' + rarityBadge(log.rarity) + '</td>' +
          '<td>' + esc(log.name || '未知群友') + '</td>' +
          '<td>' + esc(log.scene) + '</td>' +
          '<td class="mono">' + esc(log.createdAt) + '</td></tr>';
      }).join('') || '<tr><td colspan="6">还没有抽卡记录，去群里发 /抽卡 试试</td></tr>';
    } catch (error) { showAlert(error.message, 'err'); }
  }

  async function loadMembers() {
    try {
      var params = new URLSearchParams();
      // 不限 500：档案总数与列表都按全库（或当前筛选下的全部）显示
      params.set('limit', 'all');
      params.set('sort', $('memberSort').value);
      var scope = scopeParams($('memberScope').value);
      if (scope.scene) params.set('scene', scope.scene);
      if (scope.group) params.set('group', scope.group);
      if (scope.status) params.set('status', scope.status);
      var results = await Promise.all([
        api('/api/members?' + params.toString()),
        api('/api/members/stats').catch(function () { return null; }),
      ]);
      var data = results[0];
      if (results[1] && results[1].stats) memberStats = results[1].stats;
      memberCache = data.members;
      await fillGroupSelect($('memberScope'), '全部群聊与私聊', $('memberScope').value, function () { resetMemberPage(); loadMembers(); });
      await ensureKickGroups();
      var scopeVal = $('memberScope').value;
      if (scopeVal.indexOf('group:') === 0 && $('kickGroup')) $('kickGroup').value = scopeVal.slice(6);
      await kickLoadActivities($('kickActivity').value);
      renderMemberStats();
      renderMemberTable();
    } catch (error) { showAlert(error.message, 'err'); }
    loadMutes();
  }
  function muteRemaining(expireAt) {
    var ms = new Date(String(expireAt || '').replace(' ', 'T')).getTime();
    if (!ms || ms <= Date.now()) return '';
    var left = Math.round((ms - Date.now()) / 1000);
    if (left < 60) return left + ' 秒';
    var d = Math.floor(left / 86400), h = Math.floor(left % 86400 / 3600), mi = Math.floor(left % 3600 / 60);
    var out = [];
    if (d) out.push(d + ' 天');
    if (h) out.push(h + ' 小时');
    if (mi) out.push(mi + ' 分钟');
    return out.join(' ') || '即将到期';
  }
  async function loadMutes() {
    var box = $('muteList');
    if (!box) return;
    try {
      var data = await api('/api/mutes?limit=500');
      var rows = data.active || [];
      memberMuteCache = {};
      rows.forEach(function (row) { if (row.memberOpenid) memberMuteCache[row.memberOpenid] = row; });
      if (memberCache.length && $('memberBody')) renderMemberTable();
      if (!rows.length) {
        box.innerHTML = '<div class="hint">当前没有被禁言的群友。</div>';
        return;
      }
      box.innerHTML = '<div class="detail-list">' + rows.map(function (row) {
        var name = row.memberName || (String(row.memberOpenid || '').slice(0, 8) + '…');
        return '<div class="detail-item" style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">' +
          '<b>' + esc(name) + '</b><span class="tag orange">禁言中</span>' +
          '<span>剩余 ' + esc(muteRemaining(row.expireAt)) + '（至 ' + esc(String(row.expireAt).slice(5, 16)) + '）</span>' +
          (row.reason ? '<span class="hint">' + esc(row.reason) + '</span>' : '') +
          '<button class="btn sm" data-unmute="' + esc(row.memberOpenid || '') + '" data-name="' + esc(name) + '" style="margin-left:auto">解禁</button>' +
          '</div>';
      }).join('') + '</div>';
      box.querySelectorAll('[data-unmute]').forEach(function (btn) {
        btn.onclick = async function () {
          btn.disabled = true;
          try {
            await api('/api/mutes/unmute', {
              method: 'POST',
              body: JSON.stringify({ memberOpenid: btn.dataset.unmute, memberName: btn.dataset.name }),
            });
            showAlert('已解除 ' + (btn.dataset.name || '该群友') + ' 的禁言');
          } catch (error) { showAlert(error.message, 'err'); }
          loadMutes();
        };
      });
    } catch (error) {
      box.innerHTML = '<div class="hint">' + esc(error.message) + '</div>';
    }
  }
  async function toggleMemberStar(openid, scene) {
    var target = memberCache.find(function (m) { return m.openid === openid && m.scene === scene; });
    try {
      await api('/api/member/profile', {
        method: 'POST',
        body: JSON.stringify({ openid: openid, scene: scene, favorite: !(target && target.favorite) }),
      });
      await loadMembers();
    } catch (error) { showAlert(error.message, 'err'); }
  }
