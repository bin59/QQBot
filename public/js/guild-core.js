'use strict';

  // ---------- 公会面板 ----------
  var guildState = {
    list: [], selected: 0, detail: null, editing: false, adding: false,
    war: null, warTab: 'overview', warOpenid: '', warSignMember: '', warSignLane: 'center'
  };

  function guildNum(value) {
    return String(Math.max(0, Math.trunc(Number(value) || 0))).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }

  function guildRoleInfo(role) {
    if (role === 'leader') return ['👑', '会长', 'green'];
    if (role === 'vice') return ['🎖', '副会长', 'orange'];
    return ['·', '成员', ''];
  }

  async function loadGuilds() {
    try {
      var data = await api('/api/guilds?limit=200&sort=contribution');
      guildState.list = data.guilds || [];
      var totals = data.totals || {};
      $('guildStatCount').textContent = guildNum(totals.guilds);
      $('guildStatMembers').textContent = guildNum(totals.members);
      $('guildStatContribution').textContent = guildNum(totals.contribution);
      $('guildStatAnnouncements').textContent = guildNum(totals.announcements);
      $('guildStatLiveWars').textContent = guildNum(totals.liveWars);
      $('guildStatWarsHint').textContent = '进行中 · 累计 ' + guildNum(totals.wars) + ' 场';
      var stillThere = guildState.list.some(function (g) { return g.id === guildState.selected; });
      if (!stillThere) guildState.selected = guildState.list.length ? guildState.list[0].id : 0;
      renderGuildList();
      if (guildState.selected) {
        await loadGuildDetail(guildState.selected);
      } else {
        guildState.detail = null;
        $('guildDetail').innerHTML = '<div class="card guild-empty">还没有公会。群里发 /公会 创建 名字 就能建第一个。</div>';
      }
    } catch (error) { showAlert(error.message, 'err'); }
  }

  function renderGuildList() {
    var keyword = ($('guildFilter').value || '').trim().toLowerCase();
    var rows = guildState.list.filter(function (g) {
      return !keyword || (g.name + ' ' + (g.ownerName || '')).toLowerCase().indexOf(keyword) >= 0;
    });
    $('guildListBody').innerHTML = rows.map(function (g, i) {
      var notice = g.notice ? esc(String(g.notice).slice(0, 30)) + (g.notice.length > 30 ? '…' : '') : '还没写公告';
      return '<button class="guild-item' + (g.id === guildState.selected ? ' active' : '') + '" data-guild-id="' + g.id + '">' +
        '<div class="guild-item-title"><span class="rank">' + (i + 1) + '.</span>' + esc(g.name) + '</div>' +
        '<div class="guild-item-note">会长 <b>' + esc(g.ownerName || '未知') + '</b> · ' + guildNum(g.memberCount) + ' 人 · 贡献 ' + guildNum(g.contribution) + '</div>' +
        '<div class="guild-item-note">' + notice + (g.pending ? ' <span class="tag orange">待审 ' + g.pending + '</span>' : '') + '</div>' +
        '</button>';
    }).join('') || '<div class="guild-empty">没有匹配的公会</div>';
  }

  async function loadGuildDetail(id) {
    guildState.selected = Number(id);
    guildState.editing = false;
    guildState.adding = false;
    guildState.picker = null;
    renderGuildList();
    $('guildDetail').innerHTML = '<div class="card guild-empty">加载详情…</div>';
    try {
      var warUrl = '/api/guild/war?guildId=' + encodeURIComponent(id) +
        (guildState.warOpenid ? '&openid=' + encodeURIComponent(guildState.warOpenid) : '');
      var results = await Promise.all([
        api('/api/guild/detail?id=' + encodeURIComponent(id)),
        api(warUrl).catch(function () { return null; })
      ]);
      guildState.detail = results[0];
      guildState.war = results[1];
      renderGuildDetail();
    } catch (error) { showAlert(error.message, 'err'); }
  }

