import express from "express";
import {
  register,
  login,
  getMe,
  updateProfile,
  changePassword,
  logout,
} from "../controllers/auth.controller.js";
import { defaultAuth } from "../middleware/auth.middleware.js";

const noop = (req, res, next) => next();

export const createAuthRoutes = (auth = defaultAuth, limiters = {}) => {
  const router = express.Router();
  const registerLimiter = limiters.register || noop;
  const loginLimiter = limiters.login || noop;

  // Public customer auth routes (no public admin registration endpoint)
  router.post("/register", registerLimiter, register);
  router.post("/login", loginLimiter, login);

  // Authenticated user routes
  router.get("/me", auth.authenticate, getMe);
  router.put("/profile", auth.authenticate, updateProfile);
  router.patch("/change-password", auth.authenticate, changePassword);
  router.post("/logout", auth.authenticate, logout);

  return router;
};

export default createAuthRoutes();
