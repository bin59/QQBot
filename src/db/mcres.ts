/**
 * 「MC工具与资源 · 资源导航」数据读写：mc_resources 表。
 * 后台页面可以增删改，所以这里都是常规 CRUD + 首次启动时写入内置种子数据。
 */
import type { RowDataPacket, ResultSetHeader } from 'mysql2/promise';
import type { Database } from '../db';
import type { McResourceRow, McResourceInput } from './types';
import { MC_RESOURCE_SEED } from '../features/mcres-seed';

const MCRES_COLS = `\`id\`, \`title\`, \`url\`, \`description\`, \`category\`, \`tags\`, \`icon\`, \`oss\`, \`sort\`, \`enabled\`,
  DATE_FORMAT(\`created_at\`, '%Y-%m-%d %H:%i:%s') AS \`createdAt\`,
  DATE_FORMAT(\`updated_at\`, '%Y-%m-%d %H:%i:%s') AS \`updatedAt\``;

function mapMcResource(row: RowDataPacket): McResourceRow {
  return {
    id: Number(row.id ?? 0),
    title: String(row.title ?? ''),
    url: String(row.url ?? ''),
    description: String(row.description ?? ''),
    category: String(row.category ?? ''),
    tags: String(row.tags ?? ''),
    icon: String(row.icon ?? ''),
    oss: Number(row.oss ?? 0) === 1,
    sort: Number(row.sort ?? 0),
    enabled: Number(row.enabled ?? 1) === 1,
    createdAt: String(row.createdAt ?? ''),
    updatedAt: String(row.updatedAt ?? ''),
  };
}

/** 全部资源（默认只给启用的；后台管理传 includeDisabled 拿全量）。 */
export async function listMcResources(this: Database, includeDisabled = false): Promise<McResourceRow[]> {
  const rows = await this.q<RowDataPacket[]>(
    `SELECT ${MCRES_COLS} FROM ${this.t('mc_resources')}`
    + (includeDisabled ? '' : ' WHERE `enabled` = 1')
    + ' ORDER BY `sort` ASC, `id` ASC',
  );
  return rows.map(mapMcResource);
}

export async function getMcResource(this: Database, id: number): Promise<McResourceRow | null> {
  const rows = await this.q<RowDataPacket[]>(
    `SELECT ${MCRES_COLS} FROM ${this.t('mc_resources')} WHERE \`id\` = ? LIMIT 1`, [id],
  );
  return rows[0] ? mapMcResource(rows[0]) : null;
}

export async function addMcResource(this: Database, input: McResourceInput): Promise<McResourceRow> {
  const result = await this.q<ResultSetHeader>(
    `INSERT INTO ${this.t('mc_resources')}
       (\`title\`, \`url\`, \`description\`, \`category\`, \`tags\`, \`icon\`, \`oss\`, \`sort\`, \`enabled\`)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      input.title, input.url, input.description, input.category, input.tags, input.icon,
      input.oss ? 1 : 0, input.sort, input.enabled ? 1 : 0,
    ],
  );
  const row = await this.getMcResource(Number(result.insertId));
  return row ?? { ...input, id: Number(result.insertId), createdAt: '', updatedAt: '' };
}

export async function updateMcResource(this: Database, id: number, input: McResourceInput): Promise<number> {
  const result = await this.q<ResultSetHeader>(
    `UPDATE ${this.t('mc_resources')} SET
       \`title\` = ?, \`url\` = ?, \`description\` = ?, \`category\` = ?, \`tags\` = ?, \`icon\` = ?,
       \`oss\` = ?, \`sort\` = ?, \`enabled\` = ?
     WHERE \`id\` = ?`,
    [
      input.title, input.url, input.description, input.category, input.tags, input.icon,
      input.oss ? 1 : 0, input.sort, input.enabled ? 1 : 0, id,
    ],
  );
  return result.affectedRows;
}

export async function deleteMcResource(this: Database, id: number): Promise<number> {
  const result = await this.q<ResultSetHeader>(`DELETE FROM ${this.t('mc_resources')} WHERE \`id\` = ?`, [id]);
  return result.affectedRows;
}

export async function setMcResourceEnabled(this: Database, id: number, enabled: boolean): Promise<number> {
  const result = await this.q<ResultSetHeader>(
    `UPDATE ${this.t('mc_resources')} SET \`enabled\` = ? WHERE \`id\` = ?`, [enabled ? 1 : 0, id],
  );
  return result.affectedRows;
}

export async function countMcResources(this: Database): Promise<number> {
  const rows = await this.q<RowDataPacket[]>(`SELECT COUNT(*) AS \`n\` FROM ${this.t('mc_resources')}`);
  return Number(rows[0]?.n ?? 0);
}

/**
 * 首次启动写入内置种子（meta.mc_resources_seed_v1 幂等，重复启动不会重复插）。
 * 表里已经有数据（比如手动加过）时只打标记、不再灌种子。
 */
export async function seedMcResourcesOnce(this: Database): Promise<number> {
  const marks = await this.q<RowDataPacket[]>(
    `SELECT \`v\` FROM ${this.t('meta')} WHERE \`k\` = 'mc_resources_seed_v1'`,
  );
  if (marks.length > 0) return 0;

  let inserted = 0;
  const existing = await this.countMcResources();
  if (existing === 0) {
    const items = MC_RESOURCE_SEED;
    const CHUNK = 40;
    for (let start = 0; start < items.length; start += CHUNK) {
      const chunk = items.slice(start, start + CHUNK);
      const placeholders = chunk.map(() => '(?, ?, ?, ?, ?, ?, ?, ?, ?)').join(', ');
      const params: Array<string | number> = [];
      chunk.forEach((item, idx) => {
        const sort = (start + idx) * 10;
        params.push(
          item.title.slice(0, 120), item.url.slice(0, 500), (item.description ?? '').slice(0, 600),
          item.category.slice(0, 40), (item.tags ?? '').slice(0, 200), (item.icon ?? '').slice(0, 120),
          item.oss ? 1 : 0, sort, 1,
        );
      });
      await this.q<ResultSetHeader>(
        `INSERT INTO ${this.t('mc_resources')}
           (\`title\`, \`url\`, \`description\`, \`category\`, \`tags\`, \`icon\`, \`oss\`, \`sort\`, \`enabled\`)
         VALUES ${placeholders}`,
        params,
      );
      inserted += chunk.length;
    }
  }
  await this.q(
    `INSERT INTO ${this.t('meta')} (\`k\`, \`v\`) VALUES ('mc_resources_seed_v1', '1')
     ON DUPLICATE KEY UPDATE \`v\` = '1'`,
  );
  return inserted;
}
