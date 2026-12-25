-- QQBot 增量迁移：消息 / 图库索引（2.79 优化 3、4）
--
-- 背景：按 group= / scene= 搜消息走全表扫；图库 media 链接按用途分页与清理缺少 (kind, id) 索引。
-- 新增索引：
--   bot_messages.idx_messages_group        (group_openid, received_at)
--   bot_messages.idx_messages_scene        (scene, received_at)
--   bot_greeting_images.idx_greeting_kind_id (kind, id)
--
-- 全新部署直接用程序启动建表（src/db.ts 已含这三个索引）；老库跑一次即可（启动 ensureIndex 也会自动补）。
-- 用法：mysql -u qqbot -p qqbot < deploy/migrations/023-indexes-and-retention.sql
-- 幂等：先查 information_schema.STATISTICS 再动态执行，重复执行只打印「已存在」。

SET NAMES utf8mb4;

SET @sql := IF(
  (SELECT COUNT(*) FROM information_schema.`STATISTICS`
   WHERE `TABLE_SCHEMA` = DATABASE() AND `TABLE_NAME` = 'bot_messages' AND `INDEX_NAME` = 'idx_messages_group') = 0,
  'ALTER TABLE `bot_messages` ADD KEY `idx_messages_group` (`group_openid`, `received_at`)',
  'SELECT ''bot_messages.idx_messages_group 已存在'' AS msg'
);
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql := IF(
  (SELECT COUNT(*) FROM information_schema.`STATISTICS`
   WHERE `TABLE_SCHEMA` = DATABASE() AND `TABLE_NAME` = 'bot_messages' AND `INDEX_NAME` = 'idx_messages_scene') = 0,
  'ALTER TABLE `bot_messages` ADD KEY `idx_messages_scene` (`scene`, `received_at`)',
  'SELECT ''bot_messages.idx_messages_scene 已存在'' AS msg'
);
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql := IF(
  (SELECT COUNT(*) FROM information_schema.`STATISTICS`
   WHERE `TABLE_SCHEMA` = DATABASE() AND `TABLE_NAME` = 'bot_greeting_images' AND `INDEX_NAME` = 'idx_greeting_kind_id') = 0,
  'ALTER TABLE `bot_greeting_images` ADD KEY `idx_greeting_kind_id` (`kind`, `id`)',
  'SELECT ''bot_greeting_images.idx_greeting_kind_id 已存在'' AS msg'
);
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;
