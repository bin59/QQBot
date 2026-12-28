'use strict';

  // ---- BlockJournal 玩家板块（玩家列表 / 皮肤墙 / 加入时间），Shadow DOM 隔离样式 ----
  var bjPortalReady = false;
  var bjPortalLoading = null;
  var bjThemeStyle = null;
  // 把 QQBot 当前主题色映射进 BJ 面板的变量体系，让面板跟随后台的深/浅色主题
  function bjPortalThemeCss() {
    var root = document.documentElement;
    var cs = getComputedStyle(root);
    function v(name, fallback) { var x = cs.getPropertyValue(name).trim(); return x || fallback; }
    var light = root.dataset.theme === 'light';
    var bg = v('--bg', light ? '#eaf1f8' : '#070b14');
    var surface = v('--surface', light ? '#ffffff' : '#0e1626');
    var surface2 = v('--surface-2', light ? '#dfe9f4' : '#131e33');
    var border = v('--border', light ? '#bfd0e2' : '#223450');
    var text = v('--text', light ? '#102a42' : '#d6e7f5');
    var muted = v('--muted', light ? '#5b7691' : '#7d93b0');
    var accent = v('--accent', light ? '#0090c4' : '#00d9ff');
    var accentSoft = v('--accent-soft', light ? 'rgba(0,144,196,.12)' : 'rgba(0,217,255,.13)');
    var blue = v('--blue', light ? '#2f6fd0' : '#5b9dff');
    var orange = v('--orange', light ? '#c77600' : '#ffb547');
    var red = v('--red', light ? '#d43e63' : '#ff5f82');
    var purple = v('--purple', light ? '#7c50d0' : '#a678ff');
    var grid = v('--bg-grid', light ? 'rgba(0,110,160,.07)' : 'rgba(0,217,255,.05)');
    var redSoft = light ? 'rgba(212,62,99,.12)' : 'rgba(255,95,130,.16)';
    var blueSoft = light ? 'rgba(47,111,208,.12)' : 'rgba(91,157,255,.16)';
    var tapeYellow = light ? 'rgba(199,118,0,.14)' : 'rgba(255,181,71,.18)';
    var tapePink = light ? 'rgba(212,62,99,.14)' : 'rgba(255,95,130,.18)';
    var tapeGreen = accentSoft;
    var tapeBlue = blueSoft;
    var onAccent = light ? '#ffffff' : '#04121b';
    return '.bj-portal-shell{' +
      '--bg:' + bg + ';--paper:' + surface + ';--paper-solid:' + surface2 + ';--paper-warm:' + surface2 + ';--card:' + surface + ';' +
      '--ink:' + text + ';--ink-soft:' + text + ';--muted:' + muted + ';' +
      '--line:' + border + ';--dash:' + border + ';' +
      '--accent:' + accent + ';--accent-strong:' + accent + ';--accent-soft:' + accentSoft + ';' +
      '--yellow:' + orange + ';--orange:' + orange + ';--orange-strong:' + orange + ';' +
      '--blue:' + blue + ';--blue-strong:' + blue + ';--blue-soft:' + blueSoft + ';' +
      '--violet:' + purple + ';--red:' + red + ';--red-soft:' + redSoft + ';' +
      '--chip-1:' + accent + ';--chip-2:' + blue + ';--chip-3:' + blue + ';--chip-4:' + orange + ';' +
      '--chip-5:' + red + ';--chip-6:' + blue + ';--chip-7:' + purple + ';--chip-8:' + orange + ';' +
      '--tape-yellow:' + tapeYellow + ';--tape-pink:' + tapePink + ';--tape-green:' + tapeGreen + ';--tape-blue:' + tapeBlue + ';' +
      '--grid-line:' + grid + ';--shadow-rgb:' + (light ? '16,42,66' : '0,0,0') + ';' +
      '--btn-bg:' + surface2 + ';--btn-hover:' + border + ';--input-bg:' + bg + ';' +
      '--gold:' + orange + ';--pumpkin:' + orange + ';' +
      '--text:' + text + ';--text-soft:' + text + ';--text-dim:' + muted + ';--grass:' + accent + ';' +
      'color-scheme:' + (light ? 'light' : 'dark') + ';' +
      '}' +
      '.bj-portal-shell .btn-primary,.bj-portal-shell .gate-btn,.bj-portal-shell .btn.accent{color:' + onAccent + ' !important;}' +
      '.bj-portal-shell .btn-primary:hover{color:' + onAccent + ' !important;}';
  }
  function bjApplyTheme() {
    if (!bjThemeStyle) return;
    bjThemeStyle.textContent = bjPortalThemeCss();
  }
  function svMountBjPortal() {
    if (bjPortalReady) return Promise.resolve();
    if (bjPortalLoading) return bjPortalLoading;
    var host = $('bjPortalHost');
    if (!host) return Promise.resolve();
    var assetMeta = document.querySelector('meta[name="asset-version"]');
    var assetQuery = assetMeta && assetMeta.content ? '?v=' + encodeURIComponent(assetMeta.content) : '';
    bjPortalLoading = Promise.all([
      fetch('/bj-portal/assets/portal.css' + assetQuery).then(function (r) { if (!r.ok) throw new Error('CSS 加载失败'); return r.text(); }),
      import('/bj-portal/portal.js' + assetQuery)
    ]).then(function (res) {
      var css = res[0].replace(/:root/g, ':host');
      var shadow = host.shadowRoot || host.attachShadow({ mode: 'open' });
      shadow.innerHTML = '<style>' + css + '</style><style id="bjThemeVars"></style><div id="bj-app"></div>';
      bjThemeStyle = shadow.getElementById('bjThemeVars');
      bjApplyTheme();
      if (!window.__bjThemeWatch) {
        window.__bjThemeWatch = true;
        new MutationObserver(bjApplyTheme).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
      }
      return res[1].mountBjPortal(shadow.getElementById('bj-app'));
    }).then(function () {
      bjPortalReady = true;
    }).catch(function (e) {
      bjPortalLoading = null;
      host.textContent = '玩家面板加载失败：' + (e && e.message ? e.message : String(e));
    });
    return bjPortalLoading;
  }

  async function svLoadPlayers() {
    var data = await api('/api/bj/players');
    svState.bjPlayers = data.players || [];
    try {
      var live = await api('/api/server/players?limit=1');
      svState.onlineNames = live.onlineNames || [];
    } catch (error) { svState.onlineNames = []; }
    svRenderPlayers();
  }
  function svRenderPlayers() {
    var all = svState.bjPlayers || [];
    var q = ($('svPlayerQuery') ? $('svPlayerQuery').value : '').trim().toLowerCase();
    var rows = q ? all.filter(function (p) {
      return String(p.name || '').toLowerCase().indexOf(q) >= 0
        || String(p.uuid || '').toLowerCase().indexOf(q) >= 0;
    }) : all.slice();
    var sort = $('svPlayerSort') ? $('svPlayerSort').value : 'lastSeen';
    rows.sort(function (a, b) {
      if (sort === 'name') return String(a.name || '').localeCompare(String(b.name || ''));
      return Number(b[sort] || 0) - Number(a[sort] || 0);
    });
    var pages = Math.max(1, Math.ceil(rows.length / svState.size));
    if (svState.playerPage > pages) svState.playerPage = pages;
    var start = (svState.playerPage - 1) * svState.size;
    var view = rows.slice(start, start + svState.size);
    $('svPlayerBody').innerHTML = view.length ? view.map(function (row, index) {
      var badge = row.joinRank ? ' <span class="tag ghost" title="第 ' + svNum(row.joinRank) + ' 位加入">#' + svNum(row.joinRank) + '</span>' : '';
      return '<tr class="sv-player-row" data-player="' + esc(row.uuid || row.name) + '" title="点击查看完整档案">' +
        '<td>' + (start + index + 1) + '</td><td><b>' + esc(row.name) + '</b>' + badge + '</td><td class="mono" style="font-size:11px;color:var(--muted)">' +
        esc(String(row.uuid || '').slice(0, 13)) + '…</td><td>' + svWhen(row.joinFirst || row.registered) + '</td><td>' +
        svDuration(Math.round((row.totalPlayMs || 0) / 1000)) + '</td><td>' + svNum(row.sessionCount) + '</td><td>' +
        svWhen(row.lastSeen) + '</td><td>' + (row.balance == null ? '—' : svNum(row.balance)) + '</td><td>' +
        ((svState.onlineNames || []).indexOf(row.name) >= 0
          ? '<b style="color:var(--accent)">在线</b>' : '—') + '</td></tr>';
    }).join('') : '<tr><td colspan="9">没有匹配的玩家</td></tr>';
    $('svPlayerPage').textContent = '第 ' + svState.playerPage + ' / ' + pages + ' 页 · 共 ' + svNum(rows.length) + ' / ' + svNum(all.length) + ' 人';
  }

