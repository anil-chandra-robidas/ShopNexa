import {
  registerService,
  loginService,
  getCurrentUserService,
  updateProfileService,
  changePasswordService,
  logoutService,
} from "../services/auth.service.js";
import {
  validateRegister,
  validateLogin,
  validateUpdateProfile,
  validateChangePassword,
} from "../validators/auth.validator.js";
import { AppError } from "../utils/appError.js";

const handleAuthError = (res, error, logLabel, fallbackMessage) => {
  if (error instanceof AppError) {
    const body = { message: error.message };
    if (error.errors) {
      body.errors = error.errors;
    }
    return res.status(error.statusCode).json(body);
  }

  console.error(`${logLabel}:`, error.message);
  return res.status(500).json({
    message: fallbackMessage,
  });
};

export const register = async (req, res) => {
  try {
    const validation = validateRegister(req.body);
    if (!validation.isValid) {
      return res.status(400).json({
        message: "Validation failed",
        errors: validation.errors,
      });
    }

    const user = await registerService(validation.data);

    return res.status(201).json({
      message: "Account registered successfully!",
      data: user,
    });
  } catch (error) {
    return handleAuthError(
      res,
      error,
      "Register Error",
      "Failed to register account",
    );
  }
};

export const login = async (req, res) => {
  try {
    const validation = validateLogin(req.body);
    if (!validation.isValid) {
      return res.status(400).json({
        message: "Validation failed",
        errors: validation.errors,
      });
    }

    const result = await loginService(validation.data);

    return res.status(200).json({
      message: "Login successful!",
      data: result,
    });
  } catch (error) {
    return handleAuthError(
      res,
      error,
      "Login Error",
      "Failed to login",
    );
  }
};

export const getMe = async (req, res) => {
  try {
    const user = await getCurrentUserService(req.user.id);

    return res.status(200).json({
      message: "Profile fetched successfully!",
      data: user,
    });
  } catch (error) {
    return handleAuthError(
      res,
      error,
      "Get Profile Error",
      "Failed to fetch profile",
    );
  }
};

export const updateProfile = async (req, res) => {
  try {
    const validation = validateUpdateProfile(req.body);
    if (!validation.isValid) {
      return res.status(validation.forbidden ? 403 : 400).json({
        message: validation.forbidden
          ? validation.errors[0]
          : "Validation failed",
        errors: validation.errors,
      });
    }

    const result = await updateProfileService(req.user.id, validation.data);

    return res.status(200).json({
      message: result.changed
        ? "Profile updated successfully!"
        : "Profile already up to date",
      data: result.user,
      changed: result.changed,
    });
  } catch (error) {
    return handleAuthError(
      res,
      error,
      "Update Profile Error",
      "Failed to update profile",
    );
  }
};

export const changePassword = async (req, res) => {
  try {
    const validation = validateChangePassword(req.body);
    if (!validation.isValid) {
      return res.status(400).json({
        message: "Validation failed",
        errors: validation.errors,
      });
    }

    const result = await changePasswordService(req.user.id, validation.data);

    return res.status(200).json(result);
  } catch (error) {
    return handleAuthError(
      res,
      error,
      "Change Password Error",
      "Failed to change password",
    );
  }
};

export const logout = async (req, res) => {
  try {
    const result = await logoutService({
      jti: req.user.jti,
      userId: req.user.id,
      tokenExpiresAt: req.user.tokenExpiresAt,
    });

    return res.status(200).json(result);
  } catch (error) {
    return handleAuthError(
      res,
      error,
      "Logout Error",
      "Failed to logout",
    );
  }
};
