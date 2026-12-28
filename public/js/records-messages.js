'use strict';

// ---- 消息记录：所有群 / 私聊各一张卡片（没消息也要显示），每张卡片各自分页 ----
  // 会话列表来自 /api/messages/conversations（群目录 + 私聊 + 服务器卡）；
  // 每张卡片单独请求 /api/messages?group=… / ?scene=c2c&user=… / ?eventType=SERVER_RELAY，各自带「上一页 / 下一页」。
  var msgConvList = [];
  var msgConvState = {};   // key -> { page, limit, total, rows, loading, error }
  var msgConvEls = {};     // key -> 卡片 DOM
  var msgConvSeq = 0;      // 整表刷新代号：旧请求回来直接丢掉

  function msgHasFilter() {
    return !!($('messageKeyword').value.trim() || $('messageFrom').value || $('messageTo').value);
  }

  function msgFilterParams(params) {
    var keyword = $('messageKeyword').value.trim();
    if (keyword) params.set('keyword', keyword);
    var from = $('messageFrom').value;
    if (from) params.set('from', from.replace('T', ' '));
    var to = $('messageTo').value;
    if (to) params.set('to', to.replace('T', ' '));
    return params;
  }

  /** 这张卡片要查什么：群→按群 OpenID（排除服务器转发）；私聊→scene=c2c + user；服务器→eventType=SERVER_RELAY */
  function msgConvQuery(conv, page, limit) {
    var params = msgFilterParams(new URLSearchParams());
    params.set('limit', String(limit));
    params.set('offset', String(Math.max(0, page) * limit));
    if (conv.scene === 'group') {
      params.set('group', conv.openid);
      params.set('excludeEventType', 'SERVER_RELAY');
    } else if (conv.scene === 'c2c') {
      params.set('scene', 'c2c');
      params.set('user', conv.openid);
    } else if (conv.scene === 'server') {
      params.set('eventType', 'SERVER_RELAY');
    }
    return params;
  }

  function msgConvTag(conv) {
    if (conv.scene === 'server') return '<span class="tag orange" title="机器人自己转发的服务器消息（群服互通）">服务器</span>';
    if (conv.scene === 'c2c') return '<span class="tag orange">私聊</span>';
    return '<span class="tag green" title="群 OpenID ' + esc(conv.openid) + '">群聊</span>';
  }

  // 同一个卡片里：同一天只显示一次日期分隔（参考 QQ 聊天），消息行只留 时:分:秒
  function msgRowsHtml(rows) {
    var rowsHtml = '';
    var prevDay = '';
    (rows || []).forEach(function (m) {
      var day = msgDayOf(m);
      if (day && day !== prevDay) {
        rowsHtml += '<div class="msg-day">' + esc(msgDayLabel(day)) + '</div>';
        prevDay = day;
      }
      var evt = m.eventType && !/MESSAGE_CREATE$/i.test(String(m.eventType)) && !msgIsServer(m)
        ? '<span class="tag" title="事件类型：' + esc(m.eventType) + '">' + esc(String(m.eventType).slice(0, 18)) + '</span>'
        : '';
      var author = msgIsServer(m) ? ('📡 ' + (m.authorName || '服务器')) : (m.authorName || '未知群友');
      rowsHtml += '<div class="msg-row" title="' + esc(String(m.content || '')) + '">' +
        '<span class="msg-time">' + esc(msgTimeOf(m)) + '</span>' +
        '<span class="msg-author">' + esc(author) + '</span>' + evt +
        '<div class="msg-text">' + esc(msgFaceClean(String(m.content || '')).slice(0, 300)) +
          msgAttHtml(msgAttachments(m), m.id, m.receivedAt) + msgArkHtml(msgArk(m)) + '</div></div>';
    });
    return rowsHtml;
  }

  function msgCardHtml(conv) {
    var titleText = conv.title || '';
    var idHint = conv.scene === 'server'
      ? ''
      : '<span class="hint mono" title="' + (conv.scene === 'c2c' ? 'OpenID ' : '群 OpenID ') + esc(conv.openid) + '">' + esc(String(conv.openid || '').slice(-8)) + '</span>';
    var sendForm = '';
    if (conv.scene !== 'server') {
      var target = { scene: conv.scene === 'c2c' ? 'c2c' : 'group', openid: conv.openid || '' };
      // 卡片输入框：带「📎 本地媒体」「🖼 图库」两个按钮
      var mediaBtns =
        '<button class="btn sm msg-send-pick" type="button" data-act="file" title="发本地文件（图片 / 视频 / 语音 / 文件，≤5MB）"' + (target.openid ? '' : ' disabled') + '>📎</button>' +
        '<button class="btn sm msg-send-pick" type="button" data-act="gallery" title="从图库选择（图片 / 视频 / 语音 / 文件）"' + (target.openid ? '' : ' disabled') + '>🖼</button>' +
        '<input class="msg-send-file" type="file" hidden>';
      sendForm = '<form class="msg-send-form" data-scene="' + esc(target.scene) + '" data-openid="' + esc(target.openid) + '" data-title="' + esc(titleText) + '">' +
        '<input class="msg-send-input" type="text" placeholder="发到 ' + esc(titleText) + '…" autocomplete="off"' + (target.openid ? '' : ' disabled') + '>' +
        mediaBtns +
        '<button class="btn sm primary" type="submit"' + (target.openid ? '' : ' disabled') + '>发送</button>' +
        '</form>';
    }
    return '<div class="card msg-card" data-msg-key="' + esc(conv.key) + '">' +
      '<div class="msg-card-head">' + msgConvTag(conv) + '<b title="' + esc(titleText) + '">' + esc(titleText) + '</b>' + idHint +
        '<span class="hint" data-msg-total>共 ' + (conv.total || 0) + ' 条</span></div>' +
      '<div class="msg-rows" data-msg-rows><div class="msg-rows-empty">加载中…</div></div>' +
      '<div class="msg-card-pager">' +
        '<button class="btn sm" type="button" data-msg-page="prev" disabled>上一页</button>' +
        '<span class="hint" data-msg-pager>第 1 页</span>' +
        '<button class="btn sm" type="button" data-msg-page="next" disabled>下一页</button>' +
      '</div>' + sendForm + '</div>';
  }

  /** 把一张卡片的加载结果画出来（消息行 + 条数 + 卡片里的上一页 / 下一页状态）。 */
  function msgRenderCard(conv, st) {
    var card = msgConvEls[conv.key];
    if (!card) return;
    var rowsEl = card.querySelector('[data-msg-rows]');
    var totalEl = card.querySelector('[data-msg-total]');
    var pagerEl = card.querySelector('[data-msg-pager]');
    var prevBtn = card.querySelector('[data-msg-page="prev"]');
    var nextBtn = card.querySelector('[data-msg-page="next"]');
    var limit = Math.max(1, st.limit || 100);
    var total = st.total || 0;
    var pages = Math.max(1, Math.ceil(total / limit));
    var page = Math.max(0, st.page || 0);
    if (rowsEl) {
      if (st.loading) {
        rowsEl.innerHTML = '<div class="msg-rows-empty">加载中…</div>';
      } else if (st.error) {
        rowsEl.innerHTML = '<div class="msg-rows-empty">加载失败：' + esc(st.error) + '</div>';
      } else if (!total) {
        rowsEl.innerHTML = '<div class="msg-rows-empty">' + (msgHasFilter() ? '没有符合条件的消息' : '这个会话还没有消息') + '</div>';
      } else {
        var html = msgRowsHtml(st.rows || []);
        rowsEl.innerHTML = html || '<div class="msg-rows-empty">本页没有消息</div>';
        rowsEl.scrollTop = 0;
      }
    }
    if (totalEl) totalEl.textContent = '共 ' + total + ' 条';
    if (pagerEl) pagerEl.textContent = '第 ' + (page + 1) + ' / ' + pages + ' 页 · 本页 ' + ((st.rows || []).length) + ' 条';
    if (prevBtn) prevBtn.disabled = !!st.loading || page <= 0;
    if (nextBtn) nextBtn.disabled = !!st.loading || (page + 1) * limit >= total;
  }

  /** 单张卡片翻页：请求这一页的消息，只重画这一张卡片。 */
  async function loadMsgConv(conv, page) {
    var key = conv.key;
    var seq = msgConvSeq;
    var limit = Number($('messagePageSize').value) || 100;
    var st = msgConvState[key] || { page: 0, limit: limit, total: 0, rows: [] };
    st.limit = limit;
    st.loading = true;
    st.error = '';
    msgConvState[key] = st;
    msgRenderCard(conv, st);
    try {
      var data = await api('/api/messages?' + msgConvQuery(conv, page, limit).toString());
      if (seq !== msgConvSeq) return; // 已经重新查询过了，旧结果丢掉
      st.page = Math.max(0, page);
      st.total = data.total || 0;
      st.rows = data.messages || [];
      st.loading = false;
      st.error = '';
      msgRenderCard(conv, st);
    } catch (error) {
      if (seq !== msgConvSeq) return;
      st.loading = false;
      st.error = error.message || '网络错误';
      msgRenderCard(conv, st);
    }
  }

  async function msgLoadAllConvs(seq) {
    var queue = msgConvList.slice();
    async function worker() {
      while (queue.length) {
        if (seq !== msgConvSeq) return;
        await loadMsgConv(queue.shift(), 0);
      }
    }
    var workers = [];
    for (var i = 0; i < Math.min(4, queue.length); i += 1) workers.push(worker());
    await Promise.all(workers);
  }

  function updateMsgSummary() {
    var el = $('messageCount');
    if (!el) return;
    if (!msgConvList.length) { el.textContent = '全部消息永久保留'; return; }
    var g = 0;
    var c = 0;
    var s = 0;
    msgConvList.forEach(function (conv) {
      if (conv.scene === 'group') g += 1;
      else if (conv.scene === 'c2c') c += 1;
      else s += 1;
    });
    el.textContent = '共 ' + msgConvList.length + ' 个会话（群聊 ' + g + (c ? ' · 私聊 ' + c : '') + (s ? ' · 服务器 ' + s : '') + '）· 每张卡片都能上下翻页 · 全部消息永久保留';
  }

  /** 消息记录整页刷新：先拿会话列表（所有群 / 私聊都列出来），再让每张卡片各自加载第 1 页。 */
  async function loadMessages() {
    var seq = ++msgConvSeq;
    try {
      var q = new URLSearchParams();
      var scene = $('messageScene').value;
      if (scene) q.set('scene', scene);
      await fetchGroups();
      var data = await api('/api/messages/conversations' + (q.toString() ? '?' + q.toString() : ''));
      if (seq !== msgConvSeq) return;
      msgConvList = data.conversations || [];
      msgConvState = {};
      msgConvEls = {};
      var box = $('messageCards');
      if (!msgConvList.length) {
        box.innerHTML = '<div class="card msg-empty"><div class="hint" style="margin:0;padding:10px">还没有群聊或私聊（收到第一条消息 / 同步群成员后就有卡片了）</div></div>';
        updateMsgSummary();
        return;
      }
      box.innerHTML = msgConvList.map(msgCardHtml).join('');
      Array.prototype.forEach.call(box.querySelectorAll('.msg-card'), function (el) {
        var key = el.getAttribute('data-msg-key') || '';
        if (key) msgConvEls[key] = el;
      });
      updateMsgSummary();
      await msgLoadAllConvs(seq);
    } catch (error) { showAlert(error.message, 'err'); }
  }
  // 卡片底部输入框：直接发到对应的群 / 私聊（POST /send）
  if ($('messageCards')) {
    $('messageCards').addEventListener('submit', function (event) {
      var form = event.target;
      if (!form || !form.classList || !form.classList.contains('msg-send-form')) return;
      event.preventDefault();
      var input = form.querySelector('.msg-send-input');
      var content = input ? input.value.trim() : '';
      if (!content) return;
      var scene = form.getAttribute('data-scene') || 'group';
      var openid = form.getAttribute('data-openid') || '';
      if (!openid) { showAlert('这条消息没有可用的发送目标（缺 OpenID）', 'err'); return; }
      var btn = form.querySelector('button[type="submit"]');
      if (btn) { btn.disabled = true; btn.textContent = '发送中…'; }
      api('/send', {
        method: 'POST',
        body: JSON.stringify({ scene: scene, openid: openid, msg_type: 0, content: content }),
      }).then(function () {
        if (input) input.value = '';
        showAlert('已发送到' + (scene === 'c2c' ? '私聊' : '群聊'));
      }).catch(function (error) {
        showAlert(error.message, 'err');
      }).then(function () {
        if (btn) { btn.disabled = false; btn.textContent = '发送'; }
      });
    });

    // 📎 本地媒体：点按钮开文件选择，选好直接发（msg_type=7）；🖼 图库：打开浮层挑图
    var msgGalTarget = null;
    var msgGalRowsCache = [];

    function msgGalPopClose() {
      var pop = $('msgGalPop');
      if (pop) pop.hidden = true;
      msgGalTarget = null;
    }
    function msgGalItemHtml(row) {
      var mt = String(row.mediaType || 'image');
      var label = mt === 'image'
        ? (row.kind === 'morning' ? '早安' : row.kind === 'night' ? '晚安' : '通用')
        : (mt === 'video' ? '视频' : mt === 'audio' ? '语音' : '文件');
      return '<button type="button" class="msg-gal-item" data-gid="' + row.id + '" title="' + esc(String(row.name || ('#' + row.id))) + '">' +
        galThumbHtml(row) + '<span>' + esc(label) + '</span></button>';
    }
    async function msgGalPopOpen(btn, form) {
      var pop = $('msgGalPop');
      if (!pop) return;
      if (!pop.hidden && msgGalTarget && msgGalTarget.btn === btn) { msgGalPopClose(); return; }
      msgGalTarget = { btn: btn, form: form };
      pop.hidden = false;
      var grid = $('msgGalPopGrid');
      $('msgGalPopHint').textContent = '发给 ' + (form.getAttribute('data-title') || '');
      grid.innerHTML = '<div class="hint" style="padding:6px">图库加载中…</div>';
      try {
        var data = await api('/api/greeting/list');
        // 只挑已经缓存到磁盘的（链接型 QQ 附件过期就打不开了，发不出去）
        msgGalRowsCache = (data.images || []).filter(function (r) { return r.isLocal !== false; });
        grid.innerHTML = msgGalRowsCache.length
          ? msgGalRowsCache.map(msgGalItemHtml).join('')
          : '<div class="hint" style="padding:6px">图库还没有缓存在本地的媒体：先去「图库」页上传，或把链接型条目勾选后「缓存到磁盘」。</div>';
      } catch (error) {
        grid.innerHTML = '<div class="hint" style="padding:6px">图库加载失败：' + esc(error.message) + '</div>';
      }
      var rect = btn.getBoundingClientRect();
      pop.style.left = Math.max(8, Math.min(window.innerWidth - 338, rect.left - 60)) + 'px';
      pop.style.top = Math.max(8, rect.top - 308) + 'px';
    }
    function msgCardMediaKind(file) {
      var t = String((file && file.type) || '');
      if (t.indexOf('image/') === 0) return 'image';
      if (t.indexOf('video/') === 0) return 'video';
      if (t.indexOf('audio/') === 0) return 'audio';
      var name = String((file && file.name) || '').toLowerCase();
      if (/\.(png|jpe?g|gif|webp|bmp)$/.test(name)) return 'image';
      if (/\.(mp4|mov|m4v|webm|mkv)$/.test(name)) return 'video';
      if (/\.(mp3|wav|ogg|m4a|aac|flac)$/.test(name)) return 'audio';
      return 'file';
    }
    async function msgCardSendMedia(form, payload, label) {
      var scene = form.getAttribute('data-scene') || 'group';
      var openid = form.getAttribute('data-openid') || '';
      if (!openid) { showAlert('这条消息没有可用的发送目标（缺 OpenID）', 'err'); return; }
      payload.scene = scene;
      payload.openid = openid;
      try {
        await api('/send', { method: 'POST', body: JSON.stringify(payload) });
        showAlert('已发送' + (label || '') + '到' + (scene === 'c2c' ? '私聊' : '群聊'));
      } catch (error) {
        showAlert(error.message, 'err');
      }
    }

    $('messageCards').addEventListener('click', function (event) {
      var pick = event.target.closest && event.target.closest('.msg-send-pick');
      if (!pick) return;
      var form = pick.closest('.msg-send-form');
      if (!form || pick.disabled) return;
      var act = pick.getAttribute('data-act');
      if (act === 'file') {
        var fi = form.querySelector('.msg-send-file');
        if (fi) { fi.value = ''; fi.click(); }
        return;
      }
      if (act === 'gallery') { msgGalPopOpen(pick, form); }
    });

    // 每张卡片自己的「上一页 / 下一页」：只重画这张卡片（翻页调用 loadMsgConv）
    $('messageCards').addEventListener('click', function (event) {
      var btn = event.target.closest ? event.target.closest('[data-msg-page]') : null;
      if (!btn || btn.disabled) return;
      var card = btn.closest('.msg-card');
      if (!card) return;
      var key = card.getAttribute('data-msg-key') || '';
      var conv = msgConvList.filter(function (c) { return c.key === key; })[0];
      var st = msgConvState[key];
      if (!conv || !st || st.loading) return;
      var page = Math.max(0, (st.page || 0) + (btn.getAttribute('data-msg-page') === 'next' ? 1 : -1));
      if (page === st.page) return;
      loadMsgConv(conv, page);
    });

    $('messageCards').addEventListener('change', async function (event) {
      var fi = event.target;
      if (!fi || !fi.classList || !fi.classList.contains('msg-send-file')) return;
      var form = fi.closest('.msg-send-form');
      var file = fi.files && fi.files[0];
      if (!form || !file) return;
      if (file.size > MAX_MEDIA_MB * 1024 * 1024) {
        showAlert('文件 ' + (Math.round(file.size / 1024 / 1024 * 10) / 10) + 'MB，超过 ' + MAX_MEDIA_MB + 'MB 发不了（去「图库」上传后从图库选）', 'err');
        return;
      }
      var kind = msgCardMediaKind(file);
      try {
        var base64 = await readFileBase64(file);
        await msgCardSendMedia(form, { msg_type: 7, media_base64: base64, media_type: kind }, '（本地' + (kind === 'image' ? '图片' : kind === 'video' ? '视频' : kind === 'audio' ? '语音' : '文件') + ' ' + file.name + '）');
      } catch (error) {
        showAlert(error.message, 'err');
      }
      fi.value = '';
    });

    if ($('msgGalPopGrid')) {
      $('msgGalPopGrid').addEventListener('click', function (event) {
        var btn = event.target.closest && event.target.closest('.msg-gal-item');
        if (!btn || !msgGalTarget) return;
        var id = Number(btn.dataset.gid);
        var row = msgGalRowsCache.filter(function (r) { return Number(r.id) === id; })[0];
        var form = msgGalTarget.form;
        msgGalPopClose();
        if (!row || !form) return;
        msgCardSendMedia(form, {
          msg_type: 7,
          media_gallery_id: row.id,
          media_type: row.mediaType || 'image',
        }, '（图库 #' + row.id + ' ' + (row.mediaLabel || '图片') + '）');
      });
      $('msgGalPopClose').onclick = msgGalPopClose;
      document.addEventListener('click', function (event) {
        var pop = $('msgGalPop');
        if (!pop || pop.hidden) return;
        if (pop.contains(event.target)) return;
        if (event.target.closest && event.target.closest('.msg-send-pick')) return;
        msgGalPopClose();
      });
      document.addEventListener('keydown', function (event) { if (event.key === 'Escape') msgGalPopClose(); });
    }
  }

