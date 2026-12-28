'use strict';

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

