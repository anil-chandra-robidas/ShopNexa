-- Migration 015: Add checkout idempotency, coupon snapshot fields, and unique inventory movement ref
-- Justifications:
--   1. orders.idempotency_key + UNIQUE(customer_id, idempotency_key) prevents duplicate checkouts.
--   2. orders.coupon_id + orders.coupon_code preserve applied coupon history on orders.
--   3. inventory_movements UNIQUE(product_id, movement_type, reference_type, reference_id)
--      prevents duplicate sale/return stock adjustments for the same order atomically.

ALTER TABLE `orders`
  ADD COLUMN `coupon_id` INT NULL AFTER `order_number`,
  ADD COLUMN `coupon_code` VARCHAR(50) NULL AFTER `coupon_id`,
  ADD COLUMN `idempotency_key` VARCHAR(128) NULL AFTER `notes`,
  ADD KEY `idx_orders_coupon_id` (`coupon_id`),
  ADD UNIQUE KEY `uk_orders_customer_idempotency` (`customer_id`, `idempotency_key`),
  ADD CONSTRAINT `fk_orders_coupon`
    FOREIGN KEY (`coupon_id`) REFERENCES `coupons` (`id`)
    ON DELETE RESTRICT
    ON UPDATE CASCADE;

ALTER TABLE `inventory_movements`
  ADD UNIQUE KEY `uk_inventory_movements_unique_ref` (
    `product_id`,
    `movement_type`,
    `reference_type`,
    `reference_id`
  );
