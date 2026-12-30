import pool from "../config/database.js";

const getRunner = (conn) => conn || pool;

const ORDER_COLUMNS = `
  id,
  customer_id,
  order_number,
  coupon_id,
  coupon_code,
  subtotal,
  discount,
  shipping_cost,
  total_amount,
  order_status,
  payment_status,
  shipping_address,
  notes,
  created_at,
  updated_at
`;

export const createOrderRepository = async (
  {
    customerId,
    orderNumber,
    couponId = null,
    couponCode = null,
    subtotal,
    discount,
    shippingCost,
    totalAmount,
    orderStatus = "pending",
    paymentStatus = "pending",
    shippingAddress,
    notes = null,
    idempotencyKey = null,
  },
  conn,
) => {
  try {
    const [result] = await getRunner(conn).query(
      `INSERT INTO orders (
         customer_id,
         order_number,
         coupon_id,
         coupon_code,
         subtotal,
         discount,
         shipping_cost,
         total_amount,
         order_status,
         payment_status,
         shipping_address,
         notes,
         idempotency_key
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        customerId,
        orderNumber,
        couponId,
        couponCode,
        subtotal,
        discount,
        shippingCost,
        totalAmount,
        orderStatus,
        paymentStatus,
        shippingAddress,
        notes,
        idempotencyKey,
      ],
    );

    return result;
  } catch (error) {
    console.error("Create Order Repository Error:", error.message);
    throw error;
  }
};

export const createOrderItemRepository = async (
  { orderId, productId, productName, unitPrice, quantity, subtotal },
  conn,
) => {
  try {
    const [result] = await getRunner(conn).query(
      `INSERT INTO order_items
         (order_id, product_id, product_name, unit_price, quantity, subtotal)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [orderId, productId, productName, unitPrice, quantity, subtotal],
    );

    return result;
  } catch (error) {
    console.error("Create Order Item Repository Error:", error.message);
    throw error;
  }
};

export const findOrderByIdempotencyKeyRepository = async (
  customerId,
  idempotencyKey,
  conn = null,
) => {
  try {
    const [rows] = await getRunner(conn).query(
      `SELECT ${ORDER_COLUMNS}
       FROM orders
       WHERE customer_id = ? AND idempotency_key = ?
       LIMIT 1`,
      [customerId, idempotencyKey],
    );

    return rows[0] || null;
  } catch (error) {
    console.error(
      "Find Order By Idempotency Key Repository Error:",
      error.message,
    );
    throw error;
  }
};

export const findOrderByIdRepository = async (
  orderId,
  conn = null,
  { forUpdate = false } = {},
) => {
  try {
    const lockClause = forUpdate ? " FOR UPDATE" : "";
    const [rows] = await getRunner(conn).query(
      `SELECT ${ORDER_COLUMNS}
       FROM orders
       WHERE id = ?
       LIMIT 1${lockClause}`,
      [orderId],
    );

    return rows[0] || null;
  } catch (error) {
    console.error("Find Order By ID Repository Error:", error.message);
    throw error;
  }
};

export const findOwnedOrderByIdRepository = async (
  orderId,
  customerId,
  conn = null,
  { forUpdate = false } = {},
) => {
  try {
    const lockClause = forUpdate ? " FOR UPDATE" : "";
    const [rows] = await getRunner(conn).query(
      `SELECT ${ORDER_COLUMNS}
       FROM orders
       WHERE id = ? AND customer_id = ?
       LIMIT 1${lockClause}`,
      [orderId, customerId],
    );

    return rows[0] || null;
  } catch (error) {
    console.error("Find Owned Order By ID Repository Error:", error.message);
    throw error;
  }
};

export const findOrderItemsRepository = async (
  orderId,
  conn = null,
  { forUpdate = false } = {},
) => {
  try {
    const lockClause = forUpdate ? " FOR UPDATE" : "";
    const [rows] = await getRunner(conn).query(
      `SELECT id, order_id, product_id, product_name, unit_price, quantity, subtotal, created_at
       FROM order_items
       WHERE order_id = ?
       ORDER BY product_id ASC${lockClause}`,
      [orderId],
    );

    return rows;
  } catch (error) {
    console.error("Find Order Items Repository Error:", error.message);
    throw error;
  }
};

export const findOrdersRepository = async ({
  customerId = null,
  orderStatus = null,
  limit = 20,
  offset = 0,
} = {}) => {
  try {
    const conditions = [];
    const params = [];

    if (customerId !== null) {
      conditions.push("customer_id = ?");
      params.push(customerId);
    }

    if (orderStatus !== null) {
      conditions.push("order_status = ?");
      params.push(orderStatus);
    }

    const whereClause =
      conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

    const [[countRow]] = await pool.query(
      `SELECT COUNT(*) AS total FROM orders ${whereClause}`,
      params,
    );

    const [rows] = await pool.query(
      `SELECT ${ORDER_COLUMNS}
       FROM orders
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
    console.error("Find Orders Repository Error:", error.message);
    throw error;
  }
};

export const updateOrderStatusesRepository = async (
  orderId,
  { orderStatus, paymentStatus },
  conn,
) => {
  try {
    const setClauses = [];
    const params = [];

    if (orderStatus !== undefined) {
      setClauses.push("order_status = ?");
      params.push(orderStatus);
    }
    if (paymentStatus !== undefined) {
      setClauses.push("payment_status = ?");
      params.push(paymentStatus);
    }

    if (setClauses.length === 0) {
      return { affectedRows: 0, changedRows: 0 };
    }

    const [result] = await getRunner(conn).query(
      `UPDATE orders SET ${setClauses.join(", ")} WHERE id = ?`,
      [...params, orderId],
    );

    return result;
  } catch (error) {
    console.error("Update Order Statuses Repository Error:", error.message);
    throw error;
  }
};
