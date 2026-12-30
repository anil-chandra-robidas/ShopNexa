import React, { forwardRef, useId, useState } from "react";
import { Eye, EyeOff } from "lucide-react";

export const Input = forwardRef(
  (
    {
      id,
      label,
      hideLabel = false,
      type = "text",
      error = "",
      hint = "",
      required = false,
      icon: Icon = null,
      rightSlot = null,
      enablePasswordToggle = false,
      className = "",
      wrapperClassName = "",
      ...props
    },
    ref,
  ) => {
    const autoId = useId();
    const inputId = id || autoId;
    const errorId = `${inputId}-error`;
    const hintId = `${inputId}-hint`;
    const [showPassword, setShowPassword] = useState(false);

    const isPassword = type === "password" && enablePasswordToggle;
    const effectiveType = isPassword ? (showPassword ? "text" : "password") : type;
    const describedBy = error ? errorId : hint ? hintId : undefined;

    return (
      <div className={wrapperClassName}>
        {label && (
          <label
            htmlFor={inputId}
            className={
              hideLabel
                ? "sr-only"
                : "mb-1.5 block text-sm font-medium text-slate-700"
            }
          >
            {label}
            {required && !hideLabel && (
              <span className="ml-0.5 text-rose-500" aria-hidden="true">
                *
              </span>
            )}
          </label>
        )}

        <div className="relative">
          {Icon && (
            <Icon
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
          )}

          <input
            ref={ref}
            id={inputId}
            type={effectiveType}
            required={required}
            aria-invalid={error ? "true" : undefined}
            aria-describedby={describedBy}
            className={`w-full rounded-[10px] border bg-white py-2.5 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:outline-none focus:ring-2 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-500 ${
              Icon ? "pl-9" : "pl-3.5"
            } ${isPassword || rightSlot ? "pr-10" : "pr-3.5"} ${
              error
                ? "border-rose-400 focus:border-rose-500 focus:ring-rose-500/20"
                : "border-[#d5d9e2] hover:border-slate-400 focus:border-indigo-500 focus:ring-indigo-500/20"
            } ${className}`}
            {...props}
          />

          {isPassword && (
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              aria-pressed={showPassword}
              className="absolute top-1/2 right-2 -translate-y-1/2 rounded-md p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
            >
              {showPassword ? (
                <EyeOff className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Eye className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          )}

          {!isPassword && rightSlot && (
            <div className="absolute top-1/2 right-2 -translate-y-1/2">{rightSlot}</div>
          )}
        </div>

        {error ? (
          <p id={errorId} role="alert" className="mt-1.5 text-xs font-medium text-rose-600">
            {error}
          </p>
        ) : (
          hint && (
            <p id={hintId} className="mt-1.5 text-xs text-slate-500">
              {hint}
            </p>
          )
        )}
      </div>
    );
  },
);

Input.displayName = "Input";

export default Input;
