import React from "react";
import { STATUS_BADGE_MAP, formatStatusLabel } from "../../utils/status.js";

const STATUS_DOT_MAP = {
  active: "bg-emerald-500",
  inactive: "bg-slate-400",
  expired: "bg-amber-500",
  pending: "bg-amber-500",
  confirmed: "bg-blue-500",
  processing: "bg-indigo-500",
  shipped: "bg-sky-500",
  delivered: "bg-emerald-500",
  cancelled: "bg-rose-500",
  refunded: "bg-purple-500",
  unpaid: "bg-slate-400",
  paid: "bg-emerald-500",
  failed: "bg-rose-500",
  packed: "bg-indigo-500",
  in_transit: "bg-sky-500",
  out_for_delivery: "bg-cyan-500",
  returned: "bg-purple-500",
};

export const Badge = ({ status, dot = false, children, className = "" }) => {
  const key = String(status || "").toLowerCase();
  const style =
    STATUS_BADGE_MAP[key] || "bg-slate-100 text-slate-700 ring-slate-500/20";
  const dotColor = STATUS_DOT_MAP[key] || "bg-slate-400";

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${style} ${className}`}
    >
      {dot && <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${dotColor}`} aria-hidden="true" />}
      {children ?? formatStatusLabel(status)}
    </span>
  );
};

export default Badge;
