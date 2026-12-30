# ShopNexa — Frontend Regression Report

## 1. Backend Regression Tests (Unmodified Backend)

Executed against live MySQL (`shopnexa_db`) using `node --test`:

```text
node --test tests/auth.security.test.js tests/categories.integration.test.js tests/cart-checkout-orders.test.js tests/finalization.test.js
```

| Suite | Result |
|---|---|
| Authentication & Authorization Security Suite | Pass |
| Cart, Checkout, Order, Inventory & Coupon Suite | Pass |
| Category Module Tests (1–20) | Pass |
| Product-Category Integration & Regression Tests (1–8) | Pass |
| Finalization Suite (Coupons, Shipments, Dashboard, Rate Limits, Security) | Pass |
| **Total** | **92 / 92 passed (0 failed, 0 skipped, ~5.12s)** |

## 2. Live Browser & API Workflow Verification

Executed against the live backend and freshly built Vite preview bundle using headless Chromium CDP:

| Workflow | Status |
|---|---|
| Admin register + login | Pass |
| Customer register + login | Pass |
| Admin category create | Pass |
| Admin product create | Pass |
| Admin coupon create | Pass |
| Customer cart add item | Pass |
| Customer checkout (COD + coupon + Idempotency-Key) | Pass |
| Admin order confirm | Pass |
| Admin shipment create | Pass |
| Interactive UI Admin login form → redirect to `/admin` with session token | Pass |

Temporary QA records created during browser QA (including `inventory_movements`, `shipments`, `payments`, `order_items`, `orders`, `coupons`, `carts`, `products`, `categories`, `customers`) were cleaned up afterward.

## 3. Frontend Production Build & Audit

- **Build command:** `npm run build` in `frontend/`
- **Audit command:** `npm audit --json` in `frontend/`
- **Vulnerabilities:** `0` (`info: 0`, `low: 0`, `moderate: 0`, `high: 0`, `critical: 0`) across `117` dependencies (`43` prod, `75` dev).
- **Bundle splitting:** Route-level lazy loading preserved across all secondary storefront, auth, customer account, and admin routes; primary landing chunk loads eagerly.

## 4. Existing Frontend Test Scripts

`frontend/package.json` defines `dev`, `build`, and `preview` scripts (no unit test runner configured in the repository). Verification was performed via real Chromium CDP rendering/overflow checks, live API workflows, `npm run build`, `npm audit`, and the 92-test backend regression suite.

## 5. Strict Backend Protection Checklist

- [x] No backend source files modified
- [x] No database schema changes
- [x] No migrations added or edited
- [x] No API endpoint contracts changed
- [x] No authentication or RBAC logic replaced
- [x] No mock API responses introduced
- [x] No hardcoded dashboard metrics introduced
