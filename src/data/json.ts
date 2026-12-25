import fs from 'node:fs';
import path from 'node:path';

/**
 * 语料 JSON 懒加载：首次用到才同步读盘 + JSON.parse，之后复用内存缓存。
 * 文件与调用模块同目录（开发在 src/data，编译运行在 dist/data）。
 */
const cache = new Map<string, unknown>();

export function loadCorpus<T>(fileName: string): T {
  let data = cache.get(fileName);
  if (data === undefined) {
    data = JSON.parse(fs.readFileSync(path.join(__dirname, fileName), 'utf8')) as T;
    cache.set(fileName, data);
  }
  return data as T;
}
