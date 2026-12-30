-- Migration 008: Create shipments table
-- Tracks fulfillment, courier, and delivery timeline per order.

CREATE TABLE IF NOT EXISTS `shipments` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `order_id` INT NOT NULL,
  `customer_id` INT NOT NULL,
  `courier_name` VARCHAR(120) NULL,
  `tracking_number` VARCHAR(120) NULL,
  `shipping_status` ENUM('pending', 'packed', 'shipped', 'in_transit', 'out_for_delivery', 'delivered', 'failed', 'returned', 'cancelled') NOT NULL DEFAULT 'pending',
  `shipped_at` TIMESTAMP NULL DEFAULT NULL,
  `delivered_at` TIMESTAMP NULL DEFAULT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_shipments_tracking_number` (`tracking_number`),
  KEY `idx_shipments_order_id` (`order_id`),
  KEY `idx_shipments_customer_id` (`customer_id`),
  KEY `idx_shipments_status` (`shipping_status`),
  CONSTRAINT `fk_shipments_order`
    FOREIGN KEY (`order_id`) REFERENCES `orders` (`id`)
    ON DELETE RESTRICT
    ON UPDATE CASCADE,
  CONSTRAINT `fk_shipments_customer`
    FOREIGN KEY (`customer_id`) REFERENCES `customers` (`id`)
    ON DELETE RESTRICT
    ON UPDATE CASCADE,
  CONSTRAINT `chk_shipments_delivery_after_shipped`
    CHECK (`delivered_at` IS NULL OR `shipped_at` IS NULL OR `delivered_at` >= `shipped_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
