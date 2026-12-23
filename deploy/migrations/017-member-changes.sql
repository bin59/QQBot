-- QQBot 增量迁移：群友档案 2.61（资料变更历史 + 被踢 / 自退区分）
--
-- 新增表：
--   bot_member_changes   每个字段的变更流水：群名片 / QQ号 / 入群时间 / 最后发言 / 群身份 / 群状态
--                        （old_value → new_value，source 记哪来的：official / qun / event / sync / kick）
-- 新增列（bot_member_groups）：
--   leave_kind   离开方式：'' 还在群 / 'left' 自己退的（或同步发现不在）/ 'kicked' 被后台踢出
--   kicked_by    谁踢的
--   kicked_at    踢出时间
--
-- 全新部署直接用 deploy/schema.sql，不用跑本文件；老库跑一次即可。
-- 用法：mysql -u qqbot -p qqbot < deploy/migrations/017-member-changes.sql
-- 幂等：先查 information_schema 再动态执行，重复执行只打印「已存在」。

SET NAMES utf8mb4;

CREATE TABLE IF NOT EXISTS `bot_member_changes` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,
  `openid` VARCHAR(255) NOT NULL,
  `group_openid` VARCHAR(255) NOT NULL DEFAULT '',
  `field` VARCHAR(32) NOT NULL DEFAULT '',
  `old_value` VARCHAR(500) NOT NULL DEFAULT '',
  `new_value` VARCHAR(500) NOT NULL DEFAULT '',
  `source` VARCHAR(24) NOT NULL DEFAULT '',
  `changed_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  KEY `idx_member_changes_openid` (`openid`, `id`),
  KEY `idx_member_changes_field` (`field`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- member_groups.leave_kind
SET @sql := IF(
  (SELECT COUNT(*) FROM information_schema.`COLUMNS`
   WHERE `TABLE_SCHEMA` = DATABASE() AND `TABLE_NAME` = 'bot_member_groups' AND `COLUMN_NAME` = 'leave_kind') = 0,
  'ALTER TABLE `bot_member_groups` ADD COLUMN `leave_kind` VARCHAR(16) NOT NULL DEFAULT ''''',
  'SELECT ''bot_member_groups.leave_kind 已存在'' AS msg'
);
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- member_groups.kicked_by
SET @sql := IF(
  (SELECT COUNT(*) FROM information_schema.`COLUMNS`
   WHERE `TABLE_SCHEMA` = DATABASE() AND `TABLE_NAME` = 'bot_member_groups' AND `COLUMN_NAME` = 'kicked_by') = 0,
  'ALTER TABLE `bot_member_groups` ADD COLUMN `kicked_by` VARCHAR(255) NOT NULL DEFAULT ''''',
  'SELECT ''bot_member_groups.kicked_by 已存在'' AS msg'
);
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- member_groups.kicked_at
SET @sql := IF(
  (SELECT COUNT(*) FROM information_schema.`COLUMNS`
   WHERE `TABLE_SCHEMA` = DATABASE() AND `TABLE_NAME` = 'bot_member_groups' AND `COLUMN_NAME` = 'kicked_at') = 0,
  'ALTER TABLE `bot_member_groups` ADD COLUMN `kicked_at` DATETIME(3) DEFAULT NULL',
  'SELECT ''bot_member_groups.kicked_at 已存在'' AS msg'
);
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;
