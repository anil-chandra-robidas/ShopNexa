# ShopNexa — Backend Security Audit Report

**Date:** 2026-12-28  
**Scope:** Entire Node.js / Express 5 / MySQL 8.0.46 backend (`backend/src/`)  
**Dependencies Added:** None (zero unnecessary dependencies)

---

## 1. Executive Summary

A full code review was performed across authentication, authorization, products, categories, cart, checkout, orders, coupons, shipments, inventory, dashboard, rate limiting, SQL queries, mass assignment, IDOR, error handling, and response exposure.

**Confirmed vulnerabilities/gaps found and fixed:** 6 (2 Medium, 4 Low/Hardening).  
**Residual risks / production deployment notes:** Documented in Section 4.

---

## 2. Audit Checklist

| Area | Status | Notes |
| --- | --- | --- |
| Authentication | Verified | `bcryptjs` cost 12, dummy hash compare for timing parity, generic login error, HS256 JWT pinned with `iss`, `aud`, `jti`, `tv`, `exp`, DB revocation by `jti` on logout, `token_version` bump on password change. |
| Authorization / RBAC | Verified | Fail-closed `defaultAuth` (`verifyToken = null` → `401`). All admin routes enforce `authenticate` + `requireAdmin` (`403`). No public admin registration endpoint. Role loaded from DB per request. |
| Product APIs | Hardened | Public reads hide inactive-category products; `/unassigned` and writes are admin-only. Added upper bounds for `name` (255), `price` (`99999999.99`), and `stock` (`2147483647`). |
| Category APIs | Verified | Admin writes, strict allowlist validation, `LIKE` wildcard escaping, safe deletion (`409` + FK `RESTRICT`). |
| Cart APIs | Verified | Authenticated only; ownership enforced in SQL (`404` on IDOR); client-supplied prices ignored; stock checked with `FOR UPDATE`. |
| Checkout | Verified | Integer-cent arithmetic, DB-authoritative pricing/shipping/discount, ascending product ID row locks (deadlock-safe), atomic conditional stock deduction, atomic coupon usage increment, `Idempotency-Key` uniqueness. |
| Order Ownership (IDOR) | Verified | Customer listing/details/cancel strictly scoped by `customer_id = req.user.id` (`404` on other customers' orders). |
| Coupon Validation & Admin | Hardened | Admin-only CRUD, rate-limited mutations, uppercase regex code, UTC date window validation, decimal/range limits, safe deletion (`409` when referenced). |
| Shipment Access | Hardened | Admin-only CRUD; `customer_id` derived exclusively from `orders.customer_id`; customer views own shipment only via `GET /api/orders/:id`; concurrent creation serialized via order row lock. |
| Inventory Updates | Verified | Conditional atomic `UPDATE products SET stock = stock - ? WHERE id = ? AND stock >= ?`; duplicate return prevention via `uk_inventory_movements_unique_ref`. |
| SQL Injection Prevention | Verified | Inspected all `.query()` calls across all repositories: 100% parameterized `?` placeholders and static column allowlists; `LIKE` patterns escaped with `escapeLikePattern()`. |
| Mass Assignment | Verified | Every validator constructs a clean `data` object with allowlisted fields; every `UPDATE` repository iterates an explicit `allowedColumns` array. |
| Rate Limiting | Fixed | Wired per-endpoint limiters (`login`, `register`, `checkout`, `coupons`), added `maxKeys` cap to prevent OOM DoS, configured `TRUST_PROXY`, added `Retry-After` and `X-RateLimit-*` headers. |
| Error Handling & Info Exposure | Fixed | Added JSON `404` fallback, JSON error handler (`400` malformed JSON, `413` payload too large, generic `500` with no stack/SQL leak), `express.json({ limit: "100kb" })`, disabled `X-Powered-By`, added security headers (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `X-DNS-Prefetch-Control`). |

---

## 3. Confirmed Findings Fixed

1. **[Medium] Finalization routes & rate limiters were not mounted in `app.js`**
   - *Fix:* Wired `createDefaultRateLimiters()` and mounted `/api/admin/coupons`, `/api/admin/shipments`, `/api/admin/dashboard`, and limiters on `/api/auth/login`, `/api/auth/register`, `/api/checkout`, and `/api/admin/coupons` mutations in [app.js](file:///D:/shopnexa/backend/src/app.js), [auth.routes.js](file:///D:/shopnexa/backend/src/routes/auth.routes.js), and [checkout.routes.js](file:///D:/shopnexa/backend/src/routes/checkout.routes.js).
2. **[Medium] Unbounded error handling & missing `trust proxy` / body size limit / security headers**
   - *Fix:* Added `parseTrustProxy(process.env.TRUST_PROXY)`, `app.disable("x-powered-by")`, security response headers, `express.json({ limit: "100kb" })`, JSON `404` handler, and global JSON error handler in [app.js](file:///D:/shopnexa/backend/src/app.js).
3. **[Low] Unbounded in-memory rate-limit `Map` growth**
   - *Fix:* Added `maxKeys` cap (`10_000`) with expired-entry purge and oldest-key eviction in [rateLimit.middleware.js](file:///D:/shopnexa/backend/src/middleware/rateLimit.middleware.js).
4. **[Low] 6-hour UTC timezone drift between MySQL session (`SYSTEM`) and Node UTC Dates**
   - *Fix:* Set `timezone: "Z"` and `pool.on("connection", conn => conn.query("SET time_zone = '+00:00'"))` in [database.js](file:///D:/shopnexa/backend/src/config/database.js). This prevented false-positive bypasses of `expires_at > starts_at` and `delivered_at >= shipped_at` checks turning into DB `500` errors.
5. **[Low] Missing upper bounds & strict format checks on inputs**
   - *Fix:* Added column-matching bounds for product `name`/`price`/`stock` in [products.controller.js](file:///D:/shopnexa/backend/src/controllers/products.controller.js), login password byte cap (`1024`) in [auth.validator.js](file:///D:/shopnexa/backend/src/validators/auth.validator.js), and strict ISO date regex + decimal/range bounds in [coupons.validator.js](file:///D:/shopnexa/backend/src/validators/coupons.validator.js) and [shipments.validator.js](file:///D:/shopnexa/backend/src/validators/shipments.validator.js).
6. **[Low] MySQL check constraint errors surfaced as `500` in coupon/shipment services**
   - *Fix:* Mapped `ER_CHECK_CONSTRAINT_VIOLATED` (errno `3819`) to HTTP `400` in [coupons.service.js](file:///D:/shopnexa/backend/src/services/coupons.service.js) and [shipments.service.js](file:///D:/shopnexa/backend/src/services/shipments.service.js).

---

## 4. Accepted Behaviors & Production Deployment Notes

- **Inactive account login returns `403` after password verification:** Preserves existing contract tested by [auth.security.test.js](file:///D:/shopnexa/backend/tests/auth.security.test.js). Unknown email and wrong password still return identical generic `401 "Invalid email or password"`.
- **In-memory rate limiter scope:** The zero-dependency fixed-window rate limiter in [rateLimit.middleware.js](file:///D:/shopnexa/backend/src/middleware/rateLimit.middleware.js) is suitable for single-instance Node deployments. For multi-instance horizontal scaling, replace the internal `Map` store with Redis (`INCR` + `PEXPIRE` atomic script) while keeping the middleware API unchanged.
- **`TRUST_PROXY` configuration:** Defaults to `false` (ignores spoofed `X-Forwarded-For`). In production behind a single reverse proxy (Nginx, ALB, Cloudflare Tunnel), set `TRUST_PROXY=1` (or exact proxy CIDR/loopback) so `req.ip` reflects the true client IP. Never set `TRUST_PROXY=true` if the Node process is reachable directly from the internet.
- **CORS / TLS:** Configure TLS termination and CORS origin allowlist for the frontend origin prior to public production deployment (not added blindly before frontend origin is finalized).
- **Cancelled order `payment_status`:** Admins can still manually update `payment_status` (e.g., to `refunded`) on cancelled orders; consider restricting `cancelled -> paid` if stricter accounting rules are desired later.
- **Environment secrets:** Ensure `.env` is never committed and rotate `JWT_SECRET` (≥ 32 random bytes) per environment.

---

## 5. Security Test Verification

All security assertions executed and passed across [auth.security.test.js](file:///D:/shopnexa/backend/tests/auth.security.test.js) (`25/25`) and [finalization.test.js](file:///D:/shopnexa/backend/tests/finalization.test.js) (`21/21`):

- RBAC (`401` anonymous, `403` customer) on all admin routes.
- IDOR blocked (`404`) on cart items, orders, and order shipments.
- Mass assignment / role injection blocked on registration, profile update, checkout, and shipment creation.
- Rate limit `429` + `Retry-After` on login, register, checkout, and sensitive coupon operations.
- Spoofed `X-Forwarded-For` ignored when `TRUST_PROXY` is off; distinct IPs separated when `TRUST_PROXY=1`.
- SQLi payload and `%` wildcard safely escaped in coupon search.
- Security headers present, `X-Powered-By` removed, malformed JSON (`400`), oversized payload (`413`), unknown route (`404`) return clean JSON.
