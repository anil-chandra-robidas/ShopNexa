import {
  getCustomerOrdersService,
  getCustomerOrderByIdService,
  getAdminOrdersService,
  cancelCustomerOrderService,
  updateAdminOrderStatusService,
} from "../services/orders.service.js";
import {
  validateOrderId,
  validateOrderListQuery,
  validateUpdateOrderStatus,
} from "../validators/orders.validator.js";
import { AppError } from "../utils/appError.js";

const handleOrderError = (res, error, logLabel, fallbackMessage) => {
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

export const getCustomerOrders = async (req, res) => {
  try {
    const validation = validateOrderListQuery(req.query);
    if (!validation.isValid) {
      return res.status(400).json({
        message: "Validation failed",
        errors: validation.errors,
      });
    }

    const result = await getCustomerOrdersService(
      req.user.id,
      validation.filters,
    );

    return res.status(200).json({
      message: "Orders fetched successfully!",
      data: result.orders,
      pagination: result.pagination,
    });
  } catch (error) {
    return handleOrderError(
      res,
      error,
      "Get Customer Orders Error",
      "Failed to fetch orders",
    );
  }
};

export const getCustomerOrderById = async (req, res) => {
  try {
    const idCheck = validateOrderId(req.params.id);
    if (!idCheck.isValid) {
      return res.status(400).json({ message: idCheck.error });
    }

    const order = await getCustomerOrderByIdService(req.user.id, idCheck.value);
    return res.status(200).json({
      message: "Order fetched successfully!",
      data: order,
    });
  } catch (error) {
    return handleOrderError(
      res,
      error,
      "Get Customer Order Error",
      "Failed to fetch order",
    );
  }
};

export const cancelCustomerOrder = async (req, res) => {
  try {
    const idCheck = validateOrderId(req.params.id);
    if (!idCheck.isValid) {
      return res.status(400).json({ message: idCheck.error });
    }

    const order = await cancelCustomerOrderService(req.user.id, idCheck.value);
    return res.status(200).json({
      message: "Order cancelled successfully!",
      data: order,
    });
  } catch (error) {
    return handleOrderError(
      res,
      error,
      "Cancel Order Error",
      "Failed to cancel order",
    );
  }
};

export const getAdminOrders = async (req, res) => {
  try {
    const validation = validateOrderListQuery(req.query);
    if (!validation.isValid) {
      return res.status(400).json({
        message: "Validation failed",
        errors: validation.errors,
      });
    }

    const result = await getAdminOrdersService(validation.filters);
    return res.status(200).json({
      message: "Orders fetched successfully!",
      data: result.orders,
      pagination: result.pagination,
    });
  } catch (error) {
    return handleOrderError(
      res,
      error,
      "Get Admin Orders Error",
      "Failed to fetch orders",
    );
  }
};

export const updateAdminOrderStatus = async (req, res) => {
  try {
    const idCheck = validateOrderId(req.params.id);
    if (!idCheck.isValid) {
      return res.status(400).json({ message: idCheck.error });
    }

    const validation = validateUpdateOrderStatus(req.body);
    if (!validation.isValid) {
      return res.status(400).json({
        message: "Validation failed",
        errors: validation.errors,
      });
    }

    const order = await updateAdminOrderStatusService(
      idCheck.value,
      validation.data,
    );
    return res.status(200).json({
      message: "Order status updated successfully!",
      data: order,
    });
  } catch (error) {
    return handleOrderError(
      res,
      error,
      "Update Order Status Error",
      "Failed to update order status",
    );
  }
};
