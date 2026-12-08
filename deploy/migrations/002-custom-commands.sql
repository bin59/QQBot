-- QQBot 增量迁移：自定义命令（2.14.0 之后）
-- 云端数据库已存在时才需要执行这个；全新部署直接用 deploy/schema.sql，不用跑本文件。
--
-- 用法（二选一）：
--   mysql -u qqbot -p qqbot < deploy/migrations/002-custom-commands.sql
--   或进 mysql 后：source /opt/qqbot/deploy/migrations/002-custom-commands.sql
--
-- 只建一张表，IF NOT EXISTS，重复执行安全；不动任何现有数据。
-- 执行完重启机器人：sudo systemctl restart qqbot
-- （程序启动时也会自动建表，但先手动建好可以避免第一次启动时的建表竞态。）

SET NAMES utf8mb4;

CREATE TABLE IF NOT EXISTS `bot_custom_commands` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,
  `name` VARCHAR(64) NOT NULL,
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

-- 核对：应该只有一张表
SELECT TABLE_NAME, TABLE_ROWS FROM information_schema.TABLES
WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'bot_custom_commands';
