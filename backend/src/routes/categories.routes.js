import express from "express";
import {
  createCategory,
  getAllCategories,
  getCategoryById,
  updateCategory,
  updateCategoryStatus,
  deleteCategory,
} from "../controllers/categories.controller.js";
import { defaultAuth } from "../middleware/auth.middleware.js";

export const createCategoryRoutes = (auth = defaultAuth) => {
  const router = express.Router();

  // Public / Customer read routes
  router.get("/", getAllCategories);
  router.get("/:id", getCategoryById);

  // Admin-only write routes
  router.post("/", auth.authenticate, auth.requireAdmin, createCategory);
  router.put("/:id", auth.authenticate, auth.requireAdmin, updateCategory);
  router.patch(
    "/:id/status",
    auth.authenticate,
    auth.requireAdmin,
    updateCategoryStatus,
  );
  router.delete("/:id", auth.authenticate, auth.requireAdmin, deleteCategory);

  return router;
};

export default createCategoryRoutes();
