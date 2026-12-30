import React, { useCallback, useEffect, useRef, useState } from "react";
import { Plus, Pencil, RefreshCw, Truck, SlidersHorizontal, Search, X } from "lucide-react";
import {
  getAdminShipmentsApi,
  createAdminShipmentApi,
  updateAdminShipmentApi,
  updateAdminShipmentStatusApi,
} from "../../api/shipments.api.js";
import { getAdminOrdersApi } from "../../api/orders.api.js";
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
  formatDateTime,
  toDateTimeLocalInput,
  fromDateTimeLocalToIso,
  extractErrorList,
  extractErrorMessage,
} from "../../utils/format.js";
import { formatStatusLabel, SHIPMENT_TRANSITIONS } from "../../utils/status.js";

const PAGE_SIZE = 15;
const ALL_STATUSES = [
  "",
  "pending",
  "packed",
  "shipped",
  "in_transit",
  "out_for_delivery",
  "delivered",
  "failed",
  "returned",
  "cancelled",
];

const getShipmentErrorField = (message) => {
  const normalized = message.toLowerCase();
  if (normalized.includes("tracking")) return "tracking_number";
  if (normalized.includes("courier")) return "courier_name";
  if (normalized.includes("order") || normalized.includes("eligible")) return "order_id";
  if (normalized.includes("delivered_at") || normalized.includes("earlier than")) {
    return "delivered_at";
  }
  if (normalized.includes("shipped_at")) return "shipped_at";
  if (normalized.includes("shipping_status") || normalized.includes("status")) {
    return "shipping_status";
  }
  return "";
};

const getShipmentFieldError = (message, field) => {
  if (field === "tracking_number" && message.toLowerCase().includes("already exists")) {
    return "This tracking number is already assigned to another shipment.";
  }
  return message;
};

const getShipmentErrorFeedback = (error, fallback) => {
  const messages = extractErrorList(error);
  const details = messages.length > 0 ? messages : [extractErrorMessage(error, fallback)];
  const fieldErrors = {};
  const generalErrors = [];

  details.forEach((message) => {
    const field = getShipmentErrorField(message);
    if (field) {
      fieldErrors[field] = fieldErrors[field]
        ? `${fieldErrors[field]}. ${getShipmentFieldError(message, field)}`
        : getShipmentFieldError(message, field);
    } else {
      generalErrors.push(message);
    }
  });

  return {
    fieldErrors,
    generalError: generalErrors.join(". "),
  };
};

export const AdminShipmentsPage = () => {
  const toast = useToast();
  const [shipments, setShipments] = useState([]);
  const [eligibleOrders, setEligibleOrders] = useState([]);
  const [eligibleOrdersLoading, setEligibleOrdersLoading] = useState(false);
  const [eligibleOrdersError, setEligibleOrdersError] = useState("");
  const [pagination, setPagination] = useState({ page: 1, limit: PAGE_SIZE, total: 0, totalPages: 0 });
  const [statusFilter, setStatusFilter] = useState("");
  const [orderIdInput, setOrderIdInput] = useState("");
  const [orderIdFilter, setOrderIdFilter] = useState("");
  const [orderIdError, setOrderIdError] = useState("");
  const orderIdInputRef = useRef(null);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const shipmentRequestIdRef = useRef(0);
  const eligibleRequestIdRef = useRef(0);

  const [createOpen, setCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState({
    order_id: "",
    courier_name: "",
    tracking_number: "",
    shipping_status: "pending",
  });
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState("");
  const [createFieldErrors, setCreateFieldErrors] = useState({});
  const createSubmissionRef = useRef(false);
  const createOrderSelectRef = useRef(null);
  const createCourierRef = useRef(null);

  const [editTarget, setEditTarget] = useState(null);
  const [editForm, setEditForm] = useState({ courier_name: "", tracking_number: "" });
  const [editing, setEditing] = useState(false);
  const [editError, setEditError] = useState("");
  const [editFieldErrors, setEditFieldErrors] = useState({});
  const editSubmissionRef = useRef(false);
  const editCourierRef = useRef(null);

  const [statusTarget, setStatusTarget] = useState(null);
  const [statusForm, setStatusForm] = useState({
    shipping_status: "",
    shipped_at: "",
    delivered_at: "",
  });
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [statusError, setStatusError] = useState("");
  const [statusFieldErrors, setStatusFieldErrors] = useState({});
  const [statusConfirmOpen, setStatusConfirmOpen] = useState(false);
  const statusSubmissionRef = useRef(false);
  const statusSelectRef = useRef(null);
  const deliveredAtRef = useRef(null);

  const loadShipments = useCallback(async () => {
    const requestId = ++shipmentRequestIdRef.current;
    setLoading(true);
    setError("");
    try {
      const params = { page, limit: PAGE_SIZE };
      if (statusFilter) params.status = statusFilter;
      if (orderIdFilter) params.order_id = orderIdFilter;
      const res = await getAdminShipmentsApi(params);
      if (requestId !== shipmentRequestIdRef.current) return;
      setShipments(res.data || []);
      setPagination(res.pagination || { page, limit: PAGE_SIZE, total: 0, totalPages: 0 });
    } catch (err) {
      if (requestId !== shipmentRequestIdRef.current) return;
      setError(extractErrorMessage(err, "Failed to load shipments"));
    } finally {
      if (requestId === shipmentRequestIdRef.current) setLoading(false);
    }
  }, [page, statusFilter, orderIdFilter]);

  useEffect(() => {
    loadShipments();
  }, [loadShipments]);

  const loadEligibleOrders = useCallback(async () => {
    const requestId = ++eligibleRequestIdRef.current;
    setEligibleOrdersLoading(true);
    setEligibleOrdersError("");
    try {
      const res = await getAdminOrdersApi({ page: 1, limit: 100 });
      if (requestId !== eligibleRequestIdRef.current) return;
      const list = (res.data || []).filter((order) =>
        ["confirmed", "processing", "shipped"].includes(order.order_status),
      );
      setEligibleOrders(list);
    } catch (err) {
      if (requestId !== eligibleRequestIdRef.current) return;
      setEligibleOrdersError(extractErrorMessage(err, "Could not load eligible orders"));
    } finally {
      if (requestId === eligibleRequestIdRef.current) setEligibleOrdersLoading(false);
    }
  }, []);

  const openCreateModal = () => {
    setCreateError("");
    setCreateFieldErrors({});
    setCreateForm({
      order_id: "",
      courier_name: "",
      tracking_number: "",
      shipping_status: "pending",
    });
    setEligibleOrders([]);
    setCreateOpen(true);
    loadEligibleOrders();
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    setCreateError("");
    setCreateFieldErrors({});
    if (createSubmissionRef.current) return;
    if (!createForm.order_id) {
      setCreateFieldErrors({ order_id: "Select an eligible order." });
      createOrderSelectRef.current?.focus();
      return;
    }

    createSubmissionRef.current = true;
    setCreating(true);
    try {
      await createAdminShipmentApi({
        order_id: Number(createForm.order_id),
        courier_name: createForm.courier_name.trim() || null,
        tracking_number: createForm.tracking_number.trim() || null,
        shipping_status: createForm.shipping_status,
      });
      setCreateOpen(false);
      toast.success("Shipment created");
      if (page === 1) loadShipments();
      else setPage(1);
    } catch (err) {
      const feedback = getShipmentErrorFeedback(err, "Failed to create shipment");
      setCreateFieldErrors(feedback.fieldErrors);
      setCreateError(feedback.generalError);
    } finally {
      createSubmissionRef.current = false;
      setCreating(false);
    }
  };

  const openEdit = (shipment) => {
    setEditTarget(shipment);
    setEditForm({
      courier_name: shipment.courier_name || "",
      tracking_number: shipment.tracking_number || "",
    });
    setEditError("");
    setEditFieldErrors({});
  };

  const handleEdit = async (e) => {
    e.preventDefault();
    setEditError("");
    setEditFieldErrors({});
    if (!editTarget || editSubmissionRef.current) return;
    editSubmissionRef.current = true;
    setEditing(true);
    try {
      await updateAdminShipmentApi(editTarget.id, {
        courier_name: editForm.courier_name.trim() || null,
        tracking_number: editForm.tracking_number.trim() || null,
      });
      setEditTarget(null);
      toast.success("Shipment updated");
      loadShipments();
    } catch (err) {
      const feedback = getShipmentErrorFeedback(err, "Failed to update shipment");
      setEditFieldErrors(feedback.fieldErrors);
      setEditError(feedback.generalError);
    } finally {
      editSubmissionRef.current = false;
      setEditing(false);
    }
  };

  const openStatus = (shipment) => {
    setStatusTarget(shipment);
    setStatusForm({
      shipping_status: shipment.shipping_status,
      shipped_at: toDateTimeLocalInput(shipment.shipped_at),
      delivered_at: toDateTimeLocalInput(shipment.delivered_at),
    });
    setStatusError("");
    setStatusFieldErrors({});
    setStatusConfirmOpen(false);
  };

  const handleStatusSave = async (e) => {
    e.preventDefault();
    setStatusError("");
    setStatusFieldErrors({});
    if (!statusTarget || statusSubmissionRef.current) return;
    if (
      statusForm.shipped_at &&
      statusForm.delivered_at &&
      statusForm.delivered_at < statusForm.shipped_at
    ) {
      setStatusFieldErrors({
        delivered_at: "Delivery time cannot be earlier than the shipped time.",
      });
      deliveredAtRef.current?.focus();
      return;
    }
    if (
      statusForm.shipping_status !== statusTarget.shipping_status &&
      ["cancelled", "returned"].includes(statusForm.shipping_status)
    ) {
      setStatusConfirmOpen(true);
      return;
    }
    await saveStatusUpdate();
  };

  const saveStatusUpdate = async () => {
    if (!statusTarget || statusSubmissionRef.current) return;
    const payload = { shipping_status: statusForm.shipping_status };
    if (statusForm.shipped_at) payload.shipped_at = fromDateTimeLocalToIso(statusForm.shipped_at);
    if (statusForm.delivered_at) {
      payload.delivered_at = fromDateTimeLocalToIso(statusForm.delivered_at);
    }

    statusSubmissionRef.current = true;
    setUpdatingStatus(true);
    try {
      await updateAdminShipmentStatusApi(statusTarget.id, payload);
      setStatusTarget(null);
      setStatusConfirmOpen(false);
      toast.success("Shipment status updated");
      loadShipments();
    } catch (err) {
      const feedback = getShipmentErrorFeedback(err, "Failed to update shipment status");
      setStatusFieldErrors(feedback.fieldErrors);
      setStatusError(feedback.generalError || (statusConfirmOpen
        ? Object.values(feedback.fieldErrors).join(". ")
        : ""));
    } finally {
      statusSubmissionRef.current = false;
      setUpdatingStatus(false);
    }
  };

  const handleApplyFilters = (e) => {
    e.preventDefault();
    const value = orderIdInput.trim();
    if (value && (!/^\d+$/.test(value) || !Number.isSafeInteger(Number(value)) || Number(value) < 1)) {
      setOrderIdError("Enter a positive whole-number order ID.");
      orderIdInputRef.current?.focus();
      return;
    }
    setOrderIdError("");
    setOrderIdFilter(value);
    setPage(1);
  };

  const clearFilters = () => {
    setStatusFilter("");
    setOrderIdInput("");
    setOrderIdFilter("");
    setOrderIdError("");
    setPage(1);
  };

  const closeCreateModal = useCallback(() => {
    if (!createSubmissionRef.current) setCreateOpen(false);
  }, []);

  const closeEditModal = useCallback(() => {
    if (!editSubmissionRef.current) setEditTarget(null);
  }, []);

  const closeStatusModal = useCallback(() => {
    if (!statusSubmissionRef.current) setStatusTarget(null);
  }, []);

  const closeStatusConfirmation = useCallback(() => {
    if (statusSubmissionRef.current) return;
    setStatusConfirmOpen(false);
    setStatusError("");
    setStatusForm((form) => ({
      ...form,
      shipping_status: statusTarget?.shipping_status || form.shipping_status,
    }));
  }, [statusTarget]);

  const allowedStatusOptions = statusTarget
    ? [
        statusTarget.shipping_status,
        ...(SHIPMENT_TRANSITIONS[statusTarget.shipping_status] || []),
      ]
    : [];
  const hasFilters = Boolean(statusFilter || orderIdFilter);
  const hasClearableFilters = hasFilters || Boolean(orderIdInput.trim());

  return (
    <div className="space-y-6">
      <PageHeader
        title="Shipments"
        description="Assign couriers, tracking numbers, and manage delivery status transitions."
        badge={
          <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold tabular-nums text-indigo-700 ring-1 ring-inset ring-indigo-600/15">
            {pagination.total}
          </span>
        }
        actions={
          <Button onClick={openCreateModal} className="whitespace-nowrap">
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>New Shipment</span>
          </Button>
        }
      />

      <form
        onSubmit={handleApplyFilters}
        className="flex flex-col gap-3 rounded-2xl border border-[#e6e8ef] bg-white p-4 shadow-[var(--shadow-card)] sm:flex-row sm:items-end"
      >
        <Select
          id="admin-shipments-status-filter"
          label="Filter shipments by status"
          hideLabel
          icon={SlidersHorizontal}
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          wrapperClassName="w-full sm:w-56"
        >
          {ALL_STATUSES.map((status) => (
            <option key={status || "all"} value={status}>
              {status ? formatStatusLabel(status) : "All Statuses"}
            </option>
          ))}
        </Select>
        <Input
          id="admin-shipments-order-id-filter"
          label="Order ID"
          type="number"
          min="1"
          step="1"
          value={orderIdInput}
          onChange={(e) => {
            setOrderIdInput(e.target.value);
            setOrderIdError("");
          }}
          icon={Search}
          placeholder="Exact order ID"
          hint="Filters by the order ID supported by the API."
          error={orderIdError}
          wrapperClassName="w-full sm:max-w-64"
          className="min-h-[42px]"
        />
        <div className="flex flex-wrap gap-2">
          <Button type="submit" variant="secondary">
            Apply
          </Button>
          {hasClearableFilters && (
            <Button type="button" variant="ghost" onClick={clearFilters}>
              <X className="h-4 w-4" aria-hidden="true" />
              Clear
            </Button>
          )}
        </div>
      </form>

      {loading && <TableSkeleton rows={4} columns={7} mobileCards={3} label="Loading shipments..." />}
      {!loading && error && (
        <ErrorState title="Could not load shipments" message={error} onRetry={loadShipments} />
      )}

      {!loading && !error && (
        <div className="rounded-2xl border border-[#e6e8ef] bg-white p-4 shadow-[var(--shadow-card)] sm:p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <h2 className="text-base font-semibold text-slate-900">Shipment Registry</h2>
              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold tabular-nums text-slate-700">
                {pagination.total}
              </span>
            </div>
            {pagination.total > 0 && (
              <p className="text-xs text-slate-500">
                Page {pagination.page} of {pagination.totalPages}
              </p>
            )}
          </div>
          {shipments.length === 0 ? (
            <EmptyState
              icon={Truck}
              title={hasFilters ? "No shipments match these filters" : "No shipments yet"}
              description={
                hasFilters
                  ? "Adjust the status or order ID filter, or clear filters to see all shipments."
                  : "Create a shipment for an eligible order to begin tracking its delivery."
              }
              action={
                hasFilters ? (
                  <Button variant="secondary" onClick={clearFilters}>
                    <X className="h-4 w-4" aria-hidden="true" />
                    Clear filters
                  </Button>
                ) : (
                  <Button onClick={openCreateModal}>
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    New Shipment
                  </Button>
                )
              }
            />
          ) : (
            <>
              {/* Mobile Shipment Cards */}
              <ul className="space-y-3 md:hidden" aria-label="Shipments list">
                {shipments.map((s) => (
                  <li key={s.id} className="rounded-xl border border-slate-200 bg-slate-50/40 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-mono text-xs font-bold text-slate-900">
                          {s.order_number || `Order #${s.order_id}`}
                        </p>
                        <p className="mt-0.5 text-sm font-medium text-slate-800">
                          {s.courier_name || "Courier not assigned"}
                        </p>
                      </div>
                      <Badge status={s.shipping_status} dot />
                    </div>
                    <p className="mt-2 break-all font-mono text-xs text-slate-600">
                      Tracking: {s.tracking_number || "Not assigned"}
                    </p>
                    <div className="mt-2 space-y-0.5 text-xs text-slate-500">
                      <p>Shipped: {formatDateTime(s.shipped_at)}</p>
                      <p>Delivered: {formatDateTime(s.delivered_at)}</p>
                    </div>
                    <div className="mt-3 grid grid-cols-2 gap-2 border-t border-slate-200/70 pt-3">
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => openEdit(s)}
                        className="min-h-[38px]"
                        aria-label={`Edit shipment ${s.order_number || s.id}`}
                      >
                        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        Edit
                      </Button>
                      <Button
                        variant="outlinePrimary"
                        size="sm"
                        onClick={() => openStatus(s)}
                        className="min-h-[38px]"
                        aria-label={`Update status for shipment ${s.order_number || s.id}`}
                      >
                        <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                        Status
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>

              <DataTable
                caption="Admin shipments table"
                columns={[
                  { label: "Order #" },
                  { label: "Courier" },
                  { label: "Tracking #" },
                  { label: "Status" },
                  { label: "Shipped (UTC)" },
                  { label: "Delivered (UTC)" },
                  { label: "Actions", align: "right" },
                ]}
              >
                {shipments.map((s) => (
                  <tr key={s.id} className="transition-colors hover:bg-indigo-50/30">
                    <td className="whitespace-nowrap py-3 pr-4 pl-3 font-mono text-xs font-semibold text-slate-900">
                      {s.order_number || `Order #${s.order_id}`}
                    </td>
                    <td className="whitespace-nowrap py-3 pr-4 text-slate-700">
                      {s.courier_name || "—"}
                    </td>
                    <td className="whitespace-nowrap py-3 pr-4 font-mono text-xs text-slate-600">
                      {s.tracking_number || "—"}
                    </td>
                    <td className="whitespace-nowrap py-3 pr-4">
                      <Badge status={s.shipping_status} dot />
                    </td>
                    <td className="whitespace-nowrap py-3 pr-4 text-xs text-slate-500">
                      {formatDateTime(s.shipped_at)}
                    </td>
                    <td className="whitespace-nowrap py-3 pr-4 text-xs text-slate-500">
                      {formatDateTime(s.delivered_at)}
                    </td>
                    <td className="whitespace-nowrap py-3 pr-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEdit(s)}
                          className="inline-flex min-h-[34px] items-center rounded-[10px] border border-slate-200 bg-white p-2 text-slate-600 hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-700"
                          title="Edit courier & tracking"
                          aria-label={`Edit courier and tracking for shipment ${s.order_number || s.id}`}
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openStatus(s)}
                          className="inline-flex min-h-[34px] items-center rounded-[10px] border border-slate-200 bg-white p-2 text-emerald-700 hover:border-emerald-200 hover:bg-emerald-50"
                          title="Update status"
                          aria-label={`Update status for shipment ${s.order_number || s.id}`}
                        >
                          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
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

      {/* Create Shipment Modal */}
      <Modal
        open={createOpen}
        onClose={closeCreateModal}
        dismissible={!creating}
        title="Create Shipment"
        initialFocusRef={createCourierRef}
      >
        {eligibleOrdersError && (
          <div className="mb-4 space-y-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-sm text-rose-700">
            <p role="alert">{eligibleOrdersError}</p>
            <Button
              variant="secondary"
              size="sm"
              disabled={eligibleOrdersLoading}
              onClick={loadEligibleOrders}
            >
              Retry loading eligible orders
            </Button>
          </div>
        )}
        {createError && (
          <div role="alert" className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
            {createError}
          </div>
        )}
        <form onSubmit={handleCreate} className="space-y-4">
          {eligibleOrdersLoading && (
            <p role="status" className="text-sm text-slate-500">
              Loading eligible orders…
            </p>
          )}
          {!eligibleOrdersLoading && !eligibleOrdersError && eligibleOrders.length === 0 && (
            <p role="status" className="rounded-lg bg-slate-50 p-3 text-sm text-slate-600">
              No eligible orders were returned. Shipments can be created for confirmed, processing,
              or shipped orders in the latest admin-order response.
            </p>
          )}
          <Select
            ref={createOrderSelectRef}
            id="ship-create-order"
            label="Eligible order"
            required
            disabled={eligibleOrdersLoading || Boolean(eligibleOrdersError) || eligibleOrders.length === 0}
            error={createFieldErrors.order_id}
            value={createForm.order_id}
            onChange={(e) => {
              setCreateForm((f) => ({ ...f, order_id: e.target.value }));
              setCreateFieldErrors((fields) => ({ ...fields, order_id: "" }));
              setCreateError("");
            }}
          >
            <option value="">Select an order...</option>
            {eligibleOrders.map((order) => (
              <option key={order.id} value={order.id}>
                {order.order_number || `Order #${order.id}`} · {formatStatusLabel(order.order_status)}
              </option>
            ))}
          </Select>

          <Input
            ref={orderIdInputRef}
            ref={createCourierRef}
            id="ship-create-courier"
            label="Courier name"
            type="text"
            maxLength={120}
            value={createForm.courier_name}
            error={createFieldErrors.courier_name}
            hint="Optional · up to 120 characters."
            onChange={(e) => {
              setCreateForm((f) => ({ ...f, courier_name: e.target.value }));
              setCreateFieldErrors((fields) => ({ ...fields, courier_name: "" }));
              setCreateError("");
            }}
            placeholder="e.g. Pathao, Steadfast, RedX"
          />

          <Input
            id="ship-create-tracking"
            label="Tracking number"
            type="text"
            maxLength={120}
            value={createForm.tracking_number}
            error={createFieldErrors.tracking_number}
            hint="Optional · must be unique when provided."
            onChange={(e) => {
              setCreateForm((f) => ({ ...f, tracking_number: e.target.value }));
              setCreateFieldErrors((fields) => ({ ...fields, tracking_number: "" }));
              setCreateError("");
            }}
            className="font-mono"
          />

          <Select
            id="ship-create-status"
            label="Initial status"
            value={createForm.shipping_status}
            error={createFieldErrors.shipping_status}
            onChange={(e) => {
              setCreateForm((f) => ({ ...f, shipping_status: e.target.value }));
              setCreateFieldErrors((fields) => ({ ...fields, shipping_status: "" }));
            }}
          >
            {["pending", "packed", "shipped"].map((status) => (
              <option key={status} value={status}>{formatStatusLabel(status)}</option>
            ))}
          </Select>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" disabled={creating} onClick={closeCreateModal}>
              Cancel
            </Button>
            <Button
              type="submit"
              loading={creating}
              disabled={eligibleOrdersLoading || Boolean(eligibleOrdersError) || eligibleOrders.length === 0}
            >
              Create Shipment
            </Button>
          </div>
        </form>
      </Modal>

      {/* Edit Courier/Tracking Modal */}
      <Modal
        open={Boolean(editTarget)}
        onClose={closeEditModal}
        dismissible={!editing}
        title={`Edit Shipment #${editTarget?.id || ""}`}
        initialFocusRef={editCourierRef}
      >
        {editError && (
          <div role="alert" className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
            {editError}
          </div>
        )}
        <form onSubmit={handleEdit} className="space-y-4">
          <Input
            ref={editCourierRef}
            id="ship-edit-courier"
            label="Courier name"
            type="text"
            maxLength={120}
            value={editForm.courier_name}
            error={editFieldErrors.courier_name}
            hint="Optional · up to 120 characters."
            onChange={(e) => {
              setEditForm((f) => ({ ...f, courier_name: e.target.value }));
              setEditFieldErrors((fields) => ({ ...fields, courier_name: "" }));
              setEditError("");
            }}
          />
          <Input
            id="ship-edit-tracking"
            label="Tracking number"
            type="text"
            maxLength={120}
            value={editForm.tracking_number}
            error={editFieldErrors.tracking_number}
            hint="Optional · must be unique when provided."
            onChange={(e) => {
              setEditForm((f) => ({ ...f, tracking_number: e.target.value }));
              setEditFieldErrors((fields) => ({ ...fields, tracking_number: "" }));
              setEditError("");
            }}
            className="font-mono"
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" disabled={editing} onClick={closeEditModal}>
              Cancel
            </Button>
            <Button type="submit" loading={editing}>
              Save Changes
            </Button>
          </div>
        </form>
      </Modal>

      {/* Update Status Modal */}
      <Modal
        open={Boolean(statusTarget) && !statusConfirmOpen}
        onClose={closeStatusModal}
        dismissible={!updatingStatus}
        title={`Update Shipment Status #${statusTarget?.id || ""}`}
        initialFocusRef={statusSelectRef}
      >
        {statusTarget && (
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3">
            <div className="min-w-0">
              <p className="text-xs text-slate-500">Order</p>
              <p className="break-all font-mono text-sm font-semibold text-slate-900">
                {statusTarget.order_number || `Order #${statusTarget.order_id}`}
              </p>
            </div>
            <Badge status={statusTarget.shipping_status} />
          </div>
        )}
        {statusError && (
          <div role="alert" className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
            {statusError}
          </div>
        )}
        <form onSubmit={handleStatusSave} className="space-y-4">
          <Select
            ref={statusSelectRef}
            id="ship-status-val"
            label="Shipping status"
            value={statusForm.shipping_status}
            disabled={updatingStatus}
            error={statusFieldErrors.shipping_status}
            onChange={(e) => {
              setStatusForm((f) => ({ ...f, shipping_status: e.target.value }));
              setStatusError("");
              setStatusFieldErrors((fields) => ({ ...fields, shipping_status: "" }));
            }}
          >
            {allowedStatusOptions.map((st) => (
              <option key={st} value={st}>
                {formatStatusLabel(st)}
              </option>
            ))}
          </Select>
          <p className="-mt-2 text-xs text-slate-500">
            Only valid next shipment statuses are available.
          </p>
          <Input
            id="ship-status-shipped"
            label="Shipped at (UTC, optional)"
            type="datetime-local"
            value={statusForm.shipped_at}
            error={statusFieldErrors.shipped_at}
            hint="Leave blank to keep the current timestamp."
            disabled={updatingStatus}
            onChange={(e) => {
              setStatusForm((f) => ({ ...f, shipped_at: e.target.value }));
              setStatusFieldErrors((fields) => ({ ...fields, shipped_at: "" }));
              setStatusError("");
            }}
          />
          <Input
            ref={deliveredAtRef}
            id="ship-status-delivered"
            label="Delivered at (UTC, optional)"
            type="datetime-local"
            value={statusForm.delivered_at}
            error={statusFieldErrors.delivered_at}
            hint="Must not be earlier than the shipped time."
            disabled={updatingStatus}
            onChange={(e) => {
              setStatusForm((f) => ({ ...f, delivered_at: e.target.value }));
              setStatusFieldErrors((fields) => ({ ...fields, delivered_at: "" }));
              setStatusError("");
            }}
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" disabled={updatingStatus} onClick={closeStatusModal}>
              Cancel
            </Button>
            <Button type="submit" loading={updatingStatus}>
              Update Status
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={statusConfirmOpen}
        onClose={closeStatusConfirmation}
        onConfirm={saveStatusUpdate}
        title="Confirm terminal shipment status"
        heading={`Set shipment to ${formatStatusLabel(statusForm.shipping_status)}?`}
        description="This is a terminal shipment status with no further status transitions. Confirm before continuing."
        confirmLabel="Confirm status"
        loading={updatingStatus}
        error={statusError}
      />
    </div>
  );
};

export default AdminShipmentsPage;
