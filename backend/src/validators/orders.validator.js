import { isPlainObject, parsePositiveInt } from "../utils/appError.js";
import { SUPPORTED_PAYMENT_METHODS } from "../services/payments/payment.service.js";

export const ORDER_STATUSES = [
  "pending",
  "confirmed",
  "processing",
  "shipped",
  "delivered",
  "cancelled",
];

export const PAYMENT_STATUSES = ["pending", "paid", "failed", "refunded"];

const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 100;
const MAX_ADDRESS_LENGTH = 1000;
const MAX_NOTES_LENGTH = 1000;
const MAX_COUPON_CODE_LENGTH = 50;
const MAX_IDEMPOTENCY_KEY_LENGTH = 128;

export const validateOrderId = (id) => {
  const parsed = parsePositiveInt(id);
  if (parsed === null) {
    return { isValid: false, error: "Invalid order ID" };
  }
  return { isValid: true, value: parsed };
};

export const validateCheckout = (body, headers = {}) => {
  if (!isPlainObject(body)) {
    return {
      isValid: false,
      errors: ["Request body must be a JSON object"],
    };
  }

  const errors = [];
  const data = {};

  // shipping_address (required)
  if (
    typeof body.shipping_address !== "string" ||
    !body.shipping_address.trim()
  ) {
    errors.push("Shipping address is required");
  } else {
    const trimmed = body.shipping_address.trim();
    if (trimmed.length > MAX_ADDRESS_LENGTH) {
      errors.push(
        `Shipping address must not exceed ${MAX_ADDRESS_LENGTH} characters`,
      );
    } else {
      data.shipping_address = trimmed;
    }
  }

  // payment_method (optional, defaults to 'cod')
  if (body.payment_method === undefined || body.payment_method === null) {
    data.payment_method = "cod";
  } else if (typeof body.payment_method !== "string") {
    errors.push("Payment method must be a string");
  } else {
    const normalized = body.payment_method.trim().toLowerCase();
    if (!SUPPORTED_PAYMENT_METHODS.includes(normalized)) {
      errors.push(
        `Unsupported payment method. Supported: ${SUPPORTED_PAYMENT_METHODS.join(", ")}`,
      );
    } else {
      data.payment_method = normalized;
    }
  }

  // coupon_code (optional)
  if (
    body.coupon_code === undefined ||
    body.coupon_code === null ||
    body.coupon_code === ""
  ) {
    data.coupon_code = null;
  } else if (typeof body.coupon_code !== "string") {
    errors.push("Coupon code must be a string");
  } else {
    const normalized = body.coupon_code.trim().toUpperCase();
    if (normalized.length > MAX_COUPON_CODE_LENGTH) {
      errors.push(
        `Coupon code must not exceed ${MAX_COUPON_CODE_LENGTH} characters`,
      );
    } else {
      data.coupon_code = normalized.length > 0 ? normalized : null;
    }
  }

  // notes (optional)
  if (body.notes === undefined || body.notes === null || body.notes === "") {
    data.notes = null;
  } else if (typeof body.notes !== "string") {
    errors.push("Notes must be a string");
  } else {
    const trimmed = body.notes.trim();
    if (trimmed.length > MAX_NOTES_LENGTH) {
      errors.push(`Notes must not exceed ${MAX_NOTES_LENGTH} characters`);
    } else {
      data.notes = trimmed.length > 0 ? trimmed : null;
    }
  }

  // Idempotency-Key header (optional but recommended)
  const rawKey = headers["idempotency-key"];
  if (rawKey === undefined || rawKey === null || rawKey === "") {
    data.idempotency_key = null;
  } else if (typeof rawKey !== "string") {
    errors.push("Idempotency-Key header must be a string");
  } else {
    const trimmed = rawKey.trim();
    if (trimmed.length > MAX_IDEMPOTENCY_KEY_LENGTH) {
      errors.push(
        `Idempotency-Key must not exceed ${MAX_IDEMPOTENCY_KEY_LENGTH} characters`,
      );
    } else {
      data.idempotency_key = trimmed.length > 0 ? trimmed : null;
    }
  }

  // Never trust client-supplied subtotal, discount, shipping_cost, total_amount, or prices.
  return {
    isValid: errors.length === 0,
    errors,
    data,
  };
};

export const validateOrderListQuery = (query = {}) => {
  const errors = [];
  const filters = {
    orderStatus: null,
    page: DEFAULT_PAGE,
    limit: DEFAULT_LIMIT,
  };

  if (query.status !== undefined && query.status !== "") {
    if (
      typeof query.status !== "string" ||
      !ORDER_STATUSES.includes(query.status)
    ) {
      errors.push(`Status must be one of: ${ORDER_STATUSES.join(", ")}`);
    } else {
      filters.orderStatus = query.status;
    }
  }

  if (query.page !== undefined && query.page !== "") {
    const parsedPage = parsePositiveInt(query.page);
    if (parsedPage === null) {
      errors.push("Page must be a positive integer");
    } else {
      filters.page = parsedPage;
    }
  }

  if (query.limit !== undefined && query.limit !== "") {
    const parsedLimit = parsePositiveInt(query.limit);
    if (parsedLimit === null || parsedLimit > MAX_LIMIT) {
      errors.push(`Limit must be an integer between 1 and ${MAX_LIMIT}`);
    } else {
      filters.limit = parsedLimit;
    }
  }

  return {
    isValid: errors.length === 0,
    errors,
    filters,
  };
};

export const validateUpdateOrderStatus = (body) => {
  if (!isPlainObject(body)) {
    return {
      isValid: false,
      errors: ["Request body must be a JSON object"],
    };
  }

  const errors = [];
  const data = {};

  if (body.order_status !== undefined) {
    if (
      typeof body.order_status !== "string" ||
      !ORDER_STATUSES.includes(body.order_status)
    ) {
      errors.push(
        `order_status must be one of: ${ORDER_STATUSES.join(", ")}`,
      );
    } else {
      data.order_status = body.order_status;
    }
  }

  if (body.payment_status !== undefined) {
    if (
      typeof body.payment_status !== "string" ||
      !PAYMENT_STATUSES.includes(body.payment_status)
    ) {
      errors.push(
        `payment_status must be one of: ${PAYMENT_STATUSES.join(", ")}`,
      );
    } else {
      data.payment_status = body.payment_status;
    }
  }

  if (errors.length === 0 && Object.keys(data).length === 0) {
    errors.push(
      "At least one of order_status or payment_status is required",
    );
  }

  return {
    isValid: errors.length === 0,
    errors,
    data,
  };
};
