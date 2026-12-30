# ShopNexa — Database Migration & Validation Report

**Execution Date:** 2026-12-28  
**Database:** `shopnexa_db` (MySQL `8.0.46`)  
**Migration Directory:** [backend/database/migrations](file:///D:/shopnexa/backend/database/migrations)  
**Application Code Modified:** **None** (controllers, services, repositories, routes, `package.json`, and `frontend/` were left untouched).

---

## 1. Executed Migrations Ledger

All 12 sequential native SQL migrations were executed against live `shopnexa_db` and recorded in `schema_migrations`.

| ID | Migration File | Statements | Duration (ms) | Executed At (UTC) | Status |
| ---: | --- | ---: | ---: | --- | --- |
| 1 | [001_create_schema_migrations.sql](file:///D:/shopnexa/backend/database/migrations/001_create_schema_migrations.sql) | 1 | 60 | `2026-12-28T16:39:42.000Z` | Executed |
| 2 | [002_create_categories.sql](file:///D:/shopnexa/backend/database/migrations/002_create_categories.sql) | 1 | 37 | `2026-12-28T16:39:42.000Z` | Executed |
| 3 | [003_update_products_schema.sql](file:///D:/shopnexa/backend/database/migrations/003_update_products_schema.sql) | 1 | 85 | `2026-12-28T16:39:42.000Z` | Executed |
| 4 | [004_create_customers.sql](file:///D:/shopnexa/backend/database/migrations/004_create_customers.sql) | 1 | 30 | `2026-12-28T16:39:42.000Z` | Executed |
| 5 | [005_create_carts.sql](file:///D:/shopnexa/backend/database/migrations/005_create_carts.sql) | 2 | 61 | `2026-12-28T16:39:43.000Z` | Executed |
| 6 | [006_create_orders.sql](file:///D:/shopnexa/backend/database/migrations/006_create_orders.sql) | 2 | 91 | `2026-12-28T16:39:43.000Z` | Executed |
| 7 | [007_create_payments.sql](file:///D:/shopnexa/backend/database/migrations/007_create_payments.sql) | 1 | 32 | `2026-12-28T16:39:43.000Z` | Executed |
| 8 | [008_create_shipments.sql](file:///D:/shopnexa/backend/database/migrations/008_create_shipments.sql) | 1 | 39 | `2026-12-28T16:39:43.000Z` | Executed |
| 9 | [009_create_inventory_movements.sql](file:///D:/shopnexa/backend/database/migrations/009_create_inventory_movements.sql) | 1 | 37 | `2026-12-28T16:39:43.000Z` | Executed |
| 10 | [010_create_product_reviews.sql](file:///D:/shopnexa/backend/database/migrations/010_create_product_reviews.sql) | 1 | 54 | `2026-12-28T16:39:43.000Z` | Executed |
| 11 | [011_create_coupons.sql](file:///D:/shopnexa/backend/database/migrations/011_create_coupons.sql) | 1 | 55 | `2026-12-28T16:39:43.000Z` | Executed |
| 12 | [012_create_wishlists.sql](file:///D:/shopnexa/backend/database/migrations/012_create_wishlists.sql) | 2 | 63 | `2026-12-28T16:39:43.000Z` | Executed |

**Idempotency Verification:** A second run of the migration runner immediately followed and reported `skipped (already executed)` for all 12 migrations (`0` re-executions, `0` errors).

---

## 2. Existing Data Preservation Check (`products`)

No tables were dropped, truncated, or reset. Comparison before and after migration `003_update_products_schema.sql`:

| `id` | `name` | `price` | `stock` | `category_id` (new) | `created_at` (preserved) | `updated_at` (new) |
| ---: | --- | ---: | ---: | --- | --- | --- |
| `2` | `Gaming Mouse` | `1500.00` | `20` | `NULL` | `2026-12-28T06:36:49.000Z` | `2026-12-28T16:39:42.000Z` |
| `3` | `Man Wood` | `20.00` | `10` | `NULL` | `2026-12-28T06:51:02.000Z` | `2026-12-28T16:39:42.000Z` |
| `5` | `ShopNexa Test Product` | `1500.00` | `25` | `NULL` | `2026-12-28T08:26:03.000Z` | `2026-12-28T16:39:42.000Z` |

All `3` pre-existing rows remain intact with `AUTO_INCREMENT = 7` preserved.

---

## 3. Phase 17 Validation Results

| Check | Result | Status |
| --- | --- | --- |
| `SHOW TABLES` | `15` tables present (14 e-commerce + `schema_migrations`) | PASS |
| `DESCRIBE` & `SHOW CREATE TABLE` | Captured & documented for all `15` tables in [DATABASE_SCHEMA.md](file:///D:/shopnexa/docs/DATABASE_SCHEMA.md) | PASS |
| Storage Engine & Collation | `0` tables outside `InnoDB` / `utf8mb4_0900_ai_ci` | PASS |
| Monetary Column Types | `0` `FLOAT` / `DOUBLE` columns (`DECIMAL(10,2)` / `DECIMAL(12,2)` used throughout) | PASS |
| Foreign Keys | `16` FKs active; all verified with explicit `ON DELETE` / `ON UPDATE` rules | PASS |
| Orphan Record Checks | `0` orphan rows across all `16` foreign key relationships | PASS |
| Indexes & Duplicate Index Check | `53` total indexes; `0` duplicate exact-column indexes | PASS |
| Check Constraints | `21` active MySQL 8.0 `CHECK` constraints across `8` tables | PASS |
| Duplicate Data Checks | `0` duplicates on `products.name`, `categories.name`, `categories.slug`, `customers.email`, `orders.order_number`, `coupons.code`, `schema_migrations.migration_name` | PASS |
| Existing Data Preservation | `3/3` `products` records unchanged (`category_id = NULL`) | PASS |
| Migration Re-run Idempotency | `12/12` migrations skipped on second execution | PASS |

---

## 4. Notes & Follow-Up Recommendations (Out of Scope for This Task)

1. **`products.stock` nullability:** Kept nullable (`INT DEFAULT '0'`) to avoid altering an existing column contract unexpectedly; `chk_products_stock_non_negative` enforces `stock IS NULL OR stock >= 0`.
2. **Backend application integration:** Existing `backend/src/repositories/products.repository.js` queries `name, price, stock` — it continues to work unchanged because `category_id` allows `NULL` and `updated_at` auto-populates. When implementing Categories, Customers, Cart, Orders, etc., update repositories using parameterized SQL and InnoDB transactions.
3. **Future coupon linkage:** When checkout/coupon application is implemented, consider a sequential migration `013_add_coupon_reference_to_orders.sql` adding nullable `coupon_id` FK and `coupon_code` snapshot to `orders`.
4. **Future migration runner:** The `backend/database/migrations/` files are standalone native SQL compatible with `mysql` CLI or a dedicated Node migration script using `schema_migrations`.
