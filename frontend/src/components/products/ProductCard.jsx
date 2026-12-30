import React from "react";
import { Link, useNavigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { ShoppingCart } from "lucide-react";
import { ProductVisual } from "./ProductVisual.jsx";
import { Badge } from "../common/Badge.jsx";
import { Button } from "../common/Button.jsx";
import { formatCurrency } from "../../utils/format.js";
import { addToCart } from "../../features/cart/cartSlice.js";
import { useToast } from "../../hooks/useToast.js";
import { useAuth } from "../../hooks/useAuth.js";

const getProductImageUrl = (product) =>
  product?.image_url ||
  product?.imageUrl ||
  product?.thumbnail_url ||
  product?.thumbnail ||
  product?.image ||
  "";

export const ProductCard = ({ product }) => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const toast = useToast();
  const { isAuthenticated } = useAuth();
  const updating = useSelector((state) => state.cart.updating);

  const stock =
    product.stock === null || product.stock === undefined ? 0 : Number(product.stock);
  const inStock = stock > 0;
  const canAdd =
    inStock && product.category_id !== null && product.category_status !== "inactive";
  const imageUrl = getProductImageUrl(product);

  const handleAddToCart = async (e) => {
    e.preventDefault();
    if (!isAuthenticated) {
      toast.info("Please sign in to add items to your cart.");
      navigate("/login", { state: { from: `/products/${product.id}` } });
      return;
    }

    const result = await dispatch(addToCart({ product_id: product.id, quantity: 1 }));
    if (addToCart.fulfilled.match(result)) {
      toast.success(`Added "${product.name}" to cart`);
    } else {
      toast.error(result.payload || "Could not add item to cart");
    }
  };

  return (
    <article className="group flex flex-col overflow-hidden rounded-2xl border border-[#e6e8ef] bg-white shadow-[var(--shadow-card)] transition-all duration-200 hover:-translate-y-0.5 hover:border-indigo-200/90 hover:shadow-[var(--shadow-card-hover)]">
      <Link to={`/products/${product.id}`} className="block p-3 pb-0">
        <ProductVisual
          name={product.name}
          id={product.id}
          imageUrl={imageUrl}
          alt={product.name}
          className="transition-all duration-300 group-hover:ring-indigo-200/80"
        />
      </Link>

      <div className="flex flex-1 flex-col p-4">
        <div className="mb-2 flex items-center justify-between gap-2">
          <span className="truncate text-[11px] font-semibold uppercase tracking-wide text-indigo-600">
            {product.category_name || "General"}
          </span>
          {inStock ? (
            stock <= 5 ? (
              <Badge status="pending" dot className="shrink-0 whitespace-nowrap">
                {stock} left
              </Badge>
            ) : (
              <Badge status="active" dot className="shrink-0 whitespace-nowrap">
                In stock
              </Badge>
            )
          ) : (
            <Badge status="cancelled" dot className="shrink-0 whitespace-nowrap">
              Out of stock
            </Badge>
          )}
        </div>

        <Link
          to={`/products/${product.id}`}
          className="focus-visible:rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
        >
          <h3 className="line-clamp-2 text-[15px] leading-snug font-semibold text-slate-900 transition-colors group-hover:text-indigo-700">
            {product.name}
          </h3>
        </Link>

        <div className="mt-auto pt-4">
          <div className="flex items-center justify-between gap-2 border-t border-slate-100 pt-3.5">
            <span className="text-[17px] font-bold tracking-tight tabular-nums text-slate-900">
              {formatCurrency(product.price)}
            </span>
            <Button
              size="sm"
              variant={canAdd ? "primary" : "secondary"}
              disabled={!canAdd || updating}
              onClick={handleAddToCart}
              aria-label={`Add ${product.name} to cart`}
            >
              <ShoppingCart className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Add</span>
            </Button>
          </div>
        </div>
      </div>
    </article>
  );
};

export default ProductCard;
