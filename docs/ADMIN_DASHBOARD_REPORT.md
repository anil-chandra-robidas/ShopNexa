# ShopNexa — Admin Dashboard Summary Module Report

**Date:** 2026-12-28  
**Database:** `shopnexa_db` (MySQL `8.0.46`, InnoDB, native parameterized SQL)  
**Architecture:** Route → Auth Middleware → Controller → Service → Repository → MySQL

---

## 1. Files

- **Routes:** [dashboard.routes.js](file:///D:/shopnexa/backend/src/routes/dashboard.routes.js) (`/api/admin/dashboard`)
- **Controller:** [dashboard.controller.js](file:///D:/shopnexa/backend/src/controllers/dashboard.controller.js)
- **Service:** [dashboard.service.js](file:///D:/shopnexa/backend/src/services/dashboard.service.js)
- **Repository:** [dashboard.repository.js](file:///D:/shopnexa/backend/src/repositories/dashboard.repository.js)
- **App wiring:** [app.js](file:///D:/shopnexa/backend/src/app.js)

No schema changes or additional dependencies were required.

---

## 2. API Endpoint

| Method | Endpoint | Auth | Query Parameters | Status Codes |
| --- | --- | --- | --- | --- |
| `GET` | `/api/admin/dashboard/summary` | Admin | `low_stock_threshold` (optional integer `1–1000`, default `10`) | `200`, `400`, `401`, `403`, `500` |

---

## 3. Returned Payload Fields

- `total_products`: Count of all rows in `products`.
- `total_categories`: Count of all rows in `categories`.
- `total_customers`: Count of rows in `customers` where `role = 'customer'` (excludes admins).
- `total_orders`: Count of all rows in `orders`.
- `pending_orders`: Orders with `order_status = 'pending'`.
- `completed_orders`: Orders with `order_status = 'delivered'`.
- `total_revenue`: Sum of `total_amount` for eligible orders (see Section 4).
- `low_stock_threshold`: Active threshold used for filtering.
- `low_stock_products`: Up to `10` products where `stock IS NOT NULL AND stock <= ?`, ordered by `stock ASC, id ASC`, joined with `category_name`.
- `recent_orders`: Up to `10` most recent orders (`id DESC`), joined with `customers.name` and `customers.email` (never exposes `password_hash` or `token_version`).
- `monthly_sales`: Last `12` months grouped by UTC `YYYY-MM`, returning `month`, `order_count`, and eligible `revenue`.

---

## 4. Revenue Eligibility Rule

```sql
order_status NOT IN ('cancelled', 'refunded')
AND (
  payment_status = 'paid'
  OR (order_status = 'delivered' AND payment_status IN ('paid', 'pending'))
)
```

| Order Status | Payment Status | Included in Revenue? | Rationale |
| --- | --- | --- | --- |
| `pending` / `confirmed` / `processing` / `shipped` | `pending` / `unpaid` / `failed` | No | Neither paid nor delivered |
| `confirmed` / `processing` / `shipped` / `delivered` | `paid` | Yes | Paid order not cancelled/refunded |
| `delivered` | `pending` | Yes | Completed COD order |
| `delivered` | `failed` / `refunded` / `unpaid` | No | Payment failed/refunded/unpaid |
| `cancelled` / `refunded` | Any | No | Cancelled/refunded orders excluded |

---

## 5. Query Efficiency Improvements

In [dashboard.repository.js](file:///D:/shopnexa/backend/src/repositories/dashboard.repository.js), `getDashboardSummaryMetricsRepository()` was refactored from 4 separate subqueries scanning `orders` into **a single conditional-aggregation pass** over `orders` using `SUM(CASE WHEN ... END)`. All 4 repository queries execute concurrently via `Promise.all()` in [dashboard.service.js](file:///D:/shopnexa/backend/src/services/dashboard.service.js).

All dynamic values (`threshold`, `limit`, `months`) are parameterized with `?`.

---

## 6. Verification Results

Tested in [finalization.test.js](file:///D:/shopnexa/backend/tests/finalization.test.js):

- Anonymous (`401`) and customer (`403`) rejected.
- Invalid `low_stock_threshold=0` rejected (`400`).
- With 5 test orders created (1 delivered COD `860`, 1 confirmed paid `1060`, 1 confirmed unpaid COD, 1 pending COD, 1 cancelled):
  - `total_products` delta `+2`
  - `total_categories` delta `+1`
  - `total_customers` delta `0` (excludes admin)
  - `total_orders` delta `+5`
  - `pending_orders` delta `+1`
  - `completed_orders` delta `+1`
  - `total_revenue` delta **`+1920.00`** (`860 + 1060`)
- `low_stock_products` returned only products with `stock <= 5`.
- `recent_orders` excluded `password_hash` and `token_version`.
- `monthly_sales` accurately reflected the current UTC month (`YYYY-MM`).

**Result:** All dashboard tests passed (`0` failed).
