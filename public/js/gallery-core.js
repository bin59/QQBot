'use strict';

  // ---------- 图库 ----------
  var galState = { images: [], stats: null, mediaBase: '', filter: '', typeFilter: '', mediaCounts: {}, uploading: false, compressLimit: '500KB', ffmpeg: true, totalBytes: '', oversized: 0, offset: 0, total: 0, hasMore: false, mediaRetention: { maxRows: 5000, maxDays: 7 }, mediaAutoPrune: { enabled: true, intervalMin: 30, lastAt: '', lastDeleted: 0 } };
  // 勾选的图库条目 id（批量缓存到磁盘用）
  var galPicked = {};

  /** 图库媒体类型：按文件名 / MIME 归类（上传时带给后端，外链也认）。 */
  function galMediaTypeOfFile(file) {
    var t = String((file && file.type) || '').toLowerCase();
    if (t.indexOf('image/') === 0) return 'image';
    if (t.indexOf('video/') === 0) return 'video';
    if (t.indexOf('audio/') === 0) return 'audio';
    var n = String((file && file.name) || '').toLowerCase();
    if (/\.(png|jpe?g|gif|webp|bmp|avif)$/.test(n)) return 'image';
    if (/\.(mp4|mov|m4v|webm|mkv|avi)$/.test(n)) return 'video';
    if (/\.(mp3|wav|ogg|m4a|aac|flac|amr)$/.test(n)) return 'audio';
    return 'file';
  }
  /** 图库卡片的缩略图：图片用 img，视频用 video 首帧，语音 / 文件用图标 + 文件名。 */
  function galThumbHtml(row) {
    var src = esc(row.url || row.path || '');
    var mt = String(row.mediaType || 'image');
    if (mt === 'image') {
      var src = row.isOfficial && !row.previewUrl ? '' : esc(row.previewUrl || row.url || row.path || '');
      if (!src) return '<span class="gal-media-ico">📦<em>官方素材</em></span>';
      return '<img src="' + src + '" alt="" loading="lazy" referrerpolicy="no-referrer">';
    }
    if (mt === 'video') return '<video src="' + src + '" muted preload="metadata" playsinline></video>';
    var ico = mt === 'audio' ? '🎵' : '📎';
    var name = String(row.name || '').split('/').pop();
    return '<span class="gal-media-ico">' + ico + '<em>' + esc(name || (mt === 'audio' ? '语音' : '文件')) + '</em></span>';
  }

  async function loadGallery(append) {
    try {
      var offset = append ? galState.offset : 0;
      var suffix = (galState.filter ? '?kind=' + encodeURIComponent(galState.filter) + '&' : '?')
        + 'limit=200&offset=' + offset;
      var data = await api('/api/greeting/list' + suffix);
      var page = data.images || [];
      galState.offset = offset + page.length;
      galState.total = Number(data.total) || 0;
      galState.hasMore = Boolean(data.hasMore);
      galState.images = append ? galState.images.concat(page) : page;
      galState.mediaCounts = data.mediaCounts || {};
      galState.stats = data.stats || {};
      galState.mediaBase = data.mediaBase || '';
      galState.compressLimit = data.compressLimitText || '500KB';
      galState.ffmpeg = data.ffmpeg !== false;
      galState.totalBytes = data.totalBytesText || '';
      galState.oversized = data.oversizedCount || 0;
      if (data.mediaRetention) galState.mediaRetention = data.mediaRetention;
      if (data.mediaAutoPrune) galState.mediaAutoPrune = data.mediaAutoPrune;
      renderGallery();
      updateGalMoreBar();
    } catch (error) {
      $('galGrid').innerHTML = '<div class="guild-empty">图库加载失败：' + esc(error.message) + '</div>';
    }
  }
  function updateGalMoreBar() {
    var bar = $('galMoreBar');
    if (!bar) return;
    bar.style.display = (galState.hasMore || galState.offset > 200) ? '' : 'none';
    var ret = galState.mediaRetention || {};
    var autoRet = galState.mediaAutoPrune || {};
    var policy = '自动登记的媒体链接：最多 ' + (ret.maxRows || 5000) + ' 条'
      + ((ret.maxDays || 0) > 0 ? '，保留 ' + ret.maxDays + ' 天' : '，不限天数')
      + ' · 自动清除' + (autoRet.enabled === false ? '：关' : '：每 ' + (autoRet.intervalMin || 30) + ' 分钟检查');
    $('galMoreHint').textContent = '已显示 ' + galState.images.length + ' / ' + galState.total + ' 条 · ' + policy;
    $('galMore').hidden = !galState.hasMore;
  }

  function renderGallery() {
    var s = galState.stats || {};
    $('galStatTotal').textContent = String(s.total || 0);
    $('galStatEnabled').textContent = '启用 ' + (s.enabled || 0) + ' 个';
    var mc = galState.mediaCounts || {};
    if ($('galStatMedia')) {
      $('galStatMedia').textContent = '图片 ' + (mc.image || 0) + ' · 视频 ' + (mc.video || 0)
        + ' · 语音 ' + (mc.audio || 0) + ' · 文件 ' + (mc.file || 0);
    }
    $('galStatKind').textContent = (s.both || 0) + ' / ' + (s.morning || 0) + ' / ' + (s.night || 0);
    $('galStatUsed').textContent = String(s.used || 0);
    $('galStatRound').textContent = !s.total
      ? '还没有图，传几张就自动配图'
      : (s.used >= s.total ? '一轮走完，接着从头轮' : '轮转中，最少使用优先');
    $('galStatBytes').textContent = galState.totalBytes || '0B';
    $('galStatOver').textContent = galState.oversized
      ? ('有 ' + galState.oversized + ' 张超 ' + galState.compressLimit + '，建议压一下')
      : ('都在 ' + galState.compressLimit + ' 以内');
    $('galToolHint').textContent = galState.ffmpeg
      ? ('超过 ' + galState.compressLimit + ' 的图上传时自动压；老图点右边「压缩大图」补一刀')
      : '⚠ 本机没找到 ffmpeg，大图压不了（装好 ffmpeg 或配 FFMPEG_PATH 后自动生效）';

    $('galBase').value = galState.mediaBase || '';
    var hint = $('galBaseHint');
    if (galState.mediaBase) {
      hint.innerHTML = '当前：<b>' + esc(galState.mediaBase) + '</b>　本地上传的图会拼成 '
        + esc(galState.mediaBase) + '/greetings/xxx.webp；换了域名或反代只改这里。';
    } else {
      hint.innerHTML = '⚠ 还没配基址：本地上传的图<b>发不出去</b>（QQ 拉不到 127.0.0.1）。'
        + '如果后台是从公网域名打开的，点「用当前地址」即可；外链图不受影响。';
    }
    renderGalRetention();
    renderGalGrid();
  }

  /** 过期链接自动清除：保留条数 / 天数 + 开关 + 检查间隔（读 galState，保存走 /api/greeting/retention）。 */
  function renderGalRetention() {
    if (!$('galRetMaxRows')) return;
    var ret = galState.mediaRetention || {};
    var autoRet = galState.mediaAutoPrune || {};
    $('galRetMaxRows').value = ret.maxRows || 5000;
    $('galRetMaxDays').value = (ret.maxDays === undefined ? 7 : ret.maxDays);
    $('galRetAuto').checked = autoRet.enabled !== false;
    $('galRetInterval').value = autoRet.intervalMin || 30;
    var last = autoRet.lastAt
      ? ('上次自动清除：' + esc(String(autoRet.lastAt).slice(5, 16)) + '，清掉 ' + (autoRet.lastDeleted || 0) + ' 条。')
      : '还没自动清除过。';
    $('galRetHint').textContent = '只清还没缓存到磁盘的外链登记（消息里的 QQ 附件链接等），缓存到磁盘的图、本地上传的文件一律不动；链接本身已过期（约 2 小时后打不开）的会直接清掉，其余按保留条数 / 天数清。'
      + last + ' 想立刻清一次就点「🧹 清理过期链接」。';
  }

  function galExpiryText(row) {
    if (row.isOfficial) return '<br><span class="gal-exp">📦 官方素材 · 滑动 90 天，每次引用顺延</span>';
    // 链接型条目（消息附件链接 / 外链）：显示预计过期时间；本地文件不用显示过期
    if (!row.isLink) return '';
    if (!row.expiresAt) return '<br><span class="gal-exp">链接型（未缓存到磁盘）</span>';
    return '<br><span class="gal-exp' + (row.linkExpired ? ' expired' : '') + '" title="按 QQ 附件链接常见 2 小时有效期估算">'
      + (row.linkExpired ? '链接已过期' : '有效期至 ' + esc(String(row.expiresAt).slice(5, 16))) + ' · 未缓存</span>';
  }
  function galViewUrl(id) { return mediaSignUrl('/api/greeting/view', { id: id }); }
  function galDownloadUrl(id) { return mediaSignUrl('/api/greeting/download', { id: id }); }

  function galCardHtml(row) {
    var src = esc(row.url || row.path || '');
    var kindLabel = row.kind === 'morning' ? '早安' : row.kind === 'night' ? '晚安' : row.kind === 'media' ? '媒体库' : '通用';
    var off = !row.enabled;
    var mt = String(row.mediaType || 'image');
    var mtLabel = row.mediaLabel || (mt === 'video' ? '视频' : mt === 'audio' ? '语音' : mt === 'file' ? '文件' : '图片');
    var dims = mt === 'image'
      ? (row.width && row.height ? row.width + ' × ' + row.height : '尺寸未知（按 16:9 兜底）')
      : (mtLabel + (row.name ? ' · ' + esc(String(row.name).slice(-24)) : '') + (row.width && row.height ? ' · ' + row.width + '×' + row.height : ''));
    var used = row.useCount ? '已用 ' + row.useCount + ' 次' : '还没用过';
    var sizeText = row.sizeText || '';
    var big = (row.oversized && mt === 'image') ? ' <span style="color:var(--orange)">⚠ ' + esc(sizeText) + ' 偏大</span>' : (sizeText ? ' · ' + esc(sizeText) : '');
    var kindSel = '<select data-act="kind" data-id="' + row.id + '" title="换用途">'
      + '<option value="both"' + (row.kind === 'both' ? ' selected' : '') + '>通用</option>'
      + '<option value="morning"' + (row.kind === 'morning' ? ' selected' : '') + '>早安</option>'
      + '<option value="night"' + (row.kind === 'night' ? ' selected' : '') + '>晚安</option>'
      + '<option value="media"' + (row.kind === 'media' ? ' selected' : '') + '>媒体库</option>'
      + '</select>';
    var viewLink = row.isOfficial ? '' : '<a class="btn sm" href="' + esc(galViewUrl(row.id)) + '" target="_blank" rel="noopener noreferrer" title="新窗口打开查看（10 分钟短时签名，视频直接播放）">查看</a>';
    var downLink = row.isOfficial ? '' : '<a class="btn sm" href="' + esc(galDownloadUrl(row.id)) + '" target="_blank" rel="noopener noreferrer" title="下载到本地（文件名带正确后缀，10 分钟有效）">⬇ 下载</a>';
    var copyBtn = row.isOfficial ? '<button class="btn sm" data-act="copyref" data-id="' + row.id + '" title="复制 qqbot-media:// 引用，可直接写进 Markdown 消息">复制引用</button>' : '';
    var cacheBtn = (row.isLink && !row.isOfficial)
      ? '<button class="btn sm" data-act="cache" data-id="' + row.id + '" title="下载到磁盘并压到 500KB 内（视频/语音/文件原样存）">缓存到磁盘</button>'
      : '';
    var picked = galPicked[row.id] ? ' checked' : '';
    return '<div class="gal-card' + (off ? ' off' : '') + (galPicked[row.id] ? ' picked' : '') + '" data-card-id="' + row.id + '">'
      + '<div class="gal-shot">' + galThumbHtml(row)
      + '<label class="gal-pick-box" title="勾选后可批量缓存到磁盘或删除"><input type="checkbox" class="gal-pick" data-id="' + row.id + '"' + picked + '></label>'
      + '<span class="gal-badge' + (off ? ' gone' : '') + '">' + (row.isOfficial ? '📦 官方 · ' : '') + (mtLabel !== '图片' ? mtLabel + ' · ' : '') + kindLabel + (off ? ' · 已停用' : '') + '</span></div>'
      + '<div class="gal-meta"><b>' + dims + '</b>' + big + '<br>' + used
      + galExpiryText(row)
      + (row.lastUsedAt ? '<br>最近：' + esc(row.lastUsedAt.slice(5, 16)) : '')
      + (row.warning ? '<br>⚠ ' + esc(row.warning) : '')
      + (row.isLink ? '<br><span class="gal-link" title="' + esc(row.path || '') + '">' + esc(String(row.path || '').slice(0, 60)) + '</span>' : '')
      + '</div>'
      + '<div class="gal-acts">' + kindSel
      + viewLink + downLink + copyBtn + cacheBtn
      + '<button class="btn sm" data-act="toggle" data-id="' + row.id + '">' + (off ? '启用' : '停用') + '</button>'
      + '<button class="btn sm danger" data-act="del" data-id="' + row.id + '">删除</button>'
      + '</div></div>';
  }

  function galUpdatePicked() {
    var count = Object.keys(galPicked).filter(function (k) { return galPicked[k]; }).length;
    if ($('galPickedCount')) $('galPickedCount').textContent = '已选 ' + count;
    var boxes = document.querySelectorAll('#galGrid .gal-pick');
    var allChecked = boxes.length > 0;
    for (var i = 0; i < boxes.length; i++) if (!boxes[i].checked) { allChecked = false; break; }
    if ($('galPickAll')) $('galPickAll').checked = allChecked;
  }

  function renderGalGrid() {
    var box = $('galGrid');
    var rows = galState.images;
    if (galState.typeFilter) {
      rows = rows.filter(function (row) { return String(row.mediaType || 'image') === galState.typeFilter; });
    }
    if (!rows.length) {
      box.innerHTML = '<div class="guild-empty">' + (galState.images.length
        ? '这个类型下还没有媒体，换一个筛选看看。'
        : '图库还是空的。上面选好用途，拖几张图片 / 视频 / 语音 / 文件上来就完事。') + '</div>';
      return;
    }
    box.innerHTML = rows.map(galCardHtml).join('');
    galUpdatePicked();
  }

  function readFileBase64(file) {
    return new Promise(function (resolve, reject) {
      var reader = new FileReader();
      reader.onload = function () {
        resolve(String(reader.result || '').replace(/^data:[^;]+;base64,/, ''));
      };
      reader.onerror = function () { reject(new Error('读不了这个文件：' + file.name)); };
      reader.readAsDataURL(file);
    });
  }

  async function uploadGalleryFiles(files) {
    if (galState.uploading) return;
    var list = Array.prototype.slice.call(files || []);
    if (!list.length) return;
    galState.uploading = true;
    var kind = $('galKind').value || 'both';
    var doneCount = 0;
    var shrinkCount = 0;
    var savedBytes = 0;
    var failures = [];
    for (var i = 0; i < list.length; i += 1) {
      var file = list[i];
      var mediaType = galMediaTypeOfFile(file);
      $('galUploadHint').textContent = '上传中 ' + (i + 1) + '/' + list.length + '：' + file.name
        + '（' + Math.max(1, Math.round(file.size / 1024)) + 'KB）';
      try {
        var cap = mediaType === 'image' ? 8 : 32;
        if (file.size > cap * 1024 * 1024) throw new Error('超过 ' + cap + 'MB');
        var base64 = await readFileBase64(file);
        var data = await api('/api/greeting/upload', {
          method: 'POST',
          body: JSON.stringify({ kind: kind, data: base64, fileName: file.name, mediaType: mediaType }),
        });
        if (data && data.compressed) {
          shrinkCount += 1;
          savedBytes += Number(data.savedBytes) || 0;
        }
        doneCount += 1;
      } catch (error) {
        failures.push(file.name + '（' + error.message + '）');
      }
    }
    galState.uploading = false;
    var tail = shrinkCount
      ? '，其中 ' + shrinkCount + ' 张压过（省 ' + Math.max(1, Math.round(savedBytes / 1024)) + 'KB）'
      : '';
    $('galUploadHint').textContent = failures.length
      ? ('成功 ' + doneCount + ' 个' + tail + '，失败：' + failures.join('、'))
      : ('已上传 ' + doneCount + ' 个' + tail + ' · 图片自动读宽高、超 500KB 自动压');
    $('galFile').value = '';
    loadGallery();
  }

  $('galGrid').onclick = async function (event) {
    var btn = event.target.closest('[data-act]');
    if (!btn || btn.tagName === 'SELECT') return;
    var id = Number(btn.dataset.id);
    var act = btn.dataset.act;
    if (act === 'toggle') {
      var row = galState.images.filter(function (item) { return item.id === id; })[0];
      api('/api/greeting/enable', {
        method: 'POST',
        body: JSON.stringify({ id: id, enabled: !(row && row.enabled) }),
      }).then(loadGallery).catch(function (error) { showAlert(error.message, 'err'); });
      return;
    }
    if (act === 'copyref') {
      var refRow = galState.images.filter(function (item) { return item.id === id; })[0];
      var ref = refRow ? (refRow.path || refRow.url || '') : '';
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(ref).then(function () { showAlert('已复制官方素材引用'); }).catch(function () { uiPrompt('复制这条官方素材引用', ref); });
      } else uiPrompt('复制这条官方素材引用', ref);
      return;
    }
    if (act === 'cache') {
      cacheGalleryRows([id], btn);
      return;
    }
    if (act === 'del') {
      if (!await uiConfirm('删除这张图？本地上传的会连文件一起删掉。')) return;
      api('/api/greeting/delete', { method: 'POST', body: JSON.stringify({ id: id }) })
        .then(function () { showAlert('已删除'); loadGallery(); })
        .catch(function (error) { showAlert(error.message, 'err'); });
    }
  };

  $('galGrid').onchange = function (event) {
    var pick = event.target.closest('.gal-pick');
    if (pick) {
      var pid = String(pick.dataset.id);
      if (pick.checked) galPicked[pid] = true; else delete galPicked[pid];
      var card = pick.closest('.gal-card');
      if (card) card.classList.toggle('picked', pick.checked);
      galUpdatePicked();
      return;
    }
    var sel = event.target.closest('select[data-act="kind"]');
    if (!sel) return;
    api('/api/greeting/kind', {
      method: 'POST',
      body: JSON.stringify({ id: Number(sel.dataset.id), kind: sel.value }),
    }).then(loadGallery).catch(function (error) { showAlert(error.message, 'err'); });
  };

  /** 把勾选的（或单个）图库条目缓存到磁盘：后端下载 → 存到 /greetings/ → 原地换成本地路径。 */
  async function cacheGalleryRows(ids, btn) {
    if (!ids.length) { showAlert('先勾选要缓存的条目'); return; }
    if (btn) { btn.disabled = true; var oldText = btn.textContent; btn.textContent = '缓存中…'; }
    try {
      var data = await api('/api/greeting/cache', { method: 'POST', body: JSON.stringify({ ids: ids.slice(0, 200) }) });
      var failed = data.failed || [];
      var failText = failed.slice(0, 3).map(function (f) { return '#' + f.id + ' ' + f.error; }).join('；');
      showAlert('已缓存 ' + (data.cached || 0) + ' 个到磁盘'
        + (data.skipped ? '（跳过 ' + data.skipped + ' 个已在本地的）' : '')
        + (failed.length ? '；失败 ' + failed.length + ' 个：' + failText : ''), failed.length ? 'err' : '');
      ids.forEach(function (id) { delete galPicked[String(id)]; });
      loadGallery();
    } catch (error) { showAlert(error.message, 'err'); }
    if (btn) { btn.disabled = false; btn.textContent = typeof oldText === 'string' ? oldText : '缓存到磁盘'; }
  }

  if ($('galPickAll')) $('galPickAll').onchange = function () {
    var checked = $('galPickAll').checked;
    document.querySelectorAll('#galGrid .gal-pick').forEach(function (box) {
      box.checked = checked;
      var id = String(box.dataset.id);
      if (checked) galPicked[id] = true; else delete galPicked[id];
      var card = box.closest('.gal-card');
      if (card) card.classList.toggle('picked', checked);
    });
    galUpdatePicked();
  };
  if ($('galCachePicked')) $('galCachePicked').onclick = function () {
    var ids = Object.keys(galPicked).filter(function (k) { return galPicked[k]; }).map(Number).filter(function (n) { return n > 0; });
    cacheGalleryRows(ids, $('galCachePicked'));
  };
  if ($('galDeletePicked')) $('galDeletePicked').onclick = async function () {
    var ids = Object.keys(galPicked).filter(function (k) { return galPicked[k]; }).map(Number).filter(function (n) { return n > 0; });
    if (!ids.length) { showAlert('先勾选要删除的条目'); return; }
    if (!await uiConfirm('删除选中的 ' + ids.length + ' 条图库条目？\n本地上传的会连磁盘文件一起删掉，删掉后无法恢复；外链只删图库登记。\n确定删除吗？')) return;
    var btn = $('galDeletePicked');
    btn.disabled = true;
    try {
      var data = await api('/api/greeting/delete-batch', { method: 'POST', body: JSON.stringify({ ids: ids }) });
      ids.forEach(function (id) { delete galPicked[String(id)]; });
      galUpdatePicked();
      showAlert('已删除 ' + (data.deleted || 0) + ' 条' + ((data.failed && data.failed.length) ? '，失败 ' + data.failed.length + ' 条' : ''), data.failed && data.failed.length ? 'err' : '');
      loadGallery();
    } catch (error) { showAlert(error.message, 'err'); }
    btn.disabled = false;
  };

  $('galFile').onchange = function (event) { uploadGalleryFiles(event.target.files); };
  $('galReloadBtn').onclick = function () { loadGallery(); };
  $('galFilter').onchange = function () { galState.filter = $('galFilter').value; loadGallery(); };
  if ($('galTypeFilter')) $('galTypeFilter').onchange = function () { galState.typeFilter = $('galTypeFilter').value; renderGalGrid(); };

  $('galUrlAdd').onclick = function () {
    var url = $('galUrl').value.trim();
    if (!/^https?:\/\//i.test(url) && !/^qqbot-media:\/\/image\/v1\//i.test(url)) { showAlert('外链要用 http:// 或 https:// 开头，或填官方 qqbot-media:// 引用', 'err'); return; }
    api('/api/greeting/add', {
      method: 'POST',
      body: JSON.stringify({ url: url, kind: $('galKind').value || 'both' }),
    }).then(function (data) {
      $('galUrl').value = '';
      var extra = data.compressed ? '，已压到 ' + (data.image && data.image.sizeText ? data.image.sizeText : '500KB 内') : '';
      showAlert((data.stored === 'local' ? '已下载并转存到图库' : '已加入图库') + extra
        + (data.note ? '（' + data.note + '）' : ''));
      loadGallery();
    }).catch(function (error) { showAlert(error.message, 'err'); });
  };

  $('galCompress').onclick = async function () {
    var tip = galState.oversized
      ? ('有 ' + galState.oversized + ' 张超过 ' + galState.compressLimit + '，现在压到 ' + galState.compressLimit + ' 以内？\n转 webp / 动图缩宽度，尺寸和用途都不变。')
      : ('目前没有超过 ' + galState.compressLimit + ' 的图，还是全部重新检查一遍？');
    if (!await uiConfirm(tip)) return;
    var btn = $('galCompress');
    btn.disabled = true;
    btn.textContent = '压缩中…';
    api('/api/greeting/compress', { method: 'POST', body: JSON.stringify({}) })
      .then(function (data) {
        var r = (data && data.report) || {};
        if (!r.compressed) {
          showAlert('没有需要压的：检查 ' + (r.checked || 0) + ' 张，都在 ' + (r.limitText || galState.compressLimit) + ' 以内');
        } else {
          showAlert('压好 ' + r.compressed + ' 张，省了 ' + (r.savedText || '0B')
            + '（检查 ' + (r.checked || 0) + ' 张，跳过 ' + (r.skipped || 0) + '）');
        }
        loadGallery();
      })
      .catch(function (error) { showAlert(error.message, 'err'); })
      .then(function () {
        btn.disabled = false;
        btn.textContent = '🗜 压缩大图';
      });
  };

  $('galReset').onclick = async function () {
    if (!await uiConfirm('把所有图的用量归零？下次从第一张重新轮，不影响图片本身。')) return;
    api('/api/greeting/reset', { method: 'POST', body: JSON.stringify({}) })
      .then(function (data) { showAlert('已清零 ' + (data.affected || 0) + ' 张'); loadGallery(); })
      .catch(function (error) { showAlert(error.message, 'err'); });
  };

  $('galMore').onclick = function () { loadGallery(true); };
  if ($('galRetSave')) $('galRetSave').onclick = async function () {
    var maxRows = Math.trunc(Number($('galRetMaxRows').value));
    var maxDays = Math.trunc(Number($('galRetMaxDays').value));
    var intervalMin = Math.trunc(Number($('galRetInterval').value));
    var enabled = !!$('galRetAuto').checked;
    if (!isFinite(maxRows) || maxRows < 100 || maxRows > 50000) { showAlert('保留条数要在 100 ~ 50000 之间', 'err'); return; }
    if (!isFinite(maxDays) || maxDays < 0 || maxDays > 365) { showAlert('保留天数要在 0 ~ 365 之间（0 = 不限天数）', 'err'); return; }
    if (!isFinite(intervalMin) || intervalMin < 5 || intervalMin > 1440) { showAlert('检查间隔要在 5 ~ 1440 分钟之间', 'err'); return; }
    if (enabled && !await uiConfirm('保存后自动清除会按新策略（最多 ' + maxRows + ' 条 / 保留 ' + maxDays + ' 天，每 ' + intervalMin + ' 分钟检查）删除还没缓存到磁盘的外链登记（链接已过期的会直接清掉），删掉的内容无法恢复。\n已缓存到磁盘的图和本地文件不受影响，确定保存吗？')) return;
    var btn = $('galRetSave');
    btn.disabled = true;
    try {
      var data = await api('/api/greeting/retention', {
        method: 'POST',
        body: JSON.stringify({ maxRows: maxRows, maxDays: maxDays, enabled: enabled, intervalMin: intervalMin }),
      });
      if (data.mediaRetention) galState.mediaRetention = data.mediaRetention;
      if (data.mediaAutoPrune) galState.mediaAutoPrune = data.mediaAutoPrune;
      showAlert('保留策略已保存：最多 ' + (data.mediaRetention ? data.mediaRetention.maxRows : maxRows) + ' 条 / 保留 '
        + (data.mediaRetention ? data.mediaRetention.maxDays : maxDays) + ' 天，'
        + (enabled ? '每 ' + (data.mediaAutoPrune ? data.mediaAutoPrune.intervalMin : intervalMin) + ' 分钟自动清除' : '自动清除已关闭'));
      loadGallery();
    } catch (error) { showAlert(error.message, 'err'); }
    btn.disabled = false;
  };
  $('galPrune').onclick = async function () {
    if (!await uiConfirm('按当前保留策略清理过期媒体链接？\n链接本身已过期（约 2 小时后打不开）的记录会直接清掉，再清超过保留条数 / 天数的；只删外链记录，不动已缓存到磁盘的文件。')) return;
    var btn = $('galPrune');
    btn.disabled = true;
    try {
      var data = await api('/api/greeting/cleanup', { method: 'POST', body: '{}' });
      showAlert('已清理 ' + (data.deleted || 0) + ' 条过期媒体链接'
        + ((data.expired || 0) > 0 ? '（其中链接已过期 ' + data.expired + ' 条）' : '')
        + '，剩余 ' + (data.remaining || 0) + ' 条');
      loadGallery();
    } catch (error) { showAlert(error.message, 'err'); }
    btn.disabled = false;
  };

  $('galBaseFill').onclick = function () {
    var origin = location.origin;
    if (/^https?:\/\/(127\.0\.0\.1|localhost|0\.0\.0\.0)/.test(origin)) {
      showAlert('当前是本地地址，QQ 访问不到。请用公网域名打开后台再点，或手动填反代地址。', 'err');
    }
    $('galBase').value = origin;
  };

  $('galBaseSave').onclick = function () {
    api('/api/greeting/base', {
      method: 'POST',
      body: JSON.stringify({ base: $('galBase').value.trim() }),
    }).then(function (data) {
      showAlert(data.mediaBase ? '已保存：' + data.mediaBase : '已清空媒体基址');
      loadGallery();
    }).catch(function (error) { showAlert(error.message, 'err'); });
  };

