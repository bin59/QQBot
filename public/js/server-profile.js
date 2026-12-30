'use strict';

  // ---- 玩家完整档案弹窗（Plan 只读库） ----
  var svDetailMask = null;
  function svEnsureDetailMask() {
    if (svDetailMask) return svDetailMask;
    svDetailMask = document.createElement('div');
    svDetailMask.id = 'svDetailMask';
    svDetailMask.className = 'ui-detail-mask';
    svDetailMask.innerHTML = '<div class="ui-detail" role="dialog" aria-modal="true">' +
      '<div class="ui-detail-head"><div><h3 id="svDetailTitle">玩家档案</h3><div class="hint" id="svDetailSub"></div></div>' +
      '<button type="button" class="btn sm" id="svDetailClose">✕ 关闭</button></div>' +
      '<div class="ui-detail-body" id="svDetailBody"><div class="hint">加载中…</div></div></div>';
    document.body.appendChild(svDetailMask);
    $('svDetailClose').onclick = svClosePlayerDetail;
    svDetailMask.onclick = function (event) { if (event.target === svDetailMask) svClosePlayerDetail(); };
    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && svDetailMask && svDetailMask.classList.contains('show')) svClosePlayerDetail();
    });
    return svDetailMask;
  }
  function svClosePlayerDetail() {
    if (svDetailMask) svDetailMask.classList.remove('show');
  }
  function svDetailKv(label, value) {
    return '<div class="sv-detail-kv"><span>' + esc(label) + '</span><b>' +
      esc(value == null || value === '' ? '—' : String(value)) + '</b></div>';
  }
  function svDetailSec(title, body) {
    return '<section class="sv-detail-sec"><h4>' + esc(title) + '</h4>' + body + '</section>';
  }
  function svDetailTable(headers, rows) {
    if (!rows.length) return '<div class="hint">无记录</div>';
    return '<div class="table-wrap"><table><thead><tr>' +
      headers.map(function (h) { return '<th>' + esc(h) + '</th>'; }).join('') +
      '</tr></thead><tbody>' + rows.join('') + '</tbody></table></div>';
  }
  function svFmtMoney(v) {
    var n = Number(v || 0);
    return (Math.round(n * 100) / 100).toLocaleString('zh-CN');
  }
  function svBjChartSVG(history) {
    var pts = (history || []).filter(function (x) { return Number.isFinite(Number(x.balance)); });
    if (pts.length < 2) return '<div class="hint">暂无南瓜币历史采样</div>';
    var W = 760, H = 150, pad = 28;
    var vals = pts.map(function (x) { return Number(x.balance); });
    var min = Math.min.apply(null, vals), max = Math.max.apply(null, vals);
    if (max === min) { max += 1; min -= 1; }
    var t0 = Number(pts[0].t), t1 = Number(pts[pts.length - 1].t);
    var span = Math.max(1, t1 - t0);
    var coords = pts.map(function (x) {
      var px = pad + (Number(x.t) - t0) / span * (W - pad * 2);
      var py = H - pad - (Number(x.balance) - min) / (max - min) * (H - pad * 2);
      return px.toFixed(1) + ',' + py.toFixed(1);
    });
    var line = coords.join(' ');
    var area = pad + ',' + (H - pad) + ' ' + line + ' ' + (W - pad) + ',' + (H - pad);
    return '<svg class="sv-chart" viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none">' +
      '<polygon points="' + area + '" fill="var(--accent-soft)" opacity=".55"></polygon>' +
      '<polyline points="' + line + '" fill="none" stroke="var(--accent)" stroke-width="2"></polyline>' +
      '<text x="' + pad + '" y="16" fill="var(--muted)" font-size="11">' + svFmtMoney(max) + '</text>' +
      '<text x="' + pad + '" y="' + (H - 6) + '" fill="var(--muted)" font-size="11">' + svFmtMoney(min) + '</text>' +
      '</svg><div class="hint" style="display:flex;justify-content:space-between">' +
      '<span>' + svWhen(t0) + '</span><span>共 ' + svNum(pts.length) + ' 个采样点 · 当前 ' + svFmtMoney(vals[vals.length - 1]) + '</span><span>' + svWhen(t1) + '</span></div>';
  }
  function svBjWorldBars(worlds) {
    if (!worlds || !worlds.length) return '<div class="hint">暂无世界时长记录</div>';
    var total = worlds.reduce(function (s, w) { return s + (w.totalMs || 0); }, 0) || 1;
    var colors = ['var(--accent)', '#6fa67c', '#c99a4b', '#8a7cc0', '#5b9bb5'];
    return '<div class="sv-bars">' + worlds.map(function (w, i) {
      var pct = Math.max(0.5, (w.totalMs || 0) / total * 100);
      return '<div class="sv-bar-row"><span class="sv-bar-name">' + esc(w.name || w.key) + '</span>' +
        '<div class="sv-bar-track"><div class="sv-bar-fill" style="width:' + pct.toFixed(1) + '%;background:' + colors[i % colors.length] + '"></div></div>' +
        '<span class="sv-bar-val">' + svDuration(Math.round((w.totalMs || 0) / 1000)) + '</span></div>';
    }).join('') + '</div>';
  }
  function svBjDetailHtml(data) {
    var bj = data.profile || {};
    var d = data.details || {};
    var join = data.join || {};
    var skin = data.skin || {};
    var out = '';
    var avatar = skin.skinUrl ? '<img class="sv-skin-avatar" src="' + esc(skin.skinUrl) + '" alt="皮肤">' : '';
    out += '<div class="sv-skin-hero">' + avatar + '<div class="grow">' +
      '<div style="font-size:18px;font-weight:700">' + esc(bj.name || '未知玩家') +
      (join.rank ? ' <span class="tag ghost">第 ' + svNum(join.rank) + ' 位加入</span>' : '') + '</div>' +
      '<div class="hint mono" style="margin-top:4px">' + esc(bj.uuid || '') + '</div>' +
      '<div class="hint" style="margin-top:6px">' + svWhen(join.first) + ' 加入 · 累计游玩 ' +
      svDuration(Math.round((bj.totalPlayMs || 0) / 1000)) + ' · ' + svNum(bj.sessionCount) + ' 次上线' +
      (skin.source && skin.source !== 'none' ? ' · 皮肤来源 ' + esc(skin.source) : '') + '</div></div></div>';

    var base = [
      svDetailKv('游戏 ID', bj.name),
      svDetailKv('UUID', bj.uuid),
      svDetailKv('平台', bj.name && bj.name.startsWith('.') ? '基岩' : 'Java'),
      svDetailKv('首次加入', svWhen(join.first) + (join.rank ? '（第 ' + svNum(join.rank) + ' 位 · ' + esc(join.source) + '）' : '')),
      svDetailKv('Plan 注册', svWhen(bj.registered)),
      svDetailKv('最近上线', svWhen(bj.lastSeen)),
      svDetailKv('累计游玩', svDuration(Math.round((bj.totalPlayMs || 0) / 1000))),
      svDetailKv('累计 AFK', svDuration(Math.round((bj.afkMs || 0) / 1000))),
      svDetailKv('有效游玩', svDuration(Math.round(Math.max(0, (bj.totalPlayMs || 0) - (bj.afkMs || 0)) / 1000))),
      svDetailKv('平均单次', svDuration(Math.round((bj.avgSessionMs || 0) / 1000))),
      svDetailKv('登录次数', svNum(bj.sessionCount)),
      svDetailKv('被踢次数', svNum(bj.timesKicked)),
      svDetailKv('OP / 封禁', (bj.opped ? 'OP' : '普通') + ' / ' + (bj.banned ? '已封禁' : '正常')),
      svDetailKv('权限组', (bj.groups && bj.groups.length) ? bj.groups.join('、') : '—'),
    ];
    out += svDetailSec('基本资料与游玩时间', '<div class="sv-detail-kvs">' + base.join('') + '</div>');

    var combat = [
      svDetailKv('南瓜币', svFmtMoney(d.balance == null ? 0 : d.balance) + (d.balanceRank ? '（排名 ' + svNum(d.balanceRank) + '）' : '')),
      svDetailKv('怪物击杀', svNum(bj.mobKills)),
      svDetailKv('总阵亡', svNum(bj.deaths)),
      svDetailKv('PVP 击杀', svNum(d.pvpKills)),
      svDetailKv('PVP 阵亡', svNum(d.pvpDeaths)),
      svDetailKv('平均延迟', bj.avgPing == null ? '—' : Math.round(bj.avgPing) + ' ms'),
    ];
    if (d.ping) combat.push(svDetailKv('延迟最低 / 最高', (d.ping.min == null ? '—' : d.ping.min + ' / ' + d.ping.max + ' ms')));
    out += svDetailSec('战斗 · 经济 · 延迟', '<div class="sv-detail-kvs">' + combat.join('') + '</div>');

    out += svDetailSec('世界时长分布', svBjWorldBars(bj.worlds));
    out += svDetailSec('南瓜币曲线', svBjChartSVG(data.balanceHistory || []));

    var ledger = data.balanceLedger || {};
    var entries = ledger.entries || [];
    var ledgerHtml = '<div class="hint" style="margin-bottom:8px">收入 ' + svFmtMoney(ledger.summary && ledger.summary.income) +
      ' · 支出 ' + svFmtMoney(ledger.summary && ledger.summary.expense) +
      ' · 净额 ' + svFmtMoney(ledger.summary && ledger.summary.net) +
      ' · 交易 ' + svNum(ledger.summary && ledger.summary.trades) + ' 笔</div>';
    ledgerHtml += svDetailTable(['时间', '类型', '变动', '余额', '对象 / 备注'], entries.slice(0, 50).map(function (e) {
      var color = e.amount > 0 ? 'var(--red)' : e.amount < 0 ? 'var(--green)' : 'var(--muted)';
      return '<tr><td>' + svWhen(e.t) + '</td><td>' + esc(e.type) + '</td><td style="color:' + color + '">' +
        (e.amount > 0 ? '+' : '') + svFmtMoney(e.amount) + '</td><td>' + svFmtMoney(e.balance) + '</td><td>' +
        esc([e.counterpart, e.note].filter(Boolean).join(' · ') || '—') + '</td></tr>';
    }));
    out += svDetailSec('南瓜币变化明细', ledgerHtml);

    // 网络 / IP / 客户端 / 扩展资料 / 世界 / 统计（沿用 Plan 深度资料）
    if ((d.ips || []).length) {
      out += svDetailSec('登录 IP', svDetailTable(['登录 IP', '首次出现', '最近出现'], d.ips.map(function (x) {
        return '<tr><td class="mono">' + esc(x.ip) + '</td><td>' + svWhen(x.first) + '</td><td>' + svWhen(x.last) + '</td></tr>';
      })));
    }
    if ((d.geolocations || []).length) {
      out += svDetailSec('地理位置', svDetailTable(['IP', '国家 / 地区', '城市', 'ASN'], d.geolocations.map(function (x) {
        return '<tr><td class="mono">' + esc(x.ip) + '</td><td>' + esc(x.country || '—') + '</td><td>' + esc(x.city || '—') + '</td><td>' + esc(x.asn || '—') + '</td></tr>';
      })));
    }
    if ((d.platforms || []).length) {
      out += svDetailSec('客户端与身份', svDetailTable(['平台', 'Java 账号', '基岩账号', '语言', '客户端版本'], d.platforms.map(function (x) {
        return '<tr><td>' + esc(x.platform) + '</td><td>' + esc(x.javaName || '—') + '</td><td>' + esc(x.bedrockName || '—') +
          '</td><td>' + esc(x.language || '—') + '</td><td>' + esc(x.clientVersion || '—') + '</td></tr>';
      })));
    }
    if (d.protocolVersion) {
      out += svDetailSec('协议版本', '<div class="sv-detail-kvs">' + svDetailKv('协议版本', d.protocolVersion) +
        (d.extension && d.extension.length ? svDetailKv('扩展字段', d.extension.length + ' 项') : '') + '</div>');
    }
    if (bj.extension && Object.keys(bj.extension).length) {
      out += svDetailSec('扩展资料（权限 / 家 / 监禁 / 余额等）', svDetailTable(['项目', '值'],
        Object.keys(bj.extension).map(function (k) {
          return '<tr><td>' + esc(k) + '</td><td>' + esc(String(bj.extension[k])) + '</td></tr>';
        })));
    }
    if (d.extensions && d.extensions.length) {
      out += svDetailSec('Plan 扩展资料', svDetailTable(['项目', '名称', '值'], d.extensions.map(function (x) {
        return '<tr><td>' + esc(x.key) + '</td><td>' + esc(x.name) + '</td><td>' + esc(x.value) + '</td></tr>';
      })));
    }
    out += svDetailSec('最近 12 次登录记录', svDetailTable(['开始', '结束', '时长', 'AFK', '击杀', '死亡'], (bj.sessions || []).map(function (x) {
      return '<tr><td>' + svWhen(x.start) + '</td><td>' + svWhen(x.end) + '</td><td>' + svDuration(Math.round((x.durationMs || 0) / 1000)) +
        '</td><td>' + svDuration(Math.round((x.afkMs || 0) / 1000)) + '</td><td>' + svNum(x.mobKills) + '</td><td>' + svNum(x.deaths) + '</td></tr>';
    })));
    if ((bj.kills || []).length) {
      out += svDetailSec('最近击杀', svDetailTable(['对手', '武器', '时间'], bj.kills.map(function (x) {
        return '<tr><td>' + esc(x.victimName || x.victimUuid || '—') + '</td><td>' + esc(x.weapon) + '</td><td>' + svWhen(x.date) + '</td></tr>';
      })));
    }
    if ((bj.nicknames || []).length) {
      out += svDetailSec('历史昵称（' + bj.nicknames.length + '）', '<div class="sv-detail-tags">' +
        bj.nicknames.map(function (x) { return '<span class="sv-detail-tag">' + esc(x.nickname) + '</span>'; }).join('') + '</div>');
    }
    if ((data.skinVersions || []).length) {
      out += svDetailSec('皮肤历史（' + data.skinVersions.length + '）', '<div class="sv-skin-thumbs">' +
        data.skinVersions.slice(0, 12).map(function (v) {
          return '<a href="' + esc(v.skinUrl) + '" target="_blank" rel="noopener" title="' + svWhen(v.capturedAt) + ' · ' + esc(v.source) + '">' +
            '<img src="' + esc(v.skinUrl) + '" alt="皮肤"></a>';
        }).join('') + '</div>');
    }
    if ((d.statTotals || []).length) {
      out += svDetailSec('MC 原版统计 · 分类汇总', '<div class="sv-detail-kvs">' +
        d.statTotals.map(function (x) { return svDetailKv(x.category, svNum(x.value)); }).join('') + '</div>');
    }
    if ((d.stats || []).length) {
      out += svDetailSec('MC 原版统计 · Top 30', svDetailTable(['统计项', '数值'], d.stats.map(function (x) {
        return '<tr><td>' + esc(x.label) + '</td><td>' + svNum(x.value) + '</td></tr>';
      })));
    }
    if ((d.extTables || []).length) {
      out += svDetailSec('扩展表格', svDetailTable(['表', '项目', '值'], d.extTables.map(function (x) {
        return '<tr><td>' + esc(x.table) + '</td><td>' + esc(x.col1) + '</td><td>' + esc(x.col2) + '</td></tr>';
      })));
    }
    if ((data.bindings || []).length) {
      out += svDetailSec('QQ 绑定（本机器人）', svDetailTable(['QQ 群昵称', 'QQ OpenID', '平台', '角色名', '绑定时间', '备注'],
        data.bindings.map(function (b) {
          return '<tr><td>' + esc(b.memberName || '—') + '</td><td class="mono">' + esc(b.qqOpenid) + '</td><td>' +
            esc(b.platform) + '</td><td>' + esc(b.playerName) + '</td><td>' + svWhen(b.boundAt) + '</td><td>' + esc(b.note || '—') + '</td></tr>';
        })));
    }
    return out;
  }
  async function svOpenPlayerDetail(keyword) {
    var mask = svEnsureDetailMask();
    $('svDetailTitle').textContent = '玩家档案 · ' + keyword;
    $('svDetailSub').textContent = 'Plan + 南瓜币只读库';
    $('svDetailBody').innerHTML = '<div class="hint">加载中…</div>';
    mask.classList.add('show');
    try {
      var uuid = keyword;
      if (!/^[0-9a-fA-F-]{36}$/.test(uuid)) {
        var hit = (svState.bjPlayers || []).find(function (p) {
          return String(p.name || '').toLowerCase() === String(keyword || '').toLowerCase()
            || String(p.name || '').toLowerCase().indexOf(String(keyword || '').toLowerCase()) >= 0;
        });
        if (hit) uuid = hit.uuid;
      }
      var data = await api('/api/bj/player?uuid=' + encodeURIComponent(uuid));
      $('svDetailTitle').textContent = '玩家档案 · ' + (data.profile ? data.profile.name : keyword);
      $('svDetailSub').textContent = data.profile ? ('UUID ' + data.profile.uuid) : '未找到';
      $('svDetailBody').innerHTML = svBjDetailHtml(data);
    } catch (error) {
      $('svDetailBody').innerHTML = '<div class="hint" style="color:var(--red)">加载失败：' + esc(error.message) + '</div>';
    }
  }

  async function svLoadRanks() {
    var kind = $('svRankKind').value;
    var offset = (svState.rankPage - 1) * svState.size;
    var data = await api('/api/server/ranks?kind=' + encodeURIComponent(kind) + '&limit=' + svState.size + '&offset=' + offset);
    if (!data.available) {
      $('svRankBody').innerHTML = '<tr><td colspan="4">' + svUnavailable(data.reason) + '</td></tr>';
      Pager.paint('svRankPager', { page: 1, pages: 1, total: 0, size: svState.size }, '人');
      return;
    }
    var rows = data.rows || [];
    $('svRankBody').innerHTML = rows.length ? rows.map(function (row, index) {
      var value = kind === 'balance' ? svNum(row.balance, 2)
        : kind === 'playtime' ? svDuration(row.value)
        : svNum(row.value);
      var extra = kind === 'playtime' ? svNum(row.extra) + ' 次登录'
        : kind === 'deaths' ? '玩家击杀 ' + svNum(row.extra)
        : kind === 'kills' ? '玩家击杀 ' + svNum(row.extra) : '';
      return '<tr><td>' + (offset + index + 1) + '</td><td>' + esc(row.name) + '</td><td>' +
        (row.platform === 'bedrock' ? '基岩' : 'Java') + '</td><td>' + value + (extra ? ' <span class="hint">' + extra + '</span>' : '') + '</td></tr>';
    }).join('') : '<tr><td colspan="4">这个榜单还没有数据</td></tr>';
    Pager.paint('svRankPager', { page: svState.rankPage, pages: svPages(data.total), total: data.total, size: svState.size }, '人');
  }

  function svRenderGroups() {
    var box = $('svGroupBox');
    if (!svState.groups.length) {
      box.innerHTML = '<span class="hint">还没见到任何群，点「刷新群列表」再试</span>';
      return;
    }
    box.innerHTML = svState.groups.map(function (group) {
      var id = group.groupOpenid;
      return '<label><input type="checkbox" value="' + esc(id) + '"' +
        (svState.picked.indexOf(id) >= 0 ? ' checked' : '') + '> ' +
        esc(group.displayName || ('群 ' + id.slice(-6))) + '</label>';
    }).join('');
  }

  async function svLoadGroups() {
    var settings = await api('/api/settings');
    svState.picked = ((settings.settings.serverInfo && settings.settings.serverInfo.groups) || []).slice();
    var data = await api('/api/groups');
    svState.groups = data.groups || [];
    svRenderGroups();
  }

  async function svLoadCommands() {
    var data = await api('/api/server/commands');
    $('svCommandBody').innerHTML = (data.commands || []).map(function (cmd) {
      return '<tr><td><span class="mono">/' + esc(cmd.name) + '</span></td><td>' +
        esc((cmd.aliases || []).map(function (a) { return '/' + a; }).join(' ')) + '</td><td>' + esc(cmd.description) + '</td></tr>';
    }).join('') || '<tr><td colspan="3">没找到服务器命令</td></tr>';
  }

