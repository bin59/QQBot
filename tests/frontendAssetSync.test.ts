import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

/**
 * 前端资产守门（后台已全面 Vue 3 化，2.85.61 起旧 modules/*.ts 全部退役）：
 *   - 浏览器只加载 Vue 产物（public/app/vue-app.js + style.css），index.html 只是空挂载点；
 *   - web/src 下不再有任何旧原生 JS 模块（modules/、router/ 加载器）；
 *   - 26 个页面 SFC 由 App.vue 懒加载 + KeepAlive，每页独立 chunk；
 *   - 所有 /api/ 调用匹配后端路由表。
 */
const root = process.cwd();
const html = fs.readFileSync(path.join(root, 'public/index.html'), 'utf8').replace(/\r\n/g, '\n');

function walkSources(dir: string): string[] {
  const out: string[] = [];
  const walk = (d: string): void => {
    for (const entry of fs.readdirSync(d, { withFileTypes: true })) {
      const full = path.join(d, entry.name);
      if (entry.isDirectory()) { walk(full); continue; }
      if (entry.name.endsWith('.ts') || entry.name.endsWith('.vue')) out.push(fs.readFileSync(full, 'utf8'));
    }
  };
  walk(dir);
  return out;
}

test('index.html 只是 Vue 挂载点：只加载 vue-app.js 与 style.css，无静态外壳', () => {
  assert.ok(!fs.existsSync(path.join(root, 'public/js')), 'public/js 目录应已全部迁入 TypeScript');
  assert.ok(!fs.existsSync(path.join(root, 'web/src/legacy')), 'web/src/legacy 不应存在');
  assert.ok(html.includes('<div id="app">'), 'index.html 应有 Vue 根挂载点');
  assert.ok(html.includes('src="/app/vue-app.js"'), 'index.html 应加载 Vue 主包');
  assert.ok(html.includes('href="/app/style.css"'), 'index.html 应加载编译样式 style.css');
  assert.ok(!html.includes('/admin.css'), 'index.html 不应直接加载 admin.scss 源');
  assert.ok(!html.includes('<section class="tab'), 'index.html 不应再包含静态页面骨架（全部由 Vue 渲染）');
  assert.ok(!html.includes('<Tab') && !html.includes('{{'), 'index.html 不得残留 Vue 组件标签或插值');
});

test('旧模块体系已全部删除：modules/ 与按需加载器 router/ 不应存在', () => {
  assert.ok(!fs.existsSync(path.join(root, 'web/src/modules')), 'web/src/modules（旧原生 JS 模块）应已删除');
  assert.ok(!fs.existsSync(path.join(root, 'web/src/router')), 'web/src/router（旧按需加载器）应已删除');
  assert.ok(!fs.existsSync(path.join(root, 'scripts/sync-shell.mjs')), 'sync-shell.mjs（静态外壳同步脚本）应已删除');
  for (const src of walkSources(path.join(root, 'web/src'))) {
    assert.ok(!src.includes('@ts-nocheck'), '前端源码不应再有 @ts-nocheck 过渡标记');
    assert.ok(!/window\.S\b|S\.showAlert|S\.tabRender/.test(src), '前端源码不应再挂 window.S 全局');
  }
});

test('App.vue 懒加载全部页面 SFC，每页编译成独立 chunk', () => {
  const app = fs.readFileSync(path.join(root, 'web/src/App.vue'), 'utf8');
  const pagesDir = path.join(root, 'web/src/views');
  const pageFiles = fs.readdirSync(pagesDir).filter((f) => /^Tab.*\.vue$/.test(f));
  assert.ok(pageFiles.length >= 25, '应包含全部后台页面 SFC');
  for (const f of pageFiles) {
    const comp = f.slice(0, -4);
    assert.ok(app.includes(`'@/views/${comp}.vue'`), `App.vue 缺少 ${comp} 懒加载引用`);
  }
  const bundle = fs.readFileSync(path.join(root, 'public/app/vue-app.js'), 'utf8');
  const chunksDir = path.join(root, 'public/app/chunks');
  const chunks = fs.readdirSync(chunksDir).filter((f) => f.endsWith('.js'));
  assert.ok(chunks.length >= 20, `应产生多个按需 chunk，实际 ${chunks.length}`);
  const minigamesChunk = chunks.find((f) => f.startsWith('TabMinigames'));
  assert.ok(minigamesChunk, '小游戏模块应独立成 chunk');
});

test('样式统一为 SCSS 编译产物 style.css', () => {
  const css = fs.readFileSync(path.join(root, 'public/app/style.css'), 'utf8');
  assert.ok(css.length > 20_000, '后台样式应从 admin.scss 编译进 style.css');
  assert.ok(fs.existsSync(path.join(root, 'web/src/styles/admin.scss')), 'admin.scss 源应存在');
});

test('前端源码调用的全部 /api/ 路径都匹配后端路由表', () => {
  const routes = fs.readFileSync(path.join(root, 'src/http.ts'), 'utf8');
  const patterns = [...routes.matchAll(/pattern: '([^']+)'/g)].map((m) => m[1]);
  const sources = walkSources(path.join(root, 'web/src'));
  const called = new Set<string>();
  for (const src of sources) {
    for (const m of src.matchAll(/['"`](\/api\/[a-zA-Z0-9_/?=&{}$.-]+)['"`?]/g)) {
      const p = m[1].split('?')[0];
      if (p.includes('${') || p.endsWith('/')) continue;
      called.add(p);
    }
  }
  const unknown = [...called].filter((p) => !patterns.some((pat) => pat.endsWith('*') ? p.startsWith(pat.slice(0, -1)) : p === pat));
  assert.deepEqual(unknown, [], `前端调用了后端不存在的接口：${unknown.join(', ')}`);
});

test('启动顺序：恢复页签与概览拉取先于根组件挂载，单一 createApp', () => {
  const main = fs.readFileSync(path.join(root, 'web/src/main.ts'), 'utf8');
  assert.equal((main.match(/createApp\(/g) || []).length, 1, 'main.ts 只能有一个 createApp');
  assert.ok(main.includes("mount('#app')"), '根组件应挂载到 #app');
  const initPos = main.indexOf('initTabs()');
  const mountPos = main.indexOf('createApp(App)');
  assert.ok(initPos >= 0 && mountPos > initPos, 'initTabs()（页签恢复与深链）必须先于挂载');
  const client = fs.readFileSync(path.join(root, 'web/src/api/client.ts'), 'utf8');
  assert.ok(!client.includes('prompt('),
    'API 客户端不应弹原生 prompt，避免渲染器挂死');
  assert.ok(client.includes('X-Local-Token'), 'API 客户端应自带 Token 请求头');
});
