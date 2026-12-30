# ShopNexa — Final Security Audit Report

**Audit Date:** 2026-12-29  
**Scope:** Backend API (`backend/src/`), Frontend client (`frontend/src/`), Database layer (`mysql2`), Dependencies (`npm audit`), Environment & Proxy readiness.  

---

## Security Controls Verified

| Control | Status | Evidence |
|---|---|---|
| Authentication | **PASS** | bcrypt password hashing (`bcryptjs`), generic 401 message for wrong password & unknown email, timing-attack mitigation (dummy bcrypt compare when user missing), inactive account rejection (`403`). |
| Authorization / RBAC | **PASS** | Fail-closed `auth.middleware.js`; admin role enforced server-side via `auth.requireAdmin`; registration hardcodes `role='customer'`, `status='active'` in SQL; profile update allowlists only `name`/`phone`. |
| Customer / Admin Isolation | **PASS** | Anonymous gets `401`, customer gets `403` on all `/api/admin/*`, category/product writes, and unassigned product routes. |
| JWT Security | **PASS** | Algorithm pinned strictly to `HS256` (`ALLOWED_JWT_ALGORITHMS`), `issuer`/`audience`/`clockTolerance: 0` enforced, `exp`/`sub`/`tv`/`jti` required. Secret >= 32 bytes enforced at runtime (local secret length verified as 128 chars). |
| Token Revocation | **PASS** | `revoked_tokens` table tracks `jti` on logout with UTC expiry cleanup; `token_version` incremented on password change to invalidate all prior sessions immediately. |
| IDOR Prevention | **PASS** | Cart items and customer orders strictly scoped to `customer_id = req.user.id` in SQL (`404` on cross-customer access). Shipment `customer_id` derived exclusively from authoritative order row. |
| SQL Injection Protection | **PASS** | Automated scan of every `query()`/`execute()` call across `backend/src/` confirmed parameterized `?` placeholders everywhere and `escapeLikePattern` with `ESCAPE '\\'` for LIKE searches. |
| Input Validation | **PASS** | Explicit plain-object checks, length bounds (matching DB column sizes), positive int/number parsers, price/stock caps, password complexity rules, JSON body size limit (`100kb`). |
| Rate Limiting | **PASS** | Fixed-window rate limiter with `X-RateLimit-*` and `Retry-After` headers on login, register, checkout, and admin coupon mutations; bounded `maxKeys: 10000` prevents memory exhaustion. |
| Checkout Idempotency | **PASS** | `uk_orders_customer_idempotency` unique index + double-check inside transaction + `ER_DUP_ENTRY` graceful replay handler. Frontend sends persistent `Idempotency-Key` per attempt. |
| Inventory Concurrency | **PASS** | Products locked `FOR UPDATE` in ascending ID order (deadlock-safe), atomic conditional `UPDATE products SET stock = stock - ? WHERE id = ? AND stock >= ?`, unique cancellation restore constraint (`uk_inventory_movements_unique_ref`). |
| Coupon Concurrency | **PASS** | Coupon row locked `FOR UPDATE`, UTC expiration checked via `UTC_TIMESTAMP()`, atomic `used_count < usage_limit` conditional increment inside transaction. |
| Error Handling | **PASS** | Global Express error handler masks stack traces and SQL internals; malformed JSON → `400`, oversized payload → `413`, unknown route → `404` JSON. |
| Sensitive Data Exposure | **PASS** | `sanitizeUser()` strips `password_hash` and `token_version`; frontend stores short-lived access token in `sessionStorage` (reduces persistent XSS exposure vs `localStorage`). |
| Security Headers | **PASS** | `X-Powered-By` disabled; `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`, `X-DNS-Prefetch-Control: off` set on all responses. |
| Secrets Hygiene | **PASS** | `.env` excluded in both `backend/.gitignore` and `frontend/.gitignore`; `.env.example` files contain only placeholders. |

---

## Dependency Audit (`npm audit`)

- **Frontend (`frontend/`):** **0 vulnerabilities** (0 critical, 0 high, 0 moderate, 0 low, 0 info).
- **Backend (`backend/`):**
  - **Production dependencies (`--omit=dev`):** **0 vulnerabilities**.
  - **Dev dependencies:** **2 moderate** — `nodemon` (3.1.14) → `minimatch` (GHSA-g3hv-75wg-m249, GHSA-c859-jr93-m5j4). Dev-only; not deployed in production when installing with `npm ci --omit=dev`.

---

## Findings & Recommendations

| Severity | Finding | Recommendation |
|---|---|---|
| **Critical** | None identified. | — |
| **High** | None identified. | — |
| **Medium** | **CORS not configured in Express:** Safe for same-origin reverse proxy deployments (recommended). Cross-origin deployments will fail browser preflight without CORS headers. | Use same-origin Nginx proxy (`/api` → Node backend). If deploying cross-origin, add an explicit `CORS_ORIGIN` allowlist middleware. |
| **Medium** | **Missing HSTS & CSP headers at app layer:** Backend sets core hardening headers, but HSTS (`Strict-Transport-Security`), `Permissions-Policy`, and `Content-Security-Policy` should be enforced at the TLS reverse proxy. | Apply the headers provided in `docs/PRODUCTION_DEPLOYMENT_GUIDE.md`. |
| **Medium** | **Database TLS:** `backend/src/config/database.js` uses `allowPublicKeyRetrieval: true` without `ssl`. Fine for local MySQL; avoid over untrusted networks. | Enable MySQL TLS (`ssl: { rejectUnauthorized: true }`) for managed/remote production DBs and drop `allowPublicKeyRetrieval`. |
| **Low** | **Rate limiting gaps:** `PATCH /api/auth/change-password` and public read endpoints are not rate-limited. | Apply rate limiting at Nginx (`limit_req_zone`) for defense-in-depth and optionally wrap `change-password`. |
| **Low** | **Public `/api/db-test` endpoint:** Returns `"MySQL connected successfully!"` without authentication. | Restrict `/api/db-test` to internal health checks at the reverse proxy or replace with minimal `{ status: "ok" }` health endpoint. |
| **Low** | **Backend devDependency advisories:** `nodemon` → `minimatch` (2 moderate). | Install production with `npm ci --omit=dev`; update `nodemon` during regular maintenance. |
| **Informational** | **In-memory rate limiter store:** Not shared across multiple Node replicas. | Migrate store to Redis if scaling horizontally. |

---

## Automated Security Test Verification

All **92 / 92** backend tests (`node --test --test-concurrency=1 tests/*.test.js`) passed, including dedicated authentication/JWT/RBAC security tests, IDOR isolation, SQLi-safe coupon search, concurrent stock deduction, concurrent duplicate shipment prevention, rate-limit `429 + Retry-After` enforcement, and `TRUST_PROXY` spoofing tests.
