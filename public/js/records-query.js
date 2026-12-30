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
    var bar = $(name + 'Pager');
    if (bar && typeof Pager !== 'undefined') {
      Pager.paint(bar, {
        page: page + 1,
        pages: Math.max(1, Math.ceil(total / limit)),
        total: total,
        size: limit,
      });
    }
    // 兼容仍使用旧按钮/文案的调用方
    if ($(name + 'Prev')) $(name + 'Prev').disabled = page <= 0;
    if ($(name + 'Next')) $(name + 'Next').disabled = (page + 1) * limit >= total;
    if ($(name + 'Count') && $(name + 'Count').getAttribute('data-pg-info') === null) {
      $(name + 'Count').textContent = pagerText(name, page, limit, total);
    }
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

