import React from "react";
import { Outlet } from "react-router-dom";
import { Header } from "../components/layout/Header.jsx";
import { Footer } from "../components/layout/Footer.jsx";

export const StorefrontLayout = () => (
  <div className="flex min-h-screen flex-col bg-[#f7f8fa]">
    <a
      href="#main-content"
      className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-[10px] focus:bg-indigo-600 focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white focus:shadow-lg"
    >
      Skip to main content
    </a>
    <Header />
    <main id="main-content" className="flex-1 focus:outline-none" tabIndex={-1}>
      <Outlet />
    </main>
    <Footer />
  </div>
);

export default StorefrontLayout;
