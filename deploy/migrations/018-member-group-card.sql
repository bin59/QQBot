-- QQBot 增量迁移：群名片按群单独记（2.68）
--
-- 背景：同一个人在不同群的群名片不一样（比如 A 群叫「南瓜」、B 群叫「南瓜头」），
--       以前只在 bot_members.group_name 里存一个全局名，换群就互相覆盖。
-- 新增列（bot_member_groups）：
--   group_card   本群的群名片（只从本群的消息 / 官方名单 / Q群导入 来写）
--
-- 全新部署直接用 deploy/schema.sql，不用跑本文件；老库跑一次即可（启动时也会自动补列并回填）。
-- 用法：mysql -u qqbot -p qqbot < deploy/migrations/018-member-group-card.sql
-- 幂等：先查 information_schema 再动态执行，重复执行只打印「已存在」。

SET NAMES utf8mb4;

-- member_groups.group_card
SET @sql := IF(
  (SELECT COUNT(*) FROM information_schema.`COLUMNS`
   WHERE `TABLE_SCHEMA` = DATABASE() AND `TABLE_NAME` = 'bot_member_groups' AND `COLUMN_NAME` = 'group_card') = 0,
  'ALTER TABLE `bot_member_groups` ADD COLUMN `group_card` VARCHAR(255) NOT NULL DEFAULT ''''',
  'SELECT ''bot_member_groups.group_card 已存在'' AS msg'
);
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- 回填 1：最近说话的群用 bot_members.group_name
UPDATE `bot_member_groups` mg
JOIN `bot_members` m ON m.`openid` = mg.`openid`
SET mg.`group_card` = m.`group_name`
WHERE mg.`group_card` = '' AND m.`group_name` <> ''
  AND m.`last_group_openid` = mg.`group_openid`;

-- 回填 2：其它群从历史群消息里取最后一次说的名字
UPDATE `bot_member_groups` mg
JOIN (
  SELECT `user_openid`, `group_openid`,
         SUBSTRING_INDEX(GROUP_CONCAT(`author_name` ORDER BY `received_at` DESC, `id` DESC SEPARATOR '\x1f'), '\x1f', 1) AS `card`
  FROM `bot_messages`
  WHERE `scene` = 'group' AND `author_name` <> '' AND `group_openid` <> '' AND `user_openid` <> ''
  GROUP BY `user_openid`, `group_openid`
) x ON x.`user_openid` = mg.`openid` AND x.`group_openid` = mg.`group_openid`
SET mg.`group_card` = x.`card`
WHERE mg.`group_card` = '';