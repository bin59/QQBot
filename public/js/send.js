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

  // 「从图库选择」：列出图库媒体，点一张就选中它
  async function toggleSendGalleryPicker() {
    var box = $('sendGalleryPicker');
    if (!box.hidden) { box.hidden = true; return; }
    box.hidden = false;
    box.innerHTML = '<div class="hint" style="padding:6px">图库加载中…</div>';
    var wantAudio = document.querySelector('input[name="msgType"]:checked').value === 'audio';
    try {
      var data = await api('/api/greeting/list');
      // 只列已经缓存到磁盘的（链接型条目过期就发不出去了）；语音模式只列语音
      sendGalleryRows = (data.images || []).filter(function (r) {
        if (r.isLocal === false) return false;
        return wantAudio ? String(r.mediaType || 'image') === 'audio' : true;
      });
      if (!sendGalleryRows.length) {
        box.innerHTML = '<div class="hint" style="padding:6px">' + (wantAudio
          ? '图库还没有缓存在本地的语音：先去「图库」页上传语音（mp3 / wav / ogg 等）。'
          : '图库还没有缓存在本地的媒体：先去「图库」页上传，或把链接型条目勾选后「缓存到磁盘」。') + '</div>';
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

  // ---- 发消息·自定义彩字：Canvas 实时预览 → 导出 PNG（msg_type=7） ----
  var customCanvas = $('customCanvas');

  function customFont(size, bold) {
    return (bold ? 'bold ' : '') + size + 'px "Microsoft YaHei", "PingFang SC", "Noto Sans CJK SC", sans-serif';
  }

  function roundRectPath(ctx, x, y, w, h, r) {
    r = Math.max(0, Math.min(r, w / 2, h / 2));
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function readCustomCfg() {
    return {
      text: $('customText').value.replace(/\r/g, ''),
      size: Math.max(8, Number($('customSize').value) || 96),
      pad: Math.max(0, Number($('customPad').value) || 48),
      radius: Math.max(0, Number($('customRadius').value) || 0),
      color: $('customColor').value || '#ffffff',
      color2: $('customColor2').value || '#5abeff',
      bg: $('customBg').value || '#e62828',
      bg2: $('customBg2').value || '#1e5ac8',
      strokeColor: $('customStrokeColor').value || '#ffb400',
      bold: $('customBold').checked,
      shadow: $('customShadow').checked,
      stroke: $('customStroke').checked,
      gradient: $('customGradient').checked,
      rainbow: $('customRainbow').checked,
      bgGradient: $('customBgGradient').checked,
      transparent: $('customTransparent').checked,
    };
  }

  function drawCustomPreview() {
    if (!customCanvas) return;
    var cfg = readCustomCfg();
    var lines = cfg.text.split('\n');
    if (!lines.length) lines = [''];

    // 用基准尺寸量宽度，再整体乘 scale 导出高清图
    var measure = document.createElement('canvas').getContext('2d');
    measure.font = customFont(cfg.size, cfg.bold);
    var maxW = 0;
    lines.forEach(function (line) {
      maxW = Math.max(maxW, measure.measureText(line).width);
    });
    maxW = Math.max(maxW, cfg.size);
    var lineH = Math.round(cfg.size * 1.3);
    var W = Math.ceil(maxW + cfg.pad * 2);
    var H = Math.ceil(lines.length * lineH + cfg.pad * 2);
    var scale = Math.min(2, 1800 / Math.max(W, 1));
    if (scale < 0.5) scale = 0.5;

    customCanvas.width = Math.max(1, Math.round(W * scale));
    customCanvas.height = Math.max(1, Math.round(H * scale));
    var ctx = customCanvas.getContext('2d');
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.clearRect(0, 0, W, H);

    // 背景（圆角矩形 / 背景渐变 / 透明）
    if (!cfg.transparent) {
      if (cfg.bgGradient) {
        var bgGrad = ctx.createLinearGradient(0, 0, 0, H);
        bgGrad.addColorStop(0, cfg.bg);
        bgGrad.addColorStop(1, cfg.bg2);
        ctx.fillStyle = bgGrad;
      } else {
        ctx.fillStyle = cfg.bg;
      }
      roundRectPath(ctx, 0, 0, W, H, cfg.radius);
      ctx.fill();
    }

    // 文字
    ctx.font = customFont(cfg.size, cfg.bold);
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';
    if (cfg.shadow) {
      ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
      ctx.shadowBlur = cfg.size * 0.08;
      ctx.shadowOffsetY = cfg.size * 0.05;
    }

    lines.forEach(function (line, i) {
      var cy = cfg.pad + lineH * i + lineH / 2;
      if (cfg.rainbow) {
        // 逐字上彩虹色（Array.from 按字符拆分，避免 emoji 被拆成两半）
        ctx.textAlign = 'left';
        var total = measure.measureText(line).width;
        var x = (W - total) / 2;
        var chars = Array.from(line);
        for (var k = 0; k < chars.length; k++) {
          var ch = chars[k];
          var cw = measure.measureText(ch).width;
          ctx.fillStyle = 'hsl(' + ((i * 47 + k * 31) % 360) + ', 85%, 62%)';
          if (cfg.stroke) {
            ctx.strokeStyle = cfg.strokeColor;
            ctx.lineWidth = Math.max(2, cfg.size * 0.07);
            ctx.lineJoin = 'round';
            ctx.strokeText(ch, x, cy);
          }
          ctx.fillText(ch, x, cy);
          x += cw;
        }
        ctx.textAlign = 'center';
        return;
      }
      if (cfg.gradient) {
        var lineW = measure.measureText(line).width;
        var gx = (W - lineW) / 2;
        var grad = ctx.createLinearGradient(gx, 0, gx + Math.max(lineW, 1), 0);
        grad.addColorStop(0, cfg.color);
        grad.addColorStop(1, cfg.color2);
        ctx.fillStyle = grad;
      } else {
        ctx.fillStyle = cfg.color;
      }
      if (cfg.stroke) {
        ctx.strokeStyle = cfg.strokeColor;
        ctx.lineWidth = Math.max(2, cfg.size * 0.07);
        ctx.lineJoin = 'round';
        ctx.strokeText(line, W / 2, cy);
      }
      ctx.fillText(line, W / 2, cy);
    });
    $('customSizeLabel').textContent = String(cfg.size);
  }

  var CUSTOM_PRESETS = {
    red: { color: '#ffffff', bg: '#e62828', bold: true, shadow: true, stroke: false, gradient: false, rainbow: false, bgGradient: false, transparent: false, radius: 16, pad: 48, size: 96 },
    gradient: { color: '#ff5aa0', color2: '#5abeff', bg: '#1c1e30', bold: true, shadow: false, stroke: false, gradient: true, rainbow: false, bgGradient: false, transparent: false, radius: 16, pad: 48, size: 96 },
    stroke: { color: '#dc1e1e', strokeColor: '#ffb400', bg: '#fffaf0', bold: true, shadow: false, stroke: true, gradient: false, rainbow: false, bgGradient: false, transparent: false, radius: 16, pad: 48, size: 96 },
    poster: { color: '#ffe178', bg: '#5a28a0', bg2: '#1e5ac8', bold: true, shadow: true, stroke: false, gradient: false, rainbow: false, bgGradient: true, transparent: false, radius: 20, pad: 56, size: 96 },
    rainbow: { bg: '#f5f6fa', bold: true, shadow: false, stroke: false, gradient: false, rainbow: true, bgGradient: false, transparent: false, radius: 16, pad: 48, size: 96 },
  };

  function applyCustomPreset(name) {
    var p = CUSTOM_PRESETS[name];
    if (!p) return;
    if (p.color) $('customColor').value = p.color;
    if (p.color2) $('customColor2').value = p.color2;
    if (p.bg) $('customBg').value = p.bg;
    if (p.bg2) $('customBg2').value = p.bg2;
    if (p.strokeColor) $('customStrokeColor').value = p.strokeColor;
    $('customBold').checked = !!p.bold;
    $('customShadow').checked = !!p.shadow;
    $('customStroke').checked = !!p.stroke;
    $('customGradient').checked = !!p.gradient;
    $('customRainbow').checked = !!p.rainbow;
    $('customBgGradient').checked = !!p.bgGradient;
    $('customTransparent').checked = !!p.transparent;
    $('customRadius').value = p.radius;
    $('customPad').value = p.pad;
    $('customSize').value = p.size;
    $('customSizeLabel').textContent = String(p.size);
    drawCustomPreview();
  }

  if (customCanvas) {
    ['customText', 'customSize', 'customPad', 'customRadius', 'customColor', 'customColor2', 'customBg', 'customBg2',
      'customStrokeColor', 'customBold', 'customShadow', 'customStroke', 'customGradient', 'customRainbow',
      'customBgGradient', 'customTransparent'].forEach(function (id) {
      var el = $(id);
      if (!el) return;
      el.addEventListener('input', drawCustomPreview);
      el.addEventListener('change', drawCustomPreview);
    });
    document.querySelectorAll('[data-custom-preset]').forEach(function (btn) {
      btn.addEventListener('click', function () { applyCustomPreset(btn.dataset.customPreset); });
    });
  }

  function customModeOf() {
    var el = document.querySelector('input[name="customMode"]:checked');
    return el ? el.value : 'color';
  }

  /** 把官方语法片段插到光标处；{sel:默认} 用选中的文字替换，没有选中就用默认值。 */
  function mdInsertSnippet(snippet) {
    var box = $('customMdText');
    if (!box) return;
    var sel = box.value.slice(box.selectionStart, box.selectionEnd);
    var text = snippet.replace(/\{sel:([^}]*)\}/g, function (_, fallback) { return sel || fallback; });
    text = text.replace(/\\u200B/g, '\u200B');
    var start = box.selectionStart;
    var end = box.selectionEnd;
    box.value = box.value.slice(0, start) + text + box.value.slice(end);
    box.focus();
    box.setSelectionRange(start + text.length, start + text.length);
    renderMdPreview();
  }

  /** 轻量预览（纯文本转义后套基础样式，实际渲染以 QQ 客户端为准）。 */
  function renderMdPreview() {
    var box = $('customMdPreview');
    if (!box) return;
    var raw = $('customMdText').value;
    if (!raw.trim()) { box.innerHTML = '<span class="hint">输入内容后在这里预览…</span>'; return; }
    var lines = esc(raw.replace(/\u200B/g, '')).split('\n');
    var html = lines.map(function (line) {
      var h = /^(#{1,6})\s+(.*)$/.exec(line);
      if (h) return '<h' + h[1].length + '>' + h[2] + '</h' + h[1].length + '>';
      if (/^>\s?/.test(line)) return '<blockquote>' + line.replace(/^>\s?/, '') + '</blockquote>';
      if (/^\s*```/.test(line)) return '<code>' + (line.trim() || '代码块') + '</code>';
      return line;
    }).join('\n');
    var risk = QQMarkdownText.hasCompatibilityRisk(raw);
    if (risk) html += '\n<div class="md-warn">⚠ 含颜色 / LaTeX / HTML 效果：电脑 QQ 可能显示，手机 QQ 可能不显色或原样显示标签；可勾选「手机兼容」或改用「彩字」PNG。</div>';
    box.innerHTML = html;
  }

  if ($('customMdText')) {
    $('customMdText').addEventListener('input', renderMdPreview);
    document.querySelectorAll('[data-md-insert]').forEach(function (btn) {
      btn.addEventListener('click', function () { mdInsertSnippet(btn.getAttribute('data-md-insert')); });
    });
    var mdColorBtn = $('mdInsertColorBtn');
    if (mdColorBtn) mdColorBtn.addEventListener('click', function () {
      var hex = ($('mdColorHex').value || '#E5484D').toUpperCase();
      mdInsertSnippet('$\\textcolor{' + hex + '}{\\text{{sel:彩色文字}}}$');
    });
    var mdMobileSafe = $('mdMobileSafe');
    if (mdMobileSafe) mdMobileSafe.addEventListener('change', renderMdPreview);
    renderMdPreview();
  }

  function updateSendFields() {
    var msgType = document.querySelector('input[name="msgType"]:checked').value;
    var isImage = msgType === '7';
    var isAudio = msgType === 'audio';
    var isMedia = isImage || isAudio;
    var isCustom = msgType === 'custom';
    var customMode = customModeOf();
    var canSuggest = !isMedia && !isCustom && currentSendScene() === 'c2c';
    $('sendImageField').style.display = isMedia ? '' : 'none';
    $('sendContentField').style.display = isMedia || isCustom ? 'none' : '';
    $('sendCustomField').style.display = isCustom ? '' : 'none';
    $('sendSuggestField').style.display = canSuggest ? '' : 'none';
    if ($('customColorPanel')) $('customColorPanel').style.display = customMode === 'text' ? 'none' : '';
    if ($('customTextPanel')) $('customTextPanel').style.display = customMode === 'text' ? '' : 'none';
    $('sendContent').required = !isMedia && !isCustom;
    $('sendImage').required = isMedia && !pickedMedia && !pickedGallery;
    if ($('sendMediaHint')) {
      $('sendMediaHint').textContent = isAudio
        ? '语音支持 mp3 / wav / ogg / m4a / aac / amr / flac / silk（本地文件 ≤5MB，QQ 语音条上限 60 秒）；非 SILK 自动转成 QQ 语音条，超过 59 秒自动截断。点「从图库选择」只列图库里的语音。'
        : '支持 png/jpg/gif/webp/bmp 图片与 mp4/mov/webm/mkv 视频；选了文件就优先用文件，不填来源也行。点「从图库选择」可以直接挑图库里存好的图。';
    }
    if (!isMedia && $('sendGalleryPicker')) $('sendGalleryPicker').hidden = true;
    if (isCustom) {
      if (customMode === 'text') renderMdPreview();
      else drawCustomPreview();
    }
  }
  document.querySelectorAll('input[name="msgType"]').forEach(function (el) {
    el.addEventListener('change', function () {
      if (pickedMedia || pickedGallery) { pickedMedia = null; pickedGallery = null; $('mediaFile').value = ''; $('mediaPickInfo').textContent = ''; $('clearMediaBtn').style.display = 'none'; }
      updateSendFields();
    });
  });
  document.querySelectorAll('input[name="customMode"]').forEach(function (el) {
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

  function isAudioFile(file) {
    if (file.type && file.type.indexOf('audio/') === 0) return true;
    return /\.(mp3|wav|ogg|m4a|aac|amr|flac|silk)$/i.test(file.name || '');
  }

  $('sendForm').onsubmit = async function (event) {
    event.preventDefault();
    var scene = document.querySelector('input[name="scene"]:checked').value;
    var msgType = document.querySelector('input[name="msgType"]:checked').value;
    var openid = $('sendOpenid').value.trim();
    if (!openid) { showAlert('目标 OpenID 不能为空', 'err'); return; }
    var payload = { scene: scene, openid: openid, msg_type: Number(msgType) };
    if (msgType === 'custom') {
      if (customModeOf() === 'text') {
        var md = $('customMdText').value;
        if (!md.trim()) { showAlert('文本内容不能为空', 'err'); return; }
        if ($('mdMobileSafe').checked) md = QQMarkdownText.mobileSafe(md);
        payload.msg_type = 2;
        payload.markdown = md;
      } else {
        if (!$('customText').value.trim()) { showAlert('彩字内容不能为空', 'err'); return; }
        drawCustomPreview();
        var dataUrl = customCanvas.toDataURL('image/png');
        payload.msg_type = 7;
        payload.media_type = 'image';
        payload.media_base64 = dataUrl.slice(dataUrl.indexOf(',') + 1);
      }
    } else if (msgType === '7' || msgType === 'audio') {
      var wantAudio = msgType === 'audio';
      if (wantAudio) {
        payload.msg_type = 7;
        payload.media_type = 'audio';
      }
      if (pickedGallery) {
        // 从图库里选的：后端按 id 自己找文件（本地图 / 外链都可以），媒体类型按图库那条记录
        payload.media_gallery_id = pickedGallery.id;
        payload.media_type = wantAudio ? 'audio' : (pickedGallery.mediaType || 'image');
      } else if (pickedMedia) {
        if (wantAudio && !isAudioFile(pickedMedia)) {
          showAlert('当前是语音模式，请选择音频文件（mp3 / wav / ogg / m4a / silk 等），或切回「图片 / GIF / 视频」', 'err');
          return;
        }
        if (pickedMedia.size > MAX_MEDIA_MB * 1024 * 1024) {
          showAlert('文件 ' + (pickedMedia.size / 1024 / 1024).toFixed(2) + 'MB 超过 5MB 直传上限，请压缩或改用公网 URL', 'err');
          return;
        }
        if (!wantAudio) payload.media_type = isVideoFile(pickedMedia) ? 'video' : 'image';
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
        if (!wantAudio && /\.(mp4|mov|m4v|webm|mkv|avi|flv|wmv|mpe?g|3gp)(\?|#|$)/i.test(source)) payload.media_type = 'video';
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

