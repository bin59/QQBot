'use strict';

  // ---- 发消息：常用目标 ----
  var sendTargets = [];
  function currentSendScene() {
    return document.querySelector('input[name="scene"]:checked').value;
  }
  function renderSendTargets() {
    var box = $('targetList');
    var active = $('sendOpenid').value.trim();
    if (!sendTargets.length) {
      box.innerHTML = '<span class="chip-empty">还没有保存的目标，填好 OpenID 后点「保存」就能一键切换</span>';
      return;
    }
    box.innerHTML = sendTargets.map(function (item) {
      var name = item.label || ('目标 #' + item.id);
      return '<span class="chip' + (item.openid === active ? ' active' : '') + '" data-send-openid="' + esc(item.openid) +
        '" title="' + esc(name) + '（已发 ' + item.useCount + ' 次）">' +
        '<span class="chip-name">' + esc(name) + '</span>' +
        '<span class="chip-count">×' + item.useCount + '</span>' +
        '<button class="chip-x" type="button" data-del-target="' + item.id + '" title="删除">×</button>' +
        '</span>';
    }).join('');
    box.querySelectorAll('[data-del-target]').forEach(function (btn) {
      btn.onclick = async function (event) {
        event.stopPropagation();
        if (!await uiConfirm('删除这个常用目标？')) return;
        api('/api/send/target/delete', { method: 'POST', body: JSON.stringify({ id: Number(btn.dataset.delTarget) }) })
          .then(function () { showAlert('已删除'); loadSendTargets(); })
          .catch(function (error) { showAlert(error.message, 'err'); });
      };
    });
    box.querySelectorAll('[data-send-openid]').forEach(function (chip) {
      chip.onclick = function () {
        $('sendOpenid').value = chip.dataset.sendOpenid;
        $('sendLabel').value = '';
        renderSendTargets();
      };
    });
  }
  async function loadSendTargets() {
    try {
      var data = await api('/api/send/targets?scene=' + encodeURIComponent(currentSendScene()));
      sendTargets = data.targets;
      if (!$('sendOpenid').value.trim() && sendTargets.length) {
        $('sendOpenid').value = sendTargets[0].openid;
      }
      renderSendTargets();
    } catch (error) {
      $('targetList').innerHTML = '<span class="chip-empty">' + esc(error.message) + '</span>';
    }
  }

  var pickedMedia = null;
  var pickedGallery = null;
  var sendGalleryRows = [];
  var MAX_MEDIA_MB = 5;

  function fileToBase64(file) {
    return new Promise(function (resolve, reject) {
      var reader = new FileReader();
      reader.onload = function () {
        var result = String(reader.result || '');
        var comma = result.indexOf(',');
        resolve(comma >= 0 ? result.slice(comma + 1) : result);
      };
      reader.onerror = function () { reject(new Error('读取文件失败')); };
      reader.readAsDataURL(file);
    });
  }

  function resetPickedMedia() {
    pickedMedia = null;
    pickedGallery = null;
    $('mediaFile').value = '';
    $('mediaPickInfo').textContent = '';
    $('clearMediaBtn').style.display = 'none';
    updateSendFields();
  }

  // 「从图库选择」：列出图库图片，点一张就选中它
  async function toggleSendGalleryPicker() {
    var box = $('sendGalleryPicker');
    if (!box.hidden) { box.hidden = true; return; }
    box.hidden = false;
    box.innerHTML = '<div class="hint" style="padding:6px">图库加载中…</div>';
    try {
      var data = await api('/api/greeting/list');
      // 只列已经缓存到磁盘的（链接型条目过期就发不出去了）
      sendGalleryRows = (data.images || []).filter(function (r) { return r.isLocal !== false; });
      if (!sendGalleryRows.length) {
        box.innerHTML = '<div class="hint" style="padding:6px">图库还没有缓存在本地的媒体：先去「图库」页上传，或把链接型条目勾选后「缓存到磁盘」。</div>';
        return;
      }
      box.innerHTML = '<div class="send-gal-grid">' + sendGalleryRows.map(function (row) {
        var kindText = row.kind === 'morning' ? '早安' : row.kind === 'night' ? '晚安' : '通用';
        var mt = String(row.mediaType || 'image');
        var mtTag = mt === 'image' ? kindText : (mt === 'video' ? '视频' : mt === 'audio' ? '语音' : '文件');
        return '<button type="button" class="send-gal-item" data-gid="' + row.id + '" title="#' + row.id + ' · ' + mtTag +
          ' · 已用 ' + (row.useCount || 0) + ' 次">' +
          galThumbHtml(row) + '<span>' + mtTag + '</span></button>';
      }).join('') + '</div>';
      box.onclick = function (event) {
        var btn = event.target.closest && event.target.closest('.send-gal-item');
        if (!btn) return;
        var id = Number(btn.dataset.gid);
        var row = sendGalleryRows.filter(function (r) { return Number(r.id) === id; })[0];
        if (!row) return;
        pickedGallery = row;
        pickedMedia = null;
        $('mediaFile').value = '';
        var dims = row.width && row.height ? ' · ' + row.width + '×' + row.height : '';
        var mtLabel = row.mediaLabel || '图片';
        $('mediaPickInfo').textContent = '已选图库 #' + row.id + '（' + mtLabel + '）' + dims + (row.sizeText ? ' · ' + row.sizeText : '');
        $('clearMediaBtn').style.display = '';
        box.hidden = true;
        updateSendFields();
      };
    } catch (error) {
      box.innerHTML = '<div class="hint" style="padding:6px">图库加载失败：' + esc(error.message) + '</div>';
    }
  }
  if ($('pickGalleryBtn')) $('pickGalleryBtn').onclick = toggleSendGalleryPicker;

  $('pickMediaBtn').onclick = function () { $('mediaFile').click(); };
  $('clearMediaBtn').onclick = resetPickedMedia;
  $('mediaFile').onchange = function () {
    var file = this.files && this.files[0];
    pickedMedia = file || null;
    if (file) pickedGallery = null;
    if (!file) { $('mediaPickInfo').textContent = ''; $('clearMediaBtn').style.display = 'none'; updateSendFields(); return; }
    var mb = file.size / 1024 / 1024;
    $('mediaPickInfo').textContent = file.name + ' · ' + mb.toFixed(2) + 'MB' + (mb > MAX_MEDIA_MB ? '（超过 5MB，发不出去）' : '');
    $('clearMediaBtn').style.display = '';
    updateSendFields();
  };

  function updateSendFields() {
    var msgType = document.querySelector('input[name="msgType"]:checked').value;
    var isImage = msgType === '7';
    var canSuggest = !isImage && currentSendScene() === 'c2c';
    $('sendImageField').style.display = isImage ? '' : 'none';
    $('sendContentField').style.display = isImage ? 'none' : '';
    $('sendSuggestField').style.display = canSuggest ? '' : 'none';
    $('sendContent').required = !isImage;
    $('sendImage').required = isImage && !pickedMedia && !pickedGallery;
    if (!isImage && $('sendGalleryPicker')) $('sendGalleryPicker').hidden = true;
  }
  document.querySelectorAll('input[name="msgType"]').forEach(function (el) {
    el.addEventListener('change', updateSendFields);
  });
  updateSendFields();

  $('saveTargetBtn').onclick = function () {
    var openid = $('sendOpenid').value.trim();
    if (!openid) { showAlert('先填写 OpenID 再保存', 'err'); return; }
    api('/api/send/target/add', {
      method: 'POST',
      body: JSON.stringify({ scene: currentSendScene(), openid: openid, label: $('sendLabel').value.trim() })
    }).then(function (data) {
      $('sendLabel').value = '';
      showAlert('已保存：' + (data.target.label || ('目标 #' + data.target.id)));
      return loadSendTargets();
    }).catch(function (error) { showAlert(error.message, 'err'); });
  };
  document.querySelectorAll('input[name="scene"]').forEach(function (el) {
    el.addEventListener('change', function () {
      $('sendOpenid').value = '';
      $('sendLabel').value = '';
      loadSendTargets();
      updateSendFields();
    });
  });

  function isVideoFile(file) {
    if (file.type && file.type.indexOf('video/') === 0) return true;
    return /\.(mp4|mov|m4v|webm|mkv|avi|flv|wmv|mpe?g|3gp)$/i.test(file.name || '');
  }

  $('sendForm').onsubmit = async function (event) {
    event.preventDefault();
    var scene = document.querySelector('input[name="scene"]:checked').value;
    var msgType = document.querySelector('input[name="msgType"]:checked').value;
    var openid = $('sendOpenid').value.trim();
    if (!openid) { showAlert('目标 OpenID 不能为空', 'err'); return; }
    var payload = { scene: scene, openid: openid, msg_type: Number(msgType) };
    if (msgType === '7') {
      if (pickedGallery) {
        // 从图库里选的：后端按 id 自己找文件（本地图 / 外链都可以），媒体类型按图库那条记录
        payload.media_gallery_id = pickedGallery.id;
        payload.media_type = pickedGallery.mediaType || 'image';
      } else if (pickedMedia) {
        if (pickedMedia.size > MAX_MEDIA_MB * 1024 * 1024) {
          showAlert('文件 ' + (pickedMedia.size / 1024 / 1024).toFixed(2) + 'MB 超过 5MB 直传上限，请压缩或改用公网 URL', 'err');
          return;
        }
        payload.media_type = isVideoFile(pickedMedia) ? 'video' : 'image';
        try {
          payload.media_base64 = await fileToBase64(pickedMedia);
        } catch (error) {
          showAlert(error.message, 'err');
          return;
        }
      } else {
        var source = $('sendImage').value.trim();
        if (!source) { showAlert('媒体来源不能为空，或点「选择文件」', 'err'); return; }
        payload.media_url = source;
        if (/\.(mp4|mov|m4v|webm|mkv|avi|flv|wmv|mpe?g|3gp)(\?|#|$)/i.test(source)) payload.media_type = 'video';
      }
    } else {
      var content = $('sendContent').value;
      if (!content) { showAlert('内容不能为空', 'err'); return; }
      payload.content = content;
      var suggestions = $('sendSuggest').value.trim();
      if (suggestions && scene === 'c2c') {
        var items = suggestions.split(/[,，]/).map(function (x) { return x.trim(); }).filter(Boolean);
        if (items.length > 3 || items.some(function (x) { return x.length > 20; })) {
          showAlert('自动建议最多 3 条、每条最多 20 字', 'err'); return;
        }
        payload.suggest_prompt = items.map(function (x) { return { text: x }; });
      }
    }
    $('sendResult').textContent = '发送中…';
    api('/send', {
      method: 'POST',
      body: JSON.stringify(payload)
    }).then(function (data) {
      $('sendResult').textContent = JSON.stringify(data.result, null, 2);
      showAlert('消息已发送');
      loadSendTargets();
    }).catch(function (error) {
      $('sendResult').textContent = '失败：' + error.message;
      showAlert(error.message, 'err');
    });
  };

  // ---------- 全局右下角消息气泡：显示消息记录里的最新消息 ----------
  // 轮询改成「增量拉取」：带上已知最新一条的 receivedAt（?since=），
  // 接口只回新消息（没新消息时几乎空包），有新消息就拼到列表最前面。
  var msgBubbleTimer = null;
  var msgBubbleMap = [];
  var msgBubbleLatest = '';
  var msgBubbleSeenInit = false;
  var msgBubbleUnread = 0;
  var msgBubbleOpen = false;
  var msgBubbleGroupsTried = false;
  var MSG_BUBBLE_MAX = 40;   // 气泡面板里最多保留多少条（新的插到最前面，多的截掉）

  function msgBubbleLabel(m) {
    if (m.scene === 'c2c') return { text: '私聊', cls: 'orange' };
    var gid = String(m.groupOpenid || '');
    return { text: gid ? (groupLabelOf(gid) || ('群 ' + gid.slice(-6))) : '群聊', cls: 'green' };
  }
  function renderMsgBubbleList() {
    var box = $('msgBubbleList');
    if (!box) return;
    if (!msgBubbleMap.length) {
      box.innerHTML = '<div class="hint" style="padding:6px">还没有消息记录</div>';
      return;
    }
    box.innerHTML = msgBubbleMap.map(function (m) {
      var lb = msgBubbleLabel(m);
      var atts = msgAttachments(m);
      var attHint = atts.length
        ? '<div class="text hint" style="margin:0">' + atts.map(function (a) {
            var kind = msgAttKind(a);
            return kind === 'image' ? '[图片]' : kind === 'video' ? '[视频]' : kind === 'voice' ? '[语音]' : '[文件]';
          }).join(' ') + '</div>'
        : '';
      return '<div class="msg-bubble-item' + (m.__fresh ? ' is-new' : '') + '">' +
        '<div class="meta"><span class="tag ' + lb.cls + '">' + esc(lb.text) + '</span>' +
        '<span>' + esc(m.authorName || '未知群友') + '</span>' +
        '<span style="margin-left:auto">' + esc(String(m.receivedAt || '').slice(5, 16)) + '</span></div>' +
        '<div class="text">' + esc(msgFaceClean(String(m.content || '')).slice(0, 200)) + '</div>' + attHint +
        (msgArk(m) ? '<div class="text hint" style="margin:0">[卡片] ' + esc(String((msgArk(m).fields && msgArk(m).fields.title) || msgArk(m).prompt || '').slice(0, 80)) + '</div>' : '') + '</div>';
    }).join('');
  }
  function msgBubbleSetBadge(count) {
    msgBubbleUnread = count;
    var badge = $('msgBubbleBadge');
    if (!badge) return;
    badge.hidden = count <= 0;
    badge.textContent = count > 99 ? '99+' : String(count);
  }

  /** full=true：重新拉最新 20 条全量（首次 / 打开面板 / 手动刷新）；否则只拉比已知最新更新的消息。 */
  async function loadMsgBubble(full) {
    if (!token) return;
    try {
      var incremental = !full && msgBubbleSeenInit && msgBubbleLatest;
      var url = incremental
        ? '/api/messages?limit=50&since=' + encodeURIComponent(msgBubbleLatest)
        : '/api/messages?limit=20';
      var data = await api(url);
      var rows = data.messages || [];
      if (!groupCache.length && !msgBubbleGroupsTried) {
        msgBubbleGroupsTried = true;
        try { await fetchGroups(); } catch (e) { /* 群名拿不到就先显示群尾号 */ }
      }
      if (incremental) {
        if (!rows.length) {
          renderMsgBubbleList();
          return;
        }
        var known = {};
        msgBubbleMap.forEach(function (m) { known[String(m.id || '')] = true; });
        // since 是秒级（含）比较，会把同一个秒里已看过的也返回，按 id 去重
        var fresh = rows.filter(function (m) { return !known[String(m.id || '')]; });
        if (!fresh.length) return;
        fresh.forEach(function (m) { m.__fresh = true; });
        msgBubbleMap = fresh.concat(msgBubbleMap).slice(0, MSG_BUBBLE_MAX);
        // 已知最新的时间（毫秒）取 fresh 里最大的一个
        var latest = String(fresh[0].receivedAt || '');
        fresh.forEach(function (m) { if (String(m.receivedAt || '') > latest) latest = String(m.receivedAt || ''); });
        if (latest) msgBubbleLatest = latest;
        if (!msgBubbleOpen) msgBubbleSetBadge(msgBubbleUnread + fresh.length);
        renderMsgBubbleList();
        return;
      }
      rows.forEach(function (m) { delete m.__fresh; });
      msgBubbleMap = rows;
      msgBubbleLatest = rows.length ? String(rows[0].receivedAt || '') : '';
      msgBubbleSeenInit = true;
      renderMsgBubbleList();
    } catch (error) { /* 未登录 / 接口暂时不可用：静默跳过，不打扰当前操作 */ }
  }

  /** 定时轮询：面板开着 5 秒一次（看得及时），收着 10 秒一次（只拉增量，几乎空包）；页面在后台不拉。 */
  function msgBubbleSchedule() {
    if (msgBubbleTimer) clearTimeout(msgBubbleTimer);
    msgBubbleTimer = setTimeout(function () {
      if (token && !document.hidden) loadMsgBubble(false);
      msgBubbleSchedule();
    }, msgBubbleOpen ? 5000 : 10000);
  }

  function msgBubblePanelToggle(open) {
    msgBubbleOpen = open;
    $('msgBubblePanel').hidden = !open;
    if (open) {
      msgBubbleSetBadge(0);
      loadMsgBubble(true);   // 打开时重拉最新 20 条（并清掉 is-new 高亮）
      msgBubbleSchedule();
    } else {
      msgBubbleSchedule();
    }
  }

