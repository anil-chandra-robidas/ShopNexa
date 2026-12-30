import React, { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import {
  ArrowLeft,
  Minus,
  Plus,
  ShoppingCart,
  CheckCircle2,
  AlertTriangle,
  Truck,
  Banknote,
  ShieldCheck,
} from "lucide-react";
import { getProductByIdApi, getProductsApi } from "../../api/products.api.js";
import { ProductVisual } from "../../components/products/ProductVisual.jsx";
import { ProductCard } from "../../components/products/ProductCard.jsx";
import { Breadcrumb } from "../../components/common/Breadcrumb.jsx";
import { Badge } from "../../components/common/Badge.jsx";
import { Button, getButtonClasses } from "../../components/common/Button.jsx";
import { ProductDetailSkeleton } from "../../components/common/LoadingSkeleton.jsx";
import { ErrorState } from "../../components/common/ErrorState.jsx";
import { addToCart } from "../../features/cart/cartSlice.js";
import { useAuth } from "../../hooks/useAuth.js";
import { useToast } from "../../hooks/useToast.js";
import { formatCurrency, formatDate, extractErrorMessage } from "../../utils/format.js";

const getProductImageUrl = (product) =>
  product?.image_url ||
  product?.imageUrl ||
  product?.thumbnail_url ||
  product?.thumbnail ||
  product?.image ||
  "";

export const ProductDetailPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const toast = useToast();
  const { isAuthenticated } = useAuth();
  const updatingCart = useSelector((state) => state.cart.updating);

  const [product, setProduct] = useState(null);
  const [related, setRelated] = useState([]);
  const [qty, setQty] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadProduct = useCallback(async () => {
    setLoading(true);
    setError("");
    setQty(1);
    try {
      const res = await getProductByIdApi(id);
      const data = res.data;
      setProduct(data);

      const relParams = data.category_id
        ? { category_id: data.category_id, page: 1, limit: 5 }
        : { page: 1, limit: 5 };
      const relRes = await getProductsApi(relParams);
      setRelated((relRes.data || []).filter((p) => p.id !== data.id).slice(0, 4));
    } catch (err) {
      setError(extractErrorMessage(err, "Product not found"));
      setProduct(null);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadProduct();
  }, [loadProduct]);

  if (loading) return <ProductDetailSkeleton />;

  if (error || !product) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12">
        <ErrorState
          title="Product unavailable"
          message={error || "Product not found"}
          onRetry={loadProduct}
        />
        <div className="mt-5 text-center">
          <Link
            to="/products"
            className={getButtonClasses({ variant: "secondary", size: "md" })}
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Back to Catalog</span>
          </Link>
        </div>
      </div>
    );
  }

  const stock = Number(product.stock ?? 0);
  const isAvailable =
    stock > 0 && product.category_id !== null && product.category_status !== "inactive";
  const imageUrl = getProductImageUrl(product);

  const handleAddToCart = async () => {
    if (!isAuthenticated) {
      toast.info("Please sign in to add items to your cart.");
      navigate("/login", { state: { from: `/products/${product.id}` } });
      return;
    }

    const result = await dispatch(addToCart({ product_id: product.id, quantity: qty }));
    if (addToCart.fulfilled.match(result)) {
      toast.success(`Added ${qty} × "${product.name}" to your cart`);
    } else {
      toast.error(result.payload || "Could not add item to cart");
    }
  };

  const breadcrumbItems = [
    { label: "Home", to: "/" },
    { label: "Products", to: "/products" },
    ...(product.category_name
      ? [{ label: product.category_name, to: `/products?category_id=${product.category_id}` }]
      : []),
    { label: product.name },
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
      <Breadcrumb items={breadcrumbItems} className="mb-6" />

      <div className="grid grid-cols-1 gap-8 rounded-3xl border border-[#e6e8ef] bg-white p-5 shadow-[var(--shadow-card)] sm:p-8 lg:grid-cols-12 lg:gap-12">
        {/* Visual Gallery Stage */}
        <div className="lg:col-span-6">
          <div className="rounded-2xl border border-slate-100 bg-slate-50/70 p-3">
            <ProductVisual
              name={product.name}
              id={product.id}
              imageUrl={imageUrl}
              alt={product.name}
              size="detail"
              className="rounded-xl"
            />
          </div>
          {!imageUrl && (
            <p className="mt-2.5 text-center text-xs text-slate-500">
              Catalog placeholder preview — no product photography is stored in the current database schema.
            </p>
          )}
        </div>

        {/* Buy Box */}
        <div className="flex flex-col lg:col-span-6">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700 ring-1 ring-inset ring-indigo-600/15">
              {product.category_name || "Unassigned"}
            </span>
            {stock > 5 ? (
              <Badge status="active" dot>
                In stock · {stock} available
              </Badge>
            ) : stock > 0 ? (
              <Badge status="pending" dot>
                Low stock · {stock} left
              </Badge>
            ) : (
              <Badge status="cancelled" dot>
                Out of stock
              </Badge>
            )}
          </div>

          <h1 className="mt-4 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            {product.name}
          </h1>

          <p className="mt-4 text-3xl font-bold tracking-tight tabular-nums text-slate-900">
            {formatCurrency(product.price)}
          </p>

          <p className="mt-3 text-sm leading-relaxed text-slate-600">
            Live catalog pricing and stock levels synchronized directly from the ShopNexa
            inventory database. Final totals are verified on the server during checkout.
          </p>

          {!isAvailable && (
            <div
              role="status"
              className="mt-5 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                {product.category_id === null
                  ? "This product is awaiting category assignment and cannot be ordered yet."
                  : "This item is currently unavailable for purchase."}
              </span>
            </div>
          )}

          {/* Quantity & CTA */}
          <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="inline-flex h-12 items-center self-start rounded-[10px] border border-[#d5d9e2] bg-white shadow-[var(--shadow-xs-soft)]">
              <button
                type="button"
                aria-label="Decrease quantity"
                disabled={qty <= 1 || !isAvailable}
                onClick={() => setQty((q) => Math.max(1, q - 1))}
                className="flex h-full w-11 items-center justify-center rounded-l-[10px] text-slate-600 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Minus className="h-4 w-4" aria-hidden="true" />
              </button>
              <span
                aria-live="polite"
                className="min-w-12 text-center text-sm font-semibold tabular-nums text-slate-900"
              >
                {qty}
              </span>
              <button
                type="button"
                aria-label="Increase quantity"
                disabled={!isAvailable || qty >= stock}
                onClick={() => setQty((q) => Math.min(stock, q + 1))}
                className="flex h-full w-11 items-center justify-center rounded-r-[10px] text-slate-600 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <Button
              size="lg"
              disabled={!isAvailable}
              loading={updatingCart}
              onClick={handleAddToCart}
              className="h-12 flex-1"
            >
              <ShoppingCart className="h-4 w-4" aria-hidden="true" />
              <span>Add to Cart · {formatCurrency(Number(product.price) * qty)}</span>
            </Button>
          </div>

          {/* Real Catalog Specs */}
          <dl className="mt-8 grid grid-cols-2 gap-3 rounded-2xl border border-slate-100 bg-slate-50/80 p-4 text-xs">
            <div>
              <dt className="font-medium text-slate-500">Product ID</dt>
              <dd className="mt-0.5 font-mono font-semibold text-slate-800">#{product.id}</dd>
            </div>
            <div>
              <dt className="font-medium text-slate-500">Category</dt>
              <dd className="mt-0.5 font-semibold text-slate-800">
                {product.category_name || "Unassigned"}
              </dd>
            </div>
            <div>
              <dt className="font-medium text-slate-500">Available Stock</dt>
              <dd className="mt-0.5 font-semibold tabular-nums text-slate-800">
                {stock} {stock === 1 ? "unit" : "units"}
              </dd>
            </div>
            <div>
              <dt className="font-medium text-slate-500">Last Updated</dt>
              <dd className="mt-0.5 font-semibold text-slate-800">
                {formatDate(product.updated_at)}
              </dd>
            </div>
          </dl>

          {/* Guarantees */}
          <div className="mt-6 grid grid-cols-1 gap-2.5 border-t border-slate-100 pt-5 text-xs text-slate-600 sm:grid-cols-3">
            <div className="flex items-center gap-2">
              <Banknote className="h-4 w-4 shrink-0 text-indigo-600" aria-hidden="true" />
              <span>Cash on Delivery</span>
            </div>
            <div className="flex items-center gap-2">
              <Truck className="h-4 w-4 shrink-0 text-indigo-600" aria-hidden="true" />
              <span>Tracked shipping</span>
            </div>
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
              <span>Verified pricing</span>
            </div>
          </div>

          <p className="mt-4 flex items-center gap-1.5 text-xs text-slate-500">
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
            Free shipping estimate on orders of ৳5,000 or more.
          </p>
        </div>
      </div>

      {/* Related Products */}
      {related.length > 0 && (
        <section className="mt-14" aria-labelledby="related-heading">
          <div className="mb-6 flex items-end justify-between gap-4">
            <h2 id="related-heading" className="text-xl font-bold tracking-tight text-slate-900">
              Related Products
            </h2>
            <Link
              to="/products"
              className="shrink-0 whitespace-nowrap text-sm font-semibold text-indigo-600 hover:text-indigo-700"
            >
              View all →
            </Link>
          </div>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {related.map((item) => (
              <ProductCard key={item.id} product={item} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
};

export default ProductDetailPage;
