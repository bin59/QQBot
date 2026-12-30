'use strict';

  // ---- 群玩法 · 小游戏统一菜单：总览 / 赛马 / 转盘 / 炸弹 / 投票 / 宠物 / 结缘 / 成就
  //      / 钓鱼 / 抽卡 / 成语 / 真心话 / 塔罗 / 骰子 / 海龟汤 / 戳一戳 / 心动物语 / 运势 ----
  var MG_TITLES = {
    overview: '总览', race: '赛马押注', wheel: '幸运转盘', bomb: '数字炸弹',
    vote: '群投票', pet: '群宠物', bond: '结缘', achievement: '成就徽章',
    fish: '钓鱼', gacha: '抽卡', idiom: '成语接龙', truth: '真心话',
    tarot: '每日塔罗', dice: '骰子猜拳', soup: '海龟汤', poke: '戳一戳',
    love: '心动物语', fortune: '运势抽签',
  };

  var MG_ENTRIES = [
    { sub: 'race', icon: '🐎', title: '赛马押注', cmd: '/赛马 · /押注' },
    { sub: 'wheel', icon: '🎡', title: '幸运转盘', cmd: '/转盘' },
    { sub: 'bomb', icon: '💣', title: '数字炸弹', cmd: '/数字炸弹' },
    { sub: 'vote', icon: '🗳', title: '群投票', cmd: '/投票' },
    { sub: 'pet', icon: '🐾', title: '群宠物', cmd: '/宠物 · /喂宠物' },
    { sub: 'bond', icon: '💞', title: '结缘', cmd: '/结缘' },
    { sub: 'achievement', icon: '🏅', title: '成就徽章', cmd: '/成就' },
    { sub: 'fish', icon: '🎣', title: '钓鱼', cmd: '/钓鱼' },
    { sub: 'gacha', icon: '🃏', title: '抽卡', cmd: '/抽卡' },
    { sub: 'idiom', icon: '📖', title: '成语接龙', cmd: '/成语' },
    { sub: 'truth', icon: '💬', title: '真心话', cmd: '/真心话' },
    { sub: 'tarot', icon: '🔮', title: '每日塔罗', cmd: '/塔罗' },
    { sub: 'dice', icon: '🎲', title: '骰子猜拳', cmd: '/骰子 · /猜拳 · /硬币' },
    { sub: 'soup', icon: '🕵️', title: '海龟汤', cmd: '/海龟汤' },
    { sub: 'poke', icon: '👆', title: '戳一戳', cmd: '官方 nudge' },
    { sub: 'love', icon: '💞', title: '心动物语', cmd: '/心动物语' },
    { sub: 'fortune', icon: '🌙', title: '运势抽签', cmd: '/运势 · /抽签' },
  ];

  var mgState = {
    sub: 'overview',
    catalog: null,
    over: null,
    counts: {},
    usage: [],
  };

  var funConfig = { groups: [], picked: [] };

  function mgSetVal(id, value) {
    var el = $(id);
    if (el && document.activeElement !== el) el.value = value == null ? '' : String(value);
  }
  function mgUsageCount(cmds) {
    var total = 0;
    (mgState.usage || []).forEach(function (row) {
      if (cmds.indexOf(row.command) >= 0) total += Number(row.count) || 0;
    });
    return total;
  }
  function mgUsageText(cmds) {
    var n = mgUsageCount(cmds);
    return n ? '近期调用 ' + n + ' 次' : '近期暂无调用';
  }
  function mgRenderEntries() {
    var box = $('mgEntryGrid');
    if (!box) return;
    var cmdMap = {
      race: ['赛马', '押注'], wheel: ['转盘'], bomb: ['数字炸弹'], vote: ['投票'],
      pet: ['宠物', '喂宠物'], bond: ['结缘'], achievement: ['成就'],
      fish: ['钓鱼'], gacha: ['抽卡'], idiom: ['成语'], truth: ['真心话'],
      tarot: ['塔罗'], dice: ['骰子', '猜拳', '硬币', '随机数'],
      soup: ['海龟汤'], poke: ['戳一戳'], love: ['心动物语'], fortune: ['运势', '抽签', '一言'],
    };
    box.innerHTML = MG_ENTRIES.map(function (entry) {
      var stat = mgUsageText(cmdMap[entry.sub] || []);
      return '<button type="button" class="mg-entry" data-mg-go="' + esc(entry.sub) + '">' +
        '<span class="mg-ico">' + esc(entry.icon) + '</span>' +
        '<span class="mg-body"><b>' + esc(entry.title) + '</b>' +
        '<span class="hint">' + esc(entry.cmd) + '</span></span>' +
        '<span class="mg-stat">' + esc(stat) + '</span></button>';
    }).join('');
    box.querySelectorAll('[data-mg-go]').forEach(function (btn) {
      btn.onclick = function () { mgSwitch(btn.getAttribute('data-mg-go')); };
    });
  }

  function mgSwitch(sub, skipSave) {
    if (!MG_TITLES[sub]) sub = 'overview';
    mgState.sub = sub;
    document.querySelectorAll('#mgTabs .sv-tab').forEach(function (btn) {
      btn.classList.toggle('active', btn.getAttribute('data-mg-tab') === sub);
    });
    document.querySelectorAll('#tab-minigames .sv-pane').forEach(function (pane) {
      pane.hidden = pane.getAttribute('data-mg-pane') !== sub;
    });
    if (!skipSave) { try { localStorage.setItem('qqbot.mgSub', sub); } catch (error) {} }
    loadMiniGamesSub(sub);
    if (typeof tabRender === 'function') tabRender();
  }

  function loadMiniGamesSub(sub) {
    if (sub === 'overview') { mgRenderEntries(); return; }
    if (sub === 'race') { loadFunRaceBets(); return; }
    if (sub === 'wheel') { mgRenderWheelPrize(); loadFunWheel(); return; }
    if (sub === 'bomb') { loadMgBombs(); return; }
    if (sub === 'vote') { loadFunVotes(); return; }
    if (sub === 'pet') { mgRenderPetHint(); loadFunPets(); return; }
    if (sub === 'bond') { loadFunBonds(); return; }
    if (sub === 'achievement') {
      if (mgState.over) renderFunAchievements(mgState.over.achievements || [], mgState.over.pet || {});
      return;
    }
    if (sub === 'fish') { mgRenderFish(); return; }
    if (sub === 'gacha') { mgRenderGacha(); return; }
    if (sub === 'idiom') { mgRenderIdiom(); return; }
    if (sub === 'truth') { mgRenderTruth(); return; }
    if (sub === 'tarot') { mgRenderTarot(); return; }
    if (sub === 'dice') { mgRenderDice(); return; }
    if (sub === 'soup') { mgLoadExternalCard('mgSoupCard', '/api/soup/overview', mgSoupHtml); return; }
    if (sub === 'poke') { mgLoadExternalCard('mgPokeCard', '/api/poke/overview', mgPokeHtml); return; }
    if (sub === 'love') { mgRenderLove(); return; }
    if (sub === 'fortune') { mgLoadExternalCard('mgFortuneCard', '/api/fortune/overview', mgFortuneHtml); return; }
  }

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

  function mgFillGamesInputs(games) {
    if (!games) return;
    ['mgFishLimit', 'mgFishLimitPane'].forEach(function (id) { mgSetVal(id, games.fishDailyLimit); });
    ['mgGachaCost', 'mgGachaCostPane'].forEach(function (id) { mgSetVal(id, games.gachaCost); });
    ['mgGachaLimit', 'mgGachaLimitPane'].forEach(function (id) { mgSetVal(id, games.gachaDailyLimit); });
  }
  function mgReadGames() {
    var out = {};
    var pairs = [
      ['mgFishLimit', 'fishDailyLimit'], ['mgFishLimitPane', 'fishDailyLimit'],
      ['mgGachaCost', 'gachaCost'], ['mgGachaCostPane', 'gachaCost'],
      ['mgGachaLimit', 'gachaDailyLimit'], ['mgGachaLimitPane', 'gachaDailyLimit'],
    ];
    pairs.forEach(function (pair) {
      var el = $(pair[0]);
      if (el && el.value !== '' && out[pair[1]] === undefined) out[pair[1]] = Number(el.value);
    });
    return out;
  }

  async function loadFunDigestConfig() {
    try {
      var settingsRes = await api('/api/settings');
      var cfg = (settingsRes.settings && settingsRes.settings.funDigest) || {};
      var guide = (settingsRes.settings && settingsRes.settings.guide) || {};
      mgSetVal('funDigestEnabled', cfg.enabled ? '1' : '0');
      mgSetVal('funDigestTime', cfg.time || '12:00');
      mgSetVal('funGuideTitle', guide.title || '');
      mgSetVal('funGuideIntro', guide.intro || '');
      mgFillGamesInputs(settingsRes.settings && settingsRes.settings.games);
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
      games: mgReadGames(),
    };
    try {
      await api('/api/settings', { method: 'POST', body: JSON.stringify(payload) });
      funConfig.picked = payload.funDigest.groups;
      mgFillGamesInputs(payload.games);
      $('funConfigHint').textContent = '已保存：' + (payload.funDigest.enabled
        ? ('每天 ' + payload.funDigest.time + ' 发到 ' + payload.funDigest.groups.length + ' 个群')
        : '播报已关闭') + ' · 钓鱼/抽卡参数已生效';
      loadFunCore();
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
      loadFunCore();
    } catch (error) { showAlert(error.message, 'err'); }
  }

  async function loadMiniGames() {
    try { localStorage.setItem('qqbot.mgSub', mgState.sub); } catch (error) {}
    await Promise.all([loadFunCore(), loadMiniGamesCatalog(), loadFunDigestConfig()]);
    mgSwitch(mgState.sub, true);
  }
  var loadFun = loadMiniGames;

  async function loadFunCore() {
    try {
      var over = await api('/api/fun/overview');
      mgState.over = over;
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
    var hint = $('mgRaceHint');
    if (hint) hint.textContent = '押注 ' + (race.stakeMin ?? 5) + '~' + (race.stakeMax ?? 200) + ' 分，每人每天一注 · ' + (race.closeHour ?? 20) + ':00 开奖';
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

  function mgRenderPetHint() {
    var el = $('mgPetHint');
    var pet = mgState.over && mgState.over.pet;
    if (!el || !pet) return;
    el.textContent = '每群一只，喂一次 +' + (pet.feedExp ?? 5) + ' 经验，冷却 ' + (pet.cooldownSec ?? 60) +
      ' 秒 · 形态：' + ((pet.forms || []).join(' → ') || '—');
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

  // ---- 原本没有菜单界面的小游戏：从 /api/minigames/overview 读真实目录与参数 ----
  async function loadMiniGamesCatalog() {
    try {
      var data = await api('/api/minigames/overview');
      mgState.catalog = data.catalog || {};
      mgState.counts = data.counts || {};
      mgState.usage = data.usage || [];
      mgFillGamesInputs(data.settings && data.settings.games);
      var status = $('mgStatus');
      if (status) status.textContent = MG_ENTRIES.length + ' 个小游戏 · 数据来自 MySQL';
      var hint = $('mgGachaStat');
      if (hint) hint.textContent = '累计 ' + (mgState.counts.gacha_logs || 0) + ' 次 · ' + mgUsageText(['抽卡']);
      var fishHint = $('mgFishHint');
      if (fishHint) fishHint.textContent = '钓一条鱼攒积分，每天 0 点重置 · ' + mgUsageText(['钓鱼']);
    } catch (error) { showAlert(error.message, 'err'); }
  }

  function mgRenderWheelPrize() {
    var box = $('mgWheelPrize');
    var wheel = (mgState.catalog && mgState.catalog.wheel) || (mgState.over && mgState.over.wheel);
    if (!box || !wheel) return;
    var prizes = wheel.prizes || [];
    var html = '<div class="hint">每次 ' + (wheel.cost ?? 5) + ' 积分 · 每人每天 ' + (wheel.dailyLimit ?? 3) + ' 次 · 群内发 /转盘</div>' +
      '<div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:8px">' +
      prizes.map(function (p) {
        return '<div class="card" style="flex:1 1 130px;margin:0;padding:8px"><b>' + esc(p.label) + '</b>' +
          '<div class="hint">权重 ' + esc(String(p.weight)) + (p.points ? ' · 积分 +' + esc(String(p.points)) : '') +
          (p.petExp ? ' · 宠经验 +' + esc(String(p.petExp)) : '') + '</div></div>';
      }).join('') + '</div>';
    box.innerHTML = html;
  }

  async function loadMgBombs() {
    try {
      var data = await api('/api/fun/bombs');
      var rows = data.rows || [];
      $('mgBombBody').innerHTML = rows.map(function (row) {
        return '<tr><td>' + esc(row.group) + '</td><td class="mono">' + esc(String(row.low)) + ' ~ ' + esc(String(row.high)) +
          '</td><td>' + esc(String(row.guesses)) + '</td><td>' + esc(row.startedBy || '—') + '</td></tr>';
      }).join('') || '<tr><td colspan="4">当前没有进行中的数字炸弹，群里发 /数字炸弹 [上限] 开局</td></tr>';
    } catch (error) { showAlert(error.message, 'err'); }
  }

  function mgRenderFish() {
    var cat = mgState.catalog && mgState.catalog.fish;
    if (!cat) return;
    var body = $('mgFishBody');
    if (body) {
      body.innerHTML = (cat.list || []).map(function (fish) {
        return '<tr><td>' + esc(fish.name) + '</td><td>' + esc(fish.rarity) + '</td><td class="mono">+' + esc(String(fish.score)) + '</td></tr>';
      }).join('');
    }
    var stat = $('mgFishStat');
    if (stat) stat.textContent = '钓鱼档案 ' + (mgState.counts.game_stats || 0) + ' 人 · ' + mgUsageText(['钓鱼']);
  }

  function mgRenderGacha() {
    var cat = mgState.catalog && mgState.catalog.gacha;
    if (!cat) return;
    var rates = $('mgGachaRates');
    if (rates) rates.innerHTML = (cat.rarities || []).map(function (r) {
      return '<span class="tag" style="margin-right:6px">' + esc(r.rarity) + ' ' + (r.weight / 10).toFixed(1) + '%</span>';
    }).join('');
    var cards = $('mgGachaCards');
    if (cards) cards.innerHTML = (cat.cards || []).map(function (card) {
      return '<div class="mg-mini-card"><span class="tag ' + (card.rarity === 'SSR' ? 'green' : '') + '">' + esc(card.rarity) +
        '</span> ' + esc(card.name) + '</div>';
    }).join('') || '<div class="hint">加载中…</div>';
    var stat = $('mgGachaStat');
    if (stat) stat.textContent = '累计 ' + (mgState.counts.gacha_logs || 0) + ' 次 · ' + mgUsageText(['抽卡']);
  }

  function mgRenderIdiom() {
    var cat = mgState.catalog && mgState.catalog.idiom;
    if (!cat) return;
    var stat = $('mgIdiomStat');
    if (stat) stat.textContent = '题库 ' + (cat.list || []).length + ' 条 · ' + mgUsageText(['成语']);
    var list = $('mgIdiomList');
    if (list) list.innerHTML = (cat.list || []).map(function (word) {
      return '<span class="mg-word">' + esc(word) + '</span>';
    }).join('');
  }

  function mgRenderTruth() {
    var cat = mgState.catalog && mgState.catalog.truth;
    if (!cat) return;
    var stat = $('mgTruthStat');
    if (stat) stat.textContent = '题库 ' + (cat.list || []).length + ' 题 · ' + mgUsageText(['真心话']);
    var list = $('mgTruthList');
    if (list) list.innerHTML = (cat.list || []).map(function (q, i) {
      return '<div class="mg-question"><span class="hint">' + (i + 1) + '.</span> ' + esc(q) + '</div>';
    }).join('');
  }

  function mgRenderTarot() {
    var cat = mgState.catalog && mgState.catalog.tarot;
    if (!cat) return;
    var list = $('mgTarotList');
    if (!list) return;
    list.innerHTML = (cat.cards || []).map(function (card) {
      return '<div class="mg-mini-card"><b>' + esc(String(card.id).padStart(2, '0')) + '. ' + esc(card.name) + '</b>' +
        '<div class="hint">' + esc(card.keywords) + '</div>' +
        '<div class="hint">正：' + esc(card.upright) + '</div>' +
        '<div class="hint">逆：' + esc(card.reversedText) + '</div></div>';
    }).join('') || '<div class="hint">加载中…</div>';
  }

  function mgRenderDice() {
    var box = $('mgDiceUsage');
    if (!box) return;
    var rows = (mgState.usage || []).filter(function (row) {
      return ['骰子', '猜拳', '硬币', '随机数'].indexOf(row.command) >= 0;
    });
    box.innerHTML = rows.length
      ? rows.map(function (row) { return '<span class="tag" style="margin-right:6px">/' + esc(row.command) + ' ×' + esc(String(row.count)) + '</span>'; }).join('')
      : '近期还没有骰子 / 猜拳 / 硬币 / 随机数的调用记录。';
  }

  function mgRenderLove() {
    var box = $('mgLoveCard');
    if (!box) return;
    box.innerHTML = '<b>心动物语 · 恋爱模拟</b><div class="hint" style="margin-top:6px">' +
      '6 位可攻略角色 × 3 章分支剧情 × 多结局，好感 / 信任 / 心动三数值驱动，进度存档。' +
      '当前存档 ' + (mgState.counts.love_saves || 0) + ' 份 · ' + mgUsageText(['心动物语']) +
      ' · 群内发 /心动物语（别名 /恋爱 /love）开始游玩。</div>';
  }

  async function mgLoadExternalCard(id, url, renderer) {
    var box = $(id);
    if (!box) return;
    box.textContent = '加载中…';
    try {
      var data = await api(url);
      box.innerHTML = renderer(data) || '<div class="hint">暂无数据</div>';
      var link = box.closest('.sv-pane').querySelector('[data-mg-goto]');
      if (link) link.onclick = function () { switchTab(link.getAttribute('data-mg-goto')); };
    } catch (error) {
      box.innerHTML = '<span class="hint">加载失败：' + esc(error.message) + '</span>';
    }
  }

  function mgSoupHtml(data) {
    var s = data.stats || {};
    var lib = data.library || {};
    return '<b>海龟汤 · 情境推理</b><div class="hint" style="margin-top:6px">' +
      '题库 ' + (lib.total || 0) + ' 道（可用 ' + (data.blocked ? data.blocked.available : '—') + ' 道）· 累计开局 ' +
      (s.total || 0) + ' 场 · 正在玩 ' + (s.playing || 0) + ' 场 · 已猜中 ' + (s.solved || 0) +
      ' · AI 裁判：' + (data.aiReady ? '已接入' : '未配置（退回本地判定）') +
      ' · ' + mgUsageText(['海龟汤']) + '</div>';
  }

  function mgPokeHtml(data) {
    var settings = data.settings || {};
    var stats = data.stats || {};
    return '<b>戳一戳 · 官方 nudge 互动</b><div class="hint" style="margin-top:6px">' +
      '总开关：' + (settings.enabled ? '开启' : '关闭') + ' · 生效群：' + (settings.groups && settings.groups.length ? settings.groups.length + ' 个' : '全部群') +
      ' · 连戳禁言：' + (settings.streakMuteEnabled ? ('开启（' + (settings.streakMuteCount || 10) + ' 次 / ' + (settings.streakMuteSeconds || 180) + ' 秒）') : '关闭') +
      ' · 文案分类 ' + (stats.byCategory ? stats.byCategory.length : 0) + ' 类' +
      ' · ' + mgUsageText(['戳一戳']) + '</div>';
  }

  function mgFortuneHtml(data) {
    var levels = data.levels || [];
    var total = data.total || 0;
    return '<b>每日运势 · 抽签 · 一言</b><div class="hint" style="margin-top:6px">' +
      '今日参与 ' + total + ' 人 · 等级分布：' +
      (levels.length ? levels.map(function (row) { return esc(row.name) + ' ' + row.count; }).join(' / ') : '暂无') +
      ' · ' + mgUsageText(['运势', '抽签', '一言']) + '</div>';
  }

  // ---- 页签事件绑定 ----
  try {
    var savedSub = localStorage.getItem('qqbot.mgSub');
    if (MG_TITLES[savedSub]) mgState.sub = savedSub;
  } catch (error) {}
  var mgDeep = new URLSearchParams(location.search).get('mgsub');
  if (MG_TITLES[mgDeep]) mgState.sub = mgDeep;

  var mgTabsEl = $('mgTabs');
  if (mgTabsEl) {
    mgTabsEl.addEventListener('click', function (event) {
      var btn = event.target.closest && event.target.closest('[data-mg-tab]');
      if (btn) mgSwitch(btn.getAttribute('data-mg-tab'));
    });
  }
  document.querySelectorAll('#tab-minigames [data-mg-save-config]').forEach(function (btn) {
    btn.onclick = saveFunConfig;
  });
  document.querySelectorAll('#tab-minigames [data-mg-goto]').forEach(function (btn) {
    btn.onclick = function () { switchTab(btn.getAttribute('data-mg-goto')); };
  });
  var funSaveBtn = $('funConfigSaveBtn');
  if (funSaveBtn) funSaveBtn.onclick = saveFunConfig;
  var funDigestBtn = $('funDigestSendBtn');
  if (funDigestBtn) funDigestBtn.onclick = sendFunDigestNow;
  var funDigestReloadBtn = $('funDigestReloadBtn');
  if (funDigestReloadBtn) funDigestReloadBtn.onclick = function () { loadMiniGames(); };
  var reloadFunBtn = $('reloadFunBtn');
  if (reloadFunBtn) reloadFunBtn.onclick = function () { loadMiniGames(); };
