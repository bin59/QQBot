'use strict';

  // ---- 好感度面板：概览 / 榜单 / 流水（列排序 + 分页 10~1000 条/页） ----
  var FAVOR_BOARD_COLS = {
    bot: [
      { key: 'name', label: '群友' },
      { key: 'score', label: '好感' },
      { key: 'level', label: '等级' },
      { key: 'todayScore', label: '今日已得' },
      { key: 'lastGainAt', label: '最近获得' },
    ],
    received: [
      { key: 'name', label: '群友' },
      { key: 'received', label: '收到好感' },
      { key: 'givers', label: '来自人数' },
    ],
    pairs: [
      { key: 'pair', label: '来源 → 对象' },
      { key: 'score', label: '好感' },
      { key: 'level', label: '等级' },
      { key: 'totalGiven', label: '送礼次数' },
      { key: 'lastDate', label: '最近' },
    ],
  };
  var favorState = {
    board: tblReadPref('favorBoard', { size: 20, sort: 'score', dir: 'desc' }),
    log: tblReadPref('favorLog', { size: 50, sort: 'createdAt', dir: 'desc' }),
  };

  function favorWire() {
    var boardSize = $('favorBoardSize');
    if (boardSize) boardSize.innerHTML = tblSizeHtml(favorState.board.size);
    var logSize = $('favorLogSize');
    if (logSize) logSize.innerHTML = tblSizeHtml(favorState.log.size);
    var boardTable = $('favorBoardTable');
    if (boardTable) {
      tblWireSort(boardTable, 'favorBoard', favorState.board, loadFavorBoard);
      tblPaintSort(boardTable, favorState.board);
    }
    var logTable = $('favorLogTable');
    if (logTable) {
      tblWireSort(logTable, 'favorLog', favorState.log, loadFavorLogs);
      tblPaintSort(logTable, favorState.log);
    }
    tblWirePager('favorBoard', favorState.board, loadFavorBoard);
    tblWirePager('favorLog', favorState.log, loadFavorLogs);
  }

  async function loadFavor() {
    try {
      favorWire();
      var overview = await api('/api/favor/overview');
      var stats = overview.stats || {};
      $('fvStatBotUsers').textContent = String(stats.botUsers ?? 0);
      $('fvStatBotScore').textContent = String(stats.botScore ?? 0);
      $('fvStatPairs').textContent = String(stats.pairCount ?? 0);
      $('fvStatPairScore').textContent = String(stats.pairScore ?? 0);
      $('fvStatToday').textContent = String(stats.todayCount ?? 0);
      $('fvStatLogs').textContent = String(stats.totalLogs ?? 0);
      await loadFavorBoard();
      await loadFavorLogs();
    } catch (error) { showAlert(error.message, 'err'); }
  }

  async function loadFavorBoard() {
    try {
      var kind = $('favorBoardKind').value;
      var cols = FAVOR_BOARD_COLS[kind] || FAVOR_BOARD_COLS.bot;
      var st = favorState.board;
      var valid = cols.some(function (c) { return c.key === st.sort; });
      if (!valid) {
        st.sort = kind === 'received' ? 'received' : 'score';
        st.dir = 'desc';
        st.page = 1;
      }
      tblPaintSort($('favorBoardTable'), st);
      var params = new URLSearchParams();
      params.set('kind', kind);
      params.set('limit', String(st.size));
      params.set('offset', String((st.page - 1) * st.size));
      params.set('sort', st.sort);
      params.set('order', st.dir);
      var data = await api('/api/favor/boards?' + params.toString());
      var rows = data.rows || [];
      var total = Number(data.total || 0);
      var pages = Math.max(1, Math.ceil(total / st.size));
      if (st.page > pages) { st.page = pages; return loadFavorBoard(); }
      st._pages = pages;
      var start = (st.page - 1) * st.size;

      var head = '<tr><th>#</th>' + cols.map(function (c) {
        return '<th><button type="button" class="th-sort" data-sort="' + esc(c.key) + '">' +
          esc(c.label) + '<span class="th-arrow">↕</span></button></th>';
      }).join('') + '</tr>';
      var body = '';
      if (kind === 'received') {
        body = rows.map(function (row, i) {
          return '<tr><td>' + (start + i + 1) + '</td><td>' + esc(row.name || '未知群友') + '</td><td>' +
            esc(String(row.received)) + ' 分</td><td>' + esc(String(row.givers)) + ' 人</td></tr>';
        }).join('');
      } else if (kind === 'pairs') {
        body = rows.map(function (row, i) {
          return '<tr><td>' + (start + i + 1) + '</td><td>' + esc((row.fromName || '未知') + ' → ' + (row.toName || '未知')) +
            '</td><td>' + esc(String(row.score)) + ' 分</td><td>' + esc('Lv.' + row.level + ' ' + row.levelName) +
            '</td><td>' + esc(String(row.totalGiven || 0)) + '</td><td class="mono">' + esc(row.lastDate || '—') + '</td></tr>';
        }).join('');
      } else {
        body = rows.map(function (row, i) {
          return '<tr><td>' + (start + i + 1) + '</td><td>' + esc(row.name || '未知群友') + '</td><td>' + esc(String(row.score)) +
            ' 分</td><td>' + esc('Lv.' + row.level + ' ' + row.levelName) + '</td><td>' + esc(String(row.todayScore ?? 0)) +
            '</td><td class="mono">' + esc(row.lastGainAt || '—') + '</td></tr>';
        }).join('');
      }
      var unit = kind === 'pairs' ? '条' : '人';
      $('favorBoardHint').textContent = '共 ' + total + ' ' + (kind === 'pairs' ? '条单向关系' : '人') + ' · 点击列名排序';
      $('favorBoardHead').innerHTML = head;
      $('favorBoardBody').innerHTML = body || '<tr><td colspan="6">还没有数据</td></tr>';
      tblPaintSort($('favorBoardTable'), st);
      tblPaintPager('favorBoard', { page: st.page, pages: pages, total: total, start: start, rows: rows }, unit);
    } catch (error) { showAlert(error.message, 'err'); }
  }

  async function loadFavorLogs() {
    try {
      var st = favorState.log;
      var params = new URLSearchParams();
      var kind = $('favorLogKind').value;
      if (kind) params.set('kind', kind);
      var keyword = $('favorLogKeyword').value.trim();
      if (keyword) params.set('keyword', keyword);
      params.set('limit', String(st.size));
      params.set('offset', String((st.page - 1) * st.size));
      params.set('sort', st.sort);
      params.set('order', st.dir);
      var data = await api('/api/favor/logs?' + params.toString());
      var rows = data.rows || [];
      var total = Number(data.total || 0);
      var pages = Math.max(1, Math.ceil(total / st.size));
      if (st.page > pages) { st.page = pages; return loadFavorLogs(); }
      st._pages = pages;
      var start = (st.page - 1) * st.size;
      $('favorLogBody').innerHTML = rows.map(function (row) {
        var kindLabel = row.kind === 'pair' ? '💞 群友' : '💗 机器人';
        var target = row.kind === 'pair' ? (row.toName || row.toOpenid || '—') : '机器人';
        var delta = (Number(row.delta) > 0 ? '+' : '') + row.delta;
        return '<tr><td>' + kindLabel + '</td><td>' + esc(row.fromName || row.fromOpenid || '—') + '</td><td>' +
          esc(target) + '</td><td>' + esc(delta) + '</td><td>' + esc(row.reason || '') + '</td><td>' + esc(row.message || '—') +
          '</td><td class="mono">' + esc(row.createdAt || '') + '</td></tr>';
      }).join('') || '<tr><td colspan="7">' + (keyword || kind ? '没有匹配的好感记录' : '还没有好感记录') + '</td></tr>';
      tblPaintSort($('favorLogTable'), st);
      tblPaintPager('favorLog', { page: st.page, pages: pages, total: total, start: start, rows: rows });
    } catch (error) { showAlert(error.message, 'err'); }
  }

