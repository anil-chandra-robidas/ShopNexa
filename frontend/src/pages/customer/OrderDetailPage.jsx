import React, { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, Truck, MapPin, CreditCard, Check } from "lucide-react";
import { getCustomerOrderByIdApi, cancelCustomerOrderApi } from "../../api/orders.api.js";
import { Badge } from "../../components/common/Badge.jsx";
import { Breadcrumb } from "../../components/common/Breadcrumb.jsx";
import { ConfirmDialog } from "../../components/common/ConfirmDialog.jsx";
import { Button, getButtonClasses } from "../../components/common/Button.jsx";
import { Spinner } from "../../components/common/Spinner.jsx";
import { ErrorState } from "../../components/common/ErrorState.jsx";
import { useToast } from "../../hooks/useToast.js";
import {
  formatCurrency,
  formatDateTime,
  extractErrorMessage,
} from "../../utils/format.js";
import { formatStatusLabel } from "../../utils/status.js";

const TIMELINE_STEPS = ["pending", "confirmed", "processing", "shipped", "delivered"];

export const OrderDetailPage = () => {
  const { id } = useParams();
  const toast = useToast();
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [cancelling, setCancelling] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelError, setCancelError] = useState("");
  const [error, setError] = useState("");

  const loadOrder = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await getCustomerOrderByIdApi(id);
      setOrder(res.data);
    } catch (err) {
      setError(extractErrorMessage(err, "Order not found"));
      setOrder(null);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadOrder();
  }, [loadOrder]);

  const handleConfirmCancel = async () => {
    setCancelError("");
    setCancelling(true);
    try {
      const res = await cancelCustomerOrderApi(order.id);
      setOrder(res.data);
      setCancelOpen(false);
      toast.success("Order cancelled successfully");
    } catch (err) {
      const msg = extractErrorMessage(err, "Could not cancel order");
      setCancelError(msg);
      toast.error(msg);
    } finally {
      setCancelling(false);
    }
  };

  if (loading) return <Spinner label="Loading order details..." />;

  if (error || !order) {
    return (
      <div className="space-y-4">
        <ErrorState title="Order unavailable" message={error || "Order not found"} onRetry={loadOrder} />
        <Link
          to="/account/orders"
          className={getButtonClasses({ variant: "secondary", size: "sm" })}
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Back to Orders</span>
        </Link>
      </div>
    );
  }

  const canCancel = ["pending", "confirmed"].includes(order.order_status);
  const stepIndex = TIMELINE_STEPS.indexOf(order.order_status);

  return (
    <div className="space-y-5">
      <Breadcrumb
        items={[
          { label: "Account", to: "/account" },
          { label: "Orders", to: "/account/orders" },
          { label: order.order_number },
        ]}
      />

      {/* Order Header & Progress */}
      <div className="rounded-2xl border border-[#e6e8ef] bg-white p-5 shadow-[var(--shadow-card)] sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Order Number
            </p>
            <h2 className="mt-1 font-mono text-xl font-bold text-slate-900">
              {order.order_number}
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Placed on {formatDateTime(order.created_at)}
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Badge status={order.order_status} dot />
              <Badge status={order.payment_status} dot>Payment: {formatStatusLabel(order.payment_status)}</Badge>
            </div>
          </div>

          {canCancel && (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setCancelError("");
                setCancelOpen(true);
              }}
              className="border-rose-200 text-rose-600 hover:bg-rose-50"
            >
              Cancel Order
            </Button>
          )}
        </div>

        {/* Status Progress Stepper */}
        {stepIndex >= 0 && (
          <div className="relative mt-6 border-t border-slate-100 pt-5">
            <div
              className="pointer-events-none absolute top-[33px] right-[10%] left-[10%] h-0.5 bg-slate-200"
              aria-hidden="true"
            >
              <div
                className="h-full bg-indigo-600 transition-all duration-300"
                style={{ width: `${(stepIndex / (TIMELINE_STEPS.length - 1)) * 100}%` }}
              />
            </div>
            <ol aria-label="Order progress" className="relative grid grid-cols-5 gap-1">
              {TIMELINE_STEPS.map((step, idx) => {
                const reached = idx <= stepIndex;
                const current = idx === stepIndex;
                return (
                  <li key={step} className="flex flex-col items-center text-center">
                    <span
                      className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold ring-4 ring-white transition-colors ${
                        reached
                          ? "bg-indigo-600 text-white"
                          : "bg-slate-100 text-slate-400"
                      } ${current ? "shadow-[0_0_0_2px_#c7d2fe]" : ""}`}
                    >
                      {reached ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : idx + 1}
                    </span>
                    <span
                      className={`mt-1.5 text-[10px] font-medium capitalize sm:text-xs ${
                        reached ? "text-slate-900" : "text-slate-400"
                      }`}
                    >
                      {step}
                    </span>
                  </li>
                );
              })}
            </ol>
          </div>
        )}
      </div>

      {/* Items */}
      <div className="rounded-2xl border border-[#e6e8ef] bg-white p-5 shadow-[var(--shadow-card)] sm:p-6">
        <h3 className="mb-4 text-base font-semibold text-slate-900">Order Items</h3>

        <ul className="divide-y divide-slate-100 md:hidden">
          {(order.items || []).map((item) => (
            <li key={item.id} className="flex items-start justify-between gap-3 py-3 text-sm">
              <div className="min-w-0">
                <p className="font-medium text-slate-900">{item.product_name}</p>
                <p className="mt-0.5 text-xs tabular-nums text-slate-500">
                  {item.quantity} × {formatCurrency(item.unit_price)}
                </p>
              </div>
              <span className="shrink-0 font-semibold tabular-nums text-slate-900">
                {formatCurrency(item.subtotal)}
              </span>
            </li>
          ))}
        </ul>

        <div className="hidden overflow-x-auto md:block">
          <table className="w-full text-left text-sm">
            <caption className="sr-only">Order line items</caption>
            <thead className="border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              <tr>
                <th scope="col" className="py-2.5 pr-4">Product (Snapshot)</th>
                <th scope="col" className="py-2.5 pr-4">Unit Price</th>
                <th scope="col" className="py-2.5 pr-4">Qty</th>
                <th scope="col" className="py-2.5 text-right">Subtotal</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(order.items || []).map((item) => (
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

        <dl className="mt-4 ml-auto max-w-xs space-y-1.5 border-t border-slate-100 pt-4 text-sm">
          <div className="flex justify-between text-slate-600">
            <dt>Subtotal</dt>
            <dd className="tabular-nums">{formatCurrency(order.subtotal)}</dd>
          </div>
          <div className="flex justify-between text-slate-600">
            <dt>Discount {order.coupon_code ? `(${order.coupon_code})` : ""}</dt>
            <dd className="tabular-nums text-emerald-700">−{formatCurrency(order.discount)}</dd>
          </div>
          <div className="flex justify-between text-slate-600">
            <dt>Shipping</dt>
            <dd className="tabular-nums">{formatCurrency(order.shipping_cost)}</dd>
          </div>
          <div className="flex justify-between border-t border-slate-200 pt-2.5 text-base font-bold text-slate-900">
            <dt>Total</dt>
            <dd className="tabular-nums">{formatCurrency(order.total_amount)}</dd>
          </div>
        </dl>
      </div>

      {/* Shipping & Payment Info */}
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        <div className="rounded-2xl border border-[#e6e8ef] bg-white p-5 shadow-[var(--shadow-card)] sm:p-6">
          <h3 className="flex items-center gap-2 text-base font-semibold text-slate-900">
            <MapPin className="h-4 w-4 text-indigo-600" aria-hidden="true" />
            Delivery Address
          </h3>
          <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-slate-600">
            {order.shipping_address}
          </p>
          {order.notes && (
            <p className="mt-3 rounded-xl bg-slate-50 p-3 text-xs text-slate-600">
              <strong className="text-slate-800">Notes:</strong> {order.notes}
            </p>
          )}
        </div>

        <div className="rounded-2xl border border-[#e6e8ef] bg-white p-5 shadow-[var(--shadow-card)] sm:p-6">
          <h3 className="flex items-center gap-2 text-base font-semibold text-slate-900">
            <CreditCard className="h-4 w-4 text-indigo-600" aria-hidden="true" />
            Payment
          </h3>
          {(order.payments || []).length === 0 ? (
            <p className="mt-3 text-sm text-slate-500">No payment record needed (zero total).</p>
          ) : (
            <div className="mt-3 space-y-2.5 text-sm">
              {order.payments.map((p) => (
                <div key={p.id} className="rounded-xl border border-slate-100 bg-slate-50 p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold uppercase text-slate-900">
                      {p.payment_method}
                    </span>
                    <Badge status={p.payment_status} dot />
                  </div>
                  <p className="mt-1 tabular-nums text-slate-600">
                    Amount: {formatCurrency(p.amount)}
                  </p>
                  {p.paid_at && (
                    <p className="text-xs text-slate-500">Paid at: {formatDateTime(p.paid_at)}</p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Shipment Tracking */}
      <div className="rounded-2xl border border-[#e6e8ef] bg-white p-5 shadow-[var(--shadow-card)] sm:p-6">
        <h3 className="flex items-center gap-2 text-base font-semibold text-slate-900">
          <Truck className="h-4 w-4 text-indigo-600" aria-hidden="true" />
          Shipment Tracking
        </h3>
        {(order.shipments || []).length === 0 ? (
          <p className="mt-3 text-sm text-slate-500">
            No shipment has been dispatched yet. Tracking information will appear here once your
            order ships.
          </p>
        ) : (
          <div className="mt-4 space-y-3">
            {order.shipments.map((s) => (
              <div
                key={s.id}
                className="flex flex-col gap-3 rounded-xl border border-slate-200/80 bg-slate-50/70 p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="space-y-1 text-sm">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge status={s.shipping_status} dot />
                    <span className="font-semibold text-slate-900">
                      {s.courier_name || "Courier pending"}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600">
                    Tracking #:{" "}
                    <span className="font-mono font-semibold text-slate-800">
                      {s.tracking_number || "Not assigned yet"}
                    </span>
                  </p>
                </div>
                <div className="space-y-0.5 text-xs text-slate-500 sm:text-right">
                  <p>Shipped: {formatDateTime(s.shipped_at)}</p>
                  <p>Delivered: {formatDateTime(s.delivered_at)}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <ConfirmDialog
        open={cancelOpen}
        onClose={() => {
          if (!cancelling) setCancelOpen(false);
        }}
        onConfirm={handleConfirmCancel}
        title="Cancel Order"
        heading={`Cancel order ${order.order_number}?`}
        description="This action cancels your order and cannot be undone. Eligible inventory will be restored by the server."
        confirmLabel="Cancel Order"
        cancelLabel="Keep Order"
        loading={cancelling}
        error={cancelError}
      />
    </div>
  );
};

export default OrderDetailPage;
