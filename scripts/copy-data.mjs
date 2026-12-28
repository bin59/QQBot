/**
 * 编译后把 src/data/*.json 语料拷到 dist/data/（tsc 只处理 .ts，不复制 JSON）。
 * 数据文件与 dist/data/json.js 同目录，运行时按 __dirname 懒加载。
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const from = path.join(root, 'src', 'data');
const to = path.join(root, 'dist', 'data');

fs.mkdirSync(to, { recursive: true });
for (const name of fs.readdirSync(from)) {
  if (!name.endsWith('.json')) continue;
  fs.copyFileSync(path.join(from, name), path.join(to, name));
  const mb = (fs.statSync(path.join(to, name)).size / 1024 / 1024).toFixed(2);
  console.log(`copied dist/data/${name} (${mb} MB)`);
}

// silk-wasm 语音转码：把自带的 cjs + wasm 拷进 dist/vendor，
// 这样线上增量包只带 dist 就能转 SILK，不用在目标机额外 npm install。
const silkFrom = path.join(root, 'node_modules', 'silk-wasm', 'lib');
const silkTo = path.join(root, 'dist', 'vendor');
if (fs.existsSync(path.join(silkFrom, 'index.cjs'))) {
  fs.mkdirSync(silkTo, { recursive: true });
  fs.copyFileSync(path.join(silkFrom, 'index.cjs'), path.join(silkTo, 'silk-wasm.cjs'));
  fs.copyFileSync(path.join(silkFrom, 'silk.wasm'), path.join(silkTo, 'silk.wasm'));
  console.log('copied dist/vendor/silk-wasm.cjs + silk.wasm');
} else {
  console.warn('warning: 找不到 node_modules/silk-wasm，请先 npm install（语音转 SILK 需要）');
}
