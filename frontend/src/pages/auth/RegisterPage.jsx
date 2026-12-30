import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useDispatch } from "react-redux";
import { ShoppingBag, UserPlus, Check, Circle } from "lucide-react";
import { registerUser, clearAuthError } from "../../features/auth/authSlice.js";
import { useAuth } from "../../hooks/useAuth.js";
import { useToast } from "../../hooks/useToast.js";
import { Input } from "../../components/common/Input.jsx";
import { Button } from "../../components/common/Button.jsx";

const PASSWORD_RULES = [
  { key: "len", label: "8+ characters", test: (p) => p.length >= 8 },
  { key: "lower", label: "Lowercase letter", test: (p) => /[a-z]/.test(p) },
  { key: "upper", label: "Uppercase letter", test: (p) => /[A-Z]/.test(p) },
  { key: "num", label: "Number", test: (p) => /\d/.test(p) },
  { key: "sym", label: "Special character", test: (p) => /[^a-zA-Z0-9\s]/.test(p) },
];

export const RegisterPage = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const toast = useToast();
  const { loading, error } = useAuth();

  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
    password: "",
    confirmPassword: "",
  });
  const [formError, setFormError] = useState("");

  const handleChange = (e) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const validateClient = () => {
    if (!form.name.trim()) return "Full name is required.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(form.email.trim())) {
      return "Please enter a valid email address.";
    }
    if (form.password.length < 8) return "Password must be at least 8 characters long.";
    if (!/[a-z]/.test(form.password)) return "Password needs at least one lowercase letter.";
    if (!/[A-Z]/.test(form.password)) return "Password needs at least one uppercase letter.";
    if (!/\d/.test(form.password)) return "Password needs at least one number.";
    if (!/[^a-zA-Z0-9\s]/.test(form.password)) {
      return "Password needs at least one special character.";
    }
    if (form.password !== form.confirmPassword) return "Passwords do not match.";
    return "";
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError("");
    dispatch(clearAuthError());

    const err = validateClient();
    if (err) {
      setFormError(err);
      return;
    }

    const result = await dispatch(
      registerUser({
        name: form.name.trim(),
        email: form.email.trim(),
        phone: form.phone.trim() || null,
        password: form.password,
      }),
    );

    if (registerUser.fulfilled.match(result)) {
      toast.success("Account created! Please sign in.");
      navigate("/login", { replace: true });
    }
  };

  const displayError = formError || error;

  return (
    <div className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-5xl items-center justify-center px-4 py-10 sm:px-6 lg:px-8">
      <div className="grid w-full overflow-hidden rounded-3xl border border-[#e6e8ef] bg-white shadow-[var(--shadow-card-hover)] lg:grid-cols-12">
        {/* Editorial Side Panel */}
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
              Create your customer account in seconds.
            </h2>
            <p className="text-sm leading-relaxed text-slate-300">
              Keep your cart synced across visits, redeem promotional coupons, and track every
              shipment from dispatch to doorstep.
            </p>
          </div>

          <p className="text-xs text-slate-400">
            Free customer accounts · Instant access
          </p>
          </div>
        </div>

        {/* Form Panel */}
        <div className="p-6 sm:p-10 lg:col-span-7">
          <div className="mx-auto max-w-md">
            <div className="mb-6">
              <Link
                to="/"
                className="mb-4 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600 text-white lg:hidden"
                aria-label="ShopNexa home"
              >
                <ShoppingBag className="h-5 w-5" aria-hidden="true" />
              </Link>
              <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                Create your account
              </h1>
              <p className="mt-1 text-sm text-slate-500">
                Start shopping with fast checkout and order tracking.
              </p>
            </div>

            {displayError && (
              <div
                role="alert"
                className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700"
              >
                {displayError}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              <Input
                id="reg-name"
                name="name"
                label="Full name"
                type="text"
                required
                autoComplete="name"
                value={form.name}
                onChange={handleChange}
                placeholder="Jane Doe"
              />

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Input
                  id="reg-email"
                  name="email"
                  label="Email address"
                  type="email"
                  required
                  autoComplete="email"
                  value={form.email}
                  onChange={handleChange}
                  placeholder="you@example.com"
                />

                <Input
                  id="reg-phone"
                  name="phone"
                  label="Phone (optional)"
                  type="tel"
                  autoComplete="tel"
                  value={form.phone}
                  onChange={handleChange}
                  placeholder="+8801XXXXXXXXX"
                />
              </div>

              <div>
                <Input
                  id="reg-password"
                  name="password"
                  label="Password"
                  type="password"
                  enablePasswordToggle
                  required
                  autoComplete="new-password"
                  value={form.password}
                  onChange={handleChange}
                  placeholder="Create a strong password"
                />

                {form.password && (() => {
                  const passedCount = PASSWORD_RULES.filter((r) => r.test(form.password)).length;
                  const pct = Math.round((passedCount / PASSWORD_RULES.length) * 100);
                  const barColor =
                    passedCount <= 2
                      ? "bg-rose-500"
                      : passedCount <= 4
                        ? "bg-amber-500"
                        : "bg-emerald-500";
                  return (
                    <div className="mt-2.5 space-y-2">
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                          className={`h-full rounded-full transition-all duration-200 ${barColor}`}
                          style={{ width: `${pct}%` }}
                          aria-hidden="true"
                        />
                      </div>
                      <ul
                        aria-label="Password requirements"
                        className="grid grid-cols-2 gap-1.5 text-[11px]"
                      >
                        {PASSWORD_RULES.map((rule) => {
                          const met = rule.test(form.password);
                          return (
                            <li
                              key={rule.key}
                              className={`flex items-center gap-1.5 ${
                                met ? "font-medium text-emerald-700" : "text-slate-500"
                              }`}
                            >
                              {met ? (
                                <Check className="h-3 w-3 shrink-0" aria-hidden="true" />
                              ) : (
                                <Circle className="h-2.5 w-2.5 shrink-0" aria-hidden="true" />
                              )}
                              <span>{rule.label}</span>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  );
                })()}
              </div>

              <Input
                id="reg-confirm"
                name="confirmPassword"
                label="Confirm password"
                type="password"
                enablePasswordToggle
                required
                autoComplete="new-password"
                value={form.confirmPassword}
                onChange={handleChange}
                placeholder="Re-enter your password"
                error={
                  form.confirmPassword && form.password !== form.confirmPassword
                    ? "Passwords do not match"
                    : ""
                }
              />

              <div className="pt-2">
                <Button type="submit" loading={loading} className="w-full" size="lg">
                  <UserPlus className="h-4 w-4" aria-hidden="true" />
                  <span>Create Account</span>
                </Button>
              </div>
            </form>

            <p className="mt-6 text-center text-sm text-slate-500">
              Already have an account?{" "}
              <Link to="/login" className="font-semibold text-indigo-600 hover:text-indigo-700">
                Sign in
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default RegisterPage;
