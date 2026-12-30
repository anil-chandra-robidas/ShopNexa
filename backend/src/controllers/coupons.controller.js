import {
  createCouponService,
  getAllCouponsService,
  getCouponByIdService,
  updateCouponService,
  updateCouponStatusService,
  deleteCouponService,
} from "../services/coupons.service.js";
import {
  validateCouponId,
  validateCreateCoupon,
  validateUpdateCoupon,
  validateCouponStatus,
  validateCouponListQuery,
} from "../validators/coupons.validator.js";
import { AppError } from "../utils/appError.js";

const handleCouponError = (res, error, logLabel, fallbackMessage) => {
  if (error instanceof AppError) {
    const body = { message: error.message };
    if (error.errors) body.errors = error.errors;
    return res.status(error.statusCode).json(body);
  }
  console.error(`${logLabel}:`, error.message);
  return res.status(500).json({ message: fallbackMessage });
};

export const createCoupon = async (req, res) => {
  try {
    const validation = validateCreateCoupon(req.body);
    if (!validation.isValid) {
      return res.status(400).json({
        message: "Validation failed",
        errors: validation.errors,
      });
    }

    const coupon = await createCouponService(validation.data);
    return res.status(201).json({
      message: "Coupon created successfully!",
      couponId: coupon.id,
      data: coupon,
    });
  } catch (error) {
    return handleCouponError(res, error, "Create Coupon Error", "Failed to create coupon");
  }
};

export const getAllCoupons = async (req, res) => {
  try {
    const validation = validateCouponListQuery(req.query);
    if (!validation.isValid) {
      return res.status(400).json({
        message: "Validation failed",
        errors: validation.errors,
      });
    }

    const result = await getAllCouponsService(validation.filters);
    return res.status(200).json({
      message: "Coupons fetched successfully!",
      data: result.coupons,
      pagination: result.pagination,
    });
  } catch (error) {
    return handleCouponError(res, error, "Get Coupons Error", "Failed to fetch coupons");
  }
};

export const getCouponById = async (req, res) => {
  try {
    const idCheck = validateCouponId(req.params.id);
    if (!idCheck.isValid) {
      return res.status(400).json({ message: idCheck.error });
    }

    const coupon = await getCouponByIdService(idCheck.value);
    return res.status(200).json({
      message: "Coupon fetched successfully!",
      data: coupon,
    });
  } catch (error) {
    return handleCouponError(res, error, "Get Coupon Error", "Failed to fetch coupon");
  }
};

export const updateCoupon = async (req, res) => {
  try {
    const idCheck = validateCouponId(req.params.id);
    if (!idCheck.isValid) {
      return res.status(400).json({ message: idCheck.error });
    }

    const validation = validateUpdateCoupon(req.body);
    if (!validation.isValid) {
      return res.status(400).json({
        message: "Validation failed",
        errors: validation.errors,
      });
    }

    const result = await updateCouponService(idCheck.value, validation.data);
    return res.status(200).json({
      message: result.changed
        ? "Coupon updated successfully!"
        : "Coupon already up to date",
      data: result.coupon,
      changed: result.changed,
    });
  } catch (error) {
    return handleCouponError(res, error, "Update Coupon Error", "Failed to update coupon");
  }
};

export const updateCouponStatus = async (req, res) => {
  try {
    const idCheck = validateCouponId(req.params.id);
    if (!idCheck.isValid) {
      return res.status(400).json({ message: idCheck.error });
    }

    const validation = validateCouponStatus(req.body);
    if (!validation.isValid) {
      return res.status(400).json({
        message: "Validation failed",
        errors: validation.errors,
      });
    }

    const result = await updateCouponStatusService(
      idCheck.value,
      validation.status,
    );
    return res.status(200).json({
      message: result.changed
        ? "Coupon status updated successfully!"
        : "Coupon status already up to date",
      data: result.coupon,
      changed: result.changed,
    });
  } catch (error) {
    return handleCouponError(
      res,
      error,
      "Update Coupon Status Error",
      "Failed to update coupon status",
    );
  }
};

export const deleteCoupon = async (req, res) => {
  try {
    const idCheck = validateCouponId(req.params.id);
    if (!idCheck.isValid) {
      return res.status(400).json({ message: idCheck.error });
    }

    const result = await deleteCouponService(idCheck.value);
    return res.status(200).json({
      message: "Coupon deleted successfully!",
      deletedCouponId: result.deletedCouponId,
    });
  } catch (error) {
    return handleCouponError(res, error, "Delete Coupon Error", "Failed to delete coupon");
  }
};
