import React, { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Package, SlidersHorizontal } from "lucide-react";
import { getCustomerOrdersApi } from "../../api/orders.api.js";
import { Badge } from "../../components/common/Badge.jsx";
import { Select } from "../../components/common/Select.jsx";
import { DataTable } from "../../components/common/DataTable.jsx";
import { TableSkeleton } from "../../components/common/LoadingSkeleton.jsx";
import { ErrorState } from "../../components/common/ErrorState.jsx";
import { EmptyState } from "../../components/common/EmptyState.jsx";
import { Pagination } from "../../components/common/Pagination.jsx";
import { getButtonClasses } from "../../components/common/Button.jsx";
import { formatCurrency, formatDate, extractErrorMessage } from "../../utils/format.js";
import { formatStatusLabel } from "../../utils/status.js";

const PAGE_SIZE = 10;
const STATUSES = ["", "pending", "confirmed", "processing", "shipped", "delivered", "cancelled"];

export const OrdersPage = () => {
  const [orders, setOrders] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: PAGE_SIZE, total: 0, totalPages: 0 });
  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadOrders = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = { page, limit: PAGE_SIZE };
      if (statusFilter) params.status = statusFilter;
      const res = await getCustomerOrdersApi(params);
      setOrders(res.data || []);
      setPagination(res.pagination || { page, limit: PAGE_SIZE, total: 0, totalPages: 0 });
    } catch (err) {
      setError(extractErrorMessage(err, "Failed to load orders"));
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter]);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-[#e6e8ef] bg-white p-5 shadow-[var(--shadow-card)] sm:p-6">
        <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2.5">
            <h2 className="text-lg font-semibold text-slate-900">Order History</h2>
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold tabular-nums text-slate-700">
              {pagination.total}
            </span>
          </div>

          <Select
            id="customer-orders-status"
            label="Filter orders by status"
            hideLabel
            icon={SlidersHorizontal}
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="min-w-40"
          >
            {STATUSES.map((st) => (
              <option key={st || "all"} value={st}>
                {st ? st.charAt(0).toUpperCase() + st.slice(1) : "All Statuses"}
              </option>
            ))}
          </Select>
        </div>

        {loading && (
          <TableSkeleton rows={4} columns={6} mobileCards={3} label="Loading orders..." />
        )}

        {!loading && error && (
          <ErrorState title="Could not load orders" message={error} onRetry={loadOrders} />
        )}

        {!loading && !error && orders.length === 0 && (
          <EmptyState
            icon={Package}
            title="No orders found"
            description={
              statusFilter
                ? "Try switching the status filter to view other orders."
                : "Orders you place will appear here with full tracking details."
            }
            action={
              <Link
                to="/products"
                className={getButtonClasses({ variant: "primary", size: "sm" })}
              >
                Shop Products
              </Link>
            }
          />
        )}

        {!loading && !error && orders.length > 0 && (
          <>
            {/* Mobile Order Cards */}
            <ul className="space-y-3 md:hidden" aria-label="Order list">
              {orders.map((order) => (
                <li key={order.id}>
                  <Link
                    to={`/account/orders/${order.id}`}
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
                    <p className="mt-1 text-xs text-slate-500">{formatDate(order.created_at)}</p>
                    <div className="mt-3 flex flex-wrap items-center gap-1.5">
                      <Badge status={order.order_status} dot />
                      <Badge status={order.payment_status} dot>Pay: {formatStatusLabel(order.payment_status)}</Badge>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>

            <DataTable
              caption="Customer order history"
              columns={[
                { label: "Order #" },
                { label: "Date" },
                { label: "Order Status" },
                { label: "Payment" },
                { label: "Total", align: "right" },
                { label: "Details", align: "right" },
              ]}
            >
              {orders.map((order) => (
                <tr key={order.id} className="transition-colors hover:bg-indigo-50/35">
                  <td className="whitespace-nowrap py-3 pr-4 pl-3 font-mono text-xs font-semibold text-slate-900">
                    {order.order_number}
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
                      to={`/account/orders/${order.id}`}
                      className="text-xs font-semibold text-indigo-600 hover:underline"
                    >
                      View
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
    </div>
  );
};

export default OrdersPage;
