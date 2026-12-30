import React from "react";
import { AlertCircle, RefreshCw } from "lucide-react";
import { Button } from "./Button.jsx";

export const ErrorState = ({
  title = "Unable to load content",
  message = "Something went wrong",
  onRetry = null,
}) => (
  <div
    role="alert"
    className="flex flex-col items-center justify-center rounded-2xl border border-rose-200/80 bg-white px-6 py-12 text-center shadow-[var(--shadow-card)]"
  >
    <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-rose-50 text-rose-600 ring-1 ring-inset ring-rose-500/15">
      <AlertCircle className="h-5 w-5" aria-hidden="true" />
    </div>
    <h3 className="text-base font-semibold text-slate-900">{title}</h3>
    <p className="mt-1 max-w-md text-sm text-slate-600">{message}</p>
    {onRetry && (
      <Button variant="secondary" size="sm" onClick={onRetry} className="mt-5">
        <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
        Try Again
      </Button>
    )}
  </div>
);

export default ErrorState;
