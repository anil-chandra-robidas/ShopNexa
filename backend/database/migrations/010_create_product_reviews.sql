-- Migration 010: Create product_reviews table
-- Enforces rating between 1 and 5, one review per customer per product.
-- uk_product_reviews_product_customer(product_id, customer_id) covers product_id FK & queries.

CREATE TABLE IF NOT EXISTS `product_reviews` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `product_id` INT NOT NULL,
  `customer_id` INT NOT NULL,
  `rating` TINYINT UNSIGNED NOT NULL,
  `review` TEXT NULL,
  `status` ENUM('pending', 'approved', 'rejected', 'hidden') NOT NULL DEFAULT 'pending',
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_product_reviews_product_customer` (`product_id`, `customer_id`),
  KEY `idx_product_reviews_customer_id` (`customer_id`),
  KEY `idx_product_reviews_status` (`status`),
  CONSTRAINT `fk_product_reviews_product`
    FOREIGN KEY (`product_id`) REFERENCES `products` (`id`)
    ON DELETE CASCADE
    ON UPDATE CASCADE,
  CONSTRAINT `fk_product_reviews_customer`
    FOREIGN KEY (`customer_id`) REFERENCES `customers` (`id`)
    ON DELETE CASCADE
    ON UPDATE CASCADE,
  CONSTRAINT `chk_product_reviews_rating_range`
    CHECK (`rating` BETWEEN 1 AND 5)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
