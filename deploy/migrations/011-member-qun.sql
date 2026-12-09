-- QQBot 增量迁移：Q 群管家（qun.qq.com）名单并进群友档案（2.31）
--
-- 机器人只拿得到 OpenID，官方事件里没有 QQ 号、入群时间、群内最后发言、群身份；
-- Q 群管家（qun.qq.com/member.html#gid=群号）的成员接口有这些，后台「从 Q群 导入」把它们补进档案。
--
-- 新增列：
--   bot_members.qq_uin            QQ 号（空串 = 还没对上）
--   bot_member_groups.qq_uin      同一个人在这个群的 QQ 号
--   bot_member_groups.join_at     入群时间（Q 群管家口径，比本地第一次见他更准）
--   bot_member_groups.last_speak_at 群内最后发言时间
--   bot_member_groups.qun_role    群身份：0 成员 / 1 管理员 / 2 群主
--   bot_member_groups.qun_synced_at 上次从 Q 群管家同步的时间
--   bot_groups.group_code         群号（#gid= 那串），下次导入不用手填
--
-- 全新部署直接用 deploy/schema.sql，不用跑本文件；老库跑一次即可。
--
-- 用法：
--   mysql -u qqbot -p qqbot < deploy/migrations/011-member-qun.sql
--
-- 幂等：MySQL 8 没有 ADD COLUMN IF NOT EXISTS，这里先查 information_schema 再动态执行。

SET NAMES utf8mb4;

-- members.qq_uin
SET @sql := IF(
  (SELECT COUNT(*) FROM information_schema.`COLUMNS`
   WHERE `TABLE_SCHEMA` = DATABASE() AND `TABLE_NAME` = 'bot_members' AND `COLUMN_NAME` = 'qq_uin') = 0,
  'ALTER TABLE `bot_members` ADD COLUMN `qq_uin` VARCHAR(20) NOT NULL DEFAULT '''' AFTER `openid`',
  'SELECT ''bot_members.qq_uin 已存在'' AS msg'
);
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- member_groups.qq_uin
SET @sql := IF(
  (SELECT COUNT(*) FROM information_schema.`COLUMNS`
   WHERE `TABLE_SCHEMA` = DATABASE() AND `TABLE_NAME` = 'bot_member_groups' AND `COLUMN_NAME` = 'qq_uin') = 0,
  'ALTER TABLE `bot_member_groups` ADD COLUMN `qq_uin` VARCHAR(20) NOT NULL DEFAULT ''''',
  'SELECT ''bot_member_groups.qq_uin 已存在'' AS msg'
);
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- member_groups.join_at
SET @sql := IF(
  (SELECT COUNT(*) FROM information_schema.`COLUMNS`
   WHERE `TABLE_SCHEMA` = DATABASE() AND `TABLE_NAME` = 'bot_member_groups' AND `COLUMN_NAME` = 'join_at') = 0,
  'ALTER TABLE `bot_member_groups` ADD COLUMN `join_at` DATETIME(3) DEFAULT NULL',
  'SELECT ''bot_member_groups.join_at 已存在'' AS msg'
);
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- member_groups.last_speak_at
SET @sql := IF(
  (SELECT COUNT(*) FROM information_schema.`COLUMNS`
   WHERE `TABLE_SCHEMA` = DATABASE() AND `TABLE_NAME` = 'bot_member_groups' AND `COLUMN_NAME` = 'last_speak_at') = 0,
  'ALTER TABLE `bot_member_groups` ADD COLUMN `last_speak_at` DATETIME(3) DEFAULT NULL',
  'SELECT ''bot_member_groups.last_speak_at 已存在'' AS msg'
);
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- member_groups.qun_role
SET @sql := IF(
  (SELECT COUNT(*) FROM information_schema.`COLUMNS`
   WHERE `TABLE_SCHEMA` = DATABASE() AND `TABLE_NAME` = 'bot_member_groups' AND `COLUMN_NAME` = 'qun_role') = 0,
  'ALTER TABLE `bot_member_groups` ADD COLUMN `qun_role` TINYINT NOT NULL DEFAULT 0',
  'SELECT ''bot_member_groups.qun_role 已存在'' AS msg'
);
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- member_groups.qun_synced_at
SET @sql := IF(
  (SELECT COUNT(*) FROM information_schema.`COLUMNS`
   WHERE `TABLE_SCHEMA` = DATABASE() AND `TABLE_NAME` = 'bot_member_groups' AND `COLUMN_NAME` = 'qun_synced_at') = 0,
  'ALTER TABLE `bot_member_groups` ADD COLUMN `qun_synced_at` DATETIME(3) DEFAULT NULL',
  'SELECT ''bot_member_groups.qun_synced_at 已存在'' AS msg'
);
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- groups.group_code
SET @sql := IF(
  (SELECT COUNT(*) FROM information_schema.`COLUMNS`
   WHERE `TABLE_SCHEMA` = DATABASE() AND `TABLE_NAME` = 'bot_groups' AND `COLUMN_NAME` = 'group_code') = 0,
  'ALTER TABLE `bot_groups` ADD COLUMN `group_code` VARCHAR(20) NOT NULL DEFAULT ''''',
  'SELECT ''bot_groups.group_code 已存在'' AS msg'
);
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- 索引（只影响查询快慢，加不上不影响功能）
SET @sql := IF(
  (SELECT COUNT(*) FROM information_schema.`STATISTICS`
   WHERE `TABLE_SCHEMA` = DATABASE() AND `TABLE_NAME` = 'bot_members' AND `INDEX_NAME` = 'idx_member_uin') = 0,
  'ALTER TABLE `bot_members` ADD KEY `idx_member_uin` (`qq_uin`)',
  'SELECT ''idx_member_uin 已存在'' AS msg'
);
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql := IF(
  (SELECT COUNT(*) FROM information_schema.`STATISTICS`
   WHERE `TABLE_SCHEMA` = DATABASE() AND `TABLE_NAME` = 'bot_member_groups' AND `INDEX_NAME` = 'idx_member_groups_uin') = 0,
  'ALTER TABLE `bot_member_groups` ADD KEY `idx_member_groups_uin` (`qq_uin`)',
  'SELECT ''idx_member_groups_uin 已存在'' AS msg'
);
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql := IF(
  (SELECT COUNT(*) FROM information_schema.`STATISTICS`
   WHERE `TABLE_SCHEMA` = DATABASE() AND `TABLE_NAME` = 'bot_groups' AND `INDEX_NAME` = 'idx_group_code') = 0,
  'ALTER TABLE `bot_groups` ADD KEY `idx_group_code` (`group_code`)',
  'SELECT ''idx_group_code 已存在'' AS msg'
);
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- 核对
SELECT COUNT(*) AS `members`, COALESCE(SUM(`qq_uin` <> ''), 0) AS `with_uin` FROM `bot_members`;
SELECT mg.`group_openid` AS `group_openid`, COALESCE(g.`group_code`, '') AS `group_code`,
       COUNT(*) AS `known`
FROM `bot_member_groups` mg
LEFT JOIN `bot_groups` g ON g.`group_openid` = mg.`group_openid`
GROUP BY mg.`group_openid`, g.`group_code` ORDER BY `known` DESC;
