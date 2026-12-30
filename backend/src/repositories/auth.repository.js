import pool from "../config/database.js";

const SAFE_USER_COLUMNS =
  "id, name, email, phone, status, role, token_version, created_at, updated_at";

const AUTH_USER_COLUMNS =
  "id, name, email, phone, password_hash, status, role, token_version, created_at, updated_at";

export const createCustomerRepository = async ({
  name,
  email,
  phone = null,
  passwordHash,
}) => {
  try {
    // Role and status are intentionally hardcoded in SQL to prevent privilege escalation.
    const [result] = await pool.query(
      "INSERT INTO customers (name, email, phone, password_hash, status, role) VALUES (?, ?, ?, ?, 'active', 'customer')",
      [name, email, phone, passwordHash],
    );

    return result;
  } catch (error) {
    console.error("Create Customer Repository Error:", error.message);
    throw error;
  }
};

export const findUserByEmailRepository = async (email) => {
  try {
    const [rows] = await pool.query(
      `SELECT ${SAFE_USER_COLUMNS} FROM customers WHERE email = ? LIMIT 1`,
      [email],
    );

    return rows[0] || null;
  } catch (error) {
    console.error("Find User By Email Repository Error:", error.message);
    throw error;
  }
};

export const findUserForAuthByEmailRepository = async (email) => {
  try {
    const [rows] = await pool.query(
      `SELECT ${AUTH_USER_COLUMNS} FROM customers WHERE email = ? LIMIT 1`,
      [email],
    );

    return rows[0] || null;
  } catch (error) {
    console.error("Find User For Auth By Email Repository Error:", error.message);
    throw error;
  }
};

export const findUserByIdRepository = async (id) => {
  try {
    const [rows] = await pool.query(
      `SELECT ${SAFE_USER_COLUMNS} FROM customers WHERE id = ? LIMIT 1`,
      [id],
    );

    return rows[0] || null;
  } catch (error) {
    console.error("Find User By ID Repository Error:", error.message);
    throw error;
  }
};

export const findUserAuthByIdRepository = async (id) => {
  try {
    const [rows] = await pool.query(
      `SELECT ${AUTH_USER_COLUMNS} FROM customers WHERE id = ? LIMIT 1`,
      [id],
    );

    return rows[0] || null;
  } catch (error) {
    console.error("Find User Auth By ID Repository Error:", error.message);
    throw error;
  }
};

export const updateProfileRepository = async (id, fields) => {
  try {
    const allowedColumns = ["name", "phone"];
    const setClauses = [];
    const params = [];

    for (const column of allowedColumns) {
      if (Object.prototype.hasOwnProperty.call(fields, column)) {
        setClauses.push(`${column} = ?`);
        params.push(fields[column]);
      }
    }

    if (setClauses.length === 0) {
      return { affectedRows: 0, changedRows: 0 };
    }

    const [result] = await pool.query(
      `UPDATE customers SET ${setClauses.join(", ")} WHERE id = ?`,
      [...params, id],
    );

    return {
      affectedRows: result.affectedRows,
      changedRows: result.changedRows,
    };
  } catch (error) {
    console.error("Update Profile Repository Error:", error.message);
    throw error;
  }
};

export const updatePasswordAndBumpVersionRepository = async (
  id,
  newPasswordHash,
) => {
  try {
    const [result] = await pool.query(
      "UPDATE customers SET password_hash = ?, token_version = token_version + 1 WHERE id = ?",
      [newPasswordHash, id],
    );

    return {
      affectedRows: result.affectedRows,
      changedRows: result.changedRows,
    };
  } catch (error) {
    console.error("Update Password Repository Error:", error.message);
    throw error;
  }
};

export const revokeTokenRepository = async ({ jti, customerId, expiresAt }) => {
  try {
    // Store UTC DATETIME string to stay timezone-consistent with UTC_TIMESTAMP() cleanup.
    const expiresAtUtc =
      expiresAt instanceof Date
        ? expiresAt.toISOString().slice(0, 19).replace("T", " ")
        : expiresAt;

    const [result] = await pool.query(
      "INSERT IGNORE INTO revoked_tokens (jti, customer_id, expires_at) VALUES (?, ?, ?)",
      [jti, customerId, expiresAtUtc],
    );

    return result;
  } catch (error) {
    console.error("Revoke Token Repository Error:", error.message);
    throw error;
  }
};

export const isTokenRevokedRepository = async (jti) => {
  try {
    const [rows] = await pool.query(
      "SELECT 1 AS revoked FROM revoked_tokens WHERE jti = ? LIMIT 1",
      [jti],
    );

    return rows.length > 0;
  } catch (error) {
    console.error("Check Revoked Token Repository Error:", error.message);
    throw error;
  }
};

export const deleteExpiredRevokedTokensRepository = async () => {
  try {
    const [result] = await pool.query(
      "DELETE FROM revoked_tokens WHERE expires_at <= UTC_TIMESTAMP()",
    );

    return result.affectedRows;
  } catch (error) {
    console.error("Cleanup Revoked Tokens Repository Error:", error.message);
    throw error;
  }
};
