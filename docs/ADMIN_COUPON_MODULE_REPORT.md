# ShopNexa — Admin Coupon Management Module Report

**Date:** 2026-12-28  
**Database:** `shopnexa_db` (MySQL `8.0.46`, InnoDB, native parameterized SQL)  
**Architecture:** Route → Auth Middleware → Rate Limiter → Controller → Validator → Service → Repository → MySQL

---

## 1. Files

- **Routes:** [coupons.routes.js](file:///D:/shopnexa/backend/src/routes/coupons.routes.js) (`/api/admin/coupons`)
- **Controller:** [coupons.controller.js](file:///D:/shopnexa/backend/src/controllers/coupons.controller.js)
- **Validator:** [coupons.validator.js](file:///D:/shopnexa/backend/src/validators/coupons.validator.js)
- **Service:** [coupons.service.js](file:///D:/shopnexa/backend/src/services/coupons.service.js)
- **Repository:** [coupons.repository.js](file:///D:/shopnexa/backend/src/repositories/coupons.repository.js)
- **App wiring:** [app.js](file:///D:/shopnexa/backend/src/app.js)

No new dependencies or database migrations were required; the existing `coupons` table (migration `011`) and `orders.coupon_id` / `orders.coupon_code` columns (migration `015`) are used directly.

---

## 2. API Endpoints

All endpoints require `auth.authenticate` (`401`) and `auth.requireAdmin` (`403`). Mutating endpoints (`POST`, `PUT`, `PATCH`, `DELETE`) also apply the `coupons` rate limiter (`429` with `Retry-After`).

| Method | Endpoint | Rate Limited | Purpose | Status Codes |
| --- | --- | --- | --- | --- |
| `POST` | `/api/admin/coupons` | Yes | Create fixed or percentage coupon | `201`, `400`, `401`, `403`, `409`, `429`, `500` |
| `GET` | `/api/admin/coupons` | No | List coupons (`search`, `status`, `page`, `limit`) | `200`, `400`, `401`, `403`, `500` |
| `GET` | `/api/admin/coupons/:id` | No | Get single coupon by ID | `200`, `400`, `401`, `403`, `404`, `500` |
| `PUT` | `/api/admin/coupons/:id` | Yes | Update allowed coupon fields with merged constraint checks | `200`, `400`, `401`, `403`, `404`, `409`, `429`, `500` |
| `PATCH` | `/api/admin/coupons/:id/status` | Yes | Update coupon status (`active`, `inactive`, `expired`) | `200`, `400`, `401`, `403`, `404`, `429`, `500` |
| `DELETE` | `/api/admin/coupons/:id` | Yes | Delete unused coupon; reject used coupons | `200`, `400`, `401`, `403`, `404`, `409`, `429`, `500` |

---

## 3. Validation & Business Rules

- **Code normalization & uniqueness:** Trimmed, uppercased, restricted to `1–50` chars matching `/^[A-Z0-9_-]+$/`; duplicate code returns `409`.
- **Discount types & bounds:**
  - `discount_type`: `'percentage'` or `'fixed'`.
  - `discount_value`: positive number, max `99999999.99` (`DECIMAL(10,2)`), max 2 decimal places; percentage capped at `100`.
  - `minimum_order_amount`: non-negative number (default `0`), max `9999999999.99` (`DECIMAL(12,2)`), max 2 decimal places.
  - `maximum_discount`: non-negative number or `null` (empty string normalized to `null`), max `9999999999.99`, max 2 decimal places.
- **Date window validation:** Strict ISO-8601 date/time regex (`starts_at`, `expires_at`), stored and compared strictly in **UTC** (`SET time_zone = '+00:00'` + `timezone: 'Z'` in [database.js](file:///D:/shopnexa/backend/src/config/database.js)); `expires_at` must be strictly after `starts_at` on both create and merged updates.
- **Usage limits:** Positive integer up to `4294967295` (`INT UNSIGNED`) or `null`; updates cannot lower `usage_limit` below current `used_count` (`409`).
- **Safe deletion:** Rejects deletion with `409` if `orders.coupon_id` references the coupon or `used_count > 0` (also catches MySQL FK `ER_ROW_IS_REFERENCED_2` / errno `1451` to close race conditions). Admins are instructed to deactivate instead.
- **SQL safety:** 100% parameterized queries; `search` escapes `%`, `_`, and `\` via `escapeLikePattern()` with `ESCAPE '\\'`.
- **Check constraint fallback:** Maps MySQL `ER_CHECK_CONSTRAINT_VIOLATED` (errno `3819`) to HTTP `400`.

---

## 4. Improvements Made During Finalization

1. Mounted `/api/admin/coupons` in [app.js](file:///D:/shopnexa/backend/src/app.js) with `limiters.coupons`.
2. Fixed 6-hour UTC timezone drift on `DATETIME` comparisons by configuring `timezone: "Z"` and `SET time_zone = '+00:00'` in [database.js](file:///D:/shopnexa/backend/src/config/database.js).
3. Added strict ISO date validation, empty-string normalization for `minimum_order_amount` / `maximum_discount` / `usage_limit`, decimal precision checks (≤ 2 decimal places), and column range bounds (`DECIMAL(10,2)`, `DECIMAL(12,2)`, `INT UNSIGNED`) in [coupons.validator.js](file:///D:/shopnexa/backend/src/validators/coupons.validator.js).
4. Added `ER_CHECK_CONSTRAINT_VIOLATED` handling in [coupons.service.js](file:///D:/shopnexa/backend/src/services/coupons.service.js).

---

## 5. Verification Results

Tested in [finalization.test.js](file:///D:/shopnexa/backend/tests/finalization.test.js) (plus checkout coupon tests in [cart-checkout-orders.test.js](file:///D:/shopnexa/backend/tests/cart-checkout-orders.test.js)):

- Anonymous (`401`) and customer (`403`) blocked on all 6 endpoints.
- Percentage and fixed coupon creation with uppercase code normalization.
- Duplicate code (`409`) and invalid inputs (`400`: percentage > 100, negative value, bad chars, 3 decimals, overflow, inverted date window, malformed/weird dates, zero usage limit, invalid status).
- List, pagination, status filter, SQLi payload (`' OR 1=1 --`), and `%` wildcard escaping.
- Update merged constraints across UTC DB roundtrip (`expires_at <= starts_at` returns `400`, not `500`), duplicate code (`409`), percentage > 100 (`400`), status toggle via `PATCH`.
- Safe deletion: unused coupon deleted (`200` then `404`); coupon used on an order rejected (`409`).
- Rate limit enforced on `POST /api/admin/coupons` (`429` + `Retry-After`).

**Result:** All coupon tests passed (`0` failed); `0` leftover test coupon rows in database.
