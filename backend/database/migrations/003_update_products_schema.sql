-- Migration 003: Update existing products table
-- Adds category_id (nullable FK to categories.id), updated_at, secondary indexes, and CHECK constraints.
-- Preserves all existing columns and records (price is already DECIMAL(10,2) NOT NULL).

ALTER TABLE `products`
  ADD COLUMN `category_id` INT NULL AFTER `stock`,
  ADD COLUMN `updated_at` TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP AFTER `created_at`,
  ADD KEY `idx_products_category_id` (`category_id`),
  ADD KEY `idx_products_name` (`name`),
  ADD CONSTRAINT `fk_products_category`
    FOREIGN KEY (`category_id`) REFERENCES `categories` (`id`)
    ON DELETE RESTRICT
    ON UPDATE CASCADE,
  ADD CONSTRAINT `chk_products_price_positive`
    CHECK (`price` > 0),
  ADD CONSTRAINT `chk_products_stock_non_negative`
    CHECK (`stock` IS NULL OR `stock` >= 0);
