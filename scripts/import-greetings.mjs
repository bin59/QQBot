#!/usr/bin/env node
/**
 * 批量导入图库：把本地图片拷进 public/greetings，读真实宽高后写进 bot_greeting_images。
 *
 * 用法：
 *   node scripts/import-greetings.mjs F:/PICTURE/phone "F:/PICTURE/pc/二次元" --kind=both
 *   node scripts/import-greetings.mjs F:/PICTURE/动图 --kind=night
 *
 * 说明：
 * - 只认 jpg / png / webp / gif（按文件头判断，后缀写错也能认）；
 * - 文件名用内容 sha1，重复导入只留一份，DB 里也按 path 去重；
 * - 目录默认不递归，加 --deep 才会进子目录；
 * - 需要先 npm run build（脚本读的是 dist）。
 */
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const require = createRequire(import.meta.url);
const root = path.resolve(new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
const { loadConfig } = require(path.join(root, 'dist', 'config'));
const { Logger } = require(path.join(root, 'dist', 'logger'));
const { Database } = require(path.join(root, 'dist', 'db'));
const { imageSize } = require(path.join(root, 'dist', 'imageSize'));
const { compressImage, formatBytes } = require(path.join(root, 'dist', 'imagecompress'));

const EXTS = new Set(['.jpg', '.jpeg', '.png', '.webp', '.gif']);
const EXT_BY_FORMAT = { png: 'png', jpg: 'jpg', gif: 'gif', webp: 'webp' };

const args = process.argv.slice(2);
const flags = args.filter((item) => item.startsWith('--'));
const targets = args.filter((item) => !item.startsWith('--'));
const kind = (flags.find((item) => item.startsWith('--kind=')) || '--kind=both').split('=')[1];
const deep = flags.includes('--deep');

if (!['morning', 'night', 'both'].includes(kind)) {
  console.error('--kind 只能是 morning / night / both');
  process.exit(1);
}
if (!targets.length) {
  console.error('给个文件或目录，例如：node scripts/import-greetings.mjs F:/PICTURE/phone --kind=both');
  process.exit(1);
}

function collect(target) {
  const stat = fs.statSync(target);
  if (stat.isFile()) return EXTS.has(path.extname(target).toLowerCase()) ? [target] : [];
  const out = [];
  for (const entry of fs.readdirSync(target, { withFileTypes: true })) {
    const full = path.join(target, entry.name);
    if (entry.isDirectory()) {
      if (deep) out.push(...collect(full));
      continue;
    }
    if (EXTS.has(path.extname(entry.name).toLowerCase())) out.push(full);
  }
  return out;
}

const dir = path.join(root, 'public', 'greetings');
fs.mkdirSync(dir, { recursive: true });

const files = targets.flatMap((target) => {
  try { return collect(path.resolve(target)); } catch (error) {
    console.warn('跳过（读不到）：', target, String(error.message));
    return [];
  }
});

if (!files.length) {
  console.error('没找到图片。支持 jpg / jpeg / png / webp / gif，目录默认不递归（加 --deep）。');
  process.exit(1);
}

const config = loadConfig({});
const db = new Database(config, new Logger('error'));
await db.init();

let added = 0;
let skipped = 0;
let failed = 0;
const details = [];

for (const file of files) {
  try {
    const original = fs.readFileSync(file);
    const originalSize = imageSize(original);
    if (!originalSize) {
      failed += 1;
      details.push(`✖ ${path.basename(file)}：认不出格式`);
      continue;
    }
    // 超过 500KB 的先压再入库（webp / 动图缩宽），群里出图快、流量省
    const packed = await compressImage(original);
    const buffer = packed.buffer;
    const size = imageSize(buffer) || originalSize;
    const ext = EXT_BY_FORMAT[size.format] || 'png';
    const name = `${createHash('sha1').update(buffer).digest('hex').slice(0, 16)}.${ext}`;
    const dest = path.join(dir, name);
    if (fs.existsSync(dest)) {
      // 同样的内容已经拷过，只是可能没入库
    } else {
      fs.writeFileSync(dest, buffer);
    }
    const before = await db.greetingImageStats();
    const row = await db.addGreetingImage({
      kind,
      path: `/greetings/${name}`,
      width: size.width,
      height: size.height,
      bytes: buffer.length,
      createdBy: 'import',
    });
    const after = await db.greetingImageStats();
    const shrink = packed.compressed ? ` ${formatBytes(packed.originalBytes)}→${formatBytes(packed.bytes)}` : '';
    if (after.total > before.total) {
      added += 1;
      details.push(`✔ ${path.basename(file)} → #${row.id} ${size.width}×${size.height}${size.animated ? ' 动图' : ''}${shrink}`);
    } else {
      skipped += 1;
      details.push(`· ${path.basename(file)}：已在库里（#${row.id}）`);
    }
  } catch (error) {
    failed += 1;
    details.push(`✖ ${path.basename(file)}：${String(error.message || error)}`);
  }
}

console.log(details.join('\n'));
const stats = await db.greetingImageStats();
console.log(`\n导入完成：新增 ${added} · 已存在 ${skipped} · 失败 ${failed}`);
console.log(`图库现在共 ${stats.total} 张（通用 ${stats.both} / 早安 ${stats.morning} / 晚安 ${stats.night}），启用 ${stats.enabled} 张`);
console.log(`文件落在：${dir}`);
console.log('记得在后台「图库」配好媒体基址（公网 https），不然 QQ 拉不到图。');
await db.close();
