import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, ArrowUpDown, FolderOpen } from "lucide-react";
import { getCategoriesApi } from "../../api/categories.api.js";
import { getProductsApi } from "../../api/products.api.js";
import { ProductCard } from "../../components/products/ProductCard.jsx";
import { Breadcrumb } from "../../components/common/Breadcrumb.jsx";
import { Select } from "../../components/common/Select.jsx";
import { ProductGridSkeleton } from "../../components/common/LoadingSkeleton.jsx";
import { ErrorState } from "../../components/common/ErrorState.jsx";
import { EmptyState } from "../../components/common/EmptyState.jsx";
import { Pagination } from "../../components/common/Pagination.jsx";
import { getButtonClasses } from "../../components/common/Button.jsx";
import { extractErrorMessage } from "../../utils/format.js";

const PAGE_SIZE = 12;

export const CategoryPage = () => {
  const { slug } = useParams();
  const [category, setCategory] = useState(null);
  const [products, setProducts] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: PAGE_SIZE, total: 0, totalPages: 0 });
  const [page, setPage] = useState(1);
  const [sort, setSort] = useState("default");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    setPage(1);
    setSort("default");
  }, [slug]);

  const loadCategoryProducts = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const catRes = await getCategoriesApi({ status: "active", page: 1, limit: 100 });
      const matched = (catRes.data || []).find((c) => c.slug === slug);
      if (!matched) {
        setCategory(null);
        setProducts([]);
        setError("Category not found or inactive.");
        setLoading(false);
        return;
      }

      setCategory(matched);
      const prodRes = await getProductsApi({
        category_id: matched.id,
        ...(sort !== "default" ? { page: 1, limit: 100 } : { page, limit: PAGE_SIZE }),
      });
      const data = prodRes.data || [];
      setProducts(data);
      setPagination(
        prodRes.pagination || { page, limit: PAGE_SIZE, total: data.length, totalPages: data.length === 0 ? 0 : 1 },
      );
    } catch (err) {
      setError(extractErrorMessage(err, "Failed to load category"));
    } finally {
      setLoading(false);
    }
  }, [slug, page, sort]);

  useEffect(() => {
    loadCategoryProducts();
  }, [loadCategoryProducts]);

  const sortedProducts = useMemo(() => {
    if (sort === "default") return products;
    const copy = [...products];
    if (sort === "price_asc") return copy.sort((a, b) => Number(a.price) - Number(b.price));
    if (sort === "price_desc") return copy.sort((a, b) => Number(b.price) - Number(a.price));
    if (sort === "name_asc") return copy.sort((a, b) => String(a.name || "").localeCompare(String(b.name || "")));
    return copy;
  }, [products, sort]);

  const displayPagination = useMemo(() => {
    if (sort === "default") return pagination;
    const total = sortedProducts.length;
    const totalPages = total === 0 ? 0 : Math.ceil(total / PAGE_SIZE);
    return { page: Math.min(page, Math.max(1, totalPages)), limit: PAGE_SIZE, total, totalPages };
  }, [sort, pagination, sortedProducts.length, page]);

  const visibleProducts = useMemo(() => {
    if (sort === "default") return sortedProducts;
    const start = (displayPagination.page - 1) * PAGE_SIZE;
    return sortedProducts.slice(start, start + PAGE_SIZE);
  }, [sort, sortedProducts, displayPagination.page]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
      <Breadcrumb
        items={[
          { label: "Home", to: "/" },
          { label: "Products", to: "/products" },
          { label: category?.name || "Category" },
        ]}
        className="mb-5"
      />

      {loading && <ProductGridSkeleton count={4} />}
      {!loading && error && (
        <div className="space-y-4">
          <ErrorState title="Category unavailable" message={error} onRetry={loadCategoryProducts} />
          <Link
            to="/products"
            className={getButtonClasses({ variant: "secondary", size: "md" })}
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>All Products</span>
          </Link>
        </div>
      )}

      {!loading && !error && category && (
        <>
          <div className="relative mb-7 overflow-hidden rounded-2xl border border-[#e6e8ef] bg-white p-6 shadow-[var(--shadow-card)]">
            <div className="bg-grid-subtle pointer-events-none absolute inset-0 opacity-60" aria-hidden="true" />
            <div className="relative flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="flex items-start gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
                <FolderOpen className="h-6 w-6" aria-hidden="true" />
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
                  Category
                </p>
                <div className="mt-0.5 flex flex-wrap items-center gap-2.5">
                  <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
                    {category.name}
                  </h1>
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold tabular-nums text-slate-700">
                    {displayPagination.total}
                  </span>
                </div>
                {category.description && (
                  <p className="mt-1.5 max-w-2xl text-sm text-slate-500">
                    {category.description}
                  </p>
                )}
              </div>
            </div>

            {displayPagination.total > 1 && (
              <Select
                id="category-sort"
                label="Sort products"
                hideLabel
                icon={ArrowUpDown}
                value={sort}
                onChange={(e) => {
                  setSort(e.target.value);
                  setPage(1);
                }}
                className="min-w-44"
              >
                <option value="default">Featured Order</option>
                <option value="price_asc">Price: Low to High</option>
                <option value="price_desc">Price: High to Low</option>
                <option value="name_asc">Name: A–Z</option>
              </Select>
            )}
            </div>
          </div>

          {visibleProducts.length === 0 ? (
            <EmptyState
              icon={FolderOpen}
              title="No products in this category yet"
              description="Check back later or explore other active categories."
              action={
                <Link
                  to="/products"
                  className={getButtonClasses({ variant: "primary", size: "md" })}
                >
                  Browse All Products
                </Link>
              }
            />
          ) : (
            <>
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
                onPageChange={setPage}
              />
            </>
          )}
        </>
      )}
    </div>
  );
};

export default CategoryPage;
