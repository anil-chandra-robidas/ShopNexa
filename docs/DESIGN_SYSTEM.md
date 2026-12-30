# ShopNexa — Design System Reference

## 1. Visual Identity

- **Brand Primary:** Deep Indigo / Violet (`#4f46e5` / `indigo-600`, hover `#4338ca`, soft tint `#eef2ff`)
- **Neutral Secondary:** Slate (`#0f172a` primary text, `#334155` / `#475569` body, `#64748b` muted)
- **Canvas Background:** `#f7f8fa` (soft neutral white)
- **Surface:** `#ffffff` (pure white cards, modals, header, sidebar)
- **Borders:** Subtle `#e6e8ef` (cards/dividers), Strong `#d5d9e2` (interactive inputs/controls)

## 2. Design Tokens (`frontend/src/styles/index.css`)

```css
--font-sans: "Inter", "Noto Sans Bengali", ui-sans-serif, system-ui, ...;
--color-brand-50 .. --color-brand-900: #eef2ff .. #312e81;
--color-canvas: #f7f8fa;
--color-surface: #ffffff;
--color-surface-muted: #f3f4f7;
--color-border-subtle: #e6e8ef;
--color-border-strong: #d5d9e2;
--radius-card: 1rem;
--radius-control: 0.625rem;
--radius-pill: 9999px;
--shadow-xs-soft: 0 1px 2px 0 rgb(15 23 42 / 0.04);
--shadow-card: 0 1px 2px 0 rgb(15 23 42 / 0.03), 0 1px 3px 0 rgb(15 23 42 / 0.04);
--shadow-card-hover: 0 8px 24px -6px rgb(15 23 42 / 0.08), 0 2px 6px -2px rgb(15 23 42 / 0.04);
--shadow-popover: 0 14px 34px -8px rgb(15 23 42 / 0.14), 0 4px 12px -4px rgb(15 23 42 / 0.06);
--shadow-button-primary: 0 1px 2px 0 rgb(49 46 129 / 0.28), inset 0 1px 0 0 rgb(255 255 255 / 0.14);
```

## 3. Typography Rules

- Headings: `Inter`, tight tracking (`tracking-tight`), bold (`font-bold`).
- Prices & KPIs: Always `tabular-nums` with `Noto Sans Bengali` fallback so `৳` aligns crisply with digits.
- IDs, Order Numbers, Tracking Numbers, Coupon Codes, Slugs: `font-mono`.

## 4. Texture & Motion Utilities

- `.bg-grid-subtle` — light hairline grid for editorial hero & category banners.
- `.bg-grid-dark` — subtle dark grid for slate-900 promotional band, auth split panels, and featured revenue KPI.
- `.bg-dots-subtle` — micro-dot backdrop for `ProductVisual` studio pedestals.
- `.animate-fade-in`, `.animate-scale-in`, `.animate-slide-up` — restrained cubic-bezier transitions honoring `prefers-reduced-motion: reduce`.

## 5. Reusable Components (`frontend/src/components/common/`)

| Component | Purpose | Key Features |
|---|---|---|
| `Button` / `getButtonClasses` | Primary, secondary, danger, ghost, outlinePrimary, light | `rounded-[10px]`, loading spinner, focus ring |
| `Input` | Text, email, tel, number, password, datetime | Label, hint, error, icon, password visibility toggle |
| `Select` | Styled native dropdown | Label, hint, error, leading icon, custom chevron |
| `Badge` | Status & stock pills | Color map via `status.js`, optional `dot` prop |
| `Card` / `CardHeader` | Elevated white containers | `rounded-2xl`, `#e6e8ef` border, soft shadow |
| `Modal` | Accessible dialog | Focus trap, ESC close, scroll lock, restore focus, `animate-scale-in` |
| `ConfirmDialog` | Destructive/state confirmations | Cancel-focused default, optional preview slot, inline errors |
| `Dropdown` | Header & profile menus | Click-outside & ESC handling, ARIA menu roles |
| `DataTable` | Desktop/tablet tabular data | `md+` breakpoint, caption, consistent header styling (paired with mobile cards) |
| `Pagination` | Range & page navigation | Ellipsis windowing, `tabular-nums`, accessible labels |
| `Breadcrumb` | Route context navigation | `aria-current="page"`, truncated long segments |
| `PageHeader` | Unified page headings | Eyebrow, title, badge, responsive actions slot |
| `EmptyState` | Zero-data feedback | Dashed border, icon box, optional CTA |
| `ErrorState` / `ErrorBanner` | Error feedback & retry | `role="alert"`, retry trigger |
| `LoadingSkeleton` | Layout-shift-free loading | `ProductGridSkeleton`, `TableSkeleton`, `DashboardSkeleton`, `ProductDetailSkeleton` |
| `ToastContainer` | Global notifications | `aria-live="polite"`, auto-dismiss, manual close |
| `Spinner` | Full-page/inline suspense loader | Accessible status label |
| `ErrorBoundary` | React runtime safety | Clean reload recovery card |

## 6. Breakpoints

- Mobile: `< 640px` (verified at `375px`)
- Tablet: `768px` (`md`)
- Laptop: `1024px` (`lg`)
- Desktop: `1440px` (`xl` / `max-w-7xl`)
