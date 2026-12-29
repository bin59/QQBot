import type { Database } from '../db';
import { tableStatements } from './ddl';

/** 建库建表、老库补列补索引，并把旧 JSON 数据一次性迁移进来。返回迁移条数。 */
export async function initDatabase(this: Database): Promise<number> {
  const conn = await this.pool.getConnection();
  try {
    await conn.query(
      `CREATE DATABASE IF NOT EXISTS \`${this.escapeIdent(this.dbName)}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`,
    );

    const ddl = tableStatements.call(this);
    for (const statement of ddl) await conn.query(statement);
    this.log.info('数据库表已就绪', { database: this.dbName, prefix: this.prefix, tables: ddl.length });
    await this.migrateCheckinColumns(conn);
    await this.migrateGroupConfigColumns(conn);
    await this.migrateMemberNameColumns(conn);
    await this.migrateMemberGroups(conn);
    // 群友进出：`in_group` 记当前是否还在这个群，`left_at` 记退群时间（只留历史，不删档）
    await this.ensureColumn(conn, 'member_groups', 'in_group', '`in_group` TINYINT(1) NOT NULL DEFAULT 1');
    await this.ensureColumn(conn, 'member_groups', 'left_at', '`left_at` DATETIME(3) DEFAULT NULL');
    // Q 群管家（qun.qq.com）导入：QQ 号 + 入群时间 + 群内最后发言 + 身份，官方事件里拿不到这些
    await this.ensureColumn(conn, 'members', 'qq_uin', "`qq_uin` VARCHAR(20) NOT NULL DEFAULT ''");
    await this.ensureColumn(conn, 'members', 'avatar', "`avatar` VARCHAR(1000) NOT NULL DEFAULT ''");
    await this.ensureColumn(conn, 'member_groups', 'qq_uin', "`qq_uin` VARCHAR(20) NOT NULL DEFAULT ''");
    await this.ensureColumn(conn, 'member_groups', 'join_at', '`join_at` DATETIME(3) DEFAULT NULL');
    await this.ensureColumn(conn, 'member_groups', 'last_speak_at', '`last_speak_at` DATETIME(3) DEFAULT NULL');
    await this.ensureColumn(conn, 'member_groups', 'qun_role', '`qun_role` TINYINT NOT NULL DEFAULT 0');
    await this.ensureColumn(conn, 'member_groups', 'qun_synced_at', '`qun_synced_at` DATETIME(3) DEFAULT NULL');
    // 20261223：离开方式（自己退的 left / 被踢的 kicked）与踢人记录
    await this.ensureColumn(conn, 'member_groups', 'leave_kind', "`leave_kind` VARCHAR(16) NOT NULL DEFAULT ''");
    await this.ensureColumn(conn, 'member_groups', 'kicked_by', "`kicked_by` VARCHAR(255) NOT NULL DEFAULT ''");
    await this.ensureColumn(conn, 'member_groups', 'kicked_at', '`kicked_at` DATETIME(3) DEFAULT NULL');
    // 20261225：群名片按群单独记（同一个人不同群的群名片不一样）
    await this.ensureColumn(conn, 'member_groups', 'group_card', "`group_card` VARCHAR(255) NOT NULL DEFAULT ''");
    // 20261225：消息附件（图片 / 视频 / 语音 / 文件的官方链接）JSON
    await this.ensureColumn(conn, 'messages', 'attachments', '`attachments` MEDIUMTEXT NULL');
    // 20261225：结构化卡片（小程序 / 分享卡片）JSON
    await this.ensureColumn(conn, 'messages', 'ark_data', '`ark_data` MEDIUMTEXT NULL');
    // 20261225：图库不只存图片：媒体类型 + 原始文件名
    await this.ensureColumn(conn, 'greeting_images', 'media_type', "`media_type` VARCHAR(16) NOT NULL DEFAULT 'image'");
    await this.ensureColumn(conn, 'greeting_images', 'name', "`name` VARCHAR(255) NOT NULL DEFAULT ''");
    // 20261225：消息附件链接自动进图库：kind='media'，链接预计过期时间 expires_at
    await this.ensureColumn(conn, 'greeting_images', 'expires_at', '`expires_at` DATETIME(3) NULL DEFAULT NULL');
    await this.ensureColumn(conn, 'groups', 'group_code', "`group_code` VARCHAR(20) NOT NULL DEFAULT ''");
    await this.ensureColumn(conn, 'custom_commands', 'aliases', "`aliases` VARCHAR(1000) NOT NULL DEFAULT ''");
    await this.ensureColumn(conn, 'guilds', 'description', "`description` VARCHAR(1000) NOT NULL DEFAULT ''");
    // 活动 @全体成员：老库补列，新库建表时已带
    await this.ensureColumn(conn, 'activities', 'mention_all', '`mention_all` TINYINT NOT NULL DEFAULT 0');
    // 活动通知卡片时间行显隐：3 位依次为 开始 / 结束 / 截止，默认全显
    await this.ensureColumn(conn, 'activities', 'show_detail', "`show_detail` VARCHAR(16) NOT NULL DEFAULT '111'");
    // 20261229：活动报名选项（参赛 / 旁观 / 评委 / 自定义，可启用与多选）
    await this.ensureColumn(conn, 'activities', 'signup_options', '`signup_options` TEXT NULL');
    await this.ensureColumn(conn, 'activity_templates', 'signup_options', '`signup_options` TEXT NULL');
    await this.ensureColumn(conn, 'activity_signups', 'options', "`options` VARCHAR(500) NOT NULL DEFAULT ''");
    // 20261225：消息按群 / 场景检索 + 图库按用途分页与清理的索引（老库补索引）
    await this.ensureIndex(conn, 'messages', 'idx_messages_group', 'KEY `idx_messages_group` (`group_openid`, `received_at`)');
    await this.ensureIndex(conn, 'messages', 'idx_messages_scene', 'KEY `idx_messages_scene` (`scene`, `received_at`)');
    await this.ensureIndex(conn, 'greeting_images', 'idx_greeting_kind_id', 'KEY `idx_greeting_kind_id` (`kind`, `id`)');
    // 20261228：服务器转发消息统计 / 按事件类型检索（会话列表里 COUNT SERVER_RELAY 之前是全表扫）
    await this.ensureIndex(conn, 'messages', 'idx_messages_event', 'KEY `idx_messages_event` (`event_type`, `received_at`)');
    // 20261226：附件自动登记同名去重（已经在图库的不再记录）+ 历史资源 inGallery 查 name
    await this.ensureIndex(conn, 'greeting_images', 'idx_greeting_name', 'KEY `idx_greeting_name` (`name`(191))');
    await this.migrateMemberGroupCards(conn);
    await this.migrateLogTimezone(conn);
  } finally {
    conn.release();
  }
  const imported = await this.migrate();
  await this.migrateUnifiedPoints();
  // 「MC工具与资源 · 资源导航」首次启动写入内置种子（meta 标记幂等）
  try {
    await this.seedMcResourcesOnce();
  } catch (error) {
    this.log.warn('资源导航种子数据写入失败', { error: String(error) });
  }
  return imported;
}
