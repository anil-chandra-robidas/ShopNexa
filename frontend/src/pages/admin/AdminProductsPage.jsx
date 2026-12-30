import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  Plus,
  Pencil,
  Trash2,
  Search,
  RefreshCw,
  X,
  Package,
  SlidersHorizontal,
} from "lucide-react";
import {
  getProductsApi,
  getUnassignedProductsApi,
  deleteProductApi,
} from "../../api/products.api.js";
import { getCategoriesApi } from "../../api/categories.api.js";
import { ProductVisual } from "../../components/products/ProductVisual.jsx";
import { PageHeader } from "../../components/common/PageHeader.jsx";
import { Select } from "../../components/common/Select.jsx";
import { DataTable } from "../../components/common/DataTable.jsx";
import { Badge } from "../../components/common/Badge.jsx";
import { Button, getButtonClasses } from "../../components/common/Button.jsx";
import { ConfirmDialog } from "../../components/common/ConfirmDialog.jsx";
import { TableSkeleton } from "../../components/common/LoadingSkeleton.jsx";
import { ErrorState } from "../../components/common/ErrorState.jsx";
import { EmptyState } from "../../components/common/EmptyState.jsx";
import { Pagination } from "../../components/common/Pagination.jsx";
import { useToast } from "../../hooks/useToast.js";
import { formatCurrency, formatDate, extractErrorMessage } from "../../utils/format.js";

const PAGE_SIZE = 10;
const SEARCH_FETCH_LIMIT = 100;

const getProductImageUrl = (product) =>
  product?.image_url ||
  product?.imageUrl ||
  product?.thumbnail_url ||
  product?.thumbnail ||
  product?.image ||
  "";

const getStockMeta = (rawStock) => {
  const stock = Number(rawStock ?? 0);
  const safeStock = Number.isFinite(stock) && stock > 0 ? Math.floor(stock) : 0;
  const countText = safeStock === 1 ? "1 unit" : `${safeStock} units`;
  if (safeStock <= 0) return { status: "cancelled", label: "Out of stock", countText };
  if (safeStock <= 5) return { status: "pending", label: "Low stock", countText };
  return { status: "active", label: "In stock", countText };
};

export const AdminProductsPage = () => {
  const toast = useToast();
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [categoryError, setCategoryError] = useState("");
  const [pagination, setPagination] = useState({
    page: 1,
    limit: PAGE_SIZE,
    total: 0,
    totalPages: 0,
  });
  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [onlyUnassigned, setOnlyUnassigned] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  const requestIdRef = useRef(0);
  const hasLoadedRef = useRef(false);

  useEffect(() => {
    let active = true;
    getCategoriesApi({ page: 1, limit: 100 })
      .then((res) => {
        if (!active) return;
        setCategories(res.data || []);
        setCategoryError("");
      })
      .catch(() => {
        if (!active) return;
        setCategoryError("Category filter options could not be loaded.");
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      const trimmed = searchInput.trim();
      setSearch((prev) => {
        if (prev !== trimmed) setPage(1);
        return trimmed;
      });
    }, 250);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const loadProducts = useCallback(
    async ({ isRefresh = false } = {}) => {
      const currentRequestId = ++requestIdRef.current;
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setError("");

      try {
        const params = search
          ? { page: 1, limit: SEARCH_FETCH_LIMIT }
          : { page, limit: PAGE_SIZE };
        let res;
        if (onlyUnassigned) {
          res = await getUnassignedProductsApi(params);
        } else {
          if (categoryId) params.category_id = categoryId;
          res = await getProductsApi(params);
        }

        if (currentRequestId !== requestIdRef.current) return;

        const data = res.data || [];
        hasLoadedRef.current = true;
        setProducts(data);
        setPagination(
          res.pagination || {
            page,
            limit: PAGE_SIZE,
            total: data.length,
            totalPages: data.length === 0 ? 0 : 1,
          },
        );
      } catch (err) {
        if (currentRequestId !== requestIdRef.current) return;
        setError(extractErrorMessage(err, "Failed to load products"));
      } finally {
        if (currentRequestId === requestIdRef.current) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [page, categoryId, onlyUnassigned, search],
  );

  useEffect(() => {
    loadProducts({ isRefresh: hasLoadedRef.current && !error });
  }, [loadProducts]);

  const filteredProducts = useMemo(() => {
    if (!search) return products;
    const term = search.toLowerCase();
    return products.filter(
      (p) =>
        String(p.name || "").toLowerCase().includes(term) ||
        String(p.category_name || "").toLowerCase().includes(term) ||
        String(p.id).includes(term),
    );
  }, [products, search]);

  const displayPagination = useMemo(() => {
    if (!search) return pagination;
    const total = filteredProducts.length;
    const totalPages = total === 0 ? 0 : Math.ceil(total / PAGE_SIZE);
    const safePage = Math.min(page, Math.max(1, totalPages));
    return { page: safePage, limit: PAGE_SIZE, total, totalPages };
  }, [search, pagination, filteredProducts.length, page]);

  useEffect(() => {
    if (displayPagination.totalPages > 0 && page > displayPagination.totalPages) {
      setPage(displayPagination.totalPages);
    }
  }, [displayPagination.totalPages, page]);

  const visibleProducts = useMemo(() => {
    if (!search) return filteredProducts;
    const start = (displayPagination.page - 1) * PAGE_SIZE;
    return filteredProducts.slice(start, start + PAGE_SIZE);
  }, [search, filteredProducts, displayPagination.page]);

  const rangeStart =
    displayPagination.total === 0 ? 0 : (displayPagination.page - 1) * PAGE_SIZE + 1;
  const rangeEnd = Math.min(
    displayPagination.total,
    (displayPagination.page - 1) * PAGE_SIZE + visibleProducts.length,
  );

  const hasActiveFilters = Boolean(searchInput.trim() || categoryId || onlyUnassigned);
  const searchTruncated = Boolean(search && pagination.total > SEARCH_FETCH_LIMIT);
  const isBusy = loading || refreshing;
  const showInitialSkeleton = loading && !hasLoadedRef.current;

  const clearFilters = () => {
    setSearchInput("");
    setSearch("");
    setCategoryId("");
    setOnlyUnassigned(false);
    setPage(1);
  };

  const openDeleteModal = (product) => {
    setDeleteError("");
    setDeleteTarget(product);
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setDeleteError("");
    try {
      await deleteProductApi(deleteTarget.id);
      toast.success(`Deleted "${deleteTarget.name}"`);
      const wasOnlyItemOnPage = visibleProducts.length === 1 && page > 1;
      setDeleteTarget(null);
      if (wasOnlyItemOnPage) {
        setPage((prev) => Math.max(1, prev - 1));
      } else {
        loadProducts({ isRefresh: true });
      }
    } catch (err) {
      const msg = extractErrorMessage(err, "Cannot delete product");
      setDeleteError(msg);
      toast.error(msg);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Products"
        description="Manage catalog inventory, pricing, stock status, and category assignments."
        badge={
          <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold tabular-nums text-indigo-700 ring-1 ring-inset ring-indigo-600/15">
            {displayPagination.total}
          </span>
        }
        actions={
          <>
            <Button
              variant="secondary"
              disabled={isBusy}
              onClick={() => loadProducts({ isRefresh: hasLoadedRef.current })}
              aria-label="Refresh product list"
              className="min-h-[42px]"
            >
              <RefreshCw
                className={`h-4 w-4 ${refreshing ? "animate-spin text-indigo-600" : ""}`}
                aria-hidden="true"
              />
              <span>Refresh</span>
            </Button>

            <Link
              to="/admin/products/create"
              className={getButtonClasses({
                variant: "primary",
                size: "md",
                className: "min-h-[42px] flex-1 whitespace-nowrap sm:flex-initial",
              })}
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Create Product</span>
            </Link>
          </>
        }
      />

      {/* Search & Filters */}
      <section
        aria-label="Product search and filters"
        className="rounded-2xl border border-[#e6e8ef] bg-white p-4 shadow-[var(--shadow-card)]"
      >
        <div className="flex flex-col gap-3 xl:flex-row xl:items-center">
          <div className="relative flex-1">
            <label htmlFor="admin-product-search" className="sr-only">
              Search products by name, category, or ID
            </label>
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              id="admin-product-search"
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search by name, category, or ID..."
              className="w-full rounded-[10px] border border-[#d5d9e2] bg-white py-2.5 pr-9 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
            {searchInput && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => {
                  setSearchInput("");
                  setSearch("");
                  setPage(1);
                }}
                className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Select
              id="admin-product-category"
              label="Filter products by category"
              hideLabel
              icon={SlidersHorizontal}
              disabled={onlyUnassigned}
              value={categoryId}
              onChange={(e) => {
                setCategoryId(e.target.value);
                setPage(1);
              }}
              wrapperClassName="w-full sm:w-auto"
              className="sm:min-w-48"
            >
              <option value="">All Categories</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name} ({cat.status})
                </option>
              ))}
            </Select>

            <label
              htmlFor="admin-products-unassigned"
              className={`inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-[10px] border px-3 py-2 text-sm font-medium transition-colors focus-within:ring-2 focus-within:ring-indigo-500/20 ${
                onlyUnassigned
                  ? "border-indigo-300 bg-indigo-50 text-indigo-700"
                  : "border-[#d5d9e2] bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              <input
                id="admin-products-unassigned"
                type="checkbox"
                checked={onlyUnassigned}
                onChange={(e) => {
                  setOnlyUnassigned(e.target.checked);
                  setCategoryId("");
                  setPage(1);
                }}
                className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
              />
              <span className="whitespace-nowrap">Unassigned only</span>
            </label>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="inline-flex min-h-[42px] items-center gap-1 rounded-[10px] border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
                Clear
              </button>
            )}
          </div>
        </div>

        {categoryError && (
          <p role="status" className="mt-2.5 text-xs text-amber-700">
            {categoryError}
          </p>
        )}
        {searchTruncated && (
          <p role="status" className="mt-2.5 text-xs text-slate-500">
            Showing search matches from the first {SEARCH_FETCH_LIMIT} products returned by the API.
            Use the category filter to narrow larger catalogs.
          </p>
        )}
      </section>

      {showInitialSkeleton && (
        <TableSkeleton rows={5} columns={5} mobileCards={4} label="Loading products..." />
      )}

      {!showInitialSkeleton && error && (
        <ErrorState
          title="Could not load products"
          message={error}
          onRetry={() => loadProducts({ isRefresh: false })}
        />
      )}

      {!showInitialSkeleton && !error && (
        <section
          aria-labelledby="products-list-heading"
          className="rounded-2xl border border-[#e6e8ef] bg-white p-4 shadow-[var(--shadow-card)] sm:p-6"
        >
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <h2 id="products-list-heading" className="text-base font-semibold text-slate-900">
                Catalog Inventory
              </h2>
              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold tabular-nums text-slate-700">
                {displayPagination.total}
              </span>
            </div>

            <div className="flex items-center gap-3 text-xs text-slate-500" aria-live="polite">
              {isBusy ? (
                <span className="font-medium text-indigo-600">Updating...</span>
              ) : (
                displayPagination.total > 0 && (
                  <span className="tabular-nums">
                    Showing {rangeStart}–{rangeEnd} of {displayPagination.total}{" "}
                    {displayPagination.total === 1 ? "product" : "products"}
                  </span>
                )
              )}
            </div>
          </div>

          {visibleProducts.length === 0 ? (
            <EmptyState
              icon={Package}
              title={hasActiveFilters ? "No products match your filters" : "No products yet"}
              description={
                hasActiveFilters
                  ? "Try adjusting your search query, category filter, or unassigned toggle."
                  : "Get started by creating your first product in the ShopNexa catalog."
              }
              action={
                hasActiveFilters ? (
                  <Button variant="secondary" onClick={clearFilters}>
                    Clear Filters
                  </Button>
                ) : (
                  <Link
                    to="/admin/products/create"
                    className={getButtonClasses({ variant: "primary", size: "md" })}
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    <span>Create Product</span>
                  </Link>
                )
              }
            />
          ) : (
            <div className={isBusy ? "opacity-60 transition-opacity" : "transition-opacity"}>
              {/* Mobile Stacked Cards */}
              <ul className="space-y-3 md:hidden" aria-label="Product list">
                {visibleProducts.map((product) => {
                  const stockMeta = getStockMeta(product.stock);
                  const imageUrl = getProductImageUrl(product);
                  return (
                    <li
                      key={product.id}
                      className="rounded-xl border border-slate-200 bg-slate-50/40 p-4"
                    >
                      <div className="flex items-start gap-3">
                        <ProductVisual
                          name={product.name}
                          id={product.id}
                          imageUrl={imageUrl}
                          alt={product.name}
                          size="thumb"
                          className="shrink-0 rounded-xl"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-start justify-between gap-2">
                            <Link
                              to={`/admin/products/${product.id}/edit`}
                              className="line-clamp-2 break-words text-sm font-semibold text-slate-900 hover:text-indigo-700"
                            >
                              {product.name}
                            </Link>
                            <span className="shrink-0 font-mono text-[11px] font-medium text-slate-500">
                              #{product.id}
                            </span>
                          </div>

                          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                            {product.category_name ? (
                              <>
                                <span className="max-w-full truncate rounded-md bg-white px-2 py-0.5 text-xs font-medium text-slate-700 ring-1 ring-inset ring-slate-200">
                                  {product.category_name}
                                </span>
                                {product.category_status === "inactive" && (
                                  <Badge status="inactive" dot>Inactive</Badge>
                                )}
                              </>
                            ) : (
                              <Badge status="expired" dot>Unassigned</Badge>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="mt-3.5 flex items-center justify-between gap-3 border-t border-slate-200/70 pt-3">
                        <div>
                          <p className="text-[11px] uppercase tracking-wide text-slate-500">Price</p>
                          <p className="text-base font-bold tabular-nums text-slate-900">
                            {formatCurrency(product.price)}
                          </p>
                        </div>
                        <div className="text-right">
                          <Badge status={stockMeta.status} dot>
                            {stockMeta.label}
                          </Badge>
                          <p className="mt-1 text-xs font-medium tabular-nums text-slate-600">
                            {stockMeta.countText}
                          </p>
                        </div>
                      </div>

                      <div className="mt-3 grid grid-cols-2 gap-2">
                        <Link
                          to={`/admin/products/${product.id}/edit`}
                          aria-label={`Edit ${product.name}`}
                          className={getButtonClasses({
                            variant: "secondary",
                            size: "sm",
                            className: "min-h-[38px] w-full",
                          })}
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Edit</span>
                        </Link>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => openDeleteModal(product)}
                          aria-label={`Delete ${product.name}`}
                          className="min-h-[38px] w-full border border-rose-200 bg-white text-rose-600 hover:bg-rose-50 focus-visible:ring-rose-500"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Delete</span>
                        </Button>
                      </div>
                    </li>
                  );
                })}
              </ul>

              {/* Desktop / Tablet DataTable */}
              <DataTable
                caption="Admin product inventory table"
                columns={[
                  { label: "Product" },
                  { label: "Category" },
                  { label: "Price", align: "right", className: "pr-5 lg:pr-7" },
                  { label: "Stock" },
                  { label: "Actions", align: "right" },
                ]}
              >
                {visibleProducts.map((product) => {
                  const stockMeta = getStockMeta(product.stock);
                  const imageUrl = getProductImageUrl(product);
                  const updatedLabel = product.updated_at ? formatDate(product.updated_at) : null;
                  return (
                    <tr key={product.id} className="transition-colors hover:bg-indigo-50/30">
                      <td className="py-3 pr-3 pl-3">
                        <div className="flex items-center gap-3">
                          <Link
                            to={`/admin/products/${product.id}/edit`}
                            className="shrink-0"
                            tabIndex={-1}
                            aria-hidden="true"
                          >
                            <ProductVisual
                              name={product.name}
                              id={product.id}
                              imageUrl={imageUrl}
                              alt=""
                              size="xs"
                              className="rounded-lg"
                            />
                          </Link>
                          <div className="min-w-0 max-w-[200px] lg:max-w-[260px] xl:max-w-[360px]">
                            <Link
                              to={`/admin/products/${product.id}/edit`}
                              title={product.name}
                              className="block truncate font-semibold text-slate-900 hover:text-indigo-700"
                            >
                              {product.name}
                            </Link>
                            <p className="truncate text-[11px] text-slate-500">
                              <span className="font-mono">ID #{product.id}</span>
                              {updatedLabel && updatedLabel !== "—" && (
                                <span className="hidden xl:inline"> · Updated {updatedLabel}</span>
                              )}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="whitespace-nowrap py-3 pr-3">
                        {product.category_name ? (
                          <span className="inline-flex max-w-[170px] items-center gap-1.5 text-slate-700">
                            <span className="truncate" title={product.category_name}>
                              {product.category_name}
                            </span>
                            {product.category_status === "inactive" && (
                              <Badge status="inactive" dot>Inactive</Badge>
                            )}
                          </span>
                        ) : (
                          <Badge status="expired" dot>Unassigned</Badge>
                        )}
                      </td>

                      <td className="whitespace-nowrap py-3 pr-5 text-right font-semibold tabular-nums text-slate-900 lg:pr-7">
                        {formatCurrency(product.price)}
                      </td>

                      <td className="whitespace-nowrap py-3 pr-3">
                        <div className="flex items-center gap-2">
                          <Badge status={stockMeta.status} dot>
                            {stockMeta.label}
                          </Badge>
                          <span className="text-xs font-medium tabular-nums text-slate-600">
                            {stockMeta.countText}
                          </span>
                        </div>
                      </td>

                      <td className="whitespace-nowrap py-3 pr-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <Link
                            to={`/admin/products/${product.id}/edit`}
                            aria-label={`Edit ${product.name}`}
                            title="Edit product"
                            className="inline-flex min-h-[34px] items-center gap-1.5 rounded-[10px] border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-700"
                          >
                            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                            <span className="hidden xl:inline">Edit</span>
                          </Link>
                          <button
                            type="button"
                            onClick={() => openDeleteModal(product)}
                            aria-label={`Delete ${product.name}`}
                            title="Delete product"
                            className="inline-flex min-h-[34px] items-center gap-1.5 rounded-[10px] border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-rose-600 transition-colors hover:border-rose-200 hover:bg-rose-50 focus-visible:ring-rose-500"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            <span className="hidden xl:inline">Delete</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </DataTable>

              <Pagination
                page={displayPagination.page}
                totalPages={displayPagination.totalPages}
                total={displayPagination.total}
                pageSize={PAGE_SIZE}
                onPageChange={setPage}
              />
            </div>
          )}
        </section>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => {
          if (!deleting) {
            setDeleteTarget(null);
            setDeleteError("");
          }
        }}
        onConfirm={handleConfirmDelete}
        title="Delete Product"
        heading="Are you sure you want to delete this product?"
        description="This action permanently removes the item from the catalog. Products referenced by existing orders cannot be deleted."
        confirmLabel="Delete Product"
        loading={deleting}
        error={deleteError}
        preview={
          deleteTarget && (
            <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
              <ProductVisual
                name={deleteTarget.name}
                id={deleteTarget.id}
                imageUrl={getProductImageUrl(deleteTarget)}
                alt=""
                size="xs"
                className="shrink-0 rounded-lg"
              />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-slate-900">
                  {deleteTarget.name}
                </p>
                <p className="text-xs text-slate-500">
                  ID #{deleteTarget.id} · {deleteTarget.category_name || "Unassigned"} ·{" "}
                  <span className="font-medium tabular-nums text-slate-700">
                    {formatCurrency(deleteTarget.price)}
                  </span>{" "}
                  · {getStockMeta(deleteTarget.stock).countText}
                </p>
              </div>
            </div>
          )
        }
      />
    </div>
  );
};

export default AdminProductsPage;
