import React, { useEffect, useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import {
  ShoppingBag,
  ShoppingCart,
  Search,
  User,
  Package,
  LogOut,
  LayoutDashboard,
  Menu,
  X,
  ChevronDown,
} from "lucide-react";
import { useAuth } from "../../hooks/useAuth.js";
import { logoutUser } from "../../features/auth/authSlice.js";
import { resetCartState } from "../../features/cart/cartSlice.js";
import { useToast } from "../../hooks/useToast.js";
import { Dropdown } from "../common/Dropdown.jsx";
import { getButtonClasses } from "../common/Button.jsx";

const getInitials = (name = "") => {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "U";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
};

export const Header = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const toast = useToast();
  const { isAuthenticated, isAdmin, user } = useAuth();
  const cartCount = useSelector((state) => state.cart.item_count);

  const [searchTerm, setSearchTerm] = useState("");
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    if (!mobileOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e) => {
      if (e.key === "Escape") setMobileOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [mobileOpen]);

  const handleSearch = (e) => {
    e.preventDefault();
    const q = searchTerm.trim();
    setMobileOpen(false);
    navigate(q ? `/products?search=${encodeURIComponent(q)}` : "/products");
  };

  const handleLogout = async () => {
    setMobileOpen(false);
    await dispatch(logoutUser());
    dispatch(resetCartState());
    toast.success("Logged out successfully");
    navigate("/");
  };

  const navLinkClass = ({ isActive }) =>
    `rounded-lg px-2.5 py-1.5 text-sm font-medium whitespace-nowrap transition-colors ${
      isActive
        ? "bg-indigo-50 text-indigo-700"
        : "text-slate-600 hover:bg-slate-100/80 hover:text-slate-900"
    }`;

  return (
    <header className="sticky top-0 z-40 border-b border-[#e6e8ef]/90 bg-white/95 shadow-[0_1px_2px_0_rgb(15_23_42/0.025)] backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:gap-6 lg:px-8">
        {/* Brand */}
        <Link
          to="/"
          className="flex shrink-0 items-center gap-2.5 rounded-lg text-[17px] font-bold tracking-tight text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-[10px] bg-indigo-600 text-white shadow-[var(--shadow-xs-soft)]">
            <ShoppingBag className="h-4 w-4" aria-hidden="true" />
          </span>
          <span>
            Shop<span className="text-indigo-600">Nexa</span>
          </span>
        </Link>

        {/* Desktop Nav */}
        <nav className="hidden items-center gap-1 md:flex" aria-label="Main navigation">
          <NavLink to="/" end className={navLinkClass}>
            Home
          </NavLink>
          <NavLink to="/products" className={navLinkClass}>
            Catalog
          </NavLink>
          {isAdmin && (
            <NavLink
              to="/admin"
              className="ml-1 inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap text-white transition-colors hover:bg-slate-800"
            >
              <LayoutDashboard className="h-3.5 w-3.5" aria-hidden="true" />
              Admin
            </NavLink>
          )}
        </nav>

        {/* Tablet & Desktop Search */}
        <form onSubmit={handleSearch} className="hidden min-w-0 flex-1 max-w-md md:flex">
          <div className="relative w-full">
            <label htmlFor="header-search" className="sr-only">
              Search products
            </label>
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              id="header-search"
              type="search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search products or categories..."
              className="w-full rounded-[10px] border border-[#e6e8ef] bg-slate-50/90 py-2 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 transition-colors hover:border-slate-300 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>
        </form>

        {/* Right Actions */}
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <Link
            to="/cart"
            aria-label={`Shopping cart (${cartCount} items)`}
            className="relative inline-flex h-10 items-center gap-1.5 rounded-[10px] px-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
          >
            <ShoppingCart className="h-5 w-5" aria-hidden="true" />
            {cartCount > 0 ? (
              <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-indigo-600 px-1.5 text-[11px] font-bold tabular-nums text-white">
                {cartCount > 99 ? "99+" : cartCount}
              </span>
            ) : (
              <span className="hidden text-xs font-medium text-slate-500 lg:inline">Cart</span>
            )}
          </Link>

          <div className="hidden items-center gap-2 md:flex">
            {isAuthenticated ? (
              <Dropdown
                menuLabel="Account menu"
                trigger={({ open, toggle }) => (
                  <button
                    type="button"
                    onClick={toggle}
                    aria-expanded={open}
                    aria-haspopup="menu"
                    className="inline-flex h-10 items-center gap-2 rounded-[10px] border border-[#e6e8ef] bg-white pr-2.5 pl-2 text-sm font-medium text-slate-700 shadow-[var(--shadow-xs-soft)] transition-colors hover:border-slate-300 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                  >
                    <span
                      className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-indigo-50 text-[10px] font-bold text-indigo-700 ring-1 ring-inset ring-indigo-600/20"
                      aria-hidden="true"
                    >
                      {getInitials(user?.name)}
                    </span>
                    <span className="max-w-28 truncate">{user?.name || "Account"}</span>
                    <ChevronDown
                      className={`h-3.5 w-3.5 text-slate-400 transition-transform ${open ? "rotate-180" : ""}`}
                      aria-hidden="true"
                    />
                  </button>
                )}
              >
                {({ close }) => (
                  <div className="space-y-0.5">
                    <div className="border-b border-slate-100 px-3 py-2">
                      <p className="truncate text-xs font-semibold text-slate-900">
                        {user?.name || "Account"}
                      </p>
                      <p className="truncate text-[11px] text-slate-500">{user?.email}</p>
                    </div>
                    <Link
                      to="/account"
                      role="menuitem"
                      onClick={close}
                      className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-slate-700 transition-colors hover:bg-slate-50 hover:text-slate-900"
                    >
                      <User className="h-4 w-4 text-slate-400" aria-hidden="true" />
                      My Account
                    </Link>
                    <Link
                      to="/account/orders"
                      role="menuitem"
                      onClick={close}
                      className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-slate-700 transition-colors hover:bg-slate-50 hover:text-slate-900"
                    >
                      <Package className="h-4 w-4 text-slate-400" aria-hidden="true" />
                      My Orders
                    </Link>
                    {isAdmin && (
                      <Link
                        to="/admin"
                        role="menuitem"
                        onClick={close}
                        className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-indigo-700 transition-colors hover:bg-indigo-50"
                      >
                        <LayoutDashboard className="h-4 w-4 text-indigo-600" aria-hidden="true" />
                        Admin Console
                      </Link>
                    )}
                    <div className="border-t border-slate-100 pt-1">
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          close();
                          handleLogout();
                        }}
                        className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm font-medium text-rose-600 transition-colors hover:bg-rose-50"
                      >
                        <LogOut className="h-4 w-4" aria-hidden="true" />
                        Log out
                      </button>
                    </div>
                  </div>
                )}
              </Dropdown>
            ) : (
              <>
                <Link
                  to="/login"
                  className={getButtonClasses({ variant: "ghost", size: "sm", className: "h-9 whitespace-nowrap px-3" })}
                >
                  Sign In
                </Link>
                <Link
                  to="/register"
                  className={getButtonClasses({ variant: "primary", size: "sm", className: "h-9 whitespace-nowrap px-3.5" })}
                >
                  Create Account
                </Link>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            aria-label="Open navigation menu"
            aria-expanded={mobileOpen}
            className="inline-flex h-10 w-10 items-center justify-center rounded-[10px] text-slate-700 transition-colors hover:bg-slate-100 md:hidden"
          >
            <Menu className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-slate-900/40 backdrop-blur-[2px] md:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Storefront navigation menu"
          onClick={() => setMobileOpen(false)}
        >
          <div
            className="flex h-full w-full max-w-xs flex-col bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex h-16 items-center justify-between border-b border-[#e6e8ef] px-4">
              <Link
                to="/"
                onClick={() => setMobileOpen(false)}
                className="flex items-center gap-2 text-base font-bold text-slate-900"
              >
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-white">
                  <ShoppingBag className="h-4 w-4" aria-hidden="true" />
                </span>
                <span>
                  Shop<span className="text-indigo-600">Nexa</span>
                </span>
              </Link>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Close navigation menu"
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4">
              <form onSubmit={handleSearch} className="mb-5">
                <div className="relative">
                  <label htmlFor="mobile-drawer-search" className="sr-only">
                    Search products
                  </label>
                  <Search
                    className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
                    aria-hidden="true"
                  />
                  <input
                    id="mobile-drawer-search"
                    type="search"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder="Search products..."
                    className="w-full rounded-[10px] border border-[#e6e8ef] bg-slate-50 py-2.5 pr-3 pl-9 text-sm text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  />
                </div>
              </form>

              <nav aria-label="Mobile menu" className="space-y-1">
                <Link
                  to="/"
                  onClick={() => setMobileOpen(false)}
                  className="flex items-center rounded-xl px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-100"
                >
                  Home
                </Link>
                <Link
                  to="/products"
                  onClick={() => setMobileOpen(false)}
                  className="flex items-center rounded-xl px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-100"
                >
                  All Products
                </Link>
                <Link
                  to="/cart"
                  onClick={() => setMobileOpen(false)}
                  className="flex items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-100"
                >
                  <span>Shopping Cart</span>
                  <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-xs font-semibold tabular-nums text-indigo-700">
                    {cartCount}
                  </span>
                </Link>

                {isAuthenticated && (
                  <>
                    <div className="my-3 border-t border-slate-100" />
                    <Link
                      to="/account"
                      onClick={() => setMobileOpen(false)}
                      className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-100"
                    >
                      <User className="h-4 w-4 text-slate-400" aria-hidden="true" />
                      My Account
                    </Link>
                    <Link
                      to="/account/orders"
                      onClick={() => setMobileOpen(false)}
                      className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-100"
                    >
                      <Package className="h-4 w-4 text-slate-400" aria-hidden="true" />
                      My Orders
                    </Link>
                    {isAdmin && (
                      <Link
                        to="/admin"
                        onClick={() => setMobileOpen(false)}
                        className="flex items-center gap-2.5 rounded-xl bg-indigo-50 px-3 py-2.5 text-sm font-semibold text-indigo-700 hover:bg-indigo-100"
                      >
                        <LayoutDashboard className="h-4 w-4" aria-hidden="true" />
                        Admin Console
                      </Link>
                    )}
                  </>
                )}
              </nav>
            </div>

            <div className="border-t border-[#e6e8ef] p-4">
              {isAuthenticated ? (
                <div className="space-y-3">
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-indigo-50 text-xs font-bold text-indigo-700">
                      {getInitials(user?.name)}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-900">{user?.name}</p>
                      <p className="truncate text-xs text-slate-500">{user?.email}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="flex w-full items-center justify-center gap-2 rounded-xl border border-rose-200 bg-white px-3 py-2.5 text-sm font-medium text-rose-600 hover:bg-rose-50"
                  >
                    <LogOut className="h-4 w-4" aria-hidden="true" />
                    Log out
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <Link
                    to="/login"
                    onClick={() => setMobileOpen(false)}
                    className={getButtonClasses({ variant: "secondary", size: "md", className: "w-full" })}
                  >
                    Sign In
                  </Link>
                  <Link
                    to="/register"
                    onClick={() => setMobileOpen(false)}
                    className={getButtonClasses({ variant: "primary", size: "md", className: "w-full" })}
                  >
                    Register
                  </Link>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </header>
  );
};

export default Header;
