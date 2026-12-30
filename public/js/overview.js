'use strict';

  function fmtDuration(ms) {
    if (!Number.isFinite(ms) || ms < 0) return '—';
    var s = Math.floor(ms / 1000);
    var d = Math.floor(s / 86400); s -= d * 86400;
    var h = Math.floor(s / 3600); s -= h * 3600;
    var m = Math.floor(s / 60); s -= m * 60;
    if (d) return d + '天 ' + h + '小时';
    if (h) return h + '小时 ' + m + '分';
    if (m) return m + '分 ' + s + '秒';
    return s + '秒';
  }

  // ---------- 分段连续刷屏：可增删多段、改窗口/条数/禁言秒数 ----------
  var FLOOD_DEMO = [
    { minutes: 3, count: 4, muteSeconds: 60 },
    { minutes: 10, count: 6, muteSeconds: 300 }
  ];

  function floodRowHtml(tier, idx) {
    return '<div class="flood-tier-row" data-flood-idx="' + idx + '">'
      + '<span class="hint">第 ' + (idx + 1) + ' 段</span>'
      + '<input type="number" class="flood-min" min="1" max="1440" value="' + esc(tier.minutes) + '" title="时间窗口（分钟）"> <span class="hint">分钟内连发</span>'
      + '<input type="number" class="flood-cnt" min="2" max="200" value="' + esc(tier.count) + '" title="条数阈值"> <span class="hint">条 → 禁言</span>'
      + '<input type="number" class="flood-sec" min="1" max="2592000" value="' + esc(tier.muteSeconds) + '" title="禁言秒数"> <span class="hint">秒</span>'
      + '<button class="flood-tier-del" type="button" data-flood-del="' + idx + '" title="删除这一段">×</button></div>';
  }

  function renderFloodTiers(tiers) {
    var box = $('setFloodTiers');
    if (!box) return;
    box.innerHTML = (tiers || []).map(floodRowHtml).join('')
      || '<div class="hint">还没有分段规则（只有「连续重复」与「1 分钟频率」生效）</div>';
  }

  function collectFloodTiers() {
    var box = $('setFloodTiers');
    if (!box) return [];
    return Array.prototype.slice.call(box.querySelectorAll('.flood-tier-row')).map(function (row) {
      return {
        minutes: Number(row.querySelector('.flood-min').value),
        count: Number(row.querySelector('.flood-cnt').value),
        muteSeconds: Number(row.querySelector('.flood-sec').value)
      };
    });
  }

  function pushFloodTier(tier) {
    var list = collectFloodTiers();
    if (list.length >= 10) { showAlert('最多添加 10 段', 'err'); return; }
    list.push(tier);
    renderFloodTiers(list);
  }

  function initFloodTiers() {
    var box = $('setFloodTiers');
    if (!box) return;
    box.onclick = async function (event) {
      var btn = event.target.closest('[data-flood-del]');
      if (!btn) return;
      var list = collectFloodTiers();
      var idx = Number(btn.dataset.floodDel);
      var t = list[idx];
      if (!t) return;
      if (!await uiConfirm('删除第 ' + (idx + 1) + ' 段（' + t.minutes + ' 分钟 ' + t.count + ' 条）？')) return;
      list.splice(idx, 1);
      renderFloodTiers(list);
    };
    var add = $('setFloodAddBtn');
    if (add) add.onclick = function () { pushFloodTier({ minutes: 3, count: 4, muteSeconds: Number($('setRepeatMute').value) || 300 }); };
    var demo = $('setFloodDemoBtn');
    if (demo) demo.onclick = function () { renderFloodTiers(FLOOD_DEMO.map(function (t) { return Object.assign({}, t); })); };
  }

  async function loadOverview() {
    try {
      var data = await api('/api/overview');
      $('statConn').textContent = data.connected ? '在线' : '离线';
      $('statConn').style.color = data.connected ? 'var(--accent)' : 'var(--red)';
      $('statUptime').textContent = fmtDuration(data.uptimeMs);
      $('statEvents').textContent = String(data.eventCount);
      $('statCommands').textContent = String(data.commandCount);
      $('statCheckins').textContent = String(data.checkinCount);
      $('statCountdowns').textContent = String(data.countdownCount);
      $('statMessages').textContent = String(data.messageCount ?? 0);
      $('statMembers').textContent = String(data.memberCount ?? 0);
      $('statLogs').textContent = String(data.logCount ?? 0);
      $('statMcBindings').textContent = String(data.mcBindingCount ?? 0);
      $('statusDot').className = 'dot ' + (data.connected ? 'on' : 'off');
      $('statusText').textContent = data.connected ? '网关在线' : '网关离线';

      var c = data.config;
      var items = [
        ['AppID', c.appId], ['接口域名', c.apiBase],
        ['HTTP 监听', c.httpHost + ':' + c.httpPort], ['访问校验', c.authEnabled ? '已开启' : '未开启'],
        ['事件订阅', c.intentNames.join(', ')], ['分片', String(c.shard || '默认')],
        ['命令前缀', c.commandPrefix], ['日志级别', c.logLevel],
        ['数据库', c.db && c.db.enabled ? c.db.host + ':' + c.db.port + '/' + c.db.database : '未启用'],
        ['表前缀', c.db ? c.db.tablePrefix : '—'],
        ['MC 默认名额', c.mc ? ('Java ' + c.mc.defaultJava + ' / 基岩 ' + c.mc.defaultBedrock) : '—'],
        ['群白名单', c.allowedGroups.length ? c.allowedGroups.join(', ') : '（空，不限制）'],
        ['管理员', c.adminUsers.length ? c.adminUsers.length + ' 人（见 .env 配置）' : '（空）'],
        ['入群欢迎', c.welcomeEnabled ? '开启' : '关闭'], ['运行模式', c.dryRun ? 'dry-run' : '正常']
      ];
      $('configList').innerHTML = items.map(function (item) {
        return '<div class="config-item"><span>' + esc(item[0]) + '</span><span class="mono">' + esc(item[1]) + '</span></div>';
      }).join('');
      await loadModules();
    } catch (error) { showAlert(error.message, 'err'); }
  }

  // ---- 功能模块总览（单一事实来源：src/modules/catalog.ts） ----
  async function loadModules() {
    try {
      var data = await api('/api/modules');
      var t = data.totals || {};
      $('moduleSummary').textContent = '共 ' + (t.modules || 0) + ' 个模块 · ' + (t.commands || 0) +
        ' 条命令 · ' + (t.tabs || 0) + ' 个后台页 · ' + (t.scripts || 0) + ' 个前端脚本 · ' + (t.tables || 0) + ' 张表' +
        (data.errors && data.errors.length ? ' · ⚠ ' + data.errors.length + ' 项架构不一致' : ' · ✅ 架构校验通过');
      $('moduleList').innerHTML = (data.modules || []).map(function (m) {
        return '<div class="config-item"><span><b>' + esc(m.title) + '</b> <span class="hint">' + esc(m.id) + '</span></span>' +
          '<span class="hint">' + m.counts.commands + ' 命令 · ' + m.counts.apiPatterns + ' 路由 · ' +
          m.counts.tabs + ' 页 · ' + m.counts.scripts + ' 脚本 · ' + m.counts.tables + ' 表</span></div>';
      }).join('');
    } catch (error) { showAlert(error.message, 'err'); }
  }

  // ---- 可调参数（闲聊 / 大模型 / 小游戏）：改完即时生效，值存 bot_settings ----
  var aiKeyClear = false;
  var aiKeyHintText = '';
  function fmtSettingTime(text) {
    if (!text) return '';
    return String(text).replace('T', ' ').replace(/\.\d+/, '').replace('Z', '').trim();
  }

  function fillSettings(data) {
    var s = data.settings, state = $('settingsState');
    $('setChatEnabled').value = s.chat.enabled ? '1' : '0';
    $('setChatNickname').value = s.chat.nickname;
    $('setChatRate').value = String(Math.round(s.chat.rate * 1000) / 10);
    $('setChatCooldown').value = String(Math.round(s.chat.cooldownMs / 1000));
    $('setChatUserCooldown').value = String(Math.round(s.chat.userCooldownMs / 1000));
    $('setChatUseAi').value = s.chat.useAi ? '1' : '0';
    $('setChatPrompt').value = s.chat.systemPrompt;
    $('setAiEnabled').value = s.ai.enabled ? '1' : '0';
    $('setAiAuto').value = s.ai.autoReply ? '1' : '0';
    $('setAiBase').value = s.ai.baseUrl;
    $('setAiModel').value = s.ai.model;
    $('setAiHistory').value = String(s.ai.maxHistory);
    $('setAiTimeout').value = String(Math.round(s.ai.timeoutMs / 1000));
    $('setAiPrompt').value = s.ai.systemPrompt;
    aiKeyClear = false;
    $('setAiKey').value = '';
    $('setAiKey').disabled = false;
    $('setAiKeyClear').textContent = '清除已保存的 Key';
    aiKeyHintText = s.ai.apiKeySet
      ? '已保存：' + s.ai.apiKeyHint + '（留空不修改；密钥不会回显）'
      : '未配置：填一个才能用 AI';
    $('setAiKeyHint').textContent = aiKeyHintText;
    $('setGachaCost').value = String(s.games.gachaCost);
    $('setGachaDaily').value = String(s.games.gachaDailyLimit);
    $('setFishDaily').value = String(s.games.fishDailyLimit);
    $('setRepeatEnabled').value = s.repeat.enabled ? '1' : '0';
    $('setRepeatCount').value = String(s.repeat.repeatCount);
    $('setMuteKeywords').value = (s.repeat.keywords || []).join('\n');
    $('setRepeatMute').value = String(s.repeat.muteSeconds);
    renderFloodTiers((s.repeat && s.repeat.floodTiers) || []);
    $('setWordcloudBlocked').value = ((s.wordcloud && s.wordcloud.blocked) || []).join('\n');
    if (data.customized) {
      state.textContent = '已自定义' + (data.updatedAt ? ' · ' + fmtSettingTime(data.updatedAt) + ' 修改' : '');
      state.style.color = 'var(--accent)';
    } else {
      state.textContent = '当前为 .env 默认值';
      state.style.color = '';
    }
    $('settingsHint').textContent = data.persisted === false
      ? '数据库未启用：改动只在本次运行生效，重启会回到 .env 默认值。'
      : '保存后立即生效，不用重启机器人；改过的值写进 MySQL（bot_settings），重启也不会丢。';
  }

  async function loadSettings() {
    try { fillSettings(await api('/api/settings')); } catch (error) { showAlert(error.message, 'err'); }
  }

  function settingsPayload() {
    var payload = {
      chat: {
        enabled: $('setChatEnabled').value === '1',
        nickname: $('setChatNickname').value.trim(),
        rate: Math.round(Number($('setChatRate').value) * 10) / 1000,
        cooldownMs: Math.round(Number($('setChatCooldown').value) * 1000),
        userCooldownMs: Math.round(Number($('setChatUserCooldown').value) * 1000),
        useAi: $('setChatUseAi').value === '1',
        systemPrompt: $('setChatPrompt').value.trim()
      },
      ai: {
        enabled: $('setAiEnabled').value === '1',
        autoReply: $('setAiAuto').value === '1',
        baseUrl: $('setAiBase').value.trim(),
        model: $('setAiModel').value.trim(),
        maxHistory: Number($('setAiHistory').value),
        timeoutMs: Math.round(Number($('setAiTimeout').value) * 1000),
        systemPrompt: $('setAiPrompt').value.trim(),
        clearApiKey: aiKeyClear
      },
      games: {
        gachaCost: Number($('setGachaCost').value),
        gachaDailyLimit: Number($('setGachaDaily').value),
        fishDailyLimit: Number($('setFishDaily').value)
      },
      repeat: {
        enabled: $('setRepeatEnabled').value === '1',
        repeatCount: Number($('setRepeatCount').value),
        keywords: $('setMuteKeywords').value,
        muteSeconds: Number($('setRepeatMute').value),
        floodTiers: collectFloodTiers()
      },
      wordcloud: {
        blocked: $('setWordcloudBlocked').value
      }
    };
    var key = $('setAiKey').value.trim();
    if (key) payload.ai.apiKey = key;
    return payload;
  }

  async function saveSettings() {
    var res = await api('/api/settings', { method: 'POST', body: JSON.stringify(settingsPayload()) });
    fillSettings({ settings: res.settings, customized: true, updatedAt: res.updatedAt, persisted: res.persisted });
    return res;
  }

  $('settingsForm').onsubmit = async function (event) {
    event.preventDefault();
    try {
      await saveSettings();
      showAlert('参数已保存并生效');
    } catch (error) { showAlert(error.message, 'err'); }
  };

  $('setAiKeyClear').onclick = function () {
    aiKeyClear = !aiKeyClear;
    $('setAiKey').value = '';
    $('setAiKey').disabled = aiKeyClear;
    $('setAiKeyClear').textContent = aiKeyClear ? '取消清除' : '清除已保存的 Key';
    $('setAiKeyHint').textContent = aiKeyClear ? '保存后 API Key 会被清空，AI 需要重新配置' : aiKeyHintText;
  };

  $('aiTestBtn').onclick = async function () {
    var btn = $('aiTestBtn');
    btn.disabled = true;
    btn.textContent = '测试中…';
    try {
      await saveSettings();
      var test = await api('/api/settings/ai/test', { method: 'POST' });
      showAlert('连接成功 · ' + test.model + ' 回复：' + test.reply);
    } catch (error) {
      showAlert(error.message, 'err');
    } finally {
      btn.disabled = false;
      btn.textContent = '测试连接';
    }
  };

  initFloodTiers();
  $('settingsReloadBtn').onclick = loadSettings;
  $('settingsResetBtn').onclick = async function () {
    if (!await uiConfirm('恢复成 .env / 代码里的默认值？当前自定义的参数会被覆盖。')) return;
    try {
      var res = await api('/api/settings/reset', { method: 'POST' });
      fillSettings({ settings: res.settings, customized: false, updatedAt: '', persisted: res.persisted });
      showAlert('已恢复默认值');
    } catch (error) { showAlert(error.message, 'err'); }
  };

  var cmdHistory = [];
  var cmdHistoryIndex = 0;
