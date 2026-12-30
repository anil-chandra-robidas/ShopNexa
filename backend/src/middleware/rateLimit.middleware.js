// Zero-dependency in-memory fixed-window rate limiter with Retry-After support.
// Suitable for single-instance deployments and local/integration testing.
// For multi-instance horizontal scaling in production, swap the Map store for Redis
// (e.g., INCR + PEXPIRE atomic Lua script) while preserving the same middleware API.

const parseEnvInt = (raw, fallback) => {
  const n = Number(raw);
  return Number.isSafeInteger(n) && n > 0 ? n : fallback;
};

export const createRateLimiter = ({
  windowMs = 60_000,
  max = 60,
  maxKeys = 10_000,
  keyPrefix = "rl",
  keyGenerator = (req) => req.ip || req.socket?.remoteAddress || "unknown",
  message = "Too many requests, please try again later.",
} = {}) => {
  const buckets = new Map();

  // Periodic cleanup of expired buckets (unref'd so it never keeps Node/tests alive).
  const cleanupTimer = setInterval(() => {
    const now = Date.now();
    for (const [key, entry] of buckets.entries()) {
      if (now >= entry.resetAt) {
        buckets.delete(key);
      }
    }
  }, Math.max(windowMs, 60_000));
  if (typeof cleanupTimer.unref === "function") {
    cleanupTimer.unref();
  }

  return (req, res, next) => {
    const now = Date.now();
    const key = `${keyPrefix}:${keyGenerator(req)}`;
    let entry = buckets.get(key);

    if (!entry || now >= entry.resetAt) {
      // Bound in-memory store size to prevent memory exhaustion under rotating-IP floods.
      if (!entry && buckets.size >= maxKeys) {
        for (const [existingKey, existingEntry] of buckets.entries()) {
          if (now >= existingEntry.resetAt) {
            buckets.delete(existingKey);
          }
        }
        if (buckets.size >= maxKeys) {
          const oldestKey = buckets.keys().next().value;
          if (oldestKey !== undefined) {
            buckets.delete(oldestKey);
          }
        }
      }
      entry = { count: 0, resetAt: now + windowMs };
      buckets.set(key, entry);
    }

    entry.count += 1;

    const remaining = Math.max(0, max - entry.count);
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((entry.resetAt - now) / 1000),
    );

    res.setHeader("X-RateLimit-Limit", String(max));
    res.setHeader("X-RateLimit-Remaining", String(remaining));
    res.setHeader(
      "X-RateLimit-Reset",
      String(Math.ceil(entry.resetAt / 1000)),
    );

    if (entry.count > max) {
      res.setHeader("Retry-After", String(retryAfterSeconds));
      return res.status(429).json({
        message,
      });
    }

    return next();
  };
};

export const createDefaultRateLimiters = (overrides = {}) => {
  const userOrIpKey = (req) =>
    req.user?.id ? `u:${req.user.id}` : `ip:${req.ip || "unknown"}`;

  return {
    login: createRateLimiter({
      keyPrefix: "auth:login",
      windowMs:
        overrides.login?.windowMs ??
        parseEnvInt(process.env.RATE_LIMIT_LOGIN_WINDOW_MS, 15 * 60 * 1000),
      max:
        overrides.login?.max ??
        parseEnvInt(process.env.RATE_LIMIT_LOGIN_MAX, 10),
      message: "Too many login attempts, please try again later.",
    }),
    register: createRateLimiter({
      keyPrefix: "auth:register",
      windowMs:
        overrides.register?.windowMs ??
        parseEnvInt(process.env.RATE_LIMIT_REGISTER_WINDOW_MS, 60 * 60 * 1000),
      max:
        overrides.register?.max ??
        parseEnvInt(process.env.RATE_LIMIT_REGISTER_MAX, 5),
      message: "Too many registration attempts, please try again later.",
    }),
    checkout: createRateLimiter({
      keyPrefix: "checkout",
      windowMs:
        overrides.checkout?.windowMs ??
        parseEnvInt(process.env.RATE_LIMIT_CHECKOUT_WINDOW_MS, 5 * 60 * 1000),
      max:
        overrides.checkout?.max ??
        parseEnvInt(process.env.RATE_LIMIT_CHECKOUT_MAX, 15),
      keyGenerator: userOrIpKey,
      message: "Too many checkout requests, please try again later.",
    }),
    coupons: createRateLimiter({
      keyPrefix: "admin:coupons",
      windowMs:
        overrides.coupons?.windowMs ??
        parseEnvInt(process.env.RATE_LIMIT_COUPONS_WINDOW_MS, 5 * 60 * 1000),
      max:
        overrides.coupons?.max ??
        parseEnvInt(process.env.RATE_LIMIT_COUPONS_MAX, 30),
      keyGenerator: userOrIpKey,
      message: "Too many coupon operations, please try again later.",
    }),
  };
};
