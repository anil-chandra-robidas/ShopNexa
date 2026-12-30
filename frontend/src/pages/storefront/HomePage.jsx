import React, { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  Truck,
  ShieldCheck,
  TicketPercent,
  FolderOpen,
  Banknote,
  Package,
} from "lucide-react";
import { getProductsApi } from "../../api/products.api.js";
import { getCategoriesApi } from "../../api/categories.api.js";
import { ProductCard } from "../../components/products/ProductCard.jsx";
import { ProductVisual } from "../../components/products/ProductVisual.jsx";
import { ProductGridSkeleton } from "../../components/common/LoadingSkeleton.jsx";
import { ErrorState } from "../../components/common/ErrorState.jsx";
import { EmptyState } from "../../components/common/EmptyState.jsx";
import { getButtonClasses } from "../../components/common/Button.jsx";
import { extractErrorMessage, formatCurrency } from "../../utils/format.js";

export const HomePage = () => {
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [catalogTotal, setCatalogTotal] = useState(null);
  const [categoryTotal, setCategoryTotal] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [prodRes, catRes] = await Promise.all([
        getProductsApi({ page: 1, limit: 12 }),
        getCategoriesApi({ status: "active", page: 1, limit: 8 }),
      ]);
      const prodItems = prodRes.data || [];
      const catItems = catRes.data || [];
      setProducts(prodItems);
      setCategories(catItems);
      setCatalogTotal(prodRes.pagination?.total ?? prodItems.length);
      setCategoryTotal(catRes.pagination?.total ?? catItems.length);
    } catch (err) {
      setError(extractErrorMessage(err, "Failed to load storefront data"));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const featuredProducts = products.slice(0, 4);
  const latestProducts = products.length > 4 ? [...products].reverse().slice(0, 4) : [];
  const heroSpotlight = products[0] || null;
  const heroSecondary = products.slice(1, 3);

  // Adaptive grid keeps sparse catalogs feeling balanced and intentional.
  const categoryGridClass =
    categories.length === 1
      ? "grid grid-cols-1 sm:max-w-md"
      : categories.length === 2
        ? "grid grid-cols-1 gap-4 sm:grid-cols-2 lg:max-w-3xl"
        : "grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4";

  const productGridClass =
    featuredProducts.length <= 2
      ? "grid grid-cols-1 gap-5 sm:grid-cols-2"
      : featuredProducts.length === 3
        ? "grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3"
        : "grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4";

  return (
    <div>
      {/* Editorial Hero */}
      <section className="relative overflow-hidden border-b border-[#e6e8ef] bg-white">
        <div className="bg-grid-subtle pointer-events-none absolute inset-0" aria-hidden="true" />
        {/* Restrained ambient indigo highlight */}
        <div
          className="pointer-events-none absolute -top-24 right-0 h-96 w-96 rounded-full bg-indigo-100/55 blur-3xl"
          aria-hidden="true"
        />

        <div className="relative mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8 lg:py-20">
          <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-12">
            <div className="lg:col-span-7">
              <div className="inline-flex items-center gap-2 rounded-full border border-indigo-200/80 bg-indigo-50/90 px-3 py-1 text-xs font-semibold text-indigo-700">
                <span className="h-1.5 w-1.5 rounded-full bg-indigo-600" aria-hidden="true" />
                Live Inventory · COD Checkout · Tracked Delivery
              </div>

              <h1 className="mt-5 text-3xl font-bold tracking-tight text-slate-900 sm:text-5xl lg:text-[52px] lg:leading-[1.08]">
                Thoughtfully curated goods, delivered with clarity.
              </h1>

              <p className="mt-4 max-w-xl text-base leading-relaxed text-slate-600 sm:text-[17px]">
                ShopNexa combines real-time stock checks, transparent pricing in BDT, promo coupon
                validation, and reliable Cash on Delivery tracking across every order.
              </p>

              <div className="mt-7 flex flex-wrap items-center gap-3">
                <Link
                  to="/products"
                  className={getButtonClasses({ variant: "primary", size: "lg" })}
                >
                  <span>Browse Catalog</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <Link
                  to="/register"
                  className={getButtonClasses({ variant: "secondary", size: "lg" })}
                >
                  Create Account
                </Link>
              </div>

              {(catalogTotal !== null || categoryTotal !== null) && (
                <dl className="mt-9 flex flex-wrap gap-x-9 gap-y-4 border-t border-slate-200/80 pt-6">
                  {catalogTotal !== null && (
                    <div>
                      <dt className="text-xs font-medium text-slate-500">Live Products</dt>
                      <dd className="mt-0.5 text-xl font-bold tracking-tight tabular-nums text-slate-900">
                        {catalogTotal}
                      </dd>
                    </div>
                  )}
                  {categoryTotal !== null && (
                    <div>
                      <dt className="text-xs font-medium text-slate-500">Active Categories</dt>
                      <dd className="mt-0.5 text-xl font-bold tracking-tight tabular-nums text-slate-900">
                        {categoryTotal}
                      </dd>
                    </div>
                  )}
                  <div>
                    <dt className="text-xs font-medium text-slate-500">Free Shipping</dt>
                    <dd className="mt-0.5 text-xl font-bold tracking-tight tabular-nums text-slate-900">
                      Over ৳5,000
                    </dd>
                  </div>
                </dl>
              )}
            </div>

            {/* Right Showcase: Live Catalog Spotlight when data exists, else clean trust panel */}
            <div className="lg:col-span-5">
              <h2 className="sr-only">Storefront Highlights</h2>
              {heroSpotlight && !loading && !error ? (
                <div className="space-y-3 rounded-3xl border border-[#e6e8ef] bg-white/95 p-4 shadow-[var(--shadow-card-hover)] sm:p-5">
                  <div className="flex items-center justify-between px-1">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      Catalog Spotlight
                    </span>
                    <Link
                      to="/products"
                      className="text-xs font-semibold text-indigo-600 hover:text-indigo-700"
                    >
                      Explore all →
                    </Link>
                  </div>

                  <Link
                    to={`/products/${heroSpotlight.id}`}
                    className="group block rounded-2xl border border-slate-100 bg-slate-50/50 p-3 transition-all hover:border-indigo-200 hover:bg-white"
                  >
                    <ProductVisual
                      name={heroSpotlight.name}
                      id={heroSpotlight.id}
                      imageUrl={heroSpotlight.image_url || heroSpotlight.imageUrl || ""}
                      alt={heroSpotlight.name}
                      className="h-40"
                    />
                    <div className="mt-3 flex items-center justify-between gap-3 px-1">
                      <div className="min-w-0">
                        <p className="truncate text-[11px] font-semibold uppercase tracking-wide text-indigo-600">
                          {heroSpotlight.category_name || "General"}
                        </p>
                        <p className="truncate text-sm font-semibold text-slate-900 group-hover:text-indigo-700">
                          {heroSpotlight.name}
                        </p>
                      </div>
                      <span className="shrink-0 text-sm font-bold tabular-nums text-slate-900">
                        {formatCurrency(heroSpotlight.price)}
                      </span>
                    </div>
                  </Link>

                  {heroSecondary.length > 0 && (
                    <div className="grid grid-cols-2 gap-3">
                      {heroSecondary.map((item) => (
                        <Link
                          key={item.id}
                          to={`/products/${item.id}`}
                          className="group flex items-center gap-2.5 rounded-xl border border-slate-100 bg-white p-2.5 transition-all hover:border-indigo-200 hover:shadow-[var(--shadow-xs-soft)]"
                        >
                          <ProductVisual
                            name={item.name}
                            id={item.id}
                            imageUrl={item.image_url || item.imageUrl || ""}
                            alt={item.name}
                            size="xs"
                            className="shrink-0 rounded-lg"
                          />
                          <div className="min-w-0">
                            <p className="truncate text-xs font-semibold text-slate-900 group-hover:text-indigo-700">
                              {item.name}
                            </p>
                            <p className="text-[11px] font-medium tabular-nums text-slate-500">
                              {formatCurrency(item.price)}
                            </p>
                          </div>
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <div className="rounded-2xl border border-[#e6e8ef] bg-white/95 p-5 shadow-[var(--shadow-card-hover)] sm:p-6">
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Why Shop With ShopNexa
                  </p>
                  <div className="mt-4 divide-y divide-slate-100">
                    <div className="flex items-start gap-3.5 py-3.5 first:pt-0">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                        <ShieldCheck className="h-4.5 w-4.5" aria-hidden="true" />
                      </div>
                      <div>
                        <h3 className="text-sm font-semibold text-slate-900">Server-Verified Pricing</h3>
                        <p className="mt-0.5 text-xs leading-relaxed text-slate-500">
                          Every cart subtotal, discount, and stock count is validated atomically at checkout.
                        </p>
                      </div>
                    </div>
                    <div className="flex items-start gap-3.5 py-3.5">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
                        <Truck className="h-4.5 w-4.5" aria-hidden="true" />
                      </div>
                      <div>
                        <h3 className="text-sm font-semibold text-slate-900">Tracked Shipments</h3>
                        <p className="mt-0.5 text-xs leading-relaxed text-slate-500">
                          View courier details, tracking numbers, and timestamps in your order portal.
                        </p>
                      </div>
                    </div>
                    <div className="flex items-start gap-3.5 py-3.5 last:pb-0">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
                        <Banknote className="h-4.5 w-4.5" aria-hidden="true" />
                      </div>
                      <div>
                        <h3 className="text-sm font-semibold text-slate-900">Cash on Delivery</h3>
                        <p className="mt-0.5 text-xs leading-relaxed text-slate-500">
                          Pay securely on arrival with Idempotency-Key protection against duplicate orders.
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-7xl space-y-16 px-4 py-14 sm:px-6 sm:py-16 lg:px-8">
        {loading && (
          <div className="space-y-6">
            <div className="h-6 w-48 animate-pulse rounded bg-slate-200" aria-hidden="true" />
            <ProductGridSkeleton count={4} />
          </div>
        )}

        {!loading && error && (
          <ErrorState
            title="Storefront temporarily unavailable"
            message={error}
            onRetry={loadData}
          />
        )}

        {!loading && !error && (
          <>
            {/* Featured Categories */}
            <section aria-labelledby="categories-heading">
              <div className="mb-6 flex items-end justify-between gap-4">
                <div>
                  <h2 id="categories-heading" className="text-2xl font-bold tracking-tight text-slate-900">
                    Shop by Category
                  </h2>
                  <p className="mt-1 text-sm text-slate-500">
                    Active collections available across the ShopNexa catalog.
                  </p>
                </div>
                <Link
                  to="/products"
                  className="shrink-0 whitespace-nowrap text-sm font-semibold text-indigo-600 transition-colors hover:text-indigo-700"
                >
                  View all →
                </Link>
              </div>

              {categories.length === 0 ? (
                <EmptyState
                  icon={FolderOpen}
                  title="No active categories yet"
                  description="Categories created in the Admin Console will appear here automatically."
                />
              ) : (
                <div className={categoryGridClass}>
                  {categories.map((cat) => (
                    <Link
                      key={cat.id}
                      to={`/categories/${encodeURIComponent(cat.slug)}`}
                      className="group flex items-start gap-3.5 rounded-2xl border border-[#e6e8ef] bg-white p-5 shadow-[var(--shadow-card)] transition-all duration-200 hover:-translate-y-0.5 hover:border-indigo-200 hover:shadow-[var(--shadow-card-hover)]"
                    >
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 transition-colors group-hover:bg-indigo-600 group-hover:text-white">
                        <FolderOpen className="h-5 w-5" aria-hidden="true" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="truncate text-[15px] font-semibold text-slate-900 group-hover:text-indigo-700">
                            {cat.name}
                          </h3>
                          <ArrowRight
                            className="h-4 w-4 shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-indigo-600"
                            aria-hidden="true"
                          />
                        </div>
                        <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-slate-500">
                          {cat.description || "Explore products in this collection"}
                        </p>
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </section>

            {/* Featured Products */}
            <section aria-labelledby="featured-heading">
              <div className="mb-6 flex items-end justify-between gap-4">
                <div>
                  <h2 id="featured-heading" className="text-2xl font-bold tracking-tight text-slate-900">
                    Featured Products
                  </h2>
                  <p className="mt-1 text-sm text-slate-500">
                    Live items fetched directly from our catalog with real-time stock.
                  </p>
                </div>
                <Link
                  to="/products"
                  className="shrink-0 whitespace-nowrap text-sm font-semibold text-indigo-600 transition-colors hover:text-indigo-700"
                >
                  Browse all →
                </Link>
              </div>

              {featuredProducts.length === 0 ? (
                <EmptyState
                  icon={Package}
                  title="No products available yet"
                  description="Products added through the Admin Console will appear here automatically."
                />
              ) : (
                <div className={productGridClass}>
                  {featuredProducts.map((product) => (
                    <ProductCard key={product.id} product={product} />
                  ))}
                </div>
              )}
            </section>

            {/* Promotional Band */}
            <section className="relative overflow-hidden rounded-3xl bg-slate-900 px-6 py-11 text-white sm:px-12 sm:py-12">
              <div className="bg-grid-dark pointer-events-none absolute inset-0" aria-hidden="true" />
              <div className="relative flex flex-col items-start justify-between gap-6 lg:flex-row lg:items-center">
                <div className="max-w-xl">
                  <p className="text-xs font-semibold uppercase tracking-wider text-indigo-300">
                    Flexible Checkout
                  </p>
                  <h2 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">
                    Promo coupons verified right at checkout.
                  </h2>
                  <p className="mt-2.5 text-sm leading-relaxed text-slate-300">
                    Apply fixed or percentage discount codes during checkout. Shipping is free on
                    orders over ৳5,000, with transparent Cash on Delivery.
                  </p>
                </div>
                <Link
                  to="/products"
                  className={getButtonClasses({
                    variant: "light",
                    size: "lg",
                    className: "shrink-0 whitespace-nowrap",
                  })}
                >
                  <span>Start Shopping</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
            </section>

            {/* Latest Arrivals (only shown separately when catalog has > 4 products) */}
            {latestProducts.length > 0 && (
              <section aria-labelledby="latest-heading">
                <div className="mb-6 flex items-end justify-between gap-4">
                  <div>
                    <h2 id="latest-heading" className="text-2xl font-bold tracking-tight text-slate-900">
                      Latest Arrivals
                    </h2>
                    <p className="mt-1 text-sm text-slate-500">
                      Recently added products in the ShopNexa catalog.
                    </p>
                  </div>
                </div>
                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
                  {latestProducts.map((product) => (
                    <ProductCard key={`latest-${product.id}`} product={product} />
                  ))}
                </div>
              </section>
            )}

            {/* Shopping Benefits */}
            <section
              aria-labelledby="benefits-heading"
              className="grid grid-cols-1 gap-4 border-t border-slate-200/80 pt-12 sm:grid-cols-2 lg:grid-cols-4"
            >
              <h2 id="benefits-heading" className="sr-only">
                Shopping Benefits
              </h2>
              {[
                {
                  icon: Truck,
                  title: "Tracked Delivery",
                  desc: "Courier name, tracking number, and dispatch updates in one view.",
                },
                {
                  icon: Banknote,
                  title: "Cash on Delivery",
                  desc: "Convenient COD payment available across eligible orders.",
                },
                {
                  icon: ShieldCheck,
                  title: "Verified Totals",
                  desc: "Prices, stock, and order totals are strictly computed server-side.",
                },
                {
                  icon: TicketPercent,
                  title: "Promo Support",
                  desc: "Redeem active fixed and percentage coupons at checkout.",
                },
              ].map(({ icon: Icon, title, desc }) => (
                <div
                  key={title}
                  className="rounded-2xl border border-[#e6e8ef] bg-white p-5 shadow-[var(--shadow-xs-soft)]"
                >
                  <div className="mb-3 flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
                    <Icon className="h-4.5 w-4.5" aria-hidden="true" />
                  </div>
                  <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
                  <p className="mt-1 text-xs leading-relaxed text-slate-500">{desc}</p>
                </div>
              ))}
            </section>
          </>
        )}
      </div>
    </div>
  );
};

export default HomePage;
