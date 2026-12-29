import type { PoolConnection, RowDataPacket } from 'mysql2/promise';
import type { Database } from '../../db';

// 由 src/db.ts 通过 Object.assign 挂到 Database.prototype，方法名与签名不变。

/**
   * 老库补列：签到表加 `spent_points`（抽卡花掉的积分）与 `fish_points`（钓鱼累计收入）。
   * 等级/经验按 `points + spent_points` 计算，所以花积分抽卡不会掉级；
   * 钓鱼收入只按 20% 折算经验，所以需要单独记一份来源。
   */
export async function migrateCheckinColumns(this: Database, conn: PoolConnection): Promise<void> {
    await this.ensureColumn(conn, 'checkins', 'spent_points', '`spent_points` INT NOT NULL DEFAULT 0');
    await this.ensureColumn(conn, 'checkins', 'fish_points', '`fish_points` INT NOT NULL DEFAULT 0');
  }

/** 老库补列：群配置加 `chat_enabled`（本群是否允许机器人接闲聊）。 */
export async function migrateGroupConfigColumns(this: Database, conn: PoolConnection): Promise<void> {
    await this.ensureColumn(conn, 'group_config', 'chat_enabled', '`chat_enabled` TINYINT(1) DEFAULT NULL');
  }

/**
   * 老库补列：群友表拆出「群昵称」和「QQ 名字」。
   * 旧版只有一个 `name`，群里取群名片、私聊取 QQ 名字，两个值来回覆盖，
   * 结果把「群名片 ↔ QQ 名字」误记成改名。这里补列 + 从历史消息回填一次，
   * 并把已经误记的这类记录删掉（用 `bot_meta` 幂等，只跑一次）。
   */
export async function migrateMemberNameColumns(this: Database, conn: PoolConnection): Promise<void> {
    await this.ensureColumn(conn, 'members', 'group_name', '`group_name` VARCHAR(255) NOT NULL DEFAULT \'\'');
    await this.ensureColumn(conn, 'members', 'c2c_name', '`c2c_name` VARCHAR(255) NOT NULL DEFAULT \'\'');
    await this.ensureColumn(conn, 'members', 'last_group_openid', '`last_group_openid` VARCHAR(255) NOT NULL DEFAULT \'\'');
    try {
      const [marks] = await conn.query<RowDataPacket[]>(
        `SELECT \`v\` FROM ${this.t('meta')} WHERE \`k\` = 'member_name_split'`,
      );
      if (marks.length > 0) return;

      // 回填：每人最近一条群消息的昵称 = 群名片，最近一条私聊消息的昵称 = QQ 名字
      await conn.query(
        `UPDATE ${this.t('members')} m
         JOIN (SELECT \`user_openid\`, \`author_name\`,
                      ROW_NUMBER() OVER (PARTITION BY \`user_openid\` ORDER BY \`received_at\` DESC) AS \`rn\`
               FROM ${this.t('messages')} WHERE \`scene\` = 'group' AND \`author_name\` <> '') g
           ON g.\`user_openid\` = m.\`openid\` AND g.\`rn\` = 1
         SET m.\`group_name\` = g.\`author_name\`
         WHERE m.\`group_name\` = ''`,
      );
      await conn.query(
        `UPDATE ${this.t('members')} m
         JOIN (SELECT \`user_openid\`, \`author_name\`,
                      ROW_NUMBER() OVER (PARTITION BY \`user_openid\` ORDER BY \`received_at\` DESC) AS \`rn\`
               FROM ${this.t('messages')} WHERE \`scene\` = 'c2c' AND \`author_name\` <> '') c
           ON c.\`user_openid\` = m.\`openid\` AND c.\`rn\` = 1
         SET m.\`c2c_name\` = c.\`author_name\`
         WHERE m.\`c2c_name\` = ''`,
      );
      await conn.query(
        `UPDATE ${this.t('members')} m
         JOIN (SELECT \`user_openid\`, \`group_openid\`,
                      ROW_NUMBER() OVER (PARTITION BY \`user_openid\` ORDER BY \`received_at\` DESC) AS \`rn\`
               FROM ${this.t('messages')} WHERE \`scene\` = 'group' AND \`group_openid\` <> '') g
           ON g.\`user_openid\` = m.\`openid\` AND g.\`rn\` = 1
         SET m.\`last_group_openid\` = g.\`group_openid\`
         WHERE m.\`last_group_openid\` = ''`,
      );

      // 回填补刀：老库的消息可能已经被清过，但签到表按 `group:openid` / `c2c:openid` 存过当时的名字
      await conn.query(
        `UPDATE ${this.t('members')} m
         JOIN ${this.t('checkins')} c ON c.\`key\` = CONCAT('group:', m.\`openid\`)
         SET m.\`group_name\` = c.\`name\`
         WHERE m.\`group_name\` = '' AND c.\`name\` <> ''`,
      );
      await conn.query(
        `UPDATE ${this.t('members')} m
         JOIN ${this.t('checkins')} c ON c.\`key\` = CONCAT('c2c:', m.\`openid\`)
         SET m.\`c2c_name\` = c.\`name\`
         WHERE m.\`c2c_name\` = '' AND c.\`name\` <> ''`,
      );

      // 清掉「群名片 → QQ 名字」和「QQ 名字 → 群名片」这类被误判成改名的记录
      // （MySQL 在未选库的连接上不支持多表 DELETE，所以先查 id 再按 id 删）
      const [badRows] = await conn.query<RowDataPacket[]>(
        `SELECT h.\`id\` AS \`id\` FROM ${this.t('member_names')} h
         JOIN ${this.t('members')} m ON m.\`openid\` = h.\`openid\`
         WHERE m.\`group_name\` <> '' AND m.\`c2c_name\` <> '' AND (
               (h.\`scene\` = 'c2c' AND h.\`old_name\` = m.\`group_name\` AND h.\`new_name\` = m.\`c2c_name\`)
            OR (h.\`scene\` = 'group' AND h.\`old_name\` = m.\`c2c_name\` AND h.\`new_name\` = m.\`group_name\`)
         )`,
      );
      const badIds = badRows.map((row) => Number(row.id)).filter((id) => Number.isFinite(id));
      if (badIds.length > 0) {
        await conn.query(
          `DELETE FROM ${this.t('member_names')} WHERE \`id\` IN (${badIds.map(() => '?').join(',')})`,
          badIds,
        );
      }
      await conn.query(
        `INSERT INTO ${this.t('meta')} (\`k\`, \`v\`) VALUES ('member_name_split', '1')
         ON DUPLICATE KEY UPDATE \`v\` = '1'`,
      );
      if (badIds.length > 0) {
        this.log.info('已清理群名片/QQ 名字互相覆盖产生的误记改名', { rows: badIds.length });
      }
    } catch (error) {
      this.log.warn('群友名称拆列迁移失败，跳过', { error: String(error) });
    }
  }

/**
   * 幂等补列：MySQL 8 没有 ADD COLUMN IF NOT EXISTS，先用 information_schema 判断。
   * 失败只 warn 不阻断启动（老库没权限改表时，机器人仍能跑起来）。
   */
export async function ensureColumn(this: Database, 
    conn: PoolConnection,
    table: 'checkins' | 'group_config' | 'members' | 'member_groups' | 'custom_commands' | 'guilds' | 'groups' | 'activities' | 'activity_templates' | 'activity_signups' | 'messages' | 'greeting_images',
    column: string,
    ddl: string,
  ): Promise<void> {
    try {
      const [rows] = await conn.query<RowDataPacket[]>(
        `SELECT \`COLUMN_NAME\` AS \`name\` FROM information_schema.\`COLUMNS\`
         WHERE \`TABLE_SCHEMA\` = ? AND \`TABLE_NAME\` = ? AND \`COLUMN_NAME\` = ?`,
        [this.dbName, `${this.prefix}${table}`, column],
      );
      if (rows.length > 0) return;
      await conn.query(`ALTER TABLE ${this.t(table)} ADD COLUMN ${ddl}`);
      this.log.info('表已补充列', { table: `${this.prefix}${table}`, column });
    } catch (error) {
      this.log.warn('补列失败，跳过', { table, column, error: String(error) });
    }
  }

/**
   * 幂等补索引：MySQL 8 没有 ADD INDEX IF NOT EXISTS，先查 information_schema.STATISTICS。
   * 失败只 warn 不阻断启动（老库没权限改表时，机器人仍能跑起来）。
   */
export async function ensureIndex(this: Database,
    conn: PoolConnection,
    table: 'messages' | 'greeting_images',
    indexName: string,
    ddl: string,
  ): Promise<void> {
    try {
      const [rows] = await conn.query<RowDataPacket[]>(
        `SELECT \`INDEX_NAME\` AS \`name\` FROM information_schema.\`STATISTICS\`
         WHERE \`TABLE_SCHEMA\` = ? AND \`TABLE_NAME\` = ? AND \`INDEX_NAME\` = ? LIMIT 1`,
        [this.dbName, `${this.prefix}${table}`, indexName],
      );
      if (rows.length > 0) return;
      await conn.query(`ALTER TABLE ${this.t(table)} ADD ${ddl}`);
      this.log.info('表已补充索引', { table: `${this.prefix}${table}`, index: indexName });
    } catch (error) {
      this.log.warn('补索引失败，跳过', { table, index: indexName, error: String(error) });
    }
  }
