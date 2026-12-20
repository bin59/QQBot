-- 015 趣味玩法：成就 / 赛马押注 / 转盘流水 / 数字炸弹 / 群投票 / 群宠物 / 结缘（幂等，重复执行安全）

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
