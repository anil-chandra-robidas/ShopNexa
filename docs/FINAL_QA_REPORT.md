# ShopNexa — Final QA Report

**Audit Date:** 2026-12-29  
**Browser Used:** Real Headless Chromium 1260 (via `playwright-core`)  
**Environment:** Local live stack — Node `v26.13.1`, Express 5.3, MySQL (`shopnexa_db`, 15 migrations), React 19.2 / Vite 8.4.6  

---

## Executive Summary

ShopNexa completed its final QA, responsive browser audit, end-to-end user journey verification, security audit, performance optimization, accessibility remediation, and production readiness review.

| Area | Result |
|---|---|
| Responsive Browser Tests (15 pages × 4 viewports) | **60 / 60 PASSED** |
| Mobile Drawer Checks (Storefront & Admin) | **2 / 2 PASSED** |
| Customer User Journey (E2E in Chromium) | **16 / 16 PASSED** |
| Admin User Journey (E2E in Chromium) | **11 / 11 PASSED** |
| Automated Accessibility Checks (15 pages) | **0 violations** (after fixes) |
| Browser Console / Page / 5xx Errors | **0 / 0 / 0** |
| Backend Regression Tests | **92 / 92 PASSED** |
| Frontend Production Build | **PASSED** (`457.94 kB` initial JS / `147.32 kB` gzip; 0 warnings) |
| `npm audit` (Production Dependencies) | **0 vulnerabilities** (both frontend & backend) |
| `npm audit` (Backend Dev Dependencies) | 2 moderate (`nodemon` → `minimatch`) |
| Database Integrity (Baseline & Cleanup) | **VERIFIED INTACT** (0 leftover test records) |

---

## Confirmed Issues Found & Fixed

| # | Severity | Area | Issue | Fix Applied | Verification |
|---|---|---|---|---|---|
| 1 | **High** | Visual / UX | Promo banner CTA button (`"Start Shopping →"`) on `HomePage.jsx` rendered white text on a white background (invisible label) due to Tailwind v4 utility override order vs `Button` `primary` variant. | Added `light` variant to `Button.jsx` and switched `HomePage.jsx` promo button to `variant="light"`. | Visually verified in `docs/screenshots/home-desktop.png` and `home-mobile.png`. |
| 2 | **Medium** | Responsive / A11y | `AdminLayout.jsx` mobile header wrapped `"ShopNexa Admin Console"` and long admin email awkwardly at `375px`; sidebar rendered duplicate close button in DOM; mobile drawer lacked `role="dialog"`, `aria-modal`, and Escape handler. | Refined mobile header (`hidden sm:block` email, `whitespace-nowrap`), rendered close button only inside mobile drawer, added dialog semantics and Escape-key listener. | Verified in `docs/screenshots/admin-dashboard-mobile.png` and Playwright check. |
| 3 | **Medium** | Performance | Single `573.31 kB` JS bundle triggered Vite >500 kB chunk warning; all 22 routes (including 9 admin pages) loaded eagerly. | Implemented route-level `React.lazy` + `Suspense` in `src/app/router.jsx`. | Initial JS dropped to `457.94 kB` (`147.32 kB` gzip); 0 warnings. |
| 4 | **Medium** | Resilience | No React Error Boundary existed to catch unexpected runtime rendering failures. | Added `ErrorBoundary.jsx` wrapping `RouterProvider` in `src/main.jsx`. | Build & E2E verified cleanly. |
| 5 | **Medium** | Accessibility | Unlabeled search inputs/filters across storefront & admin pages, unassociated modal `<label>`/`id` pairs, missing `aria-label` on icon-only shipment buttons and status toggles. | Added `aria-label`, `htmlFor`/`id` bindings across `Header`, `ProductsPage`, `AdminCategoriesPage`, `AdminProductsPage`, `AdminCouponsPage`, `AdminShipmentsPage`, and `AdminOrderDetailPage`. | Re-run Playwright audit returned `0` unlabeled controls / unnamed buttons. |
| 6 | **Low** | Accessibility | Skipped heading levels (`h1→h3` / `h1→h4`) on `HomePage`, `ProductsPage`, and `Footer`. Low contrast `text-slate-400` text on white backgrounds. | Fixed `Footer` headings (`h4`→`h2`), added `sr-only` `<h2>` landmarks in `HomePage`/`ProductsPage`, upgraded small readable text to `text-slate-500` (WCAG AA). | Re-run Playwright audit returned `0` skipped headings. |
| 7 | **Low** | Console Cleanliness | Missing favicon triggered a browser `404` console error on load. | Added inline SVG favicon and meta description in `frontend/index.html`. | Re-run Playwright audit returned `0` console errors. |
| 8 | **Low** | Mobile Tables / Links | `"View all →"` / `"Browse all →"` wrapped on mobile `HomePage`; shipment/order table cells broke mid-word on horizontal scroll. | Added `shrink-0 whitespace-nowrap` on links and `whitespace-nowrap` on table cells in `AdminShipmentsPage` and `AdminOrdersPage`. | Visually verified in screenshots. |

---

## End-to-End User Journey Results (Real Chromium)

### Customer Journey (16 / 16 Passed)
Isolated customer account created, exercised end-to-end, and cleaned up afterward:
1. Register — PASS
2. Login — PASS
3. Browse products — PASS
4. Search products (`"Mechanical"`) — PASS
5. Filter categories — PASS
6. Open product details — PASS
7. Add to cart — PASS
8. Update cart quantity (`2 × 2600 = ৳5,200.00`) — PASS
9. Apply coupon (`QAAUDIT*`, 10% capped at ৳500) — PASS
10. Open checkout — PASS
11. Place COD order (server-verified total `৳4,760.00` = `5200 - 500 + 60`) — PASS
12. View order history — PASS
13. View order details — PASS
14. View shipment on order details (after admin shipped) — PASS
15. Update profile — PASS
16. Logout — PASS

### Admin Journey (11 / 11 Passed)
Isolated temporary admin account seeded, exercised end-to-end, and deleted afterward:
1. Login & redirect to `/admin` — PASS
2. Create category via UI — PASS
3. Update category via UI — PASS
4. Create product via UI — PASS
5. Update product via UI — PASS
6. Delete throwaway test product via UI — PASS
7. Manage coupons (create capped percentage coupon) — PASS
8. Manage orders (confirm order) — PASS
9. Manage shipments (create & mark `shipped`) — PASS
10. Verify dashboard metrics reflect live order — PASS
11. Logout — PASS

---

## Remaining Open Items (Non-Blocking for Launch)

| Severity | Item | Recommendation |
|---|---|---|
| **Medium** | No `GET /api/admin/orders/:id` endpoint (admin order detail searches latest 100 orders; items appear only after status mutation). | Schedule minor API enhancement post-launch. |
| **Medium** | No `GET /api/admin/customers` endpoint (UI displays verified count & recent ordering customers transparently). | Add paginated endpoint when customer directory management is needed. |
| **Medium** | No seeded admin user in DB currently (`customers` has only customer `id=42`). | Provision a production admin account securely via one-off script after deployment. |
| **Medium** | No backend CORS middleware (by design for same-origin proxy). | Deploy behind Nginx same-origin reverse proxy (recommended) or add explicit `CORS_ORIGIN` allowlist middleware. |
| **Low** | Backend `devDependencies` (`nodemon` → `minimatch`) have 2 moderate advisories. | Not installed in production (`npm ci --omit=dev`); upgrade `nodemon` during routine maintenance. |
| **Informational** | Product images and descriptions are not stored in the current DB schema; newsletter input is preview-only. | Clearly disclosed in UI; planned for future feature iteration. |
| **Informational** | In-memory rate limiter is single-instance only. | Swap store to Redis if scaling backend horizontally across multiple instances. |

---

## Database Integrity Verification

After all automated backend tests and real-browser E2E runs:
- **Baseline products preserved unchanged:**
  - `id=2`: `Gaming Mouse`, `price: 1500.00`, `stock: 20`, `category_id: null`
  - `id=3`: `Man Wood`, `price: 20.00`, `stock: 10`, `category_id: null`
  - `id=5`: `ShopNexa Test Product`, `price: 1500.00`, `stock: 25`, `category_id: null`
- **Baseline customer preserved unchanged:** `id=42` (`role: customer`)
- **Leftover test rows:** `0` across `categories`, `orders`, `coupons`, `shipments`, `carts`, `revoked_tokens`, and `inventory_movements`.
- **Migrations applied:** `15 / 15`.

---

## Related Reports

- [RESPONSIVE_TEST_REPORT.md](file:///D:/shopnexa/docs/RESPONSIVE_TEST_REPORT.md)
- [SECURITY_FINAL_REPORT.md](file:///D:/shopnexa/docs/SECURITY_FINAL_REPORT.md)
- [PERFORMANCE_REPORT.md](file:///D:/shopnexa/docs/PERFORMANCE_REPORT.md)
- [PRODUCTION_DEPLOYMENT_GUIDE.md](file:///D:/shopnexa/docs/PRODUCTION_DEPLOYMENT_GUIDE.md)
