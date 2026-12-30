import { isPlainObject, parsePositiveInt } from "../utils/appError.js";

export const validateCartItemId = (id) => {
  const parsed = parsePositiveInt(id);
  if (parsed === null) {
    return { isValid: false, error: "Invalid cart item ID" };
  }
  return { isValid: true, value: parsed };
};

export const validateAddCartItem = (body) => {
  if (!isPlainObject(body)) {
    return {
      isValid: false,
      errors: ["Request body must be a JSON object"],
    };
  }

  const errors = [];
  const data = {};

  const productId = parsePositiveInt(body.product_id);
  if (productId === null) {
    errors.push("Valid product_id is required");
  } else {
    data.product_id = productId;
  }

  const quantity =
    body.quantity === undefined ? 1 : parsePositiveInt(body.quantity);
  if (quantity === null) {
    errors.push("Quantity must be a positive integer");
  } else {
    data.quantity = quantity;
  }

  // Client-supplied price or subtotal fields are intentionally ignored.
  return {
    isValid: errors.length === 0,
    errors,
    data,
  };
};

export const validateUpdateCartItem = (body) => {
  if (!isPlainObject(body)) {
    return {
      isValid: false,
      errors: ["Request body must be a JSON object"],
    };
  }

  const quantity = parsePositiveInt(body.quantity);
  if (quantity === null) {
    return {
      isValid: false,
      errors: ["Quantity must be a positive integer"],
    };
  }

  return {
    isValid: true,
    errors: [],
    data: { quantity },
  };
};
