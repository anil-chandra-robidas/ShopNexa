import React from "react";

export const Card = ({ children, className = "", padding = "p-5 sm:p-6", ...props }) => (
  <div
    className={`rounded-2xl border border-[#e6e8ef] bg-white shadow-[var(--shadow-card)] ${padding} ${className}`}
    {...props}
  >
    {children}
  </div>
);

export const CardHeader = ({ title, subtitle = "", badge = null, action = null, className = "" }) => (
  <div className={`mb-4 flex flex-wrap items-center justify-between gap-3 ${className}`}>
    <div className="min-w-0">
      <div className="flex items-center gap-2.5">
        <h2 className="text-base font-semibold tracking-tight text-slate-900">{title}</h2>
        {badge}
      </div>
      {subtitle && <p className="mt-0.5 text-xs text-slate-500">{subtitle}</p>}
    </div>
    {action && <div className="shrink-0">{action}</div>}
  </div>
);

export default Card;
