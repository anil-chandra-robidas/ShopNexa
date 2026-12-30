import React from "react";
import { Loader2 } from "lucide-react";

const VARIANTS = {
  primary:
    "bg-indigo-600 text-white hover:bg-indigo-700 active:bg-indigo-800 focus-visible:ring-indigo-500 shadow-[var(--shadow-button-primary)]",
  secondary:
    "bg-white text-slate-800 border border-[#d5d9e2] hover:border-slate-400 hover:bg-slate-50 active:bg-slate-100 focus-visible:ring-indigo-500 shadow-[var(--shadow-xs-soft)]",
  danger:
    "bg-rose-600 text-white hover:bg-rose-700 active:bg-rose-800 focus-visible:ring-rose-500 shadow-[var(--shadow-xs-soft)]",
  ghost:
    "bg-transparent text-slate-700 hover:bg-slate-100 active:bg-slate-200/70 focus-visible:ring-slate-400",
  outlinePrimary:
    "bg-indigo-50 text-indigo-700 border border-indigo-200 hover:bg-indigo-100 active:bg-indigo-200/70 focus-visible:ring-indigo-500",
  light:
    "bg-white text-slate-900 hover:bg-slate-100 active:bg-slate-200 focus-visible:ring-white shadow-[var(--shadow-card)]",
};

const SIZES = {
  sm: "px-3 py-1.5 text-xs gap-1.5",
  md: "px-4 py-2.5 text-sm gap-2",
  lg: "px-5 py-3 text-[15px] gap-2",
};

export const getButtonClasses = ({
  variant = "primary",
  size = "md",
  className = "",
} = {}) =>
  `inline-flex items-center justify-center rounded-[10px] font-medium transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:opacity-60 disabled:cursor-not-allowed ${
    VARIANTS[variant] || VARIANTS.primary
  } ${SIZES[size] || SIZES.md} ${className}`;

export const Button = ({
  children,
  variant = "primary",
  size = "md",
  loading = false,
  disabled = false,
  type = "button",
  className = "",
  ...props
}) => {
  const isDisabled = disabled || loading;
  return (
    <button
      type={type}
      disabled={isDisabled}
      className={getButtonClasses({ variant, size, className })}
      {...props}
    >
      {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
      {children}
    </button>
  );
};

export default Button;
