import pool from "../config/database.js";

const getRunner = (conn) => conn || pool;

export const createPaymentRepository = async (
  { orderId, paymentMethod, transactionId = null, amount, paymentStatus = "pending" },
  conn,
) => {
  try {
    const [result] = await getRunner(conn).query(
      `INSERT INTO payments
         (order_id, payment_method, transaction_id, amount, payment_status, paid_at)
       VALUES (?, ?, ?, ?, ?, NULL)`,
      [orderId, paymentMethod, transactionId, amount, paymentStatus],
    );

    return result;
  } catch (error) {
    console.error("Create Payment Repository Error:", error.message);
    throw error;
  }
};

export const findPaymentsByOrderIdRepository = async (orderId, conn = null) => {
  try {
    const [rows] = await getRunner(conn).query(
      `SELECT id, order_id, payment_method, transaction_id, amount, payment_status, paid_at, created_at, updated_at
       FROM payments
       WHERE order_id = ?
       ORDER BY id ASC`,
      [orderId],
    );

    return rows;
  } catch (error) {
    console.error("Find Payments By Order Repository Error:", error.message);
    throw error;
  }
};

export const updatePaymentStatusByOrderRepository = async (
  orderId,
  paymentStatus,
  conn,
) => {
  try {
    const paidAtClause =
      paymentStatus === "paid" ? ", paid_at = COALESCE(paid_at, CURRENT_TIMESTAMP)" : "";

    const [result] = await getRunner(conn).query(
      `UPDATE payments
       SET payment_status = ?${paidAtClause}
       WHERE order_id = ?`,
      [paymentStatus, orderId],
    );

    return result;
  } catch (error) {
    console.error("Update Payment Status Repository Error:", error.message);
    throw error;
  }
};

export const cancelPendingPaymentsByOrderRepository = async (orderId, conn) => {
  try {
    const [result] = await getRunner(conn).query(
      `UPDATE payments
       SET payment_status = 'cancelled'
       WHERE order_id = ? AND payment_status = 'pending'`,
      [orderId],
    );

    return result;
  } catch (error) {
    console.error("Cancel Pending Payments Repository Error:", error.message);
    throw error;
  }
};
