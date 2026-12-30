import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Package,
  FolderTree,
  Users,
  ShoppingCart,
  Clock,
  CheckCircle2,
  Banknote,
  AlertTriangle,
  RefreshCw,
  ChevronRight,
  Calendar,
} from "lucide-react";
import { getDashboardSummaryApi } from "../../api/dashboard.api.js";
import { MonthlySalesChart } from "../../components/admin/MonthlySalesChart.jsx";
import { PageHeader } from "../../components/common/PageHeader.jsx";
import { Badge } from "../../components/common/Badge.jsx";
import { DashboardSkeleton } from "../../components/common/LoadingSkeleton.jsx";
import { ErrorState } from "../../components/common/ErrorState.jsx";
import { formatCurrency, formatDate, extractErrorMessage } from "../../utils/format.js";
import { formatStatusLabel } from "../../utils/status.js";

const StatCard = ({ label, value, subtitle, icon: Icon, emphasize = false, alert = false }) => {
  if (emphasize) {
    return (
      <div className="relative overflow-hidden rounded-2xl border border-slate-900 bg-slate-900 p-5 text-white shadow-[var(--shadow-card)]">
        <div className="bg-grid-dark pointer-events-none absolute inset-0" aria-hidden="true" />
        <div className="relative flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              {label}
            </p>
            <p className="mt-2 truncate text-2xl font-bold tracking-tight tabular-nums sm:text-[28px]">
              {value}
            </p>
            {subtitle && (
              <p className="mt-1.5 text-xs text-slate-400">{subtitle}</p>
            )}
          </div>
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/10 text-indigo-300 ring-1 ring-inset ring-white/10">
            <Icon className="h-5 w-5" aria-hidden="true" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-[#e6e8ef] bg-white p-4 shadow-[var(--shadow-card)] transition-colors hover:border-indigo-200 sm:p-5">
      <div className="flex items-start justify-between gap-2.5 sm:gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            {label}
          </p>
          <p className="mt-2 truncate text-xl font-bold tracking-tight tabular-nums text-slate-900 sm:text-2xl">
            {value}
          </p>
          {subtitle && (
            <p className="mt-1 text-xs leading-snug text-slate-500">{subtitle}</p>
          )}
        </div>
        <div
          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ring-1 ring-inset sm:h-10 sm:w-10 ${
            alert
              ? "bg-rose-50 text-rose-600 ring-rose-500/15"
              : "bg-slate-50 text-slate-600 ring-slate-200/80"
          }`}
        >
          <Icon className="h-4 w-4 sm:h-5 sm:w-5" aria-hidden="true" />
        </div>
      </div>
    </div>
  );
};

const getInitials = (name = "") => {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
};

export const AdminDashboardPage = () => {
  const [summary, setSummary] = useState(null);
  const [threshold, setThreshold] = useState(10);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const loadSummary = async (nextThreshold = threshold, { isRefresh = false } = {}) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError("");
    try {
      const res = await getDashboardSummaryApi({ low_stock_threshold: nextThreshold });
      setSummary(res.data);
    } catch (err) {
      setError(extractErrorMessage(err, "Failed to load dashboard summary"));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadSummary(threshold);
  }, []);

  const lowStockProducts = summary?.low_stock_products || [];
  const recentOrders = summary?.recent_orders || [];
  const outOfStockCount = lowStockProducts.filter((p) => Number(p.stock) <= 0).length;
  const activeThreshold = Number(summary?.low_stock_threshold ?? threshold);
  const completionRate =
    summary && summary.total_orders > 0
      ? Math.round((summary.completed_orders / summary.total_orders) * 100)
      : null;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Dashboard Overview"
        description="Live SQL-aggregated revenue, orders, inventory, and customer metrics."
        actions={
          <>
            <div className="inline-flex h-10 items-center gap-2 rounded-[10px] border border-[#e6e8ef] bg-white px-3 text-sm shadow-[var(--shadow-xs-soft)]">
              <label htmlFor="low-stock-threshold" className="whitespace-nowrap font-medium text-slate-600">
                Low-stock ≤
              </label>
              <select
                id="low-stock-threshold"
                value={threshold}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setThreshold(val);
                  loadSummary(val, { isRefresh: Boolean(summary) });
                }}
                className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-sm font-semibold text-slate-800 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              >
                {[5, 10, 20, 50].map((v) => (
                  <option key={v} value={v}>
                    {v}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              disabled={refreshing || loading}
              onClick={() => loadSummary(threshold, { isRefresh: true })}
              aria-label="Refresh dashboard metrics"
              className="inline-flex h-10 items-center gap-1.5 rounded-[10px] border border-[#d5d9e2] bg-white px-3.5 text-sm font-medium text-slate-700 shadow-[var(--shadow-xs-soft)] transition-colors hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-700 disabled:opacity-60"
            >
              <RefreshCw
                className={`h-4 w-4 ${refreshing ? "animate-spin text-indigo-600" : ""}`}
                aria-hidden="true"
              />
              <span>Refresh</span>
            </button>
          </>
        }
      />

      {loading && !summary && <DashboardSkeleton />}
      {error && (
        <ErrorState
          title="Could not load dashboard"
          message={error}
          onRetry={() => loadSummary(threshold)}
        />
      )}

      {summary && (
        <>
          {/* Primary Business KPIs */}
          <section aria-labelledby="primary-kpi-heading">
            <h2 id="primary-kpi-heading" className="sr-only">
              Key Revenue and Order Metrics
            </h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <StatCard
                emphasize
                label="Total Revenue"
                value={formatCurrency(summary.total_revenue)}
                subtitle="Paid & COD-delivered orders"
                icon={Banknote}
              />
              <StatCard
                label="Total Orders"
                value={summary.total_orders}
                subtitle="All recorded orders"
                icon={ShoppingCart}
              />
              <StatCard
                label="Pending Orders"
                value={summary.pending_orders}
                subtitle={summary.pending_orders > 0 ? "Awaiting confirmation" : "All caught up"}
                icon={Clock}
              />
              <StatCard
                label="Completed Orders"
                value={summary.completed_orders}
                subtitle={
                  completionRate !== null
                    ? `${completionRate}% of total orders`
                    : "No orders completed yet"
                }
                icon={CheckCircle2}
              />
            </div>
          </section>

          {/* Store & Inventory KPIs */}
          <section aria-labelledby="catalog-kpi-heading" className="space-y-2.5">
            <h2
              id="catalog-kpi-heading"
              className="text-xs font-semibold uppercase tracking-wider text-slate-500"
            >
              Store &amp; Inventory
            </h2>
            <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
              <StatCard
                label="Products"
                value={summary.total_products}
                subtitle="Catalog items"
                icon={Package}
              />
              <StatCard
                label="Categories"
                value={summary.total_categories}
                subtitle="Store collections"
                icon={FolderTree}
              />
              <StatCard
                label="Customers"
                value={summary.total_customers}
                subtitle="Registered accounts"
                icon={Users}
              />
              <StatCard
                label="Low Stock"
                value={lowStockProducts.length}
                subtitle={
                  outOfStockCount > 0
                    ? `${outOfStockCount} out of stock (≤ ${activeThreshold})`
                    : `Threshold ≤ ${activeThreshold} units`
                }
                icon={AlertTriangle}
                alert={outOfStockCount > 0}
              />
            </div>
          </section>

          {/* Monthly Sales Chart */}
          <section
            aria-labelledby="monthly-sales-heading"
            className="rounded-2xl border border-[#e6e8ef] bg-white p-5 shadow-[var(--shadow-card)] sm:p-6"
          >
            <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <h2 id="monthly-sales-heading" className="text-base font-semibold text-slate-900">
                  Monthly Sales Summary
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Eligible revenue from paid and COD-delivered orders grouped by UTC month.
                </p>
              </div>
              <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600">
                <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                Last 12 UTC months
              </span>
            </div>
            <div className="mt-5">
              <MonthlySalesChart data={summary.monthly_sales} />
            </div>
          </section>

          {/* Bottom Split: Recent Orders + Low Stock */}
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
            {/* Recent Orders */}
            <section
              aria-labelledby="recent-orders-heading"
              className="flex flex-col rounded-2xl border border-[#e6e8ef] bg-white p-5 shadow-[var(--shadow-card)] sm:p-6 xl:col-span-7"
            >
              <div className="mb-4 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <h2 id="recent-orders-heading" className="text-base font-semibold text-slate-900">
                    Recent Orders
                  </h2>
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium tabular-nums text-slate-600">
                    {recentOrders.length}
                  </span>
                </div>
                <Link
                  to="/admin/orders"
                  className="shrink-0 whitespace-nowrap text-xs font-semibold text-indigo-600 hover:underline"
                >
                  Manage all →
                </Link>
              </div>

              {recentOrders.length === 0 ? (
                <div className="flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/50 px-6 py-12 text-center">
                  <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-white text-slate-400 ring-1 ring-inset ring-slate-200">
                    <ShoppingCart className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <p className="text-sm font-semibold text-slate-800">No orders placed yet</p>
                  <p className="mt-1 text-xs text-slate-500">
                    Customer orders will show up here as soon as checkouts are completed.
                  </p>
                </div>
              ) : (
                <>
                  <ul className="space-y-3 md:hidden" aria-label="Recent orders">
                    {recentOrders.map((order) => (
                      <li key={order.id}>
                        <Link
                          to={`/admin/orders/${order.id}`}
                          className="block rounded-xl border border-slate-200 bg-slate-50/40 p-3.5 transition-colors hover:border-indigo-200"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-xs font-bold text-indigo-600">
                              {order.order_number}
                            </span>
                            <span className="text-sm font-bold tabular-nums text-slate-900">
                              {formatCurrency(order.total_amount)}
                            </span>
                          </div>
                          <div className="mt-2 flex items-center gap-2.5">
                            <span
                              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-slate-100 text-[10px] font-bold text-slate-700"
                              aria-hidden="true"
                            >
                              {getInitials(order.customer_name)}
                            </span>
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-xs font-semibold text-slate-900">
                                {order.customer_name}
                              </p>
                              <p className="truncate text-[11px] text-slate-500">
                                {order.customer_email}
                              </p>
                            </div>
                          </div>
                          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/70 pt-2.5">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <Badge status={order.order_status} dot />
                              <Badge status={order.payment_status} dot>
                                Pay: {formatStatusLabel(order.payment_status)}
                              </Badge>
                            </div>
                            <span className="text-[11px] text-slate-500">
                              {formatDate(order.created_at)}
                            </span>
                          </div>
                        </Link>
                      </li>
                    ))}
                  </ul>

                  <div className="hidden overflow-x-auto md:block">
                    <table className="w-full text-left text-sm">
                      <caption className="sr-only">Recent admin orders</caption>
                      <thead className="border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                        <tr>
                          <th scope="col" className="whitespace-nowrap py-2.5 pr-3">Order</th>
                          <th scope="col" className="whitespace-nowrap py-2.5 pr-3">Customer</th>
                          <th scope="col" className="whitespace-nowrap py-2.5 pr-3">Status</th>
                          <th scope="col" className="whitespace-nowrap py-2.5 text-right">Total</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {recentOrders.map((order) => (
                          <tr key={order.id} className="transition-colors hover:bg-indigo-50/30">
                            <td className="whitespace-nowrap py-3 pr-3 align-middle">
                              <Link
                                to={`/admin/orders/${order.id}`}
                                className="font-mono text-xs font-semibold text-indigo-600 hover:underline"
                              >
                                {order.order_number}
                              </Link>
                              <p className="mt-0.5 text-[11px] text-slate-500">
                                {formatDate(order.created_at)}
                              </p>
                            </td>
                            <td className="max-w-44 py-3 pr-3 align-middle">
                              <div className="flex items-center gap-2">
                                <span
                                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-slate-100 text-[10px] font-bold text-slate-700"
                                  aria-hidden="true"
                                >
                                  {getInitials(order.customer_name)}
                                </span>
                                <div className="min-w-0">
                                  <p className="truncate text-xs font-semibold text-slate-900">
                                    {order.customer_name}
                                  </p>
                                  <p className="truncate text-[11px] text-slate-500">
                                    {order.customer_email}
                                  </p>
                                </div>
                              </div>
                            </td>
                            <td className="whitespace-nowrap py-3 pr-3 align-middle">
                              <div className="flex flex-col items-start gap-1">
                                <Badge status={order.order_status} dot />
                                <span className="text-[11px] font-medium capitalize text-slate-500">
                                  Pay: {order.payment_status}
                                </span>
                              </div>
                            </td>
                            <td className="whitespace-nowrap py-3 text-right align-middle font-semibold tabular-nums text-slate-900">
                              {formatCurrency(order.total_amount)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </section>

            {/* Low-Stock Products */}
            <section
              aria-labelledby="low-stock-heading"
              className="flex flex-col rounded-2xl border border-[#e6e8ef] bg-white p-5 shadow-[var(--shadow-card)] sm:p-6 xl:col-span-5"
            >
              <div className="mb-4 flex items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2">
                  <h2 id="low-stock-heading" className="whitespace-nowrap text-base font-semibold text-slate-900">
                    Low Stock
                    <span className="hidden sm:inline"> Products</span>
                  </h2>
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs font-medium tabular-nums ${
                      lowStockProducts.length > 0
                        ? "bg-amber-50 text-amber-700 ring-1 ring-inset ring-amber-600/20"
                        : "bg-slate-100 text-slate-600"
                    }`}
                  >
                    {lowStockProducts.length}
                  </span>
                </div>
                <Link
                  to="/admin/products"
                  className="shrink-0 whitespace-nowrap text-xs font-semibold text-indigo-600 hover:underline"
                >
                  Inventory →
                </Link>
              </div>

              {lowStockProducts.length === 0 ? (
                <div className="flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-emerald-50/30 px-6 py-12 text-center">
                  <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-white text-emerald-600 ring-1 ring-inset ring-emerald-200">
                    <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <p className="text-sm font-semibold text-slate-800">Inventory looks healthy</p>
                  <p className="mt-1 text-xs text-slate-500">
                    All products are stocked above {activeThreshold} units.
                  </p>
                </div>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {lowStockProducts.map((prod) => {
                    const stock = Number(prod.stock ?? 0);
                    const isOut = stock <= 0;
                    const pct = activeThreshold > 0
                      ? Math.max(0, Math.min(100, Math.round((stock / activeThreshold) * 100)))
                      : 0;

                    return (
                      <li key={prod.id} className="py-2.5 first:pt-0 last:pb-0">
                        <Link
                          to={`/admin/products/${prod.id}/edit`}
                          className="group -mx-2 flex items-center gap-3 rounded-xl p-2 transition-colors hover:bg-slate-50"
                        >
                          <div
                            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                              isOut
                                ? "bg-rose-50 text-rose-600"
                                : "bg-amber-50 text-amber-600"
                            }`}
                            aria-hidden="true"
                          >
                            <Package className="h-4 w-4" />
                          </div>

                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <p className="truncate text-sm font-semibold text-slate-900 group-hover:text-indigo-700">
                                {prod.name}
                              </p>
                              <Badge
                                status={isOut ? "cancelled" : "pending"}
                                dot
                                className="shrink-0 whitespace-nowrap"
                              >
                                {isOut ? "Out of stock" : `${stock} left`}
                              </Badge>
                            </div>
                            <p className="mt-0.5 truncate text-xs text-slate-500">
                              {prod.category_name || "Unassigned"} ·{" "}
                              <span className="font-medium tabular-nums text-slate-700">
                                {formatCurrency(prod.price)}
                              </span>
                            </p>
                            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                              <div
                                role="progressbar"
                                aria-valuenow={stock}
                                aria-valuemin={0}
                                aria-valuemax={activeThreshold}
                                aria-label={`Stock level for ${prod.name}: ${stock} of ${activeThreshold} threshold`}
                                className={`h-full rounded-full transition-all ${
                                  isOut ? "bg-rose-500" : pct <= 40 ? "bg-amber-500" : "bg-indigo-600"
                                }`}
                                style={{ width: `${isOut ? 100 : Math.max(pct, 6)}%` }}
                              />
                            </div>
                          </div>

                          <ChevronRight
                            className="h-4 w-4 shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-indigo-600"
                            aria-hidden="true"
                          />
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          </div>
        </>
      )}
    </div>
  );
};

export default AdminDashboardPage;
