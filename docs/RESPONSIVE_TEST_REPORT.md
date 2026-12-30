# ShopNexa — Responsive Browser Test Report

**Audit Date:** 2026-12-29  
**Tooling:** Real Headless Chromium 1260 via `playwright-core`  
**Screenshots:** `docs/screenshots/`  

---

## Viewports Tested

- **Desktop:** `1440 × 900`
- **Laptop:** `1024 × 768`
- **Tablet:** `768 × 1024`
- **Mobile:** `375 × 812`

---

## Matrix Results (60 / 60 Passed)

Every page was verified for: horizontal overflow (`scrollWidth <= innerWidth`), header overflow, element clipping outside viewport, non-empty rendered content, and loading/empty/error states.

| Page | Desktop (1440×900) | Laptop (1024×768) | Tablet (768×1024) | Mobile (375×812) | Screenshots |
|---|---|---|---|---|---|
| Home (`/`) | PASS (`scrollW=1440`) | PASS (`scrollW=1024`) | PASS (`scrollW=768`) | PASS (`scrollW=375`) | [desktop](screenshots/home-desktop.png), [tablet](screenshots/home-tablet.png), [mobile](screenshots/home-mobile.png) |
| Products (`/products`) | PASS (`scrollW=1440`) | PASS (`scrollW=1024`) | PASS (`scrollW=768`) | PASS (`scrollW=375`) | [desktop](screenshots/products-desktop.png), [tablet](screenshots/products-tablet.png), [mobile](screenshots/products-mobile.png) |
| Product Details (`/products/:id`) | PASS (`scrollW=1440`) | PASS (`scrollW=1024`) | PASS (`scrollW=768`) | PASS (`scrollW=375`) | [desktop](screenshots/product-detail-desktop.png), [mobile](screenshots/product-detail-mobile.png) |
| Login (`/login`) | PASS (`scrollW=1440`) | PASS (`scrollW=1024`) | PASS (`scrollW=768`) | PASS (`scrollW=375`) | [desktop](screenshots/login-desktop.png), [mobile](screenshots/login-mobile.png) |
| Register (`/register`) | PASS (`scrollW=1440`) | PASS (`scrollW=1024`) | PASS (`scrollW=768`) | PASS (`scrollW=375`) | [desktop](screenshots/register-desktop.png), [mobile](screenshots/register-mobile.png) |
| Cart (`/cart`) | PASS (`scrollW=1440`) | PASS (`scrollW=1024`) | PASS (`scrollW=768`) | PASS (`scrollW=375`) | [desktop](screenshots/cart-desktop.png), [mobile](screenshots/cart-mobile.png) |
| Checkout (`/checkout`) | PASS (`scrollW=1440`) | PASS (`scrollW=1024`) | PASS (`scrollW=768`) | PASS (`scrollW=375`) | [desktop](screenshots/checkout-desktop.png), [mobile](screenshots/checkout-mobile.png) |
| Customer Account (`/account`) | PASS (`scrollW=1440`) | PASS (`scrollW=1024`) | PASS (`scrollW=768`) | PASS (`scrollW=375`) | [desktop](screenshots/customer-account-desktop.png), [mobile](screenshots/customer-account-mobile.png) |
| Order Details (`/account/orders/:id`) | PASS (`scrollW=1440`) | PASS (`scrollW=1024`) | PASS (`scrollW=768`) | PASS (`scrollW=375`) | [desktop](screenshots/order-detail-desktop.png), [mobile](screenshots/order-detail-mobile.png) |
| Admin Dashboard (`/admin`) | PASS (`scrollW=1440`) | PASS (`scrollW=1024`) | PASS (`scrollW=768`) | PASS (`scrollW=375`) | [desktop](screenshots/admin-dashboard-desktop.png), [mobile](screenshots/admin-dashboard-mobile.png) |
| Admin Products (`/admin/products`) | PASS (`scrollW=1440`) | PASS (`scrollW=1024`) | PASS (`scrollW=768`) | PASS (`scrollW=375`) | [desktop](screenshots/admin-products-desktop.png), [mobile](screenshots/admin-products-mobile.png) |
| Admin Categories (`/admin/categories`) | PASS (`scrollW=1440`) | PASS (`scrollW=1024`) | PASS (`scrollW=768`) | PASS (`scrollW=375`) | [desktop](screenshots/admin-categories-desktop.png), [mobile](screenshots/admin-categories-mobile.png) |
| Admin Orders (`/admin/orders`) | PASS (`scrollW=1440`) | PASS (`scrollW=1024`) | PASS (`scrollW=768`) | PASS (`scrollW=375`) | [desktop](screenshots/admin-orders-desktop.png), [mobile](screenshots/admin-orders-mobile.png) |
| Admin Coupons (`/admin/coupons`) | PASS (`scrollW=1440`) | PASS (`scrollW=1024`) | PASS (`scrollW=768`) | PASS (`scrollW=375`) | [desktop](screenshots/admin-coupons-desktop.png), [mobile](screenshots/admin-coupons-mobile.png) |
| Admin Shipments (`/admin/shipments`) | PASS (`scrollW=1440`) | PASS (`scrollW=1024`) | PASS (`scrollW=768`) | PASS (`scrollW=375`) | [desktop](screenshots/admin-shipments-desktop.png), [mobile](screenshots/admin-shipments-mobile.png) |

---

## Mobile Navigation & Drawers (`375 × 812`)

- **Storefront Header Drawer:** PASS ([home-mobile-drawer.png](screenshots/home-mobile-drawer.png)) — opens/closes cleanly, includes search input (`aria-label="Search products"`), navigation links, cart count, and Sign In / Register actions.
- **Admin Sidebar Drawer:** PASS ([admin-mobile-drawer.png](screenshots/admin-mobile-drawer.png)) — opens/closes cleanly, supports Escape key close, exposes `role="dialog"` and `aria-modal="true"`, single close button only inside mobile drawer.

---

## Visual Defects Identified & Fixed

1. **Invisible Promo Banner CTA (`HomePage.jsx`) — HIGH (FIXED):** `"Start Shopping →"` button rendered white-on-white due to Tailwind v4 utility ordering overriding `text-slate-900` with `Button`'s `primary` `text-white`. Fixed by adding `variant="light"` to `Button.jsx`.
2. **Mobile Admin Header Wrapping (`AdminLayout.jsx`) — MEDIUM (FIXED):** Long admin email and console title wrapped and crowded at `375px`. Fixed by hiding email below `sm` breakpoint and adding `whitespace-nowrap` / truncation.
3. **Mobile Section Links Wrapping (`HomePage.jsx`) — LOW (FIXED):** `"View all →"` and `"Browse all →"` wrapped onto two lines at `375px`. Fixed with `shrink-0 whitespace-nowrap`.
4. **Admin Table Wrapping on Mobile (`AdminShipmentsPage.jsx`, `AdminOrdersPage.jsx`) — LOW (FIXED):** Order numbers, tracking codes, and status badges wrapped mid-word inside `overflow-x-auto` containers. Added `whitespace-nowrap` for crisp horizontal scrolling.

---

## Remaining Minor UX Observations

- On **tablet (`768px`)**, the storefront header hides the inline search bar (`hidden lg:flex`) while the mobile menu toggle is hidden at `md:hidden`. Users can still search directly on `/products`. Consider showing a compact search link/icon at `md` in a future iteration.
- All tables rely on clean `overflow-x-auto` horizontal scrolling at `375px` with zero page-level overflow.
