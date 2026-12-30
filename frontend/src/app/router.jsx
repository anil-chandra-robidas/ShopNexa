import React, { Suspense, lazy } from "react";
import { createBrowserRouter, Link } from "react-router-dom";
import { StorefrontLayout } from "../layouts/StorefrontLayout.jsx";
import { ProtectedRoute } from "../components/common/ProtectedRoute.jsx";
import { AdminRoute } from "../components/common/AdminRoute.jsx";
import { Button, getButtonClasses } from "../components/common/Button.jsx";
import { Spinner } from "../components/common/Spinner.jsx";

// Eagerly load only the primary landing route for fastest first paint.
import { HomePage } from "../pages/storefront/HomePage.jsx";

// Route-level code splitting for secondary storefront, auth, account, and admin chunks.
const AccountLayout = lazy(() => import("../layouts/AccountLayout.jsx"));
const AdminLayout = lazy(() => import("../layouts/AdminLayout.jsx"));

const ProductsPage = lazy(() => import("../pages/storefront/ProductsPage.jsx"));
const ProductDetailPage = lazy(() => import("../pages/storefront/ProductDetailPage.jsx"));
const CategoryPage = lazy(() => import("../pages/storefront/CategoryPage.jsx"));
const CartPage = lazy(() => import("../pages/storefront/CartPage.jsx"));
const CheckoutPage = lazy(() => import("../pages/storefront/CheckoutPage.jsx"));

const LoginPage = lazy(() => import("../pages/auth/LoginPage.jsx"));
const RegisterPage = lazy(() => import("../pages/auth/RegisterPage.jsx"));

const AccountOverviewPage = lazy(() => import("../pages/customer/AccountOverviewPage.jsx"));
const ProfilePage = lazy(() => import("../pages/customer/ProfilePage.jsx"));
const ChangePasswordPage = lazy(() => import("../pages/customer/ChangePasswordPage.jsx"));
const OrdersPage = lazy(() => import("../pages/customer/OrdersPage.jsx"));
const OrderDetailPage = lazy(() => import("../pages/customer/OrderDetailPage.jsx"));

const AdminDashboardPage = lazy(() => import("../pages/admin/AdminDashboardPage.jsx"));
const AdminProductsPage = lazy(() => import("../pages/admin/AdminProductsPage.jsx"));
const AdminProductFormPage = lazy(() => import("../pages/admin/AdminProductFormPage.jsx"));
const AdminCategoriesPage = lazy(() => import("../pages/admin/AdminCategoriesPage.jsx"));
const AdminOrdersPage = lazy(() => import("../pages/admin/AdminOrdersPage.jsx"));
const AdminOrderDetailPage = lazy(() => import("../pages/admin/AdminOrderDetailPage.jsx"));
const AdminCustomersPage = lazy(() => import("../pages/admin/AdminCustomersPage.jsx"));
const AdminCouponsPage = lazy(() => import("../pages/admin/AdminCouponsPage.jsx"));
const AdminShipmentsPage = lazy(() => import("../pages/admin/AdminShipmentsPage.jsx"));

const withSuspense = (element) => (
  <Suspense fallback={<Spinner fullPage label="Loading page..." />}>
    {element}
  </Suspense>
);

const NotFoundPage = () => (
  <div className="mx-auto flex min-h-[60vh] max-w-md flex-col items-center justify-center px-4 text-center">
    <p className="text-6xl font-extrabold text-indigo-600">404</p>
    <h1 className="mt-3 text-2xl font-bold text-slate-900">Page not found</h1>
    <p className="mt-2 text-sm text-slate-500">
      The page you are looking for does not exist or has been moved.
    </p>
    <Link to="/" className={getButtonClasses({ variant: "primary", size: "md", className: "mt-6" })}>
      Go Home
    </Link>
  </div>
);

export const router = createBrowserRouter([
  {
    element: <StorefrontLayout />,
    children: [
      { path: "/", element: <HomePage /> },
      { path: "/products", element: withSuspense(<ProductsPage />) },
      { path: "/products/:id", element: withSuspense(<ProductDetailPage />) },
      { path: "/categories/:slug", element: withSuspense(<CategoryPage />) },
      { path: "/login", element: withSuspense(<LoginPage />) },
      { path: "/register", element: withSuspense(<RegisterPage />) },
      {
        path: "/cart",
        element: (
          <ProtectedRoute>
            {withSuspense(<CartPage />)}
          </ProtectedRoute>
        ),
      },
      {
        path: "/checkout",
        element: (
          <ProtectedRoute>
            {withSuspense(<CheckoutPage />)}
          </ProtectedRoute>
        ),
      },
      {
        path: "/account",
        element: (
          <ProtectedRoute>
            {withSuspense(<AccountLayout />)}
          </ProtectedRoute>
        ),
        children: [
          { index: true, element: withSuspense(<AccountOverviewPage />) },
          { path: "profile", element: withSuspense(<ProfilePage />) },
          { path: "orders", element: withSuspense(<OrdersPage />) },
          { path: "orders/:id", element: withSuspense(<OrderDetailPage />) },
          { path: "change-password", element: withSuspense(<ChangePasswordPage />) },
        ],
      },
      { path: "*", element: <NotFoundPage /> },
    ],
  },
  {
    path: "/admin",
    element: (
      <AdminRoute>
        {withSuspense(<AdminLayout />)}
      </AdminRoute>
    ),
    children: [
      { index: true, element: withSuspense(<AdminDashboardPage />) },
      { path: "products", element: withSuspense(<AdminProductsPage />) },
      { path: "products/create", element: withSuspense(<AdminProductFormPage />) },
      { path: "products/:id/edit", element: withSuspense(<AdminProductFormPage />) },
      { path: "categories", element: withSuspense(<AdminCategoriesPage />) },
      { path: "orders", element: withSuspense(<AdminOrdersPage />) },
      { path: "orders/:id", element: withSuspense(<AdminOrderDetailPage />) },
      { path: "customers", element: withSuspense(<AdminCustomersPage />) },
      { path: "coupons", element: withSuspense(<AdminCouponsPage />) },
      { path: "shipments", element: withSuspense(<AdminShipmentsPage />) },
    ],
  },
]);

export default router;
