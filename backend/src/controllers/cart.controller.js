import {
  getCartService,
  addCartItemService,
  updateCartItemService,
  removeCartItemService,
  clearCartService,
} from "../services/cart.service.js";
import {
  validateCartItemId,
  validateAddCartItem,
  validateUpdateCartItem,
} from "../validators/cart.validator.js";
import { AppError } from "../utils/appError.js";

const handleCartError = (res, error, logLabel, fallbackMessage) => {
  if (error instanceof AppError) {
    const body = { message: error.message };
    if (error.errors) {
      body.errors = error.errors;
    }
    return res.status(error.statusCode).json(body);
  }

  console.error(`${logLabel}:`, error.message);
  return res.status(500).json({ message: fallbackMessage });
};

export const getCart = async (req, res) => {
  try {
    const cart = await getCartService(req.user.id);
    return res.status(200).json({
      message: "Cart fetched successfully!",
      data: cart,
    });
  } catch (error) {
    return handleCartError(res, error, "Get Cart Error", "Failed to fetch cart");
  }
};

export const addCartItem = async (req, res) => {
  try {
    const validation = validateAddCartItem(req.body);
    if (!validation.isValid) {
      return res.status(400).json({
        message: "Validation failed",
        errors: validation.errors,
      });
    }

    const cart = await addCartItemService(req.user.id, validation.data);
    return res.status(200).json({
      message: "Item added to cart successfully!",
      data: cart,
    });
  } catch (error) {
    return handleCartError(
      res,
      error,
      "Add Cart Item Error",
      "Failed to add item to cart",
    );
  }
};

export const updateCartItem = async (req, res) => {
  try {
    const idCheck = validateCartItemId(req.params.id);
    if (!idCheck.isValid) {
      return res.status(400).json({ message: idCheck.error });
    }

    const validation = validateUpdateCartItem(req.body);
    if (!validation.isValid) {
      return res.status(400).json({
        message: "Validation failed",
        errors: validation.errors,
      });
    }

    const cart = await updateCartItemService(
      req.user.id,
      idCheck.value,
      validation.data,
    );
    return res.status(200).json({
      message: "Cart item updated successfully!",
      data: cart,
    });
  } catch (error) {
    return handleCartError(
      res,
      error,
      "Update Cart Item Error",
      "Failed to update cart item",
    );
  }
};

export const removeCartItem = async (req, res) => {
  try {
    const idCheck = validateCartItemId(req.params.id);
    if (!idCheck.isValid) {
      return res.status(400).json({ message: idCheck.error });
    }

    const cart = await removeCartItemService(req.user.id, idCheck.value);
    return res.status(200).json({
      message: "Cart item removed successfully!",
      data: cart,
    });
  } catch (error) {
    return handleCartError(
      res,
      error,
      "Remove Cart Item Error",
      "Failed to remove cart item",
    );
  }
};

export const clearCart = async (req, res) => {
  try {
    const cart = await clearCartService(req.user.id);
    return res.status(200).json({
      message: "Cart cleared successfully!",
      data: cart,
    });
  } catch (error) {
    return handleCartError(
      res,
      error,
      "Clear Cart Error",
      "Failed to clear cart",
    );
  }
};
