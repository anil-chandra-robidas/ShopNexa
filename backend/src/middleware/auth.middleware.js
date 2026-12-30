// Fail-closed authentication & authorization middleware.
// No real JWT/session auth module exists in ShopNexa yet.
// By default, verifyToken is null, so protected routes reject requests with 401 Unauthorized.
// Do NOT trust client-supplied role headers, query params, or body fields.
// Pass a real verifyToken(token, req) function to createAuthMiddleware() (or createApp())
// once the Authentication module is implemented, or in automated tests.

const extractBearerToken = (req) => {
  const header = req.headers?.authorization;
  if (typeof header !== "string") {
    return null;
  }

  const parts = header.trim().split(/\s+/);
  if (parts.length !== 2 || parts[0].toLowerCase() !== "bearer" || !parts[1]) {
    return null;
  }

  return parts[1];
};

export const createAuthMiddleware = (verifyToken = null) => {
  const authenticate = async (req, res, next) => {
    try {
      const token = extractBearerToken(req);

      if (!token) {
        return res.status(401).json({
          message: "Authentication required",
        });
      }

      if (typeof verifyToken !== "function") {
        return res.status(401).json({
          message: "Authentication service is not configured",
        });
      }

      const user = await verifyToken(token, req);

      if (!user || typeof user !== "object" || !user.role) {
        return res.status(401).json({
          message: "Invalid or expired token",
        });
      }

      req.user = user;
      return next();
    } catch (error) {
      console.error("Authentication Error:", error.message);
      return res.status(401).json({
        message: "Invalid or expired token",
      });
    }
  };

  const optionalAuthenticate = async (req, res, next) => {
    const token = extractBearerToken(req);

    if (!token || typeof verifyToken !== "function") {
      return next();
    }

    try {
      const user = await verifyToken(token, req);
      if (user && typeof user === "object" && user.role) {
        req.user = user;
      }
    } catch {
      // Treat invalid optional tokens as unauthenticated public/customer access.
    }

    return next();
  };

  const authorizeRoles = (...allowedRoles) => (req, res, next) => {
    if (!req.user || !req.user.role) {
      return res.status(401).json({
        message: "Authentication required",
      });
    }

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        message: "Forbidden: insufficient permissions",
      });
    }

    return next();
  };

  return {
    authenticate,
    optionalAuthenticate,
    authorizeRoles,
    requireAdmin: authorizeRoles("admin"),
  };
};

// Default fail-closed middleware instance (rejects protected routes with 401 until auth is wired).
export const defaultAuth = createAuthMiddleware(null);
