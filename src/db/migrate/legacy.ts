import fs from 'node:fs';
import path from 'node:path';
import type { Database } from '../../db';
import type { StoreFile } from '../types';

// 由 src/db.ts 通过 Object.assign 挂到 Database.prototype，方法名与签名不变。

/** 把旧 data/store.json 的数据导入 MySQL，重复执行不会重复插入。 */
export async function migrate(this: Database): Promise<number> {
    const file = path.resolve(process.cwd(), this.config.dataFile);
    if (!fs.existsSync(file)) return 0;
    let parsed: StoreFile;
    try {
      parsed = JSON.parse(fs.readFileSync(file, 'utf8')) as StoreFile;
    } catch {
      this.log.warn('旧数据文件解析失败，跳过迁移', { file });
      return 0;
    }

    let count = 0;
    try {
      for (const [key, record] of Object.entries(parsed.checkins ?? {})) {
        await this.q(
          `INSERT INTO ${this.t('checkins')} (\`key\`, \`name\`, \`last_date\`, \`streak\`, \`total\`, \`points\`)
           VALUES (?, ?, ?, ?, ?, ?)
           ON DUPLICATE KEY UPDATE \`name\`=VALUES(\`name\`), \`points\`=VALUES(\`points\`)`,
          [key, record.name ?? '', record.last || null, record.streak ?? 0, record.total ?? 0, record.points ?? 0],
        );
        count += 1;
      }
      for (const item of parsed.countdowns ?? []) {
        await this.q(
          `INSERT INTO ${this.t('countdowns')} (\`id\`, \`name\`, \`target_date\`, \`owner_openid\`, \`created_at\`)
           VALUES (?, ?, ?, ?, ?)
           ON DUPLICATE KEY UPDATE \`name\`=VALUES(\`name\`), \`target_date\`=VALUES(\`target_date\`)`,
          [item.id, item.name, item.target, item.owner ?? '', item.createdAt ?? new Date().toISOString().slice(0, 10)],
        );
        count += 1;
      }
      if (count > 0) this.log.info('旧 JSON 数据已迁移到 MySQL', { rows: count, source: file });
    } catch (error) {
      this.log.warn('数据迁移失败（不影响新数据入库）', { error: String(error) });
    }
    return count;
  }
