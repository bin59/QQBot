import type { RowDataPacket, ResultSetHeader } from 'mysql2/promise';

import { GreetingImageRow, GreetingKind, historyMediaType, HistoryImageAttachment } from '../types';
import type { Database } from '../../db';

// ---- 图库（早安 / 晚安配图） ----
export function greetingColumns(this: Database): string {
    return [
      '`id`, `kind`, `path`,',
      "COALESCE(NULLIF(`media_type`, ''), 'image') AS `mediaType`,",
      "COALESCE(`name`, '') AS `name`,",
      "IFNULL(DATE_FORMAT(`expires_at`, '%Y-%m-%d %H:%i:%s'), '') AS `expiresAt`,",
      '`width`, `height`, `bytes`, `enabled`,',
      '`use_count` AS `useCount`,',
      "IFNULL(DATE_FORMAT(`last_used_at`, '%Y-%m-%d %H:%i:%s'), '') AS `lastUsedAt`,",
      '`created_by` AS `createdBy`,',
      "DATE_FORMAT(`created_at`, '%Y-%m-%d %H:%i:%s') AS `createdAt`",
    ].join(' ');
  }

export interface GreetingImageInput {
  kind: GreetingKind;
  path: string;
  width?: number;
  height?: number;
  bytes?: number;
  createdBy?: string;
  /** image / video / audio / file，默认 image */
  mediaType?: string;
  /** 原始文件名 / 链接标题 */
  name?: string;
  /** 链接型条目的预计过期时间（'YYYY-MM-DD HH:mm:ss'） */
  expiresAt?: string;
}

/** 入库前统一截断/规范化，单条与批量登记走同一套规则。 */
function normalizeGreetingImageInput(input: GreetingImageInput) {
  return {
    kind: String(input.kind ?? 'both').slice(0, 16),
    path: String(input.path ?? '').slice(0, 500),
    width: Math.max(0, Math.trunc(input.width ?? 0)),
    height: Math.max(0, Math.trunc(input.height ?? 0)),
    bytes: Math.max(0, Math.trunc(input.bytes ?? 0)),
    createdBy: String(input.createdBy ?? '').slice(0, 255),
    mediaType: String(input.mediaType ?? 'image').slice(0, 16),
    name: String(input.name ?? '').slice(0, 255),
    expiresAt: String(input.expiresAt ?? '').trim() || null,
  };
}

/** 加一张图；同一个 path 不重复入库（返回已有那行）。 */
export async function addGreetingImage(this: Database, input: GreetingImageInput): Promise<GreetingImageRow> {
    const path = input.path.slice(0, 500);
    const exists = await this.q<RowDataPacket[]>(
      `SELECT ${this.greetingColumns()} FROM ${this.t('greeting_images')} WHERE \`path\` = ? LIMIT 1`,
      [path],
    );
    if (exists[0]) return exists[0] as unknown as GreetingImageRow;

    const row = normalizeGreetingImageInput(input);
    await this.q<ResultSetHeader>(
      `INSERT INTO ${this.t('greeting_images')}
       (\`kind\`, \`path\`, \`width\`, \`height\`, \`bytes\`, \`enabled\`, \`created_by\`, \`media_type\`, \`name\`, \`expires_at\`)
       VALUES (?, ?, ?, ?, ?, 1, ?, ?, ?, ?)`,
      [row.kind, row.path, row.width, row.height, row.bytes, row.createdBy, row.mediaType, row.name, row.expiresAt],
    );
    const rows = await this.q<RowDataPacket[]>(
      `SELECT ${this.greetingColumns()} FROM ${this.t('greeting_images')} WHERE \`path\` = ? LIMIT 1`,
      [row.path],
    );
    return rows[0] as unknown as GreetingImageRow;
  }

/**
 * 批量登记（消息附件自动入图库走这里）：同一个 path 不重复入库；
 * 同名媒体（`name` 非空且相同）也算已经在图库 —— 链接被「缓存到磁盘」后 path 变成 `/greetings/…`，
 * 再收到同一张图（链接带了新签名）不该又记一条链接。
 * 原来每条附件 3 次 SQL（SELECT 存在 / INSERT / SELECT 回读），带 3 个附件的消息就是 9 次；
 * 这里合成 2 次：一次 SELECT 查这批 path / name 里已在库的，再一条多行 INSERT 写入新增的。
 * 返回真正新插入的行数。
 */
export async function addGreetingImages(this: Database, items: GreetingImageInput[]): Promise<number> {
    const rows = (items ?? [])
      .map((input) => normalizeGreetingImageInput(input))
      .filter((row) => row.path.length > 0);
    if (rows.length === 0) return 0;
    // 同一条消息里重复的链接只入库一次
    const seen = new Set<string>();
    const unique = rows.filter((row) => {
      if (seen.has(row.path)) return false;
      seen.add(row.path);
      return true;
    });
    const paths = unique.map((row) => row.path);
    const names = [...new Set(unique.map((row) => row.name).filter((name) => name.length > 0))];
    const nameCond = names.length > 0
      ? ` OR (\`name\` <> '' AND \`name\` IN (${names.map(() => '?').join(', ')}))`
      : '';
    const found = await this.q<RowDataPacket[]>(
      `SELECT \`path\`, \`name\` FROM ${this.t('greeting_images')}
       WHERE \`path\` IN (${paths.map(() => '?').join(', ')})${nameCond}`,
      [...paths, ...names],
    );
    const existingPaths = new Set(found.map((row) => String(row.path ?? '')));
    const existingNames = new Set(found.map((row) => String(row.name ?? '')).filter((name) => name.length > 0));
    // 已经在图库的都不再登记：同链接，或同名媒体（已缓存到磁盘的那条 name 还在）
    const fresh = unique.filter((row) => !existingPaths.has(row.path)
      && !(row.name.length > 0 && existingNames.has(row.name)));
    if (fresh.length === 0) return 0;
    const placeholders = fresh.map(() => '(?, ?, ?, ?, ?, 1, ?, ?, ?, ?)').join(', ');
    const params: Array<string | number | null> = [];
    for (const row of fresh) {
      params.push(row.kind, row.path, row.width, row.height, row.bytes, row.createdBy, row.mediaType, row.name, row.expiresAt);
    }
    const result = await this.q<ResultSetHeader>(
      `INSERT INTO ${this.t('greeting_images')}
       (\`kind\`, \`path\`, \`width\`, \`height\`, \`bytes\`, \`enabled\`, \`created_by\`, \`media_type\`, \`name\`, \`expires_at\`)
       VALUES ${placeholders}`,
      params,
    );
    return Number(result?.affectedRows ?? 0);
  }

/** 按 path 找一行：压缩后文件名变了，得先看新名字有没有撞车。 */
export async function getGreetingImageByPath(this: Database, path: string): Promise<GreetingImageRow | null> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT ${this.greetingColumns()} FROM ${this.t('greeting_images')} WHERE \`path\` = ? LIMIT 1`,
      [String(path ?? '').slice(0, 500)],
    );
    return (rows[0] as unknown as GreetingImageRow) ?? null;
  }

/** 按 id 取一张图库图片：发消息时「从图库选择」用。 */
export async function getGreetingImageById(this: Database, id: number): Promise<GreetingImageRow | null> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT ${this.greetingColumns()} FROM ${this.t('greeting_images')} WHERE \`id\` = ? LIMIT 1`,
      [Math.trunc(id)],
    );
    return (rows[0] as unknown as GreetingImageRow) ?? null;
  }

/**
   * 消息记录里出现过的附件（图库「历史资源」用）—— 不只是图片：
   * 图片 / 视频 / 语音 / 文件都收，从 `bot_messages.attachments` 里扒，按 url 去重，时间新的在前。
   */
export async function listHistoryImageAttachments(this: Database, limit = 200): Promise<HistoryImageAttachment[]> {
    const max = Math.max(1, Math.min(1000, Math.trunc(limit)));
    const rows = await this.q<RowDataPacket[]>(
      `SELECT m.\`id\` AS \`messageId\`, m.\`scene\`, m.\`group_openid\` AS \`groupOpenid\`,
              COALESCE(g.\`name\`, '') AS \`groupName\`, m.\`author_name\` AS \`authorName\`,
              m.\`attachments\`,
              SUBSTRING(DATE_FORMAT(m.\`received_at\`, '%Y-%m-%d %H:%i:%s'), 1, 19) AS \`receivedAt\`
       FROM ${this.t('messages')} m
       LEFT JOIN ${this.t('groups')} g ON g.\`group_openid\` = m.\`group_openid\`
       WHERE m.\`attachments\` LIKE '%"url":"http%'
       ORDER BY m.\`received_at\` DESC LIMIT ?`,
      [Math.min(1000, max * 3)],
    );
    const seen = new Set<string>();
    const out: HistoryImageAttachment[] = [];
    for (const row of rows) {
      let list: unknown;
      try { list = JSON.parse(String(row.attachments ?? '[]')); } catch { continue; }
      if (!Array.isArray(list)) continue;
      for (const raw of list) {
        const item = raw as Record<string, unknown>;
        const url = String(item.url ?? '');
        const contentType = String(item.contentType ?? '').toLowerCase();
        const filename = String(item.filename ?? '');
        if (!url || seen.has(url)) continue;
        seen.add(url);
        out.push({
          url,
          local: String(item.local ?? ''),
          mediaType: historyMediaType(contentType, filename || url),
          filename,
          contentType,
          width: Number(item.width ?? 0) || 0,
          height: Number(item.height ?? 0) || 0,
          size: Number(item.size ?? 0) || 0,
          messageId: String(row.messageId ?? ''),
          scene: String(row.scene ?? ''),
          groupOpenid: String(row.groupOpenid ?? ''),
          groupName: String(row.groupName ?? ''),
          authorName: String(row.authorName ?? ''),
          receivedAt: String(row.receivedAt ?? ''),
        });
        if (out.length >= max) return out;
      }
    }
    return out;
  }

/** 压完图换个文件：只动 path / 宽高 / 字节数，用途、用量、启用状态都保留。 */
export async function updateGreetingImageFile(this: Database, id: number, patch: {
    path?: string;
    width?: number;
    height?: number;
    bytes?: number;
  }): Promise<number> {
    const sets: string[] = [];
    const params: Array<string | number | null> = [];
    if (patch.path !== undefined) {
      sets.push('`path` = ?');
      params.push(String(patch.path).slice(0, 500));
    }
    if (patch.width !== undefined) {
      sets.push('`width` = ?');
      params.push(Math.max(0, Math.trunc(patch.width)));
    }
    if (patch.height !== undefined) {
      sets.push('`height` = ?');
      params.push(Math.max(0, Math.trunc(patch.height)));
    }
    if (patch.bytes !== undefined) {
      sets.push('`bytes` = ?');
      params.push(Math.max(0, Math.trunc(patch.bytes)));
    }
    if (!sets.length) return 0;
    params.push(Math.trunc(id));
    const result = await this.q<ResultSetHeader>(
      `UPDATE ${this.t('greeting_images')} SET ${sets.join(', ')} WHERE \`id\` = ?`,
      params,
    );
    return result.affectedRows;
  }

/** 图库列表：支持 offset 分页（按 kind, id DESC 稳定排序）。 */
export async function listGreetingImages(this: Database, kind: GreetingKind | '' = '', limit = 500, offset = 0): Promise<GreetingImageRow[]> {
    const lim = Math.max(1, Math.min(2000, Math.trunc(limit)));
    const off = Math.max(0, Math.trunc(offset));
    const where = kind === 'media' ? "`kind` = 'media'" : (kind ? '`kind` IN (?, \'both\')' : '');
    const params: Array<string | number> = kind && kind !== 'media' ? [kind] : [];
    const rows = await this.q<RowDataPacket[]>(
      `SELECT ${this.greetingColumns()} FROM ${this.t('greeting_images')}
       ${where ? `WHERE ${where}` : ''}
       ORDER BY \`kind\`, \`id\` DESC LIMIT ? OFFSET ?`,
      [...params, lim, off],
    );
    return rows as unknown as GreetingImageRow[];
  }

/** 与 listGreetingImages 同筛选条件的总数（给前端「加载更多」判断）。 */
export async function countGreetingImages(this: Database, kind: GreetingKind | '' = ''): Promise<number> {
    const where = kind === 'media' ? "`kind` = 'media'" : (kind ? '`kind` IN (?, \'both\')' : '');
    const params: Array<string | number> = kind && kind !== 'media' ? [kind] : [];
    const rows = await this.q<RowDataPacket[]>(
      `SELECT COUNT(*) AS \`n\` FROM ${this.t('greeting_images')} ${where ? `WHERE ${where}` : ''}`,
      params,
    );
    return Number(rows[0]?.n ?? 0);
  }

/** 全量按媒体类型汇总（统计卡与分页无关）：类型分布、总字节、超限张数。 */
export async function greetingMediaSummary(this: Database, kind: GreetingKind | '' = '', oversizedLimit = 512000): Promise<{
    mediaCounts: Record<string, number>;
    totalBytes: number;
    oversizedCount: number;
  }> {
    const where = kind === 'media' ? "`kind` = 'media'" : (kind ? '`kind` IN (?, \'both\')' : '');
    const whereParams: Array<string | number> = kind && kind !== 'media' ? [kind] : [];
    const rows = await this.q<RowDataPacket[]>(
      `SELECT COALESCE(NULLIF(\`media_type\`, ''), 'image') AS \`mediaType\`,
              COUNT(*) AS \`n\`, SUM(\`bytes\`) AS \`bytes\`, SUM(\`bytes\` > ?) AS \`oversized\`
       FROM ${this.t('greeting_images')} ${where ? `WHERE ${where}` : ''}
       GROUP BY \`mediaType\``,
      [oversizedLimit, ...whereParams],
    );
    const mediaCounts: Record<string, number> = { image: 0, video: 0, audio: 0, file: 0 };
    let totalBytes = 0;
    let oversizedCount = 0;
    for (const row of rows) {
      const key = String(row.mediaType || 'image');
      mediaCounts[key] = Number(row.n ?? 0);
      totalBytes += Number(row.bytes ?? 0);
      oversizedCount += Number(row.oversized ?? 0);
    }
    return { mediaCounts, totalBytes, oversizedCount };
  }

/** 媒体库链接保留策略设置键与默认值（只管 kind=media 的外链登记，不动本地文件）。 */


