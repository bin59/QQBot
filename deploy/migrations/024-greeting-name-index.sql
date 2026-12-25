-- QQBot 增量迁移：图库「已经在图库的不再记录」按名字查重用的索引（2.81.0）
--
-- 背景：消息附件自动登记图库（kind='media' 外链）时，除了同一链接，同名媒体（name 非空且相同）
-- 也算已经在图库 —— 链接被「缓存到磁盘」后 path 变成 /greetings/…，name 还保留着。
-- 新增索引：
--   bot_greeting_images.idx_greeting_name (name(191))
--
-- 全新部署直接用程序启动建表（src/db.ts 已含这个索引）；老库跑一次即可（启动 ensureIndex 也会自动补）。
-- 用法：mysql -u qqbot -p qqbot < deploy/migrations/024-greeting-name-index.sql
-- 幂等：先查 information_schema.STATISTICS 再动态执行，重复执行只打印「已存在」。

SET NAMES utf8mb4;

SET @sql := IF(
  (SELECT COUNT(*) FROM information_schema.`STATISTICS`
   WHERE `TABLE_SCHEMA` = DATABASE() AND `TABLE_NAME` = 'bot_greeting_images' AND `INDEX_NAME` = 'idx_greeting_name') = 0,
  'ALTER TABLE `bot_greeting_images` ADD KEY `idx_greeting_name` (`name`(191))',
  'SELECT ''bot_greeting_images.idx_greeting_name 已存在'' AS msg'
);
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;