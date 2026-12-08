-- QQBot 增量迁移：公会系统（2.19 → 2.20）
-- 全新部署直接用 deploy/schema.sql，不用跑本文件；云端老库跑一次这个即可。
--
-- 用法：
--   mysql -u qqbot -p qqbot < deploy/migrations/004-guilds.sql
--
-- 三张表都用 CREATE TABLE IF NOT EXISTS，重复执行安全，不动任何现有表。
-- 执行完重启机器人：sudo systemctl restart qqbot
-- （程序启动时也会自动建这三张表，一般不用手工跑。）

SET NAMES utf8mb4;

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

CREATE TABLE IF NOT EXISTS `bot_guild_requests` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,
  `guild_id` BIGINT NOT NULL,
  `user_openid` VARCHAR(255) NOT NULL,
  `display_name` VARCHAR(255) NOT NULL DEFAULT '',
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_guild_request` (`guild_id`, `user_openid`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 核对
SELECT TABLE_NAME FROM information_schema.TABLES
WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME LIKE 'bot_guild%';
