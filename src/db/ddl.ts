import type { Database } from '../db';

/** 建表 DDL：新库一次建齐；老库补列与索引由 init.ts 对齐。 */
export function tableStatements(this: Database): string[] {
  return [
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
      KEY \`idx_messages_scene\` (\`scene\`, \`received_at\`),
      KEY \`idx_messages_event\` (\`event_type\`, \`received_at\`)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

    `CREATE TABLE IF NOT EXISTS ${this.t('members')} (
      \`openid\` VARCHAR(255) NOT NULL,
      \`qq_uin\` VARCHAR(20) NOT NULL DEFAULT '',
      \`name\` VARCHAR(255) NOT NULL DEFAULT '',
      \`scene\` VARCHAR(10) NOT NULL DEFAULT '',
      \`group_name\` VARCHAR(255) NOT NULL DEFAULT '',
      \`c2c_name\` VARCHAR(255) NOT NULL DEFAULT '',
      \`last_group_openid\` VARCHAR(255) NOT NULL DEFAULT '',
      \`avatar\` VARCHAR(1000) NOT NULL DEFAULT '',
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
      \`signup_options\` TEXT NULL,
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
      \`signup_options\` TEXT NULL,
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
      \`options\` VARCHAR(500) NOT NULL DEFAULT '',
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

    // 「MC工具与资源 · 资源导航」：资源站点小卡片（标题 / 链接 / 简介 / 分类 / 标签 / 图标 / 开源 / 排序 / 启用）
    `CREATE TABLE IF NOT EXISTS ${this.t('mc_resources')} (
      \`id\` INT NOT NULL AUTO_INCREMENT,
      \`title\` VARCHAR(120) NOT NULL,
      \`url\` VARCHAR(500) NOT NULL,
      \`description\` VARCHAR(600) NOT NULL DEFAULT '',
      \`category\` VARCHAR(40) NOT NULL DEFAULT '',
      \`tags\` VARCHAR(200) NOT NULL DEFAULT '',
      \`icon\` VARCHAR(120) NOT NULL DEFAULT '',
      \`oss\` TINYINT(1) NOT NULL DEFAULT 0,
      \`sort\` INT NOT NULL DEFAULT 0,
      \`enabled\` TINYINT(1) NOT NULL DEFAULT 1,
      \`created_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
      \`updated_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
      PRIMARY KEY (\`id\`),
      KEY \`idx_mcres_category\` (\`category\`),
      KEY \`idx_mcres_sort\` (\`sort\`)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

    // 「服务器 · 兑换南瓜币」：群内积分按 1:N 兑换游戏南瓜币的流水记录
    `CREATE TABLE IF NOT EXISTS ${this.t('pumpkin_exchanges')} (
      \`id\` BIGINT NOT NULL AUTO_INCREMENT,
      \`key\` VARCHAR(255) NOT NULL,
      \`name\` VARCHAR(255) NOT NULL DEFAULT '',
      \`player_name\` VARCHAR(64) NOT NULL DEFAULT '',
      \`server_id\` VARCHAR(64) NOT NULL DEFAULT '',
      \`points\` INT NOT NULL DEFAULT 0,
      \`coins\` INT NOT NULL DEFAULT 0,
      \`rate\` DECIMAL(10,2) NOT NULL DEFAULT 2.00,
      \`mode\` VARCHAR(16) NOT NULL DEFAULT 'manual',
      \`status\` VARCHAR(16) NOT NULL DEFAULT 'success',
      \`detail\` VARCHAR(1000) NOT NULL DEFAULT '',
      \`created_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
      PRIMARY KEY (\`id\`),
      KEY \`idx_pumpkin_created\` (\`created_at\`),
      KEY \`idx_pumpkin_key\` (\`key\`)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
  ];
}
