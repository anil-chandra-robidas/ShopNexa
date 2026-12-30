import React, { useCallback, useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, Save, Truck, Plus, CreditCard, Package } from "lucide-react";
import {
  getAdminOrdersApi,
  updateAdminOrderStatusApi,
} from "../../api/orders.api.js";
import {
  getAdminShipmentsApi,
  createAdminShipmentApi,
} from "../../api/shipments.api.js";
import { Breadcrumb } from "../../components/common/Breadcrumb.jsx";
import { Select } from "../../components/common/Select.jsx";
import { Input } from "../../components/common/Input.jsx";
import { Badge } from "../../components/common/Badge.jsx";
import { Button, getButtonClasses } from "../../components/common/Button.jsx";
import { ConfirmDialog } from "../../components/common/ConfirmDialog.jsx";
import { ErrorState } from "../../components/common/ErrorState.jsx";
import { useToast } from "../../hooks/useToast.js";
import {
  formatCurrency,
  formatDateTime,
  extractErrorMessage,
} from "../../utils/format.js";
import {
  formatStatusLabel,
  ORDER_TRANSITIONS,
  PAYMENT_STATUS_OPTIONS,
} from "../../utils/status.js";

const OrderDetailSkeleton = () => (
  <div role="status" aria-label="Loading order details" className="space-y-6">
    <span className="sr-only">Loading order details...</span>
    <div className="h-4 w-40 animate-pulse rounded bg-slate-200" aria-hidden="true" />
    <div className="space-y-5 rounded-2xl border border-[#e6e8ef] bg-white p-6" aria-hidden="true">
      <div className="h-7 w-56 animate-pulse rounded bg-slate-200" />
      <div className="h-4 w-72 max-w-full animate-pulse rounded bg-slate-100" />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <div key={index} className="h-16 animate-pulse rounded-xl bg-slate-100" />
        ))}
      </div>
      <div className="h-20 animate-pulse rounded-xl bg-slate-100" />
    </div>
    <div className="grid gap-6 lg:grid-cols-2" aria-hidden="true">
      {Array.from({ length: 2 }).map((_, index) => (
        <div key={index} className="h-56 animate-pulse rounded-2xl border border-slate-200 bg-white" />
      ))}
    </div>
  </div>
);

export const AdminOrderDetailPage = () => {
  const { id } = useParams();
  const toast = useToast();

  const [order, setOrder] = useState(null);
  const [shipments, setShipments] = useState([]);
  const [nextOrderStatus, setNextOrderStatus] = useState("");
  const [nextPaymentStatus, setNextPaymentStatus] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [statusError, setStatusError] = useState("");
  const [cancelConfirmOpen, setCancelConfirmOpen] = useState(false);
  const requestIdRef = useRef(0);

  const [courierName, setCourierName] = useState("");
  const [trackingNumber, setTrackingNumber] = useState("");
  const [creatingShipment, setCreatingShipment] = useState(false);

  const loadOrderData = useCallback(async () => {
    const requestId = ++requestIdRef.current;
    setLoading(true);
    setError("");
    try {
      const [ordersRes, shipRes] = await Promise.all([
        getAdminOrdersApi({ page: 1, limit: 100 }),
        getAdminShipmentsApi({ order_id: id, page: 1, limit: 20 }),
      ]);
      if (requestId !== requestIdRef.current) return;
      const found = (ordersRes.data || []).find((o) => String(o.id) === String(id));
      if (!found) {
        setOrder(null);
        setError("Order not found in the latest 100 admin orders.");
      } else {
        setOrder(found);
        setNextOrderStatus(found.order_status);
        setNextPaymentStatus(found.payment_status);
      }
      setShipments(shipRes.data || []);
    } catch (err) {
      if (requestId !== requestIdRef.current) return;
      setError(extractErrorMessage(err, "Failed to load order details"));
    } finally {
      if (requestId === requestIdRef.current) setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadOrderData();
  }, [loadOrderData]);

  const saveStatusUpdate = async () => {
    if (!order) return;
    const payload = {};
    if (nextOrderStatus && nextOrderStatus !== order.order_status) {
      payload.order_status = nextOrderStatus;
    }
    if (nextPaymentStatus && nextPaymentStatus !== order.payment_status) {
      payload.payment_status = nextPaymentStatus;
    }
    if (Object.keys(payload).length === 0) {
      toast.info("No status changes selected");
      return;
    }

    setSaving(true);
    setStatusError("");
    try {
      const res = await updateAdminOrderStatusApi(order.id, payload);
      setOrder(res.data);
      setNextOrderStatus(res.data.order_status);
      setNextPaymentStatus(res.data.payment_status);
      if (Array.isArray(res.data.shipments)) setShipments(res.data.shipments);
      setCancelConfirmOpen(false);
      toast.success("Order status updated");
    } catch (err) {
      const message = extractErrorMessage(err, "Failed to update order status");
      setStatusError(message);
      toast.error(message);
    } finally {
      setSaving(false);
    }
  };

  const handleUpdateStatus = async (e) => {
    e.preventDefault();
    if (nextOrderStatus === "cancelled" && order.order_status !== "cancelled") {
      setCancelConfirmOpen(true);
      return;
    }
    await saveStatusUpdate();
  };

  const handleCreateShipment = async (e) => {
    e.preventDefault();
    setCreatingShipment(true);
    try {
      await createAdminShipmentApi({
        order_id: order.id,
        courier_name: courierName.trim() || null,
        tracking_number: trackingNumber.trim() || null,
      });
      setCourierName("");
      setTrackingNumber("");
      toast.success("Shipment created");
      loadOrderData();
    } catch (err) {
      toast.error(extractErrorMessage(err, "Failed to create shipment"));
    } finally {
      setCreatingShipment(false);
    }
  };

  if (loading) return <OrderDetailSkeleton />;

  if (error || !order) {
    return (
      <div className="space-y-4">
        <ErrorState title="Order unavailable" message={error || "Order not found"} onRetry={loadOrderData} />
        <Link
          to="/admin/orders"
          className={getButtonClasses({ variant: "secondary", size: "sm" })}
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Back to Orders</span>
        </Link>
      </div>
    );
  }

  const allowedTransitions = [
    order.order_status,
    ...(ORDER_TRANSITIONS[order.order_status] || []),
  ];
  const canCreateShipment = ["confirmed", "processing", "shipped"].includes(order.order_status);

  return (
    <div className="space-y-6">
      <Breadcrumb
        items={[
          { label: "Admin", to: "/admin" },
          { label: "Orders", to: "/admin/orders" },
          { label: order.order_number },
        ]}
      />

      {/* Order Summary Card */}
      <div className="rounded-2xl border border-[#e6e8ef] bg-white p-6 shadow-[var(--shadow-card)]">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Order #{order.id}
            </p>
            <h1 className="mt-1 break-all font-mono text-2xl font-bold text-slate-900">
              {order.order_number}
            </h1>
            <p className="mt-1 text-xs text-slate-500">
              Customer ID: <span className="font-mono font-medium">#{order.customer_id}</span> · Placed{" "}
              {formatDateTime(order.created_at)}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Badge status={order.order_status} dot />
            <Badge status={order.payment_status} dot>
              Payment: {formatStatusLabel(order.payment_status)}
            </Badge>
          </div>
        </div>

        <dl className="mt-6 grid grid-cols-2 gap-4 border-t border-slate-100 pt-5 text-sm lg:grid-cols-4">
          <div>
            <dt className="text-xs text-slate-500">Subtotal</dt>
            <dd className="mt-0.5 font-semibold tabular-nums text-slate-900">
              {formatCurrency(order.subtotal)}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">
              Discount {order.coupon_code ? `(${order.coupon_code})` : ""}
            </dt>
            <dd className="mt-0.5 font-semibold tabular-nums text-emerald-700">
              −{formatCurrency(order.discount)}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">Shipping</dt>
            <dd className="mt-0.5 font-semibold tabular-nums text-slate-900">
              {formatCurrency(order.shipping_cost)}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">Total Amount</dt>
            <dd className="mt-0.5 text-lg font-bold tabular-nums text-slate-900">
              {formatCurrency(order.total_amount)}
            </dd>
          </div>
        </dl>

        <div className="mt-5 rounded-xl border border-slate-100 bg-slate-50/80 p-4 text-sm">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Customer and delivery
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Customer ID <span className="font-mono font-medium text-slate-700">#{order.customer_id}</span>
          </p>
          <p className="mt-2 break-words whitespace-pre-line text-slate-700">{order.shipping_address}</p>
          {order.notes && (
            <p className="mt-2 text-xs text-slate-600">
              <strong>Notes:</strong> {order.notes}
            </p>
          )}
        </div>
      </div>

      {/* Line Items */}
      {Array.isArray(order.items) && order.items.length > 0 ? (
        <div className="rounded-2xl border border-[#e6e8ef] bg-white p-6 shadow-[var(--shadow-card)]">
          <h2 className="mb-3 text-base font-semibold text-slate-900">Order Items</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <caption className="sr-only">Order line items</caption>
              <thead className="border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th scope="col" className="py-2.5 pr-4">Product</th>
                  <th scope="col" className="py-2.5 pr-4">Unit Price</th>
                  <th scope="col" className="py-2.5 pr-4">Qty</th>
                  <th scope="col" className="py-2.5 text-right">Subtotal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {order.items.map((item) => (
                  <tr key={item.id}>
                    <td className="py-3 pr-4 font-medium text-slate-900">{item.product_name}</td>
                    <td className="py-3 pr-4 tabular-nums text-slate-600">
                      {formatCurrency(item.unit_price)}
                    </td>
                    <td className="py-3 pr-4 tabular-nums text-slate-600">{item.quantity}</td>
                    <td className="py-3 text-right font-semibold tabular-nums text-slate-900">
                      {formatCurrency(item.subtotal)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="rounded-2xl border border-[#e6e8ef] bg-white p-6 shadow-[var(--shadow-card)]">
          <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900">
            <Package className="h-4 w-4 text-indigo-600" aria-hidden="true" />
            Order Items
          </h2>
          <p className="mt-2 text-sm text-slate-500">
            Item snapshots are not included in the current admin order response.
          </p>
        </div>
      )}

      <section
        aria-labelledby="admin-order-payment-heading"
        className="rounded-2xl border border-[#e6e8ef] bg-white p-6 shadow-[var(--shadow-card)]"
      >
        <h2
          id="admin-order-payment-heading"
          className="flex items-center gap-2 text-base font-semibold text-slate-900"
        >
          <CreditCard className="h-4 w-4 text-indigo-600" aria-hidden="true" />
          Payment Information
        </h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <p className="text-xs text-slate-500">Payment status</p>
            <div className="mt-1">
              <Badge status={order.payment_status} dot />
            </div>
          </div>
          {Array.isArray(order.payments) && order.payments.length > 0 ? (
            order.payments.map((payment) => (
              <div
                key={payment.id}
                className="min-w-0 rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-sm"
              >
                <p className="font-semibold capitalize text-slate-900">
                  {payment.payment_method || "Payment"}
                </p>
                <p className="mt-1 break-all font-mono text-xs text-slate-600">
                  Transaction: {payment.transaction_id || "—"}
                </p>
                <p className="mt-1 text-xs text-slate-600">
                  {formatCurrency(payment.amount)} · {formatStatusLabel(payment.payment_status)}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Paid: {formatDateTime(payment.paid_at)}
                </p>
              </div>
            ))
          ) : (
            <p className="text-sm text-slate-500">
              Payment method and transaction details are not included in the current admin order response.
            </p>
          )}
        </div>
      </section>

      {/* Status Update & Shipments */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <form
          onSubmit={handleUpdateStatus}
          className="space-y-4 rounded-2xl border border-[#e6e8ef] bg-white p-6 shadow-[var(--shadow-card)]"
        >
          <h2 className="text-base font-semibold text-slate-900">Update Order / Payment Status</h2>

          <Select
            id="admin-order-status"
            label="Order Status"
            value={nextOrderStatus}
            disabled={saving}
            onChange={(e) => {
              setNextOrderStatus(e.target.value);
              setStatusError("");
            }}
          >
            {allowedTransitions.map((st) => (
              <option key={st} value={st}>
                {formatStatusLabel(st)}
              </option>
            ))}
          </Select>

          <Select
            id="admin-payment-status"
            label="Payment Status"
            value={nextPaymentStatus}
            disabled={saving}
            onChange={(e) => {
              setNextPaymentStatus(e.target.value);
              setStatusError("");
            }}
          >
            {PAYMENT_STATUS_OPTIONS.map((st) => (
              <option key={st} value={st}>
                {formatStatusLabel(st)}
              </option>
            ))}
          </Select>

          {statusError && !cancelConfirmOpen && (
            <div
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700"
            >
              {statusError}
            </div>
          )}

          <div className="pt-1">
            <Button type="submit" loading={saving}>
              <Save className="h-4 w-4" aria-hidden="true" />
              <span>Save Status</span>
            </Button>
          </div>
        </form>

        <div className="space-y-4 rounded-2xl border border-[#e6e8ef] bg-white p-6 shadow-[var(--shadow-card)]">
          <div className="flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900">
              <Truck className="h-4 w-4 text-indigo-600" aria-hidden="true" />
              Shipments
            </h2>
            <Link
              to="/admin/shipments"
              className="text-xs font-semibold text-indigo-600 hover:underline"
            >
              All shipments →
            </Link>
          </div>

          {shipments.length > 0 ? (
            <div className="space-y-3">
              {shipments.map((s) => (
                <div
                  key={s.id}
                  className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-4 text-sm"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-900">
                      {s.courier_name || "No courier"}
                    </span>
                    <Badge status={s.shipping_status} dot />
                  </div>
                  <p className="mt-1 font-mono text-xs text-slate-600">
                    Tracking: <span className="break-all">{s.tracking_number || "—"}</span>
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Shipped: {formatDateTime(s.shipped_at)} · Delivered: {formatDateTime(s.delivered_at)}
                  </p>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-slate-500">No shipment created for this order yet.</p>
          )}

          {canCreateShipment && (
            <form
              onSubmit={handleCreateShipment}
              className="space-y-3 border-t border-slate-100 pt-4"
            >
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Create Shipment
              </p>
              <Input
                id="order-detail-courier"
                label="Courier name"
                hideLabel
                placeholder="Courier name (e.g. Steadfast)"
                value={courierName}
                onChange={(e) => setCourierName(e.target.value)}
              />
              <Input
                id="order-detail-tracking"
                label="Tracking number"
                hideLabel
                placeholder="Tracking number"
                value={trackingNumber}
                onChange={(e) => setTrackingNumber(e.target.value)}
                className="font-mono"
              />
              <Button type="submit" size="sm" loading={creatingShipment}>
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Create Shipment</span>
              </Button>
            </form>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={cancelConfirmOpen}
        onClose={() => {
          if (!saving) {
            setCancelConfirmOpen(false);
            setNextOrderStatus(order.order_status);
          }
        }}
        onConfirm={saveStatusUpdate}
        title="Confirm order cancellation"
        heading={`Cancel order ${order.order_number}?`}
        description="This is a terminal order status. Confirm only if this order should be cancelled and its inventory restored."
        confirmLabel="Cancel Order"
        loading={saving}
        error={statusError}
      />
    </div>
  );
};

export default AdminOrderDetailPage;
