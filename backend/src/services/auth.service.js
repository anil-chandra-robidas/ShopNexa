import {
  createCustomerRepository,
  findUserByEmailRepository,
  findUserForAuthByEmailRepository,
  findUserByIdRepository,
  findUserAuthByIdRepository,
  updateProfileRepository,
  updatePasswordAndBumpVersionRepository,
  revokeTokenRepository,
  isTokenRevokedRepository,
  deleteExpiredRevokedTokensRepository,
} from "../repositories/auth.repository.js";
import { hashPassword, verifyPassword } from "../utils/password.js";
import { signAccessToken, verifyAccessToken } from "../utils/jwt.js";
import { AppError } from "../utils/appError.js";

const GENERIC_LOGIN_ERROR = "Invalid email or password";

const sanitizeUser = (user) => {
  if (!user) {
    return null;
  }

  return {
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    status: user.status,
    role: user.role,
    created_at: user.created_at,
    updated_at: user.updated_at,
  };
};

export const registerService = async ({ name, email, phone, password }) => {
  try {
    const existing = await findUserByEmailRepository(email);
    if (existing) {
      throw new AppError(409, "An account with this email already exists");
    }

    const passwordHash = await hashPassword(password);
    const insertResult = await createCustomerRepository({
      name,
      email,
      phone,
      passwordHash,
    });

    const createdUser = await findUserByIdRepository(insertResult.insertId);
    return sanitizeUser(createdUser);
  } catch (error) {
    if (error?.code === "ER_DUP_ENTRY") {
      throw new AppError(409, "An account with this email already exists");
    }
    if (!(error instanceof AppError)) {
      console.error("Register Service Error:", error.message);
    }
    throw error;
  }
};

export const loginService = async ({ email, password }) => {
  try {
    const user = await findUserForAuthByEmailRepository(email);

    // Always run bcrypt compare to reduce email-enumeration timing differences.
    const isPasswordValid = await verifyPassword(
      password,
      user ? user.password_hash : null,
    );

    if (!user || !isPasswordValid) {
      throw new AppError(401, GENERIC_LOGIN_ERROR);
    }

    if (user.status !== "active") {
      throw new AppError(403, "Account is not active");
    }

    const { token, expiresIn } = signAccessToken({
      userId: user.id,
      tokenVersion: user.token_version,
    });

    return {
      token,
      tokenType: "Bearer",
      expiresIn,
      user: sanitizeUser(user),
    };
  } catch (error) {
    if (!(error instanceof AppError)) {
      console.error("Login Service Error:", error.message);
    }
    throw error;
  }
};

export const getCurrentUserService = async (userId) => {
  try {
    const user = await findUserByIdRepository(userId);
    if (!user) {
      throw new AppError(404, "User not found");
    }

    return sanitizeUser(user);
  } catch (error) {
    if (!(error instanceof AppError)) {
      console.error("Get Current User Service Error:", error.message);
    }
    throw error;
  }
};

export const updateProfileService = async (userId, fields) => {
  try {
    const existing = await findUserByIdRepository(userId);
    if (!existing) {
      throw new AppError(404, "User not found");
    }

    const result = await updateProfileRepository(userId, fields);
    const updated = await findUserByIdRepository(userId);

    return {
      user: sanitizeUser(updated),
      changed: result.changedRows > 0,
    };
  } catch (error) {
    if (!(error instanceof AppError)) {
      console.error("Update Profile Service Error:", error.message);
    }
    throw error;
  }
};

export const changePasswordService = async (
  userId,
  { currentPassword, newPassword },
) => {
  try {
    const user = await findUserAuthByIdRepository(userId);
    if (!user) {
      throw new AppError(404, "User not found");
    }

    const isOldValid = await verifyPassword(currentPassword, user.password_hash);
    if (!isOldValid) {
      throw new AppError(400, "Current password is incorrect");
    }

    const newPasswordHash = await hashPassword(newPassword);
    await updatePasswordAndBumpVersionRepository(userId, newPasswordHash);

    return {
      message: "Password changed successfully. Please log in again.",
    };
  } catch (error) {
    if (!(error instanceof AppError)) {
      console.error("Change Password Service Error:", error.message);
    }
    throw error;
  }
};

export const logoutService = async ({ jti, userId, tokenExpiresAt }) => {
  try {
    await revokeTokenRepository({
      jti,
      customerId: userId,
      expiresAt: tokenExpiresAt,
    });

    // Opportunistic cleanup of expired revocation entries (non-blocking failure).
    deleteExpiredRevokedTokensRepository().catch(() => {});

    return {
      message: "Logged out successfully!",
    };
  } catch (error) {
    if (!(error instanceof AppError)) {
      console.error("Logout Service Error:", error.message);
    }
    throw error;
  }
};

export const verifyTokenForMiddleware = async (token) => {
  const claims = verifyAccessToken(token);

  const isRevoked = await isTokenRevokedRepository(claims.jti);
  if (isRevoked) {
    return null;
  }

  const user = await findUserByIdRepository(claims.userId);
  if (!user) {
    return null;
  }

  if (user.status !== "active") {
    return null;
  }

  if (Number(user.token_version) !== Number(claims.tokenVersion)) {
    return null;
  }

  return {
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    status: user.status,
    role: user.role,
    jti: claims.jti,
    tokenExpiresAt: claims.expiresAt,
  };
};
