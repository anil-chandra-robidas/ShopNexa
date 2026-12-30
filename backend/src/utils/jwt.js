import crypto from "crypto";
import jwt from "jsonwebtoken";
import "dotenv/config";
import { parsePositiveInt } from "./appError.js";

export const ALLOWED_JWT_ALGORITHMS = ["HS256"];
const MIN_SECRET_LENGTH = 32;

const getJwtConfig = () => {
  const secret = process.env.JWT_SECRET;
  const issuer = process.env.JWT_ISSUER;
  const audience = process.env.JWT_AUDIENCE;
  const expiresIn = process.env.JWT_EXPIRES_IN || "15m";

  if (!secret || secret.length < MIN_SECRET_LENGTH) {
    throw new Error(
      `JWT_SECRET must be configured and at least ${MIN_SECRET_LENGTH} characters long`,
    );
  }
  if (!issuer || !audience) {
    throw new Error("JWT_ISSUER and JWT_AUDIENCE must be configured");
  }

  return { secret, issuer, audience, expiresIn };
};

export const signAccessToken = (
  { userId, tokenVersion },
  { expiresIn: overrideExpiresIn } = {},
) => {
  const { secret, issuer, audience, expiresIn } = getJwtConfig();
  const jti = crypto.randomUUID();
  const effectiveExpiresIn = overrideExpiresIn || expiresIn;

  const token = jwt.sign(
    {
      sub: String(userId),
      tv: Number(tokenVersion),
    },
    secret,
    {
      algorithm: ALLOWED_JWT_ALGORITHMS[0],
      issuer,
      audience,
      jwtid: jti,
      expiresIn: effectiveExpiresIn,
    },
  );

  // Read exp from the token we just signed strictly to store revocation expiry on logout.
  const signedPayload = jwt.verify(token, secret, {
    algorithms: ALLOWED_JWT_ALGORITHMS,
    issuer,
    audience,
  });

  return {
    token,
    jti,
    expiresIn: effectiveExpiresIn,
    expiresAt: new Date(signedPayload.exp * 1000),
  };
};

export const verifyAccessToken = (token) => {
  const { secret, issuer, audience } = getJwtConfig();

  const payload = jwt.verify(token, secret, {
    algorithms: ALLOWED_JWT_ALGORITHMS,
    issuer,
    audience,
    clockTolerance: 0,
  });

  if (!payload || typeof payload !== "object") {
    throw new Error("Invalid token payload");
  }

  const userId = parsePositiveInt(payload.sub);
  const tokenVersion = parsePositiveInt(payload.tv);
  const jti = typeof payload.jti === "string" && payload.jti.trim() ? payload.jti.trim() : null;
  const exp = typeof payload.exp === "number" ? payload.exp : null;

  if (!userId || !tokenVersion || !jti || !exp) {
    throw new Error("Token missing required claims");
  }

  return {
    userId,
    tokenVersion,
    jti,
    expiresAt: new Date(exp * 1000),
  };
};
