import pool from "../config/database.js";

const getRunner = (conn) => conn || pool;

const SHIPMENT_COLUMNS = `
  id,
  order_id,
  customer_id,
  courier_name,
  tracking_number,
  shipping_status,
  shipped_at,
  delivered_at,
  created_at,
  updated_at
`;

const toUtcSqlTimestamp = (value) => {
  if (value === null || value === undefined) return null;
  const date = value instanceof Date ? value : new Date(value);
  return date.toISOString().slice(0, 19).replace("T", " ");
};

export const createShipmentRepository = async (
  {
    orderId,
    customerId,
    courierName = null,
    trackingNumber = null,
    shippingStatus = "pending",
    shippedAt = null,
    deliveredAt = null,
  },
  conn,
) => {
  try {
    const [result] = await getRunner(conn).query(
      `INSERT INTO shipments (
         order_id,
         customer_id,
         courier_name,
         tracking_number,
         shipping_status,
         shipped_at,
         delivered_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        orderId,
        customerId,
        courierName,
        trackingNumber,
        shippingStatus,
        toUtcSqlTimestamp(shippedAt),
        toUtcSqlTimestamp(deliveredAt),
      ],
    );

    return result;
  } catch (error) {
    console.error("Create Shipment Repository Error:", error.message);
    throw error;
  }
};

export const findActiveShipmentByOrderRepository = async (
  orderId,
  conn = null,
  { forUpdate = false } = {},
) => {
  try {
    const lockClause = forUpdate ? " FOR UPDATE" : "";
    const [rows] = await getRunner(conn).query(
      `SELECT ${SHIPMENT_COLUMNS}
       FROM shipments
       WHERE order_id = ?
         AND shipping_status NOT IN ('cancelled', 'failed', 'returned')
       LIMIT 1${lockClause}`,
      [orderId],
    );

    return rows[0] || null;
  } catch (error) {
    console.error("Find Active Shipment Repository Error:", error.message);
    throw error;
  }
};

export const findShipmentsByOrderIdRepository = async (
  orderId,
  conn = null,
) => {
  try {
    const [rows] = await getRunner(conn).query(
      `SELECT ${SHIPMENT_COLUMNS}
       FROM shipments
       WHERE order_id = ?
       ORDER BY id DESC`,
      [orderId],
    );

    return rows;
  } catch (error) {
    console.error("Find Shipments By Order Repository Error:", error.message);
    throw error;
  }
};

export const findShipmentByIdRepository = async (
  id,
  conn = null,
  { forUpdate = false } = {},
) => {
  try {
    const lockClause = forUpdate ? " FOR UPDATE" : "";
    const [rows] = await getRunner(conn).query(
      `SELECT ${SHIPMENT_COLUMNS}
       FROM shipments
       WHERE id = ?
       LIMIT 1${lockClause}`,
      [id],
    );

    return rows[0] || null;
  } catch (error) {
    console.error("Find Shipment By ID Repository Error:", error.message);
    throw error;
  }
};

export const findShipmentByTrackingNumberRepository = async (
  trackingNumber,
  excludeId = null,
  conn = null,
) => {
  try {
    let sql = `SELECT ${SHIPMENT_COLUMNS} FROM shipments WHERE tracking_number = ?`;
    const params = [trackingNumber];

    if (excludeId !== null) {
      sql += " AND id <> ?";
      params.push(excludeId);
    }

    sql += " LIMIT 1";
    const [rows] = await getRunner(conn).query(sql, params);
    return rows[0] || null;
  } catch (error) {
    console.error("Find Shipment By Tracking Repository Error:", error.message);
    throw error;
  }
};

export const findShipmentsRepository = async ({
  status = null,
  orderId = null,
  limit = 20,
  offset = 0,
} = {}) => {
  try {
    const conditions = [];
    const params = [];

    if (status) {
      conditions.push("s.shipping_status = ?");
      params.push(status);
    }

    if (orderId !== null) {
      conditions.push("s.order_id = ?");
      params.push(orderId);
    }

    const whereClause =
      conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

    const [[countRow]] = await pool.query(
      `SELECT COUNT(*) AS total FROM shipments s ${whereClause}`,
      params,
    );

    const [rows] = await pool.query(
      `SELECT
         s.id,
         s.order_id,
         o.order_number,
         s.customer_id,
         s.courier_name,
         s.tracking_number,
         s.shipping_status,
         s.shipped_at,
         s.delivered_at,
         s.created_at,
         s.updated_at
       FROM shipments s
       JOIN orders o ON o.id = s.order_id
       ${whereClause}
       ORDER BY s.id DESC
       LIMIT ? OFFSET ?`,
      [...params, limit, offset],
    );

    return {
      items: rows,
      total: Number(countRow.total),
    };
  } catch (error) {
    console.error("Find Shipments Repository Error:", error.message);
    throw error;
  }
};

export const updateShipmentRepository = async (id, fields, conn = null) => {
  try {
    const allowedColumns = [
      "courier_name",
      "tracking_number",
      "shipping_status",
      "shipped_at",
      "delivered_at",
    ];
    const setClauses = [];
    const params = [];

    for (const column of allowedColumns) {
      if (Object.prototype.hasOwnProperty.call(fields, column)) {
        setClauses.push(`${column} = ?`);
        if (column === "shipped_at" || column === "delivered_at") {
          params.push(toUtcSqlTimestamp(fields[column]));
        } else {
          params.push(fields[column]);
        }
      }
    }

    if (setClauses.length === 0) {
      return { affectedRows: 0, changedRows: 0 };
    }

    const [result] = await getRunner(conn).query(
      `UPDATE shipments SET ${setClauses.join(", ")} WHERE id = ?`,
      [...params, id],
    );

    return {
      affectedRows: result.affectedRows,
      changedRows: result.changedRows,
    };
  } catch (error) {
    console.error("Update Shipment Repository Error:", error.message);
    throw error;
  }
};
