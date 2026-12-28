'use strict';

  // ---- MC工具与资源 · 资源导航：分类小卡片 + 搜索 + 后台增删改 ----
  var mcresRows = [];        // 全量（含停用的）
  var mcresCat = '';         // 当前分类，'' = 全部
  var mcresKw = '';
  var mcresEditingId = 0;
  var mcresManageOpen = false;
  var mcresIconVer = 0;      // 重拉图标后加在 URL 上，绕开浏览器缓存

  function mcresDomain(url) {
    try { return new URL(url).hostname.replace(/^www\./, ''); } catch (error) { return String(url || ''); }
  }

  /** 按标题算一个稳定的色相，首字母色块用。 */
  function mcresHue(text) {
    var h = 0;
    var s = String(text || '');
    for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 360;
    return h;
  }

  function mcresIconHtml(row) {
    var title = String(row.title || '?');
    var letter = title.trim().charAt(0).toUpperCase() || '?';
    var bg = 'hsl(' + mcresHue(title) + ', 42%, 42%)';
    if (row.icon) {
      return '<span class="mcres-ico" style="background:' + bg + '"><span class="mcres-letter">' + esc(row.icon) + '</span></span>';
    }
    return '<span class="mcres-ico" style="background:' + bg + '">'
      + '<span class="mcres-letter">' + esc(letter) + '</span>'
      + '<img src="/mcres-icons/' + row.id + '?v=' + mcresIconVer + '" alt="" loading="lazy" '
      + 'onload="this.parentNode.classList.add(\'has-img\')" onerror="this.remove()" />'
      + '</span>';
  }

  function mcresCardHtml(row) {
    var desc = String(row.description || '').trim() || '（还没有简介）';
    return '<a class="mcres-card" href="' + esc(row.url) + '" target="_blank" rel="noopener noreferrer" '
      + 'title="' + esc(row.title + ' · ' + row.url) + '">'
      + mcresIconHtml(row)
      + '<span class="mcres-body">'
      + '<span class="mcres-ttl">' + esc(row.title) + '<span class="mcres-arrow">↗</span></span>'
      + '<span class="mcres-desc">' + esc(desc) + '</span>'
      + '<span class="mcres-meta"><span>' + esc(mcresDomain(row.url)) + '</span>'
      + (row.category ? '<span class="tag">' + esc(row.category) + '</span>' : '')
      + (row.oss ? '<span class="tag green">开源</span>' : '')
      + '</span>'
      + '</span></a>';
  }

  function mcresCategories() {
    var list = [];
    mcresRows.forEach(function (row) {
      if (!row.enabled) return;
      if (row.category && list.indexOf(row.category) < 0) list.push(row.category);
    });
    return list;
  }

  function mcresVisibleRows() {
    var kw = mcresKw.trim().toLowerCase();
    return mcresRows.filter(function (row) {
      if (!row.enabled) return false;
      if (mcresCat && row.category !== mcresCat) return false;
      if (!kw) return true;
      var hay = [row.title, row.description, row.url, row.category, row.tags].join(' ').toLowerCase();
      return hay.indexOf(kw) >= 0;
    });
  }

  function mcresRenderChips() {
    var box = $('mcresChips');
    if (!box) return;
    var cats = mcresCategories();
    var allCount = mcresRows.filter(function (row) { return row.enabled; }).length;
    var html = '<button type="button" class="mcres-chip' + (mcresCat === '' ? ' active' : '') + '" data-mcres-cat="">'
      + '全部<b>' + allCount + '</b></button>';
    cats.forEach(function (cat) {
      var n = mcresRows.filter(function (row) { return row.enabled && row.category === cat; }).length;
      html += '<button type="button" class="mcres-chip' + (mcresCat === cat ? ' active' : '') + '" data-mcres-cat="' + esc(cat) + '">'
        + esc(cat) + '<b>' + n + '</b></button>';
    });
    box.innerHTML = html;
    box.querySelectorAll('[data-mcres-cat]').forEach(function (btn) {
      btn.onclick = function () {
        mcresCat = btn.getAttribute('data-mcres-cat') || '';
        mcresRenderChips();
        mcresRenderGrid();
      };
    });
  }

  function mcresRenderGrid() {
    var grid = $('mcresGrid');
    var empty = $('mcresEmpty');
    var count = $('mcresCount');
    if (!grid) return;
    var rows = mcresVisibleRows();
    grid.innerHTML = rows.map(mcresCardHtml).join('');
    if (empty) empty.hidden = rows.length > 0;
    if (count) {
      var total = mcresRows.filter(function (row) { return row.enabled; }).length;
      count.textContent = '共 ' + total + ' 个资源'
        + (rows.length !== total ? '，当前筛出 ' + rows.length + ' 个' : '')
        + (mcresCat ? ' · 分类：' + mcresCat : '')
        + (mcresKw.trim() ? ' · 关键词：' + mcresKw.trim() : '');
    }
  }

  function mcresFillCategoryList() {
    var list = $('mrCategoryList');
    if (!list) return;
    list.innerHTML = mcresCategories().map(function (cat) {
      return '<option value="' + esc(cat) + '"></option>';
    }).join('');
  }

  function mcresRenderTable() {
    var body = $('mcresBody');
    if (!body) return;
    var total = $('mcresTotal');
    if (total) total.textContent = mcresRows.length + ' 条';
    body.innerHTML = mcresRows.map(function (row) {
      return '<tr>'
        + '<td class="mono">' + row.id + '</td>'
        + '<td><b>' + esc(row.title) + '</b></td>'
        + '<td>' + esc(row.category || '-') + '</td>'
        + '<td class="mono"><a href="' + esc(row.url) + '" target="_blank" rel="noopener noreferrer">' + esc(mcresDomain(row.url)) + '</a></td>'
        + '<td>' + (row.oss ? '<span class="tag green">开源</span>' : '<span class="tag">-</span>') + '</td>'
        + '<td class="mono">' + row.sort + '</td>'
        + '<td>' + (row.enabled ? '<span class="tag green">启用</span>' : '<span class="tag red">停用</span>') + '</td>'
        + '<td class="kw-ops">'
        + '<button class="btn sm" data-mcres-edit="' + row.id + '">编辑</button> '
        + '<button class="btn sm" data-mcres-toggle="' + row.id + '" data-on="' + (row.enabled ? '1' : '0') + '">' + (row.enabled ? '停用' : '启用') + '</button> '
        + '<button class="btn sm" data-mcres-icon="' + row.id + '" title="清掉这张图标缓存，下次访问重新拉">重拉图标</button> '
        + '<button class="btn sm danger" data-mcres-del="' + row.id + '">删除</button>'
        + '</td></tr>';
    }).join('') || '<tr><td colspan="8">还没有资源，用上面的表单添加一条</td></tr>';

    body.querySelectorAll('[data-mcres-edit]').forEach(function (btn) {
      btn.onclick = function () {
        var row = mcresRows.find(function (item) { return item.id === Number(btn.dataset.mcresEdit); });
        if (!row) return;
        mcresEditingId = row.id;
        $('mrTitle').value = row.title;
        $('mrUrl').value = row.url;
        $('mrDesc').value = row.description || '';
        $('mrCategory').value = row.category || '';
        $('mrTags').value = row.tags || '';
        $('mrIcon').value = row.icon || '';
        $('mrOss').checked = !!row.oss;
        $('mrEnabled').checked = !!row.enabled;
        $('mrSort').value = row.sort;
        $('mcresFormTitle').textContent = '编辑资源 · ' + row.title;
        $('mcresSubmit').textContent = '保存修改';
        $('mcresCancel').style.display = '';
        $('mrTitle').focus();
        if ($('mcresManage')) $('mcresManage').scrollIntoView({ behavior: 'smooth', block: 'start' });
      };
    });

    body.querySelectorAll('[data-mcres-toggle]').forEach(function (btn) {
      btn.onclick = function () {
        api('/api/mcres/toggle', {
          method: 'POST',
          body: JSON.stringify({ id: Number(btn.dataset.mcresToggle), enabled: btn.dataset.on !== '1' })
        }).then(loadMcres).catch(function (error) { showAlert(error.message, 'err'); });
      };
    });

    body.querySelectorAll('[data-mcres-icon]').forEach(function (btn) {
      btn.onclick = function () {
        api('/api/mcres/refresh-icon', {
          method: 'POST',
          body: JSON.stringify({ id: Number(btn.dataset.mcresIcon) })
        }).then(function () {
          mcresIconVer += 1;
          showAlert('已清掉图标缓存，刷新页面或列表后会重新拉');
          mcresRenderGrid();
        }).catch(function (error) { showAlert(error.message, 'err'); });
      };
    });

    body.querySelectorAll('[data-mcres-del]').forEach(function (btn) {
      btn.onclick = async function () {
        var id = Number(btn.dataset.mcresDel);
        if (!await uiConfirm('确定删除资源 #' + id + ' 吗？')) return;
        api('/api/mcres/delete', { method: 'POST', body: JSON.stringify({ id: id }) })
          .then(function () { showAlert('已删除'); loadMcres(); })
          .catch(function (error) { showAlert(error.message, 'err'); });
      };
    });
  }

  function mcresRender() {
    mcresRenderChips();
    mcresRenderGrid();
    mcresRenderTable();
    mcresFillCategoryList();
  }

  function mcresResetForm() {
    mcresEditingId = 0;
    $('mcresForm').reset();
    $('mrEnabled').checked = true;
    $('mcresFormTitle').textContent = '添加资源';
    $('mcresSubmit').textContent = '添加资源';
    $('mcresCancel').style.display = 'none';
  }

  async function loadMcres() {
    try {
      var data = await api('/api/mcres/list?all=1');
      mcresRows = data.items || [];
      if (mcresCat && mcresCategories().indexOf(mcresCat) < 0) mcresCat = '';
      mcresRender();
    } catch (error) { showAlert(error.message, 'err'); }
  }

  // ---- 事件绑定（页面加载时元素已在） ----
  if ($('mcresSearch')) {
    $('mcresSearch').addEventListener('input', function () {
      mcresKw = $('mcresSearch').value || '';
      mcresRenderGrid();
    });
  }
  if ($('mcresReload')) $('mcresReload').onclick = function () { loadMcres(); };
  if ($('mcresManageBtn')) {
    $('mcresManageBtn').onclick = function () {
      mcresManageOpen = !mcresManageOpen;
      $('mcresManage').hidden = !mcresManageOpen;
      $('mcresListSection').hidden = !mcresManageOpen;
      $('mcresManageBtn').textContent = mcresManageOpen ? '⚙ 收起管理' : '⚙ 管理资源';
      if (mcresManageOpen && !mcresRows.length) loadMcres();
    };
  }
  if ($('mcresCancel')) $('mcresCancel').onclick = function () { mcresResetForm(); };
  if ($('mcresForm')) {
    $('mcresForm').onsubmit = async function (event) {
      event.preventDefault();
      var payload = {
        title: $('mrTitle').value.trim(),
        url: $('mrUrl').value.trim(),
        description: $('mrDesc').value.trim(),
        category: $('mrCategory').value.trim(),
        tags: $('mrTags').value.trim(),
        icon: $('mrIcon').value.trim(),
        oss: $('mrOss').checked,
        enabled: $('mrEnabled').checked,
        sort: Number($('mrSort').value || 0)
      };
      if (!payload.title || !payload.url) { showAlert('标题和链接都要填', 'err'); return; }
      var path = mcresEditingId ? '/api/mcres/update' : '/api/mcres/add';
      if (mcresEditingId) payload.id = mcresEditingId;
      try {
        await api(path, { method: 'POST', body: JSON.stringify(payload) });
        showAlert(mcresEditingId ? '资源已更新' : '资源已添加');
        mcresResetForm();
        loadMcres();
      } catch (error) { showAlert(error.message, 'err'); }
    };
  }
  if ($('mcresRefreshIcons')) {
    $('mcresRefreshIcons').onclick = async function () {
      if (!await uiConfirm('清掉全部图标缓存，之后访问会重新去各站点拉 favicon，确定吗？')) return;
      try {
        var data = await api('/api/mcres/refresh-icon', { method: 'POST', body: JSON.stringify({ all: true }) });
        mcresIconVer += 1;
        showAlert('已清掉 ' + (data.removed || 0) + ' 个图标缓存');
        mcresRenderGrid();
      } catch (error) { showAlert(error.message, 'err'); }
    };
  }
