'use strict';

  // ---- 消息 / 事件 / 日志检索 ----
  var recordPage = { message: 0, event: 0, log: 0, ai: 0 };
  var recordTotal = { message: 0, event: 0, log: 0, ai: 0 };

  function recordQuery(prefix, page) {
    var limit = Number($(prefix + 'PageSize').value) || 100;
    var params = new URLSearchParams();
    params.set('limit', String(limit));
    params.set('offset', String(page * limit));
    var keyword = $(prefix + 'Keyword').value.trim();
    if (keyword) params.set('keyword', keyword);
    var from = $(prefix + 'From').value;
    if (from) params.set('from', from.replace('T', ' '));
    var to = $(prefix + 'To').value;
    if (to) params.set('to', to.replace('T', ' '));
    return { params: params, limit: limit };
  }

  function resetRecord(prefix) {
    $(prefix + 'Keyword').value = '';
    $(prefix + 'From').value = '';
    $(prefix + 'To').value = '';
    var size = $(prefix + 'PageSize');
    if (size) size.value = prefix === 'log' ? '200' : '100';
    if (prefix === 'message') $('messageScene').value = '';
    if (prefix === 'event') $('eventType').value = '';
    if (prefix === 'log') $('logLevel').value = '';
    if (prefix === 'ai') { $('aiUser').value = ''; $('aiSource').value = ''; $('aiOk').value = ''; }
  }

  function pagerText(name, page, limit, total) {
    if (!total) return '共 0 条';
    var from = page * limit + 1;
    var to = Math.min(total, (page + 1) * limit);
    return '共 ' + total + ' 条，当前 ' + from + '–' + to + '（第 ' + (page + 1) + ' / ' + Math.max(1, Math.ceil(total / limit)) + ' 页）';
  }

  function updatePager(name, page, limit, total) {
    recordPage[name] = page;
    recordTotal[name] = total;
    $(name + 'Prev').disabled = page <= 0;
    $(name + 'Next').disabled = (page + 1) * limit >= total;
    $(name + 'Count').textContent = pagerText(name, page, limit, total);
  }

  function msgIsServer(m) { return String(m.eventType || '') === 'SERVER_RELAY'; }
  // ---- 卡片里的日期分隔：同一天只显示一次日期（参考 QQ），消息行只留时分秒 ----
  var MSG_WEEKDAYS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
  function msgDayOf(m) { return String(m.receivedAt || '').slice(0, 10); }
  function msgTimeOf(m) { return String(m.receivedAt || '').slice(11, 19); }
  function msgDayLabel(day) {
    var parts = String(day || '').split('-');
    if (parts.length !== 3) return day || '';
    var d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
    if (isNaN(d.getTime())) return day || '';
    var now = new Date();
    var label = d.getFullYear() === now.getFullYear()
      ? (Number(parts[1]) + '月' + Number(parts[2]) + '日')
      : (parts[0] + '年' + Number(parts[1]) + '月' + Number(parts[2]) + '日');
    var wd = MSG_WEEKDAYS[d.getDay()] || '';
    var today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    var diff = Math.round((today.getTime() - d.getTime()) / 86400000);
    if (diff === 0) return '今天 · ' + label + (wd ? ' ' + wd : '');
    if (diff === 1) return '昨天 · ' + label + (wd ? ' ' + wd : '');
    return label + (wd ? ' ' + wd : '');
  }

  // QQ 消息里内嵌的表情标签（如 <faceType=6,faceId="0",ext="eyJ0ZXh0IjoiIn0=">）：不是文字，显示成 [表情]
  // QQ 消息里内嵌的表情标签（如 <faceType=6,faceId="0",ext="eyJ0ZXh0IjoiIn0=">）：不是文字，
  // ext 是 base64 的 {"text":"表情描述"}（常见是空的），解出来有描述就显示 [表情:xxx]，否则 [表情]
  function msgFaceText(ext) {
    if (!ext) return '';
    try {
      var raw = atob(ext.replace(/-/g, '+').replace(/_/g, '/').replace(/=+$/, ''));
      var bytes = new Uint8Array(raw.length);
      for (var i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
      var payload = JSON.parse(new TextDecoder('utf-8').decode(bytes));
      return String(payload && payload.text ? payload.text : '').trim();
    } catch (e) { return ''; }
  }
  function msgFaceClean(text) {
    return String(text || '').replace(/<faceType=\d+[^>]*>/gi, function (tag) {
      var m = /ext="([^"]*)"/i.exec(tag);
      var desc = m ? msgFaceText(m[1]) : '';
      return desc ? '[表情:' + desc + ']' : '[表情]';
    });
  }
  /** 结构化卡片（小程序 / 分享卡片）：ark_data JSON → 标题 / 描述 / 链接 / 预览图。 */
  function msgArk(m) {
    if (!m.arkData) return null;
    if (typeof m.arkData === 'object') return m.arkData;
    try {
      var parsed = JSON.parse(m.arkData);
      return parsed && typeof parsed === 'object' ? parsed : null;
    } catch (e) { return null; }
  }
  function msgArkHtml(ark) {
    if (!ark) return '';
    var fields = ark.fields && typeof ark.fields === 'object' ? ark.fields : {};
    var title = String(fields.title || ark.prompt || '').slice(0, 120);
    var desc = String(fields.desc || '').slice(0, 200);
    var url = String(fields.jump_url || fields.url || fields.qqdocurl || '');
    var preview = String(fields.preview || fields.cover || fields.image || '');
    var source = String(fields.source || ark.ark_name || ark.ark_type || '卡片');
    var safeUrl = /^https?:\/\//i.test(url) ? url : '';
    var safePreview = /^https?:\/\//i.test(preview) ? preview : '';
    return '<div class="msg-ark">' +
      (safePreview
        ? '<a class="msg-att-img" href="' + esc(safeUrl || safePreview) + '" target="_blank" rel="noopener"><img src="' +
          esc(safePreview) + '" loading="lazy" alt="" referrerpolicy="no-referrer"></a>'
        : '') +
      '<div class="msg-ark-body"><span class="tag orange">' + esc(source) + '</span>' +
        (!safeUrl
          ? '<span class="hint">（官方卡片未带跳转链接）</span>'
          : '') +
      '</div>' +
      '<div class="msg-ark-title">' +
        (safeUrl
          ? '<a href="' + esc(safeUrl) + '" target="_blank" rel="noopener" title="点开卡片链接">' + esc(title || safeUrl) + ' ↗</a>'
          : esc(title || '卡片消息')) +
      '</div>' +
      (desc ? '<div class="msg-ark-desc">' + esc(desc) + '</div>' : '') +
      '</div>';
  }
  /** 消息附件（图片 / 视频 / 语音 / 文件）：后端存的是 JSON 字符串。 */
  function msgAttachments(m) {
    if (Array.isArray(m.attachments)) return m.attachments;
    try {
      var list = JSON.parse(m.attachments || '[]');
      return Array.isArray(list) ? list : [];
    } catch (e) { return []; }
  }
  function msgAttKind(a) {
    var type = String(a.contentType || '').toLowerCase();
    var name = String(a.filename || '').toLowerCase();
    if (type.startsWith('image/') || /\.(png|jpe?g|gif|webp|bmp|avif)$/.test(name)) return 'image';
    if (type.startsWith('video/') || /\.(mp4|mov|webm|mkv)$/.test(name)) return 'video';
    if (type === 'voice' || type.startsWith('audio/') || /\.(silk|mp3|wav|ogg|m4a)$/.test(name)) return 'voice';
    return 'file';
  }
  function msgAttSize(bytes) {
    var n = Number(bytes) || 0;
    if (n <= 0) return '';
    if (n < 1024) return n + 'B';
    if (n < 1024 * 1024) return (n / 1024).toFixed(1) + 'KB';
    return (n / 1024 / 1024).toFixed(1) + 'MB';
  }
  // 附件链接的预计过期时间：QQ 附件 rkey 解不出准确时间，按收到消息时间 + 2 小时估算（与后端一致）
  function msgAttExpiry(receivedAt) {
    var text = String(receivedAt || '').trim().replace(' ', 'T');
    var ms = Date.parse(text);
    if (!isFinite(ms)) return { text: '', expired: false };
    var at = new Date(ms + 120 * 60 * 1000);
    var mm = String(at.getMonth() + 1).padStart(2, '0');
    var dd = String(at.getDate()).padStart(2, '0');
    var hh = String(at.getHours()).padStart(2, '0');
    var mi = String(at.getMinutes()).padStart(2, '0');
    return { text: mm + '-' + dd + ' ' + hh + ':' + mi, expired: at.getTime() < Date.now() };
  }
  function msgAttExpiryHtml(receivedAt) {
    var exp = msgAttExpiry(receivedAt);
    if (!exp.text) return '';
    return '<span class="msg-att-exp' + (exp.expired ? ' expired' : '') + '" title="按 QQ 附件链接常见 2 小时有效期估算；过期后链接打不开，可在图库勾选「缓存到磁盘」">'
      + (exp.expired ? '链接已过期' : '有效期至 ' + esc(exp.text)) + '</span>';
  }
  function msgAttProxyUrl(mid, idx, mode) {
    return mediaSignUrl('/api/messages/attachment', { id: mid, index: idx, mode: mode });
  }

  /** 附件展示：图片出缩略图（加 no-referrer，QQ 的 CDN 见到 Referer 会 400 导致裂图），
   *  视频 / 语音 / 文件走本机代理：新窗口直接看（不再被 QQ 的 Content-Disposition 逼着下载成 download），
   *  旁边附「有效期至 …」和 ⬇ 下载（文件名带正确后缀）。 */
  function msgAttHtml(list, messageId, receivedAt) {
    if (!list || !list.length) return '';
    var mid = String(messageId || '');
    var exp = msgAttExpiryHtml(receivedAt);
    var parts = list.map(function (a, idx) {
      var kind = msgAttKind(a);
      var link = kind === 'voice' ? (a.voiceWav || a.url || '') : (a.url || a.voiceWav || '');
      var proxyView = mid ? msgAttProxyUrl(mid, idx, 'view') : link;
      var proxyDown = mid ? msgAttProxyUrl(mid, idx, 'download') : link;
      var viewAttrs = proxyView ? ' href="' + esc(proxyView) + '" target="_blank" rel="noopener noreferrer"' : '';
      var downAttrs = proxyDown ? ' href="' + esc(proxyDown) + '" target="_blank" rel="noopener noreferrer"' : '';
      if (kind === 'image' && (a.local || link)) {
        var src = a.local || link;
        return '<span class="msg-att-item"><a class="msg-att-img" href="' + esc(a.local || link) + '" target="_blank" rel="noopener noreferrer" title="点开看原图: ' + esc(a.filename || '图片') + '">' +
          '<img src="' + esc(src) + '" loading="lazy" referrerpolicy="no-referrer" alt="' + esc(a.filename || '图片') + '"></a>' +
          (downAttrs ? '<a class="msg-att-down" title="下载（文件名带后缀）"' + downAttrs + '>⬇</a>' : '') + exp + '</span>';
      }
      if (kind === 'video') {
        return '<span class="msg-att-item"><a class="msg-att"' + viewAttrs + ' title="新窗口打开播放（不会直接下载）">🎬 视频' + (a.filename ? ' · ' + esc(a.filename) : '') +
          (a.size ? ' <span class="hint">' + esc(msgAttSize(a.size)) + '</span>' : '') + '</a>' +
          (downAttrs ? '<a class="msg-att-down" title="下载（文件名带后缀）"' + downAttrs + '>⬇</a>' : '') + exp + '</span>';
      }
      if (kind === 'voice') {
        return '<span class="msg-att-item"><a class="msg-att"' + viewAttrs + '>🎤 语音' +
          (a.asr ? '：' + esc(String(a.asr).slice(0, 120)) : '') + '</a>' +
          (downAttrs ? '<a class="msg-att-down" title="下载"' + downAttrs + '>⬇</a>' : '') + exp + '</span>';
      }
      return '<span class="msg-att-item"><a class="msg-att"' + viewAttrs + '>📎 ' + esc(a.filename || '文件') +
        (a.size ? ' <span class="hint">' + esc(msgAttSize(a.size)) + '</span>' : '') + '</a>' +
        (downAttrs ? '<a class="msg-att-down" title="下载（文件名带后缀）"' + downAttrs + '>⬇</a>' : '') + exp + '</span>';
    }).join('');
    return '<div class="msg-att-row">' + parts + '</div>';
  }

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

  // ---- AI 对话记录：每次调用大模型都留档，点行看完整问答 ----
  var aiCache = [];

  function aiSourceLabel(source) {
    if (source === 'chat') return { text: '闲聊', cls: 'green' };
    if (source === 'ai') return { text: '/ai', cls: 'orange' };
    if (source === 'auto') return { text: '自动回复', cls: '' };
    if (source === 'soup') return { text: '海龟汤裁判', cls: 'green' };
    return { text: source || '—', cls: '' };
  }

  function fmtLatency(ms) {
    var value = Number(ms) || 0;
    if (value <= 0) return '—';
    return value < 1000 ? value + 'ms' : (value / 1000).toFixed(1) + 's';
  }

  async function loadAiLogs(page) {
    try {
      page = Math.max(0, page || 0);
      var query = recordQuery('ai', page);
      var user = $('aiUser').value.trim();
      if (user) query.params.set('user', user);
      var source = $('aiSource').value;
      if (source) query.params.set('source', source);
      var ok = $('aiOk').value;
      if (ok) query.params.set('ok', ok);
      var data = await api('/api/ai/logs?' + query.params.toString());
      aiCache = data.logs || [];
      $('aiBody').innerHTML = aiCache.map(function (row, index) {
        var tag = aiSourceLabel(row.source);
        var badge = row.ok
          ? '<span class="tag ' + tag.cls + '">' + esc(tag.text) + '</span>'
          : '<span class="tag red">失败</span>';
        var who = row.userName || (String(row.userOpenid || '').slice(0, 8) + '…');
        var answerText = row.ok ? row.answer : (row.error || '调用失败');
        return '<tr data-ai="' + index + '" style="cursor:pointer">' +
          '<td class="mono">' + esc(String(row.createdAt).slice(5, 19)) + '</td>' +
          '<td>' + esc(who) + '</td>' +
          '<td>' + badge + '</td>' +
          '<td class="mono">' + esc(row.model || '—') + '</td>' +
          '<td class="mono">' + esc(fmtLatency(row.latencyMs)) + '</td>' +
          '<td>' + esc(String(row.question || '').slice(0, 60)) + '</td>' +
          '<td>' + esc(String(answerText).slice(0, 90)) + '</td>' +
          '</tr>';
      }).join('') || '<tr><td colspan="7">还没有 AI 对话记录</td></tr>';
      $('aiDetail').innerHTML = '<div class="hint">点击任意一行查看完整问答（失败的行会显示错误原因）</div>';
      updatePager('ai', page, query.limit, data.total || 0);
    } catch (error) { showAlert(error.message, 'err'); }
  }

  function showAiDetail(index) {
    var row = aiCache[index];
    if (!row) return;
    var tag = aiSourceLabel(row.source);
    var who = row.userName || (String(row.userOpenid || '').slice(0, 8) + '…');
    var head = '<div class="hint">' + esc(String(row.createdAt)) + ' · ' + esc(who) +
      ' · ' + esc(tag.text) + ' · ' + esc(row.model || '—') +
      ' · ' + esc(fmtLatency(row.latencyMs)) +
      (row.scene ? ' · ' + esc(row.scene === 'group' ? '群聊' : '私聊') : '') + '</div>';
    var question = '<div class="detail-item" style="margin-top:8px;white-space:pre-wrap">' +
      '<b>问题</b><br>' + esc(row.question || '') + '</div>';
    var answer = '<div class="detail-item" style="margin-top:6px;white-space:pre-wrap' +
      (row.ok ? '' : ';color:var(--red)') + '">' +
      '<b>' + (row.ok ? 'AI 回复' : '错误') + '</b><br>' + esc(row.ok ? row.answer : (row.error || '调用失败')) + '</div>';
    $('aiDetail').innerHTML = head + question + answer;
  }

  async function loadEvents(page) {
    try {
      page = Math.max(0, page || 0);
      var query = recordQuery('event', page);
      var type = $('eventType').value;
      if (type) query.params.set('type', type);
      var data = await api('/api/events?' + query.params.toString());
      $('eventBody').innerHTML = data.events.map(function (e) {
        return '<tr><td class="mono">' + esc(String(e.receivedAt).slice(0, 19)) + '</td><td class="mono">' +
          esc(e.eventType) + '</td><td>' + esc(e.scene || '—') + '</td><td>' + esc(e.summary) + '</td></tr>';
      }).join('') || '<tr><td colspan="4">没有符合条件的事件</td></tr>';
      updatePager('event', page, query.limit, data.total || 0);
    } catch (error) { showAlert(error.message, 'err'); }
  }

  async function loadEventTypes() {
    try {
      var data = await api('/api/events?limit=500');
      var seen = {};
      (data.events || []).forEach(function (e) { if (e.eventType) seen[e.eventType] = true; });
      var select = $('eventType');
      var current = select.value;
      select.innerHTML = '<option value="">全部类型</option>' + Object.keys(seen).sort().map(function (type) {
        return '<option value="' + esc(type) + '">' + esc(type) + '</option>';
      }).join('');
      select.value = seen[current] ? current : '';
    } catch (error) { /* 类型下拉失败不影响主表 */ }
  }

  // ---- 群友档案 ----
  var memberCache = [];
  // 全库群友状态（不受筛选影响）：{ total, active, left, kicked, c2cOnly }
  var memberStats = { total: 0, active: 0, left: 0, kicked: 0, c2cOnly: 0 };
  // 勾选用于批量踢出：key = openid|scene → { openid, scene, name }
  var memberPicked = {};
  // 当前有效禁言：openid → 禁言记录（loadMutes 刷新，列表/详情标「禁言中」用）
  var memberMuteCache = {};
  var memberDrawerKey = '';
  // 群目录（筛选下拉共用）：[{ groupOpenid, name, displayName, memberCount, messageCount, lastSeen }]
  var groupCache = [];
  var groupNamesTried = false;

  async function fetchGroups() {
    if (groupCache.length) return groupCache;
    try {
      var data = await api('/api/groups');
      groupCache = data.groups || [];
    } catch (error) { groupCache = []; }
    return groupCache;
  }
  function groupLabel(g) {
    return g.displayName || g.name || ('群 ' + String(g.groupOpenid || '').slice(-6));
  }
  /** 把群列表灌进筛选下拉：全部 / 只看私聊 / 只看已退群 / 每个群。 */
  async function fillGroupSelect(select, firstLabel, keepValue, onChange) {
    if (!select) return;
    var list = await fetchGroups();
    var keep = keepValue === undefined ? select.value : keepValue;
    select.innerHTML = '<option value="">' + esc(firstLabel) + '</option>' +
      '<option value="c2c">只看私聊</option>' +
      '<option value="left">只看已退群</option>' +
      '<option value="all">全部（含已退群）</option>' +
      list.map(function (g) {
        var label = groupLabel(g) + '（' + (g.memberCount || 0) + ' 人';
        if (g.leftCount) label += '，已退 ' + g.leftCount;
        return '<option value="group:' + esc(g.groupOpenid) + '" title="' + esc('建档 ' + (g.knownCount || 0) + ' 人') + '">' +
          esc(label + '）') + '</option>';
      }).join('');
    select.value = keep || '';
    if (onChange) select.onchange = onChange;
    // 群名还没拿到时（刚部署 / 换了群），自动找官方接口补一次，拿不到就继续用尾号
    if (!groupNamesTried && list.some(function (g) { return !g.name; })) {
      groupNamesTried = true;
      try {
        await api('/api/groups/refresh', { method: 'POST', body: '{}' });
        groupCache = [];
        await fetchGroups();
        if (list.length) await fillGroupSelect(select, firstLabel, keep, onChange);
      } catch (error) { /* 群名拿不到不影响用尾号筛选 */ }
    }
  }
  /** 筛选下拉的取值转成接口参数：group:<openid> / c2c / 空。 */
  function scopeParams(scope) {
    if (!scope) return {};
    if (scope === 'c2c') return { scene: 'c2c' };
    if (scope === 'left') return { status: 'left' };
    if (scope === 'all') return { status: 'all' };
    if (scope.indexOf('group:') === 0) return { group: scope.slice(6) };
    return {};
  }
  function scopeGroup(scope) {
    var params = scopeParams(scope || '');
    return params.group || '';
  }

  function parseTags(json) {
    try {
      var parsed = JSON.parse(json || '[]');
      return Array.isArray(parsed) ? parsed.map(String) : [];
    } catch (error) { return []; }
  }
  function avatarClass(name) {
    var code = String(name || '?').charCodeAt(0) || 0;
    return ['', 'b', 'p', 'o'][code % 4];
  }
  function avatarHtml(name, big) {
    var initial = Array.from(String(name || '?'))[0] || '?';
    return '<div class="avatar ' + avatarClass(name) + (big ? ' big' : '') + '">' + esc(initial) + '</div>';
  }
  function memberLevel(exp) {
    var level = Math.max(1, Math.floor(Math.sqrt(Math.max(0, exp) / 10)) + 1);
    var names = ['潜水', '萌新', '常客', '活跃', '话痨', '元老', '传说'];
    return { level: level, name: names[Math.min(names.length - 1, Math.floor(level / 2))] };
  }
  function shortTime(value) {
    return String(value || '').slice(0, 19).replace('T', ' ');
  }
  function filteredMembers() {
    var q = $('memberSearch').value.trim().toLowerCase();
    var favOnly = $('memberFavOnly').checked;
    var boundOnly = $('memberBoundOnly').checked;
    return memberCache.filter(function (m) {
      if (favOnly && !m.favorite) return false;
      if (boundOnly && !m.bindingCount) return false;
      if (!q) return true;
      return [m.name, m.groupName, m.c2cName, m.note, m.qqUin, m.openid, parseTags(m.tagsJson).join(' '), String(m.groupNames || ''), String(m.groupCards || '')]
        .some(function (field) { return String(field).toLowerCase().indexOf(q) >= 0; });
    });
  }
  function renderMemberStats() {
    var total = memberCache.length;
    var messages = 0, points = 0, bindings = 0, fav = 0;
    memberCache.forEach(function (m) {
      messages += Number(m.messageCount) || 0;
      points += Number(m.points) || 0;
      bindings += Number(m.bindingCount) || 0;
      if (m.favorite) fav += 1;
    });
    // 「在群 / 已退群」用全库口径，切到「只看已退群」也不会变成 0 / 2
    $('mStatTotal').textContent = String(total);
    $('mStatLeft').textContent = (memberStats.active || 0) + ' / ' + (memberStats.left || 0);
    var hints = [];
    if (memberStats.total) hints.push('全库 ' + memberStats.total + ' 位');
    if (memberStats.left) hints.push('已退群 ' + memberStats.left + ' 位不删档' + (memberStats.kicked ? '（含被踢 ' + memberStats.kicked + ' 位）' : ''));
    if (memberStats.c2cOnly) hints.push('只在私聊 ' + memberStats.c2cOnly + ' 位');
    $('mStatTotalHint').textContent = hints.length ? hints.join(' · ') : '当前筛选的群友';
    $('mStatGroups').textContent = String(groupCache.length) + (memberCache.some(function (m) { return m.c2cName; }) ? ' + 私聊' : '');
    $('mStatMessages').textContent = String(messages);
    $('mStatPoints').textContent = String(points);
    $('mStatBindings').textContent = String(bindings);
    $('mStatFav').textContent = String(fav);
  }
  function memberPickKey(openid, scene) { return String(openid) + '|' + String(scene || 'group'); }
  function memberPickedList() {
    return Object.keys(memberPicked).map(function (key) { return memberPicked[key]; });
  }
  function renderMemberBatchBar() {
    var picked = memberPickedList();
    if ($('memberPickCount')) $('memberPickCount').textContent = String(picked.length);
    if ($('memberKickBtn')) $('memberKickBtn').disabled = picked.length === 0;
  }
  function memberRowStatus(m) {
    var active = Number(m.activeGroups) || 0;
    var kicked = Number(m.kickedGroups) || 0;
    if (active > 0) {
      return '<span class="tag green">在群</span>' + (kicked ? '<span class="tag red" title="有被踢出去的群（档案保留）">被踢 ' + kicked + '</span>' : '');
    }
    if (Number(m.groupCount) === 0) return '<span class="tag">私聊</span>';
    if (kicked > 0) return '<span class="tag red" title="被管理员 / 机器人踢出去（档案保留）">已被踢出</span>';
    return '<span class="tag ghost" title="自己退群（档案保留）">已退出</span>';
  }
  /** Q群导入的占位 OpenID（qun:QQ号）：还没和真实 OpenID 对上，档案里单独标「无 OpenID」。 */
  function memberIsPlaceholderOpenid(openid) {
    return /^qun:/i.test(String(openid || ''));
  }
  /** 群友的提醒标签：无 OpenID / 无 QQ 号 / 已退群 / 禁言中（列表行与详情抽屉共用）。 */
  function memberFlagTags(m, muteRow) {
    var out = [];
    if (!m) return '';
    if (memberIsPlaceholderOpenid(m.openid)) {
      out.push('<span class="tag orange" title="只从 Q群 导入了名单，还没和真实 OpenID 对上（qun:QQ号 占位）">无 OpenID</span>');
    }
    if (!m.qqUin) {
      out.push('<span class="tag" title="没有记录 QQ 号（点「从 Q群 导入」可以补上）">无 QQ 号</span>');
    }
    var active = Number(m.activeGroups) || 0;
    var groupCount = Number(m.groupCount) || 0;
    var kicked = Number(m.kickedGroups) || 0;
    if (groupCount > 0 && active === 0) {
      out.push(kicked > 0
        ? '<span class="tag red" title="被管理员 / 机器人踢出去的（档案与历史发言保留）">已被踢出</span>'
        : '<span class="tag ghost" title="自己退群的（档案与历史发言保留）">已退出</span>');
    }
    if (muteRow) {
      out.push('<span class="tag orange" title="禁言中' +
        (muteRow.expireAt ? ' · 至 ' + esc(String(muteRow.expireAt).slice(5, 16)) + '（剩余 ' + esc(muteRemaining(muteRow.expireAt)) + '）' : '') +
        (muteRow.reason ? ' · ' + esc(muteRow.reason) : '') + '">禁言中</span>');
    }
    return out.join(' ');
  }
  function memberPickAllVisible(checked) {
    filteredMembers().forEach(function (m) {
      var key = memberPickKey(m.openid, m.scene);
      if (checked) memberPicked[key] = { openid: m.openid, scene: m.scene, name: m.groupName || m.c2cName || m.name || '' };
      else delete memberPicked[key];
    });
    renderMemberTable();
  }
  // 群友表分块渲染：后端仍返回全量（limit=all），前端先渲染 200 行，滚到底 / 点按钮再追加，
  // 避免 1000+ 行一次性 innerHTML + 绑事件（筛选、全选、批量踢出语义不变）。
  var MEMBER_PAGE_SIZE = 200;
  var memberRenderRows = [];
  var memberRenderShown = 0;
  var memberMoreObserver = null;

  function memberRowHtml(m) {
    var lv = memberLevel(Number(m.exp) || 0);
    var tags = parseTags(m.tagsJson).slice(0, 3);
    var primary = m.groupName || m.c2cName || m.name || '某位群友';
    var alt = (m.groupName && m.c2cName && m.c2cName !== m.groupName)
      ? (m.scene === 'c2c' ? '群名片 ' + m.groupName : 'QQ名字 ' + m.c2cName) : '';
    var groupIds = String(m.groupIds || '').split('|').filter(Boolean);
    var groupItems = String(m.groupList || '').split('|').filter(Boolean).map(function (item) {
      return { flag: item.charAt(0), name: item.slice(1) };
    });
    if (!groupItems.length) {
      groupItems = String(m.groupNames || '').split('|').filter(Boolean).map(function (name) { return { flag: '+', name: name }; });
    }
    var chips = groupItems.slice(0, 2).map(function (g) {
      var cls = g.flag === '+' ? 'green' : (g.flag === 'x' ? 'red' : 'ghost');
      var suffix = g.flag === '+' ? '' : (g.flag === 'x' ? ' · 已被踢出（档案保留）' : ' · 已退出（档案保留）');
      return '<span class="tag ' + cls + '" title="' + esc(g.name + suffix) + '">' + esc(g.name) + '</span>';
    }).join('');
    if (groupItems.length > 2) {
      chips += '<span class="tag" title="' + esc(groupItems.map(function (g) {
        return g.name + (g.flag === '+' ? '' : (g.flag === 'x' ? '（已被踢出）' : '（已退出）'));
      }).join(' / ')) + '">+' + (groupItems.length - 2) + '</span>';
    }
    var key = memberPickKey(m.openid, m.scene);
    var picked = !!memberPicked[key];
    return '<tr data-openid="' + esc(m.openid) + '" data-scene="' + esc(m.scene) + '" data-group="' + esc(groupIds[0] || '') + '"' + (picked ? ' class="picked"' : '') + '>' +
      '<td class="pick-cell"><input type="checkbox" class="member-pick" data-pick-openid="' + esc(m.openid) + '" data-pick-scene="' + esc(m.scene) + '" data-pick-name="' + esc(primary) + '"' + (picked ? ' checked' : '') + '></td>' +
      '<td><div class="member-who">' + avatarHtml(primary) + '<div><b>' + esc(primary) + '</b>' +
        memberFlagTags(m, memberMuteCache[m.openid]) + ' ' +
        (alt ? ' <span class="tag" title="同一人的另一个名字">' + esc(alt) + '</span>' : '') +
        (m.nameChanges ? ' <span class="tag" title="点开看改名记录">改名×' + m.nameChanges + '</span>' : '') +
        '<div class="member-note">' + (m.qqUin ? 'QQ ' + esc(m.qqUin) + ' · ' : '') + (m.note ? esc(m.note) : 'Lv.' + lv.level + ' ' + lv.name) +
          (tags.length ? ' ' + tags.map(function (t) { return '<span class="tag">' + esc(t) + '</span>'; }).join(' ') : '') + '</div>' +
        '</div></div></td>' +
      '<td>' + memberRowStatus(m) + ' ' + chips + (m.c2cName ? ' <span class="tag orange" title="私聊过">私聊</span>' : '') + '</td>' +
      '<td class="mono">' + (m.messageCount || 0) + '</td>' +
      '<td class="mono">' + (m.points || 0) + '</td>' +
      '<td class="mono">Lv.' + lv.level + '</td>' +
      '<td class="mono">' + (m.commandCount || 0) + '</td>' +
      '<td>' + (m.bindingCount ? '<span class="tag green">×' + m.bindingCount + '</span>' : '<span class="tag">—</span>') + '</td>' +
      '<td class="mono" style="font-size:11px">' + esc(shortTime(m.lastSpeakAt || m.lastSeen).slice(5, 16)) + '</td>' +
      '<td class="mono" style="font-size:11px">' + esc(shortTime(m.lastSeen).slice(5, 16)) + '</td>' +
      '<td><button class="star' + (m.favorite ? ' on' : '') + '" data-star="' + esc(m.openid) + '" data-star-scene="' + esc(m.scene) + '" title="切换收藏">' + (m.favorite ? '★' : '☆') + '</button></td></tr>';
  }

  function updateMemberHintText() {
    var total = memberRenderRows.length;
    var more = memberRenderShown < total;
    $('memberHint').textContent = '已显示 ' + memberRenderShown + ' / ' + total + ' 位（共 ' + memberCache.length + ' 位）' +
      (more ? ' · 滚动到底自动加载' : '') +
      ' · 点击任意一行看完整档案（ID / 每项资料变更历史）· 勾选左侧可批量踢出';
  }

  function memberSyncPickAll() {
    var pickAll = $('memberPickAll');
    if (!pickAll) return;
    pickAll.checked = memberRenderRows.length > 0 && memberRenderRows.every(function (x) {
      return !!memberPicked[memberPickKey(x.openid, x.scene)];
    });
    pickAll.onchange = function () { memberPickAllVisible(pickAll.checked); };
  }

  function bindMemberRows(scope) {
    scope.querySelectorAll('tr[data-openid]').forEach(function (tr) {
      tr.onclick = function (event) {
        if (event.target.closest('[data-star]') || event.target.closest('.pick-cell')) return;
        openMemberDetail(tr.dataset.openid, tr.dataset.scene, tr.dataset.group || '');
      };
    });
    scope.querySelectorAll('[data-star]').forEach(function (btn) {
      btn.onclick = function (event) {
        event.stopPropagation();
        toggleMemberStar(btn.dataset.star, btn.dataset.starScene);
      };
    });
    scope.querySelectorAll('.member-pick').forEach(function (box) {
      box.onchange = function (event) {
        event.stopPropagation();
        var key = memberPickKey(box.dataset.pickOpenid, box.dataset.pickScene);
        if (box.checked) memberPicked[key] = { openid: box.dataset.pickOpenid, scene: box.dataset.pickScene, name: box.dataset.pickName || '' };
        else delete memberPicked[key];
        var tr = box.closest('tr');
        if (tr) tr.classList.toggle('picked', box.checked);
        renderMemberBatchBar();
        memberSyncPickAll();
      };
    });
  }

  function appendMemberChunk() {
    var tbody = $('memberBody');
    if (!tbody) return;
    if (memberRenderShown >= memberRenderRows.length) {
      updateMemberHintText();
      return;
    }
    if (memberMoreObserver) { memberMoreObserver.disconnect(); memberMoreObserver = null; }
    var oldMore = tbody.querySelector('.member-more-row');
    if (oldMore) oldMore.remove();
    var start = memberRenderShown;
    var end = Math.min(memberRenderRows.length, start + MEMBER_PAGE_SIZE);
    var slice = memberRenderRows.slice(start, end);
    memberRenderShown = end;
    var remain = memberRenderRows.length - memberRenderShown;
    var html = slice.map(memberRowHtml).join('');
    if (remain > 0) {
      html += '<tr class="member-more-row"><td colspan="11">' +
        '<button class="btn sm" id="memberMoreBtn">继续加载（还有 ' + remain + ' 位）</button>' +
        '<span class="hint" style="margin-left:8px">继续向下滚动也会自动加载</span></td></tr>';
    }
    tbody.insertAdjacentHTML('beforeend', html);
    bindMemberRows(tbody);
    updateMemberHintText();
    var moreRow = tbody.querySelector('.member-more-row');
    if (moreRow) {
      var btn = $('memberMoreBtn');
      if (btn) btn.onclick = function () { appendMemberChunk(); };
      if (typeof IntersectionObserver === 'function') {
        memberMoreObserver = new IntersectionObserver(function (entries) {
          if (entries.some(function (entry) { return entry.isIntersecting; })) appendMemberChunk();
        }, { rootMargin: '200px 0px' });
        memberMoreObserver.observe(moreRow);
      }
    }
  }

  function renderMemberTable() {
    var rows = filteredMembers();
    memberRenderRows = rows;
    memberRenderShown = 0;
    if (memberMoreObserver) { memberMoreObserver.disconnect(); memberMoreObserver = null; }
    var tbody = $('memberBody');
    if (!tbody) return;
    tbody.innerHTML = '';
    if (!rows.length) {
      tbody.innerHTML = '<tr><td colspan="11">没有符合条件的群友</td></tr>';
      updateMemberHintText();
      memberSyncPickAll();
      renderMemberBatchBar();
      return;
    }
    appendMemberChunk();
    memberSyncPickAll();
    renderMemberBatchBar();
  }
  function rarityBadge(rarity) {
    var r = String(rarity || 'N');
    return '<span class="rarity-badge rarity-' + esc(r) + '">' + esc(r) + '</span>';
  }

  var gachaMemberCache = [];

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

  // ---- 运势面板：概览 / 等级分布 / 今日运势榜 / 群友查询 / 语料库 ----
  var FT_LEVEL_CLASS = { 大吉: 'green', 中吉: 'green', 小吉: 'orange', 平: '', 小凶: 'orange', 大凶: 'red' };

  function ftLevelClass(name) {
    return FT_LEVEL_CLASS[name] || '';
  }

  async function loadFortune() {
    try {
      var data = await api('/api/fortune/overview');
      var stats = data.stats || {};
      var library = data.library || {};
      $('ftDateHint').textContent = '东八区 ' + (data.date || '');
      $('ftStatMembers').textContent = String(stats.members ?? 0);
      $('ftStatAvg').textContent = String(stats.avgScore ?? 0);
      $('ftStatBest').textContent = stats.best ? (stats.best.name + ' · ' + stats.best.score + ' 分') : '—';
      $('ftStatBestHint').textContent = stats.best ? ('等级 ' + stats.best.level) : '档案为空';
      $('ftStatWorst').textContent = stats.worst ? (stats.worst.name + ' · ' + stats.worst.score + ' 分') : '—';
      $('ftStatWorstHint').textContent = stats.worst ? ('等级 ' + stats.worst.level) : '档案为空';
      $('ftStatGood').textContent = String(stats.goodCount ?? 0);
      $('ftStatGood').title = '占比 ' + (stats.goodPercent ?? 0) + '%';
      $('ftStatGood').parentNode.querySelector('.hint').textContent = '占比 ' + (stats.goodPercent ?? 0) + '%';
      $('ftStatLibrary').textContent = String(library.total ?? 0);

      renderFortuneLevels(data.levels || []);
      var levelHint = '今日签文：观音灵签 ' + (stats.guanyinCount ?? 0) + ' 人 · 每日三签 ' + (stats.dailySignCount ?? 0) + ' 人';
      if ((data.colors || []).length) {
        levelHint += ' · 今日最多人抽到的幸运色：' + data.colors.map(function (c) { return c.color + '（' + c.count + ' 人）'; }).join('、');
      }
      $('ftLevelHint').textContent = levelHint;
      renderFortuneLibrary(library, data.sources || []);
      await loadFortuneBoard();
    } catch (error) { showAlert(error.message, 'err'); }
  }

  function renderFortuneLevels(levels) {
    $('ftLevelBody').innerHTML = levels.map(function (row) {
      var pct = Math.max(0, Math.min(100, Number(row.percent) || 0));
      return '<tr><td><span class="tag ' + ftLevelClass(row.name) + '">' + esc(row.name) + '</span></td>' +
        '<td class="mono">' + esc(row.min + ' ~ ' + row.max) + '</td>' +
        '<td>' + esc(String(row.count)) + '</td>' +
        '<td style="min-width:130px">' + esc(String(row.percent)) + '%' +
        '<div class="gwar-progress" style="margin-top:4px"><i style="width:' + pct + '%"></i></div></td>' +
        '<td>' + esc(row.comment || '') + '</td></tr>';
    }).join('') || '<tr><td colspan="5">还没有群友档案</td></tr>';
  }

  function renderFortuneLibrary(library, sources) {
    var chips = [
      ['今日一句（金句）', library.sayings],
      ['观音灵签', library.guanyinSigns],
      ['每日三签', library.dailySigns],
      ['分项运势文案', library.dailyCatTexts],
      ['黄历宜词', library.almanacYi],
      ['黄历忌词', library.almanacJi],
      ['现代宜', library.modernYi],
      ['现代忌', library.modernJi],
      ['今日建议', library.advices],
      ['幸运颜色', library.colors],
      ['幸运方位', library.directions],
      ['幸运物', library.items],
      ['黄金时段', library.hours],
      ['等级点评', library.levels]
    ].map(function (pair) {
      return '<span class="tag" style="margin:2px 4px 2px 0">' + esc(pair[0]) + ' ' + esc(String(pair[1] ?? 0)) + '</span>';
    }).join('');
    var rows = (sources || []).map(function (s) {
      return '<tr><td>' + esc(s.name) + '</td><td>' + esc(s.license || '') + '</td><td>' + esc(s.usage || '') + '</td></tr>';
    }).join('');
    $('ftLibraryCard').innerHTML =
      '<div><b>共 ' + esc(String(library.total ?? 0)) + ' 条</b>（全部来自开源项目，运行时不联网）</div>' +
      '<div style="margin-top:6px">' + chips + '</div>' +
      (rows ? '<div class="table-wrap" style="margin-top:10px"><table class="member-table">' +
        '<thead><tr><th>开源项目</th><th>许可</th><th>用在哪</th></tr></thead><tbody>' + rows + '</tbody></table></div>' : '');
  }

  async function loadFortuneBoard() {
    try {
      var params = new URLSearchParams();
      params.set('limit', $('ftBoardLimit').value);
      var keyword = $('ftBoardKeyword').value.trim();
      if (keyword) params.set('q', keyword);
      var data = await api('/api/fortune/board?' + params.toString());
      var rows = data.rows || [];
      $('ftBoardHint').textContent = '匹配 ' + (data.total ?? 0) + ' 人（档案共 ' + (data.overall ?? 0) + ' 人），展示前 ' + rows.length + ' 名';
      $('ftBoardBody').innerHTML = rows.map(function (row) {
        return '<tr data-ft-openid="' + esc(row.openid) + '"><td>' + row.rank + '</td><td>' + esc(row.name) + '</td><td>' +
          esc(String(row.score)) + '</td><td><span class="tag ' + ftLevelClass(row.level) + '">' + esc(row.level) + '</span></td><td>' +
          esc(row.signLabel + ' · ' + row.signTitle + ' · ' + row.signGrade) + '</td><td>' + esc(row.color || '—') +
          '</td><td>' + esc(String(row.number ?? '—')) + '</td></tr>';
      }).join('') || '<tr><td colspan="7">没有匹配的群友</td></tr>';
    } catch (error) { showAlert(error.message, 'err'); }
  }

  async function loadFortuneMember(openid, fallbackName) {
    try {
      var data = await api('/api/fortune/member?openid=' + encodeURIComponent(openid));
      if (!data.name || data.name === '群友') data.name = fallbackName || data.name || '群友';
      renderFortuneMember(data);
    } catch (error) { showAlert(error.message, 'err'); }
  }

  function renderFortuneMember(data) {
    var f = data.fortune || {};
    var sign = f.sign || {};
    var lucky = f.lucky || {};
    var saying = f.saying || {};
    var cats = f.cats || [];
    var pct = Math.max(0, Math.min(100, Number(f.score) || 0));
    var html = '<div class="btn-row" style="justify-content:space-between;align-items:flex-start">' +
      '<div><b style="font-size:16px">' + esc(data.name || '群友') + '</b> ' +
      '<span class="tag ' + ftLevelClass(f.level) + '">' + esc(f.level || '') + '</span> ' +
      '<span class="mono">' + esc(String(f.score ?? '—')) + ' / 100</span></div>' +
      '<span class="hint">' + esc(data.date || '') + '</span></div>' +
      '<div class="gwar-progress" style="margin-top:8px"><i style="width:' + pct + '%"></i></div>' +
      '<div style="margin-top:8px">' + esc(f.levelComment || '') + '</div>';

    html += '<h3 style="margin-top:14px">📜 今日签文 · ' + esc(sign.label || '') + ' · ' + esc(sign.title || '') + ' · ' + esc(sign.grade || '') + '</h3>' +
      '<blockquote style="margin:6px 0;padding:6px 12px;border-left:2px solid var(--accent);background:var(--surface-2)">' + esc(sign.poem || '') + '</blockquote>' +
      '<div><b>签意</b>：' + esc(sign.gist || '') + '</div>' +
      (sign.tip ? '<div><b>提醒</b>：' + esc(sign.tip) + '</div>' : '');

    html += '<h3 style="margin-top:14px">✅ 今日宜 / ⛔ 今日忌</h3>' +
      '<div><b>宜</b>：' + esc((f.yi || []).join('、')) + '</div>' +
      '<div><b>忌</b>：' + esc((f.ji || []).join('、')) + '</div>';

    html += '<h3 style="margin-top:14px">🔮 分项运势</h3>';
    cats.forEach(function (cat) {
      html += '<div style="margin-top:4px"><span class="tag">' + esc(cat.name) + ' ' + esc(String(cat.score)) + '/5</span> ' + esc(cat.text || '') + '</div>';
    });

    html += '<h3 style="margin-top:14px">🍀 幸运锦囊</h3>' +
      '<div>幸运数字：<b>' + esc(String(lucky.number ?? '—')) + '</b> · 幸运颜色：<b>' + esc(lucky.color || '—') + '</b> · 幸运方位：<b>' +
      esc(lucky.direction || '—') + '</b> · 黄金时段：<b>' + esc(lucky.hour || '—') + '</b></div>' +
      '<div style="margin-top:4px">幸运物：<b>' + esc(lucky.item || '—') + '</b>' +
      (lucky.place ? ' · 幸运地点：<b>' + esc(lucky.place) + '</b>' : '') +
      ' · 幸运行动：' + esc(lucky.action || '—') + '</div>';

    html += '<h3 style="margin-top:14px">✨ 今日一句</h3>' +
      '<blockquote style="margin:6px 0;padding:6px 12px;border-left:2px solid var(--accent);background:var(--surface-2)">' +
      esc(saying.text || '') + (saying.source ? '<div class="hint">—— ' + esc(saying.source) + '</div>' : '') + '</blockquote>';

    if (f.advice) html += '<div><b>💡 今日建议</b>：' + esc(f.advice) + '</div>';
    $('ftLookupCard').innerHTML = html;
  }

  async function loadGachaMembers() {
    if (gachaMemberCache.length) return;
    try {
      var data = await api('/api/members?limit=500&sort=messages');
      var seen = {};
      gachaMemberCache = (data.members || []).filter(function (m) {
        var name = String(m.name || '').trim();
        if (!name || seen[name]) return false;
        seen[name] = true;
        return true;
      });
      $('gachaMemberList').innerHTML = gachaMemberCache.map(function (m) {
        return '<option value="' + esc(m.name) + '"></option>';
      }).join('');
    } catch (error) { /* 下拉数据失败不影响图鉴主流程 */ }
  }

  async function loadGacha() {
    try {
      var user = $('gachaMember').value.trim();
      await loadGachaMembers();
      var result = await Promise.all([
        api('/api/gacha/stats'),
        api('/api/gacha/cards' + (user ? '?user=' + encodeURIComponent(user) : '')),
      ]);
      var stats = result[0].stats || {};
      var cards = result[1].cards || [];
      var scope = user ? (result[1].stats || {}) : null;
      var owned = {};
      ((scope ? scope.byCard : stats.byCard) || []).forEach(function (item) { owned[item.cardId] = item.count; });
      var total = Number((scope ? scope.total : stats.total) || 0);
      var ssrCount = Number(((scope ? scope.byRarity : stats.byRarity) || {}).SSR || 0);
      $('gStatTotal').textContent = stats.total || 0;
      $('gStatUsers').textContent = stats.users || 0;
      $('gStatSsr').textContent = Number((stats.byRarity || {}).SSR || 0);
      $('gStatRate').textContent = stats.total ? (Number((stats.byRarity || {}).SSR || 0) / stats.total * 100).toFixed(1) + '%' : '—';
      $('gStatOwned').textContent = Object.keys(owned).length + '/' + cards.length;
      $('gachaMemberSummary').textContent = scope
        ? '正在看「' + user + '」的图鉴 · 累计 ' + total + ' 抽 · SSR ' + ssrCount + ' 张 · 已收集 ' + Object.keys(owned).length + '/' + cards.length
        : '正在看全站图鉴 · 卡池 ' + cards.length + ' 张';
      $('gachaCards').innerHTML = cards.map(function (card) {
        var count = Number(owned[card.id] || 0);
        return '<div class="gacha-card' + (count ? '' : ' locked') + '">' +
          (count ? '<span class="cnt">×' + count + '</span>' : '') +
          '<img src="/cards/' + encodeURIComponent(card.id) + '.png" alt="' + esc(card.name) + '">' +
          '<b>' + esc(card.name) + '</b>' + rarityBadge(card.rarity) + '</div>';
      }).join('') || '<div class="hint">卡池为空</div>';
      await loadGachaLogs();
    } catch (error) { showAlert(error.message, 'err'); }
  }

  async function loadGachaLogs() {
    try {
      var params = new URLSearchParams();
      params.set('limit', $('gachaLimit').value);
      var rarity = $('gachaRarity').value;
      if (rarity) params.set('rarity', rarity);
      var user = $('gachaUser').value.trim();
      if (user) params.set('user', user);
      var data = await api('/api/gacha/logs?' + params.toString());
      $('gachaBody').innerHTML = (data.logs || []).map(function (log) {
        return '<tr>' +
          '<td><img class="gacha-thumb" src="/cards/' + encodeURIComponent(log.cardId) + '.png" alt=""></td>' +
          '<td>' + esc(log.cardName) + '</td>' +
          '<td>' + rarityBadge(log.rarity) + '</td>' +
          '<td>' + esc(log.name || '未知群友') + '</td>' +
          '<td>' + esc(log.scene) + '</td>' +
          '<td class="mono">' + esc(log.createdAt) + '</td></tr>';
      }).join('') || '<tr><td colspan="6">还没有抽卡记录，去群里发 /抽卡 试试</td></tr>';
    } catch (error) { showAlert(error.message, 'err'); }
  }

  async function loadMembers() {
    try {
      var params = new URLSearchParams();
      // 不限 500：档案总数与列表都按全库（或当前筛选下的全部）显示
      params.set('limit', 'all');
      params.set('sort', $('memberSort').value);
      var scope = scopeParams($('memberScope').value);
      if (scope.scene) params.set('scene', scope.scene);
      if (scope.group) params.set('group', scope.group);
      if (scope.status) params.set('status', scope.status);
      var results = await Promise.all([
        api('/api/members?' + params.toString()),
        api('/api/members/stats').catch(function () { return null; }),
      ]);
      var data = results[0];
      if (results[1] && results[1].stats) memberStats = results[1].stats;
      memberCache = data.members;
      await fillGroupSelect($('memberScope'), '全部群聊与私聊', $('memberScope').value, function () { loadMembers(); });
      await ensureKickGroups();
      var scopeVal = $('memberScope').value;
      if (scopeVal.indexOf('group:') === 0 && $('kickGroup')) $('kickGroup').value = scopeVal.slice(6);
      await kickLoadActivities($('kickActivity').value);
      renderMemberStats();
      renderMemberTable();
    } catch (error) { showAlert(error.message, 'err'); }
    loadMutes();
  }
  function muteRemaining(expireAt) {
    var ms = new Date(String(expireAt || '').replace(' ', 'T')).getTime();
    if (!ms || ms <= Date.now()) return '';
    var left = Math.round((ms - Date.now()) / 1000);
    if (left < 60) return left + ' 秒';
    var d = Math.floor(left / 86400), h = Math.floor(left % 86400 / 3600), mi = Math.floor(left % 3600 / 60);
    var out = [];
    if (d) out.push(d + ' 天');
    if (h) out.push(h + ' 小时');
    if (mi) out.push(mi + ' 分钟');
    return out.join(' ') || '即将到期';
  }
  async function loadMutes() {
    var box = $('muteList');
    if (!box) return;
    try {
      var data = await api('/api/mutes?limit=500');
      var rows = data.active || [];
      memberMuteCache = {};
      rows.forEach(function (row) { if (row.memberOpenid) memberMuteCache[row.memberOpenid] = row; });
      if (memberCache.length && $('memberBody')) renderMemberTable();
      if (!rows.length) {
        box.innerHTML = '<div class="hint">当前没有被禁言的群友。</div>';
        return;
      }
      box.innerHTML = '<div class="detail-list">' + rows.map(function (row) {
        var name = row.memberName || (String(row.memberOpenid || '').slice(0, 8) + '…');
        return '<div class="detail-item" style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">' +
          '<b>' + esc(name) + '</b><span class="tag orange">禁言中</span>' +
          '<span>剩余 ' + esc(muteRemaining(row.expireAt)) + '（至 ' + esc(String(row.expireAt).slice(5, 16)) + '）</span>' +
          (row.reason ? '<span class="hint">' + esc(row.reason) + '</span>' : '') +
          '<button class="btn sm" data-unmute="' + esc(row.memberOpenid || '') + '" data-name="' + esc(name) + '" style="margin-left:auto">解禁</button>' +
          '</div>';
      }).join('') + '</div>';
      box.querySelectorAll('[data-unmute]').forEach(function (btn) {
        btn.onclick = async function () {
          btn.disabled = true;
          try {
            await api('/api/mutes/unmute', {
              method: 'POST',
              body: JSON.stringify({ memberOpenid: btn.dataset.unmute, memberName: btn.dataset.name }),
            });
            showAlert('已解除 ' + (btn.dataset.name || '该群友') + ' 的禁言');
          } catch (error) { showAlert(error.message, 'err'); }
          loadMutes();
        };
      });
    } catch (error) {
      box.innerHTML = '<div class="hint">' + esc(error.message) + '</div>';
    }
  }
  async function toggleMemberStar(openid, scene) {
    var target = memberCache.find(function (m) { return m.openid === openid && m.scene === scene; });
    try {
      await api('/api/member/profile', {
        method: 'POST',
        body: JSON.stringify({ openid: openid, scene: scene, favorite: !(target && target.favorite) }),
      });
      await loadMembers();
    } catch (error) { showAlert(error.message, 'err'); }
  }
  // ---- 群友档案 · 批量管理：按维度筛人 + 二次确认批量踢出 ----
  var kickCandidateRows = [];
  var kickCandidatePicked = {};
  var kickPending = null;
  var kickMeta = { passwordRequired: false, confirmText: '确认踢出', maxPerRun: 200 };
  var GROUP_ROLE_LABELS = { 0: '成员', 1: '管理员', 2: '群主' };

  async function ensureKickGroups() {
    var select = $('kickGroup');
    if (!select || select.options.length > 0) return;
    var list = await fetchGroups();
    select.innerHTML = list.map(function (g) {
      return '<option value="' + esc(g.groupOpenid) + '">' +
        esc(groupLabel(g) + '（在群 ' + (g.memberCount || 0) + ' · 已退 ' + (g.leftCount || 0) + '）') + '</option>';
    }).join('') || '<option value="">还没见到任何群</option>';
  }
  function kickFmtTime(value) { return value ? shortTime(value).slice(5, 16) : '—'; }
  function kickFmtMs(ms) {
    if (!ms) return '';
    var d = new Date(Number(ms));
    var p = function (n) { return (n < 10 ? '0' : '') + n; };
    return p(d.getMonth() + 1) + '-' + p(d.getDate()) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
  }
  function kickCriteriaFromInputs() {
    var num = function (id) {
      var raw = $(id).value.trim();
      if (raw === '') return undefined;
      var n = Number(raw);
      return isFinite(n) ? n : undefined;
    };
    var criteria = {
      neverSpoke: $('kickNeverSpoke').checked,
      protectAdmins: $('kickProtectAdmins').checked,
      includeLeft: $('kickIncludeLeft').checked,
    };
    var numeric = {
      lastSpeakDays: num('kickLastSpeakDays'),
      lastSeenDays: num('kickLastSeenDays'),
      joinedBeforeDays: num('kickJoinedBeforeDays'),
      maxMessages: num('kickMaxMessages'),
      maxPoints: num('kickMaxPoints'),
      lastMcOnlineDays: num('kickLastMcOnlineDays'),
    };
    Object.keys(numeric).forEach(function (k) { if (numeric[k] !== undefined) criteria[k] = numeric[k]; });
    var act = $('kickActivity').value;
    if (act) {
      criteria.activityId = Number(act);
      criteria.activityMode = $('kickActivityMode').value;
    }
    return criteria;
  }
  function kickFillActivities(list, keep) {
    var select = $('kickActivity');
    var current = keep === undefined ? select.value : keep;
    select.innerHTML = '<option value="">（不按活动筛）</option>' + (list || []).map(function (a) {
      return '<option value="' + esc(String(a.id)) + '">' +
        esc('#' + a.id + ' ' + a.title + '（' + (a.status || '') + ' · ' + String(a.startAt || '').slice(5, 10) + '）') + '</option>';
    }).join('');
    select.value = current || '';
    if (select.value !== (current || '')) select.value = '';
  }
  /** 活动报名下拉：选完目标群就先把该群的活动列出来（不用等点「筛选候选人」）。 */
  async function kickLoadActivities(keep) {
    var select = $('kickActivity');
    if (!select) return;
    var group = $('kickGroup') ? $('kickGroup').value : '';
    var current = keep === undefined ? select.value : keep;
    if (!group) { kickFillActivities([], current); return; }
    try {
      var data = await api('/api/activities?groupOpenid=' + encodeURIComponent(group) + '&limit=200');
      kickFillActivities(data.activities || [], current);
    } catch (error) {
      kickFillActivities([], current);
    }
  }
  function kickSyncSelected() {
    var n = Object.keys(kickCandidatePicked).length;
    if ($('kickSelectedBtn')) {
      $('kickSelectedBtn').textContent = '踢出所选（' + n + '）';
      $('kickSelectedBtn').disabled = n === 0;
    }
    var all = kickCandidateRows.length > 0 && kickCandidateRows.every(function (r) { return !!kickCandidatePicked[r.openid]; });
    ['kickPickAll', 'kickPickAllHead'].forEach(function (id) { var el = $(id); if (el) el.checked = all; });
  }
  function kickRenderCandidates() {
    var box = $('kickBody');
    box.innerHTML = kickCandidateRows.map(function (r) {
      var picked = !!kickCandidatePicked[r.openid];
      var mc = r.gameNames
        ? esc(r.gameNames) + (r.lastMcOnline === null || r.lastMcOnline === undefined ? ''
          : (r.lastMcOnline ? ' <span class="hint">' + kickFmtMs(r.lastMcOnline) + '</span>' : ' <span class="hint">从未上线</span>'))
        : '—';
      return '<tr data-openid="' + esc(r.openid) + '"' + (picked ? ' class="picked"' : '') + '>' +
        '<td class="pick-cell"><input type="checkbox" class="kick-pick" data-kick-openid="' + esc(r.openid) + '"' + (picked ? ' checked' : '') + '></td>' +
        '<td><b>' + esc(r.name || r.openid) + '</b>' +
          (r.activitySigned === null || r.activitySigned === undefined ? ''
            : ' <span class="tag ' + (r.activitySigned ? 'green' : 'ghost') + '">' + (r.activitySigned ? '已报名活动' : '未报名活动') + '</span>') + '</td>' +
        '<td class="mono">' + esc(r.qqUin || '—') + '</td>' +
        '<td class="mono">' + (r.messageCount || 0) + '</td>' +
        '<td class="mono">' + (r.points || 0) + '</td>' +
        '<td class="mono">' + kickFmtTime(r.lastSpeakAt || r.lastSeen) + '</td>' +
        '<td class="mono">' + kickFmtTime(r.lastSeen) + '</td>' +
        '<td class="mono">' + kickFmtTime(r.joinAt) + '</td>' +
        '<td>' + esc(GROUP_ROLE_LABELS[r.qunRole] || '成员') + '</td>' +
        '<td>' + mc + '</td></tr>';
    }).join('') || '<tr><td colspan="10">没有符合条件的群友</td></tr>';
    box.querySelectorAll('.kick-pick').forEach(function (cb) {
      cb.onchange = function () {
        if (cb.checked) kickCandidatePicked[cb.dataset.kickOpenid] = true;
        else delete kickCandidatePicked[cb.dataset.kickOpenid];
        var tr = cb.closest('tr');
        if (tr) tr.classList.toggle('picked', cb.checked);
        kickSyncSelected();
      };
    });
    kickSyncSelected();
  }
  function kickToggleAll(checked) {
    kickCandidatePicked = {};
    if (checked) kickCandidateRows.forEach(function (r) { kickCandidatePicked[r.openid] = true; });
    kickRenderCandidates();
  }
  async function kickPreview() {
    var group = $('kickGroup').value;
    if (!group) { showAlert('先在「批量管理」里选一个目标群', 'err'); return; }
    var btn = $('kickPreviewBtn');
    btn.disabled = true;
    btn.textContent = '筛选中…';
    try {
      var data = await api('/api/members/kick/candidates', {
        method: 'POST',
        body: JSON.stringify({ groupOpenid: group, criteria: kickCriteriaFromInputs() }),
      });
      kickCandidateRows = data.rows || [];
      kickCandidatePicked = {};
      kickMeta.passwordRequired = !!data.passwordRequired;
      kickMeta.confirmText = data.confirmText || '确认踢出';
      kickMeta.maxPerRun = Number(data.maxPerRun) || 200;
      $('kickPasswordHint').textContent = data.passwordRequired
        ? '已设置：踢人时必须输入密码' : '未设置：只需输入「确认踢出」';
      kickFillActivities(data.activities, $('kickActivity').value);
      $('kickResult').hidden = false;
      var warn = (data.warnings || []).join(' · ');
      $('kickResultHint').textContent = '符合条件 ' + (data.total || 0) + ' 人' +
        (data.protectedCount ? ' · 管理员/群主保护 ' + data.protectedCount + ' 人' : '') +
        (data.filterApplied === false ? ' · 没填条件：列出全部在群成员' : '') +
        (warn ? ' · ⚠ ' + warn : '');
      $('kickPreviewHint').textContent = '共 ' + (data.total || 0) + ' 人符合 · 官方接口每批最多 ' +
        (data.officialBatchSize || 20) + ' 人（自动分批）';
      kickRenderCandidates();
    } catch (error) { showAlert(error.message, 'err'); }
    btn.disabled = false;
    btn.textContent = '筛选候选人';
  }
  function openKickConfirm(groupOpenid, items) {
    if (!groupOpenid) { showAlert('先选目标群（「批量管理」里的群下拉）', 'err'); if ($('kickGroup')) $('kickGroup').focus(); return; }
    if (!items.length) { showAlert('没有选中任何群友', 'err'); return; }
    if (items.length > (kickMeta.maxPerRun || 200)) {
      showAlert('一次最多踢 ' + (kickMeta.maxPerRun || 200) + ' 人，当前选了 ' + items.length + ' 人', 'err');
      return;
    }
    kickPending = { groupOpenid: groupOpenid, items: items };
    $('kickConfirmCount').textContent = String(items.length);
    $('kickConfirmGroup').textContent = '目标群：' + (groupLabelOf(groupOpenid) || groupOpenid.slice(-6));
    $('kickConfirmNames').textContent = '名单：' + items.slice(0, 30).map(function (it) { return it.name || it.openid; }).join('、') +
      (items.length > 30 ? ' …等 ' + items.length + ' 人' : '');
    $('kickConfirmText').value = '';
    $('kickPasswordInput').value = '';
    var box = $('kickConfirmBox');
    box.hidden = false;
    if (box.scrollIntoView) box.scrollIntoView({ behavior: 'smooth', block: 'center' });
    $('kickConfirmText').focus();
  }
  function kickResetResult() {
    kickCandidateRows = [];
    kickCandidatePicked = {};
    kickPending = null;
    $('kickResult').hidden = true;
    $('kickConfirmBox').hidden = true;
    $('kickPreviewHint').textContent = '填至少一个条件再点筛选（不填就直接列出全群在群成员）';
  }

  function openDrawer(openid, scene) {
    memberDrawerKey = openid + '|' + scene;
    $('memberDrawer').classList.add('show');
    $('memberDrawerMask').classList.add('show');
  }
  function closeDrawer() {
    memberDrawerKey = '';
    $('memberDrawer').classList.remove('show');
    $('memberDrawerMask').classList.remove('show');
  }
  async function openMemberDetail(openid, scene, groupOpenid) {
    openDrawer(openid, scene);
    var scope = groupOpenid === undefined ? scopeGroup($('memberScope') ? $('memberScope').value : '') : groupOpenid;
    $('memberDrawerTitle').textContent = '群友档案';
    $('memberDrawerSub').textContent = groupLabelOf(scope) || (scene === 'c2c' ? '私聊' : '群聊');
    $('memberDrawerAvatar').innerHTML = avatarHtml('?', true);
    $('memberDrawerBody').innerHTML = '<div class="hint">加载中…</div>';
    try {
      var url = '/api/member/detail?openid=' + encodeURIComponent(openid) +
        '&scene=' + encodeURIComponent(scene || 'group') +
        (scope ? '&group=' + encodeURIComponent(scope) : '');
      var data = await api(url);
      if (memberDrawerKey !== openid + '|' + scene) return;
      renderMemberDetail(data.detail, data.mute, openid, scope);
    } catch (error) {
      $('memberDrawerBody').innerHTML = '<div class="hint">' + esc(error.message) + '</div>';
    }
  }
  /** 群 OpenID → 展示名（群目录里没有就显示尾号）。 */
  function groupLabelOf(groupOpenid) {
    if (!groupOpenid) return '';
    var found = groupCache.find(function (g) { return g.groupOpenid === groupOpenid; });
    return found ? groupLabel(found) : ('群 ' + String(groupOpenid).slice(-6));
  }
  function renderMemberDetail(d, mute, openid, groupOpenid) {
    var m = d.member || {
      name: '未知群友', scene: d.profile.scene, messageCount: 0, points: 0,
      streak: 0, commandCount: 0, bindingCount: 0, violationCount: 0,
    };
    var tags = parseTags(d.profile.tagsJson);
    // 标题按当前场景取名字：群档案显示群名片，私聊档案显示 QQ 名字
    var primary = (d.profile.scene === 'c2c' ? (m.c2cName || m.name) : (m.groupName || m.name)) || m.name;
    $('memberDrawerTitle').textContent = primary || '未知群友';
    $('memberDrawerSub').textContent = (groupLabelOf(groupOpenid) || (d.profile.scene === 'c2c' ? '私聊' : '群聊')) +
      (m.qqUin ? ' · QQ ' + m.qqUin : '');
    $('memberDrawerAvatar').innerHTML = avatarHtml(primary, true);

    var out = [];
    // 状态提醒标签（无 OpenID / 无 QQ 号 / 已退出 / 已被踢出 / 禁言中）：列表行与详情都显示
    var flagHtml = memberFlagTags(m, mute);
    if (flagHtml) out.push('<div style="margin:6px 0 2px">' + flagHtml + '</div>');
    out.push('<div class="kv">' +
      '<div><b>' + (m.messageCount || 0) + '</b><span>总发言</span></div>' +
      '<div><b>' + (d.checkin ? d.checkin.points : 0) + '</b><span>签到积分</span></div>' +
      '<div><b>' + (d.checkin ? d.checkin.streak : 0) + '</b><span>连续签到</span></div>' +
      '<div><b>' + d.activeDays + '</b><span>活跃天数</span></div>' +
      '<div><b>' + d.weekMessages + '</b><span>近 7 天发言</span></div>' +
      '<div><b>' + (m.commandCount || 0) + '</b><span>命令调用</span></div>' +
      '<div><b>' + (m.bindingCount || 0) + '</b><span>MC 角色</span></div>' +
      '<div><b>' + (m.violationCount || 0) + '</b><span>违规记录</span></div>' +
      '</div>');

    var memberId = m.openid || openid || '';
    var placeholderId = memberIsPlaceholderOpenid(memberId);
    out.push('<div class="block-title">ID</div>');
    out.push('<div class="detail-list">' +
      (placeholderId
        ? '<div class="detail-item"><span class="tag orange">无 OpenID</span> <span class="hint">未记录真实 OpenID（Q群导入占位：' + esc(memberId) + '）</span></div>'
        : '<div class="detail-item"><span class="tag">OpenID</span> <b class="mono detail-id">' + esc(memberId) + '</b> ' +
          '<button class="btn sm" data-copy="' + esc(memberId) + '">复制</button></div>') +
      (m.qqUin
        ? '<div class="detail-item"><span class="tag">QQ 号</span> <b class="mono">' + esc(m.qqUin) + '</b> ' +
          '<button class="btn sm" data-copy="' + esc(m.qqUin) + '">复制</button></div>'
        : '<div class="detail-item"><span class="tag">QQ 号</span> <span class="hint">未记录（点了「从 Q群 导入」后才有）</span></div>') +
      (groupOpenid
        ? '<div class="detail-item"><span class="tag orange">群 OpenID</span> <b class="mono detail-id">' + esc(groupOpenid) + '</b> ' +
          '<button class="btn sm" data-copy="' + esc(groupOpenid) + '">复制</button></div>'
        : '') +
      '<div class="detail-item"><span class="hint">档案主键：' + esc(String(d.profile.scene || 'group') + ':' + memberId) + '</span></div>' +
      '</div>');

    out.push('<div class="block-title">名字</div>');
    // 每个群的群友名字不一样，按群单独记：从某个群点进来就看那个群的群名片
    var memberGroups = d.groups || [];
    var viewedGroup = groupOpenid ? memberGroups.find(function (g) { return g.groupOpenid === groupOpenid; }) : null;
    var groupName = (viewedGroup && viewedGroup.card) || m.groupName || (m.scene === 'group' ? m.name : '');
    var c2cName = m.c2cName || (m.scene === 'c2c' ? m.name : '');
    var nameLines = [];
    if (groupName) nameLines.push('<div class="detail-item"><span class="tag">群名片</span> <b>' + esc(groupName) + '</b> <span class="hint">' +
      (viewedGroup && viewedGroup.card ? '本群的群名片（每个群单独记）' : '群里显示的名字（每个群单独记）') + '</span></div>');
    if (c2cName) nameLines.push('<div class="detail-item"><span class="tag orange">QQ 名字</span> <b>' + esc(c2cName) + '</b> <span class="hint">私聊显示的名字</span></div>');
    out.push(nameLines.length
      ? '<div class="detail-list">' + nameLines.join('') + '</div>'
      : '<div class="hint">还没拿到名字</div>');

    // 这个人到底在哪些群、各自说了多少、哪个已经退了 —— 群友档案最常问的就是这个
    var activeGroupCount = memberGroups.filter(function (g) { return g.inGroup !== false; }).length;
    out.push('<div class="block-title">所在群' + (memberGroups.length ? ' · ' + memberGroups.length + ' 个（在群 ' + activeGroupCount + '）' : '') +
      (m.c2cName ? ' · 有私聊' : '') + '</div>');
    var qunRoleText = { 1: '管理员', 2: '群主' };
    var groupLines = memberGroups.map(function (g) {
      var label = g.groupName || ('群 ' + String(g.groupOpenid || '').slice(-6));
      var inGroup = g.inGroup !== false;
      var extras = '';
      if (qunRoleText[g.qunRole]) extras += '<span class="tag orange">' + qunRoleText[g.qunRole] + '</span>';
      if (g.card) extras += '<span class="tag" title="在本群的群名片（每个群单独记）">名片 ' + esc(g.card) + '</span>';
      if (g.joinAt) extras += '<span class="hint">入群 ' + esc(shortTime(g.joinAt).slice(0, 10)) + '</span>';
      if (g.lastSpeakAt) extras += '<span class="hint">最后发言 ' + esc(shortTime(g.lastSpeakAt).slice(5, 16)) + '</span>';
      var kicked = g.leaveKind === 'kicked';
      if (kicked) {
        extras += '<span class="hint">踢出 ' + esc(shortTime(g.kickedAt || g.leftAt).slice(5, 16)) +
          (g.kickedBy ? ' · by ' + esc(g.kickedBy) : '') + '</span>';
      }
      return '<div class="detail-item"><span class="tag ' + (inGroup ? 'green' : 'ghost') + '" title="群 OpenID ' + esc(g.groupOpenid || '') + '">' +
        esc(label) + '</span>' +
        (inGroup ? '' : (kicked
          ? '<span class="tag red" title="被踢出去的（档案与历史发言保留）">已被踢出</span>'
          : '<span class="tag ghost" title="自己退出（档案与历史发言保留）">已退出</span>')) + extras +
        '<span>' + (g.messageCount || 0) + ' 条发言</span>' +
        '<span class="time">' + (inGroup
          ? '最近 ' + esc(shortTime(g.lastSeen).slice(5, 16))
          : (kicked ? '踢出 ' : '退群 ') + esc(shortTime(g.leftAt).slice(5, 16))) + '</span></div>';
    });
    if (m.c2cName) {
      groupLines.push('<div class="detail-item"><span class="tag orange">私聊</span>' +
        '<span>' + esc(m.c2cName) + '</span><span class="hint">QQ 名字，只在私聊里显示</span></div>');
    }
    out.push(groupLines.length
      ? '<div class="detail-list">' + groupLines.join('') + '</div>'
      : '<div class="hint">还没在任何群里说过话</div>');

    out.push('<div class="block-title">等级 · Lv.' + d.level + ' ' + esc(d.levelName) + '　经验 ' + d.exp + '</div>');
    var expPct = d.expNext > d.expCurrent ? Math.max(0, Math.min(100, Math.round((d.exp - d.expCurrent) / (d.expNext - d.expCurrent) * 100))) : 100;
    out.push('<div class="exp-track"><i style="width:' + expPct + '%"></i></div>' +
      '<div class="hint">距下一级还差 ' + Math.max(0, d.expNext - d.exp) + ' 经验 · 发言 +1 / 签到积分 +2 / 命令 +3 / 钓鱼积分按 20% 计</div>');

    out.push('<div class="block-title">禁言</div>');
    if (mute) {
      out.push('<div class="detail-list"><div class="detail-item">' +
        '<span class="tag orange">禁言中</span> 剩余 <b>' + esc(muteRemaining(mute.expireAt)) + '</b>' +
        '（至 ' + esc(String(mute.expireAt || '').slice(5, 16)) + '）' +
        (mute.reason ? ' · ' + esc(mute.reason) : '') +
        (mute.operatorName ? ' <span class="hint">by ' + esc(mute.operatorName) + '</span>' : '') +
        '</div></div>');
      out.push('<div class="btn-row"><button class="btn primary sm" id="memberUnmuteBtn">解除禁言</button>' +
        '<span class="hint">机器人需是群管理员</span></div>');
    } else {
      out.push('<div class="field"><label for="memberMuteDuration">禁言时长</label>' +
        '<input id="memberMuteDuration" value="10m" placeholder="10m / 2h / 1d / 30d，留空默认 10 分钟">' +
        '<div class="hint">最短 1s，最长 30 天（QQ 官方上限）：30s / 10m / 2h / 1d / 7d / 30d，也认 10分钟、2小时、7天</div></div>' +
        '<div class="field"><label for="memberMuteReason">原因（可选，最多 50 字）</label>' +
        '<input id="memberMuteReason" maxlength="50" placeholder="例如：刷屏 / 广告"></div>' +
        '<div class="btn-row"><button class="btn danger sm" id="memberMuteBtn">禁言</button>' +
        '<span class="hint">机器人需是群管理员；群主/管理员也能提交，能否成功取决于 QQ 群权限</span></div>');
    }

    out.push('<div class="block-title">最近 14 天活跃</div>');
    var maxCount = Math.max.apply(null, [1].concat(d.activity.map(function (a) { return a.count; })));
    out.push('<div class="bars">' + d.activity.map(function (a) {
      var height = Math.max(3, Math.round(a.count / maxCount * 90));
      return '<div style="height:' + height + 'px" data-tip="' + esc(a.date) + ' · ' + a.count + ' 条"></div>';
    }).join('') + '</div>' +
      '<div class="bars-label"><span>' + esc(d.activity.length ? d.activity[0].date : '—') + '</span><span>近 30 天 ' + d.monthMessages + ' 条</span><span>' + esc(d.activity.length ? d.activity[d.activity.length - 1].date : '—') + '</span></div>');

    out.push('<div class="block-title">备注与标签</div>');
    out.push('<div class="field"><label for="memberNoteInput">备注</label><textarea id="memberNoteInput" style="min-height:62px" placeholder="例如：服主 / 建筑党 / 基岩主力">' + esc(d.profile.note) + '</textarea></div>' +
      '<div class="field"><label for="memberTagsInput">标签（逗号分隔，最多 12 个）</label><input id="memberTagsInput" value="' + esc(tags.join(', ')) + '" placeholder="服主, 建筑党, 管理员"></div>' +
      '<div class="btn-row"><label style="margin:0;display:flex;align-items:center;gap:5px"><input type="checkbox" id="memberFavInput" style="width:auto"' + (d.profile.favorite ? ' checked' : '') + '>收藏</label>' +
      '<button class="btn primary sm" id="memberSaveProfileBtn">保存备注</button></div>');

    var history = d.nameHistory || [];
    out.push('<div class="block-title">名称变更' + (history.length ? ' · 共 ' + history.length + ' 次' : '') + '</div>');
    out.push(history.length
      ? '<div class="detail-list">' + history.map(function (h) {
          var kind = h.scene === 'c2c' ? 'QQ 名字' : '群名片';
          return '<div class="detail-item"><span class="time">' + esc(shortTime(h.changedAt).slice(5, 16)) + '</span>' +
            '<span class="tag' + (h.scene === 'c2c' ? ' orange' : '') + '">' + esc(kind) + '</span>' +
            esc(h.oldName || '（空）') + ' <span class="hint">→</span> <b>' + esc(h.newName) + '</b></div>';
        }).join('') + '</div>'
      : '<div class="hint">还没有改过名（群名片和 QQ 名字分开记，同一种名字真的变了才记一次）</div>');

    var changes = d.changes || [];
    var FIELD_LABELS = {
      groupName: '群名片', c2cName: 'QQ 名字', name: '昵称', qqUin: 'QQ 号', joinAt: '入群时间',
      lastSpeakAt: '最后发言', qunRole: '群身份', inGroup: '群状态',
    };
    var SOURCE_LABELS = {
      official: '同步官方名单', qun: 'Q群导入', event: '进/退群事件', sync: '同步对账', kick: '后台踢出', message: '聊天',
    };
    out.push('<div class="block-title">资料变更历史（每项）' + (changes.length ? ' · ' + changes.length + ' 条' : '') + '</div>');
    if (!changes.length) {
      out.push('<div class="hint">还没有资料更新记录：点「⚡ 一键获取群成员」/「从 Q群 导入」/ 成员进出群之后，这里会把每个字段的「改前 → 改后」逐条列出来</div>');
    } else {
      var changeGroups = {};
      var changeOrder = [];
      changes.forEach(function (c) {
        if (!changeGroups[c.field]) { changeGroups[c.field] = []; changeOrder.push(c.field); }
        changeGroups[c.field].push(c);
      });
      out.push('<div class="detail-list">' + changeOrder.map(function (field) {
        var list = changeGroups[field];
        var rowsHtml = list.slice(0, 6).map(function (c) {
          return '<div class="detail-item"><span class="time">' + esc(shortTime(c.changedAt).slice(5, 16)) + '</span>' +
            '<span class="tag">' + esc(FIELD_LABELS[field] || field) + '</span>' +
            (c.groupName ? '<span class="tag ghost" title="群 OpenID ' + esc(c.groupOpenid || '') + '">' + esc(c.groupName) + '</span>' : '') +
            '<span class="hint">' + esc(c.oldValue || '（空）') + '</span> <span class="hint">→</span> <b>' + esc(c.newValue || '（空）') + '</b>' +
            '<span class="time">' + esc(SOURCE_LABELS[c.source] || c.source || '') + '</span></div>';
        }).join('');
        return rowsHtml + (list.length > 6
          ? '<div class="hint" style="padding-left:10px">… 还有 ' + (list.length - 6) + ' 条更早的记录</div>' : '');
      }).join('') + '</div>');
    }

    if (d.checkin) {
      out.push('<div class="block-title">签到 · 全站第 ' + d.checkinRank + ' 名</div>');
      out.push('<div class="detail-list"><div class="detail-item">最近签到 <b>' + esc(d.checkin.last || '—') + '</b> · 累计 <b>' + d.checkin.total + '</b> 次 · 积分 <b>' + d.checkin.points + '</b></div></div>');
    }

    out.push('<div class="block-title">MC 角色绑定</div>');
    out.push(d.bindings.length
      ? '<div class="detail-list">' + d.bindings.map(function (b) {
          return '<div class="detail-item"><span class="tag ' + (b.platform === 'java' ? 'green' : 'orange') + '">' + esc(b.platform) + '</span> <b>' + esc(b.playerName) + '</b> <span class="time">' + esc(b.uuid) + '</span></div>';
        }).join('') + '</div>'
      : '<div class="hint">还没有绑定 MC 角色</div>');

    out.push('<div class="block-title">常用命令</div>');
    out.push(d.commands.length
      ? '<div class="detail-list">' + d.commands.map(function (c) {
          return '<div class="detail-item"><b>/' + esc(c.command) + '</b> ×' + c.count + '<span class="time">' + esc(shortTime(c.lastUsed).slice(5, 16)) + '</span></div>';
        }).join('') + '</div>'
      : '<div class="hint">还没有命令调用记录</div>');

    out.push('<div class="block-title">最近发言</div>');
    out.push(d.recentMessages.length
      ? '<div class="detail-list">' + d.recentMessages.map(function (msg) {
          return '<div class="detail-item"><span class="time">' + esc(shortTime(msg.receivedAt).slice(5, 16)) + '</span>' + esc(String(msg.content || '').slice(0, 160)) + '</div>';
        }).join('') + '</div>'
      : '<div class="hint">没有入库发言</div>');

    if (d.violations.length) {
      out.push('<div class="block-title">违规记录</div>');
      out.push('<div class="detail-list">' + d.violations.map(function (v) {
        return '<div class="detail-item"><span class="time">' + esc(shortTime(v.createdAt).slice(5, 16)) + '</span><span class="tag red">' + esc(v.action) + '</span> ' + esc(v.reason) + '</div>';
      }).join('') + '</div>');
    }
    if (d.events.length) {
      out.push('<div class="block-title">相关事件</div>');
      out.push('<div class="detail-list">' + d.events.map(function (e) {
        return '<div class="detail-item"><span class="time">' + esc(shortTime(e.receivedAt).slice(5, 16)) + '</span><span class="tag">' + esc(e.eventType) + '</span> ' + esc(e.summary) + '</div>';
      }).join('') + '</div>');
    }
    if (Object.keys(d.gameStats).length) {
      out.push('<details style="margin-top:18px"><summary class="block-title" style="cursor:pointer">游戏战绩原始数据</summary><pre style="white-space:pre-wrap;word-break:break-all;font-size:11px">' + esc(JSON.stringify(d.gameStats, null, 2)) + '</pre></details>');
    }

    $('memberDrawerBody').innerHTML = out.join('');
    $('memberDrawerBody').querySelectorAll('[data-copy]').forEach(function (btn) {
      btn.onclick = function () {
        var text = btn.getAttribute('data-copy') || '';
        var done = function () { btn.textContent = '已复制'; setTimeout(function () { btn.textContent = '复制'; }, 1200); };
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).then(done).catch(function () { showAlert('复制失败，请手动选中复制：' + text, 'err'); });
        } else {
          showAlert('这个浏览器不支持一键复制，请手动复制：' + text);
        }
      };
    });
    $('memberSaveProfileBtn').onclick = function () {
      var openid = d.profile.openid;
      var scene = d.profile.scene;
      api('/api/member/profile', {
        method: 'POST',
        body: JSON.stringify({
          openid: openid, scene: scene,
          note: $('memberNoteInput').value,
          tags: $('memberTagsInput').value.split(/[,，\s]+/).filter(Boolean),
          favorite: $('memberFavInput').checked,
        }),
      }).then(function () {
        showAlert('备注已保存');
        loadMembers();
      }).catch(function (error) { showAlert(error.message, 'err'); });
    };

    var muteBtn = $('memberMuteBtn');
    if (muteBtn) {
      muteBtn.onclick = async function () {
        var target = openid || d.profile.openid;
        var duration = $('memberMuteDuration').value.trim();
        var reason = $('memberMuteReason').value.trim();
        muteBtn.disabled = true;
        try {
          await api('/api/mutes/mute', {
            method: 'POST',
            body: JSON.stringify({ memberOpenid: target, memberName: primary, duration: duration, reason: reason }),
          });
          showAlert('已禁言 ' + (primary || '该群友'));
          loadMutes();
          openMemberDetail(target, d.profile.scene);
        } catch (error) { showAlert(error.message, 'err'); muteBtn.disabled = false; }
      };
    }
    var unmuteBtn = $('memberUnmuteBtn');
    if (unmuteBtn) {
      unmuteBtn.onclick = async function () {
        var target = openid || d.profile.openid;
        unmuteBtn.disabled = true;
        try {
          await api('/api/mutes/unmute', {
            method: 'POST',
            body: JSON.stringify({ memberOpenid: target, memberName: m.name }),
          });
          showAlert('已解除 ' + (m.name || '该群友') + ' 的禁言');
          loadMutes();
          openMemberDetail(target, d.profile.scene);
        } catch (error) { showAlert(error.message, 'err'); unmuteBtn.disabled = false; }
      };
    }
  }
  function exportMembersCsv() {
    var headers = {};
    if (token) headers['X-Local-Token'] = token;
    fetch('/api/member/export.csv', { headers: headers }).then(function (res) {
      if (res.status === 401) { showLogin(); throw new Error('需要访问 Token'); }
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return res.blob();
    }).then(function (blob) {
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url; a.download = '群友档案.csv';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    }).catch(function (error) { showAlert(error.message, 'err'); });
  }

  async function loadUsage() {
    try {
      var data = await api('/api/usage?limit=200');
      $('usageBody').innerHTML = data.usage.map(function (item, index) {
        return '<tr><td>' + (index + 1) + '</td><td class="mono"><b>/' + esc(item.command) +
          '</b></td><td>' + esc(item.memberName || '未知群友') + '</td><td>' + esc(item.scene) +
          '</td><td class="mono">' + esc(String(item.usedAt).slice(11, 23)) + '</td></tr>';
      }).join('') || '<tr><td colspan="5">暂无命令调用记录</td></tr>';
    } catch (error) { showAlert(error.message, 'err'); }
  }

  async function loadLogs(page) {
    try {
      page = Math.max(0, page || 0);
      var query = recordQuery('log', page);
      if ($('logLevel').value) query.params.set('level', $('logLevel').value);
      var data = await api('/api/logs?' + query.params.toString());
      $('logBox').innerHTML = data.entries.map(function (e) {
        var fields = e.fields && Object.keys(e.fields).length ? ' ' + esc(JSON.stringify(e.fields)) : '';
        return '<div class="log-line"><span class="log-time">' + esc(String(e.time).slice(11, 23)) + '</span>' +
          '<span class="log-level ' + esc(e.level) + '">' + esc(e.level.toUpperCase()) + '</span>' +
          '<span class="log-msg">' + esc(e.message) + fields + (e.scope ? ' <span class="log-scope">[' + esc(e.scope) + ']</span>' : '') + '</span></div>';
      }).join('') || '<div class="log-line">没有符合条件的日志</div>';
      updatePager('log', page, query.limit, data.total || 0);
      if (page === 0) $('logBox').scrollTop = $('logBox').scrollHeight;
    } catch (error) { showAlert(error.message, 'err'); }
  }

