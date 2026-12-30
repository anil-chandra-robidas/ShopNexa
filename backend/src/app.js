import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import { createAuthMiddleware } from "./middleware/auth.middleware.js";
import { createDefaultRateLimiters } from "./middleware/rateLimit.middleware.js";
import { verifyTokenForMiddleware } from "./services/auth.service.js";
import { createAuthRoutes } from "./routes/auth.routes.js";
import { createProductRoutes } from "./routes/products.routes.js";
import { createCategoryRoutes } from "./routes/categories.routes.js";
import { createCartRoutes } from "./routes/cart.routes.js";
import { createCheckoutRoutes } from "./routes/checkout.routes.js";
import {
  createOrderRoutes,
  createAdminOrderRoutes,
} from "./routes/orders.routes.js";
import { createAdminCouponRoutes } from "./routes/coupons.routes.js";
import { createAdminShipmentRoutes } from "./routes/shipments.routes.js";
import { createAdminDashboardRoutes } from "./routes/dashboard.routes.js";
import pool from "./config/database.js";

const parseTrustProxy = (raw) => {
  if (raw === undefined || raw === null) return false;
  const trimmed = String(raw).trim();
  if (!trimmed || trimmed.toLowerCase() === "false" || trimmed === "0") {
    return false;
  }
  if (trimmed.toLowerCase() === "true") {
    return true;
  }
  if (/^\d+$/.test(trimmed)) {
    return Number(trimmed);
  }
  return trimmed;
};

export const createApp = ({
  verifyToken = verifyTokenForMiddleware,
  rateLimiters = undefined,
} = {}) => {
  const app = express();
  const auth = createAuthMiddleware(verifyToken);
  const limiters = rateLimiters ?? createDefaultRateLimiters();

  // Reverse-proxy & security hardening
  app.disable("x-powered-by");
  app.set("trust proxy", parseTrustProxy(process.env.TRUST_PROXY));

  app.use((req, res, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("X-Frame-Options", "DENY");
    res.setHeader("Referrer-Policy", "no-referrer");
    res.setHeader("X-DNS-Prefetch-Control", "off");
    next();
  });

  // Body parsing with explicit size limit
  app.use(express.json({ limit: "100kb" }));

  // Home Route
  app.get("/", (req, res) => {
    res.send("Welcome to ShopNexa Backend!");
  });

  app.get("/api/db-test", async (req, res) => {
    try {
      const [rows] = await pool.query("SELECT 1 AS result");

      res.status(200).json({
        message: "MySQL connected successfully!",
        data: rows,
      });
    } catch (error) {
      console.error("Database Error:", error.message);

      res.status(500).json({
        message: "Database connection failed",
      });
    }
  });

  // Feature Routes
  app.use("/api/auth", createAuthRoutes(auth, limiters));
  app.use("/api/categories", createCategoryRoutes(auth));
  app.use("/api/products", createProductRoutes(auth));
  app.use("/api/cart", createCartRoutes(auth));
  app.use("/api/checkout", createCheckoutRoutes(auth, limiters));
  app.use("/api/orders", createOrderRoutes(auth));
  app.use("/api/admin/orders", createAdminOrderRoutes(auth));
  app.use("/api/admin/coupons", createAdminCouponRoutes(auth, limiters.coupons));
  app.use("/api/admin/shipments", createAdminShipmentRoutes(auth));
  app.use("/api/admin/dashboard", createAdminDashboardRoutes(auth));

  // JSON 404 fallback
  app.use((req, res) => {
    res.status(404).json({
      message: "Route not found",
    });
  });

  // Global error handler (never expose stack traces or SQL internals)
  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    if (err?.type === "entity.parse.failed" || err instanceof SyntaxError) {
      return res.status(400).json({
        message: "Invalid JSON payload",
      });
    }
    if (err?.type === "entity.too.large" || err?.status === 413) {
      return res.status(413).json({
        message: "Request payload too large",
      });
    }

    console.error("Unhandled Server Error:", err?.message || err);
    return res.status(500).json({
      message: "Internal server error",
    });
  });

  return app;
};

const app = createApp();
const PORT = Number(process.env.PORT) || 5000;

const isDirectExecution =
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isDirectExecution) {
  app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

export default app;
