import { isPlainObject } from "../utils/appError.js";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const MAX_NAME_LENGTH = 150;
const MAX_EMAIL_LENGTH = 255;
const MAX_PHONE_LENGTH = 30;
const MIN_PASSWORD_LENGTH = 8;
const MAX_PASSWORD_LENGTH = 72; // bcrypt effective input limit

const PROTECTED_PROFILE_FIELDS = [
  "role",
  "status",
  "email",
  "password",
  "password_hash",
  "token_version",
  "id",
];

const validatePasswordStrength = (password, fieldLabel = "Password") => {
  const errors = [];

  if (typeof password !== "string" || password.length === 0) {
    return [`${fieldLabel} is required`];
  }

  if (password.length < MIN_PASSWORD_LENGTH) {
    errors.push(
      `${fieldLabel} must be at least ${MIN_PASSWORD_LENGTH} characters long`,
    );
  }
  if (Buffer.byteLength(password, "utf8") > MAX_PASSWORD_LENGTH) {
    errors.push(
      `${fieldLabel} must not exceed ${MAX_PASSWORD_LENGTH} bytes`,
    );
  }
  if (!/[a-z]/.test(password)) {
    errors.push(`${fieldLabel} must contain at least one lowercase letter`);
  }
  if (!/[A-Z]/.test(password)) {
    errors.push(`${fieldLabel} must contain at least one uppercase letter`);
  }
  if (!/\d/.test(password)) {
    errors.push(`${fieldLabel} must contain at least one number`);
  }
  if (!/[^a-zA-Z0-9\s]/.test(password)) {
    errors.push(`${fieldLabel} must contain at least one special character`);
  }

  return errors;
};

export const validateRegister = (body) => {
  if (!isPlainObject(body)) {
    return {
      isValid: false,
      errors: ["Request body must be a JSON object"],
    };
  }

  const errors = [];
  const data = {};

  // name (required)
  if (typeof body.name !== "string" || !body.name.trim()) {
    errors.push("Name is required");
  } else {
    const trimmed = body.name.trim();
    if (trimmed.length > MAX_NAME_LENGTH) {
      errors.push(`Name must not exceed ${MAX_NAME_LENGTH} characters`);
    } else {
      data.name = trimmed;
    }
  }

  // email (required)
  if (typeof body.email !== "string" || !body.email.trim()) {
    errors.push("Email is required");
  } else {
    const normalized = body.email.trim().toLowerCase();
    if (normalized.length > MAX_EMAIL_LENGTH || !EMAIL_REGEX.test(normalized)) {
      errors.push("A valid email address is required");
    } else {
      data.email = normalized;
    }
  }

  // phone (optional)
  if (body.phone === undefined || body.phone === null || body.phone === "") {
    data.phone = null;
  } else if (typeof body.phone !== "string") {
    errors.push("Phone must be a string or null");
  } else {
    const trimmed = body.phone.trim();
    if (trimmed.length > MAX_PHONE_LENGTH) {
      errors.push(`Phone must not exceed ${MAX_PHONE_LENGTH} characters`);
    } else {
      data.phone = trimmed.length > 0 ? trimmed : null;
    }
  }

  // password (required, strong)
  const passwordErrors = validatePasswordStrength(body.password, "Password");
  if (passwordErrors.length > 0) {
    errors.push(...passwordErrors);
  } else {
    data.password = body.password;
  }

  // Explicitly never copy client-supplied role, status, or token_version.
  return {
    isValid: errors.length === 0,
    errors,
    data,
  };
};

export const validateLogin = (body) => {
  if (!isPlainObject(body)) {
    return {
      isValid: false,
      errors: ["Request body must be a JSON object"],
    };
  }

  const errors = [];
  const data = {};

  if (typeof body.email !== "string" || !body.email.trim()) {
    errors.push("Email is required");
  } else {
    data.email = body.email.trim().toLowerCase();
  }

  if (typeof body.password !== "string" || body.password.length === 0) {
    errors.push("Password is required");
  } else if (Buffer.byteLength(body.password, "utf8") > 1024) {
    errors.push("Password exceeds maximum allowed length");
  } else {
    data.password = body.password;
  }

  return {
    isValid: errors.length === 0,
    errors,
    data,
  };
};

export const validateUpdateProfile = (body) => {
  if (!isPlainObject(body)) {
    return {
      isValid: false,
      forbidden: false,
      errors: ["Request body must be a JSON object"],
    };
  }

  const attemptedProtected = PROTECTED_PROFILE_FIELDS.filter((field) =>
    Object.prototype.hasOwnProperty.call(body, field),
  );
  if (attemptedProtected.length > 0) {
    return {
      isValid: false,
      forbidden: true,
      errors: [
        `Forbidden: cannot modify protected field(s): ${attemptedProtected.join(", ")}`,
      ],
    };
  }

  const errors = [];
  const data = {};

  if (Object.prototype.hasOwnProperty.call(body, "name")) {
    if (typeof body.name !== "string" || !body.name.trim()) {
      errors.push("Name must be a non-empty string");
    } else {
      const trimmed = body.name.trim();
      if (trimmed.length > MAX_NAME_LENGTH) {
        errors.push(`Name must not exceed ${MAX_NAME_LENGTH} characters`);
      } else {
        data.name = trimmed;
      }
    }
  }

  if (Object.prototype.hasOwnProperty.call(body, "phone")) {
    if (body.phone === null || body.phone === "") {
      data.phone = null;
    } else if (typeof body.phone !== "string") {
      errors.push("Phone must be a string or null");
    } else {
      const trimmed = body.phone.trim();
      if (trimmed.length > MAX_PHONE_LENGTH) {
        errors.push(`Phone must not exceed ${MAX_PHONE_LENGTH} characters`);
      } else {
        data.phone = trimmed.length > 0 ? trimmed : null;
      }
    }
  }

  if (errors.length === 0 && Object.keys(data).length === 0) {
    errors.push("At least one field (name, phone) is required to update");
  }

  return {
    isValid: errors.length === 0,
    forbidden: false,
    errors,
    data,
  };
};

export const validateChangePassword = (body) => {
  if (!isPlainObject(body)) {
    return {
      isValid: false,
      errors: ["Request body must be a JSON object"],
    };
  }

  const errors = [];

  if (
    typeof body.currentPassword !== "string" ||
    body.currentPassword.length === 0
  ) {
    errors.push("Current password is required");
  }

  const newPwdErrors = validatePasswordStrength(
    body.newPassword,
    "New password",
  );
  if (newPwdErrors.length > 0) {
    errors.push(...newPwdErrors);
  } else if (body.newPassword === body.currentPassword) {
    errors.push("New password must be different from current password");
  }

  return {
    isValid: errors.length === 0,
    errors,
    data: {
      currentPassword: body.currentPassword,
      newPassword: body.newPassword,
    },
  };
};
