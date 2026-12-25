-- QQBot 增量迁移：消息记录存附件（图片 / 视频 / 语音 / 文件的官方链接） （2.73）
--
-- 背景：以前 bot_messages 只存文字 content，官方事件带的 attachments（图片/视频/语音/文件链接）
--       没入库，后台消息记录只能看到 <faceType=…> 标记或空内容。
-- 新增列：
--   bot_messages.attachments   MEDIUMTEXT，存 JSON 数组：[{url,contentType,filename,size,width,height,voiceWav,asr}]
--
-- 全新部署直接用 deploy/schema.sql；老库跑一次即可（程序启动也会自动补列，无需手工迁移）。
-- 用法：mysql -u qqbot -p qqbot < deploy/migrations/019-message-attachments.sql
-- 幂等：先查 information_schema 再动态执行，重复执行只打印「已存在」。

SET NAMES utf8mb4;

SET @sql := IF(
  (SELECT COUNT(*) FROM information_schema.`COLUMNS`
   WHERE `TABLE_SCHEMA` = DATABASE() AND `TABLE_NAME` = 'bot_messages' AND `COLUMN_NAME` = 'attachments') = 0,
  'ALTER TABLE `bot_messages` ADD COLUMN `attachments` MEDIUMTEXT NULL COMMENT ''附件 JSON（图片/视频/语音/文件的官方链接）''',
  'SELECT ''bot_messages.attachments 已存在'' AS msg'
);
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;