import {
  isPlainObject,
  parseNonNegativeInt,
  parsePositiveInt,
  parsePositiveNumber,
} from "../utils/appError.js";

export const VALID_COUPON_TYPES = ["percentage", "fixed"];
export const VALID_COUPON_STATUSES = ["active", "inactive", "expired"];

const MAX_CODE_LENGTH = 50;
const MAX_SEARCH_LENGTH = 50;
const MAX_DISCOUNT_VALUE = 99999999.99; // DECIMAL(10,2)
const MAX_MONEY_AMOUNT = 9999999999.99; // DECIMAL(12,2)
const MAX_USAGE_LIMIT = 4294967295; // INT UNSIGNED
const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 100;

const ISO_DATE_REGEX =
  /^\d{4}-\d{2}-\d{2}([ T]\d{2}:\d{2}(:\d{2}(\.\d{1,6})?)?(Z|[+-]\d{2}:\d{2})?)?$/;

const hasAtMostTwoDecimals = (num) =>
  Math.abs(Math.round(num * 100) - num * 100) < 1e-6;

const parseOptionalNonNegativeNumber = (value) => {
  if (typeof value === "number") {
    return Number.isFinite(value) && value >= 0 ? value : null;
  }
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value.trim());
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
  }
  return null;
};

const parseOptionalIsoDate = (value) => {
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

export const validateCouponId = (id) => {
  const parsed = parsePositiveInt(id);
  if (parsed === null) {
    return { isValid: false, error: "Invalid coupon ID" };
  }
  return { isValid: true, value: parsed };
};

export const validateCreateCoupon = (body) => {
  if (!isPlainObject(body)) {
    return { isValid: false, errors: ["Request body must be a JSON object"] };
  }

  const errors = [];
  const data = {};

  if (typeof body.code !== "string" || !body.code.trim()) {
    errors.push("Coupon code is required");
  } else {
    const normalized = body.code.trim().toUpperCase();
    if (normalized.length > MAX_CODE_LENGTH || !/^[A-Z0-9_-]+$/.test(normalized)) {
      errors.push(
        `Coupon code must be 1-${MAX_CODE_LENGTH} characters (letters, numbers, _, -)`,
      );
    } else {
      data.code = normalized;
    }
  }

  if (
    typeof body.discount_type !== "string" ||
    !VALID_COUPON_TYPES.includes(body.discount_type)
  ) {
    errors.push("discount_type must be 'percentage' or 'fixed'");
  } else {
    data.discount_type = body.discount_type;
  }

  const discountVal = parsePositiveNumber(body.discount_value);
  if (discountVal === null) {
    errors.push("discount_value must be a positive number");
  } else if (discountVal > MAX_DISCOUNT_VALUE || !hasAtMostTwoDecimals(discountVal)) {
    errors.push(
      `discount_value must not exceed ${MAX_DISCOUNT_VALUE} and have at most 2 decimal places`,
    );
  } else if (data.discount_type === "percentage" && discountVal > 100) {
    errors.push("Percentage discount_value cannot exceed 100");
  } else {
    data.discount_value = discountVal;
  }

  if (
    body.minimum_order_amount === undefined ||
    body.minimum_order_amount === null ||
    body.minimum_order_amount === ""
  ) {
    data.minimum_order_amount = 0;
  } else {
    const minOrder = parseOptionalNonNegativeNumber(body.minimum_order_amount);
    if (minOrder === null) {
      errors.push("minimum_order_amount must be a non-negative number");
    } else if (minOrder > MAX_MONEY_AMOUNT || !hasAtMostTwoDecimals(minOrder)) {
      errors.push(
        `minimum_order_amount must not exceed ${MAX_MONEY_AMOUNT} and have at most 2 decimal places`,
      );
    } else {
      data.minimum_order_amount = minOrder;
    }
  }

  if (
    body.maximum_discount === undefined ||
    body.maximum_discount === null ||
    body.maximum_discount === ""
  ) {
    data.maximum_discount = null;
  } else {
    const maxDisc = parseOptionalNonNegativeNumber(body.maximum_discount);
    if (maxDisc === null) {
      errors.push("maximum_discount must be a non-negative number or null");
    } else if (maxDisc > MAX_MONEY_AMOUNT || !hasAtMostTwoDecimals(maxDisc)) {
      errors.push(
        `maximum_discount must not exceed ${MAX_MONEY_AMOUNT} and have at most 2 decimal places`,
      );
    } else {
      data.maximum_discount = maxDisc;
    }
  }

  if (body.starts_at === undefined || body.starts_at === null || body.starts_at === "") {
    data.starts_at = null;
  } else {
    const parsed = parseOptionalIsoDate(body.starts_at);
    if (!parsed.valid) {
      errors.push("starts_at must be a valid date/time string or null");
    } else {
      data.starts_at = parsed.value;
    }
  }

  if (body.expires_at === undefined || body.expires_at === null || body.expires_at === "") {
    data.expires_at = null;
  } else {
    const parsed = parseOptionalIsoDate(body.expires_at);
    if (!parsed.valid) {
      errors.push("expires_at must be a valid date/time string or null");
    } else {
      data.expires_at = parsed.value;
    }
  }

  if (data.starts_at && data.expires_at && data.expires_at <= data.starts_at) {
    errors.push("expires_at must be after starts_at");
  }

  if (body.usage_limit === undefined || body.usage_limit === null || body.usage_limit === "") {
    data.usage_limit = null;
  } else {
    const parsedLimit = parsePositiveInt(body.usage_limit);
    if (parsedLimit === null || parsedLimit > MAX_USAGE_LIMIT) {
      errors.push(
        `usage_limit must be an integer between 1 and ${MAX_USAGE_LIMIT} or null`,
      );
    } else {
      data.usage_limit = parsedLimit;
    }
  }

  if (body.status === undefined) {
    data.status = "active";
  } else if (
    typeof body.status !== "string" ||
    !VALID_COUPON_STATUSES.includes(body.status)
  ) {
    errors.push(`status must be one of: ${VALID_COUPON_STATUSES.join(", ")}`);
  } else {
    data.status = body.status;
  }

  return { isValid: errors.length === 0, errors, data };
};

export const validateUpdateCoupon = (body) => {
  if (!isPlainObject(body)) {
    return { isValid: false, errors: ["Request body must be a JSON object"] };
  }

  const errors = [];
  const data = {};

  if (Object.prototype.hasOwnProperty.call(body, "code")) {
    if (typeof body.code !== "string" || !body.code.trim()) {
      errors.push("Coupon code must be a non-empty string");
    } else {
      const normalized = body.code.trim().toUpperCase();
      if (normalized.length > MAX_CODE_LENGTH || !/^[A-Z0-9_-]+$/.test(normalized)) {
        errors.push(
          `Coupon code must be 1-${MAX_CODE_LENGTH} characters (letters, numbers, _, -)`,
        );
      } else {
        data.code = normalized;
      }
    }
  }

  if (Object.prototype.hasOwnProperty.call(body, "discount_type")) {
    if (
      typeof body.discount_type !== "string" ||
      !VALID_COUPON_TYPES.includes(body.discount_type)
    ) {
      errors.push("discount_type must be 'percentage' or 'fixed'");
    } else {
      data.discount_type = body.discount_type;
    }
  }

  if (Object.prototype.hasOwnProperty.call(body, "discount_value")) {
    const val = parsePositiveNumber(body.discount_value);
    if (val === null) {
      errors.push("discount_value must be a positive number");
    } else if (val > MAX_DISCOUNT_VALUE || !hasAtMostTwoDecimals(val)) {
      errors.push(
        `discount_value must not exceed ${MAX_DISCOUNT_VALUE} and have at most 2 decimal places`,
      );
    } else {
      data.discount_value = val;
    }
  }

  if (Object.prototype.hasOwnProperty.call(body, "minimum_order_amount")) {
    const minOrder = parseOptionalNonNegativeNumber(body.minimum_order_amount);
    if (minOrder === null) {
      errors.push("minimum_order_amount must be a non-negative number");
    } else if (minOrder > MAX_MONEY_AMOUNT || !hasAtMostTwoDecimals(minOrder)) {
      errors.push(
        `minimum_order_amount must not exceed ${MAX_MONEY_AMOUNT} and have at most 2 decimal places`,
      );
    } else {
      data.minimum_order_amount = minOrder;
    }
  }

  if (Object.prototype.hasOwnProperty.call(body, "maximum_discount")) {
    if (body.maximum_discount === null || body.maximum_discount === "") {
      data.maximum_discount = null;
    } else {
      const maxDisc = parseOptionalNonNegativeNumber(body.maximum_discount);
      if (maxDisc === null) {
        errors.push("maximum_discount must be a non-negative number or null");
      } else if (maxDisc > MAX_MONEY_AMOUNT || !hasAtMostTwoDecimals(maxDisc)) {
        errors.push(
          `maximum_discount must not exceed ${MAX_MONEY_AMOUNT} and have at most 2 decimal places`,
        );
      } else {
        data.maximum_discount = maxDisc;
      }
    }
  }

  if (Object.prototype.hasOwnProperty.call(body, "starts_at")) {
    const parsed = parseOptionalIsoDate(body.starts_at);
    if (!parsed.valid) {
      errors.push("starts_at must be a valid date/time string or null");
    } else {
      data.starts_at = parsed.value;
    }
  }

  if (Object.prototype.hasOwnProperty.call(body, "expires_at")) {
    const parsed = parseOptionalIsoDate(body.expires_at);
    if (!parsed.valid) {
      errors.push("expires_at must be a valid date/time string or null");
    } else {
      data.expires_at = parsed.value;
    }
  }

  if (Object.prototype.hasOwnProperty.call(body, "usage_limit")) {
    if (body.usage_limit === null || body.usage_limit === "") {
      data.usage_limit = null;
    } else {
      const parsedLimit = parseNonNegativeInt(body.usage_limit);
      if (parsedLimit === null || parsedLimit === 0 || parsedLimit > MAX_USAGE_LIMIT) {
        errors.push(
          `usage_limit must be an integer between 1 and ${MAX_USAGE_LIMIT} or null`,
        );
      } else {
        data.usage_limit = parsedLimit;
      }
    }
  }

  if (Object.prototype.hasOwnProperty.call(body, "status")) {
    if (
      typeof body.status !== "string" ||
      !VALID_COUPON_STATUSES.includes(body.status)
    ) {
      errors.push(`status must be one of: ${VALID_COUPON_STATUSES.join(", ")}`);
    } else {
      data.status = body.status;
    }
  }

  if (errors.length === 0 && Object.keys(data).length === 0) {
    errors.push("At least one updatable coupon field is required");
  }

  return { isValid: errors.length === 0, errors, data };
};

export const validateCouponStatus = (body) => {
  if (!isPlainObject(body)) {
    return { isValid: false, errors: ["Request body must be a JSON object"] };
  }
  if (
    typeof body.status !== "string" ||
    !VALID_COUPON_STATUSES.includes(body.status)
  ) {
    return {
      isValid: false,
      errors: [`status must be one of: ${VALID_COUPON_STATUSES.join(", ")}`],
    };
  }
  return { isValid: true, errors: [], status: body.status };
};

export const validateCouponListQuery = (query = {}) => {
  const errors = [];
  const filters = {
    search: null,
    status: null,
    page: DEFAULT_PAGE,
    limit: DEFAULT_LIMIT,
  };

  if (query.search !== undefined && query.search !== "") {
    if (typeof query.search !== "string") {
      errors.push("search must be a string");
    } else {
      const trimmed = query.search.trim();
      if (trimmed.length > MAX_SEARCH_LENGTH) {
        errors.push(`search must not exceed ${MAX_SEARCH_LENGTH} characters`);
      } else if (trimmed.length > 0) {
        filters.search = trimmed;
      }
    }
  }

  if (query.status !== undefined && query.status !== "") {
    if (
      typeof query.status !== "string" ||
      !VALID_COUPON_STATUSES.includes(query.status)
    ) {
      errors.push(`status must be one of: ${VALID_COUPON_STATUSES.join(", ")}`);
    } else {
      filters.status = query.status;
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
