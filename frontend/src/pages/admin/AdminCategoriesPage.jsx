import React, { useCallback, useEffect, useRef, useState } from "react";
import { Plus, Pencil, Trash2, Search, FolderTree, SlidersHorizontal, X } from "lucide-react";
import {
  getCategoriesApi,
  createCategoryApi,
  updateCategoryApi,
  updateCategoryStatusApi,
  deleteCategoryApi,
} from "../../api/categories.api.js";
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
import { extractErrorList, extractErrorMessage } from "../../utils/format.js";

const PAGE_SIZE = 10;
const EMPTY_FORM = { name: "", slug: "", description: "", status: "active" };

export const AdminCategoriesPage = () => {
  const toast = useToast();
  const [categories, setCategories] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: PAGE_SIZE, total: 0, totalPages: 0 });
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const requestIdRef = useRef(0);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const nameInputRef = useRef(null);
  const [updatingStatusId, setUpdatingStatusId] = useState(null);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  const loadCategories = useCallback(async () => {
    const requestId = ++requestIdRef.current;
    setLoading(true);
    setError("");
    try {
      const params = { page, limit: PAGE_SIZE };
      if (search.trim()) params.search = search.trim();
      if (statusFilter) params.status = statusFilter;
      const res = await getCategoriesApi(params);
      if (requestId !== requestIdRef.current) return;
      setCategories(res.data || []);
      setPagination(res.pagination || { page, limit: PAGE_SIZE, total: 0, totalPages: 0 });
    } catch (err) {
      if (requestId !== requestIdRef.current) return;
      setError(extractErrorMessage(err, "Failed to load categories"));
    } finally {
      if (requestId === requestIdRef.current) setLoading(false);
    }
  }, [page, search, statusFilter]);

  useEffect(() => {
    loadCategories();
  }, [loadCategories]);

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setFormError("");
    setFieldErrors({});
    setModalOpen(true);
  };

  const openEdit = (cat) => {
    setEditing(cat);
    setForm({
      name: cat.name || "",
      slug: cat.slug || "",
      description: cat.description || "",
      status: cat.status || "active",
    });
    setFormError("");
    setFieldErrors({});
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setFormError("");
    setFieldErrors({});
    if (!form.name.trim()) {
      setFieldErrors({ name: "Enter a category name." });
      nameInputRef.current?.focus();
      return;
    }

    const payload = {
      name: form.name.trim(),
      description: form.description.trim() || null,
      status: form.status,
    };
    if (form.slug.trim()) payload.slug = form.slug.trim();

    setSaving(true);
    try {
      if (editing) {
        await updateCategoryApi(editing.id, payload);
        toast.success("Category updated");
      } else {
        await createCategoryApi(payload);
        toast.success("Category created");
      }
      setModalOpen(false);
      if (!editing && page !== 1) setPage(1);
      else await loadCategories();
    } catch (err) {
      const message = extractErrorMessage(err, "Failed to save category");
      const details = extractErrorList(err).join(". ") || message;
      const normalizedDetails = details.toLowerCase();
      if (normalizedDetails.includes("category name already exists")) {
        setFieldErrors({ name: "A category with this name already exists." });
      } else if (normalizedDetails.includes("category slug already exists")) {
        setFieldErrors({ slug: "A category with this slug already exists." });
      } else {
        setFormError(message);
      }
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (cat) => {
    const nextStatus = cat.status === "active" ? "inactive" : "active";
    setUpdatingStatusId(cat.id);
    try {
      await updateCategoryStatusApi(cat.id, nextStatus);
      toast.success(`Category marked ${nextStatus}`);
      await loadCategories();
    } catch (err) {
      toast.error(extractErrorMessage(err, "Failed to update status"));
    } finally {
      setUpdatingStatusId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setDeleteError("");
    try {
      await deleteCategoryApi(deleteTarget.id);
      toast.success(`Deleted "${deleteTarget.name}"`);
      setDeleteTarget(null);
      loadCategories();
    } catch (err) {
      const msg = extractErrorMessage(err, "Cannot delete category");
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
        title="Categories"
        description="Organize catalog products and control category visibility."
        badge={
          <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold tabular-nums text-indigo-700 ring-1 ring-inset ring-indigo-600/15">
            {pagination.total}
          </span>
        }
        actions={
          <Button onClick={openCreate}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>New Category</span>
          </Button>
        }
      />

      {/* Filter Bar */}
      <div className="flex flex-col gap-3 rounded-2xl border border-[#e6e8ef] bg-white p-4 shadow-[var(--shadow-card)] sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <label htmlFor="admin-cat-search" className="sr-only">
            Search categories
          </label>
          <Search
            className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            id="admin-cat-search"
            type="search"
            value={search}
            aria-controls="category-results"
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search name, slug, or description..."
            className="w-full rounded-[10px] border border-[#d5d9e2] bg-white py-2.5 pr-9 pl-9 text-sm text-slate-900 placeholder:text-slate-400 transition-colors hover:border-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          />
          {search && (
            <button
              type="button"
              aria-label="Clear category search"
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
          id="admin-cat-status-filter"
          label="Filter categories by status"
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
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
        </Select>
      </div>

      {loading && <TableSkeleton rows={4} columns={4} mobileCards={3} label="Loading categories..." />}
      {!loading && error && (
        <ErrorState title="Could not load categories" message={error} onRetry={loadCategories} />
      )}

      {!loading && !error && (
        <div
          id="category-results"
          className="rounded-2xl border border-[#e6e8ef] bg-white p-4 shadow-[var(--shadow-card)] sm:p-6"
        >
          {categories.length === 0 ? (
            <EmptyState
              icon={FolderTree}
              title={hasFilters ? "No categories match your filters" : "No categories yet"}
              description={
                hasFilters
                  ? "Try clearing your search or status filter."
                  : "Create your first category to organize products in the storefront."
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
                    New Category
                  </Button>
                )
              }
            />
          ) : (
            <>
              {/* Mobile Cards */}
              <ul className="space-y-3 md:hidden" aria-label="Category list">
                {categories.map((cat) => (
                  <li key={cat.id} className="rounded-xl border border-slate-200 bg-slate-50/40 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-slate-900">{cat.name}</p>
                        <p className="mt-0.5 truncate font-mono text-xs text-slate-500">
                          {cat.slug}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleToggleStatus(cat)}
                        disabled={updatingStatusId !== null}
                        aria-pressed={cat.status === "active"}
                        aria-label={`Toggle status for ${cat.name} (currently ${cat.status})`}
                        title="Toggle category status"
                        className="rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 disabled:cursor-wait disabled:opacity-60"
                      >
                        <Badge status={cat.status} dot />
                      </button>
                    </div>
                    {cat.description && (
                      <p className="mt-2 line-clamp-2 text-xs text-slate-600">{cat.description}</p>
                    )}
                    <div className="mt-3 grid grid-cols-2 gap-2 border-t border-slate-200/70 pt-3">
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => openEdit(cat)}
                        className="min-h-[38px]"
                        aria-label={`Edit ${cat.name}`}
                      >
                        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        Edit
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setDeleteError("");
                          setDeleteTarget(cat);
                        }}
                        className="min-h-[38px] border border-rose-200 bg-white text-rose-600 hover:bg-rose-50"
                        aria-label={`Delete ${cat.name}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        Delete
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>

              <DataTable
                caption="Admin categories table"
                columns={[
                  { label: "Name" },
                  { label: "Slug" },
                  { label: "Status" },
                  { label: "Actions", align: "right" },
                ]}
              >
                {categories.map((cat) => (
                  <tr key={cat.id} className="transition-colors hover:bg-indigo-50/30">
                    <td className="py-3 pr-4 pl-3">
                      <p className="font-semibold text-slate-900">{cat.name}</p>
                      {cat.description && (
                        <p className="max-w-md truncate text-xs text-slate-500">{cat.description}</p>
                      )}
                    </td>
                    <td className="whitespace-nowrap py-3 pr-4 font-mono text-xs text-slate-600">
                      {cat.slug}
                    </td>
                    <td className="whitespace-nowrap py-3 pr-4">
                      <button
                        type="button"
                        onClick={() => handleToggleStatus(cat)}
                        disabled={updatingStatusId !== null}
                        aria-pressed={cat.status === "active"}
                        aria-label={`Toggle status for ${cat.name} (currently ${cat.status})`}
                        title="Click to toggle active/inactive"
                        className="rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 disabled:cursor-wait disabled:opacity-60"
                      >
                        <Badge status={cat.status} dot />
                      </button>
                    </td>
                    <td className="whitespace-nowrap py-3 pr-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEdit(cat)}
                          className="inline-flex min-h-[34px] items-center gap-1 rounded-[10px] border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-700"
                          aria-label={`Edit ${cat.name}`}
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                          <span className="hidden xl:inline">Edit</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setDeleteError("");
                            setDeleteTarget(cat);
                          }}
                          className="inline-flex min-h-[34px] items-center gap-1 rounded-[10px] border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-rose-600 hover:border-rose-200 hover:bg-rose-50"
                          aria-label={`Delete ${cat.name}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span className="hidden xl:inline">Delete</span>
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

      {/* Create / Edit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => {
          if (!saving) setModalOpen(false);
        }}
        dismissible={!saving}
        title={editing ? "Edit Category" : "Create Category"}
        initialFocusRef={nameInputRef}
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
          <Input
            ref={nameInputRef}
            id="cat-name"
            label="Name"
            type="text"
            required
            maxLength={150}
            value={form.name}
            error={fieldErrors.name}
            onChange={(e) => {
              setForm((f) => ({ ...f, name: e.target.value }));
              setFieldErrors((errors) => ({ ...errors, name: "" }));
            }}
            placeholder="e.g. Peripherals"
          />

          <Input
            id="cat-slug"
            label="Slug"
            type="text"
            maxLength={180}
            value={form.slug}
            error={fieldErrors.slug}
            onChange={(e) => {
              setForm((f) => ({ ...f, slug: e.target.value }));
              setFieldErrors((errors) => ({ ...errors, slug: "" }));
            }}
            placeholder="auto-generated if blank"
            hint="Leave blank to generate automatically from the category name."
            className="font-mono"
          />

          <div>
            <label
              htmlFor="cat-description"
              className="mb-1.5 block text-sm font-medium text-slate-700"
            >
              Description
            </label>
            <textarea
              id="cat-description"
              rows={3}
              value={form.description}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
              placeholder="Optional short description shown in the storefront."
              className="w-full rounded-[10px] border border-[#d5d9e2] px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 transition-colors hover:border-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          <Select
            id="cat-status"
            label="Status"
            value={form.status}
            onChange={(e) => setForm((f) => ({ ...f, status: e.target.value }))}
          >
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </Select>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" disabled={saving} onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              {editing ? "Save Changes" : "Create Category"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirmation Dialog */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => {
          if (!deleting) setDeleteTarget(null);
        }}
        onConfirm={handleConfirmDelete}
        title="Delete Category"
        heading={`Delete "${deleteTarget?.name || ""}"?`}
        description="Only empty categories with no assigned products can be deleted."
        confirmLabel="Delete Category"
        loading={deleting}
        error={deleteError}
      />
    </div>
  );
};

export default AdminCategoriesPage;
