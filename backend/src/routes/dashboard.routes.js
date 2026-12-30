import express from "express";
import { getDashboardSummary } from "../controllers/dashboard.controller.js";
import { defaultAuth } from "../middleware/auth.middleware.js";

export const createAdminDashboardRoutes = (auth = defaultAuth) => {
  const router = express.Router();

  router.use(auth.authenticate, auth.requireAdmin);
  router.get("/summary", getDashboardSummary);

  return router;
};

export default createAdminDashboardRoutes();
