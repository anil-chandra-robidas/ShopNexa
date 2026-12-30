import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  Search,
  SlidersHorizontal,
  ArrowUpDown,
  X,
  Package,
} from "lucide-react";
import { getProductsApi } from "../../api/products.api.js";
import { getCategoriesApi } from "../../api/categories.api.js";
import { ProductCard } from "../../components/products/ProductCard.jsx";
import { PageHeader } from "../../components/common/PageHeader.jsx";
import { Breadcrumb } from "../../components/common/Breadcrumb.jsx";
import { Select } from "../../components/common/Select.jsx";
import { Button } from "../../components/common/Button.jsx";
import { ProductGridSkeleton } from "../../components/common/LoadingSkeleton.jsx";
import { ErrorState } from "../../components/common/ErrorState.jsx";
import { EmptyState } from "../../components/common/EmptyState.jsx";
import { Pagination } from "../../components/common/Pagination.jsx";
import { extractErrorMessage } from "../../utils/format.js";

const PAGE_SIZE = 12;
const CLIENT_FETCH_LIMIT = 100;

const SORT_OPTIONS = [
  { value: "default", label: "Featured Order" },
  { value: "price_asc", label: "Price: Low to High" },
  { value: "price_desc", label: "Price: High to Low" },
  { value: "name_asc", label: "Name: A–Z" },
];

const sortProducts = (items, sortKey) => {
  if (sortKey === "default") return items;
  const copy = [...items];
  if (sortKey === "price_asc") {
    return copy.sort((a, b) => Number(a.price) - Number(b.price));
  }
  if (sortKey === "price_desc") {
    return copy.sort((a, b) => Number(b.price) - Number(a.price));
  }
  if (sortKey === "name_asc") {
    return copy.sort((a, b) => String(a.name || "").localeCompare(String(b.name || "")));
  }
  return copy;
};

export const ProductsPage = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialSearch = searchParams.get("search") || "";
  const initialCat = searchParams.get("category_id") || "";
  const initialSort = searchParams.get("sort") || "default";
  const initialPage = Math.max(1, Number(searchParams.get("page")) || 1);

  const [searchInput, setSearchInput] = useState(initialSearch);
  const [products, setProducts] = useState([]);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: PAGE_SIZE,
    total: 0,
    totalPages: 0,
  });
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [filterDrawerOpen, setFilterDrawerOpen] = useState(false);

  const requestIdRef = useRef(0);
  const needsClientMode = Boolean(initialSearch || initialSort !== "default");

  useEffect(() => {
    setSearchInput(initialSearch);
  }, [initialSearch]);

  useEffect(() => {
    if (!filterDrawerOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e) => {
      if (e.key === "Escape") setFilterDrawerOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [filterDrawerOpen]);

  useEffect(() => {
    let active = true;
    getCategoriesApi({ status: "active", page: 1, limit: 100 })
      .then((res) => {
        if (active) setCategories(res.data || []);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const fetchProducts = useCallback(async () => {
    const reqId = ++requestIdRef.current;
    setLoading(true);
    setError("");
    try {
      const params = needsClientMode
        ? { page: 1, limit: CLIENT_FETCH_LIMIT }
        : { page: initialPage, limit: PAGE_SIZE };
      if (initialCat) params.category_id = initialCat;

      const res = await getProductsApi(params);
      if (reqId !== requestIdRef.current) return;

      const data = res.data || [];
      setProducts(data);
      setPagination(
        res.pagination || {
          page: initialPage,
          limit: PAGE_SIZE,
          total: data.length,
          totalPages: data.length === 0 ? 0 : 1,
        },
      );
    } catch (err) {
      if (reqId !== requestIdRef.current) return;
      setError(extractErrorMessage(err, "Failed to load products"));
    } finally {
      if (reqId === requestIdRef.current) setLoading(false);
    }
  }, [initialCat, initialPage, needsClientMode]);

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  const processedProducts = useMemo(() => {
    let list = products;
    if (initialSearch) {
      const term = initialSearch.toLowerCase();
      list = list.filter(
        (p) =>
          String(p.name || "").toLowerCase().includes(term) ||
          String(p.category_name || "").toLowerCase().includes(term),
      );
    }
    return sortProducts(list, initialSort);
  }, [products, initialSearch, initialSort]);

  const displayPagination = useMemo(() => {
    if (!needsClientMode) return pagination;
    const total = processedProducts.length;
    const totalPages = total === 0 ? 0 : Math.ceil(total / PAGE_SIZE);
    const safePage = Math.min(initialPage, Math.max(1, totalPages));
    return { page: safePage, limit: PAGE_SIZE, total, totalPages };
  }, [needsClientMode, pagination, processedProducts.length, initialPage]);

  const visibleProducts = useMemo(() => {
    if (!needsClientMode) return processedProducts;
    const start = (displayPagination.page - 1) * PAGE_SIZE;
    return processedProducts.slice(start, start + PAGE_SIZE);
  }, [needsClientMode, processedProducts, displayPagination.page]);

  const updateParams = (updates) => {
    const next = new URLSearchParams(searchParams);
    Object.entries(updates).forEach(([k, v]) => {
      if (v === "" || v === null || v === undefined || (k === "sort" && v === "default")) {
        next.delete(k);
      } else {
        next.set(k, String(v));
      }
    });
    setSearchParams(next);
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    updateParams({ search: searchInput.trim(), page: 1 });
  };

  const clearFilters = () => {
    setSearchInput("");
    setSearchParams({});
    setFilterDrawerOpen(false);
  };

  const activeCategory = categories.find((c) => String(c.id) === String(initialCat));
  const hasActiveFilters = Boolean(initialSearch || initialCat || initialSort !== "default");
  const activeFilterCount =
    (initialSearch ? 1 : 0) + (initialCat ? 1 : 0) + (initialSort !== "default" ? 1 : 0);
  const clientTruncated = Boolean(needsClientMode && pagination.total > CLIENT_FETCH_LIMIT);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
      <Breadcrumb items={[{ label: "Home", to: "/" }, { label: "Products" }]} className="mb-4" />

      <PageHeader
        title="All Products"
        description="Explore our complete catalog with live stock availability and transparent pricing."
        badge={
          <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold tabular-nums text-indigo-700 ring-1 ring-inset ring-indigo-600/15">
            {displayPagination.total}
          </span>
        }
        className="mb-7"
      />

      {/* Unified Filter Toolbar */}
      <div className="mb-6 rounded-2xl border border-[#e6e8ef] bg-white p-3.5 shadow-[var(--shadow-card)] sm:p-4">
        <div className="flex flex-col gap-3 md:flex-row md:items-center">
          <form onSubmit={handleSearchSubmit} className="relative flex-1">
            <label htmlFor="catalog-search" className="sr-only">
              Search products or categories
            </label>
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              id="catalog-search"
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search by product or category name..."
              className="w-full rounded-[10px] border border-[#d5d9e2] bg-white py-2.5 pr-9 pl-9 text-sm text-slate-900 placeholder:text-slate-400 transition-colors hover:border-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
            {searchInput && (
              <button
                type="button"
                aria-label="Clear search query"
                onClick={() => {
                  setSearchInput("");
                  updateParams({ search: "", page: 1 });
                }}
                className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </form>

          {/* Mobile Filter Drawer Trigger */}
          <div className="flex items-center gap-2 md:hidden">
            <Button
              variant="secondary"
              onClick={() => setFilterDrawerOpen(true)}
              className="flex-1 justify-center"
            >
              <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
              <span>Filters &amp; Sort</span>
              {activeFilterCount > 0 && (
                <span className="ml-1 rounded-full bg-indigo-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
                  {activeFilterCount}
                </span>
              )}
            </Button>
            {hasActiveFilters && (
              <Button variant="ghost" size="md" onClick={clearFilters}>
                Reset
              </Button>
            )}
          </div>

          {/* Desktop / Tablet Controls */}
          <div className="hidden items-center gap-2.5 md:flex">
            <Select
              id="catalog-category-filter"
              label="Filter by category"
              hideLabel
              icon={SlidersHorizontal}
              value={initialCat}
              onChange={(e) => updateParams({ category_id: e.target.value, page: 1 })}
              className="min-w-44"
            >
              <option value="">All Categories</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </Select>

            <Select
              id="catalog-sort"
              label="Sort products"
              hideLabel
              icon={ArrowUpDown}
              value={initialSort}
              onChange={(e) => updateParams({ sort: e.target.value, page: 1 })}
              className="min-w-44"
            >
              {SORT_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </Select>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="inline-flex h-[42px] items-center gap-1 rounded-[10px] border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
                Clear
              </button>
            )}
          </div>
        </div>

        {/* Active Filter Chips */}
        {hasActiveFilters && (
          <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
            <span className="text-[11px] font-medium text-slate-500">Active:</span>
            {initialSearch && (
              <button
                type="button"
                onClick={() => {
                  setSearchInput("");
                  updateParams({ search: "", page: 1 });
                }}
                className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2.5 py-1 text-xs font-medium text-indigo-700 hover:bg-indigo-100"
              >
                Search: &ldquo;{initialSearch}&rdquo;
                <X className="h-3 w-3" aria-hidden="true" />
              </button>
            )}
            {activeCategory && (
              <button
                type="button"
                onClick={() => updateParams({ category_id: "", page: 1 })}
                className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2.5 py-1 text-xs font-medium text-indigo-700 hover:bg-indigo-100"
              >
                {activeCategory.name}
                <X className="h-3 w-3" aria-hidden="true" />
              </button>
            )}
            {initialSort !== "default" && (
              <button
                type="button"
                onClick={() => updateParams({ sort: "default", page: 1 })}
                className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-200"
              >
                {SORT_OPTIONS.find((o) => o.value === initialSort)?.label}
                <X className="h-3 w-3" aria-hidden="true" />
              </button>
            )}
          </div>
        )}

        {clientTruncated && (
          <p role="status" className="mt-2.5 text-xs text-slate-500">
            Search and sorting apply to the first {CLIENT_FETCH_LIMIT} products returned by the API.
            Filter by category to narrow larger catalogs.
          </p>
        )}
      </div>

      {/* Responsive Mobile Filter Drawer */}
      {filterDrawerOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end bg-slate-900/45 backdrop-blur-[2px] md:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Filter and sort products"
          onClick={() => setFilterDrawerOpen(false)}
        >
          <div
            className="animate-slide-up w-full rounded-t-3xl bg-white p-5 pb-7 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-slate-200" aria-hidden="true" />
            <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="text-base font-semibold text-slate-900">Filters &amp; Sort</h2>
              <button
                type="button"
                onClick={() => setFilterDrawerOpen(false)}
                aria-label="Close filters"
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <div className="space-y-4">
              <Select
                id="mobile-category-filter"
                label="Category"
                value={initialCat}
                onChange={(e) => updateParams({ category_id: e.target.value, page: 1 })}
              >
                <option value="">All Categories</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </Select>

              <Select
                id="mobile-sort-filter"
                label="Sort by"
                value={initialSort}
                onChange={(e) => updateParams({ sort: e.target.value, page: 1 })}
              >
                {SORT_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </Select>

              <div className="grid grid-cols-2 gap-2 pt-2">
                <Button variant="secondary" onClick={clearFilters}>
                  Clear All
                </Button>
                <Button onClick={() => setFilterDrawerOpen(false)}>
                  Apply
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {loading && <ProductGridSkeleton count={8} />}
      {!loading && error && (
        <ErrorState
          title="Could not load products"
          message={error}
          onRetry={fetchProducts}
        />
      )}

      {!loading && !error && visibleProducts.length === 0 && (
        <EmptyState
          icon={Package}
          title="No products match your criteria"
          description="Try clearing your search query or choosing a different category."
          action={
            hasActiveFilters ? (
              <Button variant="secondary" onClick={clearFilters}>
                Clear Filters
              </Button>
            ) : null
          }
        />
      )}

      {!loading && !error && visibleProducts.length > 0 && (
        <>
          <h2 className="sr-only">Product Catalog</h2>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {visibleProducts.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>

          <Pagination
            page={displayPagination.page}
            totalPages={displayPagination.totalPages}
            total={displayPagination.total}
            pageSize={PAGE_SIZE}
            onPageChange={(nextPage) => updateParams({ page: nextPage })}
          />
        </>
      )}
    </div>
  );
};

export default ProductsPage;
