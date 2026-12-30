-- Migration 009: Create inventory_movements table
-- Append-only ledger for transaction-safe stock operations.
-- purchase/sale/return require quantity > 0; adjustment allows positive or negative non-zero quantity.

CREATE TABLE IF NOT EXISTS `inventory_movements` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `product_id` INT NOT NULL,
  `movement_type` ENUM('purchase', 'sale', 'adjustment', 'return') NOT NULL,
  `quantity` INT NOT NULL,
  `reference_type` VARCHAR(50) NULL,
  `reference_id` INT NULL,
  `note` VARCHAR(500) NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_inventory_movements_product_id` (`product_id`),
  KEY `idx_inventory_movements_type` (`movement_type`),
  KEY `idx_inventory_movements_reference` (`reference_type`, `reference_id`),
  KEY `idx_inventory_movements_created_at` (`created_at`),
  CONSTRAINT `fk_inventory_movements_product`
    FOREIGN KEY (`product_id`) REFERENCES `products` (`id`)
    ON DELETE RESTRICT
    ON UPDATE CASCADE,
  CONSTRAINT `chk_inventory_movements_quantity`
    CHECK (
      (`movement_type` = 'adjustment' AND `quantity` <> 0)
      OR (`movement_type` <> 'adjustment' AND `quantity` > 0)
    )
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
