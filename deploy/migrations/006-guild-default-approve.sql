-- QQBot 增量迁移：公会默认加入方式改为审批制（2.23 → 2.24）
-- 全新部署直接用 deploy/schema.sql，老库跑一次本文件即可。
--
-- 用法：
--   mysql -u qqbot -p qqbot < deploy/migrations/006-guild-default-approve.sql
--
-- 只改「以后新建公会」的默认值，不动已有公会当前的加入方式。
-- 程序建会时也会显式写 join_mode='approve'，所以即使漏跑本文件也一样生效。
-- 重复执行安全（把列改成同一个定义，不改动已有数据）。

SET NAMES utf8mb4;

ALTER TABLE `bot_guilds`
  MODIFY COLUMN `join_mode` VARCHAR(10) NOT NULL DEFAULT 'approve';
