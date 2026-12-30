import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import {
  Minus,
  Plus,
  Trash2,
  ShoppingCart,
  ArrowRight,
  TicketPercent,
  AlertCircle,
  Truck,
} from "lucide-react";
import {
  fetchCart,
  updateCartItemQty,
  removeCartItem,
  clearCart,
  setCouponCode,
  clearCouponCode,
} from "../../features/cart/cartSlice.js";
import { ProductVisual } from "../../components/products/ProductVisual.jsx";
import { Breadcrumb } from "../../components/common/Breadcrumb.jsx";
import { PageHeader } from "../../components/common/PageHeader.jsx";
import { ConfirmDialog } from "../../components/common/ConfirmDialog.jsx";
import { Button, getButtonClasses } from "../../components/common/Button.jsx";
import { Spinner } from "../../components/common/Spinner.jsx";
import { EmptyState } from "../../components/common/EmptyState.jsx";
import { ErrorState } from "../../components/common/ErrorState.jsx";
import { formatCurrency } from "../../utils/format.js";
import {
  FREE_SHIPPING_ESTIMATE_THRESHOLD,
  STANDARD_SHIPPING_ESTIMATE_COST,
} from "../../utils/status.js";
import { useToast } from "../../hooks/useToast.js";

export const CartPage = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const toast = useToast();
  const { items, subtotal, couponCode, loading, updating, error } = useSelector(
    (state) => state.cart,
  );
  const [couponInput, setCouponInput] = useState(couponCode || "");
  const [removeTarget, setRemoveTarget] = useState(null);
  const [clearConfirmOpen, setClearConfirmOpen] = useState(false);

  useEffect(() => {
    dispatch(fetchCart());
  }, [dispatch]);

  useEffect(() => {
    setCouponInput(couponCode || "");
  }, [couponCode]);

  const handleQtyChange = async (item, nextQty) => {
    if (nextQty < 1) return;
    const res = await dispatch(updateCartItemQty({ itemId: item.id, quantity: nextQty }));
    if (updateCartItemQty.rejected.match(res)) {
      toast.error(res.payload || "Unable to update quantity");
    }
  };

  const handleConfirmRemove = async () => {
    if (!removeTarget) return;
    const target = removeTarget;
    const res = await dispatch(removeCartItem(target.id));
    setRemoveTarget(null);
    if (removeCartItem.fulfilled.match(res)) {
      toast.success(`Removed "${target.product_name}" from cart`);
    } else {
      toast.error(res.payload || "Failed to remove item");
    }
  };

  const handleConfirmClear = async () => {
    const res = await dispatch(clearCart());
    setClearConfirmOpen(false);
    if (clearCart.fulfilled.match(res)) {
      toast.success("Cart cleared");
    } else {
      toast.error(res.payload || "Failed to clear cart");
    }
  };

  const handleApplyCoupon = (e) => {
    e.preventDefault();
    const normalized = couponInput.trim().toUpperCase();
    if (!normalized) {
      dispatch(clearCouponCode());
      return;
    }
    dispatch(setCouponCode(normalized));
    toast.info("Coupon saved — server will verify discount at checkout.");
  };

  const shippingEstimate =
    items.length === 0
      ? 0
      : subtotal >= FREE_SHIPPING_ESTIMATE_THRESHOLD
        ? 0
        : STANDARD_SHIPPING_ESTIMATE_COST;

  const remainingForFreeShipping = Math.max(0, FREE_SHIPPING_ESTIMATE_THRESHOLD - subtotal);
  const freeShippingPct = Math.min(100, Math.round((subtotal / FREE_SHIPPING_ESTIMATE_THRESHOLD) * 100));
  const hasUnavailableItem = items.some((i) => !i.is_available);

  if (loading) return <Spinner fullPage label="Loading your cart..." />;

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
      <Breadcrumb items={[{ label: "Home", to: "/" }, { label: "Cart" }]} className="mb-4" />

      <PageHeader
        title="Shopping Cart"
        description="Review your selected items before proceeding to Cash on Delivery checkout."
        badge={
          items.length > 0 ? (() => {
            const totalQty = items.reduce((acc, i) => acc + Number(i.quantity || 0), 0);
            return (
              <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold tabular-nums text-indigo-700 ring-1 ring-inset ring-indigo-600/15">
                {totalQty} {totalQty === 1 ? "item" : "items"}
              </span>
            );
          })() : null
        }
        actions={
          items.length > 0 && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setClearConfirmOpen(true)}
              disabled={updating}
              className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
              <span>Clear Cart</span>
            </Button>
          )
        }
        className="mb-7"
      />

      {error && (
        <div className="mb-6">
          <ErrorState title="Could not load cart" message={error} onRetry={() => dispatch(fetchCart())} />
        </div>
      )}

      {items.length === 0 ? (
        <EmptyState
          icon={ShoppingCart}
          title="Your cart is empty"
          description="Explore the ShopNexa catalog and add products to get started."
          action={
            <Link
              to="/products"
              className={getButtonClasses({ variant: "primary", size: "md" })}
            >
              Explore Products
            </Link>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* Items List */}
          <div className="space-y-4 lg:col-span-8">
            {/* Free Shipping Progress Indicator */}
            <div className="rounded-2xl border border-[#e6e8ef] bg-white p-4 shadow-[var(--shadow-xs-soft)]">
              <div className="flex items-center gap-2 text-xs font-medium text-slate-700">
                <Truck className="h-4 w-4 shrink-0 text-indigo-600" aria-hidden="true" />
                {remainingForFreeShipping === 0 ? (
                  <span className="text-emerald-700">
                    Your order qualifies for <strong>free estimated shipping</strong>!
                  </span>
                ) : (
                  <span>
                    Add{" "}
                    <strong className="tabular-nums text-slate-900">
                      {formatCurrency(remainingForFreeShipping)}
                    </strong>{" "}
                    more for free estimated shipping (৳5,000 threshold).
                  </span>
                )}
              </div>
              <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  role="progressbar"
                  aria-valuenow={freeShippingPct}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label="Free shipping threshold progress"
                  className={`h-full rounded-full transition-all duration-300 ${
                    remainingForFreeShipping === 0 ? "bg-emerald-500" : "bg-indigo-600"
                  }`}
                  style={{ width: `${freeShippingPct}%` }}
                />
              </div>
            </div>

            {items.map((item) => (
              <div
                key={item.id}
                className="flex flex-col gap-4 rounded-2xl border border-[#e6e8ef] bg-white p-4 shadow-[var(--shadow-card)] sm:flex-row sm:items-center"
              >
                <div className="flex items-start gap-3.5 sm:min-w-0 sm:flex-1 sm:items-center">
                  <Link
                    to={`/products/${item.product_id}`}
                    className="shrink-0"
                    tabIndex={-1}
                    aria-hidden="true"
                  >
                    <ProductVisual name={item.product_name} id={item.product_id} size="thumb" />
                  </Link>

                  <div className="min-w-0 flex-1">
                    <Link
                      to={`/products/${item.product_id}`}
                      className="line-clamp-2 font-semibold text-slate-900 hover:text-indigo-600"
                    >
                      {item.product_name}
                    </Link>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {item.category_name || "Unassigned"} ·{" "}
                      <span className="font-medium tabular-nums text-slate-700">
                        {formatCurrency(item.unit_price)}
                      </span>{" "}
                      each
                    </p>
                    {!item.is_available && (
                      <p className="mt-1.5 flex items-center gap-1 text-xs font-medium text-rose-600">
                        <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        Unavailable or insufficient stock ({item.available_stock ?? 0} left)
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-between gap-3 border-t border-slate-100 pt-3 sm:border-t-0 sm:pt-0">
                  <div className="inline-flex h-10 items-center rounded-[10px] border border-[#d5d9e2] bg-white shadow-[var(--shadow-xs-soft)]">
                    <button
                      type="button"
                      disabled={updating || item.quantity <= 1}
                      onClick={() => handleQtyChange(item, item.quantity - 1)}
                      aria-label={`Decrease quantity for ${item.product_name}`}
                      className="flex h-full w-9 items-center justify-center rounded-l-[10px] text-slate-600 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <span className="min-w-8 text-center text-sm font-semibold tabular-nums text-slate-900">
                      {item.quantity}
                    </span>
                    <button
                      type="button"
                      disabled={updating || item.quantity >= Number(item.available_stock ?? 0)}
                      onClick={() => handleQtyChange(item, item.quantity + 1)}
                      aria-label={`Increase quantity for ${item.product_name}`}
                      className="flex h-full w-9 items-center justify-center rounded-r-[10px] text-slate-600 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>

                  <p className="min-w-24 text-right text-sm font-bold tabular-nums text-slate-900">
                    {formatCurrency(item.line_subtotal)}
                  </p>

                  <button
                    type="button"
                    disabled={updating}
                    onClick={() => setRemoveTarget(item)}
                    aria-label={`Remove ${item.product_name}`}
                    className="inline-flex h-9 w-9 items-center justify-center rounded-[10px] text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600 disabled:opacity-40"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Order Summary */}
          <aside className="lg:col-span-4">
            <div className="sticky top-24 rounded-2xl border border-[#e6e8ef] bg-white p-6 shadow-[var(--shadow-card)]">
              <h2 className="text-base font-semibold text-slate-900">Order Summary</h2>

              <form onSubmit={handleApplyCoupon} className="mt-4">
                <label
                  htmlFor="cart-coupon"
                  className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-slate-600"
                >
                  <TicketPercent className="h-3.5 w-3.5 text-indigo-600" aria-hidden="true" />
                  Coupon Code (optional)
                </label>
                <div className="flex gap-2">
                  <input
                    id="cart-coupon"
                    type="text"
                    value={couponInput}
                    onChange={(e) => setCouponInput(e.target.value)}
                    placeholder="e.g. SAVE10"
                    className="min-w-0 flex-1 rounded-[10px] border border-[#d5d9e2] px-3 py-2 text-sm font-mono uppercase transition-colors hover:border-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  />
                  <Button type="submit" variant="secondary" size="sm" className="px-4">
                    Save
                  </Button>
                </div>
                {couponCode && (
                  <div className="mt-2.5 flex items-center justify-between rounded-lg bg-indigo-50 px-3 py-1.5 text-xs text-indigo-700">
                    <span>
                      Queued: <strong className="font-mono">{couponCode}</strong>
                    </span>
                    <button
                      type="button"
                      onClick={() => dispatch(clearCouponCode())}
                      className="font-semibold hover:underline"
                    >
                      Remove
                    </button>
                  </div>
                )}
                <p className="mt-1.5 text-[11px] leading-relaxed text-slate-500">
                  Discounts are verified and applied authoritatively by the server at checkout.
                </p>
              </form>

              <dl className="mt-5 space-y-2.5 border-t border-slate-100 pt-4 text-sm">
                <div className="flex justify-between text-slate-600">
                  <dt>Subtotal</dt>
                  <dd className="font-medium tabular-nums text-slate-900">
                    {formatCurrency(subtotal)}
                  </dd>
                </div>
                <div className="flex justify-between text-slate-600">
                  <dt>Discount</dt>
                  <dd className="text-slate-500">
                    {couponCode ? "Calculated at checkout" : formatCurrency(0)}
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

              <Button
                size="lg"
                disabled={hasUnavailableItem || updating}
                onClick={() => navigate("/checkout")}
                className="mt-6 w-full"
              >
                <span>Proceed to Checkout</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Button>
              {hasUnavailableItem && (
                <p className="mt-2 text-center text-xs text-rose-600">
                  Remove or adjust unavailable items before checking out.
                </p>
              )}
            </div>
          </aside>
        </div>
      )}

      {/* Remove Single Item Confirmation */}
      <ConfirmDialog
        open={Boolean(removeTarget)}
        onClose={() => setRemoveTarget(null)}
        onConfirm={handleConfirmRemove}
        title="Remove Item"
        heading={`Remove "${removeTarget?.product_name || ""}" from your cart?`}
        description="You can always add this item back from the catalog later."
        confirmLabel="Remove Item"
        loading={updating}
      />

      {/* Clear Cart Confirmation */}
      <ConfirmDialog
        open={clearConfirmOpen}
        onClose={() => setClearConfirmOpen(false)}
        onConfirm={handleConfirmClear}
        title="Clear Cart"
        heading="Remove all items from your cart?"
        description="This clears every product currently saved in your shopping cart."
        confirmLabel="Clear Cart"
        loading={updating}
      />
    </div>
  );
};

export default CartPage;
