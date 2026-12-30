import express from "express";
import {
  createShipment,
  getAllShipments,
  getShipmentById,
  updateShipment,
  updateShipmentStatus,
} from "../controllers/shipments.controller.js";
import { defaultAuth } from "../middleware/auth.middleware.js";

export const createAdminShipmentRoutes = (auth = defaultAuth) => {
  const router = express.Router();

  router.use(auth.authenticate, auth.requireAdmin);

  router.post("/", createShipment);
  router.get("/", getAllShipments);
  router.get("/:id", getShipmentById);
  router.put("/:id", updateShipment);
  router.patch("/:id/status", updateShipmentStatus);

  return router;
};

export default createAdminShipmentRoutes();
