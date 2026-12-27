-- 012 活动：本体 / 报名 / 模板 三张表（幂等，重复执行安全）
-- 正常启动会自动建表，这里只是给老库手动补一个保险。

CREATE TABLE IF NOT EXISTS `bot_activities` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,
  `group_openid` VARCHAR(255) NOT NULL,
  `title` VARCHAR(120) NOT NULL,
  `description` VARCHAR(1000) NOT NULL DEFAULT '',
  `start_at` DATETIME NOT NULL,
  `end_at` DATETIME NULL DEFAULT NULL,
  `signup_until` DATETIME NULL DEFAULT NULL,
  `capacity` INT NOT NULL DEFAULT 0,
  `status` VARCHAR(16) NOT NULL DEFAULT 'open',
  `remind_before` VARCHAR(64) NOT NULL DEFAULT '30,5',
  `mention_all` TINYINT NOT NULL DEFAULT 0,
  `show_detail` VARCHAR(16) NOT NULL DEFAULT '111',
  `created_by` VARCHAR(255) NOT NULL DEFAULT '',
  `notify_count` INT NOT NULL DEFAULT 0,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  KEY `idx_activity_group` (`group_openid`, `status`, `start_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `bot_activity_signups` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,
  `activity_id` BIGINT NOT NULL,
  `group_openid` VARCHAR(255) NOT NULL DEFAULT '',
  `openid` VARCHAR(255) NOT NULL,
  `name` VARCHAR(64) NOT NULL DEFAULT '',
  `note` VARCHAR(255) NOT NULL DEFAULT '',
  `status` VARCHAR(16) NOT NULL DEFAULT 'signed',
  `signed_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_activity_signup` (`activity_id`, `openid`),
  KEY `idx_activity_signup_list` (`activity_id`, `status`, `signed_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `bot_activity_templates` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,
  `group_openid` VARCHAR(255) NOT NULL,
  `name` VARCHAR(60) NOT NULL,
  `title` VARCHAR(120) NOT NULL,
  `description` VARCHAR(1000) NOT NULL DEFAULT '',
  `duration_min` INT NOT NULL DEFAULT 120,
  `capacity` INT NOT NULL DEFAULT 0,
  `remind_before` VARCHAR(64) NOT NULL DEFAULT '30,5',
  `mention_all` TINYINT NOT NULL DEFAULT 0,
  `created_by` VARCHAR(255) NOT NULL DEFAULT '',
  `use_count` INT NOT NULL DEFAULT 0,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_activity_template` (`group_openid`, `name`),
  KEY `idx_activity_template_group` (`group_openid`, `use_count`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
