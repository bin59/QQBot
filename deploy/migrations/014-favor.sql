-- 014 好感度：机器人好感 / 群友好感 / 好感流水（幂等，重复执行安全）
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
