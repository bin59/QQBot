'use strict';

  var KEY = 'qqbot-http-token';
  var THEME_KEY = 'qqbot-theme';
  var TAB_KEY = 'qqbot.openTabs';
  var token = localStorage.getItem(KEY) || '';
  var currentTab = 'overview';
  var openTabs = ['overview'];
  var tabMenuKey = '';
  var logTimer = null;
  var overviewTimer = null;

  var $ = function (id) { return document.getElementById(id); };
  var esc = function (value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };

  // ---- 通用表格：分页（页大小 10~1000）+ 列排序 ----
  // 表格的排序状态存 localStorage，表头按钮用 [data-sort]，分页按钮用 [data-pg]（first/prev/next/last）。
  var TBL_PAGE_SIZES = [10, 20, 50, 100, 200, 500, 1000];
  // 这些列点第一次默认倒序（数字 / 时间），其余默认正序（文本）
  var TBL_DESC_KEYS = {
    id: 1, loginCount: 1, javaLimit: 1, bedrockLimit: 1, boundAt: 1, lastSeen: 1,
    todayScore: 1, lastGainAt: 1, delta: 1, createdAt: 1, received: 1, givers: 1,
    score: 1, totalGiven: 1, lastDate: 1, level: 1,
  };
  function tblReadPref(key, def) {
    var base = {
      page: 1,
      size: TBL_PAGE_SIZES.indexOf(Number(def && def.size)) >= 0 ? Number(def.size) : 20,
      sort: (def && def.sort) || '',
      dir: (def && def.dir) === 'asc' ? 'asc' : 'desc',
    };
    try {
      var saved = JSON.parse(localStorage.getItem('qqbot.tbl.' + key) || 'null');
      if (saved && typeof saved === 'object') {
        var size = Number(saved.size);
        if (TBL_PAGE_SIZES.indexOf(size) >= 0) base.size = size;
        if (saved.sort) base.sort = String(saved.sort);
        if (saved.dir === 'asc' || saved.dir === 'desc') base.dir = saved.dir;
      }
    } catch (error) { /* 读不到就用默认 */ }
    return base;
  }
  function tblSavePref(key, st) {
    try {
      localStorage.setItem('qqbot.tbl.' + key, JSON.stringify({ size: st.size, sort: st.sort, dir: st.dir }));
    } catch (error) { /* ignore */ }
  }
  function tblSizeHtml(selected) {
    var size = Number(selected) || 20;
    return TBL_PAGE_SIZES.map(function (n) {
      return '<option value="' + n + '"' + (n === size ? ' selected' : '') + '>' + n + ' 条/页</option>';
    }).join('');
  }
  function tblSetSize(key, st, size) {
    var n = Number(size);
    if (TBL_PAGE_SIZES.indexOf(n) < 0) n = 20;
    st.size = n;
    st.page = 1;
    tblSavePref(key, st);
  }
  function tblSortClick(key, st, sortKey) {
    if (st.sort === sortKey) st.dir = st.dir === 'asc' ? 'desc' : 'asc';
    else {
      st.sort = sortKey;
      st.dir = TBL_DESC_KEYS[sortKey] ? 'desc' : 'asc';
    }
    st.page = 1;
    tblSavePref(key, st);
  }
  function tblSortValue(value) {
    if (value == null) return '';
    if (typeof value === 'number') return value;
    var text = String(value).trim();
    if (text !== '' && /^-?\d+(\.\d+)?$/.test(text)) return Number(text);
    return text.toLowerCase();
  }
  function tblSortRows(rows, st) {
    var list = (rows || []).slice();
    if (!st.sort) return list;
    var dir = st.dir === 'asc' ? 1 : -1;
    list.sort(function (a, b) {
      var av = tblSortValue(a ? a[st.sort] : '');
      var bv = tblSortValue(b ? b[st.sort] : '');
      if (av === bv) return 0;
      // 空值永远排最后
      if (av === '' || av == null) return 1;
      if (bv === '' || bv == null) return -1;
      if (typeof av === 'number' && typeof bv === 'number') return (av - bv) * dir;
      return String(av).localeCompare(String(bv), 'zh-CN', { numeric: true }) * dir;
    });
    return list;
  }
  function tblSlice(rows, st) {
    var total = (rows || []).length;
    var pages = Math.max(1, Math.ceil(total / st.size));
    if (st.page > pages) st.page = pages;
    if (st.page < 1) st.page = 1;
    st._pages = pages;
    var start = (st.page - 1) * st.size;
    return { page: st.page, pages: pages, total: total, start: start, rows: rows.slice(start, start + st.size) };
  }
  function tblPaintSort(tableEl, st) {
    if (!tableEl) return;
    Array.prototype.forEach.call(tableEl.querySelectorAll('[data-sort]'), function (btn) {
      var active = btn.getAttribute('data-sort') === st.sort;
      btn.classList.toggle('active', active);
      var arrow = btn.querySelector('.th-arrow');
      if (arrow) arrow.textContent = active ? (st.dir === 'asc' ? '▲' : '▼') : '↕';
      btn.setAttribute('aria-sort', active ? (st.dir === 'asc' ? 'ascending' : 'descending') : 'none');
    });
  }
  function tblPaintPager(prefix, view, unit) {
    var info = $(prefix + 'Info');
    var pageEl = $(prefix + 'Page');
    var pager = $(prefix + 'Pager');
    var u = unit || '条';
    if (pageEl) pageEl.textContent = view.page + ' / ' + view.pages;
    if (info) {
      info.textContent = view.total
        ? '共 ' + view.total + ' ' + u + ' · 第 ' + (view.start + 1) + '–' + (view.start + view.rows.length) + ' ' + u
        : '共 0 ' + u;
    }
    if (!pager) return;
    Array.prototype.forEach.call(pager.querySelectorAll('[data-pg]'), function (btn) {
      var action = btn.getAttribute('data-pg');
      btn.disabled = (action === 'first' || action === 'prev') ? view.page <= 1 : view.page >= view.pages;
    });
  }
  function tblWirePager(prefix, st, rerender) {
    var pager = $(prefix + 'Pager');
    if (!pager || pager._wired) return;
    pager._wired = true;
    pager.addEventListener('click', function (event) {
      var btn = event.target.closest('[data-pg]');
      if (!btn || btn.disabled) return;
      var action = btn.getAttribute('data-pg');
      var pages = st._pages || 1;
      if (action === 'first') st.page = 1;
      else if (action === 'prev') st.page = Math.max(1, st.page - 1);
      else if (action === 'next') st.page = Math.min(pages, st.page + 1);
      else if (action === 'last') st.page = pages;
      rerender();
    });
  }
  function tblWireSort(tableEl, key, st, rerender) {
    if (!tableEl || tableEl._sortWired) return;
    tableEl._sortWired = true;
    tableEl.querySelector('thead').addEventListener('click', function (event) {
      var btn = event.target.closest('[data-sort]');
      if (!btn) return;
      tblSortClick(key, st, btn.getAttribute('data-sort'));
      rerender();
    });
  }

  var urlToken = new URLSearchParams(location.search).get('token');
  if (urlToken) { token = urlToken; localStorage.setItem(KEY, token); }

  function showAlert(message, kind) {
    var el = $('alert');
    el.textContent = message;
    el.className = 'alert show ' + (kind || 'ok');
    clearTimeout(showAlert.timer);
    showAlert.timer = setTimeout(function () { el.className = 'alert'; }, 4000);
  }

  /**
   * 统一对话框（替代浏览器原生 confirm / prompt）：返回 Promise。
   * uiConfirm → true/false；uiPrompt → 输入字符串或 null（取消）。
   */
  var uiDialogPending = null;
  function uiOpenDialog(options) {
    if (uiDialogPending) uiDialogPending(null);
    return new Promise(function (resolve) {
      uiDialogPending = resolve;
      var mask = $('uiDialogMask');
      if (!mask) {
        mask = document.createElement('div');
        mask.id = 'uiDialogMask';
        mask.className = 'ui-dialog-mask';
        mask.innerHTML = '<div class="ui-dialog" role="dialog" aria-modal="true">' +
          '<h3 id="uiDialogTitle"></h3>' +
          '<p class="ui-dialog-msg" id="uiDialogMsg"></p>' +
          '<input id="uiDialogInput" hidden>' +
          '<div class="ui-dialog-actions">' +
          '<button type="button" class="btn" id="uiDialogCancel">取消</button>' +
          '<button type="button" class="btn primary" id="uiDialogOk">确定</button>' +
          '</div></div>';
        document.body.appendChild(mask);
        $('uiDialogCancel').onclick = function () { uiCloseDialog(null); };
        $('uiDialogOk').onclick = function () { uiCloseDialog($('uiDialogInput').hidden ? 'ok' : $('uiDialogInput').value); };
        mask.onclick = function (event) { if (event.target === mask) uiCloseDialog(null); };
        document.addEventListener('keydown', function (event) {
          if (!uiDialogPending) return;
          if (event.key === 'Escape') uiCloseDialog(null);
          else if (event.key === 'Enter' && $('uiDialogOk')) $('uiDialogOk').click();
        });
      }
      $('uiDialogTitle').textContent = options.title || '请确认';
      $('uiDialogMsg').textContent = options.message || '';
      var input = $('uiDialogInput');
      input.hidden = !options.input;
      input.value = options.value == null ? '' : String(options.value);
      $('uiDialogOk').textContent = options.okText || '确定';
      $('uiDialogCancel').hidden = options.noCancel === true;
      mask.classList.add('show');
      (options.input ? input : $('uiDialogOk')).focus();
      if (options.input) input.select();
    });
  }
  function uiCloseDialog(value) {
    var mask = $('uiDialogMask');
    if (mask) mask.classList.remove('show');
    var done = uiDialogPending;
    uiDialogPending = null;
    if (done) done(value);
  }
  function uiConfirm(message) {
    return uiOpenDialog({ title: '确认操作', message: message }).then(function (value) { return value === 'ok'; });
  }
  function uiPrompt(message, defaultValue) {
    return uiOpenDialog({ title: '请输入', message: message, input: true, value: defaultValue });
  }

  function showLogin() {
    $('loginMask').classList.add('show');
    $('loginToken').focus();
  }
  function hideLogin() { $('loginMask').classList.remove('show'); }

  /** 新窗口媒体查看 / 下载链接：带 10 分钟短时签名，不把长期 Token 放进 URL。 */
  function mediaSignUrl(path, params) {
    var keys = Object.keys(params || {}).sort();
    var pairs = keys.map(function (k) {
      return encodeURIComponent(k) + '=' + encodeURIComponent(String(params[k]));
    });
    var canonical = pairs.join('&');
    if (!token) return path + (canonical ? '?' + canonical : '');
    var exp = Math.floor(Date.now() / 1000) + 600;
    var sig = hmacSha256Hex(token, exp + '\n' + path + '\n' + canonical);
    return path + (canonical ? '?' + canonical + '&' : '?') + 'exp=' + exp + '&sig=' + sig;
  }

  async function api(urlPath, options) {
    options = options || {};
    var headers = { 'Content-Type': 'application/json' };
    if (token) headers['X-Local-Token'] = token;
    if (options.headers) Object.assign(headers, options.headers);
    var res;
    try {
      res = await fetch(urlPath, Object.assign({}, options, { headers: headers }));
    } catch (error) {
      throw new Error('无法连接本地服务：' + error.message);
    }
    if (res.status === 401) { showLogin(); throw new Error('需要访问 Token'); }
    var data;
    try { data = await res.json(); } catch (error) { throw new Error('返回内容不是合法 JSON'); }
    if (!res.ok || data.ok === false) {
      var failure = new Error(data.error || ('HTTP ' + res.status));
      failure.data = data;   // 把接口原话（debug）一起带出去
      throw failure;
    }
    return data;
  }

  var TITLES = {
    overview: ['概览', '机器人运行状态一览'],
    send: ['发消息', '以机器人身份向群聊或私聊发送消息'],
    commands: ['命令列表', '当前已注册的全部命令'],
    custom: ['自定义命令', '新增没用过的命令名，群里发 /命令名 就回你配好的内容'],
    rules: ['本地台词', '没配 AI 时的接话表：触发正则、候选回复、启停与优先级都能改'],
    runtime: ['运行配置', '运行配置（只读，脱敏）与浏览器访问 Token'],
    countdown: ['倒计时列表', '群里创建的倒计时，可按 ID 删除'],
    datareset: ['清空积分与倒计时', '危险操作：清空全部签到积分与倒计时，需输入 RESET 确认'],
    mcbind: ['MC 绑定', 'QQ 与 Java / 基岩角色的绑定关系与名额'],
    server: ['服务器', 'Plan 数据 / 公会 / MC 绑定，页签在顶部、子菜单在左侧'],
    guild: ['公会', '资料可改、成员与审批可管，一页看全'],
    activity: ['活动', '发起 / 通知 / 报名 / 签到 / 统计，和群里命令同一套数据'],
    schedule: ['定时任务', '提醒 / 每天 / 每隔 / 早安 / 晚安 / 活动提醒，全在这里管'],
    gallery: ['图库', '早安 / 晚安配图池，每发一次换一张，自动等比缩放'],
    messages: ['消息记录', '全部消息永久入库，支持关键词与时间范围检索'],
    ai: ['AI 对话', '每次调用大模型的问题、回复、耗时与失败原因都留档'],
    events: ['事件记录', '成员进出、入群申请、按钮交互与审核事件，可按类型/关键词/时间检索'],
    members: ['群友档案', '发言 / 签到 / 命令 / MC 绑定 / 备注，一站式查看每位群友'],
    gacha: ['抽卡图鉴', '20 张卡面收集进度、抽卡流水与实际出货率'],
    favor: ['好感度', '群友 ↔ 机器人 / 群友之间的好感、等级与流水'],
    fun: ['趣味玩法', '已合并进「小游戏」菜单'],
    minigames: ['小游戏', '全部小游戏统一菜单：赛马 / 转盘 / 炸弹 / 投票 / 宠物 / 结缘 / 成就 / 钓鱼 / 抽卡 / 成语 / 真心话 / 塔罗 / 骰子 / 海龟汤 / 戳一戳 / 心动物语 / 运势'],
    love: ['心动物语', '恋爱模拟：6 位可攻略角色 × 3 章剧情 × 多结局，群里发 /心动物语 开始游玩（别名 /恋爱 /love）'],
    welcome: ['新人欢迎', '新人进群自动发欢迎卡：标题 / 欢迎语 / 配图 / 按钮 / 在哪些群发'],
    soup: ['海龟汤', '情境推理：约 1.8 万条题库，猜汤底 / 提问 / 提示 / 对局记录与配置'],
    poke: ['戳一戳', '官方 nudge 自动回应 + 334 条内置文案 / 20 条连戳彩蛋 / 自定义与屏蔽 / 冷却配置'],
    fortune: ['运势', '每日运势：等级分布、今日运势榜、群友运势查询与语料库'],
    usage: ['命令统计', '每条命令的调用记录'],
    logs: ['运行日志', 'MySQL + 按天文件双存档，可按级别、关键词、时间检索'],
    settings: ['参数设置', '闲聊 / 大模型 / 小游戏 / 自动禁言 / 词云屏蔽词参数（可改，即时生效）'],
    mcres: ['MC工具与资源', 'MC 工具 / 文档 / 社区导航：分类小卡片，可搜索、可后台增删改'],
    mcitems: ['全物品查询', 'Minecraft 全物品查询：1686 个原版物品 / 1247 张图标，搜索筛选与属性速查']
  };

  var SV_TITLES = {
    overview: ['服务器 · 概况', 'Plan 只读数据：TPS / MSPT、在线与资源概览'],
    players: ['服务器 · 玩家', '查玩家档案，按最近在线分页浏览'],
    ranks: ['服务器 · 排行榜', '南瓜币、在线时长、阵亡与击杀榜单'],
    groups: ['服务器 · 展示群', '勾选允许查询服务器数据的群，保存立即生效'],
    commands: ['服务器 · 群内命令', '9 条服务器命令的别名与用途速查'],
    guild: ['服务器 · 公会', '公会资料、成员贡献、公告与审批，一页看全'],
    mcbind: ['服务器 · MC 绑定', 'QQ 与 Java / 基岩角色的绑定关系与名额'],
    bridge: ['服务器 · 群服互通', 'MCQQBotBridge 自研插件桥：游戏 ↔ QQ 群聊天、进退服播报与游戏内绑定'],
    mcsm: ['服务器 · MCSM 面板', '嵌入已部署的 MCSManager 网页：启停、控制台与文件管理都在里面']
  };
  var pendingServerTab = null;


  var NAV_GROUPS = {
    send: 'chat', messages: 'chat', events: 'chat', ai: 'chat',
    activity: 'play', schedule: 'play', members: 'play', gacha: 'play', favor: 'play', fortune: 'play', fun: 'play', minigames: 'play', welcome: 'play', soup: 'play', poke: 'play',
    settings: 'settings', runtime: 'settings', commands: 'settings', custom: 'settings', rules: 'settings', usage: 'settings', countdown: 'settings', datareset: 'settings',
    mcres: 'mctools', mcitems: 'mctools'
  };
  var NAV_COLLAPSED_KEY = 'qqbot.navCollapsed';

  function navGroupSave() {
    var state = {};
    document.querySelectorAll('.nav-group.open').forEach(function (group) {
      state[group.getAttribute('data-group')] = 1;
    });
    try { localStorage.setItem('qqbot.navGroups', JSON.stringify(state)); } catch (error) {}
  }

  /** 收起/展开整个左侧菜单（窄图标条 ↔ 完整菜单），状态记在 localStorage。 */
  function navSetCollapsed(collapsed) {
    document.body.classList.toggle('nav-collapsed', !!collapsed);
    var btn = $('sideToggle');
    if (btn) {
      btn.textContent = collapsed ? '»' : '«';
      btn.title = collapsed ? '展开左侧菜单' : '收起左侧菜单';
    }
    try { localStorage.setItem(NAV_COLLAPSED_KEY, collapsed ? '1' : '0'); } catch (error) {}
  }
  function navIsCollapsed() { return document.body.classList.contains('nav-collapsed'); }
  function navExpandIfCollapsed() { if (navIsCollapsed()) navSetCollapsed(false); }

  /** 关掉所有展开的分组（以及服务器子菜单），手风琴只保留当前一个。 */
  function navCloseGroups() {
    document.querySelectorAll('.nav-group.open').forEach(function (group) { group.classList.remove('open'); });
    if (typeof setServerSub === 'function') setServerSub(false);
    navGroupSave();
  }

  /** 手风琴：同一时间只允许一个分组展开；展开时若侧栏收起会先展开侧栏。 */
  function navGroupToggle(name, open) {
    var group = document.querySelector('.nav-group[data-group="' + name + '"]');
    if (!group) return;
    var next = open === undefined ? !group.classList.contains('open') : !!open;
    if (next) {
      navExpandIfCollapsed();
      // 打开这一组就合上其它分组（含服务器子菜单）
      document.querySelectorAll('.nav-group.open').forEach(function (g) {
        if (g !== group) g.classList.remove('open');
      });
      if (typeof setServerSub === 'function') setServerSub(false);
    }
    group.classList.toggle('open', next);
    navGroupSave();
  }

  /** 切到某个页签时让左侧对应项露出：分组内页签展开该组；顶级项（概览/发消息/服务器）合上所有分组。 */
  function navRevealTab(tab) {
    var g = NAV_GROUPS[tab];
    if (g) { navGroupToggle(g, true); return; }
    document.querySelectorAll('.nav-group.open').forEach(function (group) { group.classList.remove('open'); });
    navGroupSave();
  }

  function navGroupsInit() {
    var saved = {};
    try { saved = JSON.parse(localStorage.getItem('qqbot.navGroups') || '{}') || {}; } catch (error) {}
    // 以前可能存了多个分组展开，现在手风琴只恢复第一个
    var opened = false;
    document.querySelectorAll('.nav-group').forEach(function (group) {
      var name = group.getAttribute('data-group');
      var open = !!saved[name] && !opened;
      if (open) opened = true;
      group.classList.toggle('open', open);
      var head = group.querySelector('.nav-group-head');
      if (head) head.onclick = function () {
        // 侧栏收起时看不到分组项，点分组头先展开侧栏再开这一组
        if (navIsCollapsed()) { navSetCollapsed(false); navGroupToggle(name, true); return; }
        navGroupToggle(name);
      };
    });
    // 侧栏收起/展开按钮
    var toggleBtn = $('sideToggle');
    if (toggleBtn) toggleBtn.onclick = function () { navSetCollapsed(!navIsCollapsed()); };
    var collapsedSaved = false;
    try { collapsedSaved = localStorage.getItem(NAV_COLLAPSED_KEY) === '1'; } catch (error) {}
    navSetCollapsed(collapsedSaved);
  }

  // ---- 顶部页签：可关闭、可右键菜单，打开过的页面常驻标签栏 ----
  function tabTitle(name) {
    if (name === 'server') {
      var meta = SV_TITLES[svState && svState.tab];
      if (meta) return meta[0];
    }
    if (name === 'minigames' && typeof mgState !== 'undefined' && mgState && mgState.sub &&
        typeof MG_TITLES !== 'undefined' && MG_TITLES[mgState.sub]) {
      return '小游戏 · ' + MG_TITLES[mgState.sub];
    }
    return TITLES[name] ? TITLES[name][0] : name;
  }
  function tabHint(name) {
    return TITLES[name] ? TITLES[name][1] : '';
  }
  function tabSave() {
    try { localStorage.setItem(TAB_KEY, JSON.stringify({ list: openTabs, active: currentTab })); } catch (error) {}
  }
  function tabLoad() {
    var saved = null;
    try { saved = JSON.parse(localStorage.getItem(TAB_KEY) || 'null'); } catch (error) {}
    if (saved && Array.isArray(saved.list)) {
      var clean = saved.list.filter(function (key) { return !!TITLES[key]; });
      if (clean.length) openTabs = clean;
      if (saved.active && openTabs.indexOf(saved.active) >= 0) currentTab = saved.active;
    }
  }
  function tabRender() {
    var bar = $('tabbar');
    if (!bar) return;
    var list = openTabs.filter(function (key) { return !!TITLES[key]; });
    openTabs = list;
    bar.innerHTML = list.length
      ? list.map(function (key) {
        var active = key === currentTab;
        return '<div class="tab-chip' + (active ? ' active' : '') + '" role="tab" tabindex="0" aria-selected="'
          + (active ? 'true' : 'false') + '" data-tab-key="' + key + '" title="' + esc(tabTitle(key))
          + (tabHint(key) ? ' · ' + esc(tabHint(key)) : '') + '（右键更多操作）">'
          + '<span>' + esc(tabTitle(key)) + '</span>'
          + '<button type="button" class="tab-x" data-tab-close="' + key + '" title="关闭此页签" aria-label="关闭 ' + esc(tabTitle(key)) + '">×</button></div>';
      }).join('')
      : '<span class="tab-empty">所有页签已关闭，从左侧菜单点开任意页面</span>';
    var blank = $('tabAllClosed');
    if (blank) blank.hidden = list.length > 0;
  }
  function tabHideMenu() {
    var menu = $('tabMenu');
    if (menu) menu.classList.remove('show');
    tabMenuKey = '';
  }
  function tabShowMenu(event, key) {
    event.preventDefault();
    tabMenuKey = key;
    var menu = $('tabMenu');
    if (!menu) return;
    menu.classList.add('show');
    var w = menu.offsetWidth || 150, h = menu.offsetHeight || 130;
    menu.style.left = Math.max(4, Math.min(event.clientX || 0, window.innerWidth - w - 6)) + 'px';
    menu.style.top = Math.max(4, Math.min(event.clientY || 0, window.innerHeight - h - 6)) + 'px';
  }
  function tabClose(key) {
    var idx = openTabs.indexOf(key);
    if (idx < 0) return;
    openTabs.splice(idx, 1);
    if (key === currentTab) {
      var next = openTabs[idx] || openTabs[idx - 1] || '';
      if (next) { switchTab(next); return; }
      tabClearAll();
      return;
    }
    tabSave();
    tabRender();
  }
  function tabClearAll() {
    openTabs = [];
    currentTab = '';
    document.querySelectorAll('.nav-item[data-tab].active, .nav-sub-item.active').forEach(function (btn) {
      btn.classList.remove('active');
    });
    document.querySelectorAll('.tab.active').forEach(function (el) { el.classList.remove('active'); });
    stopLogTimer();
    tabSave();
    tabRender();
  }
  function tabMenuAction(action) {
    var key = tabMenuKey;
    tabHideMenu();
    if (!key || openTabs.indexOf(key) < 0) return;
    var idx = openTabs.indexOf(key);
    if (action === 'close') tabClose(key);
    else if (action === 'others') {
      openTabs = [key];
      if (currentTab !== key) switchTab(key); else { tabSave(); tabRender(); }
    } else if (action === 'right') {
      openTabs = openTabs.slice(0, idx + 1);
      if (openTabs.indexOf(currentTab) < 0) switchTab(key); else { tabSave(); tabRender(); }
    } else if (action === 'all') {
      tabClearAll();
    }
  }
  function tabInit() {
    tabLoad();
    tabRender();
    var bar = $('tabbar');
    if (bar) {
      bar.addEventListener('click', function (event) {
        var close = event.target.closest('[data-tab-close]');
        if (close) { event.stopPropagation(); tabClose(close.getAttribute('data-tab-close')); return; }
        var chip = event.target.closest('[data-tab-key]');
        if (chip) switchTab(chip.getAttribute('data-tab-key'));
      });
      bar.addEventListener('keydown', function (event) {
        if (event.key !== 'Enter' && event.key !== ' ') return;
        var chip = event.target.closest('[data-tab-key]');
        if (!chip || event.target !== chip) return;
        event.preventDefault();
        switchTab(chip.getAttribute('data-tab-key'));
      });
      bar.addEventListener('contextmenu', function (event) {
        var chip = event.target.closest('[data-tab-key]');
        if (chip) tabShowMenu(event, chip.getAttribute('data-tab-key'));
      });
    }
    var menu = $('tabMenu');
    if (menu) {
      menu.addEventListener('click', function (event) {
        var btn = event.target.closest('[data-tm]');
        if (btn) tabMenuAction(btn.getAttribute('data-tm'));
      });
    }
    document.addEventListener('click', function (event) {
      if (!event.target.closest('#tabMenu')) tabHideMenu();
    });
    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape') tabHideMenu();
    });
    if (currentTab !== 'overview' && openTabs.indexOf(currentTab) >= 0) switchTab(currentTab);
  }

  function switchTab(name) {
    if (name === 'fun') name = 'minigames';
    if (name === 'data') name = 'countdown';
    if (name === 'mcbind' || name === 'guild') {
      pendingServerTab = name;
      name = 'server';
    }
    if (openTabs.indexOf(name) < 0) openTabs.push(name);
    currentTab = name;
    document.querySelectorAll('.nav-item[data-tab]').forEach(function (btn) {
      btn.classList.toggle('active', btn.dataset.tab === name);
    });
    navRevealTab(name);
    setServerSub(name === 'server');
    document.querySelectorAll('.tab').forEach(function (tab) {
      tab.classList.toggle('active', tab.id === 'tab-' + name);
    });
    tabSave();
    tabRender();
    if (name === 'commands') { loadCommands(); loadCmdTargets(); }
    if (name === 'custom') loadCustomCommands();
    if (name === 'rules') loadChatRules();
    if (name === 'send') loadSendTargets();
    if (name === 'countdown') loadCountdowns();
    if (name === 'server') loadServerModule();
    if (name === 'activity') loadActivities();
    if (name === 'schedule') { loadSchGroups(); loadSchedules(); }
    if (name === 'gallery') loadGallery();
    if (name === 'messages') loadMessages();
    if (name === 'ai') loadAiLogs(0);
    if (name === 'events') { loadEventTypes(); loadEvents(0); }
    if (name === 'members') loadMembers();
    if (name === 'gacha') loadGacha();
    if (name === 'favor') loadFavor();
    if (name === 'fortune') loadFortune();
    if (name === 'minigames') loadMiniGames();
    if (name === 'welcome') loadWelcome();
    if (name === 'soup') { loadSoup(); loadSoupGames(); loadSoupLibrary(); }
    if (name === 'poke') loadPoke();
    if (name === 'usage') loadUsage();
    if (name === 'logs') { loadLogs(0); startLogTimer(); } else { stopLogTimer(); }
    if (name === 'settings') { loadOverview(); loadSettings(); }
    if (name === 'runtime') loadOverview();
    if (name === 'mcres') loadMcres();
    if (name === 'mcitems') loadMcItems();
  }


  function applyTheme(theme) {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem(THEME_KEY, theme);
  }
  applyTheme(localStorage.getItem(THEME_KEY) || 'dark');
  $('themeBtn').onclick = function () {
    applyTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark');
  };

  async function openTokenDialog() {
    var value = await uiPrompt('输入 X-Local-Token（留空表示清除）：', token);
    if (value === null) return;
    token = value.trim();
    if (token) localStorage.setItem(KEY, token); else localStorage.removeItem(KEY);
    showAlert('Token 已保存到当前浏览器');
    loadOverview();
    loadMsgBubble(true);
  }
  $('tokenBtn').onclick = openTokenDialog;
  $('tokenBtn2').onclick = openTokenDialog;
  $('clearTokenBtn').onclick = function () {
    token = ''; localStorage.removeItem(KEY); showAlert('已清除浏览器 Token');
  };
  $('loginOk').onclick = function () {
    var value = $('loginToken').value.trim();
    if (!value) { showAlert('Token 不能为空', 'err'); return; }
    token = value; localStorage.setItem(KEY, token); hideLogin(); loadOverview(); loadMsgBubble(true);
  };
  $('loginToken').onkeydown = function (event) { if (event.key === 'Enter') $('loginOk').click(); };

  if (typeof loadOverview === 'function') loadOverview();
  // 支持 ?tab=guild&wtab=roster 直接打开某一页 / 公会战某个子页（截图 / 收藏 / 分享都方便）
