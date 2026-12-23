-- 016 海龟汤（情境推理）：每开一局一行；status='playing' 的那行就是当前进行中的一局（幂等，重复执行安全）
CREATE TABLE IF NOT EXISTS `bot_soup_games` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,
  `scene_key` VARCHAR(255) NOT NULL,
  `puzzle_id` INT NOT NULL,
  `status` VARCHAR(16) NOT NULL DEFAULT 'playing',
  `started_by` VARCHAR(255) NOT NULL DEFAULT '',
  `started_by_name` VARCHAR(255) NOT NULL DEFAULT '',
  `solved_by` VARCHAR(255) NOT NULL DEFAULT '',
  `solved_by_name` VARCHAR(255) NOT NULL DEFAULT '',
  `questions` INT NOT NULL DEFAULT 0,
  `hints` INT NOT NULL DEFAULT 0,
  `day` VARCHAR(10) NOT NULL DEFAULT '',
  `finished_at` DATETIME(3) DEFAULT NULL,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  KEY `idx_soup_scene` (`scene_key`, `status`),
  KEY `idx_soup_day` (`day`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
