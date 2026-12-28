'use strict';

// ---- 所有「填群友 / 玩家 / 群」的地方：都能直接选（输入即搜的下拉），也能手填 ----
  // 用法：给 <input> 加 data-pick="…"
  //   member 群友 · group 群 · groupcode 群号 · player MC 玩家 · guild 公会
  //   target 发送目标（群聊场景选群 / 私聊场景选群友）
  //   cmdTarget 命令控制台目标（按 cmdScene 切）· schedule 定时任务目标（按 schScene 切）
  // 联动：data-pick-name="inputId" 选中后把昵称填进另一个框；
  //       data-pick-uuid / data-pick-platform 选中玩家后顺带填 UUID / 平台。
  var PICK_OPEN = [];

  function placePickMenu(menu, input, minWidth) {
    if (!menu || menu.style.display === 'none') return;
    var rect = input.getBoundingClientRect();
    var width = Math.min(Math.max(rect.width, minWidth || 300), window.innerWidth - 16);
    var left = Math.min(Math.max(8, rect.left), window.innerWidth - width - 8);
    var height = Math.min(menu.scrollHeight || 240, 340);
    var top = rect.bottom + 4;
    if (top + height > window.innerHeight - 8 && rect.top > height + 12) top = rect.top - height - 4;
    menu.style.position = 'fixed';
    menu.style.zIndex = '9999';
    menu.style.left = left + 'px';
    menu.style.top = Math.max(8, top) + 'px';
    menu.style.width = width + 'px';
  }

  document.addEventListener('mousedown', function (event) {
    PICK_OPEN.forEach(function (entry) {
      if (!entry.menu || entry.menu.style.display === 'none') return;
      if (entry.menu.contains(event.target) || entry.input === event.target) return;
      entry.close();
    });
  }, true);
  document.addEventListener('scroll', function (event) {
    var target = event.target;
    if (target && target.classList && target.classList.contains('picker-menu')) return;
    PICK_OPEN.forEach(function (entry) {
      if (entry.menu && entry.menu.style.display !== 'none') entry.close();
    });
  }, true);
  window.addEventListener('resize', function () {
    PICK_OPEN.forEach(function (entry) {
      if (entry.menu && entry.menu.style.display !== 'none') placePickMenu(entry.menu, entry.input, 300);
    });
  });

  function pickMemberName(item) {
    return item.name || item.groupName || item.c2cName || '某位群友';
  }

  function groupPickLabel(g) {
    return g.displayName || g.name || ('群 ' + String(g.groupOpenid || '').slice(-6));
  }

  function pickRowHtml(kind, item) {
    var name = '';
    var tags = '';
    var meta = '';
    if (kind === 'member') {
      name = pickMemberName(item);
      var groups = String(item.groupNames || '').split('|').filter(Boolean);
      if (groups.length) {
        tags += '<span class="tag">' + esc(groups[0]) + '</span>';
        if (groups.length > 1) tags += '<span class="tag">+' + (groups.length - 1) + '</span>';
      }
      if (item.c2cName) tags += '<span class="tag orange">私聊</span>';
      if (item.gameName) tags += '<span class="tag green">' + esc(item.gameName) + '</span>';
      meta = (item.messageCount ? item.messageCount + ' 条' : '没发过言') +
        (item.lastSeen ? ' · ' + esc(String(item.lastSeen).slice(5, 16)) : '');
    } else if (kind === 'group' || kind === 'groupcode') {
      name = groupPickLabel(item);
      if (item.groupCode) tags += '<span class="tag">群号 ' + esc(item.groupCode) + '</span>';
      meta = kind === 'groupcode'
        ? (item.memberCount || 0) + ' 人'
        : (item.memberCount || 0) + ' 人 · …' + String(item.groupOpenid || '').slice(-6);
    } else if (kind === 'player') {
      name = item.name || '';
      tags += '<span class="tag ' + (item.platform === 'bedrock' ? 'orange' : 'green') + '">' +
        (item.platform === 'bedrock' ? '基岩' : 'Java') + '</span>';
      meta = [item.note, item.uuid ? String(item.uuid).slice(0, 8) : ''].filter(Boolean).join(' · ');
    } else if (kind === 'guild') {
      name = item.name || '';
      meta = (item.memberCount || 0) + ' 人' + (item.ownerName ? ' · 会长 ' + item.ownerName : '');
    }
    return '<span class="picker-name">' + esc(name) + '</span>' + tags +
      (meta ? '<span class="picker-meta">' + esc(meta) + '</span>' : '');
  }

  async function fetchPickRows(kind, keyword, state) {
    var kw = String(keyword || '').trim();
    if (kind === 'member') {
      var scope = (state && state.scopeValue === 'c2c') ? '&scene=c2c' : '&status=active';
      var data = await api('/api/members/search?limit=30&q=' + encodeURIComponent(kw) + scope);
      return data.members || [];
    }
    if (kind === 'group' || kind === 'groupcode') {
      var groups = await fetchGroups();
      var needle = kw.toLowerCase();
      return groups.filter(function (g) {
        if (kind === 'groupcode' && !g.groupCode) return false;
        if (!needle) return true;
        return (groupPickLabel(g) + ' ' + (g.groupOpenid || '') + ' ' + (g.groupCode || ''))
          .toLowerCase().indexOf(needle) >= 0;
      });
    }
    if (kind === 'guild') {
      var gd = await api('/api/guilds?limit=200');
      var list = gd.guilds || [];
      var lower = kw.toLowerCase();
      return list.filter(function (g) {
        if (!lower) return true;
        return (String(g.name || '') + ' ' + String(g.ownerName || '')).toLowerCase().indexOf(lower) >= 0;
      });
    }
    if (kind === 'player') return await fetchPlayerPickRows(kw);
    return [];
  }

  async function fetchPlayerPickRows(kw) {
    var rows = [];
    var seen = {};
    function push(name, platform, uuid, note) {
      if (!name) return;
      var key = String(name).toLowerCase();
      if (seen[key]) return;
      seen[key] = 1;
      rows.push({ name: String(name), platform: platform || 'java', uuid: uuid || '', note: note || '' });
    }
    try {
      var bd = await api('/api/mc/bindings?limit=500');
      (bd.bindings || []).forEach(function (b) {
        push(b.playerName, b.platform, b.uuid, b.memberName ? ('已绑定 ' + b.memberName) : '已绑定');
      });
    } catch (error) { /* 读不到绑定表也能手填 */ }
    if (kw) {
      try {
        var found = await api('/api/server/psearch?q=' + encodeURIComponent(kw));
        (found.rows || []).forEach(function (p) {
          push(p.name, p.platform, p.uuid, p.nickname ? ('昵称 ' + p.nickname) : 'Plan 玩家');
        });
      } catch (error) { /* Plan 没开就只列本地绑定过的玩家 */ }
    }
    var needle = kw.toLowerCase();
    return rows.filter(function (r) { return !needle || r.name.toLowerCase().indexOf(needle) >= 0; }).slice(0, 40);
  }

  var PICK_AFTER = {
    sendOpenid: function () { renderSendTargets(); },
    svPlayerQuery: function () { var btn = $('svPlayerSearch'); if (btn) btn.click(); },
    gachaUser: function () { loadGachaLogs(); },
    schOpenid: function (item, state) {
      if (!$('schFormHint')) return;
      if (state.kind === 'group') $('schFormHint').textContent = '已选群聊：' + groupPickLabel(item);
      else $('schFormHint').textContent = '已选群友：' + pickMemberName(item);
    },
    mcBindQq: function (item) {
      var nameEl = $('mcBindName');
      if (nameEl && !nameEl.value.trim() && item.gameName) nameEl.value = item.gameName;
    }
  };

  function attachAnyPicker(input, resolver) {
    var menu = document.createElement('div');
    menu.className = 'picker-menu pf-float';
    menu.style.display = 'none';
    document.body.appendChild(menu);
    var items = [];
    var active = -1;
    var seq = 0;
    var timer = 0;
    var state = resolver();

    function close() { menu.style.display = 'none'; menu.innerHTML = ''; active = -1; }
    function paint() {
      if (!items.length) {
        menu.innerHTML = '<div class="picker-empty">没找到匹配的，直接手填也可以</div>';
        menu.style.display = 'block';
        return;
      }
      menu.innerHTML = '<div class="picker-head"><span>找到 ' + items.length + ' 项</span><span>↑↓ 选 · 回车确认 · 也能手填</span></div>' +
        items.map(function (item, i) {
          return '<button type="button" class="picker-opt' + (i === active ? ' active' : '') + '" data-idx="' + i + '">' +
            pickRowHtml(state.kind, item) + '</button>';
        }).join('');
      menu.style.display = 'block';
      placePickMenu(menu, input, 300);
    }
    function load() {
      var mine = ++seq;
      Promise.resolve(fetchPickRows(state.kind, input.value.trim(), state)).then(function (rows) {
        if (mine !== seq) return;
        items = rows || [];
        active = items.length ? 0 : -1;
        paint();
      }).catch(function (error) {
        if (mine !== seq) return;
        items = [];
        menu.innerHTML = '<div class="picker-empty">' + esc((error && error.message) || '读取失败，直接手填也可以') + '</div>';
        menu.style.display = 'block';
        placePickMenu(menu, input, 300);
      });
    }
    function pick(index) {
      var item = items[index];
      if (!item) return;
      close();
      if (state.kind === 'member') {
        input.value = item.openid || '';
        var nameId = input.getAttribute('data-pick-name');
        if (nameId && $(nameId)) $(nameId).value = pickMemberName(item);
      } else if (state.kind === 'group') {
        input.value = item.groupOpenid || '';
      } else if (state.kind === 'groupcode') {
        input.value = item.groupCode || '';
        rememberQunGroupCode();
        var sel = $('qunGroup');
        if (sel) {
          for (var i = 0; i < sel.options.length; i += 1) {
            if (sel.options[i].value === item.groupOpenid) { sel.selectedIndex = i; break; }
          }
        }
      } else if (state.kind === 'player') {
        input.value = item.name || '';
        var uuidId = input.getAttribute('data-pick-uuid');
        if (uuidId && $(uuidId) && item.uuid) $(uuidId).value = item.uuid;
        var platId = input.getAttribute('data-pick-platform');
        if (platId && $(platId) && item.platform) $(platId).value = item.platform;
      } else if (state.kind === 'guild') {
        input.value = item.name || '';
      }
      if (PICK_AFTER[input.id]) PICK_AFTER[input.id](item, state);
    }
    function open() { state = resolver(); load(); }

    input.addEventListener('focus', open);
    input.addEventListener('click', function () { if (menu.style.display === 'none') open(); });
    input.addEventListener('input', function () {
      clearTimeout(timer);
      timer = setTimeout(open, 160);
    });
    input.addEventListener('keydown', function (event) {
      if (menu.style.display === 'none') return;
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        if (!items.length) return;
        event.preventDefault();
        active = (active + (event.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
        paint();
        var box = menu.querySelector('.picker-opt.active');
        if (box) box.scrollIntoView({ block: 'nearest' });
        return;
      }
      if (event.key === 'Enter') {
        if (active >= 0 && items[active]) { event.preventDefault(); pick(active); }
        return;
      }
      if (event.key === 'Escape') close();
    });
    menu.addEventListener('mousedown', function (event) {
      var btn = event.target.closest('[data-idx]');
      if (!btn) return;
      event.preventDefault();
      pick(Number(btn.getAttribute('data-idx')));
    });
    var obs = new MutationObserver(function () { if (menu.style.display === 'block') placePickMenu(menu, input, 300); });
    obs.observe(menu, { attributes: true, attributeFilter: ['style'], childList: true });
    PICK_OPEN.push({ input: input, menu: menu, close: close });
    return { open: open, close: close };
  }

  function resolvePick(input) {
    var kind = input.getAttribute('data-pick');
    if (kind === 'target') {
      return currentSendScene() === 'group' ? { kind: 'group' } : { kind: 'member', scopeValue: 'c2c' };
    }
    if (kind === 'cmdTarget') {
      return cmdSceneValue() === 'group' ? { kind: 'group' } : { kind: 'member', scopeValue: 'c2c' };
    }
    if (kind === 'schedule') {
      return ($('schScene') && $('schScene').value === 'group') ? { kind: 'group' } : { kind: 'member', scopeValue: 'c2c' };
    }
    return { kind: kind };
  }

  // 任何带 data-pick 的输入框（含之后动态生成的）一聚焦就挂上候选下拉
  document.addEventListener('focusin', function (event) {
    var input = event.target;
    if (!input || input.tagName !== 'INPUT' || !input.getAttribute) return;
    if (!input.getAttribute('data-pick')) return;
    PICK_OPEN = PICK_OPEN.filter(function (entry) { return entry.input && entry.input.isConnected; });
    // 焦点换到别的框（Tab 键 / 脚本 focus 不会触发 mousedown）：把之前打开的下拉先收起来
    PICK_OPEN.forEach(function (entry) {
      if (entry.input !== input && entry.menu && entry.menu.style.display !== 'none') entry.close();
    });
    if (input.__pickAttached) return;
    input.__pickAttached = true;
    var handle = attachAnyPicker(input, function () { return resolvePick(input); });
    handle.open();
  });

  function wireGuildPicker() {
    if (!guildState.adding || !guildState.detail) return;
    var input = $('guildPickInput');
    var menu = $('guildPickMenu');
    if (!input || !menu) return;
    var scope = $('guildPickScope');
    if (scope) fillGroupSelect(scope, '全部群聊与私聊');
    guildState.picker = createMemberPicker({
      input: input,
      menu: menu,
      scope: scope,
      onPick: function (item) {
        if (item.guildId) {
          showAlert('「' + (item.name || 'TA') + '」已经在「' + (item.guildName || '别的公会') + '」里了', 'err');
          return;
        }
        api('/api/guild/member/add', {
          method: 'POST',
          body: JSON.stringify({ id: guildState.detail.guild.id, openid: item.openid })
        }).then(function (result) {
          showAlert(result.message || '已加入');
          guildState.adding = false;
          return loadGuildDetail(guildState.detail.guild.id);
        }).catch(function (error) { showAlert(error.message, 'err'); });
      }
    });
    guildState.picker.focus();
  }

  function guildPost(path, body) {
    return api(path, { method: 'POST', body: JSON.stringify(body) })
      .then(function (result) {
        showAlert(result.message || '已保存');
        guildState.editing = false;
        return loadGuilds();
      })
      .catch(function (error) { showAlert(error.message, 'err'); });
  }

  function saveGuildEdit() {
    var data = guildState.detail;
    if (!data) return;
    var name = ($('geName').value || '').trim();
    var desc = ($('geDesc').value || '').trim();
    var notice = ($('geNotice').value || '').trim();
    if (name.length < 2 || name.length > 16) { showAlert('公会名要 2~16 个字', 'err'); return; }
    if (desc.length > 500) { showAlert('公会介绍最多 500 字', 'err'); return; }
    if (notice.length > 500) { showAlert('公告最多 500 字', 'err'); return; }
    guildPost('/api/guild/update', {
      id: data.guild.id,
      name: name,
      description: desc,
      notice: notice,
      joinMode: $('geMode').value,
      publishNotice: $('gePublish').checked && !!notice,
      atAll: $('geAtAll').checked
    });
  }

  function guildWarReload() {
    return loadGuildDetail(guildState.selected);
  }

  function guildWarPost(path, body) {
    return api(path, { method: 'POST', body: JSON.stringify(body) })
      .then(function (result) {
        showAlert(result.message || '已保存');
        return guildWarReload();
      })
      .catch(function (error) { showAlert(error.message, 'err'); });
  }

  async function onGuildDetailClick(event) {
    var btn = event.target.closest('button');
    if (!btn || !guildState.detail) return;
    var guild = guildState.detail.guild;
    var war = (guildState.war && guildState.war.war) || null;
    if (btn.hasAttribute('data-gwar-tab')) {
      guildState.warTab = btn.getAttribute('data-gwar-tab');
      renderGuildDetail();
      return;
    }
    if (btn.hasAttribute('data-gwar-refresh')) { guildWarReload(); return; }
    if (btn.hasAttribute('data-gwar-open')) {
      var hoursEl = $('gwarOpenHours');
      var hours = Math.max(1, Math.min(168, Number(hoursEl ? hoursEl.value : 24) || 24));
      guildWarPost('/api/guild/war/open', { guildId: guild.id, hours: hours });
      return;
    }
    if (btn.hasAttribute('data-gwar-challenge')) {
      var nameEl = $('gwarChallengeName');
      var target = (nameEl ? nameEl.value : await uiPrompt('要约战的公会名：') || '').trim();
      if (!target) { showAlert('先填公会名', 'err'); return; }
      guildWarPost('/api/guild/war/open', { guildId: guild.id, target: target });
      return;
    }
    if (btn.hasAttribute('data-gwar-match')) {
      if (!await uiConfirm('把报名截止时间提前到现在，并立即匹配对手？')) return;
      guildWarPost('/api/guild/war/match', {});
      return;
    }
    if (btn.hasAttribute('data-gwar-settle')) {
      if (!war || !await uiConfirm('提前结算这场战事？未夺的据点会按当前战功判给高的一方。')) return;
      guildWarPost('/api/guild/war/settle', { warId: war.id });
      return;
    }
    if (btn.hasAttribute('data-gwar-signup')) {
      var memberEl = $('gwarSignMember');
      var laneEl = $('gwarSignLane');
      var openid = memberEl ? memberEl.value : '';
      if (!openid) { showAlert('先选一个成员', 'err'); return; }
      guildState.warSignMember = openid;
      guildState.warSignLane = laneEl ? laneEl.value : 'center';
      guildWarPost('/api/guild/war/signup', { guildId: guild.id, openid: openid, lane: guildState.warSignLane });
      return;
    }
    if (btn.hasAttribute('data-gwar-remove')) {
      var removeEl = $('gwarSignMember');
      var removeOpenid = removeEl ? removeEl.value : '';
      if (!removeOpenid) { showAlert('先选一个成员', 'err'); return; }
      var removeOpt = removeEl.selectedOptions && removeEl.selectedOptions[0];
      var removeName = removeOpt ? (removeOpt.textContent || '').trim() : '';
      if (!await uiConfirm('确定把' + (removeName ? '「' + removeName + '」' : '选中的成员') + '从公会战报名名单里移出吗？')) return;
      guildWarPost('/api/guild/war/cancel', { guildId: guild.id, openid: removeOpenid });
      return;
    }
    if (btn.hasAttribute('data-gwar-score')) {
      var targetOpenid = btn.getAttribute('data-gwar-score') || '';
      var input = await uiPrompt('补录多少战功？（正数，会记进 TA 所在的那一路）');
      if (input === null) return;
      var points = Math.trunc(Number(input));
      if (!isFinite(points) || points <= 0) { showAlert('战功要填正数', 'err'); return; }
      guildWarPost('/api/guild/war/score', { warId: war ? war.id : 0, openid: targetOpenid, points: points, note: '网页补录' });
      return;
    }
    if (btn.hasAttribute('data-gwar-mission-load')) {
      var missionEl = $('gwarMissionMember');
      guildState.warOpenid = missionEl ? missionEl.value : '';
      guildWarReload();
      return;
    }
    if (btn.hasAttribute('data-gwar-mission')) {
      var code = btn.getAttribute('data-gwar-mission') || '';
      guildWarPost('/api/guild/war/mission', { guildId: guild.id, openid: guildState.warOpenid, code: code });
      return;
    }
    if (btn.hasAttribute('data-gwar-season')) {
      var seasonName = await uiPrompt('新赛季名称（留空自动叫「第 N 赛季」）：', '') || '';
      if (!await uiConfirm('确定结束当前赛季、开启新赛季？所有公会的赛季积分从 0 重算。')) return;
      guildWarPost('/api/guild/war/season', { name: seasonName });
      return;
    }
    if (btn.hasAttribute('data-gedit')) { guildState.editing = true; renderGuildDetail(); return; }
    if (btn.hasAttribute('data-gcancel')) { guildState.editing = false; renderGuildDetail(); return; }
    if (btn.hasAttribute('data-gadd')) { guildState.adding = true; guildState.editing = false; renderGuildDetail(); return; }
    if (btn.hasAttribute('data-gaddclose')) { guildState.adding = false; renderGuildDetail(); return; }
    if (btn.hasAttribute('data-gsync')) {
      btn.disabled = true;
      btn.textContent = '同步中…';
      api('/api/members/sync', { method: 'POST', body: JSON.stringify({}) })
        .then(function (result) {
          showAlert('官方拉到 ' + result.fetched + ' 人，新补进本地 ' + result.added + ' 人');
          if (guildState.picker) guildState.picker.search();
        })
        .catch(function (error) { showAlert(error.message, 'err'); })
        .then(function () { btn.disabled = false; btn.textContent = '同步官方群成员'; });
      return;
    }
    if (btn.hasAttribute('data-gsave')) { saveGuildEdit(); return; }
    if (btn.hasAttribute('data-gdel')) {
      var typed = await uiPrompt('解散「' + guild.name + '」会清掉成员、公告和历史，且无法恢复。\n请输入公会名确认：');
      if (typed === null) return;
      if (typed.trim() !== guild.name) { showAlert('名字不对，没解散', 'err'); return; }
      guildPost('/api/guild/delete', { id: guild.id, confirm: typed.trim() });
      return;
    }
    var openid = btn.getAttribute('data-gopenid') || '';
    if (!openid) return;
    if (btn.hasAttribute('data-greq')) {
      guildPost('/api/guild/request/handle', { id: guild.id, openid: openid, approve: btn.getAttribute('data-greq') === '1' });
      return;
    }
    var act = btn.getAttribute('data-gact');
    if (!act) return;
    if (act === 'remove' && !await uiConfirm('把 TA 移出公会？TA 的贡献记录会一起清掉。')) return;
    if (act === 'transfer' && !await uiConfirm('把会长转给 TA？你会变成普通成员。')) return;
    var path = act === 'remove' ? '/api/guild/member/remove'
      : act === 'transfer' ? '/api/guild/member/transfer'
        : '/api/guild/member/role';
    var body = { id: guild.id, openid: openid };
    if (act === 'vice' || act === 'member') body.role = act;
    guildPost(path, body);
  }

  function startLogTimer() {
    stopLogTimer();
    if (!$('logAuto').checked) return;
    logTimer = setInterval(function () {
      if (recordPage.log === 0 && !document.hidden) loadLogs(0);
    }, 3000);
  }
  function stopLogTimer() { if (logTimer) { clearInterval(logTimer); logTimer = null; } }

