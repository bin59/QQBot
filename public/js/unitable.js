/**
 * 统一列表表格增强：自动接管后台所有 <table>，提供统一外观、表头排序、
 * 关键字搜索、枚举列筛选与分页。
 *
 * 设计要点：
 * - 不重建行 DOM，只通过 appendChild 重排 + style.display 隐藏，完整保留各行原有事件绑定；
 * - 已有独立分页条的表格（如群友档案、MC 绑定、好感榜、南瓜币榜）沿用原分页，只叠加搜索/筛选/排序；
 * - MutationObserver 监听 tbody 变化，异步刷新数据后自动重新应用排序与筛选；
 * - 页大小与排序偏好存 localStorage，深色 / 浅色主题均由 CSS 变量驱动。
 */
'use strict';

var UNI_PAGE_SIZES = [10, 20, 50, 100, 200, 500];
// 适合做下拉筛选的列（枚举型字段）
var UNI_FILTER_NAME = /状态|类型|来源|权限|平台|分类|方式|场景|等级|结果|服务器|模式|角色|目录|存档|身份|级别|档次|动作|渠道|分组|群体|群/;
var UNI_NOSORT_NAME = /^(操作|选择|全选|)$/;

function uniReadPref(key) {
  var pref = { size: 20, col: -1, dir: 'asc' };
  try {
    var saved = JSON.parse(localStorage.getItem('qqbot.uni.' + key) || 'null');
    if (saved && typeof saved === 'object') {
      if (UNI_PAGE_SIZES.indexOf(Number(saved.size)) >= 0) pref.size = Number(saved.size);
      if (Number.isInteger(saved.col) && saved.col >= 0) pref.col = saved.col;
      if (saved.dir === 'asc' || saved.dir === 'desc') pref.dir = saved.dir;
    }
  } catch (error) { /* 忽略损坏的偏好 */ }
  return pref;
}

function uniSavePref(ut) {
  try {
    localStorage.setItem('qqbot.uni.' + ut.key, JSON.stringify({ size: ut.size, col: ut.sort.col, dir: ut.sort.dir }));
  } catch (error) { /* 忽略 */ }
}

function uniText(el) {
  return String(el && el.textContent ? el.textContent : '').trim().replace(/\s+/g, ' ');
}

/** 解析单元格文本用于排序：数字（含千分位、¥、万/亿、百分比）按数值，日期按字符串。 */
function uniSortValue(text) {
  var s = String(text == null ? '' : text).trim();
  if (!s) return '';
  // ISO 日期 / 时间按字符串比较，避免被截成年份数字
  if (/^\d{4}[-/]\d{1,2}[-/]\d{1,2}/.test(s) || /^\d{1,2}:\d{2}(:\d{2})?$/.test(s)) return s.toLowerCase();
  var cleaned = s.replace(/[,，¥￥$\s]/g, '');
  var m = /^(-?\d+(?:\.\d+)?)\s*(万|亿|%|分|条|次|人|天|小时|分钟|秒|ms|s)?/i.exec(cleaned);
  if (m && /^-?\d/.test(cleaned)) {
    var n = Number(m[1]);
    if (!Number.isFinite(n)) return s.toLowerCase();
    if (m[2] === '万') n *= 10000;
    else if (m[2] === '亿') n *= 100000000;
    return n;
  }
  return s.toLowerCase();
}

function uniSortRows(rows, col, dir) {
  var sign = dir === 'asc' ? 1 : -1;
  return rows.slice().sort(function (a, b) {
    var av = uniSortValue(a.cells[col] ? a.cells[col].textContent : '');
    var bv = uniSortValue(b.cells[col] ? b.cells[col].textContent : '');
    if (av === '' || av == null) return bv === '' || bv == null ? 0 : 1;
    if (bv === '' || bv == null) return -1;
    if (typeof av === 'number' && typeof bv === 'number') return (av - bv) * sign;
    return String(av).localeCompare(String(bv), 'zh-CN', { numeric: true }) * sign;
  });
}

function uniCollectRows(ut) {
  var minCells = ut.headers.length > 1 ? 2 : 1;
  var out = [];
  Array.prototype.forEach.call(ut.tbody.children, function (tr) {
    if (tr.tagName !== 'TR') return;
    if (tr.classList.contains('uni-empty-row') || tr.classList.contains('member-more-row')) return;
    if (tr.cells.length < minCells) return;
    if (tr.cells.length === 1 && ut.headers.length > 1) return; // colspan 占位行（加载中 / 暂无数据）
    out.push(tr);
  });
  return out;
}

function uniSignature(rows) {
  var parts = [];
  for (var i = 0; i < rows.length; i++) {
    var text = rows[i].textContent || '';
    parts.push(text.length + ':' + text.slice(0, 100));
  }
  return parts.join('|');
}

function uniHasOwnPager(table) {
  var next = table.nextElementSibling;
  if (!next) return false;
  if (next.classList.contains('tbl-pager') || next.classList.contains('pe-pager') || next.classList.contains('sch-pager')) return true;
  var id = String(next.id || '');
  return /Pager$/.test(id) || /pe-pager/.test(next.className || '');
}

/** 根据列内容的枚举程度挑选最多 2 个筛选下拉。 */
function uniBuildFilterSpecs(ut, rows) {
  var specs = [];
  if (!rows.length) return specs;
  for (var col = 0; col < ut.headers.length; col++) {
    var name = uniText(ut.headers[col]);
    if (!UNI_FILTER_NAME.test(name)) continue;
    if (ut.headers[col].querySelector('input, select, button')) continue;
    var values = Object.create(null);
    var totalLen = 0;
    for (var i = 0; i < rows.length; i++) {
      var cell = rows[i].cells[col];
      if (!cell) continue;
      var v = uniText(cell);
      if (v) values[v] = (values[v] || 0) + 1;
      totalLen += v.length;
    }
    var keys = Object.keys(values);
    if (keys.length < 2 || keys.length > 12 || keys.length > rows.length * 0.8) continue;
    if (totalLen / rows.length > 28) continue;
    keys.sort(function (a, b) { return values[b] - values[a] || a.localeCompare(b, 'zh-CN'); });
    specs.push({ col: col, name: name, values: keys });
    if (specs.length >= 2) break;
  }
  return specs;
}

function uniLooksNumericCol(ut, col, rows) {
  if (!rows.length) return false;
  var sample = rows.slice(0, 20);
  var numeric = 0;
  for (var i = 0; i < sample.length; i++) {
    var cell = sample[i].cells[col];
    var v = uniText(cell);
    if (!v) continue;
    if (typeof uniSortValue(v) === 'number') numeric++;
  }
  return numeric >= Math.max(1, sample.length * 0.6);
}

function uniBuildBar(ut) {
  var bar = document.createElement('div');
  bar.className = 'uni-bar';
  bar.innerHTML =
    '<label class="uni-search-wrap">' +
      '<span class="uni-search-icon" aria-hidden="true">⌕</span>' +
      '<input class="uni-search" type="search" placeholder="搜索本表…" autocomplete="off" aria-label="搜索本表" />' +
    '</label>' +
    '<span class="uni-filters"></span>' +
    '<span class="uni-info">—</span>' +
    '<button type="button" class="uni-clear" title="清空排序与筛选">清空</button>';
  ut.bar = bar;
  ut.search = bar.querySelector('.uni-search');
  ut.filtersEl = bar.querySelector('.uni-filters');
  ut.info = bar.querySelector('.uni-info');
  ut.clearBtn = bar.querySelector('.uni-clear');

  ut.search.addEventListener('input', function () {
    ut.keyword = ut.search.value;
    ut.page = 1;
    uniApply(ut, true);
  });
  ut.clearBtn.addEventListener('click', function () {
    ut.keyword = '';
    ut.search.value = '';
    ut.filters = [];
    ut.sort = { col: -1, dir: 'asc' };
    ut.page = 1;
    uniSavePref(ut);
    uniApply(ut, true);
  });
  ut.table.parentNode.insertBefore(bar, ut.table);
}

function uniBuildPager(ut) {
  if (ut.ownPager) return;
  var pager = document.createElement('div');
  pager.className = 'uni-pager';
  pager.innerHTML =
    '<span class="uni-pager-info">—</span>' +
    '<div class="uni-pager-btns">' +
      '<select class="uni-size" title="每页显示条数">' +
        UNI_PAGE_SIZES.map(function (n) {
          return '<option value="' + n + '"' + (n === ut.size ? ' selected' : '') + '>' + n + ' 条/页</option>';
        }).join('') +
      '</select>' +
      '<button type="button" class="btn sm" data-uni-pg="first" title="首页">«</button>' +
      '<button type="button" class="btn sm" data-uni-pg="prev">‹ 上一页</button>' +
      '<span class="uni-pg-now">1 / 1</span>' +
      '<button type="button" class="btn sm" data-uni-pg="next">下一页 ›</button>' +
      '<button type="button" class="btn sm" data-uni-pg="last" title="末页">»</button>' +
    '</div>';
  ut.pager = pager;
  ut.pagerInfo = pager.querySelector('.uni-pager-info');
  ut.sizeEl = pager.querySelector('.uni-size');
  ut.pgNow = pager.querySelector('.uni-pg-now');
  ut.sizeEl.addEventListener('change', function () {
    ut.size = Number(ut.sizeEl.value) || 20;
    ut.page = 1;
    uniSavePref(ut);
    uniApply(ut, true);
  });
  pager.addEventListener('click', function (event) {
    var btn = event.target.closest('[data-uni-pg]');
    if (!btn || btn.disabled) return;
    var act = btn.getAttribute('data-uni-pg');
    if (act === 'first') ut.page = 1;
    else if (act === 'prev') ut.page = Math.max(1, ut.page - 1);
    else if (act === 'next') ut.page = Math.min(ut.pages, ut.page + 1);
    else if (act === 'last') ut.page = ut.pages;
    uniApply(ut, true);
    // 翻页后表格滚回顶部，避免停在上一页的滚动位置
    var wrap = ut.table.closest('.table-wrap');
    if (wrap && wrap.scrollHeight > wrap.clientHeight) wrap.scrollTop = 0;
  });
  ut.table.parentNode.insertBefore(pager, ut.table.nextSibling);
}

function uniBindHeaders(ut) {
  Array.prototype.forEach.call(ut.headers, function (th, idx) {
    // 已有 [data-sort] 排序按钮或表头含表单控件时，保留原有排序 / 全选逻辑
    if (th.querySelector('[data-sort], input, select, button, a')) return;
    var label = uniText(th);
    if (!label || UNI_NOSORT_NAME.test(label)) return;
    th.classList.add('uni-sortable');
    th.setAttribute('data-uni-col', String(idx));
    th.title = '点击按「' + label + '」排序';
    th.addEventListener('click', function (event) {
      if (event.target.closest('button, a, input, select')) return;
      if (ut.sort.col === idx) ut.sort.dir = ut.sort.dir === 'asc' ? 'desc' : 'asc';
      else {
        ut.sort.col = idx;
        ut.sort.dir = uniLooksNumericCol(ut, idx, ut.rows) ? 'desc' : 'asc';
      }
      ut.page = 1;
      uniSavePref(ut);
      uniApply(ut, true);
    });
  });
}

function uniPaintSort(ut) {
  for (var i = 0; i < ut.headers.length; i++) {
    var th = ut.headers[i];
    if (!th.classList.contains('uni-sortable')) continue;
    var active = ut.sort.col === i;
    th.classList.toggle('uni-sorted', active);
    th.setAttribute('aria-sort', active ? (ut.sort.dir === 'asc' ? 'ascending' : 'descending') : 'none');
    var arrow = th.querySelector('.uni-arrow');
    if (!arrow) {
      arrow = document.createElement('span');
      arrow.className = 'uni-arrow';
      th.appendChild(arrow);
    }
    arrow.textContent = active ? (ut.sort.dir === 'asc' ? '▲' : '▼') : '↕';
  }
}

function uniSyncFilters(ut, rows) {
  var specs = uniBuildFilterSpecs(ut, rows);
  var sig = specs.map(function (s) { return s.col + ':' + s.values.join('|'); }).join(';;');
  if (sig === ut.filterSig) return;
  ut.filterSig = sig;
  ut.filters = ut.filters.filter(function (f) {
    return specs.some(function (s) { return s.col === f.col && s.values.indexOf(f.value) >= 0; });
  });
  ut.filtersEl.innerHTML = specs.map(function (s) {
    var current = ut.filters.filter(function (f) { return f.col === s.col; })[0];
    var val = current ? current.value : '';
    return '<select class="uni-filter" data-uni-col="' + s.col + '" title="按「' + s.name + '」筛选">' +
      '<option value="">全部' + s.name + '</option>' +
      s.values.map(function (v) {
        return '<option value="' + v.replace(/"/g, '&quot;') + '"' + (v === val ? ' selected' : '') + '>' + v + '</option>';
      }).join('') +
      '</select>';
  }).join('');
  Array.prototype.forEach.call(ut.filtersEl.querySelectorAll('.uni-filter'), function (sel) {
    sel.addEventListener('change', function () {
      var col = Number(sel.getAttribute('data-uni-col'));
      var value = sel.value;
      ut.filters = ut.filters.filter(function (f) { return f.col !== col; });
      if (value) ut.filters.push({ col: col, value: value });
      ut.page = 1;
      uniApply(ut, true);
    });
  });
}

function uniApply(ut, force) {
  var rows = uniCollectRows(ut);
  var sig = uniSignature(rows);
  if (!force && sig === ut.signature) return;
  ut.signature = sig;
  ut.rows = rows;
  uniSyncFilters(ut, rows);

  var kw = (ut.keyword || '').trim().toLowerCase();
  var matched = rows.filter(function (tr) {
    if (kw && String(tr.textContent || '').toLowerCase().indexOf(kw) < 0) return false;
    for (var i = 0; i < ut.filters.length; i++) {
      var f = ut.filters[i];
      if (uniText(tr.cells[f.col]) !== f.value) return false;
    }
    return true;
  });
  var ordered = ut.sort.col >= 0 && ut.sort.col < ut.headers.length
    ? uniSortRows(matched, ut.sort.col, ut.sort.dir)
    : matched;

  var total = rows.length;
  var count = ordered.length;
  var pageSize = ut.ownPager ? Math.max(1, count) : ut.size;
  var pages = Math.max(1, Math.ceil(count / pageSize));
  if (ut.page > pages) ut.page = pages;
  if (ut.page < 1) ut.page = 1;
  ut.pages = pages;
  var start = (ut.page - 1) * pageSize;
  var pageRows = ordered.slice(start, start + pageSize);

  // 先隐藏全部数据行，再按当前页显示并按排序顺序重排（保留行内事件绑定）
  rows.forEach(function (tr) { tr.style.display = 'none'; });
  ordered.forEach(function (tr) { ut.tbody.appendChild(tr); });
  pageRows.forEach(function (tr) { tr.style.display = ''; });

  var oldEmpty = ut.tbody.querySelector('.uni-empty-row');
  if (oldEmpty) oldEmpty.remove();
  if (!count) {
    // 数据还在加载时保留原「加载中…」占位行，不叠加「暂无数据」
    var hasPlaceholder = Array.prototype.some.call(ut.tbody.children, function (tr) {
      return tr.cells.length === 1 && /加载中|请稍候/.test(tr.textContent || '');
    });
    if (!hasPlaceholder) {
      var empty = document.createElement('tr');
      empty.className = 'uni-empty-row';
      var td = document.createElement('td');
      td.colSpan = Math.max(1, ut.headers.length);
      td.textContent = total ? '没有符合筛选条件的记录' : '暂无数据';
      empty.appendChild(td);
      ut.tbody.appendChild(empty);
    }
  }

  var active = ut.keyword.trim() || ut.filters.length || ut.sort.col >= 0;
  ut.info.textContent = total
    ? (count === total ? '共 ' + total + ' 条' : '筛出 ' + count + ' / 共 ' + total + ' 条')
    : '共 0 条';
  ut.clearBtn.disabled = !active;

  if (ut.pager) {
    ut.pagerInfo.textContent = count
      ? '共 ' + count + ' 条 · 第 ' + (start + 1) + '–' + (start + pageRows.length) + ' 条'
      : '共 0 条';
    ut.pgNow.textContent = ut.page + ' / ' + pages;
    ut.sizeEl.value = String(ut.size);
    Array.prototype.forEach.call(ut.pager.querySelectorAll('[data-uni-pg]'), function (btn) {
      var act = btn.getAttribute('data-uni-pg');
      btn.disabled = (act === 'first' || act === 'prev') ? ut.page <= 1 : ut.page >= pages;
    });
  }
  uniPaintSort(ut);
}

function initOneTable(table, index) {
  if (table.getAttribute('data-uni-skip') === '1' || table._uniTable) return;
  var thead = table.querySelector('thead');
  var tbody = table.querySelector('tbody');
  if (!thead || !tbody || !thead.querySelector('tr')) return;
  var headers = Array.prototype.slice.call(thead.querySelectorAll('tr:last-child th, tr:last-child td'));
  if (!headers.length) return;

  var key = tbody.id || table.id || ('tbl' + index);
  var pref = uniReadPref(key);
  var ut = {
    table: table,
    tbody: tbody,
    headers: headers,
    key: key,
    size: pref.size,
    sort: { col: pref.col, dir: pref.dir },
    page: 1,
    pages: 1,
    keyword: '',
    filters: [],
    filterSig: '',
    signature: '',
    rows: [],
    ownPager: uniHasOwnPager(table),
  };
  table._uniTable = ut;
  table.classList.add('uni-table');
  uniBuildBar(ut);
  uniBuildPager(ut);
  uniBindHeaders(ut);
  uniApply(ut, true);

  // 异步刷新数据后自动重算排序 / 筛选 / 分页
  if (typeof MutationObserver === 'function') {
    var observer = new MutationObserver(function () { uniApply(ut, false); });
    observer.observe(tbody, { childList: true, subtree: true, characterData: true });
    ut.observer = observer;
  }
}

function initUniTables() {
  var tables = document.querySelectorAll('table');
  var index = 0;
  Array.prototype.forEach.call(tables, function (table) {
    index++;
    if (table.getAttribute('data-uni-skip') === '1' || table._uniTable) return;
    var thead = table.querySelector('thead');
    // 表头由 JS 动态填充的（如好感榜）：等表头出现后再初始化
    if (thead && !thead.querySelector('tr') && typeof MutationObserver === 'function') {
      var headObserver = new MutationObserver(function () {
        if (thead.querySelector('tr')) {
          headObserver.disconnect();
          initOneTable(table, index);
        }
      });
      headObserver.observe(thead, { childList: true });
      return;
    }
    initOneTable(table, index);
  });
}

initUniTables();
