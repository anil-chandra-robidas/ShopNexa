import React, { forwardRef, useId } from "react";
import { ChevronDown } from "lucide-react";

export const Select = forwardRef(
  (
    {
      id,
      label,
      hideLabel = false,
      error = "",
      hint = "",
      required = false,
      icon: Icon = null,
      children,
      className = "",
      wrapperClassName = "",
      ...props
    },
    ref,
  ) => {
    const autoId = useId();
    const selectId = id || autoId;
    const errorId = `${selectId}-error`;
    const hintId = `${selectId}-hint`;
    const describedBy = error ? errorId : hint ? hintId : undefined;

    return (
      <div className={wrapperClassName}>
        {label && (
          <label
            htmlFor={selectId}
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

          <select
            ref={ref}
            id={selectId}
            required={required}
            aria-invalid={error ? "true" : undefined}
            aria-describedby={describedBy}
            className={`w-full appearance-none rounded-[10px] border bg-white py-2.5 pr-9 text-sm text-slate-800 transition-colors focus:outline-none focus:ring-2 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-500 ${
              Icon ? "pl-9" : "pl-3.5"
            } ${
              error
                ? "border-rose-400 focus:border-rose-500 focus:ring-rose-500/20"
                : "border-[#d5d9e2] hover:border-slate-400 focus:border-indigo-500 focus:ring-indigo-500/20"
            } ${className}`}
            {...props}
          >
            {children}
          </select>

          <ChevronDown
            className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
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

Select.displayName = "Select";

export default Select;
