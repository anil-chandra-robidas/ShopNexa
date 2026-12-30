# ShopNexa — Frontend Performance Report

**Audit Date:** 2026-12-29  
**Bundler:** Vite v8.4.6 (Rolldown)  
**Target:** Reduce initial JS bundle below Vite's `500 kB` chunk warning threshold without sacrificing functionality.  

---

## Before vs. After Optimization

| Metric | Before (Eager Routing) | After (`React.lazy` Code Splitting) | Change |
|---|---|---|---|
| Entry JS Chunk (raw) | `573.31 kB` | **`457.94 kB`** | **-115.37 kB (-20.1%)** |
| Entry JS Chunk (gzip) | `166.20 kB` | **`147.32 kB`** | **-18.88 kB (-11.4%)** |
| CSS Bundle (raw / gzip) | `37.64 kB` / `7.39 kB` | `38.13 kB` / `7.51 kB` | +0.49 kB (+0.12 kB) |
| Vite >500 kB Chunk Warning | Yes | **None (0 warnings)** | Resolved |
| Build Duration | `1.25 s` | **`892 ms`** | Faster |

---

## Route-Level Code Splitting Architecture

`frontend/src/app/router.jsx` eagerly loads only the primary landing route (`HomePage`) and `StorefrontLayout` for the fastest initial paint. All secondary storefront, auth, customer account, and admin pages load on demand via `React.lazy()` + `<Suspense fallback={<Spinner fullPage label="Loading page..." />}>`.

### Key Lazy Chunks Generated

| Route / Layout | Chunk Size (raw) | Gzip Size |
|---|---|---|
| `AdminShipmentsPage` | `11.70 kB` | `2.88 kB` |
| `AdminCouponsPage` | `10.73 kB` | `2.96 kB` |
| `CheckoutPage` | `9.69 kB` | `2.78 kB` |
| `AdminOrderDetailPage` | `8.43 kB` | `2.48 kB` |
| `AdminDashboardPage` | `8.06 kB` | `2.55 kB` |
| `AdminCategoriesPage` | `7.35 kB` | `2.36 kB` |
| `OrderDetailPage` | `7.13 kB` | `2.14 kB` |
| `CartPage` | `6.71 kB` | `2.39 kB` |
| `AdminProductsPage` | `5.42 kB` | `1.95 kB` |
| `RegisterPage` | `5.20 kB` | `1.72 kB` |
| `AdminLayout` | `5.14 kB` | `1.87 kB` |
| `ProductDetailPage` | `5.02 kB` | `1.98 kB` |
| `ProductsPage` | `4.41 kB` | `1.92 kB` |
| `AdminProductFormPage` | `4.32 kB` | `1.51 kB` |
| `AccountOverviewPage` | `4.07 kB` | `1.19 kB` |
| `AdminCustomersPage` | `3.58 kB` | `1.31 kB` |
| `AdminOrdersPage` | `3.50 kB` | `1.28 kB` |
| `LoginPage` | `3.14 kB` | `1.32 kB` |
| `OrdersPage` | `3.10 kB` | `1.28 kB` |
| `ChangePasswordPage` | `2.83 kB` | `1.06 kB` |
| `ProfilePage` | `2.51 kB` | `1.02 kB` |
| `CategoryPage` | `2.02 kB` | `1.04 kB` |
| `AccountLayout` | `1.78 kB` | `0.84 kB` |

*(Plus shared UI/icon micro-chunks `Modal`, `Pagination`, API helpers, and Lucide icons: `0.12–1.59 kB` each.)*

---

## Dependency & Runtime Observations

- **Unused dependencies:** **None.** Every production dependency (`@reduxjs/toolkit`, `axios`, `lucide-react`, `react`, `react-dom`, `react-redux`, `react-router-dom`) is actively imported and used.
- **Images:** The current schema does not store product image URLs; `ProductVisual` renders lightweight Lucide vector icons with zero external image payload. Inline SVG favicon avoids an extra `/favicon.ico` network round trip and 404.
- **Fonts:** Inter is loaded from Google Fonts with `<link rel="preconnect">`.
- **Error Boundaries:** Added `ErrorBoundary.jsx` in `src/main.jsx` to gracefully catch unexpected rendering or chunk-load failures.
- **API Request Efficiency:**
  - `HomePage` batches products and categories in parallel via `Promise.all`.
  - **Future optimization:** Add server-side `search` query filtering to `GET /api/products` so `ProductsPage` and `AdminProductsPage` do not fetch `limit=100` for client-side search when the catalog grows large.
  - **Future optimization:** Split vendor chunks (`react`, `redux`, `router`) via Rolldown `output.codeSplitting` if you want long-term immutable browser caching across app releases.
