import React, { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Save } from "lucide-react";
import {
  createProductApi,
  getProductByIdApi,
  updateProductApi,
} from "../../api/products.api.js";
import { getCategoriesApi } from "../../api/categories.api.js";
import { ProductVisual } from "../../components/products/ProductVisual.jsx";
import { Breadcrumb } from "../../components/common/Breadcrumb.jsx";
import { Input } from "../../components/common/Input.jsx";
import { Select } from "../../components/common/Select.jsx";
import { Badge } from "../../components/common/Badge.jsx";
import { Button, getButtonClasses } from "../../components/common/Button.jsx";
import { Spinner } from "../../components/common/Spinner.jsx";
import { ErrorState } from "../../components/common/ErrorState.jsx";
import { useToast } from "../../hooks/useToast.js";
import { extractErrorMessage, formatCurrency } from "../../utils/format.js";

const getPreviewStockMeta = (rawStock) => {
  if (rawStock === "" || rawStock === null || rawStock === undefined) return null;
  const stock = Number(rawStock);
  if (!Number.isFinite(stock) || !Number.isInteger(stock) || stock < 0) return null;
  if (stock === 0) return { status: "cancelled", label: "Out of stock" };
  if (stock <= 5) return { status: "pending", label: "Low stock" };
  return { status: "active", label: "In stock" };
};

export const AdminProductFormPage = () => {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const toast = useToast();

  const [categories, setCategories] = useState([]);
  const [originalCategoryId, setOriginalCategoryId] = useState("");
  const [existingImageUrl, setExistingImageUrl] = useState("");
  const [form, setForm] = useState({
    name: "",
    price: "",
    stock: "",
    category_id: "",
  });
  const [fieldErrors, setFieldErrors] = useState({});
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const loadData = useCallback(async () => {
    setLoading(true);
    setLoadError("");
    setError("");
    try {
      const catRes = await getCategoriesApi({ page: 1, limit: 100 });
      setCategories(catRes.data || []);

      if (isEdit) {
        const prodRes = await getProductByIdApi(id);
        const p = prodRes.data;
        const catId = p.category_id ? String(p.category_id) : "";
        setOriginalCategoryId(catId);
        setExistingImageUrl(
          p.image_url || p.imageUrl || p.thumbnail_url || p.thumbnail || p.image || "",
        );
        setForm({
          name: p.name || "",
          price: String(p.price ?? ""),
          stock: String(p.stock ?? ""),
          category_id: catId,
        });
      }
    } catch (err) {
      setLoadError(extractErrorMessage(err, "Failed to load form data"));
    } finally {
      setLoading(false);
    }
  }, [id, isEdit]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const validate = () => {
    const errs = {};
    const trimmedName = form.name.trim();
    if (!trimmedName) {
      errs.name = "Product name is required.";
    } else if (trimmedName.length > 255) {
      errs.name = "Product name must not exceed 255 characters.";
    }

    const priceNum = Number(form.price);
    if (form.price === "" || !Number.isFinite(priceNum) || priceNum <= 0) {
      errs.price = "Enter a positive price greater than 0.";
    }

    const stockNum = Number(form.stock);
    if (
      form.stock === "" ||
      !Number.isFinite(stockNum) ||
      !Number.isInteger(stockNum) ||
      stockNum < 0
    ) {
      errs.stock = "Stock must be a whole number (0 or greater).";
    }

    if (!isEdit && !form.category_id) {
      errs.category_id = "Please select an active category.";
    }

    return errs;
  };

  const handleFieldChange = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (fieldErrors[field]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    const errs = validate();
    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      setError("Please fix the highlighted fields below.");
      return;
    }

    setFieldErrors({});
    const payload = {
      name: form.name.trim(),
      price: Number(form.price),
      stock: Number(form.stock),
    };
    if (form.category_id) {
      payload.category_id = Number(form.category_id);
    }

    setSaving(true);
    try {
      if (isEdit) {
        await updateProductApi(id, payload);
        toast.success("Product updated successfully");
      } else {
        await createProductApi(payload);
        toast.success("Product created successfully");
      }
      navigate("/admin/products");
    } catch (err) {
      setError(extractErrorMessage(err, "Failed to save product"));
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <Spinner label="Loading product form..." />;

  const breadcrumbItems = [
    { label: "Admin", to: "/admin" },
    { label: "Products", to: "/admin/products" },
    { label: isEdit ? `Edit #${id}` : "Create" },
  ];

  if (loadError) {
    return (
      <div className="max-w-2xl space-y-5">
        <Breadcrumb items={breadcrumbItems} />
        <ErrorState title="Could not load product form" message={loadError} onRetry={loadData} />
      </div>
    );
  }

  const previewStock = getPreviewStockMeta(form.stock);
  const selectedCategory = categories.find((c) => String(c.id) === String(form.category_id));
  const previewPrice = Number(form.price);

  return (
    <div className="max-w-2xl space-y-5">
      <Breadcrumb items={breadcrumbItems} />

      <div className="rounded-2xl border border-[#e6e8ef] bg-white p-6 shadow-[var(--shadow-card)] sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-5">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
              {isEdit ? `Edit Product #${id}` : "Create Product"}
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Assign an active category when creating or changing category assignment.
            </p>
          </div>
          {previewStock && (
            <Badge status={previewStock.status} dot>
              {previewStock.label}
            </Badge>
          )}
        </div>

        {/* Live Catalog Thumbnail Preview */}
        <div className="mt-5 flex items-center gap-3.5 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5">
          <ProductVisual
            name={form.name || "New Product"}
            id={isEdit ? id : 0}
            imageUrl={existingImageUrl}
            alt={form.name || "Product preview"}
            size="thumb"
            className="shrink-0 rounded-xl"
          />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-slate-900">
              {form.name.trim() || "Product Name Preview"}
            </p>
            <p className="mt-0.5 text-xs text-slate-500">
              {selectedCategory ? selectedCategory.name : "No category selected"} ·{" "}
              <span className="font-semibold tabular-nums text-slate-700">
                {form.price !== "" && Number.isFinite(previewPrice) && previewPrice >= 0
                  ? formatCurrency(previewPrice)
                  : "৳0.00"}
              </span>
            </p>
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="mt-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700"
          >
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-5">
          <Input
            id="prod-name"
            label="Product Name"
            type="text"
            required
            maxLength={255}
            placeholder="e.g. Wireless Gaming Mouse"
            value={form.name}
            onChange={(e) => handleFieldChange("name", e.target.value)}
            error={fieldErrors.name}
            hint="Up to 255 characters. Displayed in catalog tables and storefront cards."
          />

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              id="prod-price"
              label="Price (৳)"
              type="number"
              step="0.01"
              min="0.01"
              required
              placeholder="0.00"
              value={form.price}
              onChange={(e) => handleFieldChange("price", e.target.value)}
              error={fieldErrors.price}
              className="tabular-nums"
            />

            <Input
              id="prod-stock"
              label="Stock Quantity"
              type="number"
              step="1"
              min="0"
              required
              placeholder="0"
              value={form.stock}
              onChange={(e) => handleFieldChange("stock", e.target.value)}
              error={fieldErrors.stock}
              hint="0 = Out of stock, 1–5 = Low stock, 6+ = In stock."
              className="tabular-nums"
            />
          </div>

          <Select
            id="prod-cat"
            label="Category"
            required={!isEdit}
            value={form.category_id}
            onChange={(e) => handleFieldChange("category_id", e.target.value)}
            error={fieldErrors.category_id}
          >
            <option value="">
              {isEdit ? "Keep unassigned / unchanged" : "Select an active category"}
            </option>
            {categories.map((cat) => {
              const isInactive = cat.status === "inactive";
              const isCurrent = String(cat.id) === String(originalCategoryId);
              return (
                <option key={cat.id} value={cat.id} disabled={isInactive && !isCurrent}>
                  {cat.name}
                  {isInactive ? " (Inactive)" : ""}
                </option>
              );
            })}
          </Select>

          <div className="flex flex-wrap items-center gap-3 border-t border-slate-100 pt-5">
            <Button type="submit" loading={saving}>
              <Save className="h-4 w-4" aria-hidden="true" />
              <span>{isEdit ? "Save Changes" : "Create Product"}</span>
            </Button>
            <Link
              to="/admin/products"
              className={getButtonClasses({ variant: "secondary", size: "md" })}
            >
              Cancel
            </Link>
          </div>
        </form>
      </div>
    </div>
  );
};

export default AdminProductFormPage;
