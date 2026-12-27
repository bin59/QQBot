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
    if (mt === 'image') return '<img src="' + src + '" alt="" loading="lazy" referrerpolicy="no-referrer">';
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
    var viewLink = '<a class="btn sm" href="' + esc(galViewUrl(row.id)) + '" target="_blank" rel="noopener noreferrer" title="新窗口打开查看（10 分钟短时签名，视频直接播放）">查看</a>';
    var downLink = '<a class="btn sm" href="' + esc(galDownloadUrl(row.id)) + '" target="_blank" rel="noopener noreferrer" title="下载到本地（文件名带正确后缀，10 分钟有效）">⬇ 下载</a>';
    var cacheBtn = row.isLink
      ? '<button class="btn sm" data-act="cache" data-id="' + row.id + '" title="下载到磁盘并压到 500KB 内（视频/语音/文件原样存）">缓存到磁盘</button>'
      : '';
    var picked = galPicked[row.id] ? ' checked' : '';
    return '<div class="gal-card' + (off ? ' off' : '') + (galPicked[row.id] ? ' picked' : '') + '" data-card-id="' + row.id + '">'
      + '<div class="gal-shot">' + galThumbHtml(row)
      + '<label class="gal-pick-box" title="勾选后可批量缓存到磁盘"><input type="checkbox" class="gal-pick" data-id="' + row.id + '"' + picked + '></label>'
      + '<span class="gal-badge' + (off ? ' gone' : '') + '">' + (mtLabel !== '图片' ? mtLabel + ' · ' : '') + kindLabel + (off ? ' · 已停用' : '') + '</span></div>'
      + '<div class="gal-meta"><b>' + dims + '</b>' + big + '<br>' + used
      + galExpiryText(row)
      + (row.lastUsedAt ? '<br>最近：' + esc(row.lastUsedAt.slice(5, 16)) : '')
      + (row.warning ? '<br>⚠ ' + esc(row.warning) : '')
      + (row.isLink ? '<br><span class="gal-link" title="' + esc(row.path || '') + '">' + esc(String(row.path || '').slice(0, 60)) + '</span>' : '')
      + '</div>'
      + '<div class="gal-acts">' + kindSel
      + viewLink + downLink + cacheBtn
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

  $('galFile').onchange = function (event) { uploadGalleryFiles(event.target.files); };
  $('galReloadBtn').onclick = function () { loadGallery(); };
  $('galFilter').onchange = function () { galState.filter = $('galFilter').value; loadGallery(); };
  if ($('galTypeFilter')) $('galTypeFilter').onchange = function () { galState.typeFilter = $('galTypeFilter').value; renderGalGrid(); };

  $('galUrlAdd').onclick = function () {
    var url = $('galUrl').value.trim();
    if (!/^https?:\/\//i.test(url)) { showAlert('外链要用 http:// 或 https:// 开头', 'err'); return; }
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

  // ---------- 图库 · 历史资源（消息记录里收到过的图片） ----------
  var galHist = [];
  var galHistBusy = false;

  function galHistCardHtml(item, idx) {
    var src = esc(item.url || '');
    var from = item.scene === 'c2c' ? '私聊' : (item.groupName || ('群 ' + String(item.groupOpenid || '').slice(-6)));
    var dims = item.width && item.height ? ' · ' + item.width + '×' + item.height : '';
    var meta = esc(from) + ' · ' + esc(item.authorName || '未知群友') + dims + '<br>' + esc(String(item.receivedAt || '').slice(5, 16));
    var done = item.imported || item.inGallery;
    var badge = item.imported ? '<span class="tag green">已导入</span>' : (item.inGallery ? '<span class="tag">已在图库</span>' : '');
    var btnText = item.importing ? '导入中…' : item.imported ? '已导入' : item.inGallery ? '已在图库' : '导入（仅链接）';
    var expInfo = '';
    if (item.expiresAt) {
      var expMs = Date.parse(String(item.expiresAt).replace(' ', 'T'));
      var expGone = isFinite(expMs) && expMs < Date.now();
      expInfo = '<br><span class="gal-exp' + (expGone ? ' expired' : '') + '" title="按 QQ 附件链接常见 2 小时有效期估算">'
        + (expGone ? '链接已过期' : '有效期至 ' + esc(String(item.expiresAt).slice(5, 16))) + '</span>';
    }
    var mt = String(item.mediaType || 'image');
    var mtLabel = item.mediaTypeLabel || (mt === 'video' ? '视频' : mt === 'audio' ? '语音' : mt === 'file' ? '文件' : '图片');
    return '<div class="gal-card' + (done ? ' off' : '') + '">'
      + '<div class="gal-shot">' + galThumbHtml({ url: item.local || item.url, mediaType: mt, name: item.filename }) + '</div>'
      + '<div class="gal-meta">' + badge + ' <span class="tag">' + esc(mtLabel) + '</span> ' + meta + expInfo + '</div>'
      + '<div class="gal-acts"><button class="btn sm primary" data-hidx="' + idx + '"' + (done || item.importing ? ' disabled' : '') + '>'
      + btnText + '</button></div></div>';
  }

  function renderGalHistory() {
    var box = $('galHistGrid');
    if (!galHist.length) {
      box.innerHTML = '<div class="guild-empty">没扫到媒体：消息记录里暂时没有附件（或改完后还没收到带附件的新消息）。</div>';
      $('galHistImportAll').disabled = true;
      return;
    }
    box.innerHTML = galHist.map(galHistCardHtml).join('');
    var pending = galHist.filter(function (x) { return !x.imported && !x.inGallery; }).length;
    $('galHistImportAll').disabled = pending === 0 || galHistBusy;
    $('galHistStatus').textContent = '共 ' + galHist.length + ' 张，待导入 ' + pending + ' 张';
  }

  async function scanGalHistory() {
    $('galHistGrid').innerHTML = '<div class="guild-empty">扫描消息记录里的图片…</div>';
    $('galHistStatus').textContent = '';
    try {
      var data = await api('/api/greeting/history?limit=60');
      galHist = data.items || [];
      $('galHistHint').textContent = '消息里收到过的媒体（图片 / 视频 / 语音 / 文件，按 url 去重，新的在前）';
      renderGalHistory();
    } catch (error) {
      $('galHistGrid').innerHTML = '<div class="guild-empty">扫描失败：' + esc(error.message) + '</div>';
    }
  }

  async function importGalHistoryItem(idx) {
    var item = galHist[idx];
    if (!item || item.importing || item.imported || item.inGallery) return;
    item.importing = true;
    renderGalHistory();
    try {
      var data = await api('/api/greeting/add', {
        method: 'POST',
        body: JSON.stringify({ url: item.url, kind: 'media', from: 'history', mediaType: item.mediaType || '', name: item.filename || '', expiresAt: item.expiresAt || '' }),
      });
      item.imported = true;
      showAlert('已加入图库（只记链接）'
        + (data.note ? '：' + data.note : '')
        + '\n要留到本地的话，在图库列表里勾选后点「缓存到磁盘」。');
      loadGallery();
    } catch (error) { showAlert(error.message, 'err'); }
    item.importing = false;
    renderGalHistory();
  }

  if ($('galHistScan')) {
    $('galHistScan').onclick = scanGalHistory;
    $('galHistGrid').onclick = function (event) {
      var btn = event.target.closest && event.target.closest('[data-hidx]');
      if (!btn) return;
      importGalHistoryItem(Number(btn.dataset.hidx));
    };
    $('galHistImportAll').onclick = async function () {
      var targets = [];
      galHist.forEach(function (x, i) { if (!x.imported && !x.inGallery) targets.push(i); });
      if (!targets.length) return;
      if (!await uiConfirm('把这 ' + targets.length + ' 个媒体导入图库？\n图片会下载转存（单张最大 8MB），视频 / 语音 / 文件只记链接，稍等一下…')) return;
      galHistBusy = true;
      renderGalHistory();
      var okN = 0;
      var failN = 0;
      for (var k = 0; k < targets.length; k += 1) {
        $('galHistStatus').textContent = '导入中 ' + (k + 1) + ' / ' + targets.length + '…';
        var item = galHist[targets[k]];
        try {
          await api('/api/greeting/add', {
            method: 'POST',
            body: JSON.stringify({ url: item.url, kind: 'media', from: 'history', mediaType: item.mediaType || '', name: item.filename || '', expiresAt: item.expiresAt || '' }),
          });
          item.imported = true;
          okN += 1;
        } catch (error) { failN += 1; }
        renderGalHistory();
      }
      galHistBusy = false;
      renderGalHistory();
      showAlert('导入完成：成功 ' + okN + ' 个' + (failN ? '，失败 ' + failN + ' 个' : ''));
      loadGallery();
    };
  }

  // 事件绑定
  navGroupsInit();
  document.querySelectorAll('.nav-item[data-tab]').forEach(function (btn) {
    btn.onclick = function () {
      if (btn.dataset.tab === 'server' && currentTab === 'server') {
        var willOpen = !$('navSubServer').classList.contains('open');
        if (willOpen) {
          // 手风琴：展开服务器子菜单时合上其它分组
          document.querySelectorAll('.nav-group.open').forEach(function (group) { group.classList.remove('open'); });
          navGroupSave();
        }
        if (navIsCollapsed()) navSetCollapsed(false);
        setServerSub(willOpen);
        return;
      }
      navExpandIfCollapsed();
      switchTab(btn.dataset.tab);
    };
  });
  document.querySelectorAll('[data-go]').forEach(function (btn) {
    btn.onclick = function () { switchTab(btn.dataset.go); };
  });

  var PERM_LABELS = { remove_member: '移出成员', recall_others_message: '撤回他人消息', at_all_members: '@全部成员' };
  var SCOPE_LABELS = { all: '全部消息', only_mention: '仅 @机器人 消息', mention_and_context: '@机器人 消息及上下文' };
  function ovShort(v) { var x = String(v || ''); return x ? x.slice(0, 8) + '…' : '接口未返回'; }
  function ovPerm(list) {
    if (!Array.isArray(list) || !list.length) return '无权限快照';
    return list.map(function (p) {
      var ok = p.group_authorized === undefined ? p.enabled : p.group_authorized;
      return (PERM_LABELS[p.permission] || p.permission || '未知') + (ok === undefined ? '' : ok ? '（已授权）' : '（未授权）');
    }).join('、');
  }
  function ovGroupId() {
    var v = $('ovGroupPick').value;
    if (!v) { showAlert('先在下拉里选个群', 'err'); return ''; }
    return v;
  }
  function ovLoadGroups() {
    api('/api/groups').then(function (data) {
      var sel = $('ovGroupPick');
      var old = sel.value;
      sel.innerHTML = '<option value="">选择群…</option>';
      (data.groups || []).forEach(function (g) {
        var opt = document.createElement('option');
        opt.value = g.groupOpenid;
        opt.textContent = g.displayName || ('群 ' + String(g.groupOpenid).slice(-6));
        sel.appendChild(opt);
      });
      sel.value = old;
    }).catch(function () {});
  }
  $('ovGroupStateBtn').onclick = function () {
    var g = ovGroupId(); if (!g) return;
    $('ovGroupOut').textContent = '查询中…';
    api('/api/groups/state?groupOpenid=' + encodeURIComponent(g)).then(function (data) {
      var info = data.info || {}, state = data.state || {};
      var lines = [
        '群名：' + (info.group_name || info.name || '接口未返回'),
        '群主：' + (info.owner_openid ? ovShort(info.owner_openid) : '接口未返回') + (info.owner_union_openid ? '（union ' + ovShort(info.owner_union_openid) + '）' : ''),
      ];
      if (info.union_group_openid) lines.push('群统一标识：' + ovShort(info.union_group_openid));
      if (state.admin_permissions !== undefined) lines.push('管理员权限：' + ovPerm(state.admin_permissions));
      if (state.allow_proactive_msg !== undefined) lines.push('主动消息：' + (state.allow_proactive_msg ? '允许' : '关闭'));
      if (state.recv_msg_setting !== undefined) lines.push('接收范围：' + (SCOPE_LABELS[state.recv_msg_setting] || state.recv_msg_setting));
      $('ovGroupOut').textContent = lines.join(String.fromCharCode(10));
    }).catch(function (error) { $('ovGroupOut').textContent = '失败：' + error.message; });
  };
  $('ovGroupAnnBtn').onclick = function () {
    var g = ovGroupId(); if (!g) return;
    $('ovGroupOut').textContent = '查询中…';
    api('/api/groups/announces?groupOpenid=' + encodeURIComponent(g) + '&limit=20').then(function (data) {
      var list = data.announces || [];
      if (!list.length) { $('ovGroupOut').textContent = '本群没有公告或入群须知'; return; }
      var lines = list.map(function (a, i) {
        var kind = a.type === 'instruction' ? '入群须知' : '公告';
        return (i + 1) + '. [' + kind + ']' + (a.pinned ? ' [置顶]' : '') + ' ' + String(a.content || '').replace(/\s+/g, ' ') +
          (a.type === 'instruction' ? '' : ' · ' + Number(a.read_count || 0) + ' 人已读') + String.fromCharCode(10) +
          '   ' + (a.publisher_name || '') + ' · ' + String(a.publish_time || '').replace('T', ' ').slice(0, 16);
      });
      if (data.nextCursor) lines.push('还有更多（接口支持游标分页）');
      $('ovGroupOut').textContent = lines.join(String.fromCharCode(10));
    }).catch(function (error) { $('ovGroupOut').textContent = '失败：' + error.message; });
  };
  ovLoadGroups();

  $('refreshBtn').onclick = function () { loadOverview(); showAlert('已刷新'); };
  $('reloadDataBtn').onclick = loadData;
  $('reloadEventsBtn').onclick = function () { loadEvents(0); };
  $('reloadMcBtn').onclick = loadMcBind;
  $('reloadGuildBtn').onclick = loadGuilds;
  $('guildFilter').oninput = renderGuildList;
  $('guildDetail').onclick = onGuildDetailClick;
  $('guildDetail').onchange = function (event) {
    var laneSel = event.target.closest('[data-gwar-lane]');
    if (!laneSel || !guildState.detail || !guildState.war || !guildState.war.war) return;
    guildWarPost('/api/guild/war/lane', {
      guildId: guildState.detail.guild.id,
      openid: laneSel.getAttribute('data-gwar-lane'),
      lane: laneSel.value
    });
  };
  $('guildListBody').onclick = function (event) {
    var item = event.target.closest('[data-guild-id]');
    if (item) loadGuildDetail(item.dataset.guildId);
  };
  $('mcFilter').onkeydown = function (event) { if (event.key === 'Enter') loadMcBind(); };
  $('mcBindForm').onsubmit = function (event) {
    event.preventDefault();
    var body = {
      qqOpenid: $('mcBindQq').value.trim(),
      platform: $('mcBindPlatform').value,
      playerName: $('mcBindName').value.trim(),
      uuid: $('mcBindUuid').value.trim()
    };
    api('/api/mc/binding/add', { method: 'POST', body: JSON.stringify(body) })
      .then(function (result) {
        showAlert(result.message || '添加成功');
        $('mcBindName').value = '';
        $('mcBindUuid').value = '';
        loadMcBind();
      })
      .catch(function (error) { showAlert(error.message, 'err'); });
  };
  $('mcQuotaForm').onsubmit = function (event) {
    event.preventDefault();
    var body = {
      qqOpenid: $('mcQuotaQq').value.trim(),
      javaLimit: Number($('mcQuotaJava').value),
      bedrockLimit: Number($('mcQuotaBedrock').value),
      note: $('mcQuotaNote').value.trim()
    };
    api('/api/mc/quota/set', { method: 'POST', body: JSON.stringify(body) })
      .then(function () { showAlert('名额已保存'); loadMcBind(); })
      .catch(function (error) { showAlert(error.message, 'err'); });
  };
  $('reloadMessagesBtn').onclick = function () { loadMessages(); };
  $('msgPruneBtn').onclick = async function () {
    var raw = await uiPrompt('清理超过多少天的消息附件 / 卡片 JSON？（正文永久保留；填 0 关闭策略）', '7');
    if (raw === null) return;
    var days = Number(raw);
    if (!isFinite(days) || days < 0 || days > 365) { showAlert('请输入 0 ~ 365 之间的天数', 'err'); return; }
    var pruneDays = Math.trunc(days);
    if (pruneDays > 0 && !await uiConfirm('确定删除超过 ' + pruneDays + ' 天的消息附件 / 卡片内容吗？消息正文会保留，删掉的内容无法恢复。')) return;
    try {
      var data = await api('/api/messages/prune', {
        method: 'POST', body: JSON.stringify({ olderThanDays: pruneDays }),
      });
      showAlert(data.retentionDays === 0
        ? '已关闭旧附件清理策略'
        : '已按 ' + data.retentionDays + ' 天策略清理：扫描 ' + (data.scanned || 0) + ' 条，清掉附件 JSON ' + (data.cleared || 0) + ' 条');
      loadMessages();
    } catch (error) { showAlert(error.message, 'err'); }
  };
  $('messageSearchBtn').onclick = function () { loadMessages(); };
  $('messageResetBtn').onclick = function () { resetRecord('message'); loadMessages(); };
  $('messagePageSize').onchange = function () { loadMessages(); };
  $('messageScene').onchange = function () { loadMessages(); };
  $('messageKeyword').onkeydown = function (event) { if (event.key === 'Enter') loadMessages(); };
  $('eventSearchBtn').onclick = function () { loadEvents(0); };
  $('eventResetBtn').onclick = function () { resetRecord('event'); loadEvents(0); };
  $('eventPrev').onclick = function () { loadEvents(recordPage.event - 1); };
  $('eventNext').onclick = function () { loadEvents(recordPage.event + 1); };
  $('eventPageSize').onchange = function () { loadEvents(0); };
  $('eventType').onchange = function () { loadEvents(0); };
  $('eventKeyword').onkeydown = function (event) { if (event.key === 'Enter') loadEvents(0); };
  $('reloadAiBtn').onclick = function () { loadAiLogs(recordPage.ai || 0); };
  $('aiSearchBtn').onclick = function () { loadAiLogs(0); };
  $('aiResetBtn').onclick = function () { resetRecord('ai'); loadAiLogs(0); };
  $('aiPrev').onclick = function () { loadAiLogs(Math.max(0, (recordPage.ai || 0) - 1)); };
  $('aiNext').onclick = function () { loadAiLogs((recordPage.ai || 0) + 1); };
  $('aiKeyword').addEventListener('keydown', function (event) { if (event.key === 'Enter') loadAiLogs(0); });
  $('aiUser').addEventListener('keydown', function (event) { if (event.key === 'Enter') loadAiLogs(0); });
  $('aiBody').onclick = function (event) {
    var tr = event.target.closest('tr[data-ai]');
    if (tr) showAiDetail(Number(tr.dataset.ai));
  };
  $('clearAiBtn').onclick = async function () {
    if (!await uiConfirm('确定清空全部 AI 对话记录吗？只删记录，不影响群友的对话记忆。')) return;
    try {
      var res = await api('/api/ai/logs/clear', { method: 'POST', body: '{}' });
      showAlert('已清空 ' + (res.deleted || 0) + ' 条 AI 记录');
      loadAiLogs(0);
    } catch (error) { showAlert(error.message, 'err'); }
  };
  $('reloadMembersBtn').onclick = loadMembers;
  $('reloadMutesBtn').onclick = loadMutes;
  $('cmdRunBtn').onclick = runCommandConsole;
  $('cmdClearBtn').onclick = function () { $('cmdOutput').textContent = '等待执行命令…'; };
  $('cmdTargetPick').onchange = function () { if (this.value) $('cmdTarget').value = this.value; };
  document.querySelectorAll('input[name="cmdScene"]').forEach(function (radio) {
    radio.onchange = function () { $('cmdTarget').value = ''; loadCmdTargets(); };
  });
  $('cmdInput').addEventListener('keydown', function (event) {
    if (event.key === 'Enter') {
      event.preventDefault();
      runCommandConsole();
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      if (cmdHistoryIndex > 0) {
        cmdHistoryIndex -= 1;
        $('cmdInput').value = cmdHistory[cmdHistoryIndex] || '';
      }
    } else if (event.key === 'ArrowDown') {
      event.preventDefault();
      if (cmdHistoryIndex < cmdHistory.length - 1) {
        cmdHistoryIndex += 1;
        $('cmdInput').value = cmdHistory[cmdHistoryIndex] || '';
      } else {
        cmdHistoryIndex = cmdHistory.length;
        $('cmdInput').value = '';
      }
    }
  });
  $('memberSearch').oninput = renderMemberTable;
  $('memberSort').onchange = loadMembers;
  $('memberFavOnly').onchange = renderMemberTable;
  $('memberBoundOnly').onchange = renderMemberTable;
  $('memberExportBtn').onclick = exportMembersCsv;
  // 用官方名单对账：新人补档 + 官方没有的人标成已退群（进群/退群事件没订阅时的兜底）
  $('memberSyncBtn').onclick = async function () {
    var btn = $('memberSyncBtn');
    var scope = scopeGroup($('memberScope').value);
    btn.disabled = true;
    btn.textContent = '同步中…';
    try {
      var result = await api('/api/members/sync', {
        method: 'POST',
        body: JSON.stringify(scope ? { groupOpenid: scope } : { allGroups: true }),
      });
      groupCache = [];
      await loadMembers();
      var scopeText = scope ? '「' + groupLabelOf(scope) + '」' : (result.groups || 1) + ' 个群';
      var failed = (result.failed || []).length;
      showAlert(
        '已对齐 ' + scopeText + '（官方名单 ' + (result.fetched || 0) + ' 人）\n' +
        '新增 ' + (result.added || 0) + ' 人，标记退群 ' + (result.left || 0) + ' 人' +
        (failed ? '\n' + failed + ' 个群拉取失败（机器人可能不在群里）' : ''),
        failed ? 'err' : '',
      );
    } catch (error) { showAlert(error.message, 'err'); }
    btn.disabled = false;
    btn.textContent = '同步群成员';
  };
  // ---- 群友档案 v2：一键获取群成员 / 勾选批量踢出 / 按维度筛人踢出 ----
  $('memberFetchAllBtn').onclick = async function () {
    var btn = $('memberFetchAllBtn');
    var scope = scopeGroup($('memberScope').value);
    btn.disabled = true;
    btn.textContent = '获取中…';
    try {
      var result = await api('/api/members/sync', {
        method: 'POST',
        body: JSON.stringify(scope ? { groupOpenid: scope } : { allGroups: true }),
      });
      groupCache = [];
      await loadMembers();
      var failed = (result.failed || []).length;
      showAlert(
        '已获取 ' + (scope ? '「' + groupLabelOf(scope) + '」' : (result.groups || 1) + ' 个群') + ' 的成员名单（官方 ' + (result.fetched || 0) + ' 人）\n' +
        '新增 ' + (result.added || 0) + ' 人 · 标记已退出 ' + (result.left || 0) + ' 人 · 资料变更已写进「资料变更历史」' +
        (failed ? '\n' + failed + ' 个群拉取失败（机器人可能不在群里 / 没权限）' : ''),
        failed ? 'err' : '',
      );
    } catch (error) { showAlert(error.message, 'err'); }
    btn.disabled = false;
    btn.textContent = '⚡ 一键获取群成员';
  };
  $('memberKickBtn').onclick = function () {
    var items = memberPickedList().map(function (p) { return { openid: p.openid, name: p.name }; });
    openKickConfirm($('kickGroup').value, items);
  };
  $('memberPickClearBtn').onclick = function () { memberPicked = {}; renderMemberTable(); };
  $('kickPreviewBtn').onclick = kickPreview;
  if ($('kickGroup')) $('kickGroup').onchange = function () { kickLoadActivities(''); };
  $('kickClearBtn').onclick = function () {
    ['kickLastSpeakDays', 'kickLastSeenDays', 'kickJoinedBeforeDays', 'kickMaxMessages', 'kickMaxPoints', 'kickLastMcOnlineDays']
      .forEach(function (id) { $(id).value = ''; });
    $('kickNeverSpoke').checked = false;
    $('kickActivity').value = '';
    kickResetResult();
  };
  $('kickSelectedBtn').onclick = function () {
    var items = kickCandidateRows.filter(function (r) { return kickCandidatePicked[r.openid]; })
      .map(function (r) { return { openid: r.openid, name: r.name }; });
    openKickConfirm($('kickGroup').value, items);
  };
  ['kickPickAll', 'kickPickAllHead'].forEach(function (id) {
    var el = $(id);
    if (el) el.onchange = function () { kickToggleAll(el.checked); };
  });
  $('kickCancelBtn').onclick = function () { kickPending = null; $('kickConfirmBox').hidden = true; };
  $('kickDoBtn').onclick = async function () {
    if (!kickPending) return;
    var confirmText = $('kickConfirmText').value.trim();
    if (confirmText !== (kickMeta.confirmText || '确认踢出')) {
      showAlert('请输入「' + (kickMeta.confirmText || '确认踢出') + '」完成二次确认', 'err');
      $('kickConfirmText').focus();
      return;
    }
    var btn = $('kickDoBtn');
    btn.disabled = true;
    btn.textContent = '踢出中…';
    try {
      var data = await api('/api/members/kick', {
        method: 'POST',
        body: JSON.stringify({
          groupOpenid: kickPending.groupOpenid,
          openids: kickPending.items.map(function (it) { return it.openid; }),
          confirm: confirmText,
          password: $('kickPasswordInput').value,
        }),
      });
      var removed = data.removed || [];
      var failed = data.failed || [];
      var msg = '已踢出 ' + removed.length + ' 人（官方分 ' + (data.batches || 0) + ' 批，每批最多 20 人）';
      if (failed.length) {
        msg += '\n失败 ' + failed.length + ' 人：' + failed.slice(0, 3).map(function (f) {
          return String(f.openid).slice(0, 10) + '… ' + f.error;
        }).join('；');
      }
      showAlert(msg, failed.length ? 'err' : '');
      $('kickConfirmHint').textContent = msg;
      if (failed.length === 0) $('kickConfirmBox').hidden = true;
      kickPending = null;
      memberPicked = {};
      kickCandidatePicked = {};
      kickRenderCandidates();
      loadMembers();
    } catch (error) {
      showAlert(error.message, 'err');
    }
    btn.disabled = false;
    btn.textContent = '确认执行踢出';
  };
  $('kickPasswordSaveBtn').onclick = async function () {
    var value = $('kickPasswordSet').value.trim();
    var btn = $('kickPasswordSaveBtn');
    btn.disabled = true;
    try {
      var data = await api('/api/settings', { method: 'POST', body: JSON.stringify({ memberAdmin: { kickPassword: value } }) });
      var set = !!(data.settings && data.settings.memberAdmin && data.settings.memberAdmin.kickPassword);
      $('kickPasswordHint').textContent = set ? '已设置：踢人时必须输入密码' : '未设置：只需输入「确认踢出」';
      kickMeta.passwordRequired = set;
      $('kickPasswordSet').value = '';
      showAlert(set ? '踢人确认密码已保存' : '踢人确认密码已清除');
    } catch (error) { showAlert(error.message, 'err'); }
    btn.disabled = false;
  };

  // ---------- Q 群管家（qun.qq.com）导入 ----------
  var QUN_COOKIE_KEY = 'qqbot.qun.cookie';
  var QUN_GROUPCODE_KEY = 'qqbot.qun.groupcode';
  /** 前端只用来做「识别提示」，真正的归一在服务端 parseCookieInput 里 */
  function qunCookieInfo(raw) {
    var text = String(raw || '').replace(/\r/g, '\n').trim().replace(/^[`"']+|[`"']+$/g, '');
    var lines = text ? text.split('\n').map(function (line) { return line.trim(); }).filter(Boolean) : [];
    var hit = null;
    for (var i = 0; i < lines.length; i += 1) {
      if (/^cookie\s*:/i.test(lines[i])) { hit = lines[i].replace(/^cookie\s*:\s*/i, ''); break; }
    }
    var joined = (hit || lines.join('; ')).trim();
    var map = {};
    joined.split(';').forEach(function (part) {
      var at = part.indexOf('=');
      if (at <= 0) return;
      var key = part.slice(0, at).trim().toLowerCase();
      if (!(key in map)) map[key] = part.slice(at + 1).trim();
    });
    var uin = String(map.uin || map.o_uin || map.p_uin || map.uin2 || '').replace(/^o/i, '').replace(/\D/g, '');
    var skey = map.skey || map.p_skey || map.skey2 || '';
    return { uin: uin, skey: skey, hasCookie: !!joined };
  }
  function maskSkey(value) {
    var text = String(value || '');
    if (text.length <= 8) return text ? text.slice(0, 2) + '***' : '';
    return text.slice(0, 4) + '…' + text.slice(-3);
  }
  function renderQunCookieHint() {
    var box = $('qunCookieHint');
    if (!box) return;
    var raw = $('qunCookie').value;
    var info = qunCookieInfo(raw);
    if (!info.hasCookie) {
      box.className = 'qun-cookie-hint';
      box.textContent = '还没填。点上面「打开 Q群管家」登录，抄一行 Cookie 过来就行。';
      return;
    }
    var parts = [];
    if (info.uin) parts.push('QQ ' + info.uin);
    if (info.skey) parts.push('skey ' + maskSkey(info.skey));
    if (info.uin && info.skey) {
      box.className = 'qun-cookie-hint ok';
      box.innerHTML = '已识别：<span class="mono">' + esc(parts.join(' · ')) + '</span>，可以点「检查登录」或直接「拉取并导入」';
    } else {
      box.className = 'qun-cookie-hint bad';
      box.innerHTML = '识别到 <span class="mono">' + esc(parts.join(' · ') || '空') + '</span>，还缺 ' +
        (!info.uin ? '<span class="mono">uin</span> ' : '') + (!info.skey ? '<span class="mono">skey</span>' : '') +
        '：要复制 Cookie <b>整行</b>，不是某一段';
    }
  }
  function qunGroupCodeValue() {
    var typed = $('qunGroupCode').value.trim();
    if (typed) return typed;
    var option = $('qunGroup').selectedOptions && $('qunGroup').selectedOptions[0];
    return option ? (option.getAttribute('data-code') || '') : '';
  }
  // 群号记在本机，下次打开面板不用重敲
  function rememberQunGroupCode() {
    var code = $('qunGroupCode').value.trim();
    try {
      if (/^\d{5,12}$/.test(code)) localStorage.setItem(QUN_GROUPCODE_KEY, code);
      else localStorage.removeItem(QUN_GROUPCODE_KEY);
    } catch (error) { /* 隐身模式下存不了，忽略 */ }
  }
  function recallQunGroupCode() {
    try { return localStorage.getItem(QUN_GROUPCODE_KEY) || ''; } catch (error) { return ''; }
  }
  function openQunTarget() {
    var code = qunGroupCodeValue();
    window.open('https://qun.qq.com/member.html' + (code ? '#gid=' + encodeURIComponent(code) : ''), '_blank', 'noopener');
  }
  async function readClipboardToCookie() {
    try {
      if (!navigator.clipboard || !navigator.clipboard.readText) throw new Error('no-api');
      var text = await navigator.clipboard.readText();
      if (!text || !text.trim()) throw new Error('剪贴板是空的');
      $('qunCookie').value = text.trim();
      renderQunCookieHint();
    } catch (error) {
      showAlert('读不到剪贴板：浏览器要 https / localhost 才允许，手动 Ctrl+V 贴进来也一样' +
        (error && error.message === '剪贴板是空的' ? '（现在是空的）' : ''), 'err');
    }
  }
  function qunBknValue() {
    var raw = ($('qunBkn') && $('qunBkn').value || '').trim();
    if (!raw) return undefined;
    var num = Number(raw);
    return Number.isFinite(num) && num > 0 ? Math.trunc(num) : undefined;
  }
  async function probeQunLogin() {
    var groupOpenid = qunSelectedGroup();
    var cookie = $('qunCookie').value.trim();
    var curlText = ($('qunCurl').value || '').trim();
    if (!groupOpenid) { showAlert('先选一个群', 'err'); return; }
    if (!cookie && !curlText) { showAlert('先把 Cookie 贴上（或粘一段 cURL）', 'err'); return; }
    var btn = $('qunProbeBtn');
    btn.disabled = true;
    var label = btn.textContent;
    btn.textContent = '检查中…';
    try {
      var data = await api('/api/members/qun/probe', {
        method: 'POST',
        body: JSON.stringify({ groupOpenid: groupOpenid, groupCode: qunGroupCodeValue(), cookie: cookie, bkn: qunBknValue(), curl: curlText }),
      });
      var sample = (data.sample || []).map(function (row) {
        return esc(row.label || row.uin) + (row.uin ? '（' + esc(row.uin) + '）' : '');
      }).join('、');
      $('qunProbeResult').innerHTML = '<div class="qun-probe">' +
        (data.total
          ? '登录可用 · 群 <b>' + esc(data.groupCode) + '</b> 共 <b>' + guildNum(data.total) + '</b> 人' +
            (data.uin ? '，当前 QQ <b>' + esc(data.uin) + '</b>' : '') + (sample ? '<br>前几位：' + sample : '')
          : '<span style="color:var(--red)">登录通了，但接口回 <b>0 人</b>：' + esc(data.hint || '群号或权限不对') + '</span>') +
        (data.debug ? '<br><span class="mono" style="color:var(--muted)">' + esc(data.debug) + '</span>' : '') +
        '</div>';
    } catch (error) {
      var detail = error.data && error.data.debug;
      $('qunProbeResult').innerHTML = '<div class="qun-probe" style="color:var(--red)">' + esc(error.message) +
        (detail ? '<br><span class="mono" style="color:var(--muted)">' + esc(detail) + '</span>' : '') + '</div>';
    }
    btn.disabled = false;
    btn.textContent = label;
  }
  function syncQunRemember() {
    try {
      if ($('qunRemember').checked) localStorage.setItem(QUN_COOKIE_KEY, $('qunCookie').value);
      else localStorage.removeItem(QUN_COOKIE_KEY);
    } catch (error) { /* 隐身模式下存不了，忽略 */ }
  }
  function qunSelectedGroup() {
    var select = $('qunGroup');
    var option = select && select.selectedOptions && select.selectedOptions[0];
    return (option && option.value) || '';
  }
  function syncQunGroupCode() {
    var select = $('qunGroup');
    var option = select && select.selectedOptions && select.selectedOptions[0];
    var code = option ? (option.getAttribute('data-code') || '') : '';
    if (code) {
      // 群记录里有群号就以它为准，顺手记下来
      $('qunGroupCode').value = code;
      rememberQunGroupCode();
    } else if (!$('qunGroupCode').value.trim()) {
      // 群还没存群号：回填上次手填过的
      $('qunGroupCode').value = recallQunGroupCode();
    }
  }
  async function openQunImport() {
    var panel = $('qunImportPanel');
    panel.hidden = false;
    var list = await fetchGroups();
    var keep = qunSelectedGroup() || scopeGroup($('memberScope').value) || '';
    $('qunGroup').innerHTML = list.length
      ? list.map(function (g) {
        return '<option value="' + esc(g.groupOpenid) + '" data-code="' + esc(g.groupCode || '') + '">' +
          esc(groupLabel(g)) + (g.groupCode ? '（' + esc(g.groupCode) + '）' : '') + '</option>';
      }).join('')
      : '<option value="">（还没有群记录，先在群里正常聊一句）</option>';
    if (keep) $('qunGroup').value = keep;
    syncQunGroupCode();
    $('qunResult').innerHTML = '';
    $('qunProbeResult').innerHTML = '';
    try {
      var saved = localStorage.getItem(QUN_COOKIE_KEY);
      if (saved && !$('qunCookie').value.trim()) {
        $('qunCookie').value = saved;
        $('qunRemember').checked = true;
      }
    } catch (error) { /* ignore */ }
    renderQunCookieHint();
    if (panel.scrollIntoView) panel.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
  function renderQunResult(data, dryRun) {
    var result = data.result || {};
    var cells = [
      ['名单人数', result.fetched], ['新建档案', result.added], ['认领老档案', result.claimed],
      ['补 QQ 号', result.updated], ['改回在群', result.rejoined], ['标成退群', result.left],
    ];
    var html = '<div class="qun-stat">' + cells.map(function (cell) {
      return '<div>' + cell[0] + '<b>' + guildNum(cell[1]) + '</b></div>';
    }).join('') + '</div>';
    if (data.warning) html += '<div class="hint" style="color:var(--orange)">' + esc(data.warning) + '</div>';
    if (!result.fetched) {
      html += '<div class="hint" style="color:var(--red)">一条都没认出来。' +
        (data.pulled ? '' : '检查登录能用、拉取却是 0，基本是<b>接口没给成员</b>——群号不对，或者当前登录的 QQ 不是这个群的管理员。') +
        '可以先用方式②把名单贴进来，效果一样。</div>';
    }
    if (data.debug) {
      html += '<div class="qun-probe"><b>接口原话</b>（排错用，可以整段发我）：<br><span class="mono">' +
        esc(data.debug) + '</span></div>';
    }
    if (data.pulled) {
      html += '<div class="hint">Q 群名单 ' + guildNum(data.pulled) + ' 人' +
        (data.complete === false ? '（这次没拉全，不会自动标退群）' : '') + '</div>';
    }
    var samples = result.samples || [];
    if (samples.length) {
      html += '<div class="qun-sample">前 ' + samples.length + ' 条：' + samples.map(function (row) {
        var tag = row.action === 'added' ? '新建' : row.action === 'claimed' ? '认领' : '更新';
        return '<code>' + esc(row.label) + '</code>（' + tag + ' · ' + esc(row.uin) + '）';
      }).join('、') + '</div>';
    }
    html += dryRun
      ? '<div class="hint" style="color:var(--orange)">这是预览，一行都没写进去。确认没问题就取消勾选「只预览不写库」再点一次。</div>'
      : '<div class="hint">已经写进档案，列表马上刷新。</div>';
    $('qunResult').innerHTML = html;
  }
  async function runQunImport(kind) {
    var groupOpenid = qunSelectedGroup();
    if (!groupOpenid) { showAlert('先选一个群', 'err'); return; }
    var dryRun = $('qunDryRun').checked;
    var payload = {
      groupOpenid: groupOpenid,
      groupCode: $('qunGroupCode').value.trim(),
      markLeft: $('qunMarkLeft').checked && !dryRun,
      dryRun: dryRun,
    };
    var btn = kind === 'cookie' ? $('qunPullBtn') : $('qunTextBtn');
    var label = btn.textContent;
    btn.disabled = true;
    btn.textContent = '处理中…';
    try {
      var data;
      if (kind === 'cookie') {
        payload.cookie = $('qunCookie').value.trim();
        payload.bkn = qunBknValue();
        payload.curl = ($('qunCurl').value || '').trim();
        if (!payload.cookie && !payload.curl) throw new Error('贴 Cookie 或粘一段 cURL，至少给一个');
        data = await api('/api/members/qun/pull', { method: 'POST', body: JSON.stringify(payload) });
      } else {
        payload.text = $('qunText').value;
        data = await api('/api/members/qun/import', { method: 'POST', body: JSON.stringify(payload) });
      }
      renderQunResult(data, dryRun);
      if (!dryRun) { syncQunRemember(); groupCache = []; await loadMembers(); }
    } catch (error) {
      var detail = error.data && error.data.debug;
      $('qunResult').innerHTML = '<div class="hint" style="color:var(--red)">' + esc(error.message) +
        (detail ? '<br><span class="mono" style="color:var(--muted)">' + esc(detail) + '</span>' : '') + '</div>';
    }
    btn.disabled = false;
    btn.textContent = label;
  }
  $('memberQunBtn').onclick = openQunImport;
  $('qunImportClose').onclick = function () { $('qunImportPanel').hidden = true; };
  $('qunGroup').onchange = syncQunGroupCode;
  $('qunGroupCode').addEventListener('input', rememberQunGroupCode);
  $('qunCookie').addEventListener('input', renderQunCookieHint);
  $('qunOpenBtn').onclick = openQunTarget;
  $('qunPasteBtn').onclick = readClipboardToCookie;
  $('qunProbeBtn').onclick = probeQunLogin;
  $('qunRemember').onchange = syncQunRemember;
  $('qunPullBtn').onclick = function () { runQunImport('cookie'); };
  $('qunTextBtn').onclick = function () { runQunImport('text'); };
  Array.prototype.forEach.call(document.querySelectorAll('[data-qunmode]'), function (btn) {
    btn.onclick = function () {
      var mode = btn.getAttribute('data-qunmode');
      Array.prototype.forEach.call(document.querySelectorAll('[data-qunmode]'), function (item) {
        item.classList.toggle('active', item === btn);
      });
      Array.prototype.forEach.call(document.querySelectorAll('[data-qunbody]'), function (body) {
        body.hidden = body.getAttribute('data-qunbody') !== mode;
      });
    };
  });
  $('memberGroupNamesBtn').onclick = async function () {
    var btn = $('memberGroupNamesBtn');
    btn.disabled = true;
    try {
      var result = await api('/api/groups/refresh', { method: 'POST', body: '{}' });
      groupCache = [];
      groupNamesTried = true;
      await loadMembers();
      var updated = (result && result.updated) || [];
      showAlert(updated.length
        ? '已刷新 ' + updated.length + ' 个群名：' + updated.map(function (g) { return g.name; }).join('、')
        : '没拿到群名，先确认机器人还在群里、且有群信息权限', updated.length ? '' : 'err');
    } catch (error) { showAlert(error.message, 'err'); }
    btn.disabled = false;
  };
  $('reloadFortuneBtn').onclick = loadFortune;
  $('ftBoardLimit').onchange = loadFortuneBoard;
  var ftBoardTimer = 0;
  $('ftBoardKeyword').oninput = function () {
    clearTimeout(ftBoardTimer);
    ftBoardTimer = setTimeout(loadFortuneBoard, 220);
  };
  $('ftBoardKeyword').onkeydown = function (event) { if (event.key === 'Enter') loadFortuneBoard(); };
  $('ftBoardBody').addEventListener('click', function (event) {
    var tr = event.target.closest('tr[data-ft-openid]');
    if (tr) loadFortuneMember(tr.getAttribute('data-ft-openid'));
  });
  var ftLookupPicker = createMemberPicker({
    input: $('ftLookupInput'),
    menu: $('ftLookupMenu'),
    onPick: function (item) {
      var name = item.name || item.groupName || item.c2cName || '群友';
      $('ftLookupInput').value = name;
      loadFortuneMember(item.openid, name);
    }
  });
