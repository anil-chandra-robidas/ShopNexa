import React, { useId, useRef } from "react";
import { AlertTriangle, Trash2 } from "lucide-react";
import { Modal } from "./Modal.jsx";
import { Button, getButtonClasses } from "./Button.jsx";

export const ConfirmDialog = ({
  open,
  onClose,
  onConfirm,
  title = "Confirm action",
  heading = "Are you sure?",
  description = "",
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  variant = "danger",
  loading = false,
  error = "",
  preview = null,
}) => {
  const descId = useId();
  const cancelRef = useRef(null);

  return (
    <Modal
      open={open}
      onClose={() => {
        if (!loading) onClose?.();
      }}
      title={title}
      maxWidth="max-w-md"
      dismissible={!loading}
      describedById={descId}
      initialFocusRef={cancelRef}
    >
      <div className="space-y-4">
        {error && (
          <div
            role="alert"
            className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700"
          >
            {error}
          </div>
        )}

        <div
          className={`flex items-start gap-3 rounded-xl border p-3.5 ${
            variant === "danger"
              ? "border-rose-100 bg-rose-50/50"
              : "border-amber-100 bg-amber-50/50"
          }`}
        >
          <div
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
              variant === "danger"
                ? "bg-rose-100 text-rose-600"
                : "bg-amber-100 text-amber-600"
            }`}
          >
            <AlertTriangle className="h-5 w-5" aria-hidden="true" />
          </div>
          <div id={descId} className="text-sm">
            <p className="font-semibold text-slate-900">{heading}</p>
            {description && <p className="mt-1 text-xs leading-relaxed text-slate-600">{description}</p>}
          </div>
        </div>

        {preview}

        <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end sm:gap-2.5">
          <button
            ref={cancelRef}
            type="button"
            disabled={loading}
            onClick={() => {
              if (!loading) onClose?.();
            }}
            className={getButtonClasses({ variant: "secondary", size: "md", className: "w-full sm:w-auto" })}
          >
            {cancelLabel}
          </button>
          <Button
            variant={variant === "danger" ? "danger" : "primary"}
            loading={loading}
            onClick={onConfirm}
            className="w-full sm:w-auto"
          >
            {variant === "danger" && !loading && <Trash2 className="h-4 w-4" aria-hidden="true" />}
            <span>{confirmLabel}</span>
          </Button>
        </div>
      </div>
    </Modal>
  );
};

export default ConfirmDialog;
