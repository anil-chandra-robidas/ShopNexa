import React, { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ShoppingCart, SlidersHorizontal, X } from "lucide-react";
import { getAdminOrdersApi } from "../../api/orders.api.js";
import { PageHeader } from "../../components/common/PageHeader.jsx";
import { Select } from "../../components/common/Select.jsx";
import { Button } from "../../components/common/Button.jsx";
import { DataTable } from "../../components/common/DataTable.jsx";
import { Badge } from "../../components/common/Badge.jsx";
import { TableSkeleton } from "../../components/common/LoadingSkeleton.jsx";
import { ErrorState } from "../../components/common/ErrorState.jsx";
import { EmptyState } from "../../components/common/EmptyState.jsx";
import { Pagination } from "../../components/common/Pagination.jsx";
import { formatCurrency, formatDate, extractErrorMessage } from "../../utils/format.js";
import { formatStatusLabel } from "../../utils/status.js";

const PAGE_SIZE = 15;
const ORDER_STATUSES = [
  "",
  "pending",
  "confirmed",
  "processing",
  "shipped",
  "delivered",
  "cancelled",
];

export const AdminOrdersPage = () => {
  const [orders, setOrders] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: PAGE_SIZE, total: 0, totalPages: 0 });
  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const requestIdRef = useRef(0);

  const loadOrders = useCallback(async () => {
    const requestId = ++requestIdRef.current;
    setLoading(true);
    setError("");
    try {
      const params = { page, limit: PAGE_SIZE };
      if (statusFilter) params.status = statusFilter;
      const res = await getAdminOrdersApi(params);
      if (requestId !== requestIdRef.current) return;
      setOrders(res.data || []);
      setPagination(res.pagination || { page, limit: PAGE_SIZE, total: 0, totalPages: 0 });
    } catch (err) {
      if (requestId !== requestIdRef.current) return;
      setError(extractErrorMessage(err, "Failed to load orders"));
    } finally {
      if (requestId === requestIdRef.current) setLoading(false);
    }
  }, [page, statusFilter]);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  const hasFilters = Boolean(statusFilter);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Orders"
        description="Review customer orders, update fulfillment statuses, and link shipments."
        badge={
          <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold tabular-nums text-indigo-700 ring-1 ring-inset ring-indigo-600/15">
            {pagination.total}
          </span>
        }
      />

      <div className="flex flex-col gap-3 rounded-2xl border border-[#e6e8ef] bg-white p-4 shadow-[var(--shadow-card)] sm:flex-row sm:items-center">
        <Select
          id="admin-orders-status-filter"
          label="Filter orders by status"
          hideLabel
          icon={SlidersHorizontal}
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          className="min-w-44 sm:max-w-60"
        >
          {ORDER_STATUSES.map((st) => (
            <option key={st || "all"} value={st}>
              {st ? st.charAt(0).toUpperCase() + st.slice(1) : "All Statuses"}
            </option>
          ))}
        </Select>
        {hasFilters && (
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              setStatusFilter("");
              setPage(1);
            }}
            aria-label="Clear order filters"
          >
            <X className="h-4 w-4" aria-hidden="true" />
            Clear filters
          </Button>
        )}
      </div>

      {loading && <TableSkeleton rows={5} columns={7} mobileCards={4} label="Loading orders..." />}
      {!loading && error && (
        <ErrorState title="Could not load orders" message={error} onRetry={loadOrders} />
      )}

      {!loading && !error && (
        <div
          aria-live="polite"
          className="rounded-2xl border border-[#e6e8ef] bg-white p-4 shadow-[var(--shadow-card)] sm:p-6"
        >
          {orders.length === 0 ? (
            <EmptyState
              icon={ShoppingCart}
              title="No orders found"
              description={
                statusFilter
                  ? "No orders match the selected status filter."
                  : "Completed customer checkouts will appear here automatically."
              }
            />
          ) : (
            <>
              {/* Mobile Cards */}
              <ul className="space-y-3 md:hidden" aria-label="Orders list">
                {orders.map((order) => (
                  <li key={order.id}>
                    <Link
                      to={`/admin/orders/${order.id}`}
                      className="block rounded-xl border border-slate-200 bg-slate-50/40 p-4 transition-colors hover:border-indigo-200"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-xs font-bold text-indigo-600">
                          {order.order_number}
                        </span>
                        <span className="text-sm font-bold tabular-nums text-slate-900">
                          {formatCurrency(order.total_amount)}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-slate-500">
                        Customer ID #{order.customer_id} · {formatDate(order.created_at)}
                      </p>
                      <div className="mt-3 flex flex-wrap items-center gap-1.5">
                        <Badge status={order.order_status} dot />
                        <Badge status={order.payment_status} dot>Pay: {formatStatusLabel(order.payment_status)}</Badge>
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>

              <DataTable
                caption="Admin orders table"
                columns={[
                  { label: "Order #" },
                  { label: "Customer" },
                  { label: "Date" },
                  { label: "Order Status" },
                  { label: "Payment" },
                  { label: "Total", align: "right" },
                  { label: "Action", align: "right" },
                ]}
              >
                {orders.map((order) => (
                  <tr key={order.id} className="transition-colors hover:bg-indigo-50/30">
                    <td className="whitespace-nowrap py-3 pr-4 pl-3 font-mono text-xs font-semibold text-slate-900">
                      {order.order_number}
                    </td>
                    <td className="whitespace-nowrap py-3 pr-4 text-xs text-slate-600">
                      <span className="font-medium text-slate-700">Customer</span>
                      <span className="ml-1 font-mono">#{order.customer_id}</span>
                    </td>
                    <td className="whitespace-nowrap py-3 pr-4 text-slate-500">
                      {formatDate(order.created_at)}
                    </td>
                    <td className="whitespace-nowrap py-3 pr-4">
                      <Badge status={order.order_status} dot />
                    </td>
                    <td className="whitespace-nowrap py-3 pr-4">
                      <Badge status={order.payment_status} dot />
                    </td>
                    <td className="whitespace-nowrap py-3 pr-4 text-right font-semibold tabular-nums text-slate-900">
                      {formatCurrency(order.total_amount)}
                    </td>
                    <td className="whitespace-nowrap py-3 pr-3 text-right">
                      <Link
                        to={`/admin/orders/${order.id}`}
                        className="text-xs font-semibold text-indigo-600 hover:underline"
                      >
                        Manage
                      </Link>
                    </td>
                  </tr>
                ))}
              </DataTable>

              <Pagination
                page={pagination.page}
                totalPages={pagination.totalPages}
                total={pagination.total}
                pageSize={PAGE_SIZE}
                onPageChange={setPage}
              />
            </>
          )}
        </div>
      )}
    </div>
  );
};

export default AdminOrdersPage;
