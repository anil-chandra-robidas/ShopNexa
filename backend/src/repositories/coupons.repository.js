import pool from "../config/database.js";
import { escapeLikePattern } from "../utils/slug.js";

const getRunner = (conn) => conn || pool;

const COUPON_COLUMNS = `
  id,
  code,
  discount_type,
  discount_value,
  minimum_order_amount,
  maximum_discount,
  starts_at,
  expires_at,
  usage_limit,
  used_count,
  status,
  created_at,
  updated_at
`;

const toUtcSqlDateTime = (value) => {
  if (value === null || value === undefined) {
    return null;
  }
  const date = value instanceof Date ? value : new Date(value);
  return date.toISOString().slice(0, 19).replace("T", " ");
};

export const findCouponByCodeForUpdateRepository = async (code, conn) => {
  try {
    const [rows] = await getRunner(conn).query(
      `SELECT ${COUPON_COLUMNS}, UTC_TIMESTAMP() AS db_now
       FROM coupons
       WHERE code = ?
       LIMIT 1 FOR UPDATE`,
      [code],
    );

    return rows[0] || null;
  } catch (error) {
    console.error("Find Coupon For Update Repository Error:", error.message);
    throw error;
  }
};

export const incrementCouponUsageAtomicRepository = async (couponId, conn) => {
  try {
    const [result] = await getRunner(conn).query(
      `UPDATE coupons
       SET used_count = used_count + 1
       WHERE id = ?
         AND status = 'active'
         AND (usage_limit IS NULL OR used_count < usage_limit)`,
      [couponId],
    );

    return result;
  } catch (error) {
    console.error("Increment Coupon Usage Repository Error:", error.message);
    throw error;
  }
};

export const createCouponRepository = async (data) => {
  try {
    const [result] = await pool.query(
      `INSERT INTO coupons (
         code,
         discount_type,
         discount_value,
         minimum_order_amount,
         maximum_discount,
         starts_at,
         expires_at,
         usage_limit,
         status
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        data.code,
        data.discount_type,
        data.discount_value,
        data.minimum_order_amount,
        data.maximum_discount,
        toUtcSqlDateTime(data.starts_at),
        toUtcSqlDateTime(data.expires_at),
        data.usage_limit,
        data.status,
      ],
    );

    return result;
  } catch (error) {
    console.error("Create Coupon Repository Error:", error.message);
    throw error;
  }
};

export const findCouponsRepository = async ({
  search = null,
  status = null,
  limit = 20,
  offset = 0,
} = {}) => {
  try {
    const conditions = [];
    const params = [];

    if (search) {
      const pattern = `%${escapeLikePattern(search)}%`;
      conditions.push("code LIKE ? ESCAPE '\\\\'");
      params.push(pattern);
    }

    if (status) {
      conditions.push("status = ?");
      params.push(status);
    }

    const whereClause =
      conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

    const [[countRow]] = await pool.query(
      `SELECT COUNT(*) AS total FROM coupons ${whereClause}`,
      params,
    );

    const [rows] = await pool.query(
      `SELECT ${COUPON_COLUMNS}
       FROM coupons
       ${whereClause}
       ORDER BY id DESC
       LIMIT ? OFFSET ?`,
      [...params, limit, offset],
    );

    return {
      items: rows,
      total: Number(countRow.total),
    };
  } catch (error) {
    console.error("Find Coupons Repository Error:", error.message);
    throw error;
  }
};

export const findCouponByIdRepository = async (id, conn = null) => {
  try {
    const [rows] = await getRunner(conn).query(
      `SELECT ${COUPON_COLUMNS} FROM coupons WHERE id = ? LIMIT 1`,
      [id],
    );

    return rows[0] || null;
  } catch (error) {
    console.error("Find Coupon By ID Repository Error:", error.message);
    throw error;
  }
};

export const findCouponByCodeRepository = async (code, excludeId = null) => {
  try {
    let sql = `SELECT ${COUPON_COLUMNS} FROM coupons WHERE code = ?`;
    const params = [code];

    if (excludeId !== null) {
      sql += " AND id <> ?";
      params.push(excludeId);
    }

    sql += " LIMIT 1";
    const [rows] = await pool.query(sql, params);
    return rows[0] || null;
  } catch (error) {
    console.error("Find Coupon By Code Repository Error:", error.message);
    throw error;
  }
};

export const updateCouponRepository = async (id, fields) => {
  try {
    const allowedColumns = [
      "code",
      "discount_type",
      "discount_value",
      "minimum_order_amount",
      "maximum_discount",
      "starts_at",
      "expires_at",
      "usage_limit",
      "status",
    ];
    const setClauses = [];
    const params = [];

    for (const column of allowedColumns) {
      if (Object.prototype.hasOwnProperty.call(fields, column)) {
        setClauses.push(`${column} = ?`);
        if (column === "starts_at" || column === "expires_at") {
          params.push(toUtcSqlDateTime(fields[column]));
        } else {
          params.push(fields[column]);
        }
      }
    }

    if (setClauses.length === 0) {
      return { affectedRows: 0, changedRows: 0 };
    }

    const [result] = await pool.query(
      `UPDATE coupons SET ${setClauses.join(", ")} WHERE id = ?`,
      [...params, id],
    );

    return {
      affectedRows: result.affectedRows,
      changedRows: result.changedRows,
    };
  } catch (error) {
    console.error("Update Coupon Repository Error:", error.message);
    throw error;
  }
};

export const updateCouponStatusRepository = async (id, status) => {
  try {
    const [result] = await pool.query(
      "UPDATE coupons SET status = ? WHERE id = ?",
      [status, id],
    );

    return {
      affectedRows: result.affectedRows,
      changedRows: result.changedRows,
    };
  } catch (error) {
    console.error("Update Coupon Status Repository Error:", error.message);
    throw error;
  }
};

export const countOrdersByCouponIdRepository = async (couponId) => {
  try {
    const [[row]] = await pool.query(
      "SELECT COUNT(*) AS order_count FROM orders WHERE coupon_id = ?",
      [couponId],
    );

    return Number(row.order_count);
  } catch (error) {
    console.error("Count Orders By Coupon Repository Error:", error.message);
    throw error;
  }
};

export const deleteCouponRepository = async (id) => {
  try {
    const [result] = await pool.query("DELETE FROM coupons WHERE id = ?", [id]);
    return { affectedRows: result.affectedRows };
  } catch (error) {
    console.error("Delete Coupon Repository Error:", error.message);
    throw error;
  }
};
