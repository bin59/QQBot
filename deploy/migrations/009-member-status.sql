-- QQBot 增量迁移：群友进退群状态（2.29）
-- 群友档案要区分「还在群里」和「已经退群」，所以给 bot_member_groups 加两列：
--   in_group  当前是否还在这个群（1 在 / 0 已退）
--   left_at   退群时间（还在群里就是 NULL）
--
-- 退群只标记、不删档：历史发言、签到积分、公会贡献都保留，档案里显示「已退群」。
-- 实时更新靠官方 GROUP_MEMBER 事件（需要 QQBOT_INTENTS 订阅）；
-- 没订阅也不要紧，后台「同步群成员」会按官方名单对账，名单里没有的人自动标成已退群。
--
-- 全新部署直接用 deploy/schema.sql，不用跑本文件；老库（已有 008 的表）跑一次即可。
--
-- 用法：
--   mysql -u qqbot -p qqbot < deploy/migrations/009-member-status.sql
--
-- 幂等：MySQL 8 没有 ADD COLUMN IF NOT EXISTS，这里先查 information_schema 再动态执行，
-- 重复执行只打印「已存在」，不会报错也不会动数据。

SET NAMES utf8mb4;

SET @has_table := (
  SELECT COUNT(*) FROM information_schema.`TABLES`
  WHERE `TABLE_SCHEMA` = DATABASE() AND `TABLE_NAME` = 'bot_member_groups'
);

-- 表都没有（没跑过 008）就先建出来，避免下面补列直接报错
SET @create_sql := IF(
  @has_table = 0,
  'CREATE TABLE `bot_member_groups` (
     `openid` VARCHAR(255) NOT NULL,
     `group_openid` VARCHAR(255) NOT NULL,
     `message_count` INT NOT NULL DEFAULT 0,
     `in_group` TINYINT(1) NOT NULL DEFAULT 1,
     `left_at` DATETIME(3) DEFAULT NULL,
     `first_seen` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
     `last_seen` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
     PRIMARY KEY (`openid`, `group_openid`),
     KEY `idx_member_groups_group` (`group_openid`, `last_seen`)
   ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci',
  'SELECT ''bot_member_groups 已存在'' AS msg'
);
PREPARE create_stmt FROM @create_sql;
EXECUTE create_stmt;
DEALLOCATE PREPARE create_stmt;

SET @sql := IF(
  (SELECT COUNT(*) FROM information_schema.`COLUMNS`
   WHERE `TABLE_SCHEMA` = DATABASE() AND `TABLE_NAME` = 'bot_member_groups' AND `COLUMN_NAME` = 'in_group') = 0,
  'ALTER TABLE `bot_member_groups` ADD COLUMN `in_group` TINYINT(1) NOT NULL DEFAULT 1',
  'SELECT ''in_group 已存在'' AS msg'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @sql := IF(
  (SELECT COUNT(*) FROM information_schema.`COLUMNS`
   WHERE `TABLE_SCHEMA` = DATABASE() AND `TABLE_NAME` = 'bot_member_groups' AND `COLUMN_NAME` = 'left_at') = 0,
  'ALTER TABLE `bot_member_groups` ADD COLUMN `left_at` DATETIME(3) DEFAULT NULL',
  'SELECT ''left_at 已存在'' AS msg'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- 老数据默认都算「在群」——退群状态只能靠之后的事件 / 同步对账来修正
UPDATE `bot_member_groups` SET `in_group` = 1 WHERE `in_group` IS NULL;

-- 核对：每个群在群 / 已退群人数
SELECT `group_openid`,
       SUM(`in_group` = 1) AS `in_group`,
       SUM(`in_group` = 0) AS `left_group`,
       COUNT(*) AS `known`
FROM `bot_member_groups` GROUP BY `group_openid` ORDER BY `known` DESC;
