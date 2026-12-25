-- QQBot 增量迁移：图库链接型条目加「预计过期时间」（2.78）
--
-- 背景：QQ 消息里的附件是带签名 rkey 的链接（约 2 小时过期）。现在附件收到就自动登记进图库
--       （kind='media'，只记链接不下载），界面要显示每个链接的预计过期时间，
--       并在过期前让用户勾选批量「缓存到磁盘」。
-- 新增列（bot_greeting_images）：
--   expires_at   DATETIME(3) NULL，链接型条目的预计过期时间（本地文件为 NULL）
--
-- 全新部署直接用 deploy/schema.sql / 程序启动自动建表；老库跑一次即可（启动也会自动补列）。
-- 用法：mysql -u qqbot -p qqbot < deploy/migrations/022-greeting-link-expiry.sql
-- 幂等：先查 information_schema 再动态执行，重复执行只打印「已存在」。

SET NAMES utf8mb4;

SET @sql := IF(
  (SELECT COUNT(*) FROM information_schema.`COLUMNS`
   WHERE `TABLE_SCHEMA` = DATABASE() AND `TABLE_NAME` = 'bot_greeting_images' AND `COLUMN_NAME` = 'expires_at') = 0,
  'ALTER TABLE `bot_greeting_images` ADD COLUMN `expires_at` DATETIME(3) NULL DEFAULT NULL',
  'SELECT ''bot_greeting_images.expires_at 已存在'' AS msg'
);
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;
