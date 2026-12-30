export const STATUS_BADGE_MAP = {
  // General / Category / Coupon
  active: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
  inactive: "bg-slate-100 text-slate-600 ring-slate-500/20",
  expired: "bg-amber-50 text-amber-700 ring-amber-600/20",

  // Order statuses
  pending: "bg-amber-50 text-amber-700 ring-amber-600/20",
  confirmed: "bg-blue-50 text-blue-700 ring-blue-600/20",
  processing: "bg-indigo-50 text-indigo-700 ring-indigo-600/20",
  shipped: "bg-sky-50 text-sky-700 ring-sky-600/20",
  delivered: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
  cancelled: "bg-rose-50 text-rose-700 ring-rose-600/20",
  refunded: "bg-purple-50 text-purple-700 ring-purple-600/20",

  // Payment statuses
  unpaid: "bg-slate-100 text-slate-600 ring-slate-500/20",
  paid: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
  failed: "bg-rose-50 text-rose-700 ring-rose-600/20",

  // Shipment statuses
  packed: "bg-indigo-50 text-indigo-700 ring-indigo-600/20",
  in_transit: "bg-sky-50 text-sky-700 ring-sky-600/20",
  out_for_delivery: "bg-cyan-50 text-cyan-700 ring-cyan-600/20",
  returned: "bg-purple-50 text-purple-700 ring-purple-600/20",
};

export const formatStatusLabel = (status) => {
  if (!status) return "Unknown";
  return String(status)
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
};

export const ORDER_TRANSITIONS = {
  pending: ["confirmed", "cancelled"],
  confirmed: ["processing", "cancelled"],
  processing: ["shipped", "cancelled"],
  shipped: ["delivered"],
  delivered: [],
  cancelled: [],
  refunded: [],
};

export const SHIPMENT_TRANSITIONS = {
  pending: ["packed", "shipped", "cancelled"],
  packed: ["shipped", "cancelled"],
  shipped: ["in_transit", "out_for_delivery", "delivered", "failed", "returned"],
  in_transit: ["out_for_delivery", "delivered", "failed", "returned"],
  out_for_delivery: ["delivered", "failed", "returned"],
  delivered: ["returned"],
  failed: ["packed", "shipped", "returned", "cancelled"],
  returned: [],
  cancelled: [],
};

export const PAYMENT_STATUS_OPTIONS = ["pending", "paid", "failed", "refunded"];
export const COUPON_STATUS_OPTIONS = ["active", "inactive", "expired"];
export const FREE_SHIPPING_ESTIMATE_THRESHOLD = 5000;
export const STANDARD_SHIPPING_ESTIMATE_COST = 60;
