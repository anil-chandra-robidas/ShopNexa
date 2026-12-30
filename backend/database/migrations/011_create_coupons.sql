-- Migration 011: Create coupons table
-- Unique coupon code, percentage/fixed validation, date window & usage limit checks.

CREATE TABLE IF NOT EXISTS `coupons` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `code` VARCHAR(50) NOT NULL,
  `discount_type` ENUM('percentage', 'fixed') NOT NULL,
  `discount_value` DECIMAL(10,2) NOT NULL,
  `minimum_order_amount` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  `maximum_discount` DECIMAL(12,2) NULL DEFAULT NULL,
  `starts_at` DATETIME NULL DEFAULT NULL,
  `expires_at` DATETIME NULL DEFAULT NULL,
  `usage_limit` INT UNSIGNED NULL DEFAULT NULL,
  `used_count` INT UNSIGNED NOT NULL DEFAULT 0,
  `status` ENUM('active', 'inactive', 'expired') NOT NULL DEFAULT 'active',
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_coupons_code` (`code`),
  KEY `idx_coupons_status_dates` (`status`, `starts_at`, `expires_at`),
  CONSTRAINT `chk_coupons_discount_value_positive`
    CHECK (`discount_value` > 0),
  CONSTRAINT `chk_coupons_percentage_cap`
    CHECK (`discount_type` <> 'percentage' OR `discount_value` <= 100),
  CONSTRAINT `chk_coupons_min_order_non_negative`
    CHECK (`minimum_order_amount` >= 0),
  CONSTRAINT `chk_coupons_max_discount_non_negative`
    CHECK (`maximum_discount` IS NULL OR `maximum_discount` >= 0),
  CONSTRAINT `chk_coupons_date_window`
    CHECK (`expires_at` IS NULL OR `starts_at` IS NULL OR `expires_at` > `starts_at`),
  CONSTRAINT `chk_coupons_usage_within_limit`
    CHECK (`usage_limit` IS NULL OR `used_count` <= `usage_limit`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
