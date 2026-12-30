# ShopNexa — Database Audit Report (Phase 1 Baseline)

**Audit Date:** 2026-12-28  
**Database:** `shopnexa_db`  
**Mode:** Read-only inspection (no schema or data modifications performed during audit)

---

## 1. Environment & Server Metadata

| Property | Value |
| --- | --- |
| MySQL Version | `8.0.46` |
| Active Database | `shopnexa_db` |
| Default Storage Engine | `InnoDB` |
| Character Set | `utf8mb4` |
| Collation | `utf8mb4_0900_ai_ci` |
| Time Zone | `SYSTEM` |
| SQL Mode | `IGNORE_SPACE,ONLY_FULL_GROUP_BY,STRICT_TRANS_TABLES,NO_ZERO_IN_DATE,NO_ZERO_DATE,ERROR_FOR_DIVISION_BY_ZERO,NO_ENGINE_SUBSTITUTION` |

> **Compatibility Note:** MySQL `8.0.46` enforces `CHECK` constraints, supports InnoDB foreign keys, transactional DDL for supported operations (though MySQL DDL causes implicit commits), and `utf8mb4_0900_ai_ci` collation.

---

## 2. Existing Tables Summary

| Table Name | Type | Engine | Collation | Exact Rows | Auto Increment | Created At (UTC) | Last Updated (UTC) |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `products` | `BASE TABLE` | `InnoDB` | `utf8mb4_0900_ai_ci` | `3` | `7` | `2026-12-27T18:33:40.000Z` | `2026-12-28T08:34:03.000Z` |

**Missing expected tables:** `schema_migrations`, `categories`, `customers`, `carts`, `cart_items`, `orders`, `order_items`, `payments`, `shipments`, `inventory_movements`, `product_reviews`, `coupons`, `wishlists`, `wishlist_items`.

---

## 3. Detailed Table Inspection: `products`

### Columns

| # | Column | Type | Nullable | Default | Extra | Key |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | `id` | `int` | `NO` | `NULL` | `auto_increment` | `PRI` |
| 2 | `name` | `varchar(255)` | `NO` | `NULL` | | |
| 3 | `price` | `decimal(10,2)` | `NO` | `NULL` | | |
| 4 | `stock` | `int` | `YES` | `0` | | |
| 5 | `created_at` | `timestamp` | `YES` | `CURRENT_TIMESTAMP` | `DEFAULT_GENERATED` | |

### Constraints, Indexes & Relationships

- **Primary Key:** `PRIMARY (id)`
- **Unique Constraints:** None (other than `PRIMARY`)
- **Foreign Keys:** None
- **Secondary Indexes:** None
- **Check Constraints:** None

### Original `SHOW CREATE TABLE`

```sql
CREATE TABLE `products` (
  `id` int NOT NULL AUTO_INCREMENT,
  `name` varchar(255) NOT NULL,
  `price` decimal(10,2) NOT NULL,
  `stock` int DEFAULT '0',
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=7 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
```

### Existing Records Snapshot (Preservation Baseline)

| `id` | `name` | `price` | `stock` | `created_at` (UTC) |
| --- | --- | --- | --- | --- |
| `2` | `Gaming Mouse` | `1500.00` | `20` | `2026-12-28T06:36:49.000Z` |
| `3` | `Man Wood` | `20.00` | `10` | `2026-12-28T06:51:02.000Z` |
| `5` | `ShopNexa Test Product` | `1500.00` | `25` | `2026-12-28T08:26:03.000Z` |

All 3 records have non-empty names, positive `DECIMAL(10,2)` prices, and non-negative integer stock values. No duplicate names or invalid records exist. Gaps in `id` (`1`, `4`, `6`) reflect prior test deletions (`AUTO_INCREMENT = 7`).

---

## 4. Relationships & Migration History

- **Relationships:** None exist currently.
- **Migration History:** No `schema_migrations` table exists, and no `backend/database/migrations/` directory exists in the repository.

---

## 5. Audit Findings & Schema Gaps

| Area | Status | Details |
| --- | --- | --- |
| `products.price` type | OK | Already `DECIMAL(10,2) NOT NULL` (not `FLOAT`/`DOUBLE`). |
| `products.category_id` | Missing | Required `INT NULL` FK referencing `categories(id)`. |
| `products.updated_at` | Missing | Required `TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP`. |
| `products.stock` nullability | Warning | Currently `NULL` allowed (default `0`). Existing rows are all non-null; keep existing column intact and add `CHECK (stock >= 0)`. |
| `products` indexes | Missing | No secondary index on `name` or `category_id`. |
| `products` check constraints | Missing | No DB-level `CHECK` for `price > 0` or `stock >= 0`. |
| Unsafe conflicts | None | No conflicting tables, columns, or invalid records block migration. |
| All other e-commerce tables | Missing | Phases 2–13 and 16 tables need to be created sequentially. |
