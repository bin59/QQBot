/**
 * 网页后台的图库接口：列表 / 上传 / 外链添加 / 启停 / 改用途 / 删除 / 用量清零 / 媒体基址 / 批量压缩。
 *
 * 都挂在 `/api/greeting...` 下，由 http.ts 拦截后交给这里。
 *
 * 三条硬规矩：
 * 1. 后缀不听客户端的，按真实文件头识别（webp/jpg/png/gif），防止传个 .webp 实际是别的；
 * 2. 文件名用内容 sha1，同一张图重复上传只留一份，DB 里也按 path 去重；
 * 3. 超过 500KB 的图一律先压（webp / 动图缩宽），QQ 服务器要来下载，图越小群里出图越快。
 */

import type { BotDatabase } from '../../db';

import fs from 'node:fs';
import path from 'node:path';

import { greetingDir } from './helpers';

export function greetingFilePath(name: string): string | null {
  // 图库不只存图片：视频 / 语音 / 常见文档也放在同一目录、同一套白名单文件名
  if (!/^[a-f0-9]{8,40}\.(png|jpg|jpeg|gif|webp|bmp|avif|mp4|m4v|mov|webm|mkv|avi|mp3|wav|ogg|m4a|aac|flac|amr|pdf|txt|json|csv|zip)$/i.test(name)) return null;
  const file = path.join(greetingDir(), name);
  return fs.existsSync(file) ? file : null;
}

/**
 * 发消息时「从图库选择」：把图库里的这张图变成 uploadMedia 能用的来源。
 * 本地图（/greetings/xxx）给文件路径（本机直接读，不靠公网基址）；外链图给 URL。
 * 找不到图 / 文件丢了返回 null。
 */
export async function greetingSendSource(db: BotDatabase, id: number): Promise<string | null> {
  if (!Number.isFinite(id)) return null;
  const row = await db.getGreetingImageById(Math.trunc(id));
  if (!row) return null;
  if (row.path.startsWith('/greetings/')) {
    const file = path.join(greetingDir(), path.basename(row.path));
    return fs.existsSync(file) ? file : null;
  }
  return row.path;
}



