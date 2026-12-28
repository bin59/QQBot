'use strict';

  // 群玩法 → 👆 戳一戳：配置 / 抽一条预览 / 自定义文案 / 全部文案库 / 屏蔽管理
  var pokeState = {
    settings: null,
    stats: null,
    categories: [],
    streaks: [],
    groups: [],
    pickedGroups: [],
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

  function pokeGroupsPicked() {
    return pokeState.pickedGroups.slice();
  }

  function renderPokeGroups() {
    var box = $('pokeGroupChips');
    if (!box) return;
    if (!pokeState.pickedGroups.length) {
      box.innerHTML = '<span class="chip-empty">空 = 所有群都生效</span>';
      return;
    }
    box.innerHTML = pokeState.pickedGroups.map(function (id, index) {
      var g = pokeState.groups.find(function (item) { return item.groupOpenid === id; });
      var name = g ? (g.displayName || g.name || id) : id;
      return '<span class="chip active"><span class="chip-name">' + esc(name) + '</span>' +
        '<span class="chip-id">' + esc(id.slice(-8)) + '</span>' +
        '<button class="chip-x" type="button" data-poke-group-del="' + index + '" title="移除">×</button></span>';
    }).join('');
    box.querySelectorAll('[data-poke-group-del]').forEach(function (btn) {
      btn.onclick = function () {
        pokeState.pickedGroups.splice(Number(btn.getAttribute('data-poke-group-del')), 1);
        renderPokeGroups();
      };
    });
  }

  function renderPokeCategories() {
    var box = $('pokeCategoryChips');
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

  function renderPokeConfig() {
    var s = pokeState.settings;
    if (!s) return;
    $('pokeEnabled').value = s.enabled ? '1' : '0';
    $('pokeCooldown').value = String(s.cooldownSec);
    $('pokeStreakWindow').value = String(s.streakWindowSec);
    $('pokeRateLimit').value = String(s.groupRateLimit);
    $('pokeStreakEnabled').value = s.streakEnabled ? '1' : '0';
    $('pokeRareEnabled').value = s.rareEnabled ? '1' : '0';
    pokeState.pickedGroups = (s.groups || []).slice();
    pokeState.disabledCategories = (s.disabledCategories || []).slice();
    renderPokeGroups();
    renderPokeCategories();
  }

  function renderPokeStats() {
    var st = pokeState.stats;
    if (!st) return;
    $('pokeStatTotal').textContent = String(st.total + st.custom);
    $('pokeStatActive').textContent = String(st.active);
    $('pokeStatCustom').textContent = String(st.custom);
    $('pokeStatBlockedHint').textContent = '已屏蔽 ' + st.blocked + ' 条';
    $('pokeStatStreak').textContent = String(st.streak);
    $('pokeState').textContent = st.active + ' 条可用 · ' + st.streak + ' 条连戳彩蛋';
    var streakText = (pokeState.streaks || []).filter(function (x) { return x.count > 0; })
      .map(function (x) { return x.count + '下'; }).join(' / ');
    $('pokeStreakPreview').textContent = streakText || '—';
  }

  async function loadPoke() {
    try {
      var data = await api('/api/poke/overview');
      pokeState.settings = data.settings;
      pokeState.stats = data.stats;
      pokeState.categories = data.categories || [];
      pokeState.streaks = data.streaks || [];
      renderPokeConfig();
      renderPokeStats();
      var catSel = $('pokeLibCategory');
      var current = catSel.value;
      catSel.innerHTML = '<option value="">全部分类</option><option value="custom">自定义</option>' +
        pokeState.categories.map(function (c) {
          return '<option value="' + esc(c.key) + '">' + esc(c.label) + ' (' + c.count + ')</option>';
        }).join('');
      catSel.value = current;
      try {
        var groups = await api('/api/groups');
        pokeState.groups = groups.groups || [];
      } catch (error) { pokeState.groups = []; }
      await Promise.all([loadPokeCustom(), loadPokeLibrary(), loadPokeBlocked()]);
    } catch (error) {
      showAlert('加载戳一戳配置失败：' + error.message, 'err');
    }
  }

  async function loadPokeCustom() {
    try {
      var data = await api('/api/poke/lines?source=custom&limit=500');
      var rows = data.rows || [];
      $('pokeCustomEmpty').style.display = rows.length ? 'none' : '';
      $('pokeCustomBody').innerHTML = rows.map(function (row) {
        return '<tr><td>' + esc(row.id) + '</td><td>' + esc(row.text) + '</td>' +
          '<td><button class="btn sm" type="button" data-poke-custom-del="' + esc(row.id) + '" data-poke-custom-text="' + esc(row.text) + '">删除</button></td></tr>';
      }).join('');
      $('pokeCustomBody').querySelectorAll('[data-poke-custom-del]').forEach(function (btn) {
        btn.onclick = async function () {
          var text = btn.getAttribute('data-poke-custom-text');
          if (!await uiConfirm('确认删除这条自定义戳一戳文案吗？\n「' + text + '」')) return;
          try {
            var res = await api('/api/poke/custom/delete', {
              method: 'POST', body: JSON.stringify({ id: btn.getAttribute('data-poke-custom-del'), text: text }),
            });
            showAlert('已删除 ' + res.removed + ' 条自定义文案');
            await loadPoke();
          } catch (error) { showAlert('删除失败：' + error.message, 'err'); }
        };
      });
    } catch (error) { showAlert('读取自定义文案失败：' + error.message, 'err'); }
  }

  async function loadPokeLibrary() {
    var params = new URLSearchParams({
      category: $('pokeLibCategory').value,
      source: $('pokeLibSource').value,
      status: $('pokeLibStatus').value,
      q: $('pokeLibSearch').value.trim(),
      limit: String(pokeState.libSize),
      offset: String((pokeState.libPage - 1) * pokeState.libSize),
    });
    try {
      var data = await api('/api/poke/lines?' + params.toString());
      pokeState.libTotal = data.total || 0;
      $('pokeLibraryInfo').textContent = '共 ' + pokeState.libTotal + ' 条 · 当前可用 ' + (data.active || 0) + ' 条';
      $('pokeLibBody').innerHTML = (data.rows || []).map(function (row) {
        return '<tr><td>' + esc(row.id) + '</td><td>' + esc(row.text) + '</td>' +
          '<td>' + esc(row.categoryLabel) + '</td><td>' + esc(row.weight) + '</td>' +
          '<td>' + (row.blocked ? '<span class="pill">已屏蔽</span>' : '<span class="pill">可用</span>') + '</td>' +
          '<td><button class="btn sm" type="button" data-poke-toggle="' + esc(row.text) + '" data-poke-blocked="' + (row.blocked ? '1' : '0') + '">' +
          (row.blocked ? '解禁' : '屏蔽') + '</button></td></tr>';
      }).join('') || '<tr><td colspan="6" class="hint">没有匹配的文案</td></tr>';
      $('pokeLibBody').querySelectorAll('[data-poke-toggle]').forEach(function (btn) {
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
      var pages = Math.max(1, Math.ceil(pokeState.libTotal / pokeState.libSize));
      if (pokeState.libPage > pages) pokeState.libPage = pages;
      $('pokeLibPageNow').textContent = pokeState.libPage + ' / ' + pages;
      $('pokeLibInfo').textContent = '第 ' + pokeState.libPage + ' 页 · ' + pokeState.libTotal + ' 条';
      $('pokeLibPrev').disabled = pokeState.libPage <= 1;
      $('pokeLibNext').disabled = pokeState.libPage >= pages;
    } catch (error) { showAlert('读取文案库失败：' + error.message, 'err'); }
  }

  async function loadPokeBlocked() {
    try {
      var data = await api('/api/poke/lines?status=blocked&limit=500');
      var rows = data.rows || [];
      $('pokeBlockedEmpty').style.display = rows.length ? 'none' : '';
      $('pokeBlockedBody').innerHTML = rows.map(function (row) {
        return '<tr><td>' + esc(row.id) + '</td><td>' + esc(row.text) + '</td>' +
          '<td><button class="btn sm" type="button" data-poke-unblock="' + esc(row.text) + '">解禁</button></td></tr>';
      }).join('');
      $('pokeBlockedBody').querySelectorAll('[data-poke-unblock]').forEach(function (btn) {
        btn.onclick = async function () {
          try {
            await api('/api/poke/unblock', { method: 'POST', body: JSON.stringify({ texts: [btn.getAttribute('data-poke-unblock')] }) });
            showAlert('已解禁');
            await loadPoke();
          } catch (error) { showAlert('解禁失败：' + error.message, 'err'); }
        };
      });
    } catch (error) { showAlert('读取屏蔽清单失败：' + error.message, 'err'); }
  }

  window.addEventListener('DOMContentLoaded', function () {
    $('pokeReloadBtn').onclick = loadPoke;
    $('pokeSaveBtn').onclick = async function () {
      try {
        var body = {
          enabled: $('pokeEnabled').value === '1',
          cooldownSec: Number($('pokeCooldown').value),
          streakWindowSec: Number($('pokeStreakWindow').value),
          groupRateLimit: Number($('pokeRateLimit').value),
          streakEnabled: $('pokeStreakEnabled').value === '1',
          rareEnabled: $('pokeRareEnabled').value === '1',
          groups: pokeGroupsPicked(),
          disabledCategories: pokeState.disabledCategories.slice(),
        };
        var data = await api('/api/poke/settings', { method: 'POST', body: JSON.stringify(body) });
        pokeState.settings = data.settings;
        pokeState.stats = data.stats;
        renderPokeStats();
        $('pokeSaveHint').textContent = '已保存，立即生效';
        showAlert('戳一戳配置已保存');
      } catch (error) { $('pokeSaveHint').textContent = error.message; showAlert('保存失败：' + error.message, 'err'); }
    };
    $('pokeResetBtn').onclick = async function () {
      if (!await uiConfirm('确认把戳一戳配置恢复为默认吗？自定义文案与屏蔽清单也会清空。')) return;
      try {
        await api('/api/poke/reset', { method: 'POST', body: '{}' });
        showAlert('已恢复默认配置');
        await loadPoke();
      } catch (error) { showAlert('恢复失败：' + error.message, 'err'); }
    };
    $('pokeGroupAddBtn').onclick = function () {
      var input = $('pokeGroupPick');
      var id = input.value.trim();
      if (!id) { showAlert('先选个群或填群 OpenID', 'err'); return; }
      if (pokeState.pickedGroups.indexOf(id) < 0) pokeState.pickedGroups.push(id);
      input.value = '';
      renderPokeGroups();
    };
    $('pokePreviewBtn').onclick = async function () {
      try {
        var params = new URLSearchParams({
          name: $('pokePreviewName').value.trim(),
          count: $('pokePreviewCount').value || '1',
        });
        var data = await api('/api/poke/preview?' + params.toString());
        var reply = data.reply || {};
        $('pokePreviewBox').style.display = '';
        $('pokePreviewBox').innerHTML = '<div style="font-size: 15px">' + esc(reply.text || '') + '</div>' +
          '<div class="hint" style="margin-top: 6px">分类：' + esc(reply.category || '—') +
          ' · 编号：' + esc(reply.lineId || '—') + ' · 连戳：' + esc(reply.streak || 1) + '</div>';
        $('pokePreviewMeta').textContent = '';
      } catch (error) { showAlert('预览失败：' + error.message, 'err'); }
    };
    $('pokeCustomAddBtn').onclick = async function () {
      var text = $('pokeCustomInput').value.trim();
      if (!text) { showAlert('先写点文案吧', 'err'); return; }
      try {
        var data = await api('/api/poke/custom/add', { method: 'POST', body: JSON.stringify({ text: text }) });
        $('pokeCustomInput').value = '';
        $('pokeCustomHint').textContent = '新增 ' + data.added + ' 条' + (data.duplicate ? '（有重复已跳过）' : '');
        showAlert('自定义文案已添加');
        await loadPoke();
      } catch (error) { showAlert('添加失败：' + error.message, 'err'); }
    };
    $('pokeLibSearchBtn').onclick = function () { pokeState.libPage = 1; loadPokeLibrary(); };
    $('pokeLibSearch').onkeydown = function (e) { if (e.key === 'Enter') $('pokeLibSearchBtn').click(); };
    ['pokeLibCategory', 'pokeLibSource', 'pokeLibStatus'].forEach(function (id) {
      $(id).onchange = function () { pokeState.libPage = 1; loadPokeLibrary(); };
    });
    $('pokeLibPrev').onclick = function () { if (pokeState.libPage > 1) { pokeState.libPage -= 1; loadPokeLibrary(); } };
    $('pokeLibNext').onclick = function () { pokeState.libPage += 1; loadPokeLibrary(); };
    $('pokeUnblockBtn').onclick = async function () {
      var text = $('pokeUnblockInput').value.trim();
      if (!text) { showAlert('先填要解禁的文案原文', 'err'); return; }
      try {
        await api('/api/poke/unblock', { method: 'POST', body: JSON.stringify({ texts: text.split(/\r?\n/) }) });
        $('pokeUnblockInput').value = '';
        showAlert('已解禁');
        await loadPoke();
      } catch (error) { showAlert('解禁失败：' + error.message, 'err'); }
    };
    $('pokeUnblockAllBtn').onclick = async function () {
      if (!await uiConfirm('确认解禁全部被屏蔽的戳一戳文案吗？')) return;
      try {
        await api('/api/poke/unblock', { method: 'POST', body: JSON.stringify({ all: true }) });
        showAlert('已全部解禁');
        await loadPoke();
      } catch (error) { showAlert('解禁失败：' + error.message, 'err'); }
    };
  });
