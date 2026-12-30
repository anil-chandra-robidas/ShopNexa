import React from "react";
import { NavLink, Outlet } from "react-router-dom";
import { User, Package, Lock, LayoutGrid } from "lucide-react";
import { useAuth } from "../hooks/useAuth.js";
import { Breadcrumb } from "../components/common/Breadcrumb.jsx";

const LINKS = [
  { to: "/account", label: "Overview", icon: LayoutGrid, end: true },
  { to: "/account/orders", label: "My Orders", icon: Package },
  { to: "/account/profile", label: "Edit Profile", icon: User },
  { to: "/account/change-password", label: "Security", icon: Lock },
];

const getInitials = (name = "") => {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "U";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
};

export const AccountLayout = () => {
  const { user } = useAuth();

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
      <Breadcrumb items={[{ label: "Home", to: "/" }, { label: "My Account" }]} className="mb-4" />

      <div className="mb-7">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-[28px]">
          My Account
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Manage your profile, account security, and track your ShopNexa orders.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <aside className="lg:col-span-3">
          <div className="rounded-2xl border border-[#e6e8ef] bg-white p-2.5 shadow-[var(--shadow-card)] lg:p-3">
            {/* Desktop User Summary */}
            <div className="mb-3 hidden items-center gap-3 border-b border-slate-100 px-2 pb-3 lg:flex">
              <span
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-indigo-50 text-xs font-bold text-indigo-700 ring-1 ring-inset ring-indigo-600/20"
                aria-hidden="true"
              >
                {getInitials(user?.name)}
              </span>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-slate-900">
                  {user?.name || "Customer"}
                </p>
                <p className="truncate text-xs text-slate-500">{user?.email}</p>
              </div>
            </div>

            <nav
              aria-label="Account navigation"
              className="flex gap-1 overflow-x-auto lg:flex-col"
            >
              {LINKS.map(({ to, label, icon: Icon, end }) => (
                <NavLink
                  key={to}
                  to={to}
                  end={end}
                  className={({ isActive }) =>
                    `flex shrink-0 items-center gap-2.5 whitespace-nowrap rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors ${
                      isActive
                        ? "bg-indigo-50 text-indigo-700"
                        : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                    }`
                  }
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{label}</span>
                </NavLink>
              ))}
            </nav>
          </div>
        </aside>

        <section className="min-w-0 lg:col-span-9">
          <Outlet />
        </section>
      </div>
    </div>
  );
};

export default AccountLayout;
