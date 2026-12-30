import React from "react";
import { Link, Navigate, useLocation } from "react-router-dom";
import { ShieldAlert } from "lucide-react";
import { useAuth } from "../../hooks/useAuth.js";
import { Spinner } from "../common/Spinner.jsx";
import { Button, getButtonClasses } from "../common/Button.jsx";

// UI guard only — backend requireAdmin middleware remains authoritative.
export const AdminRoute = ({ children }) => {
  const { isAuthenticated, isAdmin, initialized } = useAuth();
  const location = useLocation();

  if (!initialized) {
    return <Spinner fullPage label="Checking authorization..." />;
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  }

  if (!isAdmin) {
    return (
      <div className="flex min-h-[70vh] items-center justify-center px-4">
        <div className="max-w-md rounded-2xl border border-rose-200/80 bg-white p-8 text-center shadow-[var(--shadow-card)]">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
            <ShieldAlert className="h-6 w-6" aria-hidden="true" />
          </div>
          <h1 className="text-xl font-bold text-slate-900">Access Denied</h1>
          <p className="mt-2 text-sm text-slate-500">
            This area is restricted to ShopNexa administrators. Your account does not have
            the required permissions.
          </p>
          <div className="mt-6 flex justify-center gap-3">
            <Link to="/" className={getButtonClasses({ variant: "primary", size: "md" })}>
              Back to Store
            </Link>
            <Link to="/account" className={getButtonClasses({ variant: "secondary", size: "md" })}>
              My Account
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return children;
};

export default AdminRoute;
