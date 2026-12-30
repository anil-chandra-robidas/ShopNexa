import express from "express";
import {
  createProduct,
  getAllProducts,
  getUnassignedProducts,
  getProductById,
  updateProduct,
  deleteProduct,
} from "../controllers/products.controller.js";
import { defaultAuth } from "../middleware/auth.middleware.js";

export const createProductRoutes = (auth = defaultAuth) => {
  const router = express.Router();

  // Admin route for inspecting unassigned products (must precede /:id)
  router.get(
    "/unassigned",
    auth.authenticate,
    auth.requireAdmin,
    getUnassignedProducts,
  );

  // Public / Customer listing (optional auth enables admin visibility of inactive/unassigned)
  router.get("/", auth.optionalAuthenticate, getAllProducts);
  router.get("/:id", auth.optionalAuthenticate, getProductById);

  // Admin-only product modification routes
  router.post("/", auth.authenticate, auth.requireAdmin, createProduct);
  router.put("/:id", auth.authenticate, auth.requireAdmin, updateProduct);
  router.delete("/:id", auth.authenticate, auth.requireAdmin, deleteProduct);

  return router;
};

export default createProductRoutes();
