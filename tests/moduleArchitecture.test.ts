import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { MODULES, moduleOverview, validateModuleCatalog } from '../src/modules';
import { registerAllCommands } from '../src/registry';
import { loadConfig } from '../src/config';
import { Logger } from '../src/logger';
import { QQBot } from '../src/bot';
import { NullDatabase } from '../src/db';
import { LocalHttpServer } from '../src/http';
import { waitPort } from './support';

const root = process.cwd();
const html = fs.readFileSync(path.join(root, 'public/index.html'), 'utf8');

/** 路由 pattern 是否落在某模块的 apiPatterns 中（精确 / 前缀 * / 通配段）。 */
function routeMatches(pattern: string, apiPattern: string): boolean {
  if (pattern === apiPattern) return true;
  if (apiPattern === '*') return true;
  if (apiPattern.endsWith('*')) {
    const prefix = apiPattern.slice(0, -1);
    return pattern.startsWith(prefix);
  }
  const a = apiPattern.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '[^/]*');
  return new RegExp(`^${a}$`).test(pattern);
}

test('模块清单自身无重复（id / 命令 / tab / 脚本 / 路由）', () => {
  assert.deepEqual(validateModuleCatalog(), []);
  assert.equal(MODULES.length, 12);
});

test('架构守门：全部真实注册命令都归属唯一模块，无遗漏无重复', () => {
  const cfg = loadConfig({ dryRun: true }, { ...process.env, QQBOT_DB_ENABLED: 'false' });
  const bot = new QQBot(cfg, new Logger('error'));
  registerAllCommands(bot, cfg, new NullDatabase(), new Logger('error'));
  const actual = bot.router.list().map((c) => c.name);
  const declared = MODULES.flatMap((m) => m.commands);
  assert.equal(new Set(actual).size, actual.length, '真实命令不能有重名');
  assert.equal(new Set(declared).size, declared.length, '清单命令不能有重名');
  assert.deepEqual([...declared].sort(), [...actual].sort(), '清单命令必须与真实注册命令完全一致');
});

test('架构守门：后台每个 tab 与前端 TS/SFC 源码都归属唯一模块', () => {
  const pagesDir = path.resolve(root, 'web/src/views');
  const tabs = fs.readdirSync(pagesDir).filter((f) => /^Tab.*\.vue$/.test(f))
    .map((f) => `tab-${f.slice(3, -4).replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase()}`)
    .concat(['tab-vue-modules']); // 模块中心页由 ModuleCenter.vue 承载（App.vue 的 'vue-modules' 视图）
  // 前端源码全集：web/src 下全部 .vue / .ts / .scss（子组件 views/server/* 也在内）
  const scripts: string[] = [];
  const walk = (dir: string): void => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) { walk(full); continue; }
      if (entry.name.endsWith('.vue') || entry.name.endsWith('.ts') || entry.name.endsWith('.scss')) {
        scripts.push(path.relative(root, full).replace(/\\/g, '/'));
      }
    }
  };
  walk(path.resolve(root, 'web/src'));
  const declaredTabs = MODULES.flatMap((m) => m.tabs);
  const declaredScripts = MODULES.flatMap((m) => m.scripts);
  assert.deepEqual([...declaredTabs].sort(), [...tabs].sort(), '后台 tab 必须全部登记到模块清单');
  assert.deepEqual([...new Set(declaredScripts)].sort(), [...new Set(scripts)].sort(),
    'web/src 下每个前端源码文件必须登记到模块清单，且清单不得引用不存在的文件');
});

test('架构守门：HTTP 路由表每一条都归属唯一模块', () => {
  const src = fs.readFileSync(path.join(root, 'src/http.ts'), 'utf8');
  const patterns = [...src.matchAll(/pattern: '([^']+)'/g)].map((m) => m[1]);
  assert.ok(patterns.length > 100, '路由表不应为空');
  const unmatched = patterns.filter((p) => !MODULES.some((m) => m.apiPatterns.some((a) => routeMatches(p, a))));
  assert.deepEqual(unmatched, [], '以下路由未归属任何模块');
});

test('接口：GET /api/modules 返回模块总览与校验结果', async () => {
  const cfg = loadConfig({ dryRun: true }, { ...process.env, QQBOT_HTTP_PORT: '0', QQBOT_HTTP_TOKEN: 'mod-token', QQBOT_DB_ENABLED: 'false' });
  const bot = new QQBot(cfg, new Logger('error'));
  bot.db = new NullDatabase();
  registerAllCommands(bot, cfg, bot.db, new Logger('error'));
  const server = new LocalHttpServer(bot, new Logger('error'));
  server.start();
  try {
    const base = `http://127.0.0.1:${await waitPort(server)}`;
    const res = await fetch(`${base}/api/modules`, { headers: { 'X-Local-Token': 'mod-token' } });
    assert.equal(res.status, 200);
    const data = await res.json() as any;
    assert.equal(data.ok, true);
    assert.equal(data.modules.length, moduleOverview().length);
    assert.deepEqual(data.errors, []);
    assert.ok(data.totals.commands >= 130);
    assert.ok(data.totals.modules === 12);
  } finally {
    server.stop();
  }
});

test('全量 Vue 架构守门：App.vue 真渲染外壳 + 每页懒加载 chunk', () => {
  const js = path.resolve(root, 'public/app/vue-app.js');
  const css = path.resolve(root, 'public/app/style.css');
  assert.ok(fs.existsSync(js) && fs.statSync(js).size > 20_000, 'Vue 主包必须随 public 一起交付');
  assert.ok(fs.existsSync(css) && fs.statSync(css).size > 20_000, 'SCSS 编译样式必须随 public 一起交付');
  assert.ok(html.includes('src="/app/vue-app.js"') && html.includes('href="/app/style.css"'), 'index.html 应引入 Vue 产物');
  assert.ok(html.includes('<div id="app">'), 'index.html 只保留 Vue 根挂载点，页面由 Vue 渲染');
  assert.ok(!html.includes('/admin.css'), 'index.html 不应直接加载 admin.scss 源');

  const app = fs.readFileSync(path.resolve(root, 'web/src/App.vue'), 'utf8');
  const pagesDir = path.resolve(root, 'web/src/views');
  const pageFiles = fs.readdirSync(pagesDir).filter((f) => /^Tab.*\.vue$/.test(f));
  assert.ok(pageFiles.length >= 25, '应包含全部后台页面 SFC');
  for (const f of pageFiles) {
    const comp = f.slice(0, -4);
    assert.ok(app.includes(`'@/views/${comp}.vue'`), `App.vue 缺少 ${comp} 懒加载引用`);
  }
  const main = fs.readFileSync(path.resolve(root, 'web/src/main.ts'), 'utf8');
  assert.equal((main.match(/createApp\(/g) || []).length, 1, 'main.ts 只有一个根 app');
  assert.ok(main.includes("mount('#app')"), '根 app 挂载到 #app');
  assert.ok(main.includes("import './styles/base.scss'") && main.includes("import './styles/admin.scss'"), '样式应统一为 SCSS');
});
