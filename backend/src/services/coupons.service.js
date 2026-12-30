import {
  createCouponRepository,
  findCouponsRepository,
  findCouponByIdRepository,
  findCouponByCodeRepository,
  updateCouponRepository,
  updateCouponStatusRepository,
  countOrdersByCouponIdRepository,
  deleteCouponRepository,
} from "../repositories/coupons.repository.js";
import { AppError } from "../utils/appError.js";

const formatCoupon = (row) => {
  if (!row) return null;
  return {
    ...row,
    discount_value: Number(row.discount_value),
    minimum_order_amount: Number(row.minimum_order_amount),
    maximum_discount:
      row.maximum_discount === null ? null : Number(row.maximum_discount),
    used_count: Number(row.used_count),
    usage_limit: row.usage_limit === null ? null : Number(row.usage_limit),
  };
};

export const createCouponService = async (data) => {
  try {
    const existing = await findCouponByCodeRepository(data.code);
    if (existing) {
      throw new AppError(409, "Coupon code already exists");
    }

    const result = await createCouponRepository(data);
    const created = await findCouponByIdRepository(result.insertId);
    return formatCoupon(created);
  } catch (error) {
    if (error?.code === "ER_DUP_ENTRY") {
      throw new AppError(409, "Coupon code already exists");
    }
    if (error?.code === "ER_CHECK_CONSTRAINT_VIOLATED" || error?.errno === 3819) {
      throw new AppError(400, "Coupon violates validation constraints");
    }
    if (!(error instanceof AppError)) {
      console.error("Create Coupon Service Error:", error.message);
    }
    throw error;
  }
};

export const getAllCouponsService = async ({
  search = null,
  status = null,
  page = 1,
  limit = 20,
} = {}) => {
  try {
    const offset = (page - 1) * limit;
    const { items, total } = await findCouponsRepository({
      search,
      status,
      limit,
      offset,
    });

    return {
      coupons: items.map(formatCoupon),
      pagination: {
        page,
        limit,
        total,
        totalPages: total === 0 ? 0 : Math.ceil(total / limit),
      },
    };
  } catch (error) {
    if (!(error instanceof AppError)) {
      console.error("Get All Coupons Service Error:", error.message);
    }
    throw error;
  }
};

export const getCouponByIdService = async (id) => {
  try {
    const coupon = await findCouponByIdRepository(id);
    if (!coupon) {
      throw new AppError(404, "Coupon not found");
    }
    return formatCoupon(coupon);
  } catch (error) {
    if (!(error instanceof AppError)) {
      console.error("Get Coupon By ID Service Error:", error.message);
    }
    throw error;
  }
};

export const updateCouponService = async (id, fields) => {
  try {
    const existing = await findCouponByIdRepository(id);
    if (!existing) {
      throw new AppError(404, "Coupon not found");
    }

    if (fields.code !== undefined) {
      const dup = await findCouponByCodeRepository(fields.code, id);
      if (dup) {
        throw new AppError(409, "Coupon code already exists");
      }
    }

    // Validate merged business constraints
    const nextType = fields.discount_type ?? existing.discount_type;
    const nextValue = Number(fields.discount_value ?? existing.discount_value);
    if (nextType === "percentage" && nextValue > 100) {
      throw new AppError(400, "Validation failed", [
        "Percentage discount_value cannot exceed 100",
      ]);
    }

    const nextStartsAt = Object.prototype.hasOwnProperty.call(fields, "starts_at")
      ? fields.starts_at
      : existing.starts_at;
    const nextExpiresAt = Object.prototype.hasOwnProperty.call(fields, "expires_at")
      ? fields.expires_at
      : existing.expires_at;
    if (
      nextStartsAt &&
      nextExpiresAt &&
      new Date(nextExpiresAt).getTime() <= new Date(nextStartsAt).getTime()
    ) {
      throw new AppError(400, "Validation failed", [
        "expires_at must be after starts_at",
      ]);
    }

    const nextUsageLimit = Object.prototype.hasOwnProperty.call(fields, "usage_limit")
      ? fields.usage_limit
      : existing.usage_limit;
    if (
      nextUsageLimit !== null &&
      Number(nextUsageLimit) < Number(existing.used_count)
    ) {
      throw new AppError(
        409,
        `usage_limit cannot be lower than current used_count (${existing.used_count})`,
      );
    }

    const result = await updateCouponRepository(id, fields);
    const updated = await findCouponByIdRepository(id);
    return {
      coupon: formatCoupon(updated),
      changed: result.changedRows > 0,
    };
  } catch (error) {
    if (error?.code === "ER_DUP_ENTRY") {
      throw new AppError(409, "Coupon code already exists");
    }
    if (error?.code === "ER_CHECK_CONSTRAINT_VIOLATED" || error?.errno === 3819) {
      throw new AppError(400, "Coupon violates validation constraints");
    }
    if (!(error instanceof AppError)) {
      console.error("Update Coupon Service Error:", error.message);
    }
    throw error;
  }
};

export const updateCouponStatusService = async (id, status) => {
  try {
    const existing = await findCouponByIdRepository(id);
    if (!existing) {
      throw new AppError(404, "Coupon not found");
    }

    const result = await updateCouponStatusRepository(id, status);
    const updated = await findCouponByIdRepository(id);
    return {
      coupon: formatCoupon(updated),
      changed: result.changedRows > 0,
    };
  } catch (error) {
    if (!(error instanceof AppError)) {
      console.error("Update Coupon Status Service Error:", error.message);
    }
    throw error;
  }
};

export const deleteCouponService = async (id) => {
  try {
    const existing = await findCouponByIdRepository(id);
    if (!existing) {
      throw new AppError(404, "Coupon not found");
    }

    const orderCount = await countOrdersByCouponIdRepository(id);
    if (orderCount > 0 || Number(existing.used_count) > 0) {
      throw new AppError(
        409,
        "Cannot delete a coupon that has been used on orders; deactivate it instead",
      );
    }

    await deleteCouponRepository(id);
    return { deletedCouponId: Number(id) };
  } catch (error) {
    if (error?.code === "ER_ROW_IS_REFERENCED_2" || error?.errno === 1451) {
      throw new AppError(
        409,
        "Cannot delete a coupon that has been used on orders; deactivate it instead",
      );
    }
    if (!(error instanceof AppError)) {
      console.error("Delete Coupon Service Error:", error.message);
    }
    throw error;
  }
};
