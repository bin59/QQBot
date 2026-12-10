-- 013 图库：早安 / 晚安配图池（幂等，重复执行安全）
-- path 存相对路径（/greetings/xxx.webp）或完整外链；
-- 发送时相对路径会拼上 bot_settings 里的 media_base。

CREATE TABLE IF NOT EXISTS `bot_greeting_images` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,
  `kind` VARCHAR(16) NOT NULL DEFAULT 'both',
  `path` VARCHAR(500) NOT NULL,
  `width` INT NOT NULL DEFAULT 0,
  `height` INT NOT NULL DEFAULT 0,
  `bytes` INT NOT NULL DEFAULT 0,
  `enabled` TINYINT NOT NULL DEFAULT 1,
  `use_count` INT NOT NULL DEFAULT 0,
  `last_used_at` DATETIME(3) NULL DEFAULT NULL,
  `created_by` VARCHAR(255) NOT NULL DEFAULT '',
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  KEY `idx_greeting_pick` (`enabled`, `kind`, `last_used_at`),
  KEY `idx_greeting_path` (`path`(191))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
