import express from "express";
import {
  createCoupon,
  getAllCoupons,
  getCouponById,
  updateCoupon,
  updateCouponStatus,
  deleteCoupon,
} from "../controllers/coupons.controller.js";
import { defaultAuth } from "../middleware/auth.middleware.js";

const noop = (req, res, next) => next();

export const createAdminCouponRoutes = (
  auth = defaultAuth,
  couponLimiter = noop,
) => {
  const router = express.Router();

  router.use(auth.authenticate, auth.requireAdmin);

  router.get("/", getAllCoupons);
  router.get("/:id", getCouponById);
  router.post("/", couponLimiter, createCoupon);
  router.put("/:id", couponLimiter, updateCoupon);
  router.patch("/:id/status", couponLimiter, updateCouponStatus);
  router.delete("/:id", couponLimiter, deleteCoupon);

  return router;
};

export default createAdminCouponRoutes();
