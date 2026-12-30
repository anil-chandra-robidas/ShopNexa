import React, { useState } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { useDispatch } from "react-redux";
import { ShoppingBag, LogIn, ShieldCheck, Truck, Banknote } from "lucide-react";
import { loginUser, clearAuthError } from "../../features/auth/authSlice.js";
import { fetchCart } from "../../features/cart/cartSlice.js";
import { useAuth } from "../../hooks/useAuth.js";
import { useToast } from "../../hooks/useToast.js";
import { Input } from "../../components/common/Input.jsx";
import { Button } from "../../components/common/Button.jsx";

export const LoginPage = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();
  const { loading, error } = useAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [formError, setFormError] = useState("");

  const from = location.state?.from || null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError("");
    dispatch(clearAuthError());

    if (!email.trim() || !password) {
      setFormError("Please enter both your email and password.");
      return;
    }

    const result = await dispatch(loginUser({ email: email.trim(), password }));
    if (loginUser.fulfilled.match(result)) {
      dispatch(fetchCart());
      toast.success(`Welcome back, ${result.payload.user.name}!`);
      if (from) {
        navigate(from, { replace: true });
      } else if (result.payload.user.role === "admin") {
        navigate("/admin", { replace: true });
      } else {
        navigate("/", { replace: true });
      }
    }
  };

  const displayError = formError || error;

  return (
    <div className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-5xl items-center justify-center px-4 py-10 sm:px-6 lg:px-8">
      <div className="grid w-full overflow-hidden rounded-3xl border border-[#e6e8ef] bg-white shadow-[var(--shadow-card-hover)] lg:grid-cols-12">
        {/* Editorial Side Panel (Desktop) */}
        <div className="relative hidden flex-col justify-between overflow-hidden bg-slate-900 p-10 text-white lg:col-span-5 lg:flex">
          <div className="bg-grid-dark pointer-events-none absolute inset-0" aria-hidden="true" />
          <div className="relative flex h-full flex-col justify-between">
          <Link to="/" className="inline-flex items-center gap-2.5 text-lg font-bold tracking-tight">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-500 text-white">
              <ShoppingBag className="h-5 w-5" aria-hidden="true" />
            </span>
            <span>ShopNexa</span>
          </Link>

          <div className="space-y-4">
            <h2 className="text-2xl leading-snug font-bold tracking-tight">
              Seamless shopping, verified at every step.
            </h2>
            <p className="text-sm leading-relaxed text-slate-300">
              Sign in to access your saved cart, apply promo codes, place Cash on Delivery orders,
              and track deliveries in real time.
            </p>
            <ul className="space-y-2.5 pt-2 text-xs text-slate-300">
              <li className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-indigo-400" aria-hidden="true" />
                Server-verified pricing &amp; live stock
              </li>
              <li className="flex items-center gap-2">
                <Truck className="h-4 w-4 text-indigo-400" aria-hidden="true" />
                Real-time courier &amp; tracking updates
              </li>
              <li className="flex items-center gap-2">
                <Banknote className="h-4 w-4 text-indigo-400" aria-hidden="true" />
                Cash on Delivery (COD) checkout
              </li>
            </ul>
          </div>

          <p className="text-xs text-slate-400">
            Secure JWT session · Role-protected access
          </p>
          </div>
        </div>

        {/* Form Panel */}
        <div className="p-6 sm:p-10 lg:col-span-7">
          <div className="mx-auto max-w-md">
            <div className="mb-7">
              <Link
                to="/"
                className="mb-4 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600 text-white lg:hidden"
                aria-label="ShopNexa home"
              >
                <ShoppingBag className="h-5 w-5" aria-hidden="true" />
              </Link>
              <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                Sign in to your account
              </h1>
              <p className="mt-1.5 text-sm text-slate-500">
                Enter your email and password to continue to ShopNexa.
              </p>
            </div>

            {displayError && (
              <div
                role="alert"
                className="mb-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700"
              >
                {displayError}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              <Input
                id="login-email"
                label="Email address"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
              />

              <Input
                id="login-password"
                label="Password"
                type="password"
                enablePasswordToggle
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
              />

              <div className="pt-2">
                <Button type="submit" loading={loading} className="w-full" size="lg">
                  <LogIn className="h-4 w-4" aria-hidden="true" />
                  <span>Sign In</span>
                </Button>
              </div>
            </form>

            <p className="mt-7 text-center text-sm text-slate-500">
              Don&apos;t have an account?{" "}
              <Link to="/register" className="font-semibold text-indigo-600 hover:text-indigo-700">
                Create one
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default LoginPage;
