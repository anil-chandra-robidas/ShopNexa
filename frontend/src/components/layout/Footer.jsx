import React from "react";
import { Link } from "react-router-dom";
import { ShoppingBag, ShieldCheck, Truck, Banknote, TicketPercent } from "lucide-react";

export const Footer = () => (
  <footer className="mt-auto border-t border-[#e6e8ef] bg-white">
    <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
      <div className="grid grid-cols-1 gap-10 sm:grid-cols-2 lg:grid-cols-12">
        <div className="lg:col-span-4">
          <Link to="/" className="inline-flex items-center gap-2.5 text-[17px] font-bold tracking-tight text-slate-900">
            <span className="flex h-8 w-8 items-center justify-center rounded-[10px] bg-indigo-600 text-white">
              <ShoppingBag className="h-4 w-4" aria-hidden="true" />
            </span>
            <span>
              Shop<span className="text-indigo-600">Nexa</span>
            </span>
          </Link>
          <p className="mt-3.5 max-w-xs text-sm leading-relaxed text-slate-500">
            Modern commerce powered by real-time inventory checks, transparent Cash on Delivery
            checkout, and end-to-end shipment tracking.
          </p>
        </div>

        <div className="lg:col-span-2">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-900">Shop</h2>
          <ul className="mt-4 space-y-2.5 text-sm text-slate-600">
            <li>
              <Link to="/products" className="transition-colors hover:text-indigo-600">
                All Products
              </Link>
            </li>
            <li>
              <Link to="/cart" className="transition-colors hover:text-indigo-600">
                Shopping Cart
              </Link>
            </li>
            <li>
              <Link to="/checkout" className="transition-colors hover:text-indigo-600">
                Checkout
              </Link>
            </li>
          </ul>
        </div>

        <div className="lg:col-span-2">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-900">Account</h2>
          <ul className="mt-4 space-y-2.5 text-sm text-slate-600">
            <li>
              <Link to="/account" className="transition-colors hover:text-indigo-600">
                Overview
              </Link>
            </li>
            <li>
              <Link to="/account/orders" className="transition-colors hover:text-indigo-600">
                Order History
              </Link>
            </li>
            <li>
              <Link to="/account/profile" className="transition-colors hover:text-indigo-600">
                Profile Settings
              </Link>
            </li>
            <li>
              <Link to="/account/change-password" className="transition-colors hover:text-indigo-600">
                Security
              </Link>
            </li>
          </ul>
        </div>

        <div className="lg:col-span-4">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-900">
            Store Guarantees
          </h2>
          <ul className="mt-4 space-y-3 text-sm text-slate-600">
            <li className="flex items-center gap-2.5">
              <Truck className="h-4 w-4 shrink-0 text-indigo-600" aria-hidden="true" />
              <span>Tracked courier dispatch and delivery timestamps</span>
            </li>
            <li className="flex items-center gap-2.5">
              <Banknote className="h-4 w-4 shrink-0 text-indigo-600" aria-hidden="true" />
              <span>Cash on Delivery (COD) checkout</span>
            </li>
            <li className="flex items-center gap-2.5">
              <TicketPercent className="h-4 w-4 shrink-0 text-indigo-600" aria-hidden="true" />
              <span>Validated fixed and percentage promo coupons</span>
            </li>
            <li className="flex items-center gap-2.5">
              <ShieldCheck className="h-4 w-4 shrink-0 text-indigo-600" aria-hidden="true" />
              <span>Server-verified pricing, totals, and live stock</span>
            </li>
          </ul>
        </div>
      </div>

      <div className="mt-12 flex flex-col items-center justify-between gap-2 border-t border-slate-100 pt-6 text-xs text-slate-500 sm:flex-row">
        <p>© {new Date().getFullYear()} ShopNexa. All rights reserved.</p>
        <p>Live inventory · Cash on Delivery · BDT (৳)</p>
      </div>
    </div>
  </footer>
);

export default Footer;
