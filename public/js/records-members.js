'use strict';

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

