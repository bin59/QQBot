'use strict';

/* 公共分页组件：以「群友档案」分页为唯一基准，全站所有列表分页统一复用。
 * 标准结构：
 *   <div class="pg-bar" id="xxxPager">
 *     <span class="hint" data-pg-info>—</span>
 *     <div class="pg-btns">
 *       <select class="pg-size" data-pg-size title="每页显示条数"></select>
 *       <button class="btn sm" type="button" data-pg="first" title="首页">«</button>
 *       <button class="btn sm" type="button" data-pg="prev">‹ 上一页</button>
 *       <span class="pg-now" data-pg-now>1 / 1</span>
 *       <button class="btn sm" type="button" data-pg="next">下一页 ›</button>
 *       <button class="btn sm" type="button" data-pg="last" title="末页">»</button>
 *     </div>
 *   </div>
 * API：
 *   Pager.SIZES                    默认每页条数选项
 *   Pager.sizeOptions(sizes, cur)   生成 <option> 串（保留业务自定义的页大小列表）
 *   Pager.html(opts)                生成标准分页条 HTML（opts: id/sizes/size/showSize/extraClass）
 *   Pager.attach(el, handlers)      绑定事件（幂等）；handlers: { onPage(page, action), onSize(size) }
 *   Pager.paint(el, view, unit)     刷新信息与按钮；view: { page(1-based), pages, total, start?, rows? }
 */
(function () {
  var SIZES = [10, 20, 50, 100, 200, 500, 1000];

  function resolveEl(el) {
    if (typeof el === 'string') return document.getElementById(el);
    return el || null;
  }

  function sizeOptions(sizes, selected) {
    var list = sizes && sizes.length ? sizes : SIZES;
    var cur = Number(selected);
    return list.map(function (n) {
      return '<option value="' + n + '"' + (Number(n) === cur ? ' selected' : '') + '>' + n + ' 条/页</option>';
    }).join('');
  }

  function html(opts) {
    opts = opts || {};
    var sizes = opts.sizes && opts.sizes.length ? opts.sizes : SIZES;
    var showSize = opts.showSize !== false;
    return '<div class="pg-bar' + (opts.extraClass ? ' ' + opts.extraClass : '') + '"' +
      (opts.id ? ' id="' + opts.id + '"' : '') + '>' +
      '<span class="hint" data-pg-info>—</span>' +
      '<div class="pg-btns">' +
      (showSize
        ? '<select class="pg-size" data-pg-size title="每页显示条数">' +
          sizeOptions(sizes, opts.size || sizes[0]) + '</select>'
        : '') +
      '<button class="btn sm" type="button" data-pg="first" title="首页">«</button>' +
      '<button class="btn sm" type="button" data-pg="prev">‹ 上一页</button>' +
      '<span class="pg-now" data-pg-now>1 / 1</span>' +
      '<button class="btn sm" type="button" data-pg="next">下一页 ›</button>' +
      '<button class="btn sm" type="button" data-pg="last" title="末页">»</button>' +
      '</div></div>';
  }

  /** 用标准分页条替换旧分页元素，并保留原 id；返回新元素。 */
  function replace(oldEl, opts) {
    var el = resolveEl(oldEl);
    if (!el) return null;
    opts = Object.assign({}, opts || {});
    if (!opts.id && el.id) opts.id = el.id;
    var holder = document.createElement('div');
    holder.innerHTML = html(opts);
    var fresh = holder.firstElementChild;
    el.parentNode.replaceChild(fresh, el);
    return fresh;
  }

  /** 绑定翻页 / 每页条数事件；onPage 接收 1-based 页码，onSize 接收新的条数。 */
  function attach(elOrId, handlers) {
    var el = resolveEl(elOrId);
    if (!el) return null;
    handlers = handlers || {};
    if (el._pgHandlers) {
      el._pgHandlers.onPage = handlers.onPage;
      el._pgHandlers.onSize = handlers.onSize;
      return el;
    }
    el._pgHandlers = handlers;
    el.addEventListener('click', function (event) {
      var btn = event.target.closest('[data-pg]');
      if (!btn || btn.disabled || !el._pgHandlers.onPage) return;
      var action = btn.getAttribute('data-pg');
      var pages = Number(el.getAttribute('data-pg-pages')) || 1;
      var page = Number(el.getAttribute('data-pg-page')) || 1;
      var next = page;
      if (action === 'first') next = 1;
      else if (action === 'prev') next = Math.max(1, page - 1);
      else if (action === 'next') next = Math.min(pages, page + 1);
      else if (action === 'last') next = pages;
      if (next !== page) el._pgHandlers.onPage(next, action);
    });
    var sizeEl = el.querySelector('[data-pg-size]');
    if (sizeEl) {
      sizeEl.addEventListener('change', function () {
        var size = Number(sizeEl.value) || 20;
        if (el._pgHandlers.onSize) el._pgHandlers.onSize(size);
      });
    }
    return el;
  }

  /** 刷新统计文案、页码与按钮禁用状态。page 使用 1-based。 */
  function paint(elOrId, view, unit) {
    var el = resolveEl(elOrId);
    if (!el) return;
    view = view || {};
    var u = unit || '条';
    var total = Math.max(0, Number(view.total) || 0);
    var size = Math.max(1, Number(view.size) || 20);
    var pages = Math.max(1, Number(view.pages) || Math.ceil(total / size));
    var page = Math.max(1, Math.min(pages, Number(view.page) || 1));
    var start = view.start != null
      ? Number(view.start)
      : (page - 1) * size;
    var rowsLen = view.rows ? view.rows.length : Math.min(size, Math.max(0, total - start));
    var infoEl = el.querySelector('[data-pg-info]');
    var nowEl = el.querySelector('[data-pg-now]');
    var sizeEl = el.querySelector('[data-pg-size]');
    if (infoEl) {
      infoEl.textContent = total
        ? '共 ' + total + ' ' + u + ' · 第 ' + (start + 1) + '–' + (start + rowsLen) + ' ' + u
        : '共 0 ' + u;
    }
    if (nowEl) nowEl.textContent = page + ' / ' + pages;
    if (sizeEl && Number(sizeEl.value) !== size) sizeEl.value = String(size);
    el.setAttribute('data-pg-page', String(page));
    el.setAttribute('data-pg-pages', String(pages));
    Array.prototype.forEach.call(el.querySelectorAll('[data-pg]'), function (btn) {
      var action = btn.getAttribute('data-pg');
      btn.disabled = (action === 'first' || action === 'prev') ? page <= 1 : page >= pages;
    });
  }

  window.Pager = {
    SIZES: SIZES,
    sizeOptions: sizeOptions,
    html: html,
    replace: replace,
    attach: attach,
    paint: paint,
  };
})();
