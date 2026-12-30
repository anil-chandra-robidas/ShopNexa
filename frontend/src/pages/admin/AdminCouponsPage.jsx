import React, { useCallback, useEffect, useState } from "react";
import { Plus, Pencil, Trash2, Search, TicketPercent, SlidersHorizontal, X } from "lucide-react";
import {
  getAdminCouponsApi,
  createAdminCouponApi,
  updateAdminCouponApi,
  updateAdminCouponStatusApi,
  deleteAdminCouponApi,
} from "../../api/coupons.api.js";
import { PageHeader } from "../../components/common/PageHeader.jsx";
import { Input } from "../../components/common/Input.jsx";
import { Select } from "../../components/common/Select.jsx";
import { DataTable } from "../../components/common/DataTable.jsx";
import { Badge } from "../../components/common/Badge.jsx";
import { Button } from "../../components/common/Button.jsx";
import { Modal } from "../../components/common/Modal.jsx";
import { ConfirmDialog } from "../../components/common/ConfirmDialog.jsx";
import { TableSkeleton } from "../../components/common/LoadingSkeleton.jsx";
import { ErrorState } from "../../components/common/ErrorState.jsx";
import { EmptyState } from "../../components/common/EmptyState.jsx";
import { Pagination } from "../../components/common/Pagination.jsx";
import { useToast } from "../../hooks/useToast.js";
import {
  formatCurrency,
  formatDateTime,
  toDateTimeLocalInput,
  fromDateTimeLocalToIso,
  extractErrorMessage,
} from "../../utils/format.js";
import { COUPON_STATUS_OPTIONS } from "../../utils/status.js";

const PAGE_SIZE = 15;
const EMPTY_FORM = {
  code: "",
  discount_type: "percentage",
  discount_value: "",
  minimum_order_amount: "0",
  maximum_discount: "",
  starts_at: "",
  expires_at: "",
  usage_limit: "",
  status: "active",
};

const getExpiryIndicator = (expiresAt) => {
  if (!expiresAt) return { label: "No expiry", className: "text-slate-500" };
  const diffMs = new Date(expiresAt).getTime() - Date.now();
  if (Number.isNaN(diffMs)) return { label: "—", className: "text-slate-500" };
  if (diffMs < 0) return { label: "Past expiry", className: "text-rose-600 font-medium" };
  const days = Math.ceil(diffMs / 86_400_000);
  if (days <= 7) return { label: `Ends in ${days}d`, className: "text-amber-700 font-medium" };
  return { label: formatDateTime(expiresAt), className: "text-slate-500" };
};

export const AdminCouponsPage = () => {
  const toast = useToast();
  const [coupons, setCoupons] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: PAGE_SIZE, total: 0, totalPages: 0 });
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  const loadCoupons = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = { page, limit: PAGE_SIZE };
      if (search.trim()) params.search = search.trim();
      if (statusFilter) params.status = statusFilter;
      const res = await getAdminCouponsApi(params);
      setCoupons(res.data || []);
      setPagination(res.pagination || { page, limit: PAGE_SIZE, total: 0, totalPages: 0 });
    } catch (err) {
      setError(extractErrorMessage(err, "Failed to load coupons"));
    } finally {
      setLoading(false);
    }
  }, [page, search, statusFilter]);

  useEffect(() => {
    loadCoupons();
  }, [loadCoupons]);

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setFormError("");
    setModalOpen(true);
  };

  const openEdit = (coupon) => {
    setEditing(coupon);
    setForm({
      code: coupon.code || "",
      discount_type: coupon.discount_type || "percentage",
      discount_value: String(coupon.discount_value ?? ""),
      minimum_order_amount: String(coupon.minimum_order_amount ?? 0),
      maximum_discount: coupon.maximum_discount === null ? "" : String(coupon.maximum_discount),
      starts_at: toDateTimeLocalInput(coupon.starts_at),
      expires_at: toDateTimeLocalInput(coupon.expires_at),
      usage_limit: coupon.usage_limit === null ? "" : String(coupon.usage_limit),
      status: coupon.status || "active",
    });
    setFormError("");
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setFormError("");
    const payload = {
      code: form.code.trim().toUpperCase(),
      discount_type: form.discount_type,
      discount_value: Number(form.discount_value),
      minimum_order_amount: form.minimum_order_amount === "" ? 0 : Number(form.minimum_order_amount),
      maximum_discount: form.maximum_discount === "" ? null : Number(form.maximum_discount),
      starts_at: fromDateTimeLocalToIso(form.starts_at),
      expires_at: fromDateTimeLocalToIso(form.expires_at),
      usage_limit: form.usage_limit === "" ? null : Number(form.usage_limit),
      status: form.status,
    };

    setSaving(true);
    try {
      if (editing) {
        await updateAdminCouponApi(editing.id, payload);
        toast.success("Coupon updated");
      } else {
        await createAdminCouponApi(payload);
        toast.success("Coupon created");
      }
      setModalOpen(false);
      loadCoupons();
    } catch (err) {
      setFormError(extractErrorMessage(err, "Failed to save coupon"));
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (coupon) => {
    const next = coupon.status === "active" ? "inactive" : "active";
    try {
      await updateAdminCouponStatusApi(coupon.id, next);
      toast.success(`Coupon marked ${next}`);
      loadCoupons();
    } catch (err) {
      toast.error(extractErrorMessage(err, "Failed to update status"));
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setDeleteError("");
    try {
      await deleteAdminCouponApi(deleteTarget.id);
      toast.success(`Deleted coupon "${deleteTarget.code}"`);
      setDeleteTarget(null);
      loadCoupons();
    } catch (err) {
      const msg = extractErrorMessage(err, "Cannot delete coupon");
      setDeleteError(msg);
      toast.error(msg);
    } finally {
      setDeleting(false);
    }
  };

  const hasFilters = Boolean(search.trim() || statusFilter);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Coupons"
        description="Create promo codes, monitor usage limits, and manage UTC validity windows."
        badge={
          <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold tabular-nums text-indigo-700 ring-1 ring-inset ring-indigo-600/15">
            {pagination.total}
          </span>
        }
        actions={
          <Button onClick={openCreate}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>New Coupon</span>
          </Button>
        }
      />

      <div className="flex flex-col gap-3 rounded-2xl border border-[#e6e8ef] bg-white p-4 shadow-[var(--shadow-card)] sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <label htmlFor="admin-coupon-search" className="sr-only">
            Search coupons
          </label>
          <Search
            className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            id="admin-coupon-search"
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search coupon code..."
            className="w-full rounded-[10px] border border-[#d5d9e2] bg-white py-2.5 pr-9 pl-9 text-sm font-mono uppercase text-slate-900 placeholder:font-sans placeholder:normal-case placeholder:text-slate-400 transition-colors hover:border-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          />
          {search && (
            <button
              type="button"
              aria-label="Clear coupon search"
              onClick={() => {
                setSearch("");
                setPage(1);
              }}
              className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>

        <Select
          id="admin-coupon-status-filter"
          label="Filter coupons by status"
          hideLabel
          icon={SlidersHorizontal}
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          className="min-w-40"
        >
          <option value="">All Statuses</option>
          {COUPON_STATUS_OPTIONS.map((st) => (
            <option key={st} value={st}>
              {st.charAt(0).toUpperCase() + st.slice(1)}
            </option>
          ))}
        </Select>
      </div>

      {loading && <TableSkeleton rows={4} columns={7} mobileCards={3} label="Loading coupons..." />}
      {!loading && error && (
        <ErrorState title="Could not load coupons" message={error} onRetry={loadCoupons} />
      )}

      {!loading && !error && (
        <div className="rounded-2xl border border-[#e6e8ef] bg-white p-4 shadow-[var(--shadow-card)] sm:p-6">
          {coupons.length === 0 ? (
            <EmptyState
              icon={TicketPercent}
              title={hasFilters ? "No coupons match your filters" : "No coupons yet"}
              description={
                hasFilters
                  ? "Try clearing your search or status filter."
                  : "Create your first promo code to offer discounts at checkout."
              }
              action={
                hasFilters ? (
                  <Button
                    variant="secondary"
                    onClick={() => {
                      setSearch("");
                      setStatusFilter("");
                      setPage(1);
                    }}
                  >
                    Clear Filters
                  </Button>
                ) : (
                  <Button onClick={openCreate}>
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    New Coupon
                  </Button>
                )
              }
            />
          ) : (
            <>
              {/* Mobile Coupon Cards */}
              <ul className="space-y-3 md:hidden" aria-label="Coupons list">
                {coupons.map((c) => {
                  const expiry = getExpiryIndicator(c.expires_at);
                  const usagePct =
                    c.usage_limit && c.usage_limit > 0
                      ? Math.min(100, Math.round((Number(c.used_count || 0) / Number(c.usage_limit)) * 100))
                      : null;
                  return (
                    <li key={c.id} className="rounded-xl border border-slate-200 bg-slate-50/40 p-4">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span className="font-mono text-sm font-bold text-slate-900">{c.code}</span>
                          <p className="mt-0.5 text-xs font-medium text-indigo-700">
                            {c.discount_type === "percentage"
                              ? `${c.discount_value}% off${
                                  c.maximum_discount !== null
                                    ? ` (max ${formatCurrency(c.maximum_discount)})`
                                    : ""
                                }`
                              : `${formatCurrency(c.discount_value)} off`}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleToggleStatus(c)}
                          aria-label={`Toggle status for coupon ${c.code} (currently ${c.status})`}
                        >
                          <Badge status={c.status} dot />
                        </button>
                      </div>

                      <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
                        <div>
                          <p className="text-slate-500">Min Order</p>
                          <p className="font-medium tabular-nums text-slate-800">
                            {formatCurrency(c.minimum_order_amount)}
                          </p>
                        </div>
                        <div>
                          <p className="text-slate-500">Usage</p>
                          <p className="font-medium tabular-nums text-slate-800">
                            {c.used_count} / {c.usage_limit ?? "∞"}
                          </p>
                        </div>
                      </div>

                      {usagePct !== null && (
                        <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                          <div
                            className="h-full rounded-full bg-indigo-600"
                            style={{ width: `${usagePct}%` }}
                          />
                        </div>
                      )}

                      <p className={`mt-2.5 text-xs ${expiry.className}`}>
                        Expires: {expiry.label}
                      </p>

                      <div className="mt-3 grid grid-cols-2 gap-2 border-t border-slate-200/70 pt-3">
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => openEdit(c)}
                          className="min-h-[38px]"
                          aria-label={`Edit ${c.code}`}
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                          Edit
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            setDeleteError("");
                            setDeleteTarget(c);
                          }}
                          className="min-h-[38px] border border-rose-200 bg-white text-rose-600 hover:bg-rose-50"
                          aria-label={`Delete ${c.code}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          Delete
                        </Button>
                      </div>
                    </li>
                  );
                })}
              </ul>

              <DataTable
                caption="Admin coupons table"
                columns={[
                  { label: "Code" },
                  { label: "Discount" },
                  { label: "Min Order" },
                  { label: "Usage" },
                  { label: "Expires (UTC)" },
                  { label: "Status" },
                  { label: "Actions", align: "right" },
                ]}
              >
                {coupons.map((c) => {
                  const expiry = getExpiryIndicator(c.expires_at);
                  const usagePct =
                    c.usage_limit && c.usage_limit > 0
                      ? Math.min(100, Math.round((Number(c.used_count || 0) / Number(c.usage_limit)) * 100))
                      : null;
                  return (
                    <tr key={c.id} className="transition-colors hover:bg-indigo-50/30">
                      <td className="whitespace-nowrap py-3 pr-4 pl-3 font-mono text-xs font-bold text-slate-900">
                        {c.code}
                      </td>
                      <td className="whitespace-nowrap py-3 pr-4 text-slate-700">
                        {c.discount_type === "percentage"
                          ? `${c.discount_value}%${
                              c.maximum_discount !== null
                                ? ` (cap ${formatCurrency(c.maximum_discount)})`
                                : ""
                            }`
                          : formatCurrency(c.discount_value)}
                      </td>
                      <td className="whitespace-nowrap py-3 pr-4 tabular-nums text-slate-600">
                        {formatCurrency(c.minimum_order_amount)}
                      </td>
                      <td className="whitespace-nowrap py-3 pr-4">
                        <div className="w-24">
                          <p className="text-xs font-medium tabular-nums text-slate-700">
                            {c.used_count} / {c.usage_limit ?? "∞"}
                          </p>
                          {usagePct !== null && (
                            <div className="mt-1 h-1 w-full overflow-hidden rounded-full bg-slate-100">
                              <div
                                className="h-full rounded-full bg-indigo-600"
                                style={{ width: `${usagePct}%` }}
                              />
                            </div>
                          )}
                        </div>
                      </td>
                      <td className={`whitespace-nowrap py-3 pr-4 text-xs ${expiry.className}`}>
                        {expiry.label}
                      </td>
                      <td className="whitespace-nowrap py-3 pr-4">
                        <button
                          type="button"
                          onClick={() => handleToggleStatus(c)}
                          aria-label={`Toggle status for coupon ${c.code} (currently ${c.status})`}
                          className="rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                        >
                          <Badge status={c.status} dot />
                        </button>
                      </td>
                      <td className="whitespace-nowrap py-3 pr-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEdit(c)}
                            className="inline-flex min-h-[34px] items-center rounded-[10px] border border-slate-200 bg-white p-2 text-slate-600 hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-700"
                            aria-label={`Edit ${c.code}`}
                          >
                            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setDeleteError("");
                              setDeleteTarget(c);
                            }}
                            className="inline-flex min-h-[34px] items-center rounded-[10px] border border-slate-200 bg-white p-2 text-rose-600 hover:border-rose-200 hover:bg-rose-50"
                            aria-label={`Delete ${c.code}`}
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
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

      {/* Create / Edit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => {
          if (!saving) setModalOpen(false);
        }}
        dismissible={!saving}
        title={editing ? `Edit Coupon ${editing.code}` : "Create Coupon"}
      >
        {formError && (
          <div
            role="alert"
            className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700"
          >
            {formError}
          </div>
        )}
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              id="coupon-code"
              label="Code"
              type="text"
              required
              maxLength={50}
              value={form.code}
              onChange={(e) => setForm((f) => ({ ...f, code: e.target.value.toUpperCase() }))}
              placeholder="SAVE10"
              className="font-mono uppercase"
            />
            <Select
              id="coupon-type"
              label="Type"
              value={form.discount_type}
              onChange={(e) => setForm((f) => ({ ...f, discount_type: e.target.value }))}
            >
              <option value="percentage">Percentage (%)</option>
              <option value="fixed">Fixed Amount (৳)</option>
            </Select>
            <Input
              id="coupon-value"
              label="Discount Value"
              type="number"
              step="0.01"
              min="0.01"
              required
              value={form.discount_value}
              onChange={(e) => setForm((f) => ({ ...f, discount_value: e.target.value }))}
            />
            <Input
              id="coupon-min-order"
              label="Min Order (৳)"
              type="number"
              step="0.01"
              min="0"
              value={form.minimum_order_amount}
              onChange={(e) => setForm((f) => ({ ...f, minimum_order_amount: e.target.value }))}
            />
            <Input
              id="coupon-max-discount"
              label="Max Discount (৳)"
              type="number"
              step="0.01"
              min="0"
              placeholder="No cap"
              value={form.maximum_discount}
              onChange={(e) => setForm((f) => ({ ...f, maximum_discount: e.target.value }))}
            />
            <Input
              id="coupon-usage-limit"
              label="Usage Limit"
              type="number"
              step="1"
              min="1"
              placeholder="Unlimited"
              value={form.usage_limit}
              onChange={(e) => setForm((f) => ({ ...f, usage_limit: e.target.value }))}
            />
            <Input
              id="coupon-starts-at"
              label="Starts At (UTC)"
              type="datetime-local"
              value={form.starts_at}
              onChange={(e) => setForm((f) => ({ ...f, starts_at: e.target.value }))}
            />
            <Input
              id="coupon-expires-at"
              label="Expires At (UTC)"
              type="datetime-local"
              value={form.expires_at}
              onChange={(e) => setForm((f) => ({ ...f, expires_at: e.target.value }))}
            />
          </div>

          <Select
            id="coupon-status"
            label="Status"
            value={form.status}
            onChange={(e) => setForm((f) => ({ ...f, status: e.target.value }))}
          >
            {COUPON_STATUS_OPTIONS.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </Select>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" disabled={saving} onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              {editing ? "Save Changes" : "Create Coupon"}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => {
          if (!deleting) setDeleteTarget(null);
        }}
        onConfirm={handleConfirmDelete}
        title="Delete Coupon"
        heading={`Delete coupon "${deleteTarget?.code || ""}"?`}
        description="Coupons that have already been used in orders cannot be deleted."
        confirmLabel="Delete Coupon"
        loading={deleting}
        error={deleteError}
      />
    </div>
  );
};

export default AdminCouponsPage;
