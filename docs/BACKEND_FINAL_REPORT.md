# ShopNexa — Backend Finalization Report

**Date:** 2026-12-28  
**Stack:** Node.js (ES Modules) + Express `5.3.0` + MySQL `8.0.46` (`mysql2` `3.27.0`, native parameterized SQL, no ORM)  
**Frontend Status:** Untouched (per task scope)

---

## 1. Summary of Completed Work

All remaining backend modules required before frontend integration have been finalized, wired in [app.js](file:///D:/shopnexa/backend/src/app.js), security-audited, hardened, and verified against the live MySQL database with zero leftover test records.

| Task | Module | Status | Report |
| --- | --- | --- | --- |
| 1 | Admin Coupon Management | Complete | [ADMIN_COUPON_MODULE_REPORT.md](file:///D:/shopnexa/docs/ADMIN_COUPON_MODULE_REPORT.md) |
| 2 | Admin Shipment Management | Complete | [SHIPMENT_MODULE_REPORT.md](file:///D:/shopnexa/docs/SHIPMENT_MODULE_REPORT.md) |
| 3 | Rate Limiting & Proxy Config | Complete | [SECURITY_AUDIT_REPORT.md](file:///D:/shopnexa/docs/SECURITY_AUDIT_REPORT.md) |
| 4 | Admin Dashboard Summary API | Complete | [ADMIN_DASHBOARD_REPORT.md](file:///D:/shopnexa/docs/ADMIN_DASHBOARD_REPORT.md) |
| 5 | Security Audit & Hardening | Complete | [SECURITY_AUDIT_REPORT.md](file:///D:/shopnexa/docs/SECURITY_AUDIT_REPORT.md) |
| 6 | Regression & Concurrency Tests | **92 / 92 Passed** | Section 5 below |
| 7 | Documentation Reports | Complete | All 5 reports generated |

---

## 2. Files Created

- [finalization.test.js](file:///D:/shopnexa/backend/tests/finalization.test.js)
- [ADMIN_COUPON_MODULE_REPORT.md](file:///D:/shopnexa/docs/ADMIN_COUPON_MODULE_REPORT.md)
- [SHIPMENT_MODULE_REPORT.md](file:///D:/shopnexa/docs/SHIPMENT_MODULE_REPORT.md)
- [ADMIN_DASHBOARD_REPORT.md](file:///D:/shopnexa/docs/ADMIN_DASHBOARD_REPORT.md)
- [SECURITY_AUDIT_REPORT.md](file:///D:/shopnexa/docs/SECURITY_AUDIT_REPORT.md)
- [BACKEND_FINAL_REPORT.md](file:///D:/shopnexa/docs/BACKEND_FINAL_REPORT.md)

## 3. Files Modified

- [app.js](file:///D:/shopnexa/backend/src/app.js) — Wired coupons, shipments, dashboard routes, rate limiters, `TRUST_PROXY`, `PORT` env support, security headers, `100kb` JSON body limit, JSON `404` and error handlers.
- [database.js](file:///D:/shopnexa/backend/src/config/database.js) — Enforced strict UTC (`timezone: "Z"` and `SET time_zone = '+00:00'` on each new connection).
- [rateLimit.middleware.js](file:///D:/shopnexa/backend/src/middleware/rateLimit.middleware.js) — Added `maxKeys` cap (`10_000`) with expired-key cleanup and oldest-key eviction, plus endpoint-specific `429` messages.
- [auth.routes.js](file:///D:/shopnexa/backend/src/routes/auth.routes.js) — Attached `register` and `login` rate limiters.
- [checkout.routes.js](file:///D:/shopnexa/backend/src/routes/checkout.routes.js) — Attached `checkout` rate limiter after `auth.authenticate`.
- [coupons.validator.js](file:///D:/shopnexa/backend/src/validators/coupons.validator.js) — Strict ISO date regex, empty-string normalization, decimal precision (≤ 2 decimals), column range bounds.
- [coupons.service.js](file:///D:/shopnexa/backend/src/services/coupons.service.js) — Mapped `ER_CHECK_CONSTRAINT_VIOLATED` (errno `3819`) to `400`.
- [shipments.validator.js](file:///D:/shopnexa/backend/src/validators/shipments.validator.js) — Strict ISO date regex for `shipped_at` / `delivered_at`.
- [shipments.repository.js](file:///D:/shopnexa/backend/src/repositories/shipments.repository.js) — Optional transaction `conn` parameter on `findShipmentByTrackingNumberRepository`.
- [shipments.service.js](file:///D:/shopnexa/backend/src/services/shipments.service.js) — Passed `conn` into tracking duplicate check and mapped `ER_CHECK_CONSTRAINT_VIOLATED` to `400`.
- [dashboard.repository.js](file:///D:/shopnexa/backend/src/repositories/dashboard.repository.js) — Consolidated 4 order count/revenue subqueries into a single conditional-aggregation pass.
- [products.controller.js](file:///D:/shopnexa/backend/src/controllers/products.controller.js) — Added upper bounds for `name` (255), `price` (`99999999.99`), and `stock` (`2147483647`).
- [auth.validator.js](file:///D:/shopnexa/backend/src/validators/auth.validator.js) — Added 1024-byte cap on login password input.
- [.env.example](file:///D:/shopnexa/backend/.env.example) — Documented `TRUST_PROXY`, `RATE_LIMIT_*`, and shipping rule env vars.
- [auth.security.test.js](file:///D:/shopnexa/backend/tests/auth.security.test.js) — Injected relaxed rate-limit override strictly in the auth security suite (which registers 11 test accounts from localhost).

---

## 4. Database Changes

- **Schema changes:** None. All **15 migrations** (`001`–`015`) remain applied and untouched.
- **Data preservation:** All 3 pre-existing baseline product records remain completely intact:
  - `id: 2` — `Gaming Mouse` (`1500.00`, stock `20`, `category_id: null`)
  - `id: 3` — `Man Wood` (`20.00`, stock `10`, `category_id: null`)
  - `id: 5` — `ShopNexa Test Product` (`1500.00`, stock `25`, `category_id: null`)
- **Dependencies added:** None (`package.json` unchanged).

---

## 5. Regression & Concurrency Test Results

Command executed:
```bash
node --test --test-concurrency=1 tests/auth.security.test.js tests/categories.integration.test.js tests/cart-checkout-orders.test.js tests/finalization.test.js
```

| Suite | Passed | Failed |
| --- | --- | --- |
| Authentication & Authorization Security Suite | 25 | 0 |
| Cart, Checkout, Order, Inventory & Coupon Suite | 18 | 0 |
| Category Module Tests (1–20) | 20 | 0 |
| Product-Category Integration & Regression Tests (1–8) | 8 | 0 |
| Finalization Suite (Coupons, Shipments, Dashboard, Rate Limits, Security) | 21 | 0 |
| **Total (18 suites)** | **92** | **0** |

Duration: `9893.10 ms` (exit code `0`).

**Concurrency verified:**
- Concurrent stock deduction (`stock=3`, two simultaneous checkouts of `qty=2`) → `[201, 409]`, final stock `1`.
- Concurrent duplicate shipment creation for the same order → `[201, 409]`.

**Post-test database cleanup verified:** `0` rows across `categories`, `customers`, `revoked_tokens`, `carts`, `cart_items`, `orders`, `order_items`, `payments`, `shipments`, `inventory_movements`, `coupons`, `product_reviews`, `wishlists`.

---

## 6. Production Rate Limiting Configuration

| Limiter | Env Vars | Default | Key |
| --- | --- | --- | --- |
| Login (`POST /api/auth/login`) | `RATE_LIMIT_LOGIN_WINDOW_MS`, `RATE_LIMIT_LOGIN_MAX` | `10` / `15 min` | Client IP (`req.ip`) |
| Register (`POST /api/auth/register`) | `RATE_LIMIT_REGISTER_WINDOW_MS`, `RATE_LIMIT_REGISTER_MAX` | `5` / `60 min` | Client IP (`req.ip`) |
| Checkout (`POST /api/checkout`) | `RATE_LIMIT_CHECKOUT_WINDOW_MS`, `RATE_LIMIT_CHECKOUT_MAX` | `15` / `5 min` | `u:<userId>` (fallback IP) |
| Admin Coupons (`POST/PUT/PATCH/DELETE`) | `RATE_LIMIT_COUPONS_WINDOW_MS`, `RATE_LIMIT_COUPONS_MAX` | `30` / `5 min` | `u:<userId>` (fallback IP) |

Set `TRUST_PROXY=1` (or exact proxy CIDR/loopback) when deployed behind a reverse proxy so `req.ip` accurately identifies clients.

---

## 7. Remaining Issues / Pre-Production Checklist

1. **CORS allowlist:** Configure explicit allowed frontend origin(s) once frontend URL is set.
2. **Multi-instance rate limiting:** Replace in-memory `Map` in [rateLimit.middleware.js](file:///D:/shopnexa/backend/src/middleware/rateLimit.middleware.js) with Redis if horizontally scaling across multiple Node instances.
3. **Database TLS & credentials:** Configure TLS and non-root least-privilege MySQL user for production.
4. **Test concurrency note:** Because the test suites share a single live MySQL instance and assert global table deltas, run them with `--test-concurrency=1`.
5. **Unimplemented non-required tables:** `product_reviews` and `wishlists` tables exist in the schema (migrations `010`, `012`) but have no API routes yet if planned for a future phase.
6. **Frontend integration:** Ready to begin against the finalized API surface.
