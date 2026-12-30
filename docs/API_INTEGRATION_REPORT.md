# ShopNexa — Frontend API Integration Report

**Date:** 2026-12-29  
**Backend Target:** `http://localhost:5000/api` (proxied via Vite dev server at `/api`)  
**Backend Modifications:** None (existing verified backend preserved intact)

---

## 1. Centralized HTTP Client & Auth Handling

- **Client:** [axios.js](file:///D:/shopnexa/frontend/src/api/axios.js)
- **Base URL:** `import.meta.env.VITE_API_BASE_URL || "/api"` (see [`.env.example`](file:///D:/shopnexa/frontend/.env.example))
- **Token Handling:**
  - Short-lived JWT (`15m`) stored in `sessionStorage` (`shopnexa_access_token`) via [token.js](file:///D:/shopnexa/frontend/src/utils/token.js) — cleared on tab close, logout, or `401`.
  - Request interceptor attaches `Authorization: Bearer <token>`.
  - Response interceptor hooks into [store.js](file:///D:/shopnexa/frontend/src/app/store.js):
    - `401` on non-credential endpoints dispatches `forceLogout()`, `resetCartState()`, and notifies the user to sign in again.
    - `403` displays an error toast with the backend authorization message.
- **CORS Strategy:**
  - The unmodified Express backend does not send CORS headers.
  - Local development uses Vite's built-in proxy (`/api -> http://localhost:5000` in [vite.config.js](file:///D:/shopnexa/frontend/vite.config.js)) so browser requests stay same-origin with zero CORS errors.
  - For cross-origin production deployments, either serve the frontend behind the same reverse proxy routing `/api` to Express, or enable an explicit CORS origin allowlist on the backend.

---

## 2. Integrated Endpoint Matrix

| Frontend Module | Endpoint | Method | Auth | Backend Contract Verified |
| --- | --- | --- | --- | --- |
| `auth.api.js` | `/auth/register` | `POST` | Public | `201 { message, data: user }` |
| `auth.api.js` | `/auth/login` | `POST` | Public | `200 { message, data: { token, tokenType, expiresIn, user } }` |
| `auth.api.js` | `/auth/me` | `GET` | Bearer | `200 { message, data: user }` |
| `auth.api.js` | `/auth/profile` | `PUT` | Bearer | `200 { message, data: user, changed }` |
| `auth.api.js` | `/auth/change-password` | `PATCH` | Bearer | `200 { message }` (triggers re-login) |
| `auth.api.js` | `/auth/logout` | `POST` | Bearer | `200 { message }` |
| `products.api.js` | `/products` | `GET` | Optional | `200 { message, data[], pagination }` |
| `products.api.js` | `/products/unassigned` | `GET` | Admin | `200 { message, data[], pagination }` |
| `products.api.js` | `/products/:id` | `GET` | Optional | `200 { message, data }` |
| `products.api.js` | `/products` | `POST` | Admin | `201 { message, productId }` |
| `products.api.js` | `/products/:id` | `PUT` | Admin | `200 { message, data: { productId, changed } }` |
| `products.api.js` | `/products/:id` | `DELETE` | Admin | `200 { message, deletedProductId }` |
| `categories.api.js` | `/categories` | `GET` | Public | `200 { message, data[], pagination }` |
| `categories.api.js` | `/categories/:id` | `GET` | Public | `200 { message, data }` |
| `categories.api.js` | `/categories` | `POST` | Admin | `201 { message, categoryId, data }` |
| `categories.api.js` | `/categories/:id` | `PUT` | Admin | `200 { message, data, changed }` |
| `categories.api.js` | `/categories/:id/status` | `PATCH` | Admin | `200 { message, data, changed }` |
| `categories.api.js` | `/categories/:id` | `DELETE` | Admin | `200 { message, deletedCategoryId }` |
| `cart.api.js` | `/cart` | `GET` | Bearer | `200 { message, data: { id, status, items[], item_count, subtotal } }` |
| `cart.api.js` | `/cart/items` | `POST` | Bearer | `200 { message, data: cart }` |
| `cart.api.js` | `/cart/items/:id` | `PUT` | Bearer | `200 { message, data: cart }` |
| `cart.api.js` | `/cart/items/:id` | `DELETE` | Bearer | `200 { message, data: cart }` |
| `cart.api.js` | `/cart` | `DELETE` | Bearer | `200 { message, data: cart }` |
| `checkout.api.js` | `/checkout` | `POST` | Bearer | Header `Idempotency-Key`; `201`/`200 { message, idempotentReplay, data: order }` |
| `orders.api.js` | `/orders` | `GET` | Bearer | `200 { message, data[], pagination }` |
| `orders.api.js` | `/orders/:id` | `GET` | Bearer | `200 { message, data: order (items, payments, shipments) }` |
| `orders.api.js` | `/orders/:id/cancel` | `POST` | Bearer | `200 { message, data: order }` |
| `orders.api.js` | `/admin/orders` | `GET` | Admin | `200 { message, data[], pagination }` |
| `orders.api.js` | `/admin/orders/:id/status` | `PATCH` | Admin | `200 { message, data: order }` |
| `coupons.api.js` | `/admin/coupons` | `GET` | Admin | `200 { message, data[], pagination }` |
| `coupons.api.js` | `/admin/coupons/:id` | `GET` | Admin | `200 { message, data }` |
| `coupons.api.js` | `/admin/coupons` | `POST` | Admin | `201 { message, couponId, data }` |
| `coupons.api.js` | `/admin/coupons/:id` | `PUT` | Admin | `200 { message, data, changed }` |
| `coupons.api.js` | `/admin/coupons/:id/status` | `PATCH` | Admin | `200 { message, data, changed }` |
| `coupons.api.js` | `/admin/coupons/:id` | `DELETE` | Admin | `200 { message, deletedCouponId }` |
| `shipments.api.js` | `/admin/shipments` | `GET` | Admin | `200 { message, data[], pagination }` |
| `shipments.api.js` | `/admin/shipments/:id` | `GET` | Admin | `200 { message, data }` |
| `shipments.api.js` | `/admin/shipments` | `POST` | Admin | `201 { message, shipmentId, data }` |
| `shipments.api.js` | `/admin/shipments/:id` | `PUT` | Admin | `200 { message, data, changed }` |
| `shipments.api.js` | `/admin/shipments/:id/status` | `PATCH` | Admin | `200 { message, data }` |
| `dashboard.api.js` | `/admin/dashboard/summary` | `GET` | Admin | `200 { message, data: summary }` |

---

## 3. Documented Backend Gaps (Handled Honestly, Zero Fake Data)

1. **No `GET /api/admin/customers` endpoint:** `AdminCustomersPage` shows `total_customers` and deduplicated customers from `GET /api/admin/dashboard/summary` (`recent_orders`) with an explicit informational notice.
2. **No `GET /api/admin/orders/:id` endpoint:** `AdminOrderDetailPage` locates the order via `GET /api/admin/orders?limit=100` and loads linked shipments via `GET /api/admin/shipments?order_id=:id`. After a status update, the `PATCH` response hydrates line items directly.
3. **No standalone `POST /api/coupons/validate` endpoint:** `CartPage` queues the entered coupon code in Redux and sends it to `POST /api/checkout`, where the backend validates and calculates the authoritative discount and total.
4. **No `search` query param on `GET /api/products`:** `ProductsPage` and `AdminProductsPage` fetch up to `limit=100` products and filter client-side when a search term is entered.
5. **No `image_url` or `description` columns on `products`:** UI uses deterministic icon visuals ([ProductVisual.jsx](file:///D:/shopnexa/frontend/src/components/products/ProductVisual.jsx)) with no external fake image URLs or fabricated descriptions.
6. **No newsletter backend endpoint:** Newsletter form displays a clear preview-only notice without pretending to submit data.
7. **UTC timestamps for coupons & shipments:** Admin `datetime-local` inputs explicitly format/parse UTC (`Z`) via [format.js](file:///D:/shopnexa/frontend/src/utils/format.js) to match the backend's strict UTC database session.
