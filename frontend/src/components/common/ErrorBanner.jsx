import React from "react";
import { AlertCircle, RefreshCw } from "lucide-react";
import { Button } from "./Button.jsx";

export const ErrorBanner = ({ message = "Something went wrong", onRetry = null }) => (
  <div
    role="alert"
    className="flex flex-col gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-rose-800 sm:flex-row sm:items-center sm:justify-between"
  >
    <div className="flex items-start gap-3">
      <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" aria-hidden="true" />
      <p className="text-sm font-medium">{message}</p>
    </div>
    {onRetry && (
      <Button variant="secondary" size="sm" onClick={onRetry} className="shrink-0">
        <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
        Retry
      </Button>
    )}
  </div>
);

export default ErrorBanner;
