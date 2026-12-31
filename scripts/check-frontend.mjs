/**
 * 前端静态检查（零依赖）：校验 index.html 引用的 CSS / JS 都存在，且每个 JS 语法合法。
 * 挂在 npm run check 上，避免改坏拆分后的前端文件。
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const html = fs.readFileSync(path.join(root, 'public', 'index.html'), 'utf8');
// Vue 产物引用：<script ... src> 与 <link ... href>（属性顺序不固定，宽松匹配）
const refs = [
  ...[...html.matchAll(/<script\b[^>]*\ssrc="([^"]+)"[^>]*>/g)].map((m) => m[1]),
  ...[...html.matchAll(/<link\b[^>]*\shref="([^"]+)"[^>]*>/g)].map((m) => m[1]),
].filter((ref) => ref.endsWith('.js') || ref.endsWith('.css'));
if (refs.length === 0) throw new Error('index.html 里没有找到静态资源引用');

for (const ref of refs) {
  // 允许带 ?v= 缓存版本号
  const file = path.join(root, 'public', ref.replace(/^\//, '').split('?')[0]);
  if (!fs.existsSync(file)) throw new Error(`前端资源缺失：${ref}`);
  if (ref.endsWith('.js')) execFileSync(process.execPath, ['--check', file], { stdio: 'pipe' });
}
console.log(`前端检查通过：${refs.length} 个引用，${refs.filter((r) => r.split('?')[0].endsWith('.js')).length} 个 JS 语法合法`);
