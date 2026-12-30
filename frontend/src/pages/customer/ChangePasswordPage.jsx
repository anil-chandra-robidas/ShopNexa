import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useDispatch } from "react-redux";
import { Lock, ShieldAlert, Check, Circle } from "lucide-react";
import { changePasswordApi } from "../../api/auth.api.js";
import { forceLogout } from "../../features/auth/authSlice.js";
import { resetCartState } from "../../features/cart/cartSlice.js";
import { useToast } from "../../hooks/useToast.js";
import { Input } from "../../components/common/Input.jsx";
import { Button } from "../../components/common/Button.jsx";
import { extractErrorMessage } from "../../utils/format.js";

const PASSWORD_RULES = [
  { key: "len", label: "8+ characters", test: (p) => p.length >= 8 },
  { key: "lower", label: "Lowercase letter", test: (p) => /[a-z]/.test(p) },
  { key: "upper", label: "Uppercase letter", test: (p) => /[A-Z]/.test(p) },
  { key: "num", label: "Number", test: (p) => /\d/.test(p) },
  { key: "sym", label: "Special character", test: (p) => /[^a-zA-Z0-9\s]/.test(p) },
];

export const ChangePasswordPage = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const toast = useToast();

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (!currentPassword || !newPassword) {
      setError("Please complete all required fields.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("New passwords do not match.");
      return;
    }
    if (newPassword === currentPassword) {
      setError("New password must be different from your current password.");
      return;
    }

    setLoading(true);
    try {
      await changePasswordApi({ currentPassword, newPassword });
      dispatch(forceLogout());
      dispatch(resetCartState());
      toast.success("Password changed. Please sign in with your new password.");
      navigate("/login", { replace: true });
    } catch (err) {
      setError(extractErrorMessage(err, "Failed to change password"));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="rounded-2xl border border-[#e6e8ef] bg-white p-6 shadow-[var(--shadow-card)] sm:p-7">
      <div className="border-b border-slate-100 pb-4">
        <h2 className="text-lg font-semibold text-slate-900">Change Password</h2>
        <p className="mt-1 text-sm text-slate-500">
          Keep your ShopNexa account secure with a strong, unique password.
        </p>
      </div>

      <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-amber-200/80 bg-amber-50/70 p-3.5 text-xs text-amber-800">
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
        <p>
          For security, changing your password immediately invalidates all active sessions and
          requires signing in again.
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="mt-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
        >
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-6 max-w-lg space-y-4">
        <Input
          id="cur-pwd"
          label="Current Password"
          type="password"
          enablePasswordToggle
          required
          autoComplete="current-password"
          value={currentPassword}
          onChange={(e) => setCurrentPassword(e.target.value)}
        />

        <div>
          <Input
            id="new-pwd"
            label="New Password"
            type="password"
            enablePasswordToggle
            required
            autoComplete="new-password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="Min 8 chars, upper, lower, number, symbol"
            hint={!newPassword ? "Use at least 8 characters with uppercase, lowercase, a number, and a symbol." : ""}
          />
          {newPassword && (
            <ul
              aria-label="Password requirements"
              className="mt-2.5 grid grid-cols-2 gap-1.5 text-[11px]"
            >
              {PASSWORD_RULES.map((rule) => {
                const met = rule.test(newPassword);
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
          )}
        </div>

        <Input
          id="confirm-new-pwd"
          label="Confirm New Password"
          type="password"
          enablePasswordToggle
          required
          autoComplete="new-password"
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          error={
            confirmPassword && newPassword !== confirmPassword
              ? "Passwords do not match"
              : ""
          }
        />

        <div className="pt-2">
          <Button type="submit" loading={loading}>
            <Lock className="h-4 w-4" aria-hidden="true" />
            <span>Update Password</span>
          </Button>
        </div>
      </form>
    </div>
  );
};

export default ChangePasswordPage;
