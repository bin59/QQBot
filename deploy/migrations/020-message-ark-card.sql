-- QQBot 增量迁移：消息记录存结构化卡片（小程序 / 分享卡片）数据 （2.73）
--
-- 背景：QQ 官方消息事件的 message_type=3 是结构化卡片，ark_data 字段带卡片数据
--       （ark_type / ark_name / prompt / fields：title / desc / jump_url / preview / source …）。
--       以前没入库，后台消息记录只能看到一段「[卡片消息] 小程序摘要…」。
-- 新增列：
--   bot_messages.ark_data   MEDIUMTEXT，存官方 ark_data 的 JSON
--
-- 全新部署直接用 deploy/schema.sql；老库跑一次即可（程序启动也会自动补列，无需手工迁移）。
-- 用法：mysql -u qqbot -p qqbot < deploy/migrations/020-message-ark-card.sql
-- 幂等：先查 information_schema 再动态执行，重复执行只打印「已存在」。

SET NAMES utf8mb4;

SET @sql := IF(
  (SELECT COUNT(*) FROM information_schema.`COLUMNS`
   WHERE `TABLE_SCHEMA` = DATABASE() AND `TABLE_NAME` = 'bot_messages' AND `COLUMN_NAME` = 'ark_data') = 0,
  'ALTER TABLE `bot_messages` ADD COLUMN `ark_data` MEDIUMTEXT NULL COMMENT ''结构化卡片（小程序/分享卡片）JSON：官方 ark_data''',
  'SELECT ''bot_messages.ark_data 已存在'' AS msg'
);
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;