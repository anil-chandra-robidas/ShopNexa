# ShopNexa — Responsive QA Report

## Test Environment

- **Browser:** Real headless Google Chrome via Chrome DevTools Protocol (CDP)
- **Server:** Live unmodified Express backend (`127.0.0.1:5000`) + Vite production preview (`127.0.0.1:4173`)
- **Database:** Live MySQL `shopnexa_db` (all temporary QA rows cleaned up after testing)
- **Viewports Tested:** Desktop `1440px`, Laptop `1024px`, Tablet `768px`, Mobile `375px`

## Summary Results

| Metric | Result |
|---|---|
| Total route × viewport checks | **35** |
| Horizontal overflows (`scrollWidth > innerWidth + 1`) | **0** |
| Empty views | **0** |
| Console errors | **0** |
| Uncaught page errors | **0** |
| Screenshots captured & inspected | **17** |

## Routes Verified

### Public Storefront & Auth
- `/` (`1440px`, `1024px`, `768px`, `375px`) — Pass (0 overflow)
- `/products` (`1440px`, `375px`) — Pass (0 overflow)
- `/products/:id` (`1440px`, `375px`) — Pass (0 overflow)
- `/categories/:slug` (`1440px`) — Pass (0 overflow)
- `/login` (`1440px`) — Pass (0 overflow)
- `/register` (`1440px`, `375px`) — Pass (0 overflow)

### Authenticated Customer Flows
- `/cart` (`1440px`, `375px`) — Pass (0 overflow)
- `/checkout` (`1440px`, `375px`) — Pass (0 overflow)
- `/account` (`1440px`) — Pass (0 overflow)
- `/account/orders` (`1440px`) — Pass (0 overflow)
- `/account/orders/:id` (`1440px`, `375px`) — Pass (0 overflow)
- `/account/profile` (`1440px`) — Pass (0 overflow)
- `/account/change-password` (`1440px`) — Pass (0 overflow)

### Authenticated Admin Console
- `/admin` (`1440px`, `1024px`, `768px`, `375px`) — Pass (0 overflow)
- `/admin/products` (`1440px`, `375px`) — Pass (0 overflow)
- `/admin/products/:id/edit` (`1440px`) — Pass (0 overflow)
- `/admin/categories` (`1440px`) — Pass (0 overflow)
- `/admin/orders` (`1440px`) — Pass (0 overflow)
- `/admin/orders/:id` (`1440px`) — Pass (0 overflow)
- `/admin/customers` (`1440px`) — Pass (0 overflow)
- `/admin/coupons` (`1440px`) — Pass (0 overflow)
- `/admin/shipments` (`1440px`) — Pass (0 overflow)

## Visual Inspection Findings & Fixes

1. **BDT Symbol (`৳`) Font Spacing:** Previously rendered cramped under Inter fallback on Windows Chromium. Fixed by adding `Noto Sans Bengali` to `index.html` and `--font-sans`.
2. **Product Studio Placeholders:** Upgraded flat pastel rectangles in `ProductVisual.jsx` to architectural studio pedestals with dot-grid texture and cohesive indigo/slate palettes.
3. **Cart Item Count Pluralization:** Spotted `1 items` in `v3-cart-1440.png` and updated `CartPage.jsx` to render `1 item` / `N items`.
4. **Hero & Category Balance:** Added live Catalog Spotlight in the hero and adaptive grid sizing so sparse catalogs remain visually balanced without empty column gaps.
5. **Order Detail Progress Stepper:** Added a connecting horizontal progress line across the 5 fulfillment steps.
6. **Leftover Audit Files:** Removed `frontend/_audit_redesign.html` and `frontend/_audit_redesign.jsx`.

## Notes

- Interactive login screenshot/flow verified via real DOM input events and form submission redirecting admin to `/admin`.
- On full-page CDP capture of `/login`, `min-h-[calc(100vh-4rem)]` expands to the overridden screenshot height; on standard browser viewports the card sits vertically centered.
