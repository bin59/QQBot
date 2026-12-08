-- QQBot 增量迁移：公会公告历史（2.20.0 → 2.21.0）
-- 全新部署直接用 deploy/schema.sql，不用跑本文件；云端老库跑一次这个即可。
--
-- 用法：
--   mysql -u qqbot -p qqbot < deploy/migrations/005-guild-announcements.sql
--
-- 只新建一张表，CREATE TABLE IF NOT EXISTS 重复执行安全；不动任何现有表和现有公告。
-- 执行完重启机器人：sudo systemctl restart qqbot
-- （程序启动时也会自动建这张表，一般不用手工跑。）

SET NAMES utf8mb4;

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

-- 核对
SELECT TABLE_NAME FROM information_schema.TABLES
WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'bot_guild_announcements';
