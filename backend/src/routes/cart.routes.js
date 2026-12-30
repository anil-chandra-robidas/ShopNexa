import express from "express";
import {
  getCart,
  addCartItem,
  updateCartItem,
  removeCartItem,
  clearCart,
} from "../controllers/cart.controller.js";
import { defaultAuth } from "../middleware/auth.middleware.js";

export const createCartRoutes = (auth = defaultAuth) => {
  const router = express.Router();

  // All cart routes require authenticated customer/user
  router.use(auth.authenticate);

  router.get("/", getCart);
  router.post("/items", addCartItem);
  router.put("/items/:id", updateCartItem);
  router.delete("/items/:id", removeCartItem);
  router.delete("/", clearCart);

  return router;
};

export default createCartRoutes();
