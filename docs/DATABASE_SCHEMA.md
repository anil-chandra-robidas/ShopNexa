# ShopNexa — Database Schema Reference

**Database:** `shopnexa_db`  
**Engine:** `InnoDB` (all 15 tables)  
**Character Set / Collation:** `utf8mb4` / `utf8mb4_0900_ai_ci`  
**MySQL Version:** `8.0.46`  
**Last Validated:** 2026-12-28

---

## 1. Table Overview

| # | Table | Domain | Rows | Primary Key | Foreign Keys | Secondary / Unique Indexes | Check Constraints |
| --- | --- | --- | ---: | --- | ---: | ---: | ---: |
| 1 | `schema_migrations` | Migrations | `12` | `id` | `0` | `1` | `0` |
| 2 | `categories` | Catalog | `0` | `id` | `0` | `3` | `0` |
| 3 | `products` | Catalog | `3` | `id` | `1` | `2` | `2` |
| 4 | `customers` | Users | `0` | `id` | `0` | `3` | `0` |
| 5 | `carts` | Cart | `0` | `id` | `1` | `1` | `0` |
| 6 | `cart_items` | Cart | `0` | `id` | `2` | `2` | `1` |
| 7 | `orders` | Orders | `0` | `id` | `1` | `5` | `5` |
| 8 | `order_items` | Orders | `0` | `id` | `2` | `2` | `3` |
| 9 | `payments` | Payments | `0` | `id` | `1` | `3` | `1` |
| 10 | `shipments` | Shipping | `0` | `id` | `2` | `4` | `1` |
| 11 | `inventory_movements` | Inventory | `0` | `id` | `1` | `4` | `1` |
| 12 | `product_reviews` | Reviews | `0` | `id` | `2` | `3` | `1` |
| 13 | `coupons` | Promotions | `0` | `id` | `0` | `2` | `6` |
| 14 | `wishlists` | Wishlist | `0` | `id` | `1` | `1` | `0` |
| 15 | `wishlist_items` | Wishlist | `0` | `id` | `2` | `2` | `0` |

**Totals:** `15` tables · `16` foreign keys · `53` indexes (including PKs, `0` duplicate indexes) · `21` check constraints · `0` `FLOAT`/`DOUBLE` columns.

---

## 2. Phase 14 Index Coverage Review

| Requested Index Target | Actual Index Covering It | Notes |
| --- | --- | --- |
| `products.category_id` | `idx_products_category_id` (`category_id`) | Reused by `fk_products_category`. |
| `products.name` | `idx_products_name` (`name`) | Non-unique BTREE index. |
| `categories.slug` | `uk_categories_slug` (`slug`) | `UNIQUE` index; no duplicate non-unique index created. |
| `categories.status` | `idx_categories_status` (`status`) | Non-unique BTREE index. |
| `orders.customer_id` | `idx_orders_customer_id` (`customer_id`) | Reused by `fk_orders_customer`. |
| `orders.order_status` | `idx_orders_order_status` (`order_status`) | Non-unique BTREE index. |
| `order_items.order_id` | `idx_order_items_order_id` (`order_id`) | Reused by `fk_order_items_order`. |
| `cart_items.cart_id` | `uk_cart_items_cart_product` (`cart_id, product_id`) | Leftmost prefix covers `cart_id` & FK; avoids duplicate index. |
| `payments.order_id` | `idx_payments_order_id` (`order_id`) | Reused by `fk_payments_order`. |
| `inventory_movements.product_id` | `idx_inventory_movements_product_id` (`product_id`) | Reused by `fk_inventory_movements_product`. |

---

## 3. Exact `SHOW CREATE TABLE` Definitions

### `categories`

```sql
CREATE TABLE `categories` (
  `id` int NOT NULL AUTO_INCREMENT,
  `name` varchar(150) NOT NULL,
  `slug` varchar(180) NOT NULL,
  `description` text,
  `status` enum('active','inactive') NOT NULL DEFAULT 'active',
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_categories_name` (`name`),
  UNIQUE KEY `uk_categories_slug` (`slug`),
  KEY `idx_categories_status` (`status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
```

### `products`

```sql
CREATE TABLE `products` (
  `id` int NOT NULL AUTO_INCREMENT,
  `name` varchar(255) NOT NULL,
  `price` decimal(10,2) NOT NULL,
  `stock` int DEFAULT '0',
  `category_id` int DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_products_category_id` (`category_id`),
  KEY `idx_products_name` (`name`),
  CONSTRAINT `fk_products_category` FOREIGN KEY (`category_id`) REFERENCES `categories` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `chk_products_price_positive` CHECK ((`price` > 0)),
  CONSTRAINT `chk_products_stock_non_negative` CHECK (((`stock` is null) or (`stock` >= 0)))
) ENGINE=InnoDB AUTO_INCREMENT=7 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
```

### `customers`

```sql
CREATE TABLE `customers` (
  `id` int NOT NULL AUTO_INCREMENT,
  `name` varchar(150) NOT NULL,
  `email` varchar(255) NOT NULL,
  `phone` varchar(30) DEFAULT NULL,
  `password_hash` varchar(255) NOT NULL,
  `status` enum('active','inactive','suspended') NOT NULL DEFAULT 'active',
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_customers_email` (`email`),
  KEY `idx_customers_phone` (`phone`),
  KEY `idx_customers_status` (`status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
```

### `carts`

```sql
CREATE TABLE `carts` (
  `id` int NOT NULL AUTO_INCREMENT,
  `customer_id` int NOT NULL,
  `status` enum('active','converted','abandoned') NOT NULL DEFAULT 'active',
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_carts_customer_status` (`customer_id`,`status`),
  CONSTRAINT `fk_carts_customer` FOREIGN KEY (`customer_id`) REFERENCES `customers` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
```

### `cart_items`

```sql
CREATE TABLE `cart_items` (
  `id` int NOT NULL AUTO_INCREMENT,
  `cart_id` int NOT NULL,
  `product_id` int NOT NULL,
  `quantity` int NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_cart_items_cart_product` (`cart_id`,`product_id`),
  KEY `idx_cart_items_product_id` (`product_id`),
  CONSTRAINT `fk_cart_items_cart` FOREIGN KEY (`cart_id`) REFERENCES `carts` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_cart_items_product` FOREIGN KEY (`product_id`) REFERENCES `products` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `chk_cart_items_quantity_positive` CHECK ((`quantity` > 0))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
```

### `orders`

```sql
CREATE TABLE `orders` (
  `id` int NOT NULL AUTO_INCREMENT,
  `customer_id` int NOT NULL,
  `order_number` varchar(50) NOT NULL,
  `subtotal` decimal(12,2) NOT NULL DEFAULT '0.00',
  `discount` decimal(12,2) NOT NULL DEFAULT '0.00',
  `shipping_cost` decimal(12,2) NOT NULL DEFAULT '0.00',
  `total_amount` decimal(12,2) NOT NULL DEFAULT '0.00',
  `order_status` enum('pending','confirmed','processing','shipped','delivered','cancelled','refunded') NOT NULL DEFAULT 'pending',
  `payment_status` enum('unpaid','pending','paid','failed','partially_refunded','refunded') NOT NULL DEFAULT 'unpaid',
  `shipping_address` text NOT NULL,
  `notes` text,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_orders_order_number` (`order_number`),
  KEY `idx_orders_customer_id` (`customer_id`),
  KEY `idx_orders_order_status` (`order_status`),
  KEY `idx_orders_payment_status` (`payment_status`),
  KEY `idx_orders_created_at` (`created_at`),
  CONSTRAINT `fk_orders_customer` FOREIGN KEY (`customer_id`) REFERENCES `customers` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `chk_orders_discount_lte_subtotal` CHECK ((`discount` <= `subtotal`)),
  CONSTRAINT `chk_orders_discount_non_negative` CHECK ((`discount` >= 0)),
  CONSTRAINT `chk_orders_shipping_non_negative` CHECK ((`shipping_cost` >= 0)),
  CONSTRAINT `chk_orders_subtotal_non_negative` CHECK ((`subtotal` >= 0)),
  CONSTRAINT `chk_orders_total_non_negative` CHECK ((`total_amount` >= 0))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
```

### `order_items`

```sql
CREATE TABLE `order_items` (
  `id` int NOT NULL AUTO_INCREMENT,
  `order_id` int NOT NULL,
  `product_id` int NOT NULL,
  `product_name` varchar(255) NOT NULL,
  `unit_price` decimal(10,2) NOT NULL,
  `quantity` int NOT NULL,
  `subtotal` decimal(12,2) NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_order_items_order_id` (`order_id`),
  KEY `idx_order_items_product_id` (`product_id`),
  CONSTRAINT `fk_order_items_order` FOREIGN KEY (`order_id`) REFERENCES `orders` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_order_items_product` FOREIGN KEY (`product_id`) REFERENCES `products` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `chk_order_items_quantity_positive` CHECK ((`quantity` > 0)),
  CONSTRAINT `chk_order_items_subtotal_non_negative` CHECK ((`subtotal` >= 0)),
  CONSTRAINT `chk_order_items_unit_price_non_negative` CHECK ((`unit_price` >= 0))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
```

### `payments`

```sql
CREATE TABLE `payments` (
  `id` int NOT NULL AUTO_INCREMENT,
  `order_id` int NOT NULL,
  `payment_method` varchar(50) NOT NULL,
  `transaction_id` varchar(150) DEFAULT NULL,
  `amount` decimal(12,2) NOT NULL,
  `payment_status` enum('pending','authorized','paid','failed','cancelled','refunded','partially_refunded') NOT NULL DEFAULT 'pending',
  `paid_at` timestamp NULL DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_payments_transaction_id` (`transaction_id`),
  KEY `idx_payments_order_id` (`order_id`),
  KEY `idx_payments_status` (`payment_status`),
  CONSTRAINT `fk_payments_order` FOREIGN KEY (`order_id`) REFERENCES `orders` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `chk_payments_amount_positive` CHECK ((`amount` > 0))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
```

> **PCI Note:** `payments` intentionally excludes card numbers, expiration dates, and CVV fields. Store gateway tokens/transaction IDs only.

### `shipments`

```sql
CREATE TABLE `shipments` (
  `id` int NOT NULL AUTO_INCREMENT,
  `order_id` int NOT NULL,
  `customer_id` int NOT NULL,
  `courier_name` varchar(120) DEFAULT NULL,
  `tracking_number` varchar(120) DEFAULT NULL,
  `shipping_status` enum('pending','packed','shipped','in_transit','out_for_delivery','delivered','failed','returned','cancelled') NOT NULL DEFAULT 'pending',
  `shipped_at` timestamp NULL DEFAULT NULL,
  `delivered_at` timestamp NULL DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_shipments_tracking_number` (`tracking_number`),
  KEY `idx_shipments_order_id` (`order_id`),
  KEY `idx_shipments_customer_id` (`customer_id`),
  KEY `idx_shipments_status` (`shipping_status`),
  CONSTRAINT `fk_shipments_customer` FOREIGN KEY (`customer_id`) REFERENCES `customers` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `fk_shipments_order` FOREIGN KEY (`order_id`) REFERENCES `orders` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `chk_shipments_delivery_after_shipped` CHECK (((`delivered_at` is null) or (`shipped_at` is null) or (`delivered_at` >= `shipped_at`)))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
```

### `inventory_movements`

```sql
CREATE TABLE `inventory_movements` (
  `id` int NOT NULL AUTO_INCREMENT,
  `product_id` int NOT NULL,
  `movement_type` enum('purchase','sale','adjustment','return') NOT NULL,
  `quantity` int NOT NULL,
  `reference_type` varchar(50) DEFAULT NULL,
  `reference_id` int DEFAULT NULL,
  `note` varchar(500) DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_inventory_movements_product_id` (`product_id`),
  KEY `idx_inventory_movements_type` (`movement_type`),
  KEY `idx_inventory_movements_reference` (`reference_type`,`reference_id`),
  KEY `idx_inventory_movements_created_at` (`created_at`),
  CONSTRAINT `fk_inventory_movements_product` FOREIGN KEY (`product_id`) REFERENCES `products` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `chk_inventory_movements_quantity` CHECK ((((`movement_type` = _utf8mb4'adjustment') and (`quantity` <> 0)) or ((`movement_type` <> _utf8mb4'adjustment') and (`quantity` > 0))))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
```

### `product_reviews`

```sql
CREATE TABLE `product_reviews` (
  `id` int NOT NULL AUTO_INCREMENT,
  `product_id` int NOT NULL,
  `customer_id` int NOT NULL,
  `rating` tinyint unsigned NOT NULL,
  `review` text,
  `status` enum('pending','approved','rejected','hidden') NOT NULL DEFAULT 'pending',
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_product_reviews_product_customer` (`product_id`,`customer_id`),
  KEY `idx_product_reviews_customer_id` (`customer_id`),
  KEY `idx_product_reviews_status` (`status`),
  CONSTRAINT `fk_product_reviews_customer` FOREIGN KEY (`customer_id`) REFERENCES `customers` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_product_reviews_product` FOREIGN KEY (`product_id`) REFERENCES `products` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `chk_product_reviews_rating_range` CHECK ((`rating` between 1 and 5))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
```

### `coupons`

```sql
CREATE TABLE `coupons` (
  `id` int NOT NULL AUTO_INCREMENT,
  `code` varchar(50) NOT NULL,
  `discount_type` enum('percentage','fixed') NOT NULL,
  `discount_value` decimal(10,2) NOT NULL,
  `minimum_order_amount` decimal(12,2) NOT NULL DEFAULT '0.00',
  `maximum_discount` decimal(12,2) DEFAULT NULL,
  `starts_at` datetime DEFAULT NULL,
  `expires_at` datetime DEFAULT NULL,
  `usage_limit` int unsigned DEFAULT NULL,
  `used_count` int unsigned NOT NULL DEFAULT '0',
  `status` enum('active','inactive','expired') NOT NULL DEFAULT 'active',
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_coupons_code` (`code`),
  KEY `idx_coupons_status_dates` (`status`,`starts_at`,`expires_at`),
  CONSTRAINT `chk_coupons_date_window` CHECK (((`expires_at` is null) or (`starts_at` is null) or (`expires_at` > `starts_at`))),
  CONSTRAINT `chk_coupons_discount_value_positive` CHECK ((`discount_value` > 0)),
  CONSTRAINT `chk_coupons_max_discount_non_negative` CHECK (((`maximum_discount` is null) or (`maximum_discount` >= 0))),
  CONSTRAINT `chk_coupons_min_order_non_negative` CHECK ((`minimum_order_amount` >= 0)),
  CONSTRAINT `chk_coupons_percentage_cap` CHECK (((`discount_type` <> _utf8mb4'percentage') or (`discount_value` <= 100))),
  CONSTRAINT `chk_coupons_usage_within_limit` CHECK (((`usage_limit` is null) or (`used_count` <= `usage_limit`)))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
```

### `wishlists`

```sql
CREATE TABLE `wishlists` (
  `id` int NOT NULL AUTO_INCREMENT,
  `customer_id` int NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_wishlists_customer_id` (`customer_id`),
  CONSTRAINT `fk_wishlists_customer` FOREIGN KEY (`customer_id`) REFERENCES `customers` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
```

### `wishlist_items`

```sql
CREATE TABLE `wishlist_items` (
  `id` int NOT NULL AUTO_INCREMENT,
  `wishlist_id` int NOT NULL,
  `product_id` int NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_wishlist_items_wishlist_product` (`wishlist_id`,`product_id`),
  KEY `idx_wishlist_items_product_id` (`product_id`),
  CONSTRAINT `fk_wishlist_items_product` FOREIGN KEY (`product_id`) REFERENCES `products` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_wishlist_items_wishlist` FOREIGN KEY (`wishlist_id`) REFERENCES `wishlists` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
```

### `schema_migrations`

```sql
CREATE TABLE `schema_migrations` (
  `id` int NOT NULL AUTO_INCREMENT,
  `migration_name` varchar(255) NOT NULL,
  `executed_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_schema_migrations_name` (`migration_name`)
) ENGINE=InnoDB AUTO_INCREMENT=13 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
```

---

## 4. Reference Pattern: Transaction-Safe Stock Deduction (Parameterized SQL)

When implementing orders in application code later, deduct stock and log `inventory_movements` inside a single InnoDB transaction using parameterized queries:

```sql
-- 1. Begin transaction
START TRANSACTION;

-- 2. Atomically lock and decrement stock only if sufficient inventory exists
UPDATE products
SET stock = stock - ?
WHERE id = ? AND stock >= ?;
-- Verify affectedRows === 1; otherwise ROLLBACK (insufficient stock or missing product).

-- 3. Record immutable inventory ledger entry
INSERT INTO inventory_movements (product_id, movement_type, quantity, reference_type, reference_id, note)
VALUES (?, 'sale', ?, 'order', ?, ?);

-- 4. Commit only after order, order_items, and inventory updates succeed
COMMIT;
```
