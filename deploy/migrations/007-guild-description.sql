-- QQBot 增量迁移：公会介绍字段（2.24 → 2.25）
-- 全新部署直接用 deploy/schema.sql，老库跑一次本文件即可。
--
-- 用法：
--   mysql -u qqbot -p qqbot < deploy/migrations/007-guild-description.sql
--
-- MySQL 8 不支持 ADD COLUMN IF NOT EXISTS，这里先查 information_schema 再动态执行，
-- 重复执行安全；只加一列，不动任何现有公会数据。
-- 程序启动时也会自动补这一列，一般不用手工跑。

SET NAMES utf8mb4;

SET @gd_has_desc := (
  SELECT COUNT(*) FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'bot_guilds'
    AND COLUMN_NAME = 'description'
);
SET @gd_sql := IF(
  @gd_has_desc = 0,
  'ALTER TABLE `bot_guilds` ADD COLUMN `description` VARCHAR(1000) NOT NULL DEFAULT '''' AFTER `notice`',
  'SELECT ''description 列已存在，跳过'' AS msg'
);
PREPARE gd_stmt FROM @gd_sql;
EXECUTE gd_stmt;
DEALLOCATE PREPARE gd_stmt;

-- 核对：description 列应该存在
SELECT COLUMN_NAME, COLUMN_TYPE, COLUMN_DEFAULT
FROM information_schema.COLUMNS
WHERE TABLE_SCHEMA = DATABASE()
  AND TABLE_NAME = 'bot_guilds'
  AND COLUMN_NAME = 'description';
