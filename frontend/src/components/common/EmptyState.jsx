import React from "react";
import { PackageOpen } from "lucide-react";

export const EmptyState = ({
  icon: Icon = PackageOpen,
  title = "Nothing here yet",
  description = "",
  action = null,
}) => (
  <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300/90 bg-slate-50/40 px-6 py-14 text-center">
    <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-slate-500 shadow-[var(--shadow-xs-soft)] ring-1 ring-inset ring-slate-200/80">
      <Icon className="h-5 w-5" aria-hidden="true" />
    </div>
    <h3 className="text-base font-semibold text-slate-900">{title}</h3>
    {description && (
      <p className="mt-1.5 max-w-md text-sm leading-relaxed text-slate-500">{description}</p>
    )}
    {action && <div className="mt-5">{action}</div>}
  </div>
);

export default EmptyState;
