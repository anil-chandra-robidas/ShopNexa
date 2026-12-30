import express from "express";
import {
  getCustomerOrders,
  getCustomerOrderById,
  cancelCustomerOrder,
  getAdminOrders,
  updateAdminOrderStatus,
} from "../controllers/orders.controller.js";
import { defaultAuth } from "../middleware/auth.middleware.js";

export const createOrderRoutes = (auth = defaultAuth) => {
  const router = express.Router();

  // Customer order routes (ownership strictly enforced in service/repository)
  router.use(auth.authenticate);

  router.get("/", getCustomerOrders);
  router.get("/:id", getCustomerOrderById);
  router.post("/:id/cancel", cancelCustomerOrder);

  return router;
};

export const createAdminOrderRoutes = (auth = defaultAuth) => {
  const router = express.Router();

  // Admin-only order management routes
  router.use(auth.authenticate, auth.requireAdmin);

  router.get("/", getAdminOrders);
  router.patch("/:id/status", updateAdminOrderStatus);

  return router;
};

export default createOrderRoutes();
