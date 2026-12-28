/**
 * 从真实命令注册表生成分页菜单图。
 * 用法：npm run build && node scripts/gen-menu.cjs
 * 分类里出现不存在的命令会直接报错，避免菜单出现「画饼」功能。
 */
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const dist = path.join(root, 'dist');
if (!fs.existsSync(path.join(dist, 'commands.js'))) {
  throw new Error('找不到 dist/，请先运行 npm run build');
}

const { loadConfig } = require(path.join(dist, 'config'));
const { Logger } = require(path.join(dist, 'logger'));
const { QQBot } = require(path.join(dist, 'bot'));
const { NullDatabase } = require(path.join(dist, 'db'));
const { registerBuiltinCommands } = require(path.join(dist, 'commands'));
const { registerPopularFeatures } = require(path.join(dist, 'features/popular'));
const { registerMcBindCommands } = require(path.join(dist, 'features/mcbind'));
const { registerMarkdownFeatures } = require(path.join(dist, 'features/markdown'));
const { registerAiCommands } = require(path.join(dist, 'features/ai'));
const { registerModerationCommands } = require(path.join(dist, 'features/moderation'));
const { registerMuteCommands } = require(path.join(dist, 'features/mute'));
const { registerSchedulerCommands } = require(path.join(dist, 'features/scheduler'));
const { registerMorningCommands } = require(path.join(dist, 'features/morning'));
const { registerActivityCommands } = require(path.join(dist, 'features/activity'));
const { registerNightCommands } = require(path.join(dist, 'features/night'));
const { registerGreetingCommands } = require(path.join(dist, 'features/greeting'));
const { registerToolCommands } = require(path.join(dist, 'features/tools'));
const { registerGameCommands } = require(path.join(dist, 'features/games'));
const { registerCardCommands } = require(path.join(dist, 'features/cards'));
const { registerServerInfoCommands } = require(path.join(dist, 'features/serverinfo'));
const { registerGuildCommands } = require(path.join(dist, 'features/guild'));
const { registerGuildWarCommands } = require(path.join(dist, 'features/guildwar'));
const { registerFavorCommands } = require(path.join(dist, 'features/favor'));
const { registerFunCommands } = require(path.join(dist, 'features/fun'));
const { registerFunPushCommands } = require(path.join(dist, 'features/funpush'));
const { registerSoupCommands } = require(path.join(dist, 'features/soup'));
const { registerWelcomeCommands } = require(path.join(dist, 'features/welcome'));
const { registerLoveCommands } = require(path.join(dist, 'features/love'));
const { registerPokeCommands } = require(path.join(dist, 'features/poke'));

const config = loadConfig({ dryRun: true });
const logger = new Logger('error');
const bot = new QQBot(config, logger);
bot.logger = logger;
bot.db = new NullDatabase();
registerBuiltinCommands(bot.router);
registerPopularFeatures(bot.router, bot.db);
registerMcBindCommands(bot.router, bot.db);
registerMarkdownFeatures(bot.router, bot.db);
registerAiCommands(bot.router, config, bot.db, logger);
registerModerationCommands(bot.router, bot.db);
registerMuteCommands(bot.router, bot.db);
registerSchedulerCommands(bot.router, bot.db);
registerMorningCommands(bot.router, bot.db);
registerActivityCommands(bot.router, bot.db);
registerNightCommands(bot.router, bot.db);
registerGreetingCommands(bot.router, bot.db);
registerToolCommands(bot.router, config, bot.db);
registerGameCommands(bot.router, bot.db);
registerCardCommands(bot.router);
registerServerInfoCommands(bot.router, bot.db);
registerGuildCommands(bot.router, bot.db);
registerGuildWarCommands(bot.router, bot.db);
registerFavorCommands(bot.router, bot.db);
registerFunCommands(bot.router, bot.db);
registerFunPushCommands(bot.router, bot.db);
registerSoupCommands(bot.router, bot.db);
registerWelcomeCommands(bot.router, bot.db);
registerLoveCommands(bot.router, bot.db);
registerPokeCommands(bot.router);

const commands = new Map(bot.router.list().map((item) => [item.name, item]));

const pages = [
  {
    title: '基础 · 消息',
    groups: [
      { name: '基础 · 查询', items: ['help', 'menu', 'ping', 'echo', 'fix', 'id', 'search', '搜索', 'status', 'config', '群公告', '我的资料'] },
      { name: '消息 · 富媒体', items: ['say', '发图', '发视频', '发媒体', '发语音', '发文件', '引用', '撤回', '撤回列表', '按钮', '按钮自检', '卡片', '解析', 'md', 'md模板'] },
    ],
  },
  {
    title: '积分 · MC · 娱乐',
    groups: [
      { name: '签到 · 积分 · 随机', items: ['签到', '积分榜', '我的积分', '倒计时', '骰子', '猜拳', '硬币', '抽签', '运势', '随机数'] },
      { name: '娱乐 · 趣味', items: ['赛马', '押注', '转盘', '数字炸弹', '海龟汤', '戳一戳'] },
      { name: 'MC 角色绑定', items: ['绑定', '解绑', '我的绑定', '绑定列表', '名额', '代绑', '强制解绑'] },
      { name: '服务器数据（Plan）', items: ['南瓜币', '我的南瓜币', '在线榜', '阵亡榜', '击杀榜', '玩家列表', '玩家', '在线', '服务器'] },
      { name: '公会 · 社交', items: ['公会', '公会菜单', '公会战', '公会战菜单'] },
    ],
  },
  {
    title: '群管 · 工具',
    groups: [
      { name: '群管 · 审核', items: ['防刷', '黑名单', '违规记录', '禁言', '解禁', '禁言列表', '禁言记录', '群信息', '入群申请', '审批', '群成员', '入群欢迎'] },
      { name: '定时 · 早安', items: ['早安', '早安开', '早安关', '早安图'] },
      { name: '定时 · 晚安', items: ['晚安', '晚安开', '晚安关', '图库'] },
      { name: '定时 · 其他', items: ['提醒', '每天', '每分', '任务列表', '任务删', '订阅', '订阅列表', '订阅删'] },
      { name: '工具 · 词库', items: ['天气', '翻译', '群报', '词云', '词云屏蔽'] },
      { name: 'AI · 对话', items: ['ai', 'ai清空'] },
    ],
  },
  {
    title: '活动 · 好感',
    groups: [
      { name: '活动 · 报名', items: ['活动', '活动发起', '报名', '退报名', '名单'] },
      { name: '活动 · 现场', items: ['活动签到', '活动统计', '活动通知', '活动提醒'] },
      { name: '活动 · 模板', items: ['活动模板', '活动模板用', '活动模板存', '活动模板删'] },
      { name: '活动 · 管理', items: ['活动改', '活动结束', '活动取消'] },
      { name: '娱乐 · 好感', items: ['一言', '钓鱼', '抽卡', '成语', '真心话', '我的战绩', '好感度', '送好感', '好感榜'] },
      { name: '趣味 · 养成', items: ['周报', '成就', '宠物', '喂宠物', '结缘', '塔罗', '投票', '玩法', '玩法播报', '心动物语'] },
    ],
  },
];

/**
 * 不上菜单的命令（留空表示所有注册命令都上图）。
 * 校验时一并跳过，否则「真实命令必须全部进菜单」会报错。
 */
const HIDDEN = new Set([]);

// 校验：分类里的命令必须真实存在；真实命令必须全部出现在菜单里。
const listed = new Set();
for (const page of pages) {
  for (const group of page.groups) {
    for (const name of group.items) {
      if (!commands.has(name)) throw new Error(`菜单里写了不存在的命令：${name}`);
      if (listed.has(name)) throw new Error(`菜单重复命令：${name}`);
      listed.add(name);
    }
  }
}
const missing = [...commands.keys()].filter((name) => !listed.has(name) && !HIDDEN.has(name));
if (missing.length) throw new Error(`以下命令没进菜单：${missing.join(', ')}`);

const esc = (value) => String(value).replace(/[&<>"']/g, (c) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
}[c]));

/**
 * 菜单描述里要露出的常用别名。
 * 规则：中文别名优先（短的在前），没有中文就挑 ≤6 字母的英文别名；
 * 最多两个，太长（比如 hitokoto / translate）就不露，免得把描述挤没。
 */
function aliasHint(name) {
  const command = commands.get(name);
  const aliases = (command?.aliases ?? [])
    .map((alias) => String(alias).trim())
    .filter((alias) => alias && alias.toLowerCase() !== name.toLowerCase());
  if (aliases.length === 0) return '';
  const isCn = (text) => /[\u4e00-\u9fa5]/.test(text);
  const byLen = (a, b) => a.length - b.length || a.localeCompare(b);
  const picked = [
    ...aliases.filter(isCn).sort(byLen).slice(0, 1),
    ...aliases.filter((alias) => !isCn(alias) && alias.length <= 6).sort(byLen).slice(0, 1),
  ];
  if (picked.length === 0) return '';
  // 两个加起来太长就只留中文那个
  if (picked.join(' ').length > 10) picked.length = 1;
  return picked.map((alias) => `/${alias}`).join(' ');
}

/** 菜单只显示简短用途，完整参数用法由 /help 提供。 */
function shortDesc(text, max = 26) {
  let value = String(text ?? '').trim();
  value = value.replace(/（[^）]*）/g, '').replace(/\([^)]*\)/g, '').trim();
  if (/^管理员[：:]/.test(value)) value = value.replace(/^管理员[：:]\s*/, '');
  const head = value.split(/[：:；;]/)[0].trim();
  const out = head.length >= 2 ? head : value;
  if (out.length <= max) return out;
  // 超长就在空格/斜杠处断开并加省略号，避免把「支持 1s /」这类切一半
  const cut = out.slice(0, max);
  const stop = Math.max(cut.lastIndexOf(' '), cut.lastIndexOf('/'), cut.lastIndexOf('，'), cut.lastIndexOf('、'));
  const body = (stop >= Math.min(12, max) ? cut.slice(0, stop) : cut).trim().replace(/[，/、,]$/, '');
  return `${body}…`;
}

function renderPage(index) {
  const page = pages[index];
  const total = pages.length;
  const next = index + 1 < total ? `/menu ${index + 2} 下一页` : '/menu 回到第一页';
  const groups = page.groups.map((group) => `
      <div class="group">
        <h2>${esc(group.name)}</h2>
        ${group.items.map((name, i) => {
    const hint = aliasHint(name);
    const desc = shortDesc(commands.get(name).description, hint ? Math.max(10, 24 - hint.length) : 26);
    const alias = hint ? `<span class="alias">（${esc(hint)}）</span>` : '';
    return `<div class="item"><span class="num">${i + 1}.</span><span class="cmd">${esc(name)}</span><span class="desc">${esc(desc)}${alias}</span></div>`;
  }).join('\n        ')}
      </div>`).join('');
  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<title>猫娘 · 指令菜单 ${index + 1}/${total}</title>
<style>
  * { box-sizing: border-box; }
  body {
    margin: 0; padding: 26px 30px 30px;
    width: 980px; height: 900px;
    background: #0a0f1c;
    background-image:
      linear-gradient(rgba(0,217,255,.035) 1px, transparent 1px),
      linear-gradient(90deg, rgba(0,217,255,.035) 1px, transparent 1px);
    background-size: 28px 28px;
    font-family: "Microsoft YaHei", "PingFang SC", sans-serif;
    color: #d7e6f2;
  }
  .head { display: flex; align-items: baseline; gap: 14px; margin-bottom: 18px; }
  .head h1 { margin: 0; font-size: 30px; font-weight: 800; letter-spacing: 2px; color: #eafcff; text-shadow: 0 0 18px rgba(0,217,255,.55); }
  .head span { font-size: 14px; color: #5f7d92; letter-spacing: 1px; }
  .columns { column-count: 2; column-gap: 26px; }
  .group { break-inside: avoid; margin-bottom: 15px; }
  .group h2 {
    margin: 0 0 8px; font-size: 13px; font-weight: 700; letter-spacing: 2px;
    color: #00d9ff; border-bottom: 1px solid rgba(0,217,255,.22); padding-bottom: 5px;
  }
  .item {
    display: flex; align-items: center; height: 34px; margin-bottom: 5px;
    background: rgba(16,28,46,.82); border: 1px solid rgba(0,217,255,.14);
    border-radius: 5px; padding: 0 10px; break-inside: avoid;
  }
  .num { width: 24px; font-size: 11px; color: #4f6b80; font-family: Consolas, monospace; }
  .cmd {
    width: 82px; font-size: 14px; font-weight: 700; color: #7fe9ff;
    font-family: Consolas, "Microsoft YaHei", monospace;
  }
  .desc { font-size: 12px; color: #a9c2d4; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
  .alias { color: #5c9ec0; }
  .foot { margin-top: 12px; font-size: 12px; color: #4f6b80; text-align: right; }
</style>
</head>
<body>
  <div class="head"><h1>猫娘 · 指令菜单</h1><span>${esc(page.title)}　${index + 1}/${total}　@机器人 + 指令 使用</span></div>
  <div class="columns">${groups}
  </div>
  <div class="foot">QQBOT · MENU　${esc(next)}</div>
</body>
</html>
`;
}

const edge = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
if (!fs.existsSync(edge)) throw new Error(`找不到 Edge：${edge}`);

for (let i = 0; i < pages.length; i += 1) {
  const htmlName = i === 0 ? 'menu.html' : `menu-${i + 1}.html`;
  const pngName = i === 0 ? 'menu.png' : `menu-${i + 1}.png`;
  const htmlPath = path.join(root, 'scripts', htmlName);
  const pngPath = path.join(root, 'public', pngName);
  fs.writeFileSync(htmlPath, renderPage(i), 'utf8');
  execFileSync(edge, [
    '--headless=new', '--disable-gpu', '--hide-scrollbars',
    '--window-size=980,900', '--virtual-time-budget=1500',
    `--screenshot=${pngPath}`,
    `file:///${htmlPath.replace(/\\/g, '/')}`,
  ], { stdio: 'ignore' });
  const size = fs.statSync(pngPath).size;
  if (size < 10000) throw new Error(`${pngName} 生成失败（只有 ${size} 字节）`);
  const count = pages[i].groups.reduce((n, g) => n + g.items.length, 0);
  console.log(`✓ ${pngName}  ${count} 条命令  ${(size / 1024).toFixed(0)}KB`);
}
// 页数变少时，旧的分页图/模板会留成「过期菜单」，这里一并清掉。
const expected = new Set(pages.map((_, i) => (i === 0 ? 'menu' : `menu-${i + 1}`)));
for (const [dir, ext] of [[path.join(root, 'public'), '.png'], [path.join(root, 'scripts'), '.html']]) {
  for (const file of fs.readdirSync(dir)) {
    const match = /^(menu(?:-\d+)?)\.(png|html)$/.exec(file);
    if (!match || match[2] !== ext.slice(1)) continue;
    if (expected.has(match[1])) continue;
    fs.unlinkSync(path.join(dir, file));
    console.log(`- 已删除过期菜单：${path.relative(root, path.join(dir, file))}`);
  }
}

const hiddenNow = [...HIDDEN].filter((name) => commands.has(name));
console.log(`完成：共 ${listed.size} 条上菜单 / ${commands.size} 条真实命令` +
  `${hiddenNow.length ? `（不上菜单：${hiddenNow.join('、')}）` : ''}，${pages.length} 页`);
