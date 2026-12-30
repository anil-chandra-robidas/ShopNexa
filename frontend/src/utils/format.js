export const formatCurrency = (value) => {
  const amount = Number(value ?? 0);
  if (!Number.isFinite(amount)) return "৳0.00";
  return `৳${amount.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
};

export const formatDate = (value) => {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
};

export const formatDateTime = (value) => {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

export const toDateTimeLocalInput = (value) => {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const pad = (n) => String(n).padStart(2, "0");
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(
    date.getUTCDate(),
  )}T${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())}`;
};

export const fromDateTimeLocalToIso = (value) => {
  if (!value || !String(value).trim()) return null;
  const trimmed = String(value).trim();
  // Interpret input in UTC so admin coupon/shipment windows match backend UTC strictly.
  if (/(Z|[+-]\d{2}:\d{2})$/.test(trimmed)) return trimmed;
  return `${trimmed.length === 16 ? `${trimmed}:00` : trimmed}Z`;
};

export const extractErrorMessage = (error, fallback = "Something went wrong") => {
  const data = error?.response?.data;
  if (data) {
    if (Array.isArray(data.errors) && data.errors.length > 0) {
      return data.errors.join(". ");
    }
    if (typeof data.message === "string" && data.message.trim()) {
      return data.message;
    }
  }
  if (typeof error?.message === "string" && error.message.trim()) {
    return error.message;
  }
  return fallback;
};

export const extractErrorList = (error) => {
  const errors = error?.response?.data?.errors;
  return Array.isArray(errors) ? errors : [];
};

export const generateIdempotencyKey = () => {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `snx-${crypto.randomUUID()}`;
  }
  return `snx-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
};
