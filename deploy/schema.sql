-- QQBot 数据库结构（MySQL 8.0+ / MariaDB 10.5+）
-- 用法：
--   CREATE DATABASE IF NOT EXISTS `qqbot` DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
--   mysql -u qqbot -p qqbot < schema.sql
-- 程序启动时也会自动建表，这个文件用于手动初始化 / 迁移到新库 / 核对结构。

SET NAMES utf8mb4;

CREATE TABLE IF NOT EXISTS `bot_checkins` (
  `key` VARCHAR(255) NOT NULL,
  `name` VARCHAR(255) NOT NULL DEFAULT '',
  `last_date` DATE DEFAULT NULL,
  `streak` INT NOT NULL DEFAULT 0,
  `total` INT NOT NULL DEFAULT 0,
  `points` INT NOT NULL DEFAULT 0,
  `spent_points` INT NOT NULL DEFAULT 0,
  `fish_points` INT NOT NULL DEFAULT 0,
  `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`key`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `bot_countdowns` (
  `id` VARCHAR(32) NOT NULL,
  `name` VARCHAR(255) NOT NULL,
  `target_date` DATE NOT NULL,
  `owner_openid` VARCHAR(255) NOT NULL DEFAULT '',
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `bot_logs` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,
  `time` DATETIME(3) NOT NULL,
  `level` VARCHAR(10) NOT NULL,
  `scope` VARCHAR(100) NOT NULL DEFAULT '',
  `message` TEXT NOT NULL,
  `fields_json` TEXT DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_logs_time` (`time`),
  KEY `idx_logs_level` (`level`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `bot_messages` (
  `id` VARCHAR(255) NOT NULL,
  `scene` VARCHAR(10) NOT NULL,
  `event_type` VARCHAR(64) NOT NULL DEFAULT '',
  `group_openid` VARCHAR(255) NOT NULL DEFAULT '',
  `user_openid` VARCHAR(255) NOT NULL DEFAULT '',
  `author_name` VARCHAR(255) NOT NULL DEFAULT '',
  `content` TEXT NOT NULL,
  -- 附件 JSON（图片 / 视频 / 语音 / 文件的官方链接）：官方事件的 attachments 字段
  `attachments` MEDIUMTEXT NULL,
  -- 结构化卡片（小程序 / 分享卡片）JSON：官方事件的 ark_data 字段
  `ark_data` MEDIUMTEXT NULL,
  `event_time` VARCHAR(64) NOT NULL DEFAULT '',
  `received_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  KEY `idx_messages_received` (`received_at`),
  KEY `idx_messages_user` (`user_openid`),
  KEY `idx_messages_group` (`group_openid`, `received_at`),
  KEY `idx_messages_scene` (`scene`, `received_at`),
  KEY `idx_messages_event` (`event_type`, `received_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `bot_members` (
  `openid` VARCHAR(255) NOT NULL,
  -- QQ 号：只有「从 Q群 导入」（qun.qq.com）才有，空串表示还没对上
  `qq_uin` VARCHAR(20) NOT NULL DEFAULT '',
  `name` VARCHAR(255) NOT NULL DEFAULT '',
  `scene` VARCHAR(10) NOT NULL DEFAULT '',
  -- 群名片与 QQ 名字分列存：群里取前者、私聊取后者，互不覆盖
  `group_name` VARCHAR(255) NOT NULL DEFAULT '',
  `c2c_name` VARCHAR(255) NOT NULL DEFAULT '',
  `last_group_openid` VARCHAR(255) NOT NULL DEFAULT '',
  `message_count` INT NOT NULL DEFAULT 0,
  `first_seen` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `last_seen` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`openid`),
  KEY `idx_member_uin` (`qq_uin`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `bot_member_groups` (
  `openid` VARCHAR(255) NOT NULL,
  `group_openid` VARCHAR(255) NOT NULL,
  `message_count` INT NOT NULL DEFAULT 0,
  `in_group` TINYINT(1) NOT NULL DEFAULT 1,
  `left_at` DATETIME(3) DEFAULT NULL,
  -- 「从 Q群 导入」补的：QQ 号、入群时间、群内最后发言、群身份（0 成员 / 1 管理员 / 2 群主）
  `qq_uin` VARCHAR(20) NOT NULL DEFAULT '',
  `join_at` DATETIME(3) DEFAULT NULL,
  `last_speak_at` DATETIME(3) DEFAULT NULL,
  `qun_role` TINYINT NOT NULL DEFAULT 0,
  `qun_synced_at` DATETIME(3) DEFAULT NULL,
  -- 本群的群名片：同一个人在不同群的群名片不一样，按群单独记
  `group_card` VARCHAR(255) NOT NULL DEFAULT '',
  -- 离开方式：'' 还在群 / 'left' 自己退的（或同步发现不在）/ 'kicked' 被后台踢出
  `leave_kind` VARCHAR(16) NOT NULL DEFAULT '',
  `kicked_by` VARCHAR(255) NOT NULL DEFAULT '',
  `kicked_at` DATETIME(3) DEFAULT NULL,
  `first_seen` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `last_seen` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`openid`, `group_openid`),
  KEY `idx_member_groups_group` (`group_openid`, `last_seen`),
  KEY `idx_member_groups_uin` (`qq_uin`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `bot_groups` (
  `group_openid` VARCHAR(255) NOT NULL,
  `name` VARCHAR(255) NOT NULL DEFAULT '',
  -- 群号（qun.qq.com 地址里 #gid= 那串），导入成员时用
  `group_code` VARCHAR(20) NOT NULL DEFAULT '',
  `last_seen` DATETIME(3) DEFAULT NULL,
  `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`group_openid`),
  KEY `idx_group_code` (`group_code`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `bot_command_usage` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,
  `command` VARCHAR(64) NOT NULL,
  `user_openid` VARCHAR(255) NOT NULL DEFAULT '',
  `scene` VARCHAR(10) NOT NULL DEFAULT '',
  `used_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  KEY `idx_usage_command` (`command`),
  KEY `idx_usage_time` (`used_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `bot_mc_bindings` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,
  `qq_openid` VARCHAR(255) NOT NULL,
  `platform` VARCHAR(10) NOT NULL,
  `player_name` VARCHAR(64) NOT NULL,
  `uuid` VARCHAR(64) NOT NULL DEFAULT '',
  `bound_by` VARCHAR(255) NOT NULL DEFAULT '',
  `note` VARCHAR(255) NOT NULL DEFAULT '',
  `bound_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_mc_binding` (`qq_openid`, `platform`, `player_name`),
  UNIQUE KEY `uq_mc_player` (`platform`, `player_name`),
  KEY `idx_mc_qq` (`qq_openid`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `bot_mc_players` (
  `platform` VARCHAR(10) NOT NULL,
  `player_name` VARCHAR(64) NOT NULL,
  `uuid` VARCHAR(64) NOT NULL DEFAULT '',
  `last_ip` VARCHAR(64) NOT NULL DEFAULT '',
  `last_server` VARCHAR(64) NOT NULL DEFAULT '',
  `qq_openid` VARCHAR(255) NOT NULL DEFAULT '',
  `login_count` INT NOT NULL DEFAULT 0,
  `first_seen` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `last_seen` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`platform`, `player_name`),
  KEY `idx_mc_players_qq` (`qq_openid`),
  KEY `idx_mc_players_seen` (`last_seen`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `bot_mc_quota` (
  `qq_openid` VARCHAR(255) NOT NULL,
  `java_limit` INT NOT NULL DEFAULT 1,
  `bedrock_limit` INT NOT NULL DEFAULT 1,
  `note` VARCHAR(255) NOT NULL DEFAULT '',
  `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`qq_openid`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `bot_group_config` (
  `group_openid` VARCHAR(255) NOT NULL,
  `welcome_enabled` TINYINT(1) NOT NULL DEFAULT 1,
  `welcome_text` VARCHAR(500) NOT NULL DEFAULT '',
  `note` VARCHAR(255) NOT NULL DEFAULT '',
  `chat_enabled` TINYINT(1) DEFAULT NULL,
  `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`group_openid`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `bot_send_targets` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,
  `scene` VARCHAR(10) NOT NULL,
  `openid` VARCHAR(255) NOT NULL,
  `label` VARCHAR(100) NOT NULL DEFAULT '',
  `use_count` INT NOT NULL DEFAULT 0,
  `last_used_at` DATETIME(3) DEFAULT NULL,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_send_target` (`scene`, `openid`),
  KEY `idx_send_target_scene` (`scene`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- v2.0 新增：事件审计 / 社区功能

CREATE TABLE IF NOT EXISTS `bot_events` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,
  `event_type` VARCHAR(64) NOT NULL,
  `scene` VARCHAR(10) NOT NULL DEFAULT '',
  `group_openid` VARCHAR(255) NOT NULL DEFAULT '',
  `user_openid` VARCHAR(255) NOT NULL DEFAULT '',
  `summary` VARCHAR(500) NOT NULL DEFAULT '',
  `raw_json` TEXT DEFAULT NULL,
  `received_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  KEY `idx_events_type` (`event_type`),
  KEY `idx_events_received` (`received_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 自定义命令：群里发 /名字 回网页配好的内容；名字全局唯一，不抢已有命令
CREATE TABLE IF NOT EXISTS `bot_custom_commands` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,
  `name` VARCHAR(64) NOT NULL,
  `aliases` VARCHAR(1000) NOT NULL DEFAULT '',
  `reply` TEXT NOT NULL,
  `scope` VARCHAR(10) NOT NULL DEFAULT 'all',
  `group_openid` VARCHAR(255) NOT NULL DEFAULT '',
  `enabled` TINYINT(1) NOT NULL DEFAULT 1,
  `hit_count` INT NOT NULL DEFAULT 0,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_cc_name` (`name`),
  KEY `idx_cc_scope` (`scope`, `group_openid`, `enabled`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `bot_ai_sessions` (
  `user_openid` VARCHAR(255) NOT NULL,
  `history_json` TEXT NOT NULL,
  `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`user_openid`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- AI 问答流水：每次真正调用大模型都留一条（成功与失败都记），网页「AI 对话」页读取
CREATE TABLE IF NOT EXISTS `bot_ai_logs` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,
  `scene` VARCHAR(10) NOT NULL DEFAULT '',
  `group_openid` VARCHAR(255) NOT NULL DEFAULT '',
  `user_openid` VARCHAR(255) NOT NULL DEFAULT '',
  `user_name` VARCHAR(255) NOT NULL DEFAULT '',
  `source` VARCHAR(16) NOT NULL DEFAULT '',
  `model` VARCHAR(100) NOT NULL DEFAULT '',
  `question` TEXT NOT NULL,
  `answer` TEXT NOT NULL,
  `ok` TINYINT(1) NOT NULL DEFAULT 1,
  `error` VARCHAR(255) NOT NULL DEFAULT '',
  `latency_ms` INT NOT NULL DEFAULT 0,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  KEY `idx_ai_logs_time` (`created_at`),
  KEY `idx_ai_logs_user` (`user_openid`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `bot_mod_settings` (
  `group_openid` VARCHAR(255) NOT NULL,
  `enabled` TINYINT(1) NOT NULL DEFAULT 1,
  `rate_limit` INT NOT NULL DEFAULT 20,
  `repeat_limit` INT NOT NULL DEFAULT 5,
  `action` VARCHAR(16) NOT NULL DEFAULT 'warn',
  `mute_seconds` INT NOT NULL DEFAULT 60,
  `blacklist_json` TEXT NOT NULL,
  `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`group_openid`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `bot_mod_violations` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,
  `group_openid` VARCHAR(255) NOT NULL DEFAULT '',
  `user_openid` VARCHAR(255) NOT NULL DEFAULT '',
  `reason` VARCHAR(255) NOT NULL DEFAULT '',
  `action` VARCHAR(32) NOT NULL DEFAULT '',
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  KEY `idx_violation_group` (`group_openid`, `id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `bot_mutes` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,
  `group_openid` VARCHAR(255) NOT NULL DEFAULT '',
  `member_openid` VARCHAR(255) NOT NULL DEFAULT '',
  `member_name` VARCHAR(100) NOT NULL DEFAULT '',
  `action` VARCHAR(16) NOT NULL DEFAULT 'mute',
  `seconds` INT NOT NULL DEFAULT 0,
  `reason` VARCHAR(255) NOT NULL DEFAULT '',
  `operator_openid` VARCHAR(255) NOT NULL DEFAULT '',
  `operator_name` VARCHAR(100) NOT NULL DEFAULT '',
  `expire_at` DATETIME(3) DEFAULT NULL,
  `revoked` TINYINT(1) NOT NULL DEFAULT 0,
  -- 预留：自动续期（官方单次禁言上限 30 天，当前不做续期，仅保持与线上库结构一致）
  `auto_renew` TINYINT(1) NOT NULL DEFAULT 0,
  `renew_until` DATETIME(3) DEFAULT NULL,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  KEY `idx_mutes_member` (`group_openid`, `member_openid`, `id`),
  KEY `idx_mutes_created` (`created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `bot_schedules` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,
  `scene` VARCHAR(10) NOT NULL,
  `openid` VARCHAR(255) NOT NULL,
  `kind` VARCHAR(10) NOT NULL,
  `spec` VARCHAR(255) NOT NULL,
  `content` TEXT NOT NULL,
  `enabled` TINYINT(1) NOT NULL DEFAULT 1,
  `next_run` DATETIME(3) DEFAULT NULL,
  `last_run` DATETIME(3) DEFAULT NULL,
  `created_by` VARCHAR(255) NOT NULL DEFAULT '',
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  KEY `idx_schedule_due` (`enabled`, `next_run`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `bot_game_stats` (
  `user_openid` VARCHAR(255) NOT NULL,
  `data_json` TEXT NOT NULL,
  `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`user_openid`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `bot_feeds` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,
  `scene` VARCHAR(10) NOT NULL,
  `openid` VARCHAR(255) NOT NULL,
  `url` VARCHAR(1000) NOT NULL,
  `keyword` VARCHAR(255) NOT NULL DEFAULT '',
  `last_guid` VARCHAR(500) NOT NULL DEFAULT '',
  `enabled` TINYINT(1) NOT NULL DEFAULT 1,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  KEY `idx_feed_enabled` (`enabled`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `bot_member_profiles` (
  `openid` VARCHAR(255) NOT NULL,
  `scene` VARCHAR(10) NOT NULL DEFAULT '',
  `note` VARCHAR(500) NOT NULL DEFAULT '',
  `tags_json` VARCHAR(1000) NOT NULL DEFAULT '[]',
  `favorite` TINYINT(1) NOT NULL DEFAULT 0,
  `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`openid`, `scene`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `bot_gacha_logs` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,
  `user_openid` VARCHAR(255) NOT NULL,
  `name` VARCHAR(100) NOT NULL DEFAULT '',
  `scene` VARCHAR(10) NOT NULL DEFAULT '',
  `group_openid` VARCHAR(255) NOT NULL DEFAULT '',
  `card_id` VARCHAR(64) NOT NULL,
  `card_name` VARCHAR(100) NOT NULL,
  `rarity` VARCHAR(4) NOT NULL,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  KEY `idx_gacha_user` (`user_openid`, `id`),
  KEY `idx_gacha_rarity` (`rarity`, `id`),
  KEY `idx_gacha_created` (`created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 群友名称变更留痕（同一场景内名字真变了才记一行；群名片与 QQ 名字分开比）
CREATE TABLE IF NOT EXISTS `bot_member_names` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,
  `openid` VARCHAR(255) NOT NULL,
  `scene` VARCHAR(10) NOT NULL DEFAULT '',
  `old_name` VARCHAR(255) NOT NULL DEFAULT '',
  `new_name` VARCHAR(255) NOT NULL DEFAULT '',
  `changed_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  KEY `idx_names_openid` (`openid`, `id`),
  KEY `idx_names_time` (`changed_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 群友资料变更流水（每个字段一条：群名片 / QQ号 / 入群时间 / 最后发言 / 群身份 / 群状态）
CREATE TABLE IF NOT EXISTS `bot_member_changes` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,
  `openid` VARCHAR(255) NOT NULL,
  `group_openid` VARCHAR(255) NOT NULL DEFAULT '',
  `field` VARCHAR(32) NOT NULL DEFAULT '',
  `old_value` VARCHAR(500) NOT NULL DEFAULT '',
  `new_value` VARCHAR(500) NOT NULL DEFAULT '',
  `source` VARCHAR(24) NOT NULL DEFAULT '',
  `changed_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  KEY `idx_member_changes_openid` (`openid`, `id`),
  KEY `idx_member_changes_field` (`field`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 网页后台可改的运行参数（JSON，键如 runtime = 闲聊/小游戏参数）
CREATE TABLE IF NOT EXISTS `bot_settings` (
  `k` VARCHAR(64) NOT NULL,
  `v` TEXT NOT NULL,
  `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`k`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 元数据（内部迁移标记，如日志时区是否已对齐）
CREATE TABLE IF NOT EXISTS `bot_meta` (
  `k` VARCHAR(64) NOT NULL,
  `v` VARCHAR(255) NOT NULL DEFAULT '',
  PRIMARY KEY (`k`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 公会：名字唯一，会长 openid 记在这里，join_mode = open|approve
CREATE TABLE IF NOT EXISTS `bot_guilds` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,
  `name` VARCHAR(32) NOT NULL,
  `notice` VARCHAR(500) NOT NULL DEFAULT '',
  `description` VARCHAR(1000) NOT NULL DEFAULT '',
  `owner_openid` VARCHAR(255) NOT NULL,
  `join_mode` VARCHAR(10) NOT NULL DEFAULT 'approve',
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_guild_name` (`name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 公会成员：一个 QQ 只能在一个公会（uq_guild_member），贡献 = 发言 + 捐献
CREATE TABLE IF NOT EXISTS `bot_guild_members` (
  `guild_id` BIGINT NOT NULL,
  `user_openid` VARCHAR(255) NOT NULL,
  `role` VARCHAR(10) NOT NULL DEFAULT 'member',
  `display_name` VARCHAR(255) NOT NULL DEFAULT '',
  `contribution` INT NOT NULL DEFAULT 0,
  `chat_points` INT NOT NULL DEFAULT 0,
  `donated_points` INT NOT NULL DEFAULT 0,
  `joined_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `last_active` DATETIME(3) DEFAULT NULL,
  PRIMARY KEY (`guild_id`, `user_openid`),
  UNIQUE KEY `uq_guild_member` (`user_openid`),
  KEY `idx_guild_contribution` (`guild_id`, `contribution`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 待审批的入会申请
CREATE TABLE IF NOT EXISTS `bot_guild_requests` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,
  `guild_id` BIGINT NOT NULL,
  `user_openid` VARCHAR(255) NOT NULL,
  `display_name` VARCHAR(255) NOT NULL DEFAULT '',
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_guild_request` (`guild_id`, `user_openid`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 公告历史：每次发公告留底，at_all 记这次是否 @ 过公会全员
CREATE TABLE IF NOT EXISTS `bot_guild_announcements` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,
  `guild_id` BIGINT NOT NULL,
  `author_openid` VARCHAR(255) NOT NULL DEFAULT '',
  `author_name` VARCHAR(255) NOT NULL DEFAULT '',
  `content` VARCHAR(500) NOT NULL,
  `at_all` TINYINT(1) NOT NULL DEFAULT 0,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  KEY `idx_guild_announcement` (`guild_id`, `id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ===== 公会战（2.30）=====
-- 赛季：一个赛季 4 周、每周一轮；状态 active / ended
CREATE TABLE IF NOT EXISTS `bot_guild_seasons` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,
  `seq` INT NOT NULL,
  `name` VARCHAR(40) NOT NULL,
  `status` VARCHAR(10) NOT NULL DEFAULT 'active',
  `starts_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `ends_at` DATETIME(3) NOT NULL,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_guild_season_seq` (`seq`),
  KEY `idx_guild_season_status` (`status`, `id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 战事：一轮一条；guild_b 为空表示还在报名、没匹配到对手
CREATE TABLE IF NOT EXISTS `bot_guild_wars` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,
  `season_id` BIGINT NOT NULL,
  `round` INT NOT NULL DEFAULT 1,
  `status` VARCHAR(10) NOT NULL DEFAULT 'signup',
  `guild_a` BIGINT NOT NULL,
  `guild_b` BIGINT DEFAULT NULL,
  `a_score` INT NOT NULL DEFAULT 0,
  `b_score` INT NOT NULL DEFAULT 0,
  `a_flags` TINYINT NOT NULL DEFAULT 0,
  `b_flags` TINYINT NOT NULL DEFAULT 0,
  `a_power` INT NOT NULL DEFAULT 0,
  `b_power` INT NOT NULL DEFAULT 0,
  `signup_until` DATETIME(3) DEFAULT NULL,
  `starts_at` DATETIME(3) DEFAULT NULL,
  `ends_at` DATETIME(3) DEFAULT NULL,
  `winner_id` BIGINT DEFAULT NULL,
  `mvp_openid` VARCHAR(255) NOT NULL DEFAULT '',
  `mvp_name` VARCHAR(255) NOT NULL DEFAULT '',
  `note` VARCHAR(255) NOT NULL DEFAULT '',
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `settled_at` DATETIME(3) DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_guild_war_season` (`season_id`, `id`),
  KEY `idx_guild_war_a` (`guild_a`, `status`),
  KEY `idx_guild_war_b` (`guild_b`, `status`),
  KEY `idx_guild_war_status` (`status`, `signup_until`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 出战名单：一个人在一场战事里只有一条，lane 记当前所在路
CREATE TABLE IF NOT EXISTS `bot_guild_war_players` (
  `war_id` BIGINT NOT NULL,
  `guild_id` BIGINT NOT NULL,
  `user_openid` VARCHAR(255) NOT NULL,
  `display_name` VARCHAR(255) NOT NULL DEFAULT '',
  `lane` VARCHAR(10) NOT NULL DEFAULT 'center',
  `power` INT NOT NULL DEFAULT 0,
  `score` INT NOT NULL DEFAULT 0,
  `is_starter` TINYINT(1) NOT NULL DEFAULT 1,
  `signed_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`war_id`, `user_openid`),
  KEY `idx_guild_war_player` (`war_id`, `guild_id`, `score`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 路旗：一路只有一面旗
CREATE TABLE IF NOT EXISTS `bot_guild_war_flags` (
  `war_id` BIGINT NOT NULL,
  `lane` VARCHAR(10) NOT NULL,
  `guild_id` BIGINT NOT NULL,
  `captured_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`war_id`, `lane`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 战功流水：所有加分都留痕
CREATE TABLE IF NOT EXISTS `bot_guild_war_events` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,
  `war_id` BIGINT NOT NULL,
  `guild_id` BIGINT NOT NULL DEFAULT 0,
  `user_openid` VARCHAR(255) NOT NULL DEFAULT '',
  `kind` VARCHAR(16) NOT NULL,
  `points` INT NOT NULL DEFAULT 0,
  `note` VARCHAR(255) NOT NULL DEFAULT '',
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  KEY `idx_guild_war_event` (`war_id`, `id`),
  KEY `idx_guild_war_event_kind` (`war_id`, `kind`, `created_at`),
  KEY `idx_guild_war_event_user` (`war_id`, `user_openid`, `kind`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 赛季战绩：一个公会一个赛季一条
CREATE TABLE IF NOT EXISTS `bot_guild_war_stats` (
  `guild_id` BIGINT NOT NULL,
  `season_id` BIGINT NOT NULL,
  `played` INT NOT NULL DEFAULT 0,
  `wins` INT NOT NULL DEFAULT 0,
  `losses` INT NOT NULL DEFAULT 0,
  `draws` INT NOT NULL DEFAULT 0,
  `points` INT NOT NULL DEFAULT 0,
  `streak` INT NOT NULL DEFAULT 0,
  `best_streak` INT NOT NULL DEFAULT 0,
  `flags_for` INT NOT NULL DEFAULT 0,
  `flags_against` INT NOT NULL DEFAULT 0,
  `score_for` INT NOT NULL DEFAULT 0,
  `score_against` INT NOT NULL DEFAULT 0,
  `mvp_count` INT NOT NULL DEFAULT 0,
  `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`guild_id`, `season_id`),
  KEY `idx_guild_war_stats` (`season_id`, `points`, `wins`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
-- 好感度：群友 ↔ 机器人（跨群合并，一人一行）、群友 ↔ 群友（有向 A→B）、好感流水
CREATE TABLE IF NOT EXISTS `bot_favor_bot` (
  `openid` VARCHAR(255) NOT NULL,
  `name` VARCHAR(255) NOT NULL DEFAULT '',
  `score` INT NOT NULL DEFAULT 0,
  `today_score` INT NOT NULL DEFAULT 0,
  `today_date` DATE DEFAULT NULL,
  `last_gain_at` DATETIME(3) DEFAULT NULL,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`openid`),
  KEY `idx_favor_bot_score` (`score`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `bot_favor_pairs` (
  `from_openid` VARCHAR(255) NOT NULL,
  `to_openid` VARCHAR(255) NOT NULL,
  `from_name` VARCHAR(255) NOT NULL DEFAULT '',
  `to_name` VARCHAR(255) NOT NULL DEFAULT '',
  `score` INT NOT NULL DEFAULT 0,
  `total_given` INT NOT NULL DEFAULT 0,
  `last_date` DATE DEFAULT NULL,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`from_openid`, `to_openid`),
  KEY `idx_favor_pairs_score` (`score`),
  KEY `idx_favor_pairs_to` (`to_openid`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `bot_favor_logs` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,
  `kind` VARCHAR(16) NOT NULL DEFAULT 'bot',
  `from_openid` VARCHAR(255) NOT NULL DEFAULT '',
  `from_name` VARCHAR(255) NOT NULL DEFAULT '',
  `to_openid` VARCHAR(255) NOT NULL DEFAULT '',
  `to_name` VARCHAR(255) NOT NULL DEFAULT '',
  `delta` INT NOT NULL DEFAULT 0,
  `reason` VARCHAR(32) NOT NULL DEFAULT '',
  `message` VARCHAR(255) NOT NULL DEFAULT '',
  `scene` VARCHAR(16) NOT NULL DEFAULT '',
  `group_openid` VARCHAR(255) NOT NULL DEFAULT '',
  `day` VARCHAR(10) NOT NULL DEFAULT '',
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  KEY `idx_favor_logs_created` (`created_at`),
  KEY `idx_favor_logs_from_day` (`from_openid`, `kind`, `day`),
  KEY `idx_favor_logs_kind` (`kind`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- 015 趣味玩法：成就 / 赛马押注 / 转盘流水 / 数字炸弹 / 群投票 / 群宠物 / 结缘
CREATE TABLE IF NOT EXISTS `bot_achievements` (
  `openid` VARCHAR(255) NOT NULL,
  `code` VARCHAR(64) NOT NULL,
  `unlocked_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`openid`, `code`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `bot_race_bets` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,
  `day` VARCHAR(10) NOT NULL,
  `openid` VARCHAR(255) NOT NULL,
  `name` VARCHAR(255) NOT NULL DEFAULT '',
  `horse` TINYINT NOT NULL DEFAULT 0,
  `stake` INT NOT NULL DEFAULT 0,
  `odds` DECIMAL(6,2) NOT NULL DEFAULT 1.00,
  `checkin_key` VARCHAR(255) NOT NULL DEFAULT '',
  `settled` TINYINT(1) NOT NULL DEFAULT 0,
  `won` TINYINT(1) NOT NULL DEFAULT 0,
  `payout` INT NOT NULL DEFAULT 0,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  KEY `idx_race_day` (`day`, `settled`),
  KEY `idx_race_user` (`openid`, `day`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `bot_wheel_logs` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,
  `openid` VARCHAR(255) NOT NULL,
  `name` VARCHAR(255) NOT NULL DEFAULT '',
  `prize` VARCHAR(64) NOT NULL DEFAULT '',
  `delta` INT NOT NULL DEFAULT 0,
  `day` VARCHAR(10) NOT NULL DEFAULT '',
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  KEY `idx_wheel_user_day` (`openid`, `day`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `bot_bombs` (
  `group_openid` VARCHAR(255) NOT NULL,
  `low` INT NOT NULL DEFAULT 1,
  `high` INT NOT NULL DEFAULT 100,
  `secret` INT NOT NULL DEFAULT 0,
  `active` TINYINT(1) NOT NULL DEFAULT 1,
  `started_by` VARCHAR(255) NOT NULL DEFAULT '',
  `guess_count` INT NOT NULL DEFAULT 0,
  `started_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`group_openid`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `bot_votes` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,
  `group_openid` VARCHAR(255) NOT NULL DEFAULT '',
  `title` VARCHAR(200) NOT NULL DEFAULT '',
  `options_json` TEXT NOT NULL,
  `created_by` VARCHAR(255) NOT NULL DEFAULT '',
  `created_by_name` VARCHAR(255) NOT NULL DEFAULT '',
  `closed` TINYINT(1) NOT NULL DEFAULT 0,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  KEY `idx_vote_group` (`group_openid`, `closed`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `bot_vote_ballots` (
  `vote_id` BIGINT NOT NULL,
  `user_openid` VARCHAR(255) NOT NULL,
  `name` VARCHAR(255) NOT NULL DEFAULT '',
  `option_index` INT NOT NULL DEFAULT 0,
  `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`vote_id`, `user_openid`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `bot_pets` (
  `group_openid` VARCHAR(255) NOT NULL,
  `name` VARCHAR(64) NOT NULL DEFAULT '',
  `exp` INT NOT NULL DEFAULT 0,
  `feeds` INT NOT NULL DEFAULT 0,
  `last_fed_by` VARCHAR(255) NOT NULL DEFAULT '',
  `last_fed_at` DATETIME(3) DEFAULT NULL,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`group_openid`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `bot_bonds` (
  `a_openid` VARCHAR(255) NOT NULL,
  `b_openid` VARCHAR(255) NOT NULL,
  `a_name` VARCHAR(255) NOT NULL DEFAULT '',
  `b_name` VARCHAR(255) NOT NULL DEFAULT '',
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`a_openid`, `b_openid`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 海龟汤：每开一局一行；status='playing' 的那行就是当前进行中的一局
CREATE TABLE IF NOT EXISTS `bot_soup_games` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,
  `scene_key` VARCHAR(255) NOT NULL,
  `puzzle_id` INT NOT NULL,
  `status` VARCHAR(16) NOT NULL DEFAULT 'playing',
  `started_by` VARCHAR(255) NOT NULL DEFAULT '',
  `started_by_name` VARCHAR(255) NOT NULL DEFAULT '',
  `solved_by` VARCHAR(255) NOT NULL DEFAULT '',
  `solved_by_name` VARCHAR(255) NOT NULL DEFAULT '',
  `questions` INT NOT NULL DEFAULT 0,
  `hints` INT NOT NULL DEFAULT 0,
  `day` VARCHAR(10) NOT NULL DEFAULT '',
  `finished_at` DATETIME(3) DEFAULT NULL,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  KEY `idx_soup_scene` (`scene_key`, `status`),
  KEY `idx_soup_day` (`day`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
