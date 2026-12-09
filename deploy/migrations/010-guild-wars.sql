-- QQBot 增量迁移：公会战（2.30）
-- 一套赛季制公会战：每赛季 4 周，每周一轮；一轮里两个公会各出 8 人首发，分三路抢据点。
-- 全部数据落在机器人自己的库里，和游戏无关，靠群活跃 / 捐献 / 军令累计战功。
--
-- 六张新表（都带 IF NOT EXISTS，跑几遍都安全）：
--   bot_guild_seasons      赛季（序号、名字、起止、状态）
--   bot_guild_wars         战事（一轮一条，记录双方、比分、战旗、时间、MVP）
--   bot_guild_war_players  出战名单（谁在哪一路、战力、战功、是否首发）
--   bot_guild_war_flags    路旗（哪一路被谁夺了）
--   bot_guild_war_events   战功流水（签到 / 发言 / 捐献 / 军令 / 夺旗 / 手动补分）
--   bot_guild_war_stats    赛季战绩（胜平负、连胜、战旗、战功、MVP 次数）
--
-- 表名默认前缀 bot_，如果你改了 QQBOT_DB_PREFIX，把下面的 bot_ 一起替换掉。
-- 全新部署直接用 deploy/schema.sql，不用跑本文件。
--
-- 用法：
--   mysql -u qqbot -p qqbot < deploy/migrations/010-guild-wars.sql

SET NAMES utf8mb4;

-- 赛季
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

-- 战事：一轮一条。guild_b 为空表示还在报名、没匹配到对手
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

-- 路旗：一路只有一面旗，谁先到战功线就写一条
CREATE TABLE IF NOT EXISTS `bot_guild_war_flags` (
  `war_id` BIGINT NOT NULL,
  `lane` VARCHAR(10) NOT NULL,
  `guild_id` BIGINT NOT NULL,
  `captured_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`war_id`, `lane`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 战功流水：所有加分都留痕，方便战报和事后核对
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

-- 赛季战绩：一个公会一个赛季一条，结算时累加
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

-- 核对：有没有活跃赛季
SELECT `id`, `seq`, `name`, `status`, `starts_at`, `ends_at`
FROM `bot_guild_seasons` WHERE `status` = 'active' ORDER BY `id` DESC LIMIT 3;
