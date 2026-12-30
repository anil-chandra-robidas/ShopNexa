import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Package, User, ArrowRight, ShieldCheck } from "lucide-react";
import { getCustomerOrdersApi } from "../../api/orders.api.js";
import { useAuth } from "../../hooks/useAuth.js";
import { Badge } from "../../components/common/Badge.jsx";
import { DataTable } from "../../components/common/DataTable.jsx";
import { EmptyState } from "../../components/common/EmptyState.jsx";
import { getButtonClasses } from "../../components/common/Button.jsx";
import { TableSkeleton } from "../../components/common/LoadingSkeleton.jsx";
import { formatCurrency, formatDate } from "../../utils/format.js";

export const AccountOverviewPage = () => {
  const { user } = useAuth();
  const [recentOrders, setRecentOrders] = useState([]);
  const [totalOrders, setTotalOrders] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getCustomerOrdersApi({ page: 1, limit: 5 })
      .then((res) => {
        setRecentOrders(res.data || []);
        setTotalOrders(res.pagination?.total ?? 0);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-[#e6e8ef] bg-white p-5 shadow-[var(--shadow-card)] sm:col-span-2">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                <User className="h-5 w-5" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-medium text-slate-500">Account Profile</p>
                <p className="truncate text-base font-semibold text-slate-900">{user?.name}</p>
              </div>
            </div>
            <Link
              to="/account/profile"
              className="shrink-0 whitespace-nowrap text-xs font-semibold text-indigo-600 hover:underline"
            >
              Edit →
            </Link>
          </div>
          <div className="mt-4 flex flex-wrap gap-x-6 gap-y-1 text-sm text-slate-600">
            <span className="truncate">{user?.email}</span>
            <span className="text-slate-500">{user?.phone || "No phone added"}</span>
          </div>
          <div className="mt-4 flex items-center gap-1.5 text-xs text-slate-500">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
            <span>Authenticated session · Role: <strong className="capitalize text-slate-700">{user?.role || "customer"}</strong></span>
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-2xl border border-[#e6e8ef] bg-white p-5 shadow-[var(--shadow-card)]">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <Package className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <p className="text-xs font-medium text-slate-500">Total Orders</p>
              <p className="text-2xl font-bold tabular-nums text-slate-900">{totalOrders}</p>
            </div>
          </div>
          <Link
            to="/account/orders"
            className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:underline"
          >
            View order history
            <ArrowRight className="h-3 w-3" aria-hidden="true" />
          </Link>
        </div>
      </div>

      {loading ? (
        <TableSkeleton rows={3} columns={5} mobileCards={2} label="Loading recent orders..." />
      ) : (
        <div className="rounded-2xl border border-[#e6e8ef] bg-white p-5 shadow-[var(--shadow-card)] sm:p-6">
          <div className="mb-4 flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-slate-900">Recent Orders</h2>
            {recentOrders.length > 0 && (
              <Link
                to="/account/orders"
                className="shrink-0 whitespace-nowrap text-xs font-semibold text-indigo-600 hover:underline"
              >
                View all →
              </Link>
            )}
          </div>

          {recentOrders.length === 0 ? (
            <EmptyState
              icon={Package}
              title="No orders yet"
              description="Orders you place will appear here with real-time tracking updates."
              action={
                <Link
                  to="/products"
                  className={getButtonClasses({ variant: "primary", size: "sm" })}
                >
                  Start Shopping
                </Link>
              }
            />
          ) : (
            <>
              <ul className="space-y-3 md:hidden" aria-label="Recent orders">
                {recentOrders.map((order) => (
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
                      <div className="mt-2.5 flex items-center justify-between gap-2">
                        <Badge status={order.order_status} dot />
                        <span className="text-xs text-slate-500">{formatDate(order.created_at)}</span>
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>

              <DataTable
                caption="Recent customer orders"
                columns={[
                  { label: "Order" },
                  { label: "Date" },
                  { label: "Status" },
                  { label: "Total", align: "right" },
                  { label: "Action", align: "right" },
                ]}
              >
                {recentOrders.map((order) => (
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
                    <td className="whitespace-nowrap py-3 pr-4 text-right font-semibold tabular-nums text-slate-900">
                      {formatCurrency(order.total_amount)}
                    </td>
                    <td className="whitespace-nowrap py-3 pr-3 text-right">
                      <Link
                        to={`/account/orders/${order.id}`}
                        className="text-xs font-semibold text-indigo-600 hover:underline"
                      >
                        Details
                      </Link>
                    </td>
                  </tr>
                ))}
              </DataTable>
            </>
          )}
        </div>
      )}
    </div>
  );
};

export default AccountOverviewPage;
