# ShopNexa — Frontend Test & Build Report

**Date:** 2026-12-29  
**Frontend:** `frontend/` (React `19.2`, Vite `8.4`, Tailwind CSS v4, Redux Toolkit, React Router `7`, Axios)  
**Backend:** `backend/` (unmodified, verified `92/92` tests passing)

---

## 1. Production Build Verification

Command executed: `npm run build` (in `D:\shopnexa\frontend`)

- **Exit Code:** `0`
- **Modules Transformed:** `2373`
- **Duration:** `409 ms`
- **Artifacts:**
  - `dist/index.html` — `0.74 kB` (`0.43 kB` gzip)
  - `dist/assets/index-BzKDnJ_p.css` — `37.64 kB` (`7.39 kB` gzip)
  - `dist/assets/index-DWBrZGZw.js` — `573.31 kB` (`166.20 kB` gzip)
- **Dependency Audit (`npm install`):** `0` vulnerabilities.

Advisory note: Vite reported the single JS chunk exceeds `500 kB` minified; route-level `React.lazy()` code splitting can shrink the initial storefront chunk in a follow-up pass.

---

## 2. Live Proxy + Backend End-to-End Integration Checks

Executed against live Vite dev server (`http://127.0.0.1:5174`, proxying `/api` → `http://127.0.0.1:5000`) and live Express/MySQL backend:

| # | Flow Verified | Result |
| --- | --- | --- |
| 1 | SPA HTML fallback for 13 routes (`/`, `/products`, `/products/2`, `/categories/test`, `/login`, `/register`, `/cart`, `/checkout`, `/account`, `/account/orders`, `/admin`, `/admin/coupons`, `/admin/shipments`) | Passed (`200`) |
| 2 | Public catalog reads (`GET /api/products`, `GET /api/categories`) through Vite proxy | Passed (`3` baseline products) |
| 3 | Customer & admin registration + JWT login via Vite proxy | Passed (`201` / `200`) |
| 4 | Customer RBAC rejection on admin APIs (`dashboard/summary`, `coupons`, `shipments`) | Passed (`403`) |
| 5 | Admin category, product, and percentage coupon creation | Passed (`201`) |
| 6 | Customer cart add (`subtotal: 4000`) → checkout with coupon (`discount: 400`, `shipping: 60`, `total: 3660`) + `Idempotency-Key` replay (`200`, `idempotentReplay: true`) | Passed |
| 7 | Admin order confirmation (`PATCH /api/admin/orders/:id/status`) + shipment creation & status update (`shipped`) | Passed (`201` / `200`) |
| 8 | Customer order details include live shipment tracking number | Passed (`200`) |
| 9 | Admin dashboard summary reflects live order & customer metrics | Passed (`200`) |
| 10 | Profile edit (`PUT /api/auth/profile`), logout (`POST /api/auth/logout`), and revoked token rejection (`GET /api/auth/me` → `401`) | Passed |

**Script Result:** `ALL_PROXY_INTEGRATION_CHECKS_PASSED` (exit code `0`).

---

## 3. Post-Test Database Verification

Verified via MySQL query after cleanup:

- `0` leftover rows across: `categories`, `customers`, `revoked_tokens`, `carts`, `cart_items`, `orders`, `order_items`, `payments`, `shipments`, `inventory_movements`, `coupons`, `product_reviews`, `wishlists`.
- All `3` baseline products untouched:
  - `id: 2` — `Gaming Mouse` (`1500.00`, stock `20`, `category_id: null`)
  - `id: 3` — `Man Wood` (`20.00`, stock `10`, `category_id: null`)
  - `id: 5` — `ShopNexa Test Product` (`1500.00`, stock `25`, `category_id: null`)

---

## 4. Responsive & Interactive Testing Scope

- **Not executed in this CLI session:** Automated headless browser click-through (e.g., Playwright/Cypress) or visual screenshot inspection across `1440px`, `1024px`, `768px`, and `375px` viewports.
- **Implemented structurally:** Mobile drawer menu (`md:hidden`), collapsible admin sidebar (`lg:hidden`), responsive CSS grids (`grid-cols-1 sm:grid-cols-2 lg:grid-cols-4`), `overflow-x-auto` tables, `overflow-x: hidden` on `body`, and responsive modal sizing.
- **Recommended next step:** Open both servers locally (`npm run dev` in `backend/` and `npm run dev` in `frontend/`) and perform a quick visual walkthrough on desktop and mobile widths.

---

## 5. Running Locally

```bash
# Terminal 1 — Backend (http://localhost:5000)
cd backend
npm run dev

# Terminal 2 — Frontend (http://localhost:5173, proxies /api -> localhost:5000)
cd frontend
npm run dev
```
