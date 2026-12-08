-- QQBot 增量迁移：自定义命令别名（2.15.0 → 2.16.0）
-- 云端已有 bot_custom_commands 表时才需要执行；全新部署直接用 deploy/schema.sql，不用跑本文件。
--
-- 用法（二选一）：
--   mysql -u qqbot -p qqbot < deploy/migrations/003-custom-command-aliases.sql
--   或进 mysql 后：source /opt/qqbot/deploy/migrations/003-custom-command-aliases.sql
--
-- MySQL 8 不支持 ADD COLUMN IF NOT EXISTS，这里先查 information_schema 再动态执行，
-- 重复执行安全；只加一列，不动任何现有命令和回复。
-- 执行完重启机器人：sudo systemctl restart qqbot
-- （程序启动时也会自动补这一列，一般不用手工跑。）

SET NAMES utf8mb4;

SET @cc_has_aliases := (
  SELECT COUNT(*) FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'bot_custom_commands'
    AND COLUMN_NAME = 'aliases'
);
SET @cc_sql := IF(
  @cc_has_aliases = 0,
  'ALTER TABLE `bot_custom_commands` ADD COLUMN `aliases` VARCHAR(1000) NOT NULL DEFAULT '''' AFTER `name`',
  'SELECT ''aliases 列已存在，跳过'' AS msg'
);
PREPARE cc_stmt FROM @cc_sql;
EXECUTE cc_stmt;
DEALLOCATE PREPARE cc_stmt;

-- 核对：aliases 列应该存在
SELECT COLUMN_NAME, COLUMN_TYPE, COLUMN_DEFAULT
FROM information_schema.COLUMNS
WHERE TABLE_SCHEMA = DATABASE()
  AND TABLE_NAME = 'bot_custom_commands'
  AND COLUMN_NAME = 'aliases';
