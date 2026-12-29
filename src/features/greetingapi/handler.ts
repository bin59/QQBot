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

import type { BotDatabase, GreetingKind } from '../../db';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { imageSize } from '../../imageSize';
import { historyMediaType } from '../../db';
import { attachmentExpiresAt, msgMediaFilePath } from '../msgmedia';
import { COMPRESS_LIMIT_BYTES, compressImage, ffmpegAvailable, formatBytes } from '../../imagecompress';
import { MEDIA_BASE_SETTING, getMediaBase, setMediaBase } from '../greeting';
import { OFFICIAL_MATERIAL_MAX_BYTES, OFFICIAL_MATERIAL_MAX_COUNT, OFFICIAL_MATERIAL_STEPS, OFFICIAL_MATERIAL_TTL_SEC, isOfficialMaterialUrl, normalizeOfficialMaterialFile, officialExpiresAt, officialMaterialHashes, officialMaterialMarkdown, parseOfficialMaterialList } from '../../materials';
import { FALLBACK_EXT, MAX_MEDIA_UPLOAD_BYTES, MAX_UPLOAD_BYTES, MEDIA_LABELS, asKind, decodeBase64, downloadRemote, fail, greetingDir, ok, probeRemote, publicView, readAutoPrune, rememberOfficialPreview, storeImage, storeMediaFile } from './helpers';
import type { GreetingApiInput, GreetingApiResult } from './helpers';

export async function handleGreetingApi(input: GreetingApiInput): Promise<GreetingApiResult | null> {
  const { method, pathname, body, db } = input;
  const base = await getMediaBase(db);

  if (method === 'GET' && pathname === '/api/greeting/list') {
    const kindParam = input.query.get('kind');
    // 选「早安」时顺带把「通用」也列出来，因为发送时两者都会用到
    const filter = kindParam ? asKind(kindParam, 'both') : '';
    const limitRaw = Number(input.query.get('limit') ?? 200);
    const limit = Number.isFinite(limitRaw) && limitRaw > 0 ? Math.min(2000, Math.trunc(limitRaw)) : 200;
    const offsetRaw = Number(input.query.get('offset') ?? 0);
    const offset = Number.isFinite(offsetRaw) && offsetRaw > 0 ? Math.trunc(offsetRaw) : 0;
    const all = await db.listGreetingImages(filter, limit, offset);
    const typeParam = String(input.query.get('type') ?? '').trim().toLowerCase();
    const images = typeParam ? all.filter((row) => String(row.mediaType || 'image') === typeParam) : all;
    const stats = await db.greetingImageStats();
    const total = typeof db.countGreetingImages === 'function' ? await db.countGreetingImages(filter) : all.length;
    const summary = typeof db.greetingMediaSummary === 'function'
      ? await db.greetingMediaSummary(filter, COMPRESS_LIMIT_BYTES)
      : null;
    const mediaCounts: Record<string, number> = summary?.mediaCounts ?? { image: 0, video: 0, audio: 0, file: 0 };
    if (!summary) {
      for (const row of all) {
        const key = String(row.mediaType || 'image');
        mediaCounts[key] = (mediaCounts[key] ?? 0) + 1;
      }
    }
    const totalBytes = summary ? summary.totalBytes : images.reduce((sum, row) => sum + (row.bytes || 0), 0);
    const oversizedCount = summary ? summary.oversizedCount : images.filter((row) => row.bytes > COMPRESS_LIMIT_BYTES).length;
    const mediaRetention = typeof db.getMediaRetention === 'function'
      ? await db.getMediaRetention() : { maxRows: 5000, maxDays: 7 };
    const mediaAutoPrune = await readAutoPrune(db);
    return ok({
      mediaCounts,
      mediaTypes: MEDIA_LABELS,
      images: images.map((row) => publicView(row, base)),
      stats,
      offset,
      limit,
      total,
      hasMore: offset + all.length < total,
      mediaRetention,
      mediaAutoPrune,
      mediaBase: base,
      configKey: MEDIA_BASE_SETTING,
      maxUploadBytes: MAX_UPLOAD_BYTES,
      compressLimit: COMPRESS_LIMIT_BYTES,
      compressLimitText: formatBytes(COMPRESS_LIMIT_BYTES),
      ffmpeg: ffmpegAvailable(),
      totalBytes,
      totalBytesText: formatBytes(totalBytes),
      oversizedCount,
    });
  }

  if (method === 'GET' && pathname === '/api/greeting/history') {
    // 图库「历史资源」：消息记录里收到过的图片附件（官方 url），可一键导入图库
    const limitRaw = Number(input.query.get('limit') ?? 60);
    const limit = Number.isFinite(limitRaw) && limitRaw > 0 ? Math.min(500, Math.trunc(limitRaw)) : 60;
    let items: Awaited<ReturnType<BotDatabase['listHistoryImageAttachments']>> = [];
    try {
      items = typeof db.listHistoryImageAttachments === 'function'
        ? await db.listHistoryImageAttachments(limit)
        : [];
    } catch (error) {
      input.log.warn('历史图片读取失败', { error: String(error) });
    }
    const gallery = await db.listGreetingImages('', 2000);
    const knownPaths = new Set(gallery.map((row) => row.path));
    // 链接缓存到磁盘后 path 变成 /greetings/…，但 name（QQ 原文件名）还在 —— 同名也算已在图库
    const knownNames = new Set(gallery.map((row) => String(row.name ?? '')).filter((name) => name.length > 0));
    return ok({
      items: items.map((item) => ({
        ...item,
        expiresAt: attachmentExpiresAt(item.receivedAt),
        mediaTypeLabel: MEDIA_LABELS[String(item.mediaType || 'image')] || '图片',
        sizeText: formatBytes(item.size),
        /** 图库里有同一个 url，或同名媒体（已经缓存到磁盘的那张），算已在图库 */
        inGallery: knownPaths.has(item.url)
          || (String(item.filename ?? '').length > 0 && knownNames.has(String(item.filename))),
      })),
      total: items.length,
      limit,
    });
  }

  if (method === 'POST' && pathname === '/api/greeting/upload') {
    const kind = asKind(body.kind, 'both');
    const fileName = String(body.fileName ?? '').slice(0, 255);
    const declared = String(body.mediaType ?? '').trim().toLowerCase();
    // 视频 / 语音 / 文件允许大一点（32MB）；图片仍走 8MB + 自动压缩
    const limit = declared === 'video' || declared === 'audio' || declared === 'file' ? MAX_MEDIA_UPLOAD_BYTES : MAX_UPLOAD_BYTES;
    const decoded = decodeBase64(body.data, limit);
    if (!decoded) {
      return fail(400, `数据不合法，或超过 ${Math.round(limit / 1024 / 1024)}MB`);
    }
    const raw = Buffer.from(decoded.base64, 'base64');
    if (!imageSize(raw)) {
      // 不是图片：按视频 / 语音 / 文件存（不压缩，原样落盘 + 记名字）
      const mediaType = declared === 'video' || declared === 'audio' || declared === 'file'
        ? declared
        : historyMediaType('', fileName);
      if (mediaType === 'image') return fail(400, '认不出这张图，支持 jpg / png / webp / gif；视频 / 语音 / 文件请带上 mediaType');
      const stored = await storeMediaFile(db, raw, { kind, createdBy: 'web', mediaType, name: fileName });
      if (!stored) return fail(400, '这个媒体存不下来，换一个试试');
      input.log.info('图库新增媒体', {
        id: stored.id, file: path.basename(stored.path), mediaType, bytes: raw.length, name: fileName,
      });
      return ok({
        image: publicView(stored, base),
        stored: 'local',
        compressed: false,
        note: `已存为${MEDIA_LABELS[mediaType]}（不压缩）`,
      });
    }
    // 超过 500KB 先压，再落盘 —— 文件名是压缩后的内容 sha1，同一张原图重复传也不会留两份
    const packed = await compressImage(raw);
    const row = await storeImage(db, packed.buffer, kind, 'web');
    if (!row) return fail(400, '这张图存不下来，换一张试试');
    input.log.info('图库新增图片', {
      id: row.id, file: path.basename(row.path), size: `${packed.width}x${packed.height}`,
      bytes: packed.bytes, before: packed.originalBytes, compressed: packed.compressed,
    });
    return ok({
      image: publicView(row, base),
      extracted: true,
      compressed: packed.compressed,
      note: packed.note,
      savedBytes: Math.max(0, packed.originalBytes - packed.bytes),
    });
  }

  if (method === 'POST' && pathname === '/api/greeting/add') {
    const raw = String(body.url ?? '').trim();
    if (!/^https?:\/\//i.test(raw) && !isOfficialMaterialUrl(raw)) return fail(400, '外链要用 http:// 或 https:// 开头，或填官方 qqbot-media:// 引用');
    const kind = asKind(body.kind, 'both');
    if (isOfficialMaterialUrl(raw)) {
      const row = await db.addGreetingImage({
        kind, path: raw.slice(0, 500), width: 0, height: 0, bytes: 0,
        createdBy: 'web:url', mediaType: 'image', name: String(body.name ?? '').slice(0, 255),
      });
      return ok({ image: publicView(row, base), extracted: false, stored: 'link', compressed: false, official: true, note: '已记下官方素材引用（qqbot-media://，无需公网基址）' });
    }
    const fromHistory = String(body.from ?? '') === 'history';
    // 视频 / 语音 / 文件（非图片）只记链接，不下载
    const declaredAdd = String(body.mediaType ?? '').trim().toLowerCase();
    let addName = '';
    try { addName = decodeURIComponent(new URL(raw).pathname.split('/').filter(Boolean).pop() || ''); } catch { addName = raw.slice(-60); }
    const addType = declaredAdd === 'video' || declaredAdd === 'audio' || declaredAdd === 'file'
      ? declaredAdd
      : historyMediaType('', addName);
    if (fromHistory) {
      // 已经在图库的（同链接，或同名媒体 —— 缓存到磁盘后 path 变了但 name 还在）不再重复记录
      const historyName = String(body.name ?? '').trim() || addName;
      const dup = historyName.length > 0 && typeof db.getGreetingImageByName === 'function'
        ? await db.getGreetingImageByName(historyName)
        : null;
      if (dup) {
        return ok({
          image: publicView(dup, base),
          extracted: false,
          stored: 'link',
          compressed: false,
          duplicate: true,
          note: '这张已经在图库了，没有重复记录',
        });
      }
      // 历史资源：只记链接（不下载）—— kind='media'（不进早安 / 晚安轮转），带预计过期时间
      const row = await db.addGreetingImage({
        kind: 'media' as GreetingKind,
        path: raw.slice(0, 500), width: 0, height: 0, bytes: 0,
        createdBy: 'web:history',
        mediaType: addType,
        name: (String(body.name ?? '').trim() || addName).slice(0, 255),
        expiresAt: String(body.expiresAt ?? '').trim(),
      });
      return ok({
        image: publicView(row, base),
        extracted: false,
        stored: 'link',
        compressed: false,
        note: '只记了链接（过期前可在图库里勾选「缓存到磁盘」）',
      });
    }
    if (addType !== 'image') {
      const row = await db.addGreetingImage({
        kind, path: raw.slice(0, 500), width: 0, height: 0, bytes: 0,
        createdBy: 'web:url',
        mediaType: addType, name: addName.slice(0, 255),
      });
      return ok({
        image: publicView(row, base),
        extracted: false,
        stored: 'link',
        compressed: false,
        note: `已记录${MEDIA_LABELS[addType]}链接（不下载）`,
      });
    }

    // 历史资源里已经本地缓存过的图（消息附件预下载过的）：直接读本地缓存，链接过期也不怕
    const localRef = String(body.local ?? '').trim();
    const localFile = localRef.startsWith('/msg-media/') ? msgMediaFilePath(path.basename(localRef)) : null;
    // 先试着把图整个拉下来：能拉就转存本地 + 压到 500KB 以内，这样外链也能瘦身，
    // 而且以后对方服务器挂了图还在。拉不动（防盗链/超时/超过 8MB）就退回只存链接。
    const downloaded = localFile ? fs.readFileSync(localFile) : await downloadRemote(raw);
    if (downloaded && imageSize(downloaded)) {
      const packed = await compressImage(downloaded);
      const createdBy = fromHistory ? 'web:history' : 'web:url';
      const row = await storeImage(db, packed.buffer, kind, createdBy);
      if (row) {
        input.log.info('图库转存外链', {
          id: row.id, file: path.basename(row.path), bytes: packed.bytes, before: packed.originalBytes,
        });
        return ok({
          image: publicView(row, base),
          extracted: true,
          stored: 'local',
          compressed: packed.compressed,
          note: packed.note,
          savedBytes: Math.max(0, packed.originalBytes - packed.bytes),
        });
      }
    }

    const probed = await probeRemote(raw);
    const row = await db.addGreetingImage({
      kind, path: raw.slice(0, 500),
      width: probed?.width ?? 0, height: probed?.height ?? 0, bytes: probed?.bytes ?? 0,
      createdBy: 'web',
    });
    return ok({
      image: publicView(row, base),
      extracted: Boolean(probed),
      stored: 'link',
      compressed: false,
      note: probed ? '下载不下来，先存成外链（外链图压不了，建议本地上传）' : '外链没读出尺寸，按 16:9 兜底',
    });
  }

  // 批量 / 单个「缓存到磁盘」：把链接型条目（QQ 附件链接、外链）下载存到本地 public/greetings，
  // 原有的条目原地换成 /greetings/xxx（不会多出一条重复记录）。图片会压到 500KB 内，视频/语音/文件原样存。
  if (method === 'POST' && pathname === '/api/greeting/cache') {
    const rawIds: unknown[] = Array.isArray(body.ids) ? body.ids : (body.id !== undefined ? [body.id] : []);
    const ids = rawIds
      .map((value) => Number(value))
      .filter((value): value is number => Number.isFinite(value) && value > 0)
      .slice(0, 200);
    if (ids.length === 0) return fail(400, '缺少要缓存的 ids');
    let cached = 0;
    let skipped = 0;
    const failed: Array<{ id: number; error: string }> = [];
    for (const id of ids) {
      try {
        const row = await db.getGreetingImageById(id);
        if (!row) { failed.push({ id, error: '条目不存在' }); continue; }
        if (!/^https?:\/\//i.test(row.path)) { skipped += 1; continue; }
        const mediaType = String(row.mediaType || 'image');
        if (mediaType === 'image') {
          const downloaded = await downloadRemote(row.path);
          if (!downloaded || !imageSize(downloaded)) { failed.push({ id, error: '下载失败（链接可能已过期）' }); continue; }
          const packed = await compressImage(downloaded);
          const size = imageSize(packed.buffer);
          if (!size || !size.format) { failed.push({ id, error: '不是有效图片' }); continue; }
          const ext = FALLBACK_EXT[size.format] ?? 'png';
          const digest = createHash('sha1').update(packed.buffer).digest('hex').slice(0, 16);
          const fileName = `${digest}.${ext}`;
          const file = path.join(greetingDir(), fileName);
          if (!fs.existsSync(file)) fs.writeFileSync(file, packed.buffer);
          await db.updateGreetingImageFile(id, {
            path: `/greetings/${fileName}`,
            width: size.width,
            height: size.height,
            bytes: packed.buffer.length,
          });
          cached += 1;
        } else {
          const downloaded = await downloadRemote(row.path, MAX_MEDIA_UPLOAD_BYTES);
          if (!downloaded) { failed.push({ id, error: '下载失败（链接可能已过期或超过 32MB）' }); continue; }
          const rawExt = /\.([A-Za-z0-9]{2,5})$/.exec(String(row.name ?? '').split(/[?#]/)[0] ?? '');
          const ext = (rawExt ? rawExt[1] : (mediaType === 'video' ? 'mp4' : mediaType === 'audio' ? 'mp3' : 'bin')).toLowerCase();
          const digest = createHash('sha1').update(downloaded).digest('hex').slice(0, 16);
          const fileName = `${digest}.${ext}`;
          const file = path.join(greetingDir(), fileName);
          if (!fs.existsSync(file)) fs.writeFileSync(file, downloaded);
          await db.updateGreetingImageFile(id, {
            path: `/greetings/${fileName}`,
            bytes: downloaded.length,
          });
          cached += 1;
        }
      } catch (error) {
        failed.push({ id, error: String((error as Error)?.message ?? error).slice(0, 120) });
      }
    }
    input.log.info('图库缓存到磁盘', { requested: ids.length, cached, skipped, failed: failed.length });
    return ok({ requested: ids.length, cached, skipped, failed });
  }

  if (method === 'POST' && pathname === '/api/greeting/enable') {
    const id = Number(body.id);
    if (!Number.isFinite(id)) return fail(400, '缺少图片 id');
    const affected = await db.setGreetingImageEnabled(id, Boolean(body.enabled));
    return affected ? ok({ affected }) : fail(404, '图片不存在');
  }

  if (method === 'POST' && pathname === '/api/greeting/kind') {
    const id = Number(body.id);
    if (!Number.isFinite(id)) return fail(400, '缺少图片 id');
    const affected = await db.setGreetingImageKind(id, asKind(body.kind, 'both'));
    return affected ? ok({ affected }) : fail(404, '图片不存在');
  }

  if (method === 'POST' && pathname === '/api/greeting/delete') {
    const id = Number(body.id);
    if (!Number.isFinite(id)) return fail(400, '缺少图片 id');
    const row = await db.deleteGreetingImage(id);
    if (!row) return fail(404, '图片不存在');
    // 只删本地上传的文件；外链不动别人服务器
    if (row.path.startsWith('/greetings/')) {
      const file = path.join(greetingDir(), path.basename(row.path));
      try { if (fs.existsSync(file)) fs.unlinkSync(file); } catch { /* 文件没了不影响记录 */ }
    }
    return ok({ deleted: row.id });
  }

  if (method === 'POST' && pathname === '/api/greeting/delete-batch') {
    const ids = Array.isArray(body.ids) ? body.ids.map(Number).filter((n: number) => Number.isFinite(n) && n > 0) : [];
    if (!ids.length) return fail(400, '缺少要删除的条目 id');
    const unique = [...new Set(ids)].slice(0, 500);
    const deleted: number[] = [];
    const failed: Array<{ id: number; error: string }> = [];
    for (const id of unique) {
      try {
        const row = await db.deleteGreetingImage(id);
        if (!row) { failed.push({ id, error: '条目不存在' }); continue; }
        // 只删本地上传的文件；外链不动别人服务器
        if (row.path.startsWith('/greetings/')) {
          const file = path.join(greetingDir(), path.basename(row.path));
          try { if (fs.existsSync(file)) fs.unlinkSync(file); } catch { /* 文件没了不影响记录 */ }
        }
        deleted.push(row.id);
      } catch (error) {
        failed.push({ id, error: String(error) });
      }
    }
    return ok({ deleted: deleted.length, deletedIds: deleted, failed });
  }

  if (method === 'POST' && pathname === '/api/greeting/compress') {
    const limitRaw = Number(body.limit);
    const limit = Number.isFinite(limitRaw) && limitRaw > 0 ? Math.trunc(limitRaw) : COMPRESS_LIMIT_BYTES;
    const rows = await db.listGreetingImages('', 2000);
    const details: Array<{ id: number; note: string }> = [];
    let checked = 0;
    let compressed = 0;
    let skipped = 0;
    let failed = 0;
    let savedBytes = 0;

    for (const row of rows) {
      // 视频 / 语音 / 文件不压缩（只压图片）
      if (String(row.mediaType || 'image') !== 'image') {
        skipped += 1;
        continue;
      }
      // 外链不归我们管，也动不了
      if (!row.path.startsWith('/greetings/')) {
        skipped += 1;
        continue;
      }
      const file = path.join(greetingDir(), path.basename(row.path));
      if (!fs.existsSync(file)) {
        failed += 1;
        if (details.length < 30) details.push({ id: row.id, note: '文件不见了，跳过' });
        continue;
      }
      const buffer = fs.readFileSync(file);
      checked += 1;
      if (buffer.length <= limit) {
        skipped += 1;
        continue;
      }
      const packed = await compressImage(buffer, { limitBytes: limit });
      if (!packed.compressed) {
        skipped += 1;
        if (details.length < 30) details.push({ id: row.id, note: packed.note });
        continue;
      }
      const ext = FALLBACK_EXT[packed.format] ?? 'webp';
      const digest = createHash('sha1').update(packed.buffer).digest('hex').slice(0, 16);
      const fileName = `${digest}.${ext}`;
      const newPath = `/greetings/${fileName}`;
      const newFile = path.join(greetingDir(), fileName);

      if (newPath !== row.path) {
        const clash = await db.getGreetingImageByPath(newPath);
        if (clash && clash.id !== row.id) {
          // 压完和库里已有的某张一模一样 → 合并，删掉当前这条
          await db.deleteGreetingImage(row.id);
          try { fs.unlinkSync(file); } catch { /* 忽略 */ }
          compressed += 1;
          savedBytes += Math.max(0, buffer.length - packed.bytes);
          if (details.length < 30) details.push({ id: row.id, note: `压完和 #${clash.id} 重复，已合并` });
          continue;
        }
        if (!fs.existsSync(newFile)) fs.writeFileSync(newFile, packed.buffer);
        await db.updateGreetingImageFile(row.id, {
          path: newPath, width: packed.width, height: packed.height, bytes: packed.bytes,
        });
        try { fs.unlinkSync(file); } catch { /* 忽略 */ }
      } else {
        fs.writeFileSync(file, packed.buffer);
        await db.updateGreetingImageFile(row.id, {
          width: packed.width, height: packed.height, bytes: packed.bytes,
        });
      }
      compressed += 1;
      savedBytes += Math.max(0, buffer.length - packed.bytes);
      if (details.length < 30) details.push({ id: row.id, note: packed.note });
    }

    input.log.info('图库批量压缩', { checked, compressed, skipped, failed, savedBytes });
    return ok({
      report: {
        checked, compressed, skipped, failed, savedBytes,
        savedText: formatBytes(savedBytes),
        limitText: formatBytes(limit),
        ffmpeg: ffmpegAvailable(),
        details,
      },
    });
  }

  if (method === 'POST' && pathname === '/api/greeting/reset') {
    const affected = await db.resetGreetingUsage();
    return ok({ affected });
  }

  // 图库保留策略 + 过期链接自动清除设置：maxRows / maxDays（保留条数、天数）+ enabled / intervalMin（开关、每几分钟检查）
  if (method === 'POST' && pathname === '/api/greeting/retention') {
    if (typeof db.saveMediaRetention !== 'function' || typeof db.saveGalleryAutoPrune !== 'function') {
      return fail(400, '当前数据库不支持保存图库保留策略');
    }
    if (body.maxRows !== undefined || body.maxDays !== undefined) {
      await db.saveMediaRetention({
        maxRows: body.maxRows === undefined ? undefined : Number(body.maxRows),
        maxDays: body.maxDays === undefined ? undefined : Number(body.maxDays),
      });
    }
    if (body.enabled !== undefined || body.intervalMin !== undefined) {
      await db.saveGalleryAutoPrune({
        enabled: body.enabled === undefined ? undefined : body.enabled === true || body.enabled === 1,
        intervalMin: body.intervalMin === undefined ? undefined : Number(body.intervalMin),
      });
    }
    const mediaRetention = typeof db.getMediaRetention === 'function'
      ? await db.getMediaRetention() : { maxRows: 5000, maxDays: 7 };
    const mediaAutoPrune = await readAutoPrune(db);
    input.log.info('图库保留策略已保存', { ...mediaRetention, ...mediaAutoPrune });
    return ok({ mediaRetention, mediaAutoPrune });
  }

  // 媒体库外链保留策略：可顺手改上限（maxRows 条 / maxDays 天），只删 kind='media' 的外链记录，不动本地文件
  if (method === 'POST' && pathname === '/api/greeting/cleanup') {
    if (typeof db.pruneMediaLinks !== 'function') return fail(400, '当前数据库不支持媒体链接清理');
    const hasConfig = body.maxRows !== undefined || body.maxDays !== undefined;
    if (hasConfig && typeof db.saveMediaRetention === 'function') {
      await db.saveMediaRetention({
        maxRows: body.maxRows === undefined ? undefined : Number(body.maxRows),
        maxDays: body.maxDays === undefined ? undefined : Number(body.maxDays),
      });
    }
    const result = await db.pruneMediaLinks({ batch: 1000 });
    input.log.info('图库媒体链接清理', result);
    return ok({ ...result, saved: hasConfig });
  }

  if (method === 'POST' && pathname === '/api/greeting/base') {
    try {
      const saved = await setMediaBase(db, String(body.base ?? ''));
      return ok({ mediaBase: saved });
    } catch (error) {
      return fail(400, String((error as Error).message ?? error));
    }
  }

  // ---- 官方素材管理（qqbot-media://）----
  if (method === 'GET' && pathname === '/api/greeting/official-list') {
    try {
      const parsed = parseOfficialMaterialList(await input.bot.api.listMediaImages());
      for (const item of parsed.images) rememberOfficialPreview(item.url, item.previewUrl);
      const gallery = await db.listGreetingImages('', 2000);
      const known = new Set(gallery.map((row) => row.path));
      return ok({
        images: parsed.images.map((item) => ({ ...item, inGallery: known.has(item.url), markdown: officialMaterialMarkdown(item.url, item.fileName.replace(/\.[^.]+$/, '')) })),
        total: parsed.total,
        maxCount: OFFICIAL_MATERIAL_MAX_COUNT,
        maxBytes: OFFICIAL_MATERIAL_MAX_BYTES,
        ttlSec: OFFICIAL_MATERIAL_TTL_SEC,
        steps: OFFICIAL_MATERIAL_STEPS,
      });
    } catch (error) {
      return fail(502, `官方素材列表读取失败：${String((error as Error).message ?? error)}`);
    }
  }

  if (method === 'POST' && pathname === '/api/greeting/official-upload') {
    const fileName = String(body.fileName ?? '').trim();
    const decoded = decodeBase64(body.data, OFFICIAL_MATERIAL_MAX_BYTES);
    if (!decoded) return fail(400, '数据不合法，或超过 10MB');
    const checked = normalizeOfficialMaterialFile(fileName, String(body.contentType ?? ''), decoded.bytes);
    if ('error' in checked) return fail(400, checked.error);
    const raw = Buffer.from(decoded.base64, 'base64');
    const size = imageSize(raw);
    if (!size || !size.format) return fail(400, '认不出这张图，请上传 png / jpg / gif / webp 图片');
    try {
      const { md5, sha1 } = officialMaterialHashes(raw);
      const prepared = await input.bot.api.prepareMediaImage({
        file_name: checked.fileName, file_size: raw.length, content_type: checked.contentType, md5, sha1,
      });
      const etag = await input.bot.api.putMediaImage(prepared.presigned_url, raw, checked.contentType);
      const result = await input.bot.api.completeMediaImage(prepared.upload_id, etag || md5);
      const url = String(result.url ?? '').trim();
      if (!isOfficialMaterialUrl(url)) return fail(502, '官方没有返回有效的 qqbot-media:// 引用');
      rememberOfficialPreview(url, String(result.preview_url ?? ''));
      const row = await db.addGreetingImage({
        kind: asKind(body.kind, 'both'),
        path: url,
        width: size.width, height: size.height, bytes: raw.length,
        createdBy: 'web:official', mediaType: 'image',
        name: checked.fileName.slice(0, 255),
        expiresAt: officialExpiresAt(Date.now() / 1000 + (Number(result.ttl) || OFFICIAL_MATERIAL_TTL_SEC)),
      });
      input.log.info('图库上传官方素材', { imageId: result.image_id, id: row.id, name: checked.fileName });
      return ok({
        image: publicView(row, base),
        imageId: String(result.image_id ?? ''),
        url,
        ttl: Number(result.ttl) || OFFICIAL_MATERIAL_TTL_SEC,
        previewUrl: String(result.preview_url ?? ''),
        markdown: officialMaterialMarkdown(url, checked.fileName.replace(/\.[^.]+$/, ''), size.width, size.height),
      });
    } catch (error) {
      return fail(502, `官方素材上传失败：${String((error as Error).message ?? error)}`);
    }
  }

  if (method === 'POST' && pathname === '/api/greeting/official-import') {
    const all = body.all === true;
    const ids = Array.isArray(body.imageIds) ? body.imageIds.map((item) => String(item)) : (body.imageId ? [String(body.imageId)] : []);
    if (!all && ids.length === 0) return fail(400, '缺少要导入的 image_id');
    try {
      const parsed = parseOfficialMaterialList(await input.bot.api.listMediaImages());
      const targets = all ? parsed.images : parsed.images.filter((item) => ids.includes(item.imageId));
      const kind = asKind(body.kind, 'both');
      let added = 0;
      let skipped = 0;
      for (const item of targets) {
        rememberOfficialPreview(item.url, item.previewUrl);
        if (await db.getGreetingImageByPath(item.url)) { skipped += 1; continue; }
        await db.addGreetingImage({
          kind, path: item.url, width: 0, height: 0, bytes: 0,
          createdBy: 'web:official', mediaType: 'image',
          name: item.fileName.slice(0, 255), expiresAt: item.expiresAtText,
        });
        added += 1;
      }
      return ok({ added, skipped, total: parsed.total });
    } catch (error) {
      return fail(502, `官方素材导入失败：${String((error as Error).message ?? error)}`);
    }
  }

  if (method === 'POST' && pathname === '/api/greeting/official-delete') {
    const imageId = String(body.imageId ?? '').trim();
    if (!imageId || !/^[A-Za-z0-9_-]+$/.test(imageId)) return fail(400, '缺少合法的 image_id');
    try {
      await input.bot.api.deleteMediaImage(imageId);
      const url = String(body.url ?? '').trim();
      let removedGallery = 0;
      if (isOfficialMaterialUrl(url)) {
        const row = await db.getGreetingImageByPath(url);
        if (row && row.id) {
          await db.deleteGreetingImage(row.id);
          removedGallery = 1;
        }
      }
      return ok({ deleted: true, removedGallery });
    } catch (error) {
      return fail(502, `官方素材删除失败：${String((error as Error).message ?? error)}`);
    }
  }

  return null;
}

/** 静态图片出口用的：只允许 greetings 目录下的白名单文件名。 */


