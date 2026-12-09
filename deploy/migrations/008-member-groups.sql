-- QQBot 增量迁移：群友归属（2.27 → 2.28）
-- 群里要区分「这个人在哪个群说过话」和「私聊过没有」，所以拆出两张表：
--   bot_member_groups  一个人 × 一个群 一行，记各自发言数与首末活跃时间
--   bot_groups         群目录（群名靠官方接口刷新，拿不到就用尾号兜底）
--
-- 全新部署直接用 deploy/schema.sql，不用跑本文件；老库跑一次即可。
--
-- 用法：
--   mysql -u qqbot -p qqbot < deploy/migrations/008-member-groups.sql
--
-- 两张表都是 CREATE TABLE IF NOT EXISTS；回填从 bot_messages 聚合，用 bot_meta 标记幂等，
-- 重复执行不会重复累加。程序启动时也会自动建表并回填一次，一般不用手工跑。

SET NAMES utf8mb4;

CREATE TABLE IF NOT EXISTS `bot_member_groups` (
  `openid` VARCHAR(255) NOT NULL,
  `group_openid` VARCHAR(255) NOT NULL,
  `message_count` INT NOT NULL DEFAULT 0,
  `first_seen` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `last_seen` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`openid`, `group_openid`),
  KEY `idx_member_groups_group` (`group_openid`, `last_seen`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `bot_groups` (
  `group_openid` VARCHAR(255) NOT NULL,
  `name` VARCHAR(255) NOT NULL DEFAULT '',
  `last_seen` DATETIME(3) DEFAULT NULL,
  `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`group_openid`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 从历史消息回填（幂等：已跑过就跳过）
SET @mg_done := (SELECT COUNT(*) FROM `bot_meta` WHERE `k` = 'member_groups_v1');
SET @mg_sql := IF(
  @mg_done > 0,
  'SELECT ''member_groups_v1 已回填，跳过'' AS msg',
  'INSERT INTO `bot_member_groups` (`openid`, `group_openid`, `message_count`, `first_seen`, `last_seen`)
     SELECT `user_openid`, `group_openid`, COUNT(*), MIN(`received_at`), MAX(`received_at`)
     FROM `bot_messages`
     WHERE `scene` = ''group'' AND `group_openid` <> '''' AND `user_openid` <> ''''
     GROUP BY `user_openid`, `group_openid`
     ON DUPLICATE KEY UPDATE
       `message_count` = VALUES(`message_count`),
       `first_seen` = LEAST(`first_seen`, VALUES(`first_seen`)),
       `last_seen` = GREATEST(`last_seen`, VALUES(`last_seen`))'
);
PREPARE mg_stmt FROM @mg_sql;
EXECUTE mg_stmt;
DEALLOCATE PREPARE mg_stmt;

SET @mg_group_done := (SELECT COUNT(*) FROM `bot_meta` WHERE `k` = 'member_groups_v1');
SET @mg_group_sql := IF(
  @mg_group_done > 0,
  'SELECT ''群目录已回填，跳过'' AS msg',
  'INSERT INTO `bot_groups` (`group_openid`, `last_seen`)
     SELECT `group_openid`, MAX(`received_at`) FROM `bot_messages`
     WHERE `group_openid` <> '''' GROUP BY `group_openid`
     ON DUPLICATE KEY UPDATE `last_seen` = GREATEST(`last_seen`, VALUES(`last_seen`))'
);
PREPARE mg_group_stmt FROM @mg_group_sql;
EXECUTE mg_group_stmt;
DEALLOCATE PREPARE mg_group_stmt;

-- 发送目标里人工填的标签先当群名（官方接口刷新会覆盖）
UPDATE `bot_groups` g
JOIN `bot_send_targets` t ON t.`scene` = 'group' AND t.`openid` = g.`group_openid`
SET g.`name` = t.`label`
WHERE g.`name` = '' AND t.`label` <> '';

INSERT INTO `bot_meta` (`k`, `v`) VALUES ('member_groups_v1', '1')
ON DUPLICATE KEY UPDATE `v` = '1';

-- 核对：每个群有多少人、多少条发言
SELECT `group_openid`, COUNT(*) AS `members`, SUM(`message_count`) AS `messages`
FROM `bot_member_groups` GROUP BY `group_openid` ORDER BY `messages` DESC;
