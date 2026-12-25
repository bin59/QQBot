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

  // ---------- 公会战 ----------
  var GWAR_LANES = [
    { key: 'vanguard', name: '前哨', icon: '🚩' },
    { key: 'center', name: '主阵', icon: '⚔️' },
    { key: 'throne', name: '王座', icon: '👑' }
  ];
  var GWAR_TARGET = 1000;

  function gwarTime(value) {
    return String(value || '').replace('T', ' ').slice(5, 16);
  }

  function gwarLeft(value) {
    var time = new Date(String(value || '').replace(' ', 'T')).getTime();
    if (!isFinite(time)) return '—';
    var diff = time - Date.now();
    if (diff <= 0) return '已到时间';
    var hours = Math.ceil(diff / 3600000);
    if (hours < 24) return hours + ' 小时';
    return Math.floor(hours / 24) + ' 天 ' + (hours % 24) + ' 小时';
  }

  function gwarResult(result) {
    if (result === 'win') return '<span class="tag green">胜</span>';
    if (result === 'loss') return '<span class="tag red">负</span>';
    if (result === 'draw') return '<span class="tag orange">平</span>';
    return '<span class="tag ghost">取消</span>';
  }

  function gwarEventText(row) {
    var who = row.name ? esc(row.name) + ' · ' : '';
    if (row.kind === 'chat') return who + '群发言 <b>+' + row.points + '</b> 战功';
    if (row.kind === 'donate') return who + '捐献 <b>+' + row.points + '</b> 战功';
    if (row.kind === 'mission') return who + '军令 <b>+' + row.points + '</b> 战功';
    if (row.kind === 'manual') return who + '补录 <b>+' + row.points + '</b> 战功';
    if (row.kind === 'flag') return '🚩 ' + esc(row.note);
    if (row.kind === 'settle') return '🏁 ' + esc(row.note);
    if (row.kind === 'mvp') return '🌟 ' + esc(row.note);
    if (row.kind === 'reward') return '🎁 ' + esc(row.note);
    if (row.kind === 'match') return '🤝 ' + esc(row.note);
    if (row.kind === 'cancel') return '⛔ ' + esc(row.note);
    return who + esc(row.note || row.kind);
  }

  function gwarMemberOptions(selected) {
    var members = (guildState.detail && guildState.detail.members) || [];
    return members.map(function (m) {
      var role = guildRoleInfo(m.role);
      return '<option value="' + esc(m.openid || '') + '"' + (m.openid === selected ? ' selected' : '') + '>' +
        esc(m.displayName || '某位群友') + ' · ' + role[1] + '</option>';
    }).join('');
  }

  function gwarTeam(side) {
    var data = guildState.war;
    var rows = (data.players || []).filter(function (p) { return p.side === side; });
    var title = side === 'mine'
      ? '🏰 ' + esc((guildState.detail && guildState.detail.guild.name) || '本会')
      : '🛡 ' + esc((data.opponent && data.opponent.name) || '对手');
    var html = '<div class="gwar-team"><h4>' + title + '</h4>';
    if (!rows.length) {
      html += '<div class="gwar-empty">还没人报名</div></div>';
      return html;
    }
    GWAR_LANES.forEach(function (lane) {
      var starters = rows.filter(function (p) { return p.isStarter && p.lane === lane.key; });
      html += '<div class="gwar-lane-group"><div class="hd">' + lane.icon + ' ' + lane.name + '（' + starters.length + '）</div>';
      if (!starters.length) html += '<div class="gwar-empty" style="padding:4px">（空）</div>';
      starters.forEach(function (p) {
        html += gwarPlayerRow(p, side);
      });
      html += '</div>';
    });
    var bench = rows.filter(function (p) { return !p.isStarter; });
    if (bench.length) {
      html += '<div class="gwar-lane-group"><div class="hd">🪑 替补（' + bench.length + '）</div>';
      bench.forEach(function (p) { html += gwarPlayerRow(p, side); });
      html += '</div>';
    }
    html += '</div>';
    return html;
  }

  function gwarPlayerRow(p, side) {
    var mine = side === 'mine';
    var acts = '';
    if (mine) {
      acts = '<span class="acts">' +
        '<select class="gwar-lane-sel" data-gwar-lane="' + esc(p.openid) + '" title="换到另一路">' +
          GWAR_LANES.map(function (lane) {
            return '<option value="' + lane.key + '"' + (p.lane === lane.key ? ' selected' : '') + '>' + lane.name + '</option>';
          }).join('') +
        '</select>' +
        '<button class="btn sm" data-gwar-score="' + esc(p.openid) + '" title="手动补录战功">补分</button>' +
        '</span>';
    }
    // 自己这边下拉里已经写了所在路，就不再重复贴标签；对手看不到下拉，用标签标路
    var laneTag = mine ? '' : '<span class="tag">' + esc(p.laneName || '') + '</span>';
    var benchTag = p.isStarter ? '' : '<span class="tag">替补</span>';
    return '<div class="gwar-player' + (p.isStarter ? '' : ' bench') + '">' +
      '<span class="nm">' + esc(p.displayName || '某位群友') + '</span>' + laneTag + benchTag +
      '<span class="sc">' + guildNum(p.score) + '</span>' + acts + '</div>';
  }

  function gwarMissionsHtml() {
    var data = guildState.war;
    var form = '<div class="gwar-form">' +
      '<select id="gwarMissionMember">' + gwarMemberOptions(guildState.warOpenid) + '</select>' +
      '<button class="btn sm" data-gwar-mission-load>查军令</button>' +
      '<span class="hint">选择出战成员查看今日三条军令</span></div>';
    if (!data.missions) return form;
    var tasks = data.missions.tasks || [];
    if (!data.missions.starter) {
      return form + '<div class="gwar-empty">这名成员在替补席，军令要等补上首发才算</div>';
    }
    return form + tasks.map(function (task, i) {
      var state = task.claimed ? '<span class="tag green">已领</span>'
        : task.done ? '<button class="btn sm primary" data-gwar-mission="' + esc(task.code) + '">领取 +' + task.reward + '</button>'
          : '<span class="tag">' + task.progress + '/' + task.target + '</span>';
      return '<div class="gwar-mission"><div class="grow"><b>' + (i + 1) + '. ' + esc(task.name) + '</b>' +
        '<small>' + esc(task.desc) + ' · 奖励 ' + task.reward + ' 战功</small></div>' + state + '</div>';
    }).join('');
  }

  function gwarOverviewHtml() {
    var data = guildState.war;
    var war = data.war;
    var guild = (guildState.detail && guildState.detail.guild) || {};
    if (!war) {
      return '<div class="gwar-empty">本赛季还没开战。开一场报名 24 小时的战事，截止后按战力自动匹配；' +
        '也可以直接约战某个公会。</div>' +
        '<div class="gwar-form">' +
        '<label class="hint">报名时长</label><input id="gwarOpenHours" type="number" min="1" max="168" value="24" style="width:70px"> 小时' +
        '<button class="btn primary sm" data-gwar-open>开战</button>' +
        '<span style="width:12px"></span>' +
        '<input id="gwarChallengeName" placeholder="要约战的公会名（可选）" style="width:150px" data-pick="guild">' +
        '<button class="btn sm" data-gwar-challenge>约战</button></div>' +
        '<div class="hint">规则：每会 8 人首发，三路据点；单路先到 1000 战功夺旗，三面旗定胜负；发言 / 捐献 / 军令都能加战功。</div>';
    }
    var mine = war.guildA === guild.id;
    var myFlags = mine ? war.aFlags : war.bFlags;
    var enemyFlags = mine ? war.bFlags : war.aFlags;
    var myScore = mine ? war.aScore : war.bScore;
    var enemyScore = mine ? war.bScore : war.aScore;
    var enemyName = (data.opponent && data.opponent.name) || '待匹配';

    if (war.status === 'signup' || war.status === 'ready') {
      var players = (data.players || []).filter(function (p) { return p.side === 'mine'; });
      var starters = players.filter(function (p) { return p.isStarter; }).length;
      return '<div class="gwar-vs"><div class="gwar-vs-side"><b>' + esc(guild.name || '') + '</b><span>' +
        (war.status === 'ready' ? '阵容已锁定' : '报名中') + ' · 战力 ' + guildNum(war.aPower) + '</span></div>' +
        '<div class="gwar-vs-mid"><b>VS</b>' + esc(enemyName) + '</div>' +
        '<div class="gwar-vs-side right"><b>' + esc(enemyName) + '</b><span>' +
        (war.status === 'signup' ? '截止剩 ' + gwarLeft(war.signupUntil) : '等待匹配') + '</span></div></div>' +
        '<div class="gwar-form"><b>' + starters + '/8</b><span class="hint">首发' +
        (players.length > starters ? ' · ' + (players.length - starters) + ' 替补' : '') + '</span></div>' +
        '<div class="gwar-form"><select id="gwarSignMember">' + gwarMemberOptions(guildState.warSignMember) + '</select>' +
        '<select id="gwarSignLane">' + GWAR_LANES.map(function (lane) {
          return '<option value="' + lane.key + '"' + (guildState.warSignLane === lane.key ? ' selected' : '') + '>' + lane.icon + ' ' + lane.name + '</option>';
        }).join('') + '</select>' +
        '<button class="btn primary sm" data-gwar-signup>报名</button>' +
        '<button class="btn sm" data-gwar-remove>取消报名</button>' +
        (war.status === 'signup' ? '<button class="btn sm" data-gwar-match>立即截止并匹配</button>' : '') +
        '</div>' +
        '<div class="hint">报名成功的成员在战事开打后，群发言 / 捐献 / 军令都会累计战功。</div>';
    }

    if (war.status === 'live') {
      var lanes = (data.lanes || []).map(function (lane) {
        var myPct = Math.min(100, Math.round(lane.mine / GWAR_TARGET * 100));
        var enemyPct = Math.min(100, Math.round(lane.theirs / GWAR_TARGET * 100));
        var flag = lane.flag === 'mine' ? '<span class="gwar-flag">🏳️ 我方夺旗</span>'
          : lane.flag === 'theirs' ? '<span class="gwar-flag theirs">🏴 对方夺旗</span>'
            : '<span class="hint">先到 ' + GWAR_TARGET + '</span>';
        return '<div class="gwar-lane"><div class="gwar-lane-head"><span>' + lane.icon + ' ' + lane.name + '</span>' + flag + '</div>' +
          '<div class="gwar-lane-score">' + guildNum(lane.mine) + ' <small>:</small> ' + guildNum(lane.theirs) + '</div>' +
          '<div class="gwar-bar"><i style="width:' + myPct + '%"></i></div>' +
          '<div class="gwar-bar enemy"><i style="width:' + enemyPct + '%"></i></div>' +
          '<div class="hint">' + esc(lane.desc) + '</div></div>';
      }).join('');
      return '<div class="gwar-vs"><div class="gwar-vs-side"><b>' + esc(guild.name || '') + '</b><span>战旗 ' + myFlags + ' · 战功 ' + guildNum(myScore) + '</span></div>' +
        '<div class="gwar-vs-mid"><b>VS</b>剩 ' + gwarLeft(war.endsAt) + '</div>' +
        '<div class="gwar-vs-side right"><b>' + esc(enemyName) + '</b><span>战旗 ' + enemyFlags + ' · 战功 ' + guildNum(enemyScore) + '</span></div></div>' +
        '<div class="gwar-lanes">' + lanes + '</div>' +
        '<div class="gwar-actions"><button class="btn sm danger" data-gwar-settle>提前结算</button>' +
        '<span class="hint">三面旗到手会自动提前结束；也可以中途认输结算</span></div>' +
        '<div class="section" style="margin:14px 0 0"><h3 style="font-size:12px;color:var(--muted)">今日军令</h3>' +
        gwarMissionsHtml() + '</div>';
    }

    return '<div class="gwar-empty">这场战事已经结束。看「战报 / 历史」复盘，或者开下一场。</div>';
  }

  function gwarRosterHtml() {
    var data = guildState.war;
    if (!data || !data.war) return '<div class="gwar-empty">还没有战事，先开一场再报名</div>';
    var players = data.players || [];
    if (!players.length) return '<div class="gwar-empty">双方都还没人报名</div>';
    return '<div class="gwar-roster">' + gwarTeam('mine') + gwarTeam('theirs') + '</div>' +
      '<div class="hint">「补分」用于把线下 / 游戏里打出来的战功补录进来；换路只影响之后的战功，已经记下的不会搬走。</div>';
  }

  function gwarLogHtml() {
    var data = guildState.war;
    var events = (data && data.events) || [];
    if (!events.length) return '<div class="gwar-empty">还没有战报。报名、夺旗、结算都会记在这里</div>';
    return events.map(function (row) {
      return '<div class="gwar-event"><time>' + esc(gwarTime(row.createdAt)) + '</time><div>' + gwarEventText(row) + '</div></div>';
    }).join('');
  }

  function gwarRankHtml() {
    var data = guildState.war;
    var board = (data && data.leaderboard) || [];
    if (!board.length) return '<div class="gwar-empty">本赛季还没有结算过战事，打完第一场就有排名</div>';
    var rows = board.map(function (row, i) {
      var mine = row.guildId === data.stats.guildId;
      return '<tr' + (mine ? ' style="background:var(--accent-soft)"' : '') + '>' +
        '<td>' + (i + 1) + '</td><td>' + esc(row.guildName) + (mine ? ' <span class="tag green">本会</span>' : '') + '</td>' +
        '<td>' + esc(gwarTierName(row.points)) + '</td>' +
        '<td><b>' + guildNum(row.points) + '</b></td>' +
        '<td>' + guildNum(row.wins) + '胜 ' + guildNum(row.draws) + '平 ' + guildNum(row.losses) + '负</td>' +
        '<td>' + guildNum(row.scoreFor) + ':' + guildNum(row.scoreAgainst) + '</td></tr>';
    }).join('');
    return '<div class="table-wrap"><table><thead><tr><th>#</th><th>公会</th><th>段位</th><th>积分</th><th>战绩</th><th>战功</th></tr></thead><tbody>' +
      rows + '</tbody></table></div>' +
      '<div class="gwar-actions"><button class="btn sm" data-gwar-season>开启新赛季</button>' +
      '<span class="hint">提前换季会结束当前赛季，积分从 0 重算（战绩保留在历史）</span></div>';
  }

  function gwarTierName(points) {
    var tiers = [['王者', 800], ['钻石', 500], ['铂金', 300], ['黄金', 150], ['白银', 60], ['青铜', 0]];
    for (var i = 0; i < tiers.length; i++) if (points >= tiers[i][1]) return tiers[i][0];
    return '青铜';
  }

  function gwarHistoryHtml() {
    var data = guildState.war;
    var rows = (data && data.history) || [];
    if (!rows.length) return '<div class="gwar-empty">还没有历史战事</div>';
    return '<div class="table-wrap"><table><thead><tr><th>轮次</th><th>对手</th><th>结果</th><th>战旗</th><th>战功</th><th>MVP</th><th>时间</th></tr></thead><tbody>' +
      rows.map(function (row) {
        return '<tr><td>第 ' + row.round + ' 轮</td><td>' + esc(row.opponent || '—') + '</td>' +
          '<td>' + gwarResult(row.result) + '</td>' +
          '<td>' + guildNum(row.myFlags) + ':' + guildNum(row.enemyFlags) + '</td>' +
          '<td>' + guildNum(row.myScore) + ':' + guildNum(row.enemyScore) + '</td>' +
          '<td>' + esc(row.mvpName || '—') + '</td>' +
          '<td class="hint">' + esc(String(row.settledAt || row.createdAt || '').slice(5, 16)) + '</td></tr>';
      }).join('') + '</tbody></table></div>';
  }

  function renderGuildWar() {
    var data = guildState.war;
    if (!data) return '';
    var season = data.season || {};
    var stats = data.stats || {};
    var tier = data.tier || { tier: { name: '青铜', icon: '🥉' }, next: null, need: 0, progress: 0 };
    var war = data.war;
    var tab = guildState.warTab || 'overview';
    var tabs = [['overview', '战况'], ['roster', '阵容'], ['log', '战报'], ['rank', '赛季排行'], ['history', '历史']]
      .map(function (item) {
        return '<button class="gwar-tab' + (tab === item[0] ? ' active' : '') + '" data-gwar-tab="' + item[0] + '">' + item[1] + '</button>';
      }).join('');
    var body = tab === 'roster' ? gwarRosterHtml()
      : tab === 'log' ? gwarLogHtml()
        : tab === 'rank' ? gwarRankHtml()
          : tab === 'history' ? gwarHistoryHtml()
            : gwarOverviewHtml();
    var warTag = war
      ? '<span class="tag ' + (war.status === 'live' ? 'red' : war.status === 'signup' ? 'green' : 'orange') + '">' +
        (war.status === 'live' ? '进行中' : war.status === 'signup' ? '报名中' : war.status === 'ready' ? '等待匹配' : '已结束') + '</span>'
      : '<span class="tag">未开战</span>';
    return '<div class="card gwar-card">' +
      '<div class="gwar-head"><h3>⚔️ 公会战 · ' + esc(season.name || '') + ' ' + warTag + '</h3>' +
      '<div class="btn-row"><button class="btn sm" data-gwar-refresh>↻ 刷新</button>' +
      '<button class="btn sm" data-gwar-open>开战</button>' +
      '<button class="btn sm" data-gwar-challenge>约战</button></div></div>' +
      '<div class="gwar-season">' +
        '<div class="gwar-cell gwar-tiercell"><span class="ico">' + esc(tier.tier.icon) + '</span><div><b>' + esc(tier.tier.name) + '</b><span>' +
          guildNum(stats.points) + ' 分 · 排名 #' + guildNum(data.rank) + '</span></div></div>' +
        '<div class="gwar-cell"><span>战绩</span><b>' + guildNum(stats.wins) + ' 胜 ' + guildNum(stats.draws) + ' 平 ' + guildNum(stats.losses) + ' 负</b></div>' +
        '<div class="gwar-cell"><span>连胜</span><b>' + guildNum(stats.streak) + '</b></div>' +
        '<div class="gwar-cell"><span>赛季战旗</span><b>' + guildNum(stats.flagsFor) + ':' + guildNum(stats.flagsAgainst) + '</b></div>' +
        '<div class="gwar-cell"><span>赛季剩余</span><b>' + gwarLeft(season.endsAt) + '</b></div>' +
      '</div>' +
      '<div class="gwar-progress"><i style="width:' + (tier.progress || 0) + '%"></i></div>' +
      '<div class="hint">' + (tier.next ? '距' + esc(tier.next.name) + '还差 ' + guildNum(tier.need) + ' 分' : '已是最高段位') +
        ' · 赛季积分：胜 30 + 连胜加成，平 15，负 10</div>' +
      '<div class="gwar-tabs">' + tabs + '</div>' + body + '</div>';
  }

  function renderGuildDetail() {
    var data = guildState.detail;
    if (!data) return;
    var g = data.guild;
    var members = data.members || [];
    var anns = data.announcements || [];
    var requests = data.requests || [];
    var max = members.reduce(function (best, item) { return Math.max(best, Number(item.contribution) || 0); }, 1);
    var mode = g.joinMode === 'approve' ? '需审批' : '自由加入';

    var editor = guildState.editing ? '<div class="guild-editor">' +
      '<div class="guild-edit-row">' +
        '<div class="field"><label>公会名（2~16 字）</label><input id="geName" maxlength="16" value="' + esc(g.name) + '"></div>' +
        '<div class="field"><label>加入方式</label><select id="geMode">' +
          '<option value="open"' + (g.joinMode === 'open' ? ' selected' : '') + '>自由加入</option>' +
          '<option value="approve"' + (g.joinMode === 'approve' ? ' selected' : '') + '>需审批</option>' +
        '</select></div>' +
      '</div>' +
      '<div class="field"><label>公会介绍（最多 500 字，留空即清空）</label>' +
        '<textarea id="geDesc" maxlength="500" rows="3">' + esc(g.description || '') + '</textarea></div>' +
      '<div class="field"><label>公告（最多 500 字，留空即清空名片公告）</label>' +
        '<textarea id="geNotice" maxlength="500" rows="3">' + esc(g.notice || '') + '</textarea></div>' +
      '<div class="field"><label class="guild-check"><input type="checkbox" id="gePublish"> 同时记进公告历史</label>' +
        '<label class="guild-check"><input type="checkbox" id="geAtAll"> 历史里标 @全员</label></div>' +
      '<div class="btn-row"><button class="btn primary" data-gsave>保存修改</button>' +
        '<button class="btn" data-gcancel>取消</button>' +
        '<span class="hint">群里成员看到的就是这里的内容</span></div>' +
      '</div>' : '';

    var adder = guildState.adding
      ? '<div class="guild-adder">' +
          '<div class="member-picker">' +
            '<input id="guildPickInput" autocomplete="off" placeholder="搜群昵称 / 游戏角色 / 群名，↑↓ 选，回车加入">' +
            '<div class="picker-menu" id="guildPickMenu" style="display:none"></div>' +
          '</div>' +
          '<select id="guildPickScope" class="picker-scope" title="按群 / 私聊筛选候选人">' +
            '<option value="">全部群聊与私聊</option>' +
            '<option value="c2c">只看私聊</option>' +
          '</select>' +
          '<button class="btn sm" data-gsync title="调官方接口把没发过言的群友也补进本地库">同步官方群成员</button>' +
          '<button class="btn sm" data-gaddclose>关闭</button>' +
        '</div>'
      : '';

    var banner = '<div class="card guild-banner">' +
      '<div class="guild-banner-head"><h2>🏰 ' + esc(g.name) + '</h2>' +
        '<div class="btn-row">' +
          (guildState.editing
            ? '<button class="btn sm" data-gcancel>收起编辑</button>'
            : '<button class="btn sm" data-gedit>✏️ 编辑资料</button>') +
          (guildState.adding
            ? '<button class="btn sm" data-gaddclose>收起拉人</button>'
            : '<button class="btn sm" data-gadd>➕ 拉人进会</button>') +
          '<button class="btn sm danger" data-gdel>解散</button>' +
        '</div></div>' +
      '<div class="meta"><span class="tag green">会长（Q 群昵称）' + esc(data.ownerName || '未知') + '</span>' +
      '<span class="tag">' + mode + '</span>' +
      '<span class="tag">建于 ' + esc(String(g.createdAt || '').slice(0, 10)) + '</span>' +
      '<span class="tag">' + guildNum(g.memberCount) + ' 人</span></div>' +
      adder +
      editor +
      '<div class="guild-metrics">' +
        '<div class="guild-metric"><b>' + guildNum(g.contribution) + '</b><span>总贡献</span></div>' +
        '<div class="guild-metric"><b>' + members.length + '</b><span>在册成员</span></div>' +
        '<div class="guild-metric"><b>' + anns.length + '</b><span>历史公告</span></div>' +
        '<div class="guild-metric"><b>' + requests.length + '</b><span>待审批</span></div>' +
      '</div>' +
      (g.description
        ? '<div class="guild-intro"><b>📖 公会介绍 · </b>' + esc(g.description) + '</div>'
        : '<div class="guild-intro empty">还没写公会介绍。点右上角「编辑资料」或群里 /公会 介绍 &lt;文本&gt; 都能加。</div>') +
      (g.notice
        ? '<div class="guild-notice">' + esc(g.notice) + '</div>'
        : '<div class="guild-notice empty">还没发过公告。点「编辑资料」写，群里 /公会 公告 &lt;文本&gt; 也行。</div>') +
      '</div>';

    var memberRows = members.map(function (m) {
      var role = guildRoleInfo(m.role);
      var pct = Math.round((Number(m.contribution) || 0) / max * 100);
      var openid = esc(m.openid || '');
      var acts = m.role === 'leader'
        ? '<span class="hint">会长</span>'
        : '<div class="guild-acts">' +
          (m.role === 'vice'
            ? '<button class="btn sm" data-gact="member" data-gopenid="' + openid + '" title="降为普通成员">撤副会</button>'
            : '<button class="btn sm" data-gact="vice" data-gopenid="' + openid + '" title="设为副会长">设副会</button>') +
          '<button class="btn sm" data-gact="transfer" data-gopenid="' + openid + '" title="把会长转给 TA">转让</button>' +
          '<button class="btn sm danger" data-gact="remove" data-gopenid="' + openid + '" title="移出公会">移出</button>' +
          '</div>';
      return '<tr>' +
        '<td><span class="tag ' + role[2] + '">' + role[0] + ' ' + role[1] + '</span></td>' +
        '<td class="guild-member-name">' + esc(m.displayName || '某位群友') + '</td>' +
        '<td>' + (m.gameName ? '<span class="tag green">' + esc(m.gameName) + '</span>' : '<span class="hint">未绑定</span>') + '</td>' +
        '<td class="guild-contrib"><div class="guild-contrib-val"><span>发言 ' + guildNum(m.chatPoints) + ' · 捐 ' + guildNum(m.donatedPoints) + '</span><b>' + guildNum(m.contribution) + '</b></div>' +
        '<div class="guild-bar"><i style="width:' + pct + '%"></i></div></td>' +
        '<td class="hint">' + esc(String(m.joinedAt || '').slice(0, 10)) + '</td>' +
        '<td>' + acts + '</td></tr>';
    }).join('');

    var annRows = anns.map(function (a) {
      return '<div class="guild-ann-item"><div class="guild-ann-meta">' +
        '<b>' + esc(String(a.createdAt || '').slice(5)) + '</b>' +
        '<span>' + esc(a.authorName || '某位群友') + '</span>' +
        (a.atAll ? '<span class="tag orange">@全员</span>' : '') +
        '</div><div class="guild-ann-text">' + esc(a.content) + '</div></div>';
    }).join('');

    var requestRows = requests.map(function (r) {
      return '<tr><td>' + esc(r.displayName || '某位群友') + '</td>' +
        '<td class="hint">' + esc(String(r.createdAt || '').slice(5)) + '</td>' +
        '<td><div class="guild-acts">' +
          '<button class="btn sm primary" data-greq="1" data-gopenid="' + esc(r.openid || '') + '">同意</button>' +
          '<button class="btn sm danger" data-greq="0" data-gopenid="' + esc(r.openid || '') + '">拒绝</button>' +
        '</div></td></tr>';
    }).join('');

    $('guildDetail').innerHTML = banner + renderGuildWar() +
      '<div class="card"><div class="guild-section-title"><h3>成员 · 贡献排行</h3><span class="hint">每分钟发言 1 点 + 捐献积分</span></div>' +
      '<div class="table-wrap"><table><thead><tr><th>身份</th><th>群友</th><th>游戏角色</th><th>贡献</th><th>加入</th><th>操作</th></tr></thead><tbody>' +
      (memberRows || '<tr><td colspan="6" class="guild-empty">还没有成员</td></tr>') + '</tbody></table></div></div>' +
      '<div class="card"><div class="guild-section-title"><h3>公告历史</h3><span class="hint">最新在前 · 最多 50 条</span></div>' +
      (annRows || '<div class="guild-empty">还没发过公告</div>') + '</div>' +
      '<div class="card"><div class="guild-section-title"><h3>待审批</h3><span class="hint">这里点同意也能入会</span></div>' +
      '<div class="table-wrap"><table><thead><tr><th>申请人</th><th>时间</th><th>操作</th></tr></thead><tbody>' +
      (requestRows || '<tr><td colspan="3" class="guild-empty">没有待审批的申请</td></tr>') + '</tbody></table></div></div>';

    wireGuildPicker();
  }

  /**
   * 公共选群友组件：数据源就是「群友档案」，任何要选人的地方都直接复用。
   *   createMemberPicker({ input, menu, scope?, limit?, status?, onPick })
   * - 输入即搜（群昵称 / QQ 名字 / 游戏角色 / 群名 / OpenID），↑↓ 移动、回车选中、ESC 收起
   * - 聚焦就列出全部群友，滚到底或点「加载更多」继续翻，不再卡在 20 条
   * - 顶部显示「匹配 N 位 · 已显示 X」，退群的人带「已退群」标签（默认不出现）
   * - scope 传一个 <select> 就能按「全部 / 私聊 / 某个群」筛；不传就是全部
   */
  function createMemberPicker(config) {
    var input = config.input;
    var menu = config.menu;
    var scopeEl = config.scope || null;
    var pageSize = Math.max(5, Math.min(100, Number(config.limit) || 20));
    var items = [];
    var total = 0;
    var active = -1;
    var timer = 0;
    var seq = 0;
    var loading = false;

    function displayName(item) { return item.name || item.groupName || item.c2cName || '某位群友'; }

    /** 筛选下拉 → 接口参数；没下拉就用调用方给的默认状态。 */
    function filterQuery() {
      var value = scopeEl ? scopeEl.value : (config.scopeValue || '');
      if (value === 'c2c') return '&scene=c2c';
      if (value === 'left') return '&status=left';
      if (value === 'all') return '&status=all';
      if (value.indexOf('group:') === 0) return '&group=' + encodeURIComponent(value.slice(6));
      return '&status=' + (config.status === 'all' ? 'all' : 'active');
    }

    function close() {
      menu.style.display = 'none';
      menu.innerHTML = '';
      active = -1;
    }

    function optionHtml(item, index) {
      var groups = String(item.groupList || '').split('|').filter(Boolean).map(function (raw) {
        return { name: raw.slice(1), inGroup: raw.charAt(0) === '+', kicked: raw.charAt(0) === 'x' };
      });
      if (!groups.length) {
        groups = String(item.groupNames || '').split('|').filter(Boolean).map(function (name) {
          return { name: name, inGroup: true };
        });
      }
      var tags = groups.slice(0, 2).map(function (g) {
        return '<span class="tag ' + (g.inGroup ? 'green' : 'ghost') + '" title="' +
          esc(g.name + (g.inGroup ? '' : ' · 已退群')) + '">' + esc(g.name) + '</span>';
      }).join('');
      if (groups.length > 2) {
        tags += '<span class="tag" title="' + esc(groups.map(function (g) {
          return g.name + (g.inGroup ? '' : '（已退）');
        }).join(' / ')) + '">+' + (groups.length - 2) + '</span>';
      }
      if (item.c2cName) tags += '<span class="tag orange" title="私聊过">私聊</span>';
      if (item.gameName) tags += '<span class="tag green" title="MC 角色">' + esc(item.gameName) + '</span>';
      if (item.guildId) tags += '<span class="tag orange">已在 ' + esc(item.guildName || '其它公会') + '</span>';
      var left = !Number(item.activeGroups) && Number(item.groupCount) > 0;
      var meta = (item.messageCount ? guildNum(item.messageCount) + ' 条' : '没发过言') +
        (item.lastSeen ? ' · ' + esc(String(item.lastSeen).slice(5, 16)) : '');
      return '<button type="button" class="picker-opt' + (index === active ? ' active' : '') + (left ? ' is-left' : '') +
        '" data-pick="' + index + '">' +
        '<span class="picker-name">' + esc(displayName(item)) + '</span>' +
        (left ? '<span class="tag ghost">已退群</span>' : '') + tags +
        '<span class="picker-meta">' + meta + '</span></button>';
    }

    function paint() {
      var keepScroll = menu.scrollTop;
      if (!items.length) {
        menu.innerHTML = '<div class="picker-empty">' +
          (input.value.trim()
            ? '这个范围里没搜到匹配的群友'
            : '本地还没有群友档案：先在群里聊两句，或去「群友档案」点同步群成员') + '</div>';
        menu.style.display = 'block';
        return;
      }
      var rest = total - items.length;
      menu.innerHTML =
        '<div class="picker-head"><span>匹配 ' + total + ' 位群友</span><span>已显示 ' + items.length + '</span></div>' +
        items.map(optionHtml).join('') +
        (rest > 0 ? '<button type="button" class="picker-more" data-more>加载更多（还有 ' + rest + ' 位）</button>' : '');
      menu.style.display = 'block';
      menu.scrollTop = keepScroll;
    }

    /** reset=true 从头发一页；false 往后追加（加载更多）。 */
    function fetchPage(reset) {
      if (loading) return;
      var mine = ++seq;
      var offset = reset ? 0 : items.length;
      loading = true;
      api('/api/members/search?limit=' + pageSize + '&offset=' + offset +
        '&q=' + encodeURIComponent(input.value.trim()) + filterQuery())
        .then(function (data) {
          if (mine !== seq) return;
          loading = false;
          var rows = (data && data.members) || [];
          items = reset ? rows : items.concat(rows);
          total = Number(data && data.total);
          if (!isFinite(total) || total < items.length) total = items.length;
          active = items.length ? (reset ? 0 : active) : -1;
          paint();
        })
        .catch(function (error) {
          if (mine !== seq) return;
          loading = false;
          items = [];
          total = 0;
          menu.innerHTML = '<div class="picker-empty">' + esc(error.message) + '</div>';
          menu.style.display = 'block';
        });
    }

    function pick(index) {
      var item = items[index];
      if (!item) return;
      close();
      input.value = '';
      items = [];
      total = 0;
      if (config.onPick) config.onPick(item);
    }

    input.addEventListener('input', function () {
      clearTimeout(timer);
      timer = setTimeout(function () { fetchPage(true); }, 180);
    });
    input.addEventListener('focus', function () { fetchPage(true); });
    input.addEventListener('keydown', function (event) {
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        if (!items.length) return;
        event.preventDefault();
        active = (active + (event.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
        paint();
        var box = menu.querySelector('.picker-opt.active');
        if (box) box.scrollIntoView({ block: 'nearest' });
        return;
      }
      if (event.key === 'Enter') {
        if (active < 0 && items.length) active = 0;
        if (active >= 0) { event.preventDefault(); pick(active); }
        return;
      }
      if (event.key === 'Escape') { close(); input.blur(); }
    });
    menu.addEventListener('mousedown', function (event) {
      var more = event.target.closest('[data-more]');
      if (more) { event.preventDefault(); fetchPage(false); return; }
      var btn = event.target.closest('[data-pick]');
      if (!btn) return;
      event.preventDefault();
      pick(Number(btn.getAttribute('data-pick')));
    });
    // 滚到底自动续一页，100 多号人不用一直点
    menu.addEventListener('scroll', function () {
      if (loading || items.length >= total) return;
      if (menu.scrollTop + menu.clientHeight >= menu.scrollHeight - 24) fetchPage(false);
    });
    // 切换「全部 / 私聊 / 某个群」时重头搜一遍，结果范围立刻跟着变
    if (scopeEl) {
      scopeEl.addEventListener('change', function () {
        items = [];
        total = 0;
        active = -1;
        fetchPage(true);
        input.focus();
      });
    }

    return {
      search: function () { fetchPage(true); },
      close: close,
      focus: function () { input.focus(); },
    };
  }

// ---- 所有「填群友 / 玩家 / 群」的地方：都能直接选（输入即搜的下拉），也能手填 ----
  // 用法：给 <input> 加 data-pick="…"
  //   member 群友 · group 群 · groupcode 群号 · player MC 玩家 · guild 公会
  //   target 发送目标（群聊场景选群 / 私聊场景选群友）
  //   cmdTarget 命令控制台目标（按 cmdScene 切）· schedule 定时任务目标（按 schScene 切）
  // 联动：data-pick-name="inputId" 选中后把昵称填进另一个框；
  //       data-pick-uuid / data-pick-platform 选中玩家后顺带填 UUID / 平台。
  var PICK_OPEN = [];

  function placePickMenu(menu, input, minWidth) {
    if (!menu || menu.style.display === 'none') return;
    var rect = input.getBoundingClientRect();
    var width = Math.min(Math.max(rect.width, minWidth || 300), window.innerWidth - 16);
    var left = Math.min(Math.max(8, rect.left), window.innerWidth - width - 8);
    var height = Math.min(menu.scrollHeight || 240, 340);
    var top = rect.bottom + 4;
    if (top + height > window.innerHeight - 8 && rect.top > height + 12) top = rect.top - height - 4;
    menu.style.position = 'fixed';
    menu.style.zIndex = '9999';
    menu.style.left = left + 'px';
    menu.style.top = Math.max(8, top) + 'px';
    menu.style.width = width + 'px';
  }

  document.addEventListener('mousedown', function (event) {
    PICK_OPEN.forEach(function (entry) {
      if (!entry.menu || entry.menu.style.display === 'none') return;
      if (entry.menu.contains(event.target) || entry.input === event.target) return;
      entry.close();
    });
  }, true);
  document.addEventListener('scroll', function (event) {
    var target = event.target;
    if (target && target.classList && target.classList.contains('picker-menu')) return;
    PICK_OPEN.forEach(function (entry) {
      if (entry.menu && entry.menu.style.display !== 'none') entry.close();
    });
  }, true);
  window.addEventListener('resize', function () {
    PICK_OPEN.forEach(function (entry) {
      if (entry.menu && entry.menu.style.display !== 'none') placePickMenu(entry.menu, entry.input, 300);
    });
  });

  function pickMemberName(item) {
    return item.name || item.groupName || item.c2cName || '某位群友';
  }

  function groupPickLabel(g) {
    return g.displayName || g.name || ('群 ' + String(g.groupOpenid || '').slice(-6));
  }

  function pickRowHtml(kind, item) {
    var name = '';
    var tags = '';
    var meta = '';
    if (kind === 'member') {
      name = pickMemberName(item);
      var groups = String(item.groupNames || '').split('|').filter(Boolean);
      if (groups.length) {
        tags += '<span class="tag">' + esc(groups[0]) + '</span>';
        if (groups.length > 1) tags += '<span class="tag">+' + (groups.length - 1) + '</span>';
      }
      if (item.c2cName) tags += '<span class="tag orange">私聊</span>';
      if (item.gameName) tags += '<span class="tag green">' + esc(item.gameName) + '</span>';
      meta = (item.messageCount ? item.messageCount + ' 条' : '没发过言') +
        (item.lastSeen ? ' · ' + esc(String(item.lastSeen).slice(5, 16)) : '');
    } else if (kind === 'group' || kind === 'groupcode') {
      name = groupPickLabel(item);
      if (item.groupCode) tags += '<span class="tag">群号 ' + esc(item.groupCode) + '</span>';
      meta = kind === 'groupcode'
        ? (item.memberCount || 0) + ' 人'
        : (item.memberCount || 0) + ' 人 · …' + String(item.groupOpenid || '').slice(-6);
    } else if (kind === 'player') {
      name = item.name || '';
      tags += '<span class="tag ' + (item.platform === 'bedrock' ? 'orange' : 'green') + '">' +
        (item.platform === 'bedrock' ? '基岩' : 'Java') + '</span>';
      meta = [item.note, item.uuid ? String(item.uuid).slice(0, 8) : ''].filter(Boolean).join(' · ');
    } else if (kind === 'guild') {
      name = item.name || '';
      meta = (item.memberCount || 0) + ' 人' + (item.ownerName ? ' · 会长 ' + item.ownerName : '');
    }
    return '<span class="picker-name">' + esc(name) + '</span>' + tags +
      (meta ? '<span class="picker-meta">' + esc(meta) + '</span>' : '');
  }

  async function fetchPickRows(kind, keyword, state) {
    var kw = String(keyword || '').trim();
    if (kind === 'member') {
      var scope = (state && state.scopeValue === 'c2c') ? '&scene=c2c' : '&status=active';
      var data = await api('/api/members/search?limit=30&q=' + encodeURIComponent(kw) + scope);
      return data.members || [];
    }
    if (kind === 'group' || kind === 'groupcode') {
      var groups = await fetchGroups();
      var needle = kw.toLowerCase();
      return groups.filter(function (g) {
        if (kind === 'groupcode' && !g.groupCode) return false;
        if (!needle) return true;
        return (groupPickLabel(g) + ' ' + (g.groupOpenid || '') + ' ' + (g.groupCode || ''))
          .toLowerCase().indexOf(needle) >= 0;
      });
    }
    if (kind === 'guild') {
      var gd = await api('/api/guilds?limit=200');
      var list = gd.guilds || [];
      var lower = kw.toLowerCase();
      return list.filter(function (g) {
        if (!lower) return true;
        return (String(g.name || '') + ' ' + String(g.ownerName || '')).toLowerCase().indexOf(lower) >= 0;
      });
    }
    if (kind === 'player') return await fetchPlayerPickRows(kw);
    return [];
  }

  async function fetchPlayerPickRows(kw) {
    var rows = [];
    var seen = {};
    function push(name, platform, uuid, note) {
      if (!name) return;
      var key = String(name).toLowerCase();
      if (seen[key]) return;
      seen[key] = 1;
      rows.push({ name: String(name), platform: platform || 'java', uuid: uuid || '', note: note || '' });
    }
    try {
      var bd = await api('/api/mc/bindings?limit=500');
      (bd.bindings || []).forEach(function (b) {
        push(b.playerName, b.platform, b.uuid, b.memberName ? ('已绑定 ' + b.memberName) : '已绑定');
      });
    } catch (error) { /* 读不到绑定表也能手填 */ }
    if (kw) {
      try {
        var found = await api('/api/server/psearch?q=' + encodeURIComponent(kw));
        (found.rows || []).forEach(function (p) {
          push(p.name, p.platform, p.uuid, p.nickname ? ('昵称 ' + p.nickname) : 'Plan 玩家');
        });
      } catch (error) { /* Plan 没开就只列本地绑定过的玩家 */ }
    }
    var needle = kw.toLowerCase();
    return rows.filter(function (r) { return !needle || r.name.toLowerCase().indexOf(needle) >= 0; }).slice(0, 40);
  }

  var PICK_AFTER = {
    sendOpenid: function () { renderSendTargets(); },
    svPlayerQuery: function () { var btn = $('svPlayerSearch'); if (btn) btn.click(); },
    gachaUser: function () { loadGachaLogs(); },
    schOpenid: function (item, state) {
      if (!$('schFormHint')) return;
      if (state.kind === 'group') $('schFormHint').textContent = '已选群聊：' + groupPickLabel(item);
      else $('schFormHint').textContent = '已选群友：' + pickMemberName(item);
    },
    mcBindQq: function (item) {
      var nameEl = $('mcBindName');
      if (nameEl && !nameEl.value.trim() && item.gameName) nameEl.value = item.gameName;
    }
  };

  function attachAnyPicker(input, resolver) {
    var menu = document.createElement('div');
    menu.className = 'picker-menu pf-float';
    menu.style.display = 'none';
    document.body.appendChild(menu);
    var items = [];
    var active = -1;
    var seq = 0;
    var timer = 0;
    var state = resolver();

    function close() { menu.style.display = 'none'; menu.innerHTML = ''; active = -1; }
    function paint() {
      if (!items.length) {
        menu.innerHTML = '<div class="picker-empty">没找到匹配的，直接手填也可以</div>';
        menu.style.display = 'block';
        return;
      }
      menu.innerHTML = '<div class="picker-head"><span>找到 ' + items.length + ' 项</span><span>↑↓ 选 · 回车确认 · 也能手填</span></div>' +
        items.map(function (item, i) {
          return '<button type="button" class="picker-opt' + (i === active ? ' active' : '') + '" data-idx="' + i + '">' +
            pickRowHtml(state.kind, item) + '</button>';
        }).join('');
      menu.style.display = 'block';
      placePickMenu(menu, input, 300);
    }
    function load() {
      var mine = ++seq;
      Promise.resolve(fetchPickRows(state.kind, input.value.trim(), state)).then(function (rows) {
        if (mine !== seq) return;
        items = rows || [];
        active = items.length ? 0 : -1;
        paint();
      }).catch(function (error) {
        if (mine !== seq) return;
        items = [];
        menu.innerHTML = '<div class="picker-empty">' + esc((error && error.message) || '读取失败，直接手填也可以') + '</div>';
        menu.style.display = 'block';
        placePickMenu(menu, input, 300);
      });
    }
    function pick(index) {
      var item = items[index];
      if (!item) return;
      close();
      if (state.kind === 'member') {
        input.value = item.openid || '';
        var nameId = input.getAttribute('data-pick-name');
        if (nameId && $(nameId)) $(nameId).value = pickMemberName(item);
      } else if (state.kind === 'group') {
        input.value = item.groupOpenid || '';
      } else if (state.kind === 'groupcode') {
        input.value = item.groupCode || '';
        rememberQunGroupCode();
        var sel = $('qunGroup');
        if (sel) {
          for (var i = 0; i < sel.options.length; i += 1) {
            if (sel.options[i].value === item.groupOpenid) { sel.selectedIndex = i; break; }
          }
        }
      } else if (state.kind === 'player') {
        input.value = item.name || '';
        var uuidId = input.getAttribute('data-pick-uuid');
        if (uuidId && $(uuidId) && item.uuid) $(uuidId).value = item.uuid;
        var platId = input.getAttribute('data-pick-platform');
        if (platId && $(platId) && item.platform) $(platId).value = item.platform;
      } else if (state.kind === 'guild') {
        input.value = item.name || '';
      }
      if (PICK_AFTER[input.id]) PICK_AFTER[input.id](item, state);
    }
    function open() { state = resolver(); load(); }

    input.addEventListener('focus', open);
    input.addEventListener('click', function () { if (menu.style.display === 'none') open(); });
    input.addEventListener('input', function () {
      clearTimeout(timer);
      timer = setTimeout(open, 160);
    });
    input.addEventListener('keydown', function (event) {
      if (menu.style.display === 'none') return;
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        if (!items.length) return;
        event.preventDefault();
        active = (active + (event.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
        paint();
        var box = menu.querySelector('.picker-opt.active');
        if (box) box.scrollIntoView({ block: 'nearest' });
        return;
      }
      if (event.key === 'Enter') {
        if (active >= 0 && items[active]) { event.preventDefault(); pick(active); }
        return;
      }
      if (event.key === 'Escape') close();
    });
    menu.addEventListener('mousedown', function (event) {
      var btn = event.target.closest('[data-idx]');
      if (!btn) return;
      event.preventDefault();
      pick(Number(btn.getAttribute('data-idx')));
    });
    var obs = new MutationObserver(function () { if (menu.style.display === 'block') placePickMenu(menu, input, 300); });
    obs.observe(menu, { attributes: true, attributeFilter: ['style'], childList: true });
    PICK_OPEN.push({ input: input, menu: menu, close: close });
    return { open: open, close: close };
  }

  function resolvePick(input) {
    var kind = input.getAttribute('data-pick');
    if (kind === 'target') {
      return currentSendScene() === 'group' ? { kind: 'group' } : { kind: 'member', scopeValue: 'c2c' };
    }
    if (kind === 'cmdTarget') {
      return cmdSceneValue() === 'group' ? { kind: 'group' } : { kind: 'member', scopeValue: 'c2c' };
    }
    if (kind === 'schedule') {
      return ($('schScene') && $('schScene').value === 'group') ? { kind: 'group' } : { kind: 'member', scopeValue: 'c2c' };
    }
    return { kind: kind };
  }

  // 任何带 data-pick 的输入框（含之后动态生成的）一聚焦就挂上候选下拉
  document.addEventListener('focusin', function (event) {
    var input = event.target;
    if (!input || input.tagName !== 'INPUT' || !input.getAttribute) return;
    if (!input.getAttribute('data-pick')) return;
    PICK_OPEN = PICK_OPEN.filter(function (entry) { return entry.input && entry.input.isConnected; });
    // 焦点换到别的框（Tab 键 / 脚本 focus 不会触发 mousedown）：把之前打开的下拉先收起来
    PICK_OPEN.forEach(function (entry) {
      if (entry.input !== input && entry.menu && entry.menu.style.display !== 'none') entry.close();
    });
    if (input.__pickAttached) return;
    input.__pickAttached = true;
    var handle = attachAnyPicker(input, function () { return resolvePick(input); });
    handle.open();
  });

  function wireGuildPicker() {
    if (!guildState.adding || !guildState.detail) return;
    var input = $('guildPickInput');
    var menu = $('guildPickMenu');
    if (!input || !menu) return;
    var scope = $('guildPickScope');
    if (scope) fillGroupSelect(scope, '全部群聊与私聊');
    guildState.picker = createMemberPicker({
      input: input,
      menu: menu,
      scope: scope,
      onPick: function (item) {
        if (item.guildId) {
          showAlert('「' + (item.name || 'TA') + '」已经在「' + (item.guildName || '别的公会') + '」里了', 'err');
          return;
        }
        api('/api/guild/member/add', {
          method: 'POST',
          body: JSON.stringify({ id: guildState.detail.guild.id, openid: item.openid })
        }).then(function (result) {
          showAlert(result.message || '已加入');
          guildState.adding = false;
          return loadGuildDetail(guildState.detail.guild.id);
        }).catch(function (error) { showAlert(error.message, 'err'); });
      }
    });
    guildState.picker.focus();
  }

  function guildPost(path, body) {
    return api(path, { method: 'POST', body: JSON.stringify(body) })
      .then(function (result) {
        showAlert(result.message || '已保存');
        guildState.editing = false;
        return loadGuilds();
      })
      .catch(function (error) { showAlert(error.message, 'err'); });
  }

  function saveGuildEdit() {
    var data = guildState.detail;
    if (!data) return;
    var name = ($('geName').value || '').trim();
    var desc = ($('geDesc').value || '').trim();
    var notice = ($('geNotice').value || '').trim();
    if (name.length < 2 || name.length > 16) { showAlert('公会名要 2~16 个字', 'err'); return; }
    if (desc.length > 500) { showAlert('公会介绍最多 500 字', 'err'); return; }
    if (notice.length > 500) { showAlert('公告最多 500 字', 'err'); return; }
    guildPost('/api/guild/update', {
      id: data.guild.id,
      name: name,
      description: desc,
      notice: notice,
      joinMode: $('geMode').value,
      publishNotice: $('gePublish').checked && !!notice,
      atAll: $('geAtAll').checked
    });
  }

  function guildWarReload() {
    return loadGuildDetail(guildState.selected);
  }

  function guildWarPost(path, body) {
    return api(path, { method: 'POST', body: JSON.stringify(body) })
      .then(function (result) {
        showAlert(result.message || '已保存');
        return guildWarReload();
      })
      .catch(function (error) { showAlert(error.message, 'err'); });
  }

  async function onGuildDetailClick(event) {
    var btn = event.target.closest('button');
    if (!btn || !guildState.detail) return;
    var guild = guildState.detail.guild;
    var war = (guildState.war && guildState.war.war) || null;
    if (btn.hasAttribute('data-gwar-tab')) {
      guildState.warTab = btn.getAttribute('data-gwar-tab');
      renderGuildDetail();
      return;
    }
    if (btn.hasAttribute('data-gwar-refresh')) { guildWarReload(); return; }
    if (btn.hasAttribute('data-gwar-open')) {
      var hoursEl = $('gwarOpenHours');
      var hours = Math.max(1, Math.min(168, Number(hoursEl ? hoursEl.value : 24) || 24));
      guildWarPost('/api/guild/war/open', { guildId: guild.id, hours: hours });
      return;
    }
    if (btn.hasAttribute('data-gwar-challenge')) {
      var nameEl = $('gwarChallengeName');
      var target = (nameEl ? nameEl.value : await uiPrompt('要约战的公会名：') || '').trim();
      if (!target) { showAlert('先填公会名', 'err'); return; }
      guildWarPost('/api/guild/war/open', { guildId: guild.id, target: target });
      return;
    }
    if (btn.hasAttribute('data-gwar-match')) {
      if (!await uiConfirm('把报名截止时间提前到现在，并立即匹配对手？')) return;
      guildWarPost('/api/guild/war/match', {});
      return;
    }
    if (btn.hasAttribute('data-gwar-settle')) {
      if (!war || !await uiConfirm('提前结算这场战事？未夺的据点会按当前战功判给高的一方。')) return;
      guildWarPost('/api/guild/war/settle', { warId: war.id });
      return;
    }
    if (btn.hasAttribute('data-gwar-signup')) {
      var memberEl = $('gwarSignMember');
      var laneEl = $('gwarSignLane');
      var openid = memberEl ? memberEl.value : '';
      if (!openid) { showAlert('先选一个成员', 'err'); return; }
      guildState.warSignMember = openid;
      guildState.warSignLane = laneEl ? laneEl.value : 'center';
      guildWarPost('/api/guild/war/signup', { guildId: guild.id, openid: openid, lane: guildState.warSignLane });
      return;
    }
    if (btn.hasAttribute('data-gwar-remove')) {
      var removeEl = $('gwarSignMember');
      var removeOpenid = removeEl ? removeEl.value : '';
      if (!removeOpenid) { showAlert('先选一个成员', 'err'); return; }
      var removeOpt = removeEl.selectedOptions && removeEl.selectedOptions[0];
      var removeName = removeOpt ? (removeOpt.textContent || '').trim() : '';
      if (!await uiConfirm('确定把' + (removeName ? '「' + removeName + '」' : '选中的成员') + '从公会战报名名单里移出吗？')) return;
      guildWarPost('/api/guild/war/cancel', { guildId: guild.id, openid: removeOpenid });
      return;
    }
    if (btn.hasAttribute('data-gwar-score')) {
      var targetOpenid = btn.getAttribute('data-gwar-score') || '';
      var input = await uiPrompt('补录多少战功？（正数，会记进 TA 所在的那一路）');
      if (input === null) return;
      var points = Math.trunc(Number(input));
      if (!isFinite(points) || points <= 0) { showAlert('战功要填正数', 'err'); return; }
      guildWarPost('/api/guild/war/score', { warId: war ? war.id : 0, openid: targetOpenid, points: points, note: '网页补录' });
      return;
    }
    if (btn.hasAttribute('data-gwar-mission-load')) {
      var missionEl = $('gwarMissionMember');
      guildState.warOpenid = missionEl ? missionEl.value : '';
      guildWarReload();
      return;
    }
    if (btn.hasAttribute('data-gwar-mission')) {
      var code = btn.getAttribute('data-gwar-mission') || '';
      guildWarPost('/api/guild/war/mission', { guildId: guild.id, openid: guildState.warOpenid, code: code });
      return;
    }
    if (btn.hasAttribute('data-gwar-season')) {
      var seasonName = await uiPrompt('新赛季名称（留空自动叫「第 N 赛季」）：', '') || '';
      if (!await uiConfirm('确定结束当前赛季、开启新赛季？所有公会的赛季积分从 0 重算。')) return;
      guildWarPost('/api/guild/war/season', { name: seasonName });
      return;
    }
    if (btn.hasAttribute('data-gedit')) { guildState.editing = true; renderGuildDetail(); return; }
    if (btn.hasAttribute('data-gcancel')) { guildState.editing = false; renderGuildDetail(); return; }
    if (btn.hasAttribute('data-gadd')) { guildState.adding = true; guildState.editing = false; renderGuildDetail(); return; }
    if (btn.hasAttribute('data-gaddclose')) { guildState.adding = false; renderGuildDetail(); return; }
    if (btn.hasAttribute('data-gsync')) {
      btn.disabled = true;
      btn.textContent = '同步中…';
      api('/api/members/sync', { method: 'POST', body: JSON.stringify({}) })
        .then(function (result) {
          showAlert('官方拉到 ' + result.fetched + ' 人，新补进本地 ' + result.added + ' 人');
          if (guildState.picker) guildState.picker.search();
        })
        .catch(function (error) { showAlert(error.message, 'err'); })
        .then(function () { btn.disabled = false; btn.textContent = '同步官方群成员'; });
      return;
    }
    if (btn.hasAttribute('data-gsave')) { saveGuildEdit(); return; }
    if (btn.hasAttribute('data-gdel')) {
      var typed = await uiPrompt('解散「' + guild.name + '」会清掉成员、公告和历史，且无法恢复。\n请输入公会名确认：');
      if (typed === null) return;
      if (typed.trim() !== guild.name) { showAlert('名字不对，没解散', 'err'); return; }
      guildPost('/api/guild/delete', { id: guild.id, confirm: typed.trim() });
      return;
    }
    var openid = btn.getAttribute('data-gopenid') || '';
    if (!openid) return;
    if (btn.hasAttribute('data-greq')) {
      guildPost('/api/guild/request/handle', { id: guild.id, openid: openid, approve: btn.getAttribute('data-greq') === '1' });
      return;
    }
    var act = btn.getAttribute('data-gact');
    if (!act) return;
    if (act === 'remove' && !await uiConfirm('把 TA 移出公会？TA 的贡献记录会一起清掉。')) return;
    if (act === 'transfer' && !await uiConfirm('把会长转给 TA？你会变成普通成员。')) return;
    var path = act === 'remove' ? '/api/guild/member/remove'
      : act === 'transfer' ? '/api/guild/member/transfer'
        : '/api/guild/member/role';
    var body = { id: guild.id, openid: openid };
    if (act === 'vice' || act === 'member') body.role = act;
    guildPost(path, body);
  }

  function startLogTimer() {
    stopLogTimer();
    if (!$('logAuto').checked) return;
    logTimer = setInterval(function () {
      if (recordPage.log === 0) loadLogs(0);
    }, 3000);
  }
  function stopLogTimer() { if (logTimer) { clearInterval(logTimer); logTimer = null; } }

