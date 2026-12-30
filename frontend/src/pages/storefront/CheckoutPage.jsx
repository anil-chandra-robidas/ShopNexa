import React, { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import {
  CheckCircle2,
  Banknote,
  TicketPercent,
  ShoppingBag,
  ShieldCheck,
  MapPin,
  User,
} from "lucide-react";
import { checkoutApi } from "../../api/checkout.api.js";
import { fetchCart, clearCouponCode, setCouponCode } from "../../features/cart/cartSlice.js";
import { Breadcrumb } from "../../components/common/Breadcrumb.jsx";
import { PageHeader } from "../../components/common/PageHeader.jsx";
import { Button, getButtonClasses } from "../../components/common/Button.jsx";
import { Spinner } from "../../components/common/Spinner.jsx";
import { EmptyState } from "../../components/common/EmptyState.jsx";
import { Badge } from "../../components/common/Badge.jsx";
import { useAuth } from "../../hooks/useAuth.js";
import { useToast } from "../../hooks/useToast.js";
import {
  formatCurrency,
  extractErrorMessage,
  generateIdempotencyKey,
} from "../../utils/format.js";
import {
  FREE_SHIPPING_ESTIMATE_THRESHOLD,
  STANDARD_SHIPPING_ESTIMATE_COST,
} from "../../utils/status.js";

export const CheckoutPage = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const toast = useToast();
  const { user } = useAuth();
  const { items, subtotal, couponCode, loading } = useSelector((state) => state.cart);

  const [shippingAddress, setShippingAddress] = useState("");
  const [notes, setNotes] = useState("");
  const [couponInput, setCouponInput] = useState(couponCode || "");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [placedOrder, setPlacedOrder] = useState(null);

  const idempotencyKeyRef = useRef(generateIdempotencyKey());
  const inFlightRef = useRef(false);

  useEffect(() => {
    dispatch(fetchCart());
  }, [dispatch]);

  useEffect(() => {
    setCouponInput(couponCode || "");
  }, [couponCode]);

  const resetIdempotencyKey = () => {
    idempotencyKeyRef.current = generateIdempotencyKey();
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (inFlightRef.current || submitting) return;

    const trimmedAddr = shippingAddress.trim();
    if (!trimmedAddr) {
      setSubmitError("Shipping address is required.");
      return;
    }

    setSubmitError("");
    setSubmitting(true);
    inFlightRef.current = true;

    try {
      const payload = {
        shipping_address: trimmedAddr,
        payment_method: "cod",
        notes: notes.trim() || null,
        coupon_code: couponInput.trim().toUpperCase() || null,
      };

      const res = await checkoutApi(payload, idempotencyKeyRef.current);
      setPlacedOrder(res.data);

      dispatch(clearCouponCode());
      dispatch(fetchCart());
      toast.success(
        res.idempotentReplay
          ? "Order already placed (duplicate prevented)."
          : "Order placed successfully!",
      );
    } catch (err) {
      setSubmitError(extractErrorMessage(err, "Checkout failed. Please try again."));
      const status = err?.response?.status;
      if (status && status >= 400 && status < 500) {
        resetIdempotencyKey();
      }
    } finally {
      setSubmitting(false);
      inFlightRef.current = false;
    }
  };

  if (placedOrder) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-12">
        <div className="rounded-3xl border border-emerald-200/80 bg-white p-6 shadow-[var(--shadow-card-hover)] sm:p-10">
          <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 ring-1 ring-inset ring-emerald-500/20">
            <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Order Confirmed
          </h1>
          <p className="mt-1.5 text-sm text-slate-500">
            Thank you for shopping with ShopNexa. Your Cash on Delivery order has been recorded.
          </p>

          <dl className="mt-6 space-y-2.5 rounded-2xl border border-slate-200/80 bg-slate-50/70 p-5 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <dt className="text-slate-500">Order Number</dt>
              <dd className="font-mono font-bold text-slate-900">
                {placedOrder.order_number}
              </dd>
            </div>
            <div className="flex items-center justify-between">
              <dt className="text-slate-500">Status</dt>
              <dd><Badge status={placedOrder.order_status} dot /></dd>
            </div>
            <div className="flex items-center justify-between border-t border-slate-200/70 pt-2.5">
              <dt className="text-slate-500">Subtotal</dt>
              <dd className="font-medium tabular-nums text-slate-900">
                {formatCurrency(placedOrder.subtotal)}
              </dd>
            </div>
            <div className="flex items-center justify-between">
              <dt className="text-slate-500">
                Discount {placedOrder.coupon_code ? `(${placedOrder.coupon_code})` : ""}
              </dt>
              <dd className="font-medium tabular-nums text-emerald-700">
                −{formatCurrency(placedOrder.discount)}
              </dd>
            </div>
            <div className="flex items-center justify-between">
              <dt className="text-slate-500">Shipping</dt>
              <dd className="font-medium tabular-nums text-slate-900">
                {formatCurrency(placedOrder.shipping_cost)}
              </dd>
            </div>
            <div className="flex items-center justify-between border-t border-slate-200 pt-3 text-base font-bold text-slate-900">
              <dt>Total (Server-Verified)</dt>
              <dd className="tabular-nums">{formatCurrency(placedOrder.total_amount)}</dd>
            </div>
          </dl>

          <div className="mt-7 flex flex-wrap gap-3">
            <Button onClick={() => navigate(`/account/orders/${placedOrder.id}`)}>
              Track Order
            </Button>
            <Link
              to="/products"
              className={getButtonClasses({ variant: "secondary", size: "md" })}
            >
              Continue Shopping
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (loading) return <Spinner fullPage label="Preparing checkout..." />;

  if (items.length === 0) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12">
        <EmptyState
          icon={ShoppingBag}
          title="Your cart is empty"
          description="Add products to your cart before proceeding to checkout."
          action={
            <Link
              to="/products"
              className={getButtonClasses({ variant: "primary", size: "md" })}
            >
              Shop Products
            </Link>
          }
        />
      </div>
    );
  }

  const shippingEstimate =
    subtotal >= FREE_SHIPPING_ESTIMATE_THRESHOLD ? 0 : STANDARD_SHIPPING_ESTIMATE_COST;

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
      <Breadcrumb
        items={[
          { label: "Home", to: "/" },
          { label: "Cart", to: "/cart" },
          { label: "Checkout" },
        ]}
        className="mb-4"
      />

      <PageHeader
        title="Checkout"
        description="Complete your Cash on Delivery order. Final totals are computed authoritatively by the server."
        className="mb-6"
      />

      {/* Minimal Checkout Step Indicator */}
      <ol
        aria-label="Checkout steps"
        className="mb-7 flex flex-wrap items-center gap-2 text-xs font-medium text-slate-500 sm:gap-3"
      >
        <li className="flex items-center gap-2">
          <Link to="/cart" className="inline-flex items-center gap-1.5 text-emerald-700 hover:underline">
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-100 text-[10px] font-bold">
              ✓
            </span>
            Cart
          </Link>
        </li>
        <li className="h-px w-6 bg-slate-300" aria-hidden="true" />
        <li className="flex items-center gap-1.5 font-semibold text-indigo-700" aria-current="step">
          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-indigo-600 text-[10px] font-bold text-white">
            2
          </span>
          Shipping &amp; Payment
        </li>
        <li className="h-px w-6 bg-slate-200" aria-hidden="true" />
        <li className="flex items-center gap-1.5 text-slate-400">
          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-slate-100 text-[10px] font-bold text-slate-500">
            3
          </span>
          Confirmation
        </li>
      </ol>

      {submitError && (
        <div
          role="alert"
          className="mb-6 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700"
        >
          {submitError}
        </div>
      )}

      <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        <div className="space-y-5 lg:col-span-7">
          {/* Customer Info */}
          <section className="rounded-2xl border border-[#e6e8ef] bg-white p-6 shadow-[var(--shadow-card)]">
            <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900">
              <User className="h-4 w-4 text-indigo-600" aria-hidden="true" />
              Customer Information
            </h2>
            <div className="mt-4 grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
              <div className="rounded-xl border border-slate-100 bg-slate-50/80 p-3.5">
                <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500">
                  Name
                </p>
                <p className="mt-0.5 truncate font-semibold text-slate-900">{user?.name}</p>
              </div>
              <div className="rounded-xl border border-slate-100 bg-slate-50/80 p-3.5">
                <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500">
                  Email
                </p>
                <p className="mt-0.5 truncate font-semibold text-slate-900">{user?.email}</p>
              </div>
            </div>
          </section>

          {/* Shipping Details */}
          <section className="space-y-4 rounded-2xl border border-[#e6e8ef] bg-white p-6 shadow-[var(--shadow-card)]">
            <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900">
              <MapPin className="h-4 w-4 text-indigo-600" aria-hidden="true" />
              Shipping &amp; Coupon Details
            </h2>

            <div>
              <label
                htmlFor="checkout-address"
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                Shipping Address{" "}
                <span className="text-rose-500" aria-hidden="true">*</span>
              </label>
              <textarea
                id="checkout-address"
                rows={3}
                required
                maxLength={1000}
                value={shippingAddress}
                onChange={(e) => {
                  setShippingAddress(e.target.value);
                  resetIdempotencyKey();
                }}
                placeholder="House, Road, Area, City, Postal Code"
                className="w-full rounded-[10px] border border-[#d5d9e2] px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 transition-colors hover:border-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>

            <div>
              <label
                htmlFor="checkout-coupon"
                className="mb-1.5 flex items-center gap-1.5 text-sm font-medium text-slate-700"
              >
                <TicketPercent className="h-4 w-4 text-indigo-600" aria-hidden="true" />
                Coupon Code <span className="font-normal text-slate-500">(optional)</span>
              </label>
              <input
                id="checkout-coupon"
                type="text"
                maxLength={50}
                value={couponInput}
                onChange={(e) => {
                  const val = e.target.value.toUpperCase();
                  setCouponInput(val);
                  dispatch(setCouponCode(val));
                  resetIdempotencyKey();
                }}
                placeholder="Enter promo code"
                className="w-full rounded-[10px] border border-[#d5d9e2] px-3.5 py-2.5 text-sm font-mono uppercase text-slate-900 placeholder:font-sans placeholder:normal-case placeholder:text-slate-400 transition-colors hover:border-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>

            <div>
              <label
                htmlFor="checkout-notes"
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                Delivery Notes <span className="font-normal text-slate-500">(optional)</span>
              </label>
              <textarea
                id="checkout-notes"
                rows={2}
                maxLength={1000}
                value={notes}
                onChange={(e) => {
                  setNotes(e.target.value);
                  resetIdempotencyKey();
                }}
                placeholder="Call before delivery, landmark, etc."
                className="w-full rounded-[10px] border border-[#d5d9e2] px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 transition-colors hover:border-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>
          </section>

          {/* Payment Method — strictly COD (only backend-supported option) */}
          <section className="rounded-2xl border border-[#e6e8ef] bg-white p-6 shadow-[var(--shadow-card)]">
            <h2 className="text-base font-semibold text-slate-900">Payment Method</h2>
            <div className="mt-4 flex items-center justify-between gap-3.5 rounded-xl border-2 border-indigo-600 bg-indigo-50/40 p-4">
              <div className="flex items-center gap-3.5">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white">
                  <Banknote className="h-5 w-5" aria-hidden="true" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-slate-900">Cash on Delivery (COD)</p>
                  <p className="text-xs text-slate-600">
                    Pay in cash when your order arrives at your delivery address.
                  </p>
                </div>
              </div>
              <CheckCircle2 className="h-5 w-5 shrink-0 text-indigo-600" aria-hidden="true" />
            </div>
          </section>
        </div>

        {/* Summary */}
        <aside className="lg:col-span-5">
          <div className="sticky top-24 rounded-2xl border border-[#e6e8ef] bg-white p-6 shadow-[var(--shadow-card)]">
            <h2 className="text-base font-semibold text-slate-900">Order Summary</h2>
            <ul className="mt-4 divide-y divide-slate-100 text-sm">
              {items.map((item) => (
                <li key={item.id} className="flex items-start justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="truncate font-medium text-slate-900">{item.product_name}</p>
                    <p className="text-xs tabular-nums text-slate-500">
                      {item.quantity} × {formatCurrency(item.unit_price)}
                    </p>
                  </div>
                  <span className="shrink-0 font-semibold tabular-nums text-slate-900">
                    {formatCurrency(item.line_subtotal)}
                  </span>
                </li>
              ))}
            </ul>

            <dl className="mt-4 space-y-2 border-t border-slate-100 pt-4 text-sm">
              <div className="flex justify-between text-slate-600">
                <dt>Subtotal</dt>
                <dd className="font-medium tabular-nums text-slate-900">
                  {formatCurrency(subtotal)}
                </dd>
              </div>
              <div className="flex justify-between text-slate-600">
                <dt>Coupon Discount</dt>
                <dd className="text-slate-500">
                  {couponInput.trim() ? "Verified on submit" : formatCurrency(0)}
                </dd>
              </div>
              <div className="flex justify-between text-slate-600">
                <dt>Estimated Shipping</dt>
                <dd className="font-medium tabular-nums text-slate-900">
                  {shippingEstimate === 0 ? "Free" : formatCurrency(shippingEstimate)}
                </dd>
              </div>
              <div className="flex justify-between border-t border-slate-200/80 pt-3 text-base font-bold text-slate-900">
                <dt>Estimated Total</dt>
                <dd className="tabular-nums">{formatCurrency(subtotal + shippingEstimate)}</dd>
              </div>
            </dl>

            <Button type="submit" size="lg" loading={submitting} className="mt-6 w-full">
              {submitting ? "Placing Order..." : "Place COD Order"}
            </Button>

            <p className="mt-3 flex items-center justify-center gap-1.5 text-center text-xs text-slate-500">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-600" aria-hidden="true" />
              Protected with Idempotency-Key against duplicate orders
            </p>
          </div>
        </aside>
      </form>
    </div>
  );
};

export default CheckoutPage;
