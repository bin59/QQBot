-- QQBot 增量迁移：图库扩容为「各种媒体」（2.76）
--
-- 背景：图库以前只存图片（早安 / 晚安配图池）。现在视频 / 语音 / 文件也能进图库：
--       本地上传的落 public/greetings/（文件名仍是内容 sha1），外链类型的只记链接。
-- 新增列（bot_greeting_images）：
--   media_type   image / video / audio / file（默认 image，老图片不用改）
--   name         原始文件名 / 链接标题（列表里显示用）
--
-- 全新部署直接用 deploy/schema.sql；老库跑一次即可（程序启动也会自动补列，无需手工迁移）。
-- 用法：mysql -u qqbot -p qqbot < deploy/migrations/021-gallery-media.sql
-- 幂等：先查 information_schema 再动态执行，重复执行只打印「已存在」。

SET NAMES utf8mb4;

SET @sql := IF(
  (SELECT COUNT(*) FROM information_schema.`COLUMNS`
   WHERE `TABLE_SCHEMA` = DATABASE() AND `TABLE_NAME` = 'bot_greeting_images' AND `COLUMN_NAME` = 'media_type') = 0,
  'ALTER TABLE `bot_greeting_images` ADD COLUMN `media_type` VARCHAR(16) NOT NULL DEFAULT ''image'' COMMENT ''媒体类型：image/video/audio/file''',
  'SELECT ''bot_greeting_images.media_type 已存在'' AS msg'
);
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql := IF(
  (SELECT COUNT(*) FROM information_schema.`COLUMNS`
   WHERE `TABLE_SCHEMA` = DATABASE() AND `TABLE_NAME` = 'bot_greeting_images' AND `COLUMN_NAME` = 'name') = 0,
  'ALTER TABLE `bot_greeting_images` ADD COLUMN `name` VARCHAR(255) NOT NULL DEFAULT '''' COMMENT ''原始文件名 / 链接标题''',
  'SELECT ''bot_greeting_images.name 已存在'' AS msg'
);
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;