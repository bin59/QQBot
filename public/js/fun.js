'use strict';

  // ---- 趣味玩法：周报 / 成就 / 赛马 / 转盘 / 数字炸弹 / 投票 / 宠物 / 结缘 ----
  var funConfig = { groups: [], picked: [] };

  function renderFunDigestState(digest) {
    if (!digest) return;
    var label = digest.label || '—';
    if (digest.lastDate) label += ' · 上次发送 ' + digest.lastDate;
    $('funDigestState').textContent = label;
  }

  function funDigestNames(list) {
    return (list || []).map(function (g) { return g.name || ('群 ' + String(g.openid || '').slice(0, 8)); }).join('、');
  }

  function renderFunDigestGroups() {
    var box = $('funDigestGroups');
    if (!funConfig.groups.length) {
      box.innerHTML = '<span class="hint">还没见到任何群，去「消息记录 / 群目录」刷新一下再试</span>';
      return;
    }
    box.innerHTML = funConfig.groups.map(function (group) {
      var id = group.groupOpenid;
      return '<label><input type="checkbox" value="' + esc(id) + '"' +
        (funConfig.picked.indexOf(id) >= 0 ? ' checked' : '') + '> ' +
        esc(group.displayName || group.name || ('群 ' + id.slice(-6))) + '</label>';
    }).join('');
  }

  async function loadFunDigestConfig() {
    try {
      var settingsRes = await api('/api/settings');
      var cfg = (settingsRes.settings && settingsRes.settings.funDigest) || {};
      var guide = (settingsRes.settings && settingsRes.settings.guide) || {};
      $('funDigestEnabled').value = cfg.enabled ? '1' : '0';
      $('funDigestTime').value = cfg.time || '12:00';
      $('funGuideTitle').value = guide.title || '';
      $('funGuideIntro').value = guide.intro || '';
      funConfig.picked = (cfg.groups || []).slice();
      var data = await api('/api/groups');
      funConfig.groups = data.groups || [];
      if (!funConfig.picked.length && cfg.groups && cfg.groups.length) funConfig.picked = cfg.groups.slice();
      renderFunDigestGroups();
    } catch (error) { showAlert(error.message, 'err'); }
  }

  function funConfigPicked() {
    return Array.prototype.slice.call(document.querySelectorAll('#funDigestGroups input:checked'))
      .map(function (input) { return input.value; });
  }

  async function saveFunConfig() {
    var payload = {
      funDigest: {
        enabled: $('funDigestEnabled').value === '1',
        time: $('funDigestTime').value.trim(),
        groups: funConfigPicked(),
      },
      guide: {
        title: $('funGuideTitle').value.trim(),
        intro: $('funGuideIntro').value.trim(),
      },
    };
    try {
      await api('/api/settings', { method: 'POST', body: JSON.stringify(payload) });
      funConfig.picked = payload.funDigest.groups;
      $('funConfigHint').textContent = '已保存：' + (payload.funDigest.enabled
        ? ('每天 ' + payload.funDigest.time + ' 发到 ' + payload.funDigest.groups.length + ' 个群')
        : '播报已关闭');
      loadFun();
    } catch (error) {
      $('funConfigHint').textContent = error.message;
      showAlert(error.message, 'err');
    }
  }

  async function sendFunDigestNow() {
    var picked = funConfigPicked();
    if (!picked.length) { showAlert('先在下面勾选要发送的群（记得点保存）', 'err'); return; }
    try {
      var result = await api('/api/fun/digest/send', { method: 'POST', body: JSON.stringify({ groups: picked }) });
      $('funConfigHint').textContent = '已发送到 ' + result.sent + ' 个群' + (result.failed && result.failed.length ? '，失败 ' + result.failed.length + ' 个' : '');
      loadFun();
    } catch (error) { showAlert(error.message, 'err'); }
  }

  async function loadFun() {
    try {
      var over = await api('/api/fun/overview');
      var stats = over.stats || {};
      $('funDayHint').textContent = over.day || '';
      $('funStatUnlocked').textContent = String(stats.unlocked ?? 0) + ' 次';
      $('funStatAchievers').textContent = (stats.achievers ?? 0) + ' 位群友戴过徽章';
      $('funStatRaceBets').textContent = String(stats.raceBetsToday ?? 0) + ' 注';
      $('funStatRaceStake').textContent = '总押注 ' + (stats.raceStakeToday ?? 0) + ' 分 · 未结算 ' + (stats.raceUnsettledToday ?? 0) + ' 注 · 已中 ' + (stats.raceWonToday ?? 0) + ' 注';
      $('funStatWheel').textContent = (stats.wheelToday ?? 0) + ' / ' + (stats.wheelTotal ?? 0);
      $('funStatVotes').textContent = (stats.openVotes ?? 0) + ' 进行中';
      $('funStatBallots').textContent = '累计 ' + (stats.totalVotes ?? 0) + ' 场 · ' + (stats.ballots ?? 0) + ' 票';
      $('funStatPets').textContent = String(stats.pets ?? 0);
      $('funStatBonds').textContent = String(stats.bonds ?? 0);
      $('funStatBombs').textContent = '炸弹进行中 ' + (stats.activeBombs ?? 0) + ' 局';
      renderFunRace(over.race || {});
      renderFunAchievements(over.achievements || [], over.pet || {});
      renderFunDigestState(over.digest || {});
      await Promise.all([loadFunRaceBets(), loadFunVotes(), loadFunPets(), loadFunBonds(), loadFunWheel()]);
    } catch (error) { showAlert(error.message, 'err'); }
  }

  function renderFunRace(race) {
    var horses = race.horses || [];
    var winner = Number(race.winner || 0);
    var html = '<div class="btn-row" style="justify-content:space-between;padding:0 0 8px">' +
      '<b>今日共 ' + esc(String(race.bets ?? 0)) + ' 注 · ' + esc(String(race.totalStake ?? 0)) + ' 分</b>' +
      '<span class="hint">' + (race.bettingOpen ? ('押注中 · ' + esc(String(race.closeHour ?? 20)) + ':00 开奖') : '已开奖') + '</span></div>' +
      '<div style="display:flex;flex-wrap:wrap;gap:8px">';
    horses.forEach(function (horse) {
      html += '<div class="card" style="flex:1 1 150px;margin:0;padding:10px">' +
        '<div><b>' + esc(horse.emoji + ' ' + horse.name) + '</b>' + (horse.id === winner ? ' <span class="tag green">冠军</span>' : '') + '</div>' +
        '<div class="hint">赔率 ×' + esc(String(horse.odds)) + ' · ' + esc(String(horse.bets)) + ' 注 / ' + esc(String(horse.stake)) + ' 分</div></div>';
    });
    html += '</div>';
    if (race.line) html += '<div class="hint" style="margin-top:8px">🏁 ' + esc(race.line) + '</div>';
    $('funRaceCard').innerHTML = html;
  }

  async function loadFunRaceBets() {
    try {
      var data = await api('/api/fun/race');
      var horses = data.horses || [];
      var rows = data.bets || [];
      $('funRaceBody').innerHTML = rows.map(function (row) {
        var horse = horses.filter(function (h) { return Number(h.id) === Number(row.horse); })[0] || {};
        var state = !row.settled ? '<span class="tag">待开奖</span>' : (row.won ? '<span class="tag green">赢</span>' : '<span class="tag red">输</span>');
        return '<tr><td>' + esc(row.name || row.openid) + '</td><td>' + esc((horse.emoji || '') + ' ' + (horse.name || ('#' + row.horse))) +
          '</td><td>' + esc(String(row.stake)) + '</td><td>×' + esc(String(row.odds)) + '</td><td>' + state +
          '</td><td>' + esc(String(row.payout || 0)) + '</td><td class="mono">' + esc(row.createdAt || '') + '</td></tr>';
      }).join('') || '<tr><td colspan="7">今天还没有人押注</td></tr>';
    } catch (error) { showAlert(error.message, 'err'); }
  }

  function renderFunAchievements(list, pet) {
    var html = '<div style="display:flex;flex-wrap:wrap;gap:8px">';
    list.forEach(function (ach) {
      html += '<div class="card" style="flex:1 1 170px;margin:0;padding:10px">' +
        '<div><b>' + esc(ach.icon + ' ' + ach.name) + '</b> ' +
        (ach.unlocked ? '<span class="tag green">' + esc(String(ach.unlocked)) + ' 人</span>' : '<span class="tag">无人</span>') + '</div>' +
        '<div class="hint">' + esc(ach.desc) + '</div>' +
        '<div class="hint">奖励 +' + esc(String(ach.reward)) + ' 积分</div></div>';
    });
    html += '</div>';
    if (pet && pet.forms && pet.forms.length) {
      html += '<div class="hint" style="margin-top:8px">群宠形态：' + esc(pet.forms.join(' → ')) + '；每喂一次 +' + esc(String(pet.feedExp ?? 5)) +
        ' 经验，冷却 ' + esc(String(pet.cooldownSec ?? 60)) + ' 秒。</div>';
    }
    $('funAchCard').innerHTML = html;
  }

  async function loadFunVotes() {
    try {
      var data = await api('/api/fun/votes?limit=10');
      var rows = data.rows || [];
      $('funVotesCard').innerHTML = rows.map(function (row) {
        var opts = (row.options || []).map(function (opt) {
          return '<div style="margin-top:8px"><div class="btn-row" style="justify-content:space-between"><span>' + esc(opt.label) +
            '</span><span class="hint">' + esc(String(opt.count)) + ' 票 · ' + esc(String(opt.percent)) + '%</span></div>' +
            '<div class="gwar-progress"><i style="width:' + esc(String(opt.percent)) + '%"></i></div></div>';
        }).join('');
        return '<div style="padding:10px 0;border-bottom:1px solid var(--border)">' +
          '<div class="btn-row" style="justify-content:space-between"><b>' + esc(row.title) + '</b>' +
          (row.closed ? '<span class="tag">已结束</span>' : '<span class="tag green">进行中</span>') + '</div>' +
          '<div class="hint">' + esc(row.group) + ' · 发起人 ' + esc(row.createdBy || '—') + ' · ' + esc(row.createdAt || '') +
          ' · 共 ' + esc(String(row.total)) + ' 票</div>' + opts + '</div>';
      }).join('') || '<div class="hint">暂无投票，群里发 /投票 标题 | 选项1 | 选项2 就能开一场</div>';
    } catch (error) { showAlert(error.message, 'err'); }
  }

  async function loadFunPets() {
    try {
      var data = await api('/api/fun/pets?limit=100');
      var rows = data.rows || [];
      $('funPetsBody').innerHTML = rows.map(function (row) {
        return '<tr><td>' + esc(row.group) + '</td><td>' + esc(row.name || '—') + '</td><td>Lv.' + esc(String(row.level)) + ' ' + esc(row.form || '') +
          '</td><td>' + esc(String(row.exp)) + '</td><td>' + esc(String(row.feeds)) + '</td><td>' + esc(row.lastFedBy || '—') +
          '</td><td class="mono">' + esc(row.lastFedAt || '—') + '</td></tr>';
      }).join('') || '<tr><td colspan="7">还没有群领养宠物，群里发 /宠物 就能领一只</td></tr>';
    } catch (error) { showAlert(error.message, 'err'); }
  }

  async function loadFunBonds() {
    try {
      var data = await api('/api/fun/bonds?limit=100');
      var rows = data.rows || [];
      $('funBondsBody').innerHTML = rows.map(function (row, i) {
        return '<tr><td>' + (i + 1) + '</td><td>' + esc(row.aName) + '</td><td>' + esc(row.bName) + '</td><td class="mono">' + esc(row.createdAt || '—') + '</td></tr>';
      }).join('') || '<tr><td colspan="4">还没有人结缘，双向好感合计 30 分后发 /结缘 @群友</td></tr>';
    } catch (error) { showAlert(error.message, 'err'); }
  }

  async function loadFunWheel() {
    try {
      var data = await api('/api/fun/wheel?limit=50');
      var rows = data.rows || [];
      $('funWheelBody').innerHTML = rows.map(function (row) {
        var delta = Number(row.delta || 0);
        return '<tr><td>' + esc(row.name || row.openid) + '</td><td>' + esc(row.prize) + '</td><td>' + (delta > 0 ? '+' : '') + esc(String(delta)) +
          '</td><td class="mono">' + esc(row.day || '') + '</td><td class="mono">' + esc(row.createdAt || '') + '</td></tr>';
      }).join('') || '<tr><td colspan="5">还没有人转过转盘，群里发 /转盘 试试手气</td></tr>';
    } catch (error) { showAlert(error.message, 'err'); }
  }

