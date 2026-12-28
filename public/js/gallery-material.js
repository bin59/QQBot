'use strict';

  // 图库 → 官方素材管理（qqbot-media://，三步上传 / 拉取 / 导入 / 删除）
  var galMatState = { items: [], total: 0, maxCount: 100, loading: false, uploading: false };

  function galMatReadFileBase64(file) {
    return new Promise(function (resolve, reject) {
      var reader = new FileReader();
      reader.onload = function () {
        resolve(String(reader.result || '').replace(/^data:[^;]+;base64,/, ''));
      };
      reader.onerror = function () { reject(new Error('读不了这个文件：' + file.name)); };
      reader.readAsDataURL(file);
    });
  }

  function galMatCopy(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text)
        .then(function () { showAlert('已复制 Markdown 引用'); })
        .catch(function () { uiPrompt('复制这条 Markdown 引用', text); });
    } else uiPrompt('复制这条 Markdown 引用', text);
  }

  function galMatRender() {
    var box = $('galMatList');
    if (!box) return;
    $('galMatQuota').textContent = galMatState.total
      ? ('有效 ' + galMatState.total + ' / ' + galMatState.maxCount + ' 张')
      : '';
    var importBtn = $('galMatImportAllBtn');
    if (importBtn) importBtn.disabled = !galMatState.items.length;
    if (!galMatState.items.length) {
      box.innerHTML = '<div class="hint">官方平台还没有素材，点「⬆ 上传图片到官方素材」传一张，或点「🔄 拉取素材列表」查看已有图片。</div>';
      box.hidden = false;
      return;
    }
    box.innerHTML = galMatState.items.map(function (item) {
      var thumb = item.previewUrl
        ? '<img src="' + esc(item.previewUrl) + '" alt="" loading="lazy" referrerpolicy="no-referrer">'
        : '<span class="gal-media-ico" style="font-size:18px">📦</span>';
      return '<div class="gal-mat-row">'
        + thumb
        + '<div class="grow"><b>' + esc(item.fileName || '未命名') + '</b>'
        + ' <span class="hint" style="margin:0">' + esc(item.imageId || '') + '</span>'
        + (item.inGallery ? ' <span class="tag green">已在图库</span>' : '')
        + '<br><span class="gal-link" title="' + esc(item.url) + '">' + esc(item.url) + '</span>'
        + '</div>'
        + '<button class="btn sm" data-mat-act="copy" data-id="' + esc(item.imageId) + '">复制引用</button>'
        + (item.inGallery ? '' : '<button class="btn sm primary" data-mat-act="import" data-id="' + esc(item.imageId) + '">导入图库</button>')
        + '<button class="btn sm danger" data-mat-act="delete" data-id="' + esc(item.imageId) + '">删除</button>'
        + '</div>';
    }).join('');
    box.hidden = false;
  }

  async function galMatList() {
    if (galMatState.loading) return;
    galMatState.loading = true;
    var hint = $('galMatHint');
    hint.textContent = '拉取中…';
    try {
      var data = await api('/api/greeting/official-list');
      galMatState.items = data.images || [];
      galMatState.total = Number(data.total) || 0;
      galMatState.maxCount = Number(data.maxCount) || 100;
      hint.textContent = '拉取成功（临时预览链接 10 分钟内有效，不落库）';
      galMatRender();
    } catch (error) {
      hint.textContent = '';
      showAlert(error.message, 'err');
    }
    galMatState.loading = false;
  }

  async function galMatUpload(files) {
    var list = Array.prototype.slice.call(files || []);
    if (!list.length) return;
    if (galMatState.uploading) return;
    galMatState.uploading = true;
    var hint = $('galMatHint');
    var kind = $('galKind') ? $('galKind').value || 'both' : 'both';
    var okCount = 0;
    var fails = [];
    for (var i = 0; i < list.length; i += 1) {
      var file = list[i];
      hint.textContent = '上传中 ' + (i + 1) + '/' + list.length + '：' + file.name;
      try {
        if (file.size > 10 * 1024 * 1024) throw new Error('超过 10MB');
        var base64 = await galMatReadFileBase64(file);
        var data = await api('/api/greeting/official-upload', {
          method: 'POST',
          body: JSON.stringify({
            kind: kind,
            fileName: file.name,
            contentType: file.type,
            data: base64,
          }),
        });
        okCount += 1;
        if (data.markdown) galMatCopy(data.markdown);
      } catch (error) {
        fails.push(file.name + '（' + error.message + '）');
      }
    }
    galMatState.uploading = false;
    $('galMatFile').value = '';
    hint.textContent = fails.length
      ? ('成功 ' + okCount + ' 张，失败：' + fails.join('、'))
      : ('成功上传 ' + okCount + ' 张到官方素材，已自动加入图库');
    if (fails.length) showAlert(hint.textContent, 'err');
    loadGallery();
    galMatList();
  }

  async function galMatImport(ids) {
    if (!ids || !ids.length) return;
    try {
      var data = await api('/api/greeting/official-import', {
        method: 'POST',
        body: JSON.stringify(ids === 'all' ? { all: true, kind: $('galKind') ? $('galKind').value : 'both' } : { imageIds: ids, kind: $('galKind') ? $('galKind').value : 'both' }),
      });
      showAlert('导入完成：新增 ' + (data.added || 0) + ' 张，跳过 ' + (data.skipped || 0) + ' 张（已在图库）');
      loadGallery();
      galMatList();
    } catch (error) { showAlert(error.message, 'err'); }
  }

  if ($('galMatUploadBtn')) {
    $('galMatUploadBtn').onclick = function () { $('galMatFile').click(); };
    $('galMatFile').onchange = function (event) { galMatUpload(event.target.files); };
    $('galMatListBtn').onclick = galMatList;
    $('galMatImportAllBtn').onclick = function () { galMatImport('all'); };
    $('galMatList').onclick = async function (event) {
      var btn = event.target.closest('[data-mat-act]');
      if (!btn) return;
      var id = btn.dataset.id;
      var item = galMatState.items.filter(function (i) { return i.imageId === id; })[0] || {};
      var act = btn.dataset.matAct;
      if (act === 'copy') {
        galMatCopy(item.markdown || ('![' + (item.fileName || '图片') + '](' + item.url + ')'));
        return;
      }
      if (act === 'import') {
        galMatImport([id]);
        return;
      }
      if (act === 'delete') {
        if (!await uiConfirm('删除官方素材「' + (item.fileName || id) + '」？将释放平台配额，图库里的对应条目也会一并删除。')) return;
        try {
          await api('/api/greeting/official-delete', {
            method: 'POST',
            body: JSON.stringify({ imageId: id, url: item.url }),
          });
          showAlert('已删除官方素材');
          loadGallery();
          galMatList();
        } catch (error) { showAlert(error.message, 'err'); }
      }
    };
  }
