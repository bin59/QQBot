import fs from 'node:fs';
import path from 'node:path';
import { createPool, type Pool, type ResultSetHeader, type RowDataPacket } from 'mysql2/promise';
import type { Config } from './config';
import type { Logger, LogEntry } from './logger';
import type { MessageContext, Scene } from './types';
import { LANES, LANE_TARGET, seasonPointsFor } from './guildwar';
import * as schema from './db/schema';
import * as fun from './db/fun';
import * as messages from './db/messages';
import * as members from './db/members';
import * as membergroups from './db/membergroups';
import * as settings from './db/settings';
import * as moderation from './db/moderation';
import * as schedule from './db/schedule';
import * as activity from './db/activity';
import * as greeting from './db/greeting';
import * as guild from './db/guild';
import * as guildwar from './db/guildwar';
import * as guildreq from './db/guildreq';
import { NullDatabase } from './db/null';
export * from './db/types';
export { NullDatabase } from './db/null';

type StripThis<T> = T extends (this: never, ...args: infer A) => infer R ? (...args: A) => R : T;

/** MySQL 持久化层：建表、迁移、以及全部运行时数据的读写。 */
export class Database {
  /** 真正落库；网页参数据此判断「改了会保留」还是「只在本次运行生效」。 */
  readonly persistent = true;
  /** 核心连接与配置：供按域拆分的函数共享，不作为对外 API 契约。 */
  readonly pool: Pool;
  readonly log: Logger;
  readonly dbName: string;
  readonly prefix: string;

  constructor(readonly config: Config, logger: Logger) {
    this.log = logger.child('db');
    const db = config.db;
    this.dbName = db.database;
    this.prefix = db.tablePrefix;
    // 不预选 database，首次连接时先 CREATE DATABASE，之后全用全限定表名。
    this.pool = createPool({
      host: db.host,
      port: db.port,
      user: db.user,
      password: db.password,
      waitForConnections: true,
      connectionLimit: 5,
      dateStrings: true,
      charset: 'utf8mb4',
      connectTimeout: 10000,
    });
  }

  t(name: string): string {
    return `\`${this.escapeIdent(this.dbName)}\`.\`${this.escapeIdent(this.prefix + name)}\``;
  }

  escapeIdent(value: string): string {
    return value.replace(/`/g, '``');
  }

  async q<T extends RowDataPacket[] | ResultSetHeader>(
    sql: string,
    params: Array<string | number | bigint | boolean | null> = [],
  ): Promise<T> {
    const [result] = await this.pool.execute(sql, params);
    return result as T;
  }

  /** 建库建表，并把旧 JSON 数据一次性迁移进来。返回迁移条数。 */
  async init(): Promise<number> {
    const conn = await this.pool.getConnection();
    try {
      await conn.query(
        `CREATE DATABASE IF NOT EXISTS \`${this.escapeIdent(this.dbName)}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`,
      );

      const ddl: string[] = [
        `CREATE TABLE IF NOT EXISTS ${this.t('checkins')} (
          \`key\` VARCHAR(255) NOT NULL,
          \`name\` VARCHAR(255) NOT NULL DEFAULT '',
          \`last_date\` DATE DEFAULT NULL,
          \`streak\` INT NOT NULL DEFAULT 0,
          \`total\` INT NOT NULL DEFAULT 0,
          \`points\` INT NOT NULL DEFAULT 0,
          \`spent_points\` INT NOT NULL DEFAULT 0,
          \`fish_points\` INT NOT NULL DEFAULT 0,
          \`updated_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
          PRIMARY KEY (\`key\`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

        `CREATE TABLE IF NOT EXISTS ${this.t('countdowns')} (
          \`id\` VARCHAR(32) NOT NULL,
          \`name\` VARCHAR(255) NOT NULL,
          \`target_date\` DATE NOT NULL,
          \`owner_openid\` VARCHAR(255) NOT NULL DEFAULT '',
          \`created_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
          PRIMARY KEY (\`id\`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

        `CREATE TABLE IF NOT EXISTS ${this.t('logs')} (
          \`id\` BIGINT NOT NULL AUTO_INCREMENT,
          \`time\` DATETIME(3) NOT NULL,
          \`level\` VARCHAR(10) NOT NULL,
          \`scope\` VARCHAR(100) NOT NULL DEFAULT '',
          \`message\` TEXT NOT NULL,
          \`fields_json\` TEXT DEFAULT NULL,
          PRIMARY KEY (\`id\`),
          KEY \`idx_logs_time\` (\`time\`),
          KEY \`idx_logs_level\` (\`level\`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

        `CREATE TABLE IF NOT EXISTS ${this.t('messages')} (
          \`id\` VARCHAR(255) NOT NULL,
          \`scene\` VARCHAR(10) NOT NULL,
          \`event_type\` VARCHAR(64) NOT NULL DEFAULT '',
          \`group_openid\` VARCHAR(255) NOT NULL DEFAULT '',
          \`user_openid\` VARCHAR(255) NOT NULL DEFAULT '',
          \`author_name\` VARCHAR(255) NOT NULL DEFAULT '',
          \`content\` TEXT NOT NULL,
          -- 附件 JSON（图片 / 视频 / 语音 / 文件的官方链接）：官方事件里的 attachments 字段
          \`attachments\` MEDIUMTEXT NULL,
          -- 结构化卡片（小程序 / 分享卡片）JSON：官方事件的 ark_data 字段
          \`ark_data\` MEDIUMTEXT NULL,
          \`event_time\` VARCHAR(64) NOT NULL DEFAULT '',
          \`received_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
          PRIMARY KEY (\`id\`),
          KEY \`idx_messages_received\` (\`received_at\`),
          KEY \`idx_messages_user\` (\`user_openid\`),
          KEY \`idx_messages_group\` (\`group_openid\`, \`received_at\`),
          KEY \`idx_messages_scene\` (\`scene\`, \`received_at\`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

        `CREATE TABLE IF NOT EXISTS ${this.t('members')} (
          \`openid\` VARCHAR(255) NOT NULL,
          \`qq_uin\` VARCHAR(20) NOT NULL DEFAULT '',
          \`name\` VARCHAR(255) NOT NULL DEFAULT '',
          \`scene\` VARCHAR(10) NOT NULL DEFAULT '',
          \`group_name\` VARCHAR(255) NOT NULL DEFAULT '',
          \`c2c_name\` VARCHAR(255) NOT NULL DEFAULT '',
          \`last_group_openid\` VARCHAR(255) NOT NULL DEFAULT '',
          \`message_count\` INT NOT NULL DEFAULT 0,
          \`first_seen\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
          \`last_seen\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
          PRIMARY KEY (\`openid\`),
          KEY \`idx_member_uin\` (\`qq_uin\`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

        `CREATE TABLE IF NOT EXISTS ${this.t('member_groups')} (
          \`openid\` VARCHAR(255) NOT NULL,
          \`group_openid\` VARCHAR(255) NOT NULL,
          \`message_count\` INT NOT NULL DEFAULT 0,
          \`in_group\` TINYINT(1) NOT NULL DEFAULT 1,
          \`left_at\` DATETIME(3) DEFAULT NULL,
          \`qq_uin\` VARCHAR(20) NOT NULL DEFAULT '',
          \`join_at\` DATETIME(3) DEFAULT NULL,
          \`last_speak_at\` DATETIME(3) DEFAULT NULL,
          \`qun_role\` TINYINT NOT NULL DEFAULT 0,
          \`qun_synced_at\` DATETIME(3) DEFAULT NULL,
          -- 本群的群名片：同一个人在不同群的群名片不一样，按群单独记
          \`group_card\` VARCHAR(255) NOT NULL DEFAULT '',
          \`first_seen\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
          \`last_seen\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
          PRIMARY KEY (\`openid\`, \`group_openid\`),
          KEY \`idx_member_groups_group\` (\`group_openid\`, \`last_seen\`),
          KEY \`idx_member_groups_uin\` (\`qq_uin\`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

        `CREATE TABLE IF NOT EXISTS ${this.t('groups')} (
          \`group_openid\` VARCHAR(255) NOT NULL,
          \`name\` VARCHAR(255) NOT NULL DEFAULT '',
          \`group_code\` VARCHAR(20) NOT NULL DEFAULT '',
          \`last_seen\` DATETIME(3) DEFAULT NULL,
          \`updated_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
          PRIMARY KEY (\`group_openid\`),
          KEY \`idx_group_code\` (\`group_code\`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

        `CREATE TABLE IF NOT EXISTS ${this.t('member_changes')} (
          \`id\` BIGINT NOT NULL AUTO_INCREMENT,
          \`openid\` VARCHAR(255) NOT NULL,
          \`group_openid\` VARCHAR(255) NOT NULL DEFAULT '',
          \`field\` VARCHAR(32) NOT NULL DEFAULT '',
          \`old_value\` VARCHAR(500) NOT NULL DEFAULT '',
          \`new_value\` VARCHAR(500) NOT NULL DEFAULT '',
          \`source\` VARCHAR(24) NOT NULL DEFAULT '',
          \`changed_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
          PRIMARY KEY (\`id\`),
          KEY \`idx_member_changes_openid\` (\`openid\`, \`id\`),
          KEY \`idx_member_changes_field\` (\`field\`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

        `CREATE TABLE IF NOT EXISTS ${this.t('member_names')} (
          \`id\` BIGINT NOT NULL AUTO_INCREMENT,
          \`openid\` VARCHAR(255) NOT NULL,
          \`scene\` VARCHAR(10) NOT NULL DEFAULT '',
          \`old_name\` VARCHAR(255) NOT NULL DEFAULT '',
          \`new_name\` VARCHAR(255) NOT NULL DEFAULT '',
          \`changed_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
          PRIMARY KEY (\`id\`),
          KEY \`idx_names_openid\` (\`openid\`, \`id\`),
          KEY \`idx_names_time\` (\`changed_at\`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

        `CREATE TABLE IF NOT EXISTS ${this.t('command_usage')} (
          \`id\` BIGINT NOT NULL AUTO_INCREMENT,
          \`command\` VARCHAR(64) NOT NULL,
          \`user_openid\` VARCHAR(255) NOT NULL DEFAULT '',
          \`scene\` VARCHAR(10) NOT NULL DEFAULT '',
          \`used_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
          PRIMARY KEY (\`id\`),
          KEY \`idx_usage_command\` (\`command\`),
          KEY \`idx_usage_time\` (\`used_at\`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

        `CREATE TABLE IF NOT EXISTS ${this.t('mc_bindings')} (
          \`id\` BIGINT NOT NULL AUTO_INCREMENT,
          \`qq_openid\` VARCHAR(255) NOT NULL,
          \`platform\` VARCHAR(10) NOT NULL,
          \`player_name\` VARCHAR(64) NOT NULL,
          \`uuid\` VARCHAR(64) NOT NULL DEFAULT '',
          \`bound_by\` VARCHAR(255) NOT NULL DEFAULT '',
          \`note\` VARCHAR(255) NOT NULL DEFAULT '',
          \`bound_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
          PRIMARY KEY (\`id\`),
          UNIQUE KEY \`uq_mc_binding\` (\`qq_openid\`, \`platform\`, \`player_name\`),
          UNIQUE KEY \`uq_mc_player\` (\`platform\`, \`player_name\`),
          KEY \`idx_mc_qq\` (\`qq_openid\`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

        `CREATE TABLE IF NOT EXISTS ${this.t('mc_players')} (
          \`platform\` VARCHAR(10) NOT NULL,
          \`player_name\` VARCHAR(64) NOT NULL,
          \`uuid\` VARCHAR(64) NOT NULL DEFAULT '',
          \`last_ip\` VARCHAR(64) NOT NULL DEFAULT '',
          \`last_server\` VARCHAR(64) NOT NULL DEFAULT '',
          \`qq_openid\` VARCHAR(255) NOT NULL DEFAULT '',
          \`login_count\` INT NOT NULL DEFAULT 0,
          \`first_seen\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
          \`last_seen\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
          PRIMARY KEY (\`platform\`, \`player_name\`),
          KEY \`idx_mc_players_qq\` (\`qq_openid\`),
          KEY \`idx_mc_players_seen\` (\`last_seen\`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

        `CREATE TABLE IF NOT EXISTS ${this.t('mc_quota')} (
          \`qq_openid\` VARCHAR(255) NOT NULL,
          \`java_limit\` INT NOT NULL DEFAULT 1,
          \`bedrock_limit\` INT NOT NULL DEFAULT 1,
          \`note\` VARCHAR(255) NOT NULL DEFAULT '',
          \`updated_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
          PRIMARY KEY (\`qq_openid\`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

        `CREATE TABLE IF NOT EXISTS ${this.t('group_config')} (
          \`group_openid\` VARCHAR(255) NOT NULL,
          \`welcome_enabled\` TINYINT(1) NOT NULL DEFAULT 1,
          \`welcome_text\` VARCHAR(500) NOT NULL DEFAULT '',
          \`note\` VARCHAR(255) NOT NULL DEFAULT '',
          \`chat_enabled\` TINYINT(1) DEFAULT NULL,
          \`updated_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
          PRIMARY KEY (\`group_openid\`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

        `CREATE TABLE IF NOT EXISTS ${this.t('send_targets')} (
          \`id\` BIGINT NOT NULL AUTO_INCREMENT,
          \`scene\` VARCHAR(10) NOT NULL,
          \`openid\` VARCHAR(255) NOT NULL,
          \`label\` VARCHAR(100) NOT NULL DEFAULT '',
          \`use_count\` INT NOT NULL DEFAULT 0,
          \`last_used_at\` DATETIME(3) DEFAULT NULL,
          \`created_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
          PRIMARY KEY (\`id\`),
          UNIQUE KEY \`uq_send_target\` (\`scene\`, \`openid\`),
          KEY \`idx_send_target_scene\` (\`scene\`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

        `CREATE TABLE IF NOT EXISTS ${this.t('events')} (
          \`id\` BIGINT NOT NULL AUTO_INCREMENT,
          \`event_type\` VARCHAR(64) NOT NULL,
          \`scene\` VARCHAR(10) NOT NULL DEFAULT '',
          \`group_openid\` VARCHAR(255) NOT NULL DEFAULT '',
          \`user_openid\` VARCHAR(255) NOT NULL DEFAULT '',
          \`summary\` VARCHAR(500) NOT NULL DEFAULT '',
          \`raw_json\` TEXT DEFAULT NULL,
          \`received_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
          PRIMARY KEY (\`id\`),
          KEY \`idx_events_type\` (\`event_type\`),
          KEY \`idx_events_received\` (\`received_at\`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

        `CREATE TABLE IF NOT EXISTS ${this.t('custom_commands')} (
          \`id\` BIGINT NOT NULL AUTO_INCREMENT,
          \`name\` VARCHAR(64) NOT NULL,
          \`aliases\` VARCHAR(1000) NOT NULL DEFAULT '',
          \`reply\` TEXT NOT NULL,
          \`scope\` VARCHAR(10) NOT NULL DEFAULT 'all',
          \`group_openid\` VARCHAR(255) NOT NULL DEFAULT '',
          \`enabled\` TINYINT(1) NOT NULL DEFAULT 1,
          \`hit_count\` INT NOT NULL DEFAULT 0,
          \`created_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
          PRIMARY KEY (\`id\`),
          UNIQUE KEY \`uk_cc_name\` (\`name\`),
          KEY \`idx_cc_scope\` (\`scope\`, \`group_openid\`, \`enabled\`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

        `CREATE TABLE IF NOT EXISTS ${this.t('ai_sessions')} (
          \`user_openid\` VARCHAR(255) NOT NULL,
          \`history_json\` TEXT NOT NULL,
          \`updated_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
          PRIMARY KEY (\`user_openid\`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

        `CREATE TABLE IF NOT EXISTS ${this.t('ai_logs')} (
          \`id\` BIGINT NOT NULL AUTO_INCREMENT,
          \`scene\` VARCHAR(10) NOT NULL DEFAULT '',
          \`group_openid\` VARCHAR(255) NOT NULL DEFAULT '',
          \`user_openid\` VARCHAR(255) NOT NULL DEFAULT '',
          \`user_name\` VARCHAR(255) NOT NULL DEFAULT '',
          \`source\` VARCHAR(16) NOT NULL DEFAULT '',
          \`model\` VARCHAR(100) NOT NULL DEFAULT '',
          \`question\` TEXT NOT NULL,
          \`answer\` TEXT NOT NULL,
          \`ok\` TINYINT(1) NOT NULL DEFAULT 1,
          \`error\` VARCHAR(255) NOT NULL DEFAULT '',
          \`latency_ms\` INT NOT NULL DEFAULT 0,
          \`created_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
          PRIMARY KEY (\`id\`),
          KEY \`idx_ai_logs_time\` (\`created_at\`),
          KEY \`idx_ai_logs_user\` (\`user_openid\`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

        `CREATE TABLE IF NOT EXISTS ${this.t('mod_settings')} (
          \`group_openid\` VARCHAR(255) NOT NULL,
          \`enabled\` TINYINT(1) NOT NULL DEFAULT 1,
          \`rate_limit\` INT NOT NULL DEFAULT 20,
          \`repeat_limit\` INT NOT NULL DEFAULT 5,
          \`action\` VARCHAR(16) NOT NULL DEFAULT 'warn',
          \`mute_seconds\` INT NOT NULL DEFAULT 60,
          \`blacklist_json\` TEXT NOT NULL,
          \`updated_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
          PRIMARY KEY (\`group_openid\`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

        `CREATE TABLE IF NOT EXISTS ${this.t('mod_violations')} (
          \`id\` BIGINT NOT NULL AUTO_INCREMENT,
          \`group_openid\` VARCHAR(255) NOT NULL DEFAULT '',
          \`user_openid\` VARCHAR(255) NOT NULL DEFAULT '',
          \`reason\` VARCHAR(255) NOT NULL DEFAULT '',
          \`action\` VARCHAR(32) NOT NULL DEFAULT '',
          \`created_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
          PRIMARY KEY (\`id\`),
          KEY \`idx_violation_group\` (\`group_openid\`, \`id\`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

        `CREATE TABLE IF NOT EXISTS ${this.t('mutes')} (
          \`id\` BIGINT NOT NULL AUTO_INCREMENT,
          \`group_openid\` VARCHAR(255) NOT NULL DEFAULT '',
          \`member_openid\` VARCHAR(255) NOT NULL DEFAULT '',
          \`member_name\` VARCHAR(100) NOT NULL DEFAULT '',
          \`action\` VARCHAR(16) NOT NULL DEFAULT 'mute',
          \`seconds\` INT NOT NULL DEFAULT 0,
          \`reason\` VARCHAR(255) NOT NULL DEFAULT '',
          \`operator_openid\` VARCHAR(255) NOT NULL DEFAULT '',
          \`operator_name\` VARCHAR(100) NOT NULL DEFAULT '',
          \`expire_at\` DATETIME(3) DEFAULT NULL,
          \`revoked\` TINYINT(1) NOT NULL DEFAULT 0,
          \`auto_renew\` TINYINT(1) NOT NULL DEFAULT 0,
          \`renew_until\` DATETIME(3) DEFAULT NULL,
          \`created_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
          PRIMARY KEY (\`id\`),
          KEY \`idx_mutes_member\` (\`group_openid\`, \`member_openid\`, \`id\`),
          KEY \`idx_mutes_created\` (\`created_at\`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

        `CREATE TABLE IF NOT EXISTS ${this.t('schedules')} (
          \`id\` BIGINT NOT NULL AUTO_INCREMENT,
          \`scene\` VARCHAR(10) NOT NULL,
          \`openid\` VARCHAR(255) NOT NULL,
          \`kind\` VARCHAR(10) NOT NULL,
          \`spec\` VARCHAR(255) NOT NULL,
          \`content\` TEXT NOT NULL,
          \`enabled\` TINYINT(1) NOT NULL DEFAULT 1,
          \`next_run\` DATETIME(3) DEFAULT NULL,
          \`last_run\` DATETIME(3) DEFAULT NULL,
          \`created_by\` VARCHAR(255) NOT NULL DEFAULT '',
          \`created_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
          PRIMARY KEY (\`id\`),
          KEY \`idx_schedule_due\` (\`enabled\`, \`next_run\`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

        // 活动主表：一个群可以有多场，状态由 tickActivities 按时间推进。
        `CREATE TABLE IF NOT EXISTS ${this.t('activities')} (
          \`id\` BIGINT NOT NULL AUTO_INCREMENT,
          \`group_openid\` VARCHAR(255) NOT NULL,
          \`title\` VARCHAR(120) NOT NULL,
          \`description\` VARCHAR(1000) NOT NULL DEFAULT '',
          \`start_at\` DATETIME(3) NOT NULL,
          \`end_at\` DATETIME(3) DEFAULT NULL,
          \`signup_until\` DATETIME(3) DEFAULT NULL,
          \`capacity\` INT NOT NULL DEFAULT 0,
          \`status\` VARCHAR(16) NOT NULL DEFAULT 'open',
          \`remind_before\` VARCHAR(64) NOT NULL DEFAULT '30,5',
          \`mention_all\` TINYINT NOT NULL DEFAULT 0,
          \`show_detail\` VARCHAR(16) NOT NULL DEFAULT '111',
          \`created_by\` VARCHAR(255) NOT NULL DEFAULT '',
          \`notify_count\` INT NOT NULL DEFAULT 0,
          \`created_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
          \`updated_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
          PRIMARY KEY (\`id\`),
          KEY \`idx_activity_group\` (\`group_openid\`, \`status\`, \`start_at\`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

        // 活动模板：一键复用，同名覆盖（一个群一套名字）。
        `CREATE TABLE IF NOT EXISTS ${this.t('activity_templates')} (
          \`id\` BIGINT NOT NULL AUTO_INCREMENT,
          \`group_openid\` VARCHAR(255) NOT NULL,
          \`name\` VARCHAR(60) NOT NULL,
          \`title\` VARCHAR(120) NOT NULL,
          \`description\` VARCHAR(1000) NOT NULL DEFAULT '',
          \`duration_min\` INT NOT NULL DEFAULT 120,
          \`capacity\` INT NOT NULL DEFAULT 0,
          \`remind_before\` VARCHAR(64) NOT NULL DEFAULT '30,5',
          \`mention_all\` TINYINT NOT NULL DEFAULT 0,
          \`created_by\` VARCHAR(255) NOT NULL DEFAULT '',
          \`use_count\` INT NOT NULL DEFAULT 0,
          \`created_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
          \`updated_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
          PRIMARY KEY (\`id\`),
          UNIQUE KEY \`uk_activity_template\` (\`group_openid\`, \`name\`),
          KEY \`idx_activity_template_group\` (\`group_openid\`, \`use_count\`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

        // 图库：早安 / 晚安配图池。path 存相对路径，发送时拼媒体基址（换域名只改一处）。
        `CREATE TABLE IF NOT EXISTS ${this.t('greeting_images')} (
          \`id\` BIGINT NOT NULL AUTO_INCREMENT,
          \`kind\` VARCHAR(16) NOT NULL DEFAULT 'both',
          \`path\` VARCHAR(500) NOT NULL,
          \`width\` INT NOT NULL DEFAULT 0,
          \`height\` INT NOT NULL DEFAULT 0,
          \`bytes\` INT NOT NULL DEFAULT 0,
          -- 图库不只存图片：media_type = image / video / audio / file
          \`media_type\` VARCHAR(16) NOT NULL DEFAULT 'image',
          -- 原始文件名 / 链接标题
          \`name\` VARCHAR(255) NOT NULL DEFAULT '',
          -- 链接型条目（消息里的 QQ 附件链接）的预计过期时间；本地文件为 NULL
          \`expires_at\` DATETIME(3) NULL DEFAULT NULL,
          \`enabled\` TINYINT NOT NULL DEFAULT 1,
          \`use_count\` INT NOT NULL DEFAULT 0,
          \`last_used_at\` DATETIME(3) NULL DEFAULT NULL,
          \`created_by\` VARCHAR(255) NOT NULL DEFAULT '',
          \`created_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
          \`updated_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
          PRIMARY KEY (\`id\`),
          KEY \`idx_greeting_pick\` (\`enabled\`, \`kind\`, \`last_used_at\`),
          KEY \`idx_greeting_path\` (\`path\`(191)),
          KEY \`idx_greeting_kind_id\` (\`kind\`, \`id\`),
          -- 消息附件登记查「同名媒体是否已在图库」（缓存到磁盘后 path 变了、name 还在）
          KEY \`idx_greeting_name\` (\`name\`(191))
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

        // 报名表：一个活动一个人只留一条，取消是改状态而不是删行，方便统计。
        `CREATE TABLE IF NOT EXISTS ${this.t('activity_signups')} (
          \`id\` BIGINT NOT NULL AUTO_INCREMENT,
          \`activity_id\` BIGINT NOT NULL,
          \`openid\` VARCHAR(255) NOT NULL,
          \`name\` VARCHAR(255) NOT NULL DEFAULT '',
          \`note\` VARCHAR(500) NOT NULL DEFAULT '',
          \`status\` VARCHAR(16) NOT NULL DEFAULT 'signed',
          \`signed_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
          \`updated_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
          PRIMARY KEY (\`id\`),
          UNIQUE KEY \`uk_activity_user\` (\`activity_id\`, \`openid\`),
          KEY \`idx_activity_signup_status\` (\`activity_id\`, \`status\`, \`signed_at\`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

        `CREATE TABLE IF NOT EXISTS ${this.t('game_stats')} (
          \`user_openid\` VARCHAR(255) NOT NULL,
          \`data_json\` TEXT NOT NULL,
          \`updated_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
          PRIMARY KEY (\`user_openid\`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

        `CREATE TABLE IF NOT EXISTS ${this.t('feeds')} (
          \`id\` BIGINT NOT NULL AUTO_INCREMENT,
          \`scene\` VARCHAR(10) NOT NULL,
          \`openid\` VARCHAR(255) NOT NULL,
          \`url\` VARCHAR(1000) NOT NULL,
          \`keyword\` VARCHAR(255) NOT NULL DEFAULT '',
          \`last_guid\` VARCHAR(500) NOT NULL DEFAULT '',
          \`enabled\` TINYINT(1) NOT NULL DEFAULT 1,
          \`created_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
          PRIMARY KEY (\`id\`),
          KEY \`idx_feed_enabled\` (\`enabled\`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

        `CREATE TABLE IF NOT EXISTS ${this.t('member_profiles')} (
          \`openid\` VARCHAR(255) NOT NULL,
          \`scene\` VARCHAR(10) NOT NULL DEFAULT '',
          \`note\` VARCHAR(500) NOT NULL DEFAULT '',
          \`tags_json\` VARCHAR(1000) NOT NULL DEFAULT '[]',
          \`favorite\` TINYINT(1) NOT NULL DEFAULT 0,
          \`updated_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
          PRIMARY KEY (\`openid\`, \`scene\`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

        `CREATE TABLE IF NOT EXISTS ${this.t('gacha_logs')} (
          \`id\` BIGINT NOT NULL AUTO_INCREMENT,
          \`user_openid\` VARCHAR(255) NOT NULL,
          \`name\` VARCHAR(100) NOT NULL DEFAULT '',
          \`scene\` VARCHAR(10) NOT NULL DEFAULT '',
          \`group_openid\` VARCHAR(255) NOT NULL DEFAULT '',
          \`card_id\` VARCHAR(64) NOT NULL,
          \`card_name\` VARCHAR(100) NOT NULL,
          \`rarity\` VARCHAR(4) NOT NULL,
          \`created_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
          PRIMARY KEY (\`id\`),
          KEY \`idx_gacha_user\` (\`user_openid\`, \`id\`),
          KEY \`idx_gacha_rarity\` (\`rarity\`, \`id\`),
          KEY \`idx_gacha_created\` (\`created_at\`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

        `CREATE TABLE IF NOT EXISTS ${this.t('guilds')} (
          \`id\` BIGINT NOT NULL AUTO_INCREMENT,
          \`name\` VARCHAR(32) NOT NULL,
          \`notice\` VARCHAR(500) NOT NULL DEFAULT '',
          \`description\` VARCHAR(1000) NOT NULL DEFAULT '',
          \`owner_openid\` VARCHAR(255) NOT NULL,
          \`join_mode\` VARCHAR(10) NOT NULL DEFAULT 'approve',
          \`created_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
          PRIMARY KEY (\`id\`),
          UNIQUE KEY \`uq_guild_name\` (\`name\`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

        `CREATE TABLE IF NOT EXISTS ${this.t('guild_members')} (
          \`guild_id\` BIGINT NOT NULL,
          \`user_openid\` VARCHAR(255) NOT NULL,
          \`role\` VARCHAR(10) NOT NULL DEFAULT 'member',
          \`display_name\` VARCHAR(255) NOT NULL DEFAULT '',
          \`contribution\` INT NOT NULL DEFAULT 0,
          \`chat_points\` INT NOT NULL DEFAULT 0,
          \`donated_points\` INT NOT NULL DEFAULT 0,
          \`joined_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
          \`last_active\` DATETIME(3) DEFAULT NULL,
          PRIMARY KEY (\`guild_id\`, \`user_openid\`),
          UNIQUE KEY \`uq_guild_member\` (\`user_openid\`),
          KEY \`idx_guild_contribution\` (\`guild_id\`, \`contribution\`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

        `CREATE TABLE IF NOT EXISTS ${this.t('guild_requests')} (
          \`id\` BIGINT NOT NULL AUTO_INCREMENT,
          \`guild_id\` BIGINT NOT NULL,
          \`user_openid\` VARCHAR(255) NOT NULL,
          \`display_name\` VARCHAR(255) NOT NULL DEFAULT '',
          \`created_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
          PRIMARY KEY (\`id\`),
          UNIQUE KEY \`uq_guild_request\` (\`guild_id\`, \`user_openid\`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

        `CREATE TABLE IF NOT EXISTS ${this.t('guild_announcements')} (
          \`id\` BIGINT NOT NULL AUTO_INCREMENT,
          \`guild_id\` BIGINT NOT NULL,
          \`author_openid\` VARCHAR(255) NOT NULL DEFAULT '',
          \`author_name\` VARCHAR(255) NOT NULL DEFAULT '',
          \`content\` VARCHAR(500) NOT NULL,
          \`at_all\` TINYINT(1) NOT NULL DEFAULT 0,
          \`created_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
          PRIMARY KEY (\`id\`),
          KEY \`idx_guild_announcement\` (\`guild_id\`, \`id\`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

        `CREATE TABLE IF NOT EXISTS ${this.t('guild_seasons')} (
          \`id\` BIGINT NOT NULL AUTO_INCREMENT,
          \`seq\` INT NOT NULL,
          \`name\` VARCHAR(40) NOT NULL,
          \`status\` VARCHAR(10) NOT NULL DEFAULT 'active',
          \`starts_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
          \`ends_at\` DATETIME(3) NOT NULL,
          \`created_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
          PRIMARY KEY (\`id\`),
          UNIQUE KEY \`uq_guild_season_seq\` (\`seq\`),
          KEY \`idx_guild_season_status\` (\`status\`, \`id\`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

        `CREATE TABLE IF NOT EXISTS ${this.t('guild_wars')} (
          \`id\` BIGINT NOT NULL AUTO_INCREMENT,
          \`season_id\` BIGINT NOT NULL,
          \`round\` INT NOT NULL DEFAULT 1,
          \`status\` VARCHAR(10) NOT NULL DEFAULT 'signup',
          \`guild_a\` BIGINT NOT NULL,
          \`guild_b\` BIGINT DEFAULT NULL,
          \`a_score\` INT NOT NULL DEFAULT 0,
          \`b_score\` INT NOT NULL DEFAULT 0,
          \`a_flags\` TINYINT NOT NULL DEFAULT 0,
          \`b_flags\` TINYINT NOT NULL DEFAULT 0,
          \`a_power\` INT NOT NULL DEFAULT 0,
          \`b_power\` INT NOT NULL DEFAULT 0,
          \`signup_until\` DATETIME(3) DEFAULT NULL,
          \`starts_at\` DATETIME(3) DEFAULT NULL,
          \`ends_at\` DATETIME(3) DEFAULT NULL,
          \`winner_id\` BIGINT DEFAULT NULL,
          \`mvp_openid\` VARCHAR(255) NOT NULL DEFAULT '',
          \`mvp_name\` VARCHAR(255) NOT NULL DEFAULT '',
          \`note\` VARCHAR(255) NOT NULL DEFAULT '',
          \`created_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
          \`settled_at\` DATETIME(3) DEFAULT NULL,
          PRIMARY KEY (\`id\`),
          KEY \`idx_guild_war_season\` (\`season_id\`, \`id\`),
          KEY \`idx_guild_war_a\` (\`guild_a\`, \`status\`),
          KEY \`idx_guild_war_b\` (\`guild_b\`, \`status\`),
          KEY \`idx_guild_war_status\` (\`status\`, \`signup_until\`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

        `CREATE TABLE IF NOT EXISTS ${this.t('guild_war_players')} (
          \`war_id\` BIGINT NOT NULL,
          \`guild_id\` BIGINT NOT NULL,
          \`user_openid\` VARCHAR(255) NOT NULL,
          \`display_name\` VARCHAR(255) NOT NULL DEFAULT '',
          \`lane\` VARCHAR(10) NOT NULL DEFAULT 'center',
          \`power\` INT NOT NULL DEFAULT 0,
          \`score\` INT NOT NULL DEFAULT 0,
          \`is_starter\` TINYINT(1) NOT NULL DEFAULT 1,
          \`signed_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
          \`updated_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
          PRIMARY KEY (\`war_id\`, \`user_openid\`),
          KEY \`idx_guild_war_player\` (\`war_id\`, \`guild_id\`, \`score\`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

        `CREATE TABLE IF NOT EXISTS ${this.t('guild_war_flags')} (
          \`war_id\` BIGINT NOT NULL,
          \`lane\` VARCHAR(10) NOT NULL,
          \`guild_id\` BIGINT NOT NULL,
          \`captured_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
          PRIMARY KEY (\`war_id\`, \`lane\`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

        `CREATE TABLE IF NOT EXISTS ${this.t('guild_war_events')} (
          \`id\` BIGINT NOT NULL AUTO_INCREMENT,
          \`war_id\` BIGINT NOT NULL,
          \`guild_id\` BIGINT NOT NULL DEFAULT 0,
          \`user_openid\` VARCHAR(255) NOT NULL DEFAULT '',
          \`kind\` VARCHAR(16) NOT NULL,
          \`points\` INT NOT NULL DEFAULT 0,
          \`note\` VARCHAR(255) NOT NULL DEFAULT '',
          \`created_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
          PRIMARY KEY (\`id\`),
          KEY \`idx_guild_war_event\` (\`war_id\`, \`id\`),
          KEY \`idx_guild_war_event_kind\` (\`war_id\`, \`kind\`, \`created_at\`),
          KEY \`idx_guild_war_event_user\` (\`war_id\`, \`user_openid\`, \`kind\`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

        `CREATE TABLE IF NOT EXISTS ${this.t('guild_war_stats')} (
          \`guild_id\` BIGINT NOT NULL,
          \`season_id\` BIGINT NOT NULL,
          \`played\` INT NOT NULL DEFAULT 0,
          \`wins\` INT NOT NULL DEFAULT 0,
          \`losses\` INT NOT NULL DEFAULT 0,
          \`draws\` INT NOT NULL DEFAULT 0,
          \`points\` INT NOT NULL DEFAULT 0,
          \`streak\` INT NOT NULL DEFAULT 0,
          \`best_streak\` INT NOT NULL DEFAULT 0,
          \`flags_for\` INT NOT NULL DEFAULT 0,
          \`flags_against\` INT NOT NULL DEFAULT 0,
          \`score_for\` INT NOT NULL DEFAULT 0,
          \`score_against\` INT NOT NULL DEFAULT 0,
          \`mvp_count\` INT NOT NULL DEFAULT 0,
          \`updated_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
          PRIMARY KEY (\`guild_id\`, \`season_id\`),
          KEY \`idx_guild_war_stats\` (\`season_id\`, \`points\`, \`wins\`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

        `CREATE TABLE IF NOT EXISTS ${this.t('settings')} (
          \`k\` VARCHAR(64) NOT NULL,
          \`v\` TEXT NOT NULL,
          \`updated_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
          PRIMARY KEY (\`k\`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

        `CREATE TABLE IF NOT EXISTS ${this.t('meta')} (
          \`k\` VARCHAR(64) NOT NULL,
          \`v\` VARCHAR(255) NOT NULL DEFAULT '',
          PRIMARY KEY (\`k\`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

        `CREATE TABLE IF NOT EXISTS ${this.t('favor_bot')} (
          \`openid\` VARCHAR(255) NOT NULL,
          \`name\` VARCHAR(255) NOT NULL DEFAULT '',
          \`score\` INT NOT NULL DEFAULT 0,
          \`today_score\` INT NOT NULL DEFAULT 0,
          \`today_date\` DATE DEFAULT NULL,
          \`last_gain_at\` DATETIME(3) DEFAULT NULL,
          \`created_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
          \`updated_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
          PRIMARY KEY (\`openid\`),
          KEY \`idx_favor_bot_score\` (\`score\`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

        `CREATE TABLE IF NOT EXISTS ${this.t('favor_pairs')} (
          \`from_openid\` VARCHAR(255) NOT NULL,
          \`to_openid\` VARCHAR(255) NOT NULL,
          \`from_name\` VARCHAR(255) NOT NULL DEFAULT '',
          \`to_name\` VARCHAR(255) NOT NULL DEFAULT '',
          \`score\` INT NOT NULL DEFAULT 0,
          \`total_given\` INT NOT NULL DEFAULT 0,
          \`last_date\` DATE DEFAULT NULL,
          \`created_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
          \`updated_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
          PRIMARY KEY (\`from_openid\`, \`to_openid\`),
          KEY \`idx_favor_pairs_score\` (\`score\`),
          KEY \`idx_favor_pairs_to\` (\`to_openid\`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

        `CREATE TABLE IF NOT EXISTS ${this.t('favor_logs')} (
          \`id\` BIGINT NOT NULL AUTO_INCREMENT,
          \`kind\` VARCHAR(16) NOT NULL DEFAULT 'bot',
          \`from_openid\` VARCHAR(255) NOT NULL DEFAULT '',
          \`from_name\` VARCHAR(255) NOT NULL DEFAULT '',
          \`to_openid\` VARCHAR(255) NOT NULL DEFAULT '',
          \`to_name\` VARCHAR(255) NOT NULL DEFAULT '',
          \`delta\` INT NOT NULL DEFAULT 0,
          \`reason\` VARCHAR(32) NOT NULL DEFAULT '',
          \`message\` VARCHAR(255) NOT NULL DEFAULT '',
          \`scene\` VARCHAR(16) NOT NULL DEFAULT '',
          \`group_openid\` VARCHAR(255) NOT NULL DEFAULT '',
          \`day\` VARCHAR(10) NOT NULL DEFAULT '',
          \`created_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
          PRIMARY KEY (\`id\`),
          KEY \`idx_favor_logs_created\` (\`created_at\`),
          KEY \`idx_favor_logs_from_day\` (\`from_openid\`, \`kind\`, \`day\`),
          KEY \`idx_favor_logs_kind\` (\`kind\`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

        `CREATE TABLE IF NOT EXISTS ${this.t('achievements')} (
          \`openid\` VARCHAR(255) NOT NULL,
          \`code\` VARCHAR(64) NOT NULL,
          \`unlocked_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
          PRIMARY KEY (\`openid\`, \`code\`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

        `CREATE TABLE IF NOT EXISTS ${this.t('race_bets')} (
          \`id\` BIGINT NOT NULL AUTO_INCREMENT,
          \`day\` VARCHAR(10) NOT NULL,
          \`openid\` VARCHAR(255) NOT NULL,
          \`name\` VARCHAR(255) NOT NULL DEFAULT '',
          \`horse\` TINYINT NOT NULL DEFAULT 0,
          \`stake\` INT NOT NULL DEFAULT 0,
          \`odds\` DECIMAL(6,2) NOT NULL DEFAULT 1.00,
          \`checkin_key\` VARCHAR(255) NOT NULL DEFAULT '',
          \`settled\` TINYINT(1) NOT NULL DEFAULT 0,
          \`won\` TINYINT(1) NOT NULL DEFAULT 0,
          \`payout\` INT NOT NULL DEFAULT 0,
          \`created_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
          PRIMARY KEY (\`id\`),
          KEY \`idx_race_day\` (\`day\`, \`settled\`),
          KEY \`idx_race_user\` (\`openid\`, \`day\`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

        `CREATE TABLE IF NOT EXISTS ${this.t('wheel_logs')} (
          \`id\` BIGINT NOT NULL AUTO_INCREMENT,
          \`openid\` VARCHAR(255) NOT NULL,
          \`name\` VARCHAR(255) NOT NULL DEFAULT '',
          \`prize\` VARCHAR(64) NOT NULL DEFAULT '',
          \`delta\` INT NOT NULL DEFAULT 0,
          \`day\` VARCHAR(10) NOT NULL DEFAULT '',
          \`created_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
          PRIMARY KEY (\`id\`),
          KEY \`idx_wheel_user_day\` (\`openid\`, \`day\`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

        `CREATE TABLE IF NOT EXISTS ${this.t('bombs')} (
          \`group_openid\` VARCHAR(255) NOT NULL,
          \`low\` INT NOT NULL DEFAULT 1,
          \`high\` INT NOT NULL DEFAULT 100,
          \`secret\` INT NOT NULL DEFAULT 0,
          \`active\` TINYINT(1) NOT NULL DEFAULT 1,
          \`started_by\` VARCHAR(255) NOT NULL DEFAULT '',
          \`guess_count\` INT NOT NULL DEFAULT 0,
          \`started_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
          \`updated_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
          PRIMARY KEY (\`group_openid\`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

        `CREATE TABLE IF NOT EXISTS ${this.t('votes')} (
          \`id\` BIGINT NOT NULL AUTO_INCREMENT,
          \`group_openid\` VARCHAR(255) NOT NULL DEFAULT '',
          \`title\` VARCHAR(200) NOT NULL DEFAULT '',
          \`options_json\` TEXT NOT NULL,
          \`created_by\` VARCHAR(255) NOT NULL DEFAULT '',
          \`created_by_name\` VARCHAR(255) NOT NULL DEFAULT '',
          \`closed\` TINYINT(1) NOT NULL DEFAULT 0,
          \`created_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
          PRIMARY KEY (\`id\`),
          KEY \`idx_vote_group\` (\`group_openid\`, \`closed\`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

        `CREATE TABLE IF NOT EXISTS ${this.t('vote_ballots')} (
          \`vote_id\` BIGINT NOT NULL,
          \`user_openid\` VARCHAR(255) NOT NULL,
          \`name\` VARCHAR(255) NOT NULL DEFAULT '',
          \`option_index\` INT NOT NULL DEFAULT 0,
          \`updated_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
          PRIMARY KEY (\`vote_id\`, \`user_openid\`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

        `CREATE TABLE IF NOT EXISTS ${this.t('pets')} (
          \`group_openid\` VARCHAR(255) NOT NULL,
          \`name\` VARCHAR(64) NOT NULL DEFAULT '',
          \`exp\` INT NOT NULL DEFAULT 0,
          \`feeds\` INT NOT NULL DEFAULT 0,
          \`last_fed_by\` VARCHAR(255) NOT NULL DEFAULT '',
          \`last_fed_at\` DATETIME(3) DEFAULT NULL,
          \`created_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
          \`updated_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
          PRIMARY KEY (\`group_openid\`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

        `CREATE TABLE IF NOT EXISTS ${this.t('bonds')} (
          \`a_openid\` VARCHAR(255) NOT NULL,
          \`b_openid\` VARCHAR(255) NOT NULL,
          \`a_name\` VARCHAR(255) NOT NULL DEFAULT '',
          \`b_name\` VARCHAR(255) NOT NULL DEFAULT '',
          \`created_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
          PRIMARY KEY (\`a_openid\`, \`b_openid\`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
        `CREATE TABLE IF NOT EXISTS ${this.t('love_saves')} (
          \`openid\` VARCHAR(255) NOT NULL,
          \`character_id\` VARCHAR(64) NOT NULL,
          \`chapter\` INT NOT NULL DEFAULT 0,
          \`affection\` INT NOT NULL DEFAULT 0,
          \`trust\` INT NOT NULL DEFAULT 0,
          \`heart\` INT NOT NULL DEFAULT 0,
          \`ending\` VARCHAR(32) NOT NULL DEFAULT '',
          \`updated_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
          PRIMARY KEY (\`openid\`, \`character_id\`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

        'CREATE TABLE IF NOT EXISTS ' + this.t('soup_games') + ' (' +
          ' id BIGINT NOT NULL AUTO_INCREMENT,' +
          ' scene_key VARCHAR(255) NOT NULL,' +
          ' puzzle_id INT NOT NULL,' +
          " status VARCHAR(16) NOT NULL DEFAULT 'playing'," +
          " started_by VARCHAR(255) NOT NULL DEFAULT ''," +
          " started_by_name VARCHAR(255) NOT NULL DEFAULT ''," +
          " solved_by VARCHAR(255) NOT NULL DEFAULT ''," +
          " solved_by_name VARCHAR(255) NOT NULL DEFAULT ''," +
          ' questions INT NOT NULL DEFAULT 0,' +
          ' hints INT NOT NULL DEFAULT 0,' +
          " day VARCHAR(10) NOT NULL DEFAULT ''," +
          ' finished_at DATETIME(3) DEFAULT NULL,' +
          ' created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),' +
          ' updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),' +
          ' PRIMARY KEY (id),' +
          ' KEY idx_soup_scene (scene_key, status),' +
          ' KEY idx_soup_day (day)' +
        ') ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci',
      ];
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
      // 20261225：消息按群 / 场景检索 + 图库按用途分页与清理的索引（老库补索引）
      await this.ensureIndex(conn, 'messages', 'idx_messages_group', 'KEY `idx_messages_group` (`group_openid`, `received_at`)');
      await this.ensureIndex(conn, 'messages', 'idx_messages_scene', 'KEY `idx_messages_scene` (`scene`, `received_at`)');
      await this.ensureIndex(conn, 'greeting_images', 'idx_greeting_kind_id', 'KEY `idx_greeting_kind_id` (`kind`, `id`)');
      // 20261226：附件自动登记同名去重（已经在图库的不再记录）+ 历史资源 inGallery 查 name
      await this.ensureIndex(conn, 'greeting_images', 'idx_greeting_name', 'KEY `idx_greeting_name` (`name`(191))');
      await this.migrateMemberGroupCards(conn);
      await this.migrateLogTimezone(conn);
    } finally {
      conn.release();
    }
    const imported = await this.migrate();
    await this.migrateUnifiedPoints();
    return imported;
  }

  /**
   * 一次性把旧的「钓鱼积分」（`game_stats.coins`）并入唯一积分账户（`bot_checkins.points`）。
   * 统一后钓鱼和签到都往同一份积分里加，`coins` 只作历史字段并在合并后清零。
   * 用 `bot_meta.points_unified` 幂等，重复启动不会重复加。
   */

  /** 去掉域函数的 this 形参，使 Database | NullDatabase 联合类型可直接调用 */
  // ---- schema ----
  declare migrateUnifiedPoints: StripThis<typeof schema.migrateUnifiedPoints>;
  declare migrateCheckinColumns: StripThis<typeof schema.migrateCheckinColumns>;
  declare migrateGroupConfigColumns: StripThis<typeof schema.migrateGroupConfigColumns>;
  declare migrateMemberNameColumns: StripThis<typeof schema.migrateMemberNameColumns>;
  declare migrateMemberGroups: StripThis<typeof schema.migrateMemberGroups>;
  declare migrateMemberGroupCards: StripThis<typeof schema.migrateMemberGroupCards>;
  declare ensureColumn: StripThis<typeof schema.ensureColumn>;
  declare ensureIndex: StripThis<typeof schema.ensureIndex>;
  declare migrateLogTimezone: StripThis<typeof schema.migrateLogTimezone>;
  declare migrate: StripThis<typeof schema.migrate>;
  // ---- fun ----
  declare getCheckin: StripThis<typeof fun.getCheckin>;
  declare getCheckins: StripThis<typeof fun.getCheckins>;
  declare countCheckins: StripThis<typeof fun.countCheckins>;
  declare addCheckinPoints: StripThis<typeof fun.addCheckinPoints>;
  declare spendCheckinPoints: StripThis<typeof fun.spendCheckinPoints>;
  declare checkin: StripThis<typeof fun.checkin>;
  declare resetCheckins: StripThis<typeof fun.resetCheckins>;
  declare getBotFavor: StripThis<typeof fun.getBotFavor>;
  declare addBotFavor: StripThis<typeof fun.addBotFavor>;
  declare getBotFavorLimit: StripThis<typeof fun.getBotFavorLimit>;
  declare getLastFavorGiftAgo: StripThis<typeof fun.getLastFavorGiftAgo>;
  declare listBotFavors: StripThis<typeof fun.listBotFavors>;
  declare countBotFavors: StripThis<typeof fun.countBotFavors>;
  declare getFavorPair: StripThis<typeof fun.getFavorPair>;
  declare addFavorPair: StripThis<typeof fun.addFavorPair>;
  declare countUserFavorGifts: StripThis<typeof fun.countUserFavorGifts>;
  declare insertFavorLog: StripThis<typeof fun.insertFavorLog>;
  declare queryFavorLogs: StripThis<typeof fun.queryFavorLogs>;
  declare listFavorPairs: StripThis<typeof fun.listFavorPairs>;
  declare countFavorPairs: StripThis<typeof fun.countFavorPairs>;
  declare listFavorReceived: StripThis<typeof fun.listFavorReceived>;
  declare countFavorReceived: StripThis<typeof fun.countFavorReceived>;
  declare getFavorReceivedOf: StripThis<typeof fun.getFavorReceivedOf>;
  declare favorStats: StripThis<typeof fun.favorStats>;
  declare listAchievements: StripThis<typeof fun.listAchievements>;
  declare unlockAchievement: StripThis<typeof fun.unlockAchievement>;
  declare countRaceWins: StripThis<typeof fun.countRaceWins>;
  declare countWheelSpins: StripThis<typeof fun.countWheelSpins>;
  declare countWheelToday: StripThis<typeof fun.countWheelToday>;
  declare insertWheelLog: StripThis<typeof fun.insertWheelLog>;
  declare getRaceBetOf: StripThis<typeof fun.getRaceBetOf>;
  declare normalizeRaceBet: StripThis<typeof fun.normalizeRaceBet>;
  declare addRaceBet: StripThis<typeof fun.addRaceBet>;
  declare listRaceBets: StripThis<typeof fun.listRaceBets>;
  declare listUnsettledRaceBets: StripThis<typeof fun.listUnsettledRaceBets>;
  declare settleRaceBet: StripThis<typeof fun.settleRaceBet>;
  declare getBomb: StripThis<typeof fun.getBomb>;
  declare saveBomb: StripThis<typeof fun.saveBomb>;
  declare updateBombRange: StripThis<typeof fun.updateBombRange>;
  declare closeBomb: StripThis<typeof fun.closeBomb>;
  declare createVote: StripThis<typeof fun.createVote>;
  declare normalizeVote: StripThis<typeof fun.normalizeVote>;
  declare getVote: StripThis<typeof fun.getVote>;
  declare listVotes: StripThis<typeof fun.listVotes>;
  declare castVote: StripThis<typeof fun.castVote>;
  declare listBallots: StripThis<typeof fun.listBallots>;
  declare closeVote: StripThis<typeof fun.closeVote>;
  declare normalizePet: StripThis<typeof fun.normalizePet>;
  declare getPet: StripThis<typeof fun.getPet>;
  declare ensurePet: StripThis<typeof fun.ensurePet>;
  declare feedPet: StripThis<typeof fun.feedPet>;
  declare renamePet: StripThis<typeof fun.renamePet>;
  declare getPetFeedAgo: StripThis<typeof fun.getPetFeedAgo>;
  declare getBondBetween: StripThis<typeof fun.getBondBetween>;
  declare listBondsOf: StripThis<typeof fun.listBondsOf>;
  declare createBond: StripThis<typeof fun.createBond>;
  declare removeBond: StripThis<typeof fun.removeBond>;
  declare loveSaveFromRow: StripThis<typeof fun.loveSaveFromRow>;
  declare getLoveSave: StripThis<typeof fun.getLoveSave>;
  declare listLoveSaves: StripThis<typeof fun.listLoveSaves>;
  declare saveLoveSave: StripThis<typeof fun.saveLoveSave>;
  declare deleteLoveSave: StripThis<typeof fun.deleteLoveSave>;
  declare soupGameSelect: StripThis<typeof fun.soupGameSelect>;
  declare normalizeSoupRow: StripThis<typeof fun.normalizeSoupRow>;
  declare getSoupGame: StripThis<typeof fun.getSoupGame>;
  declare getActiveSoup: StripThis<typeof fun.getActiveSoup>;
  declare startSoupGame: StripThis<typeof fun.startSoupGame>;
  declare bumpSoupProgress: StripThis<typeof fun.bumpSoupProgress>;
  declare finishSoupGame: StripThis<typeof fun.finishSoupGame>;
  declare listRecentSoupIds: StripThis<typeof fun.listRecentSoupIds>;
  declare querySoupGames: StripThis<typeof fun.querySoupGames>;
  declare soupStats: StripThis<typeof fun.soupStats>;
  declare funOverviewStats: StripThis<typeof fun.funOverviewStats>;
  declare achievementUnlockCounts: StripThis<typeof fun.achievementUnlockCounts>;
  declare listWheelLogs: StripThis<typeof fun.listWheelLogs>;
  declare listRecentVotes: StripThis<typeof fun.listRecentVotes>;
  declare listAllPets: StripThis<typeof fun.listAllPets>;
  declare listRecentBonds: StripThis<typeof fun.listRecentBonds>;
  declare listActiveBombs: StripThis<typeof fun.listActiveBombs>;
  declare weekReportStats: StripThis<typeof fun.weekReportStats>;
  // ---- messages ----
  declare getCountdowns: StripThis<typeof messages.getCountdowns>;
  declare addCountdown: StripThis<typeof messages.addCountdown>;
  declare deleteCountdown: StripThis<typeof messages.deleteCountdown>;
  declare resetCountdowns: StripThis<typeof messages.resetCountdowns>;
  declare insertLog: StripThis<typeof messages.insertLog>;
  declare queryLogs: StripThis<typeof messages.queryLogs>;
  declare getLogs: StripThis<typeof messages.getLogs>;
  declare clearLogs: StripThis<typeof messages.clearLogs>;
  declare insertMessage: StripThis<typeof messages.insertMessage>;
  declare insertServerMessage: StripThis<typeof messages.insertServerMessage>;
  declare getMessageAttachments: StripThis<typeof messages.getMessageAttachments>;
  declare updateMessageAttachments: StripThis<typeof messages.updateMessageAttachments>;
  declare upsertMember: StripThis<typeof messages.upsertMember>;
  declare recordCommand: StripThis<typeof messages.recordCommand>;
  declare mentionNameMap: StripThis<typeof messages.mentionNameMap>;
  declare decorateMessageMentions: StripThis<typeof messages.decorateMessageMentions>;
  declare decorateEventMentions: StripThis<typeof messages.decorateEventMentions>;
  declare queryMessages: StripThis<typeof messages.queryMessages>;
  declare listMessageConversations: StripThis<typeof messages.listMessageConversations>;
  declare getMessages: StripThis<typeof messages.getMessages>;
  declare searchMessages: StripThis<typeof messages.searchMessages>;
  declare getMessageRetentionDays: StripThis<typeof messages.getMessageRetentionDays>;
  declare saveMessageRetentionDays: StripThis<typeof messages.saveMessageRetentionDays>;
  declare pruneMessageAttachments: StripThis<typeof messages.pruneMessageAttachments>;
  // ---- members ----
  declare memberSelectSql: StripThis<typeof members.memberSelectSql>;
  declare normalizeMemberRow: StripThis<typeof members.normalizeMemberRow>;
  declare getMemberNames: StripThis<typeof members.getMemberNames>;
  declare recordMemberChange: StripThis<typeof members.recordMemberChange>;
  declare recordMemberChanges: StripThis<typeof members.recordMemberChanges>;
  declare getMemberChanges: StripThis<typeof members.getMemberChanges>;
  declare markMembersKicked: StripThis<typeof members.markMembersKicked>;
  declare listGroupMemberProfiles: StripThis<typeof members.listGroupMemberProfiles>;
  declare getMembers: StripThis<typeof members.getMembers>;
  declare memberPickWhere: StripThis<typeof members.memberPickWhere>;
  declare searchMemberPicks: StripThis<typeof members.searchMemberPicks>;
  declare countMemberPicks: StripThis<typeof members.countMemberPicks>;
  declare ensureMembers: StripThis<typeof members.ensureMembers>;
  // ---- membergroups ----
  declare getLatestGroupOpenid: StripThis<typeof membergroups.getLatestGroupOpenid>;
  declare getGroups: StripThis<typeof membergroups.getGroups>;
  declare saveGroupName: StripThis<typeof membergroups.saveGroupName>;
  declare getMemberGroups: StripThis<typeof membergroups.getMemberGroups>;
  declare getMemberStatusStats: StripThis<typeof membergroups.getMemberStatusStats>;
  declare markMemberJoined: StripThis<typeof membergroups.markMemberJoined>;
  declare markMemberLeft: StripThis<typeof membergroups.markMemberLeft>;
  declare markMissingMembers: StripThis<typeof membergroups.markMissingMembers>;
  declare importQunMembers: StripThis<typeof membergroups.importQunMembers>;
  declare setGroupCode: StripThis<typeof membergroups.setGroupCode>;
  declare getMember: StripThis<typeof membergroups.getMember>;
  declare saveMemberProfile: StripThis<typeof membergroups.saveMemberProfile>;
  declare getMemberMessages: StripThis<typeof membergroups.getMemberMessages>;
  declare getMemberDetail: StripThis<typeof membergroups.getMemberDetail>;
  // ---- settings ----
  declare getCommandUsage: StripThis<typeof settings.getCommandUsage>;
  declare getMcQuota: StripThis<typeof settings.getMcQuota>;
  declare getMcQuotas: StripThis<typeof settings.getMcQuotas>;
  declare setMcQuota: StripThis<typeof settings.setMcQuota>;
  declare getMcBindings: StripThis<typeof settings.getMcBindings>;
  declare getMcBindingByPlayer: StripThis<typeof settings.getMcBindingByPlayer>;
  declare addMcBinding: StripThis<typeof settings.addMcBinding>;
  declare removeMcBinding: StripThis<typeof settings.removeMcBinding>;
  declare removeMcBindingById: StripThis<typeof settings.removeMcBindingById>;
  declare updateMcBindingUuid: StripThis<typeof settings.updateMcBindingUuid>;
  declare recordMcPlayer: StripThis<typeof settings.recordMcPlayer>;
  declare bindMcPlayerOwner: StripThis<typeof settings.bindMcPlayerOwner>;
  declare getMcPlayers: StripThis<typeof settings.getMcPlayers>;
  declare getGroupConfig: StripThis<typeof settings.getGroupConfig>;
  declare setGroupConfig: StripThis<typeof settings.setGroupConfig>;
  declare getSendTargets: StripThis<typeof settings.getSendTargets>;
  declare saveSendTarget: StripThis<typeof settings.saveSendTarget>;
  declare deleteSendTarget: StripThis<typeof settings.deleteSendTarget>;
  declare touchSendTarget: StripThis<typeof settings.touchSendTarget>;
  declare insertEvent: StripThis<typeof settings.insertEvent>;
  declare queryEvents: StripThis<typeof settings.queryEvents>;
  declare getEvents: StripThis<typeof settings.getEvents>;
  declare customCommandSelect: StripThis<typeof settings.customCommandSelect>;
  declare toCustomCommand: StripThis<typeof settings.toCustomCommand>;
  declare getCustomCommands: StripThis<typeof settings.getCustomCommands>;
  declare getCustomCommandList: StripThis<typeof settings.getCustomCommandList>;
  declare addCustomCommand: StripThis<typeof settings.addCustomCommand>;
  declare updateCustomCommand: StripThis<typeof settings.updateCustomCommand>;
  declare setCustomCommandEnabled: StripThis<typeof settings.setCustomCommandEnabled>;
  declare hitCustomCommand: StripThis<typeof settings.hitCustomCommand>;
  declare deleteCustomCommand: StripThis<typeof settings.deleteCustomCommand>;
  declare getAiHistory: StripThis<typeof settings.getAiHistory>;
  declare setAiHistory: StripThis<typeof settings.setAiHistory>;
  declare clearAiHistory: StripThis<typeof settings.clearAiHistory>;
  declare insertAiLog: StripThis<typeof settings.insertAiLog>;
  declare queryAiLogs: StripThis<typeof settings.queryAiLogs>;
  declare getAiLogs: StripThis<typeof settings.getAiLogs>;
  declare clearAiLogs: StripThis<typeof settings.clearAiLogs>;
  // ---- moderation ----
  declare getModSetting: StripThis<typeof moderation.getModSetting>;
  declare setModSetting: StripThis<typeof moderation.setModSetting>;
  declare insertViolation: StripThis<typeof moderation.insertViolation>;
  declare getViolations: StripThis<typeof moderation.getViolations>;
  declare insertMute: StripThis<typeof moderation.insertMute>;
  declare getActiveMutes: StripThis<typeof moderation.getActiveMutes>;
  declare getActiveMuteOf: StripThis<typeof moderation.getActiveMuteOf>;
  declare revokeMutes: StripThis<typeof moderation.revokeMutes>;
  declare getMuteHistory: StripThis<typeof moderation.getMuteHistory>;
  declare getMemberGroup: StripThis<typeof moderation.getMemberGroup>;
  declare findMembersByName: StripThis<typeof moderation.findMembersByName>;
  // ---- schedule ----
  declare mapSchedule: StripThis<typeof schedule.mapSchedule>;
  declare getSchedules: StripThis<typeof schedule.getSchedules>;
  declare getDueSchedules: StripThis<typeof schedule.getDueSchedules>;
  declare addSchedule: StripThis<typeof schedule.addSchedule>;
  declare updateScheduleRun: StripThis<typeof schedule.updateScheduleRun>;
  declare updateScheduleContent: StripThis<typeof schedule.updateScheduleContent>;
  declare setScheduleEnabled: StripThis<typeof schedule.setScheduleEnabled>;
  declare deleteSchedule: StripThis<typeof schedule.deleteSchedule>;
  declare scheduleWhere: StripThis<typeof schedule.scheduleWhere>;
  declare scheduleCols: StripThis<typeof schedule.scheduleCols>;
  declare listSchedules: StripThis<typeof schedule.listSchedules>;
  declare countSchedules: StripThis<typeof schedule.countSchedules>;
  declare getSchedule: StripThis<typeof schedule.getSchedule>;
  declare updateSchedule: StripThis<typeof schedule.updateSchedule>;
  declare scheduleOverview: StripThis<typeof schedule.scheduleOverview>;
  // ---- activity ----
  declare activityCols: StripThis<typeof activity.activityCols>;
  declare createActivity: StripThis<typeof activity.createActivity>;
  declare getActivity: StripThis<typeof activity.getActivity>;
  declare getGroupActivity: StripThis<typeof activity.getGroupActivity>;
  declare listActivities: StripThis<typeof activity.listActivities>;
  declare getLatestActivity: StripThis<typeof activity.getLatestActivity>;
  declare updateActivity: StripThis<typeof activity.updateActivity>;
  declare bumpActivityNotify: StripThis<typeof activity.bumpActivityNotify>;
  declare deleteActivity: StripThis<typeof activity.deleteActivity>;
  declare listAllActivities: StripThis<typeof activity.listAllActivities>;
  declare countAllActivities: StripThis<typeof activity.countAllActivities>;
  declare activityOverview: StripThis<typeof activity.activityOverview>;
  declare templateCols: StripThis<typeof activity.templateCols>;
  declare saveActivityTemplate: StripThis<typeof activity.saveActivityTemplate>;
  declare listActivityTemplates: StripThis<typeof activity.listActivityTemplates>;
  declare getActivityTemplate: StripThis<typeof activity.getActivityTemplate>;
  declare deleteActivityTemplate: StripThis<typeof activity.deleteActivityTemplate>;
  declare bumpActivityTemplateUse: StripThis<typeof activity.bumpActivityTemplateUse>;
  declare tickActivities: StripThis<typeof activity.tickActivities>;
  declare getActivitySignup: StripThis<typeof activity.getActivitySignup>;
  declare listActivitySignups: StripThis<typeof activity.listActivitySignups>;
  declare countActivitySignups: StripThis<typeof activity.countActivitySignups>;
  declare signupActivity: StripThis<typeof activity.signupActivity>;
  declare cancelActivitySignup: StripThis<typeof activity.cancelActivitySignup>;
  declare setActivitySignupStatus: StripThis<typeof activity.setActivitySignupStatus>;
  declare activityStats: StripThis<typeof activity.activityStats>;
  declare listActivityStats: StripThis<typeof activity.listActivityStats>;
  declare getGameData: StripThis<typeof activity.getGameData>;
  declare setGameData: StripThis<typeof activity.setGameData>;
  declare insertGachaLog: StripThis<typeof activity.insertGachaLog>;
  declare getGachaLogs: StripThis<typeof activity.getGachaLogs>;
  declare getGachaStats: StripThis<typeof activity.getGachaStats>;
  declare getGachaMemberStats: StripThis<typeof activity.getGachaMemberStats>;
  declare getFeeds: StripThis<typeof activity.getFeeds>;
  declare addFeed: StripThis<typeof activity.addFeed>;
  declare updateFeedGuid: StripThis<typeof activity.updateFeedGuid>;
  declare deleteFeed: StripThis<typeof activity.deleteFeed>;
  // ---- greeting ----
  declare getSetting: StripThis<typeof greeting.getSetting>;
  declare saveSetting: StripThis<typeof greeting.saveSetting>;
  declare greetingColumns: StripThis<typeof greeting.greetingColumns>;
  declare addGreetingImage: StripThis<typeof greeting.addGreetingImage>;
  declare addGreetingImages: StripThis<typeof greeting.addGreetingImages>;
  declare getGreetingImageByPath: StripThis<typeof greeting.getGreetingImageByPath>;
  declare getGreetingImageById: StripThis<typeof greeting.getGreetingImageById>;
  declare listHistoryImageAttachments: StripThis<typeof greeting.listHistoryImageAttachments>;
  declare updateGreetingImageFile: StripThis<typeof greeting.updateGreetingImageFile>;
  declare listGreetingImages: StripThis<typeof greeting.listGreetingImages>;
  declare countGreetingImages: StripThis<typeof greeting.countGreetingImages>;
  declare greetingMediaSummary: StripThis<typeof greeting.greetingMediaSummary>;
  declare getMediaRetention: StripThis<typeof greeting.getMediaRetention>;
  declare saveMediaRetention: StripThis<typeof greeting.saveMediaRetention>;
  declare pruneMediaLinks: StripThis<typeof greeting.pruneMediaLinks>;
  declare getGreetingImageByName: StripThis<typeof greeting.getGreetingImageByName>;
  declare getGalleryAutoPrune: StripThis<typeof greeting.getGalleryAutoPrune>;
  declare saveGalleryAutoPrune: StripThis<typeof greeting.saveGalleryAutoPrune>;
  declare deleteGreetingImage: StripThis<typeof greeting.deleteGreetingImage>;
  declare setGreetingImageEnabled: StripThis<typeof greeting.setGreetingImageEnabled>;
  declare setGreetingImageKind: StripThis<typeof greeting.setGreetingImageKind>;
  declare resetGreetingUsage: StripThis<typeof greeting.resetGreetingUsage>;
  declare pickGreetingImage: StripThis<typeof greeting.pickGreetingImage>;
  declare greetingImageStats: StripThis<typeof greeting.greetingImageStats>;
  // ---- guild ----
  declare guildColumns: StripThis<typeof guild.guildColumns>;
  declare normalizeGuild: StripThis<typeof guild.normalizeGuild>;
  declare normalizeGuildMember: StripThis<typeof guild.normalizeGuildMember>;
  declare getGuildByName: StripThis<typeof guild.getGuildByName>;
  declare getGuildById: StripThis<typeof guild.getGuildById>;
  declare getGuildOfMember: StripThis<typeof guild.getGuildOfMember>;
  declare getGuildMember: StripThis<typeof guild.getGuildMember>;
  declare createGuild: StripThis<typeof guild.createGuild>;
  declare addGuildMember: StripThis<typeof guild.addGuildMember>;
  declare removeGuildMember: StripThis<typeof guild.removeGuildMember>;
  declare listGuildMembers: StripThis<typeof guild.listGuildMembers>;
  declare listGuilds: StripThis<typeof guild.listGuilds>;
  declare countGuilds: StripThis<typeof guild.countGuilds>;
  declare updateGuildSettings: StripThis<typeof guild.updateGuildSettings>;
  declare renameGuild: StripThis<typeof guild.renameGuild>;
  declare transferGuild: StripThis<typeof guild.transferGuild>;
  declare setGuildRole: StripThis<typeof guild.setGuildRole>;
  declare countGuildVices: StripThis<typeof guild.countGuildVices>;
  declare deleteGuild: StripThis<typeof guild.deleteGuild>;
  declare addGuildAnnouncement: StripThis<typeof guild.addGuildAnnouncement>;
  declare listGuildAnnouncements: StripThis<typeof guild.listGuildAnnouncements>;
  declare countGuildAnnouncements: StripThis<typeof guild.countGuildAnnouncements>;
  declare warColumns: StripThis<typeof guild.warColumns>;
  // ---- guildwar ----
  declare warFrom: StripThis<typeof guildwar.warFrom>;
  declare normalizeGuildWar: StripThis<typeof guildwar.normalizeGuildWar>;
  declare normalizeSeason: StripThis<typeof guildwar.normalizeSeason>;
  declare getActiveGuildSeason: StripThis<typeof guildwar.getActiveGuildSeason>;
  declare ensureGuildSeason: StripThis<typeof guildwar.ensureGuildSeason>;
  declare startGuildSeason: StripThis<typeof guildwar.startGuildSeason>;
  declare listGuildSeasons: StripThis<typeof guildwar.listGuildSeasons>;
  declare getGuildWar: StripThis<typeof guildwar.getGuildWar>;
  declare getActiveGuildWar: StripThis<typeof guildwar.getActiveGuildWar>;
  declare openGuildWar: StripThis<typeof guildwar.openGuildWar>;
  declare addGuildWarEvent: StripThis<typeof guildwar.addGuildWarEvent>;
  declare signupGuildWar: StripThis<typeof guildwar.signupGuildWar>;
  declare cancelGuildWarSignup: StripThis<typeof guildwar.cancelGuildWarSignup>;
  declare setGuildWarLane: StripThis<typeof guildwar.setGuildWarLane>;
  declare getGuildWarPlayer: StripThis<typeof guildwar.getGuildWarPlayer>;
  declare listGuildWarPlayers: StripThis<typeof guildwar.listGuildWarPlayers>;
  declare normalizeWarPlayer: StripThis<typeof guildwar.normalizeWarPlayer>;
  declare getGuildWarLaneScores: StripThis<typeof guildwar.getGuildWarLaneScores>;
  declare getGuildWarFlags: StripThis<typeof guildwar.getGuildWarFlags>;
  declare countGuildWarEvents: StripThis<typeof guildwar.countGuildWarEvents>;
  declare listGuildWarEvents: StripThis<typeof guildwar.listGuildWarEvents>;
  declare listGuildWarHistory: StripThis<typeof guildwar.listGuildWarHistory>;
  declare getGuildWarStats: StripThis<typeof guildwar.getGuildWarStats>;
  declare listGuildWarStats: StripThis<typeof guildwar.listGuildWarStats>;
  declare getGuildWarRank: StripThis<typeof guildwar.getGuildWarRank>;
  declare countGuildWars: StripThis<typeof guildwar.countGuildWars>;
  declare countLiveGuildWars: StripThis<typeof guildwar.countLiveGuildWars>;
  declare refreshGuildWarPower: StripThis<typeof guildwar.refreshGuildWarPower>;
  declare addGuildWarScore: StripThis<typeof guildwar.addGuildWarScore>;
  declare refreshGuildWarScore: StripThis<typeof guildwar.refreshGuildWarScore>;
  declare captureGuildWarFlags: StripThis<typeof guildwar.captureGuildWarFlags>;
  declare refreshGuildWarFlagCounts: StripThis<typeof guildwar.refreshGuildWarFlagCounts>;
  declare settleGuildWar: StripThis<typeof guildwar.settleGuildWar>;
  declare applyGuildWarStats: StripThis<typeof guildwar.applyGuildWarStats>;
  declare rewardGuildWar: StripThis<typeof guildwar.rewardGuildWar>;
  declare tickGuildWars: StripThis<typeof guildwar.tickGuildWars>;
  declare countWarStarters: StripThis<typeof guildwar.countWarStarters>;
  declare startGuildWarLive: StripThis<typeof guildwar.startGuildWarLive>;
  declare startGuildWarMatch: StripThis<typeof guildwar.startGuildWarMatch>;
  declare cancelGuildWar: StripThis<typeof guildwar.cancelGuildWar>;
  declare forceMatchGuildWars: StripThis<typeof guildwar.forceMatchGuildWars>;
  declare challengeGuildWar: StripThis<typeof guildwar.challengeGuildWar>;
  declare rejectGuildWarChallenge: StripThis<typeof guildwar.rejectGuildWarChallenge>;
  declare addGuildWarChatScores: StripThis<typeof guildwar.addGuildWarChatScores>;
  declare addGuildWarDonation: StripThis<typeof guildwar.addGuildWarDonation>;
  declare getGuildWarDaily: StripThis<typeof guildwar.getGuildWarDaily>;
  declare claimGuildWarMission: StripThis<typeof guildwar.claimGuildWarMission>;
  // ---- guildreq ----
  declare addGuildRequest: StripThis<typeof guildreq.addGuildRequest>;
  declare listGuildRequests: StripThis<typeof guildreq.listGuildRequests>;
  declare countGuildRequests: StripThis<typeof guildreq.countGuildRequests>;
  declare removeGuildRequest: StripThis<typeof guildreq.removeGuildRequest>;
  declare addGuildDonation: StripThis<typeof guildreq.addGuildDonation>;
  declare addGuildChatPoints: StripThis<typeof guildreq.addGuildChatPoints>;
  declare getGuildPlayerNames: StripThis<typeof guildreq.getGuildPlayerNames>;

  // ---------- 统计与关闭 ----------
  async counts(): Promise<Record<string, number>> {
    const names = ['checkins', 'countdowns', 'logs', 'messages', 'members', 'member_names', 'member_groups', 'groups', 'command_usage', 'mc_bindings', 'mc_players', 'mc_quota', 'group_config', 'send_targets', 'events', 'custom_commands', 'ai_sessions', 'ai_logs', 'mod_settings', 'mod_violations', 'mutes', 'schedules', 'activities', 'activity_signups', 'activity_templates', 'greeting_images', 'game_stats', 'feeds', 'member_profiles', 'gacha_logs', 'guilds', 'guild_members', 'guild_requests', 'guild_announcements', 'guild_wars', 'settings', 'meta', 'favor_bot', 'favor_pairs', 'favor_logs', 'achievements', 'race_bets', 'wheel_logs', 'bombs', 'votes', 'vote_ballots', 'pets', 'bonds', 'love_saves', 'soup_games'];
    const output: Record<string, number> = {};
    for (const name of names) {
      const rows = await this.q<RowDataPacket[]>(`SELECT COUNT(*) AS \`n\` FROM ${this.t(name)}`);
      output[name] = Number(rows[0]?.n ?? 0);
    }
    return output;
  }

  async close(): Promise<void> {
    await this.pool.end();
  }
}

Object.assign(Database.prototype,
  schema,
  fun,
  messages,
  members,
  membergroups,
  settings,
  moderation,
  schedule,
  activity,
  greeting,
  guild,
  guildwar,
  guildreq,
);

export type BotDatabase = Database | NullDatabase;
