import express from "express";
import { checkout } from "../controllers/checkout.controller.js";
import { defaultAuth } from "../middleware/auth.middleware.js";

const noop = (req, res, next) => next();

export const createCheckoutRoutes = (auth = defaultAuth, limiters = {}) => {
  const router = express.Router();
  const checkoutLimiter = limiters.checkout || noop;

  router.post("/", auth.authenticate, checkoutLimiter, checkout);

  return router;
};

export default createCheckoutRoutes();
