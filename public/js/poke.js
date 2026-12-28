'use strict';

// 群玩法 → 👆 戳一戳：配置 / 抽一条预览 / 自定义文案 / 全部文案库 / 屏蔽管理
var pokeState = {
  settings: null,
  stats: null,
  categories: [],
  streaks: [],
  groups: [],
  disabledCategories: [],
  libPage: 1,
  libSize: 20,
  libTotal: 0,
};

function $(id) { return document.getElementById(id); }
function esc(value) {
  return String(value == null ? '' : value).replace(/[&<>"']/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
  });
}
function setVal(id, value) { var el = $(id); if (el) el.value = value; }
function setText(id, value) { var el = $(id); if (el) el.textContent = value; }
function bind(id, fn) { var el = $(id); if (el) el.onclick = fn; }
function bindChange(id, fn) { var el = $(id); if (el) el.onchange = fn; }

function renderPokeCategories() {
  var box = $('pokeCatChips');
  if (!box) return;
  var disabled = new Set(pokeState.disabledCategories);
  box.innerHTML = pokeState.categories.map(function (cat) {
    var on = !disabled.has(cat.key);
    return '<button class="chip' + (on ? ' active' : '') + '" type="button" data-poke-cat="' + esc(cat.key) + '">' +
      esc(cat.label) + ' <span class="chip-count">' + cat.count + ' 条</span></button>';
  }).join('');
  box.querySelectorAll('[data-poke-cat]').forEach(function (btn) {
    btn.onclick = function () {
      var key = btn.getAttribute('data-poke-cat');
      var set = new Set(pokeState.disabledCategories);
      if (set.has(key)) set.delete(key); else set.add(key);
      pokeState.disabledCategories = Array.from(set);
      renderPokeCategories();
    };
  });
}

function renderPokeGroups() {
  var box = $('pokeGroups');
  if (!box) return;
  var picked = new Set((pokeState.settings && pokeState.settings.groups) || []);
  var known = new Set((pokeState.groups || []).map(function (g) { return g.groupOpenid; }));
  var extra = Array.from(picked).filter(function (id) { return !known.has(id); })
    .map(function (id) { return { groupOpenid: id, displayName: '未知群 ' + id.slice(-6) }; });
  var list = (pokeState.groups || []).concat(extra);
  if (!list.length) {
    box.innerHTML = '<span class="hint">还没见到任何群，去「消息记录 / 群目录」刷新一下再选</span>';
  } else {
    box.innerHTML = list.map(function (group) {
      var id = group.groupOpenid;
      var label = group.displayName || group.name || ('群 ' + id.slice(-6));
      return '<label title="' + esc(id) + '"><input type="checkbox" value="' + esc(id) + '"' +
        (picked.has(id) ? ' checked' : '') + '> ' + esc(label) + '</label>';
    }).join('');
  }
  setText('pokeGroupsHint', picked.size ? '已选 ' + picked.size + ' 个群' : '未勾选 = 所有群生效');
}

function renderPokeConfig() {
  var s = pokeState.settings;
  if (!s) return;
  setVal('pokeEnabled', s.enabled ? '1' : '0');
  setVal('pokeCooldownSec', String(s.cooldownSec));
  setVal('pokeStreakWindowSec', String(s.streakWindowSec));
  setVal('pokeGroupRateLimit', String(s.groupRateLimit));
  setVal('pokeStreakEnabled', s.streakEnabled ? '1' : '0');
  setVal('pokeRareEnabled', s.rareEnabled ? '1' : '0');
  setVal('pokeStreakMuteEnabled', s.streakMuteEnabled ? '1' : '0');
  setVal('pokeStreakMuteCount', String(s.streakMuteCount));
  setVal('pokeStreakMuteSeconds', String(s.streakMuteSeconds));
  pokeState.disabledCategories = (s.disabledCategories || []).slice();
  renderPokeCategories();
  renderPokeGroups();
}

function pokePickedGroups() {
  var box = $('pokeGroups');
  return box ? Array.prototype.slice.call(box.querySelectorAll('input[type="checkbox"]:checked'))
    .map(function (input) { return input.value; }) : [];
}

async function ensurePokeGroups() {
  try {
    var data = await api('/api/groups');
    pokeState.groups = data.groups || [];
    renderPokeGroups();
  } catch (error) { /* 群列表拉取失败时保留已有勾选 */ }
}

function renderPokeStats() {
  var st = pokeState.stats;
  var s = pokeState.settings;
  if (!st) return;
  setText('pokeStatTotal', String(st.total - st.custom));
  setText('pokeStatActive', '可用 ' + st.active + ' 条 · 屏蔽 ' + st.blocked + ' 条');
  setText('pokeStatEnabled', String(st.active));
  var enabledCats = pokeState.categories.filter(function (c) { return c.enabled; }).length;
  setText('pokeStatCategories', '启用 ' + enabledCats + ' / ' + pokeState.categories.length + ' 个分类');
  setText('pokeStatCustom', String(st.custom));
  setText('pokeStatBlocked', '屏蔽 ' + st.blocked + ' 条');
  setText('pokeStatStreak', String(st.streak));
  setText('pokeStatCooldown', '冷却 ' + (s ? s.cooldownSec : '—') + ' 秒 · 生效群 ' +
    (s && s.groups.length ? s.groups.length + ' 个' : '所有群'));
  setText('pokeState', st.active + ' 条可用 · ' + st.streak + ' 条连戳彩蛋');
}

function renderPokeLibCategories() {
  var sel = $('pokeLibCat');
  if (!sel) return;
  var current = sel.value;
  sel.innerHTML = '<option value="">全部分类</option><option value="custom">自定义</option>' +
    pokeState.categories.map(function (c) {
      return '<option value="' + esc(c.key) + '">' + esc(c.label) + ' (' + c.count + ')</option>';
    }).join('');
  if (Array.from(sel.options).some(function (o) { return o.value === current; })) sel.value = current;
}

async function loadPoke() {
  try {
    var data = await api('/api/poke/overview');
    pokeState.settings = data.settings;
    pokeState.stats = data.stats;
    pokeState.categories = data.categories || [];
    pokeState.streaks = data.streaks || [];
    await ensurePokeGroups();
    renderPokeConfig();
    renderPokeStats();
    renderPokeLibCategories();
    await Promise.all([loadPokeLibrary(), loadPokeBlocked()]);
  } catch (error) {
    showAlert('加载戳一戳配置失败：' + error.message, 'err');
  }
}

async function loadPokeLibrary() {
  var catSel = $('pokeLibCat');
  var statusSel = $('pokeLibStatus');
  var searchSel = $('pokeLibSearch');
  var sizeSel = $('pokeLibSize');
  var params = new URLSearchParams({
    category: catSel ? catSel.value : '',
    status: statusSel ? statusSel.value : '',
    q: searchSel ? searchSel.value.trim() : '',
    limit: String(sizeSel ? (Number(sizeSel.value) || 20) : pokeState.libSize),
    offset: String((pokeState.libPage - 1) * pokeState.libSize),
  });
  try {
    var data = await api('/api/poke/lines?' + params.toString());
    pokeState.libTotal = data.total || 0;
    pokeState.libSize = data.limit || pokeState.libSize;
    setText('pokeLibHint', '共 ' + pokeState.libTotal + ' 条 · 当前可用 ' + (data.active || 0) + ' 条');
    var body = $('pokeLibBody');
    if (body) {
      body.innerHTML = (data.rows || []).map(function (row) {
        return '<tr><td>' + esc(row.categoryLabel) + '</td><td>' + esc(row.text) + '</td>' +
          '<td>' + (row.source === 'custom' ? '自定义' : '内置') + '</td>' +
          '<td>' + (row.blocked ? '<span class="pill">已屏蔽</span>' : '<span class="pill">可用</span>') + '</td>' +
          '<td><button class="btn sm" type="button" data-poke-toggle="' + esc(row.text) + '" data-poke-blocked="' + (row.blocked ? '1' : '0') + '">' +
          (row.blocked ? '解禁' : '屏蔽') + '</button></td></tr>';
      }).join('') || '<tr><td colspan="5" class="hint">没有匹配的文案</td></tr>';
      body.querySelectorAll('[data-poke-toggle]').forEach(function (btn) {
        btn.onclick = async function () {
          var text = btn.getAttribute('data-poke-toggle');
          var blocked = btn.getAttribute('data-poke-blocked') === '1';
          try {
            await api('/api/poke/' + (blocked ? 'unblock' : 'block'), {
              method: 'POST', body: JSON.stringify({ texts: [text] }),
            });
            showAlert(blocked ? '已解禁这条文案' : '已屏蔽这条文案');
            await loadPoke();
          } catch (error) { showAlert('操作失败：' + error.message, 'err'); }
        };
      });
    }
    var pages = Math.max(1, Math.ceil(pokeState.libTotal / pokeState.libSize));
    if (pokeState.libPage > pages) pokeState.libPage = pages;
    setText('pokeLibPage', '第 ' + pokeState.libPage + ' / ' + pages + ' 页');
    var prev = $('pokeLibPrev');
    var next = $('pokeLibNext');
    if (prev) prev.disabled = pokeState.libPage <= 1;
    if (next) next.disabled = pokeState.libPage >= pages;
  } catch (error) { showAlert('读取文案库失败：' + error.message, 'err'); }
}

async function loadPokeBlocked() {
  try {
    var data = await api('/api/poke/lines?status=blocked&limit=500');
    var rows = data.rows || [];
    setText('pokeBlockedHint', rows.length ? '（' + rows.length + ' 条）' : '（空）');
    var box = $('pokeBlockedList');
    if (box) {
      box.innerHTML = rows.map(function (row) {
        return '<span class="chip"><span class="chip-name">' + esc(row.text) + '</span>' +
          '<button class="chip-x" type="button" data-poke-unblock="' + esc(row.text) + '" title="解禁">×</button></span>';
      }).join('') || '<span class="chip-empty">没有被屏蔽的文案</span>';
      box.querySelectorAll('[data-poke-unblock]').forEach(function (btn) {
        btn.onclick = async function () {
          try {
            await api('/api/poke/unblock', { method: 'POST', body: JSON.stringify({ texts: [btn.getAttribute('data-poke-unblock')] }) });
            showAlert('已解禁');
            await loadPoke();
          } catch (error) { showAlert('解禁失败：' + error.message, 'err'); }
        };
      });
    }
  } catch (error) { showAlert('读取屏蔽清单失败：' + error.message, 'err'); }
}

window.addEventListener('DOMContentLoaded', function () {
  bind('pokeReloadBtn', loadPoke);
  bind('pokeGroupsAll', function () {
    var box = $('pokeGroups');
    if (box) box.querySelectorAll('input[type="checkbox"]').forEach(function (input) { input.checked = true; });
    setText('pokeGroupsHint', box ? '已选 ' + box.querySelectorAll('input[type="checkbox"]:checked').length + ' 个群' : '');
  });
  bind('pokeGroupsNone', function () {
    var box = $('pokeGroups');
    if (box) box.querySelectorAll('input[type="checkbox"]').forEach(function (input) { input.checked = false; });
    setText('pokeGroupsHint', '未勾选 = 所有群生效');
  });
  var groupsBox = $('pokeGroups');
  if (groupsBox) groupsBox.onchange = function () {
    setText('pokeGroupsHint', pokePickedGroups().length ? '已选 ' + pokePickedGroups().length + ' 个群' : '未勾选 = 所有群生效');
  };
  bind('pokeSaveBtn', async function () {
    var body = {
      enabled: $('pokeEnabled') ? $('pokeEnabled').value === '1' : true,
      cooldownSec: Number($('pokeCooldownSec') ? $('pokeCooldownSec').value : 5),
      streakWindowSec: Number($('pokeStreakWindowSec') ? $('pokeStreakWindowSec').value : 30),
      groupRateLimit: Number($('pokeGroupRateLimit') ? $('pokeGroupRateLimit').value : 12),
      streakEnabled: $('pokeStreakEnabled') ? $('pokeStreakEnabled').value === '1' : true,
      rareEnabled: $('pokeRareEnabled') ? $('pokeRareEnabled').value === '1' : true,
      streakMuteEnabled: $('pokeStreakMuteEnabled') ? $('pokeStreakMuteEnabled').value === '1' : true,
      streakMuteCount: Number($('pokeStreakMuteCount') ? $('pokeStreakMuteCount').value : 10),
      streakMuteSeconds: Number($('pokeStreakMuteSeconds') ? $('pokeStreakMuteSeconds').value : 180),
      groups: Array.from(new Set(pokePickedGroups())),
      disabledCategories: pokeState.disabledCategories.slice(),
    };
    try {
      var data = await api('/api/poke/settings', { method: 'POST', body: JSON.stringify(body) });
      pokeState.settings = data.settings;
      pokeState.stats = data.stats;
      pokeState.categories = data.categories || pokeState.categories;
      renderPokeStats();
      renderPokeGroups();
      setText('pokeSaveHint', '已保存，立即生效');
      showAlert('戳一戳配置已保存');
      await Promise.all([loadPokeLibrary(), loadPokeBlocked()]);
    } catch (error) { setText('pokeSaveHint', error.message); showAlert('保存失败：' + error.message, 'err'); }
  });
  bind('pokeResetBtn', async function () {
    if (!await uiConfirm('确认把戳一戳配置恢复为默认吗？自定义文案与屏蔽清单也会清空。')) return;
    try {
      await api('/api/poke/reset', { method: 'POST', body: '{}' });
      setText('pokeSaveHint', '');
      showAlert('已恢复默认配置');
      await loadPoke();
    } catch (error) { showAlert('恢复失败：' + error.message, 'err'); }
  });
  bind('pokePreviewBtn', async function () {
    try {
      var params = new URLSearchParams({
        name: $('pokePreviewName') ? $('pokePreviewName').value.trim() : '',
        count: $('pokePreviewCount') ? ($('pokePreviewCount').value || '1') : '1',
      });
      var data = await api('/api/poke/preview?' + params.toString());
      var reply = data.reply || {};
      var box = $('pokePreviewResult');
      if (!box) return;
      if (reply.ok) {
        box.innerHTML = '<div style="font-size: 15px">' + esc(reply.text || '') + '</div>' +
          '<div class="hint" style="margin-top: 6px">分类：' + esc(reply.category || '—') +
          ' · 编号：' + esc(reply.lineId || '—') + ' · 连戳：' + esc(reply.streak || 1) + '</div>';
      } else {
        box.textContent = '当前配置抽不出文案（' + (reply.reason || 'empty') + '），请检查分类开关与屏蔽清单。';
      }
    } catch (error) { showAlert('预览失败：' + error.message, 'err'); }
  });
  bind('pokeCustomAddBtn', async function () {
    var input = $('pokeCustomInput');
    var text = input ? input.value.trim() : '';
    if (!text) { showAlert('先写点文案吧', 'err'); return; }
    try {
      var data = await api('/api/poke/custom/add', { method: 'POST', body: JSON.stringify({ text: text }) });
      if (input) input.value = '';
      setText('pokeCustomHint', '新增 ' + data.added + ' 条' + (data.duplicate ? '（有重复已跳过）' : ''));
      showAlert('自定义文案已添加');
      await loadPoke();
    } catch (error) { showAlert('添加失败：' + error.message, 'err'); }
  });
  var search = $('pokeLibSearch');
  var searchTimer = null;
  if (search) {
    search.oninput = function () {
      clearTimeout(searchTimer);
      searchTimer = setTimeout(function () { pokeState.libPage = 1; loadPokeLibrary(); }, 300);
    };
    search.onkeydown = function (e) { if (e.key === 'Enter') { clearTimeout(searchTimer); pokeState.libPage = 1; loadPokeLibrary(); } };
  }
  ['pokeLibCat', 'pokeLibStatus', 'pokeLibSize'].forEach(function (id) {
    bindChange(id, function () { pokeState.libPage = 1; loadPokeLibrary(); });
  });
  bind('pokeLibPrev', function () { if (pokeState.libPage > 1) { pokeState.libPage -= 1; loadPokeLibrary(); } });
  bind('pokeLibNext', function () { pokeState.libPage += 1; loadPokeLibrary(); });
  bind('pokeBlockedClearBtn', async function () {
    if (!await uiConfirm('确认解禁全部被屏蔽的戳一戳文案吗？')) return;
    try {
      await api('/api/poke/unblock', { method: 'POST', body: JSON.stringify({ all: true }) });
      showAlert('已全部解禁');
      await loadPoke();
    } catch (error) { showAlert('解禁失败：' + error.message, 'err'); }
  });
});
