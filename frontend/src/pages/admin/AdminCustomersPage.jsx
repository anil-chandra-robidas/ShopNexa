import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Info, Search, Users, X } from "lucide-react";
import { getDashboardSummaryApi } from "../../api/dashboard.api.js";
import { PageHeader } from "../../components/common/PageHeader.jsx";
import { Input } from "../../components/common/Input.jsx";
import { Button } from "../../components/common/Button.jsx";
import { DataTable } from "../../components/common/DataTable.jsx";
import { TableSkeleton } from "../../components/common/LoadingSkeleton.jsx";
import { ErrorState } from "../../components/common/ErrorState.jsx";
import { EmptyState } from "../../components/common/EmptyState.jsx";
import { formatCurrency, formatDate, extractErrorMessage } from "../../utils/format.js";

const getInitials = (name = "") => {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "—";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
};

export const AdminCustomersPage = () => {
  const [totalCustomers, setTotalCustomers] = useState(0);
  const [observedCustomers, setObservedCustomers] = useState([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const requestIdRef = useRef(0);

  const loadData = useCallback(async () => {
    const requestId = ++requestIdRef.current;
    setLoading(true);
    setError("");
    try {
      const res = await getDashboardSummaryApi();
      if (requestId !== requestIdRef.current) return;
      const summary = res.data;
      setTotalCustomers(summary.total_customers ?? 0);

      const map = new Map();
      (summary.recent_orders || []).forEach((order) => {
        if (!map.has(order.customer_id)) {
          map.set(order.customer_id, {
            id: order.customer_id,
            name: order.customer_name,
            email: order.customer_email,
            lastOrder: order.created_at,
            lastOrderTotal: order.total_amount,
          });
        }
      });
      setObservedCustomers(Array.from(map.values()));
    } catch (err) {
      if (requestId !== requestIdRef.current) return;
      setError(extractErrorMessage(err, "Failed to load customer summary"));
    } finally {
      if (requestId === requestIdRef.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const filteredCustomers = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return observedCustomers;
    return observedCustomers.filter((customer) =>
      [customer.name, customer.email, customer.id]
        .some((value) => String(value ?? "").toLowerCase().includes(term)),
    );
  }, [observedCustomers, search]);

  const hasSearch = Boolean(search.trim());

  return (
    <div className="space-y-6">
      <PageHeader
        title="Customers"
        description="Review the registered-customer total and customers represented in recent orders."
      />

      <div className="flex items-start gap-3 rounded-xl border border-indigo-200/80 bg-indigo-50/70 p-4 text-sm text-indigo-800">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" aria-hidden="true" />
        <p className="text-xs leading-relaxed sm:text-sm">
          The current API has no customer-directory endpoint. This page shows the registered-customer
          total and customers from the latest 10 orders only. Search is limited to that preview;
          registration dates and account statuses are not returned by this API.
        </p>
      </div>

      {loading && <TableSkeleton rows={4} columns={5} mobileCards={3} label="Loading customer data..." />}
      {!loading && error && (
        <ErrorState title="Could not load customers" message={error} onRetry={loadData} />
      )}

      {!loading && !error && (
        <>
          <section
            aria-label="Registered customer total"
            className="flex w-full items-center gap-4 rounded-2xl border border-[#e6e8ef] bg-white px-5 py-5 shadow-[var(--shadow-card)] sm:w-fit sm:px-6"
          >
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-700">
              <Users className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <p className="text-xs font-medium text-slate-500">Total Registered Customers</p>
              <p className="text-3xl font-bold tabular-nums text-slate-900">{totalCustomers}</p>
            </div>
          </section>

          <section
            id="customers-results"
            aria-labelledby="customers-list-heading"
            className="rounded-2xl border border-[#e6e8ef] bg-white p-4 shadow-[var(--shadow-card)] sm:p-6"
          >
            <div className="mb-5 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
              <div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <h2 id="customers-list-heading" className="text-base font-semibold text-slate-900">
                    Customers from Recent Orders
                  </h2>
                  <span
                    className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold tabular-nums text-slate-700"
                    aria-label={`${filteredCustomers.length} customers shown`}
                  >
                    {filteredCustomers.length}
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  Latest order date and amount are shown; these are not registration details.
                </p>
              </div>

              <div className="w-full lg:max-w-sm">
                <Input
                  id="admin-customers-search"
                  label="Search recent-order customers"
                  type="search"
                  icon={Search}
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Name, email, or customer ID"
                  hint="Searches only customers in the latest-orders preview."
                  aria-controls="customers-results"
                  rightSlot={
                    hasSearch ? (
                      <button
                        type="button"
                        aria-label="Clear customer search"
                        onClick={() => setSearch("")}
                        className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                      >
                        <X className="h-4 w-4" aria-hidden="true" />
                      </button>
                    ) : null
                  }
                />
              </div>
            </div>

            {observedCustomers.length === 0 ? (
              <EmptyState
                icon={Users}
                title="No ordering customers yet"
                description="Customers represented in recent orders will appear here."
              />
            ) : filteredCustomers.length === 0 ? (
              <EmptyState
                icon={Users}
                title="No customers match your search"
                description="Try a different name, email, or customer ID."
                action={
                  <Button variant="secondary" size="sm" onClick={() => setSearch("")}>
                    <X className="h-4 w-4" aria-hidden="true" />
                    Clear search
                  </Button>
                }
              />
            ) : (
              <>
                <ul className="space-y-3 md:hidden" aria-label="Customers from recent orders">
                  {filteredCustomers.map((customer) => (
                    <li
                      key={customer.id}
                      className="rounded-xl border border-slate-200 bg-slate-50/40 p-4"
                    >
                      <div className="flex items-center gap-3">
                        <span
                          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-indigo-50 text-xs font-bold text-indigo-700"
                          aria-hidden="true"
                        >
                          {getInitials(customer.name)}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="break-words text-sm font-semibold text-slate-900">
                            {customer.name?.trim() || "—"}
                          </p>
                          <p className="break-all text-xs text-slate-500">
                            {customer.email?.trim() || "—"}
                          </p>
                        </div>
                        <span className="shrink-0 font-mono text-xs text-slate-500">
                          #{customer.id}
                        </span>
                      </div>
                      <div className="mt-3 flex items-center justify-between gap-3 border-t border-slate-200/70 pt-2.5 text-xs">
                        <span className="text-slate-500">
                          Latest order: {formatDate(customer.lastOrder)}
                        </span>
                        <span className="shrink-0 font-semibold tabular-nums text-slate-900">
                          {formatCurrency(customer.lastOrderTotal)}
                        </span>
                      </div>
                    </li>
                  ))}
                </ul>

                <DataTable
                  caption="Customers represented in recent orders"
                  columns={[
                    { label: "ID" },
                    { label: "Customer" },
                    { label: "Email" },
                    { label: "Latest Order" },
                    { label: "Order Amount", align: "right" },
                  ]}
                >
                  {filteredCustomers.map((customer) => (
                    <tr key={customer.id} className="transition-colors hover:bg-indigo-50/30">
                      <td className="whitespace-nowrap py-3 pr-4 pl-3 font-mono text-xs text-slate-500">
                        #{customer.id}
                      </td>
                      <td className="py-3 pr-4">
                        <div className="flex items-center gap-2.5">
                          <span
                            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-slate-100 text-[10px] font-bold text-slate-700"
                            aria-hidden="true"
                          >
                            {getInitials(customer.name)}
                          </span>
                          <span className="break-words font-medium text-slate-900">
                            {customer.name?.trim() || "—"}
                          </span>
                        </div>
                      </td>
                      <td className="max-w-64 break-all py-3 pr-4 text-slate-600">
                        {customer.email?.trim() || "—"}
                      </td>
                      <td className="whitespace-nowrap py-3 pr-4 text-slate-500">
                        {formatDate(customer.lastOrder)}
                      </td>
                      <td className="whitespace-nowrap py-3 pr-3 text-right font-semibold tabular-nums text-slate-900">
                        {formatCurrency(customer.lastOrderTotal)}
                      </td>
                    </tr>
                  ))}
                </DataTable>
              </>
            )}
          </section>
        </>
      )}
    </div>
  );
};

export default AdminCustomersPage;
