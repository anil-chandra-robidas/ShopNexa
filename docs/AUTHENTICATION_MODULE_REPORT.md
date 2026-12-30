# ShopNexa — Authentication & Authorization Module Report

**Date:** 2026-12-28  
**Database:** `shopnexa_db` (MySQL `8.0.46`, native parameterized SQL via `mysql2`)  
**Dependencies Added:** `bcryptjs`, `jsonwebtoken` (minimal maintained libraries; no ORM)

---

## 1. Authentication Architecture

Follows ShopNexa's layered architecture:

- **Routes:** [auth.routes.js](file:///D:/shopnexa/backend/src/routes/auth.routes.js), [categories.routes.js](file:///D:/shopnexa/backend/src/routes/categories.routes.js), [products.routes.js](file:///D:/shopnexa/backend/src/routes/products.routes.js)
- **Middleware:** [auth.middleware.js](file:///D:/shopnexa/backend/src/middleware/auth.middleware.js) (`createAuthMiddleware(verifyToken)`, fail-closed default `null`)
- **Validators:** [auth.validator.js](file:///D:/shopnexa/backend/src/validators/auth.validator.js)
- **Controller:** [auth.controller.js](file:///D:/shopnexa/backend/src/controllers/auth.controller.js)
- **Service:** [auth.service.js](file:///D:/shopnexa/backend/src/services/auth.service.js) (exports `verifyTokenForMiddleware`, wired as default in [app.js](file:///D:/shopnexa/backend/src/app.js))
- **Repository:** [auth.repository.js](file:///D:/shopnexa/backend/src/repositories/auth.repository.js)
- **Crypto / Token Utils:** [password.js](file:///D:/shopnexa/backend/src/utils/password.js), [jwt.js](file:///D:/shopnexa/backend/src/utils/jwt.js)
- **Environment Template:** [.env.example](file:///D:/shopnexa/backend/.env.example)

---

## 2. Database Changes (Minimal & Non-Destructive)

| Migration | Status | Purpose |
| --- | --- | --- |
| [013_add_role_and_token_version_to_customers.sql](file:///D:/shopnexa/backend/database/migrations/013_add_role_and_token_version_to_customers.sql) | Executed | Adds `role ENUM('customer','admin') NOT NULL DEFAULT 'customer'` (indexed via `idx_customers_role`) and `token_version INT UNSIGNED NOT NULL DEFAULT 1` to `customers`. |
| [014_create_revoked_tokens.sql](file:///D:/shopnexa/backend/database/migrations/014_create_revoked_tokens.sql) | Executed | Creates `revoked_tokens` (`id`, unique `jti`, `customer_id` FK `ON DELETE CASCADE`, `expires_at` UTC `DATETIME`, `revoked_at`). Stores JWT ID (`jti`) only — never raw tokens. |

Both migrations were executed via `schema_migrations` tracking (14 total recorded migrations).

---

## 3. API Endpoints (`/api/auth`)

| Method | Endpoint | Auth | Success | Errors | Notes |
| --- | --- | --- | --- | --- | --- |
| `POST` | `/api/auth/register` | Public | `201 Created` | `400`, `409`, `500` | Always forces `role = 'customer'` and `status = 'active'` inside SQL. Never returns `password_hash`. |
| `POST` | `/api/auth/login` | Public | `200 OK` | `400`, `401`, `403`, `500` | Generic `"Invalid email or password"` for wrong password or unknown email. Returns `403` for inactive/suspended accounts after password verification. |
| `GET` | `/api/auth/me` | Authenticated | `200 OK` | `401`, `404`, `500` | Returns sanitized current user from trusted DB record. |
| `PUT` | `/api/auth/profile` | Authenticated | `200 OK` | `400`, `401`, `403`, `404`, `500` | Allowlists `name` and `phone` only. Rejects attempts to modify `role`, `status`, `email`, `password`, `password_hash`, `token_version`, or `id` with `403`. |
| `PATCH` | `/api/auth/change-password` | Authenticated | `200 OK` | `400`, `401`, `404`, `500` | Verifies current password, hashes new password, atomically increments `token_version` to invalidate all prior JWTs. |
| `POST` | `/api/auth/logout` | Authenticated | `200 OK` | `401`, `500` | Inserts token `jti` into `revoked_tokens` with UTC `expires_at` and runs opportunistic expired-row cleanup. |

There is intentionally **no public admin registration endpoint** and **no account deletion endpoint** exposed to customers.

---

## 4. Password & JWT Security

### Password Security (`bcryptjs`)
- `SALT_ROUNDS = 12` (`hashPassword` / `verifyPassword`).
- Precomputed dummy hash comparison on unknown emails equalizes timing during login.
- Strength validation: 8–72 bytes (bcrypt limit), at least 1 lowercase, 1 uppercase, 1 digit, and 1 special character.
- `password_hash` and `token_version` are stripped by `sanitizeUser()` before every API response and omitted from all non-auth repository queries.

### JWT Security (`jsonwebtoken`)
- Fixed allowed algorithm: `HS256` (`ALLOWED_JWT_ALGORITHMS = ["HS256"]`). Rejects `none`, `HS512`, `RS256`, etc.
- Validates signature, `exp` (`clockTolerance: 0`), `iss` (`JWT_ISSUER`), `aud` (`JWT_AUDIENCE`), and required claims (`sub`, `tv`, `jti`, `exp`).
- Short-lived access tokens (`JWT_EXPIRES_IN=15m` by default).
- Secrets read strictly from environment variables (`JWT_SECRET` >= 32 chars required; fails closed if missing — no hardcoded fallback).
- Generated a 64-byte CSPRNG `JWT_SECRET` in local `backend/.env` without printing it.
- Never uses `jwt.decode()` for authentication.
- Revocation: `verifyTokenForMiddleware` checks `revoked_tokens` (`jti`), active account `status === 'active'`, and `customers.token_version === payload.tv` on every authenticated request.

---

## 5. Admin Authorization & Route Protection

`role` and `status` are always loaded from MySQL — client-supplied roles in headers, query params, or request bodies are never trusted.

| Resource | Public / Customer | Admin Only (`401` unauth / `403` customer) |
| --- | --- | --- |
| **Categories** | `GET /api/categories`, `GET /api/categories/:id` | `POST /api/categories`, `PUT /api/categories/:id`, `PATCH /api/categories/:id/status`, `DELETE /api/categories/:id` |
| **Products** | `GET /api/products` (excludes inactive categories), `GET /api/products/:id` | `GET /api/products/unassigned`, `GET /api/products?unassigned=true`, `POST /api/products`, `PUT /api/products/:id`, `DELETE /api/products/:id` |
| **Auth** | `POST /api/auth/register`, `POST /api/auth/login` | — (self-service authenticated: `me`, `profile`, `change-password`, `logout`) |

---

## 6. Test Execution Results

Command executed: `node --test tests/auth.security.test.js tests/categories.integration.test.js`

- **Total:** `53` tests across `8` suites
- **Passed:** `53`
- **Failed:** `0`
- **Duration:** `4666.7 ms`

### Coverage Summary
- **Auth Security Suite ([auth.security.test.js](file:///D:/shopnexa/backend/tests/auth.security.test.js)) — 25 tests:**
  - Registration: valid customer (`role='customer'`, bcrypt hash verified, no `password_hash` exposed), duplicate email (`409`), invalid email (`400`), missing fields (`400`), weak passwords (`400`), attempted admin role injection (ignored, stays `'customer'`).
  - Login: valid login, identical generic `401` for wrong password and unknown email, inactive account (`403`).
  - JWT: missing (`401`), malformed (`401`), tampered signature (`401`), expired (`401`), wrong issuer (`401`), wrong audience (`401`), unsupported algorithms `HS512` and `none` (`401`).
  - Authorization: unauthenticated admin APIs (`401`), customer accessing admin Category & Product write/unassigned routes (`403`), admin accessing Category & Product routes (`201`/`200`), public reads (`200`), profile read/update + blocked role escalation (`403`), no cross-account delete endpoint (`404`).
  - Session & Password Change: logout requires token (`401`), revoked token rejected (`401`), `revoked_tokens` stores only `jti`, wrong old password rejected (`400`), valid password change invalidates prior token (`401`) and allows login with new password (`200`).
  - Data preservation: pre-existing `products` rows unchanged.
- **Category & Product Integration Regression Suite ([categories.integration.test.js](file:///D:/shopnexa/backend/tests/categories.integration.test.js)) — 28 tests:** All passing with `ADMIN_TOKEN` supplied on protected Product write routes.

**Post-test DB verification:** `customers = 0`, `revoked_tokens = 0`, `categories = 0`, and pre-existing `products` rows (`id` `2`, `3`, `5`, `category_id = NULL`) preserved intact.

---

## 7. Remaining Work / Operational Notes

1. **Admin Bootstrapping:** No public admin registration exists by design. Provision the first admin account via a controlled DB/CLI operation (register normally, then promote `UPDATE customers SET role = 'admin' WHERE id = ?`).
2. **Rate Limiting & Refresh Tokens:** Add request rate limiting on `/api/auth/login` and `/api/auth/register` (and optional refresh tokens if longer sessions are desired) before production launch.
3. **Environment Secret Hygiene:** Rotate `JWT_SECRET` per environment (staging/production) via secret manager; never commit `backend/.env`.
