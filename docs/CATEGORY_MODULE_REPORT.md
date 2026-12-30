# ShopNexa — Category Module Report

**Date:** 2026-12-28  
**Database:** `shopnexa_db` (MySQL `8.0.46`, native parameterized SQL via `mysql2`)  
**New Dependencies Added:** None (tests use Node.js built-in `node:test` and `node:assert/strict`)

---

## 1. Architecture

Follows ShopNexa's layered backend pattern:

- **Routes** ([categories.routes.js](file:///D:/shopnexa/backend/src/routes/categories.routes.js), [products.routes.js](file:///D:/shopnexa/backend/src/routes/products.routes.js)) — mounted once inside `createApp()` in [app.js](file:///D:/shopnexa/backend/src/app.js)
- **Middleware** ([auth.middleware.js](file:///D:/shopnexa/backend/src/middleware/auth.middleware.js)) — fail-closed Bearer auth + role authorization (`authenticate`, `optionalAuthenticate`, `requireAdmin`)
- **Validators** ([categories.validator.js](file:///D:/shopnexa/backend/src/validators/categories.validator.js)) — strict input/query validation
- **Controllers** ([categories.controller.js](file:///D:/shopnexa/backend/src/controllers/categories.controller.js), [products.controller.js](file:///D:/shopnexa/backend/src/controllers/products.controller.js)) — HTTP status mapping & safe error responses (no raw SQL errors exposed)
- **Services** ([categories.service.js](file:///D:/shopnexa/backend/src/services/categories.service.js), [products.service.js](file:///D:/shopnexa/backend/src/services/products.service.js)) — business rules, slug generation, conflict detection, active-category enforcement
- **Repositories** ([categories.repository.js](file:///D:/shopnexa/backend/src/repositories/categories.repository.js), [products.repository.js](file:///D:/shopnexa/backend/src/repositories/products.repository.js)) — parameterized MySQL queries only
- **Utilities** ([appError.js](file:///D:/shopnexa/backend/src/utils/appError.js), [slug.js](file:///D:/shopnexa/backend/src/utils/slug.js)) — `AppError`, strict numeric parsers, `generateSlug`, `escapeLikePattern`

---

## 2. Repository Functions (`categories.repository.js`)

| Function | Purpose |
| --- | --- |
| `createCategoryRepository` | Insert new category row |
| `findCategoriesRepository` | Search (`name`/`slug`/`description` with escaped `LIKE`), status filter, pagination + total count |
| `findCategoryByIdRepository` | Fetch single category by primary key |
| `findCategoryByNameRepository` | Check duplicate name (optionally excluding `id` on update) |
| `findCategoryBySlugRepository` | Check duplicate slug (optionally excluding `id` on update) |
| `findSlugsByPrefixRepository` | Query `slug = ? OR slug LIKE ?` for collision-safe suffix generation |
| `updateCategoryRepository` | Allowlisted dynamic update (`name`, `slug`, `description`, `status`) |
| `updateCategoryStatusRepository` | Update `status` column only |
| `countProductsByCategoryIdRepository` | Count products linked to a category before delete |
| `deleteCategoryRepository` | Delete category row |

---

## 3. Service Functions (`categories.service.js`)

- `createCategoryService` — rejects duplicate `name` (`409`) and duplicate explicit `slug` (`409`); auto-generates slug from `name` with `-2`, `-3`, ... suffix on collision; maps `ER_DUP_ENTRY` race conditions to `409`.
- `getAllCategoriesService` — executes filtered, paginated query and returns `{ categories, pagination: { page, limit, total, totalPages } }`.
- `getCategoryByIdService` — returns category or throws `404`.
- `updateCategoryService` — verifies existence (`404`), checks name/slug uniqueness excluding self (`409`), returns `{ category, changed }`.
- `updateCategoryStatusService` — verifies existence (`404`), updates status, returns `{ category, changed }`.
- `deleteCategoryService` — verifies existence (`404`), blocks deletion when linked products exist (`409`), maps `ER_ROW_IS_REFERENCED_2` (`1451`) to `409`.

---

## 4. API Endpoints

### Category Endpoints (`/api/categories`)

| Method | Endpoint | Auth | Success Status | Error Statuses |
| --- | --- | --- | --- | --- |
| `POST` | `/api/categories` | Admin (`authenticate` + `requireAdmin`) | `201 Created` | `400`, `401`, `403`, `409`, `500` |
| `GET` | `/api/categories` | Public / Customer | `200 OK` | `400`, `500` |
| `GET` | `/api/categories/:id` | Public / Customer | `200 OK` | `400`, `404`, `500` |
| `PUT` | `/api/categories/:id` | Admin (`authenticate` + `requireAdmin`) | `200 OK` | `400`, `401`, `403`, `404`, `409`, `500` |
| `PATCH` | `/api/categories/:id/status` | Admin (`authenticate` + `requireAdmin`) | `200 OK` | `400`, `401`, `403`, `404`, `500` |
| `DELETE` | `/api/categories/:id` | Admin (`authenticate` + `requireAdmin`) | `200 OK` | `400`, `401`, `403`, `404`, `409`, `500` |

### Product-Category Integration Endpoints (`/api/products`)

| Method | Endpoint | Behavior |
| --- | --- | --- |
| `POST` | `/api/products` | Requires valid positive integer `category_id`; rejects nonexistent (`404`) and inactive (`400`) categories. |
| `PUT` | `/api/products/:id` | Supports optional `category_id` update; preserves existing `category_id` when omitted; allows unchanged category even if inactive; validates new category exists & is active. |
| `GET` | `/api/products` | Supports `category_id`, optional `page`/`limit`, and admin-only `unassigned=true` (`401`/`403` for non-admin). Customer listings exclude products in `inactive` categories while keeping existing unassigned products (`category_id IS NULL`). |
| `GET` | `/api/products/unassigned` | Admin-only endpoint (`401`/`403` otherwise) listing products where `category_id IS NULL`. Registered before `/:id`. |
| `GET` | `/api/products/:id` | Returns product joined with `category_name` and `category_status`; returns `404` to non-admin callers if assigned category is `inactive`. |

---

## 5. Validation & Business Rules

- **Strict ID parsing:** Regex `/^\d+$/` + `Number.isSafeInteger` positive integer checks (rejects `"   "`, booleans, floats, `0`, negative values).
- **Category name:** Required non-empty trimmed string, max `150` characters, unique.
- **Category slug:** Optional on create (auto-generated from `name` via `generateSlug` with `-2`, `-3`, ... suffix on collision); explicit duplicate slugs return `409`; max `180` characters.
- **Description:** Optional string (max `5000` characters) or `null`.
- **Status:** Strictly `'active'` or `'inactive'` (defaults to `'active'` on create).
- **Pagination / Search:** `page >= 1` (default `1`), `1 <= limit <= 100` (default `20`), `search` max `150` characters (escaped for `LIKE`).
- **Delete protection:** Categories referenced by any product cannot be deleted (`409 Conflict`).
- **Fail-closed auth:** `createAuthMiddleware(null)` rejects all admin routes with `401` by default until a real token verifier is wired into `createApp({ verifyToken })`. Client-supplied role headers are never trusted.

---

## 6. Test Results

Command executed: `node --test tests/categories.integration.test.js` (against live `shopnexa_db`)

- **Total:** `28` tests across `2` suites
- **Passed:** `28`
- **Failed:** `0`
- **Duration:** `657.8 ms`

Covered cases:
- Fail-closed default auth (`401`) when unconfigured
- All 20 Category module scenarios (admin create, customer/anon rejection, duplicate name `409`, duplicate explicit slug `409`, auto slug generation, auto duplicate suffix `-2`, list/search/pagination/status filter, get by ID, invalid ID `400`, update fields, update slug + conflict, status PATCH, invalid status `400`, delete empty `200`, delete with products `409`, delete nonexistent `404`)
- All 8 Product-Category integration & regression scenarios (create with active category, reject missing/nonexistent/inactive category, update category + preserve when omitted + allow unchanged inactive, filter by category + customer exclusion of inactive-category products + admin visibility, admin unassigned listing via route and query + `401`/`403` guards, existing data preservation, Product CRUD regression checks)

**Post-test DB check:** `categories` count is `0`; all 3 pre-existing `products` records (`id` `2`, `3`, `5`, `category_id = NULL`) remain unchanged.

---

## 7. Remaining Work / Notes

1. **Real Authentication Module:** Wire a real JWT/session `verifyToken` function into `createApp({ verifyToken })` in [app.js](file:///D:/shopnexa/backend/src/app.js) once customer/admin login and role storage are implemented. Currently admin routes fail closed with `401`.
2. **Product Write Route Protection:** `POST/PUT/DELETE /api/products` retain their pre-existing unprotected contract pending the Auth module.
3. **Existing Unassigned Products:** `products` IDs `2`, `3`, and `5` intentionally remain `category_id = NULL` until assigned by an admin using `GET /api/products/unassigned` and `PUT /api/products/:id`.
