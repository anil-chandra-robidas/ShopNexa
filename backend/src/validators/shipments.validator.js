import { isPlainObject, parsePositiveInt } from "../utils/appError.js";

export const VALID_SHIPPING_STATUSES = [
  "pending",
  "packed",
  "shipped",
  "in_transit",
  "out_for_delivery",
  "delivered",
  "failed",
  "returned",
  "cancelled",
];

const MAX_COURIER_LENGTH = 120;
const MAX_TRACKING_LENGTH = 120;
const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 100;

const ISO_DATE_REGEX =
  /^\d{4}-\d{2}-\d{2}([ T]\d{2}:\d{2}(:\d{2}(\.\d{1,6})?)?(Z|[+-]\d{2}:\d{2})?)?$/;

const parseOptionalDate = (value) => {
  if (value === null) return { valid: true, value: null };
  if (typeof value !== "string" || !value.trim()) {
    return { valid: false, value: null };
  }
  const trimmed = value.trim();
  if (!ISO_DATE_REGEX.test(trimmed)) {
    return { valid: false, value: null };
  }
  const date = new Date(trimmed);
  if (Number.isNaN(date.getTime())) {
    return { valid: false, value: null };
  }
  return { valid: true, value: date };
};

export const validateShipmentId = (id) => {
  const parsed = parsePositiveInt(id);
  if (parsed === null) {
    return { isValid: false, error: "Invalid shipment ID" };
  }
  return { isValid: true, value: parsed };
};

export const validateCreateShipment = (body) => {
  if (!isPlainObject(body)) {
    return { isValid: false, errors: ["Request body must be a JSON object"] };
  }

  const errors = [];
  const data = {};

  const orderId = parsePositiveInt(body.order_id);
  if (orderId === null) {
    errors.push("Valid order_id is required");
  } else {
    data.order_id = orderId;
  }

  if (body.courier_name === undefined || body.courier_name === null || body.courier_name === "") {
    data.courier_name = null;
  } else if (typeof body.courier_name !== "string") {
    errors.push("courier_name must be a string or null");
  } else {
    const trimmed = body.courier_name.trim();
    if (trimmed.length > MAX_COURIER_LENGTH) {
      errors.push(`courier_name must not exceed ${MAX_COURIER_LENGTH} characters`);
    } else {
      data.courier_name = trimmed.length > 0 ? trimmed : null;
    }
  }

  if (body.tracking_number === undefined || body.tracking_number === null || body.tracking_number === "") {
    data.tracking_number = null;
  } else if (typeof body.tracking_number !== "string") {
    errors.push("tracking_number must be a string or null");
  } else {
    const trimmed = body.tracking_number.trim();
    if (trimmed.length > MAX_TRACKING_LENGTH) {
      errors.push(`tracking_number must not exceed ${MAX_TRACKING_LENGTH} characters`);
    } else {
      data.tracking_number = trimmed.length > 0 ? trimmed : null;
    }
  }

  if (body.shipping_status === undefined) {
    data.shipping_status = "pending";
  } else if (
    typeof body.shipping_status !== "string" ||
    !["pending", "packed", "shipped"].includes(body.shipping_status)
  ) {
    errors.push("Initial shipping_status must be 'pending', 'packed', or 'shipped'");
  } else {
    data.shipping_status = body.shipping_status;
  }

  // Never trust client-supplied customer_id; derived from orders.customer_id.
  return { isValid: errors.length === 0, errors, data };
};

export const validateUpdateShipment = (body) => {
  if (!isPlainObject(body)) {
    return { isValid: false, errors: ["Request body must be a JSON object"] };
  }

  const errors = [];
  const data = {};

  if (Object.prototype.hasOwnProperty.call(body, "courier_name")) {
    if (body.courier_name === null || body.courier_name === "") {
      data.courier_name = null;
    } else if (typeof body.courier_name !== "string") {
      errors.push("courier_name must be a string or null");
    } else {
      const trimmed = body.courier_name.trim();
      if (trimmed.length > MAX_COURIER_LENGTH) {
        errors.push(`courier_name must not exceed ${MAX_COURIER_LENGTH} characters`);
      } else {
        data.courier_name = trimmed.length > 0 ? trimmed : null;
      }
    }
  }

  if (Object.prototype.hasOwnProperty.call(body, "tracking_number")) {
    if (body.tracking_number === null || body.tracking_number === "") {
      data.tracking_number = null;
    } else if (typeof body.tracking_number !== "string") {
      errors.push("tracking_number must be a string or null");
    } else {
      const trimmed = body.tracking_number.trim();
      if (trimmed.length > MAX_TRACKING_LENGTH) {
        errors.push(`tracking_number must not exceed ${MAX_TRACKING_LENGTH} characters`);
      } else {
        data.tracking_number = trimmed.length > 0 ? trimmed : null;
      }
    }
  }

  if (errors.length === 0 && Object.keys(data).length === 0) {
    errors.push("At least one field (courier_name, tracking_number) is required");
  }

  return { isValid: errors.length === 0, errors, data };
};

export const validateUpdateShipmentStatus = (body) => {
  if (!isPlainObject(body)) {
    return { isValid: false, errors: ["Request body must be a JSON object"] };
  }

  const errors = [];
  const data = {};

  if (
    typeof body.shipping_status !== "string" ||
    !VALID_SHIPPING_STATUSES.includes(body.shipping_status)
  ) {
    errors.push(
      `shipping_status must be one of: ${VALID_SHIPPING_STATUSES.join(", ")}`,
    );
  } else {
    data.shipping_status = body.shipping_status;
  }

  if (Object.prototype.hasOwnProperty.call(body, "shipped_at")) {
    const parsed = parseOptionalDate(body.shipped_at);
    if (!parsed.valid) {
      errors.push("shipped_at must be a valid date/time string or null");
    } else {
      data.shipped_at = parsed.value;
    }
  }

  if (Object.prototype.hasOwnProperty.call(body, "delivered_at")) {
    const parsed = parseOptionalDate(body.delivered_at);
    if (!parsed.valid) {
      errors.push("delivered_at must be a valid date/time string or null");
    } else {
      data.delivered_at = parsed.value;
    }
  }

  return { isValid: errors.length === 0, errors, data };
};

export const validateShipmentListQuery = (query = {}) => {
  const errors = [];
  const filters = {
    status: null,
    orderId: null,
    page: DEFAULT_PAGE,
    limit: DEFAULT_LIMIT,
  };

  if (query.status !== undefined && query.status !== "") {
    if (
      typeof query.status !== "string" ||
      !VALID_SHIPPING_STATUSES.includes(query.status)
    ) {
      errors.push(`status must be one of: ${VALID_SHIPPING_STATUSES.join(", ")}`);
    } else {
      filters.status = query.status;
    }
  }

  if (query.order_id !== undefined && query.order_id !== "") {
    const orderId = parsePositiveInt(query.order_id);
    if (orderId === null) {
      errors.push("order_id must be a positive integer");
    } else {
      filters.orderId = orderId;
    }
  }

  if (query.page !== undefined && query.page !== "") {
    const p = parsePositiveInt(query.page);
    if (p === null) errors.push("page must be a positive integer");
    else filters.page = p;
  }

  if (query.limit !== undefined && query.limit !== "") {
    const l = parsePositiveInt(query.limit);
    if (l === null || l > MAX_LIMIT) {
      errors.push(`limit must be an integer between 1 and ${MAX_LIMIT}`);
    } else {
      filters.limit = l;
    }
  }

  return { isValid: errors.length === 0, errors, filters };
};
