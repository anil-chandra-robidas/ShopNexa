import pool from "../config/database.js";

// Eligible revenue rule:
//   Include orders that are NOT cancelled/refunded AND either:
//     - payment_status = 'paid' (online/COD collected), OR
//     - order_status = 'delivered' AND payment_status IN ('paid', 'pending') (COD completed)
const ELIGIBLE_REVENUE_CONDITION = `
  order_status NOT IN ('cancelled', 'refunded')
  AND (
    payment_status = 'paid'
    OR (order_status = 'delivered' AND payment_status IN ('paid', 'pending'))
  )
`;

export const getDashboardSummaryMetricsRepository = async () => {
  try {
    const [[row]] = await pool.query(`
      SELECT
        (SELECT COUNT(*) FROM products) AS total_products,
        (SELECT COUNT(*) FROM categories) AS total_categories,
        (SELECT COUNT(*) FROM customers WHERE role = 'customer') AS total_customers,
        COUNT(*) AS total_orders,
        COALESCE(SUM(CASE WHEN order_status = 'pending' THEN 1 ELSE 0 END), 0) AS pending_orders,
        COALESCE(SUM(CASE WHEN order_status = 'delivered' THEN 1 ELSE 0 END), 0) AS completed_orders,
        COALESCE(SUM(CASE WHEN ${ELIGIBLE_REVENUE_CONDITION} THEN total_amount ELSE 0 END), 0) AS total_revenue
      FROM orders
    `);

    return {
      total_products: Number(row.total_products),
      total_categories: Number(row.total_categories),
      total_customers: Number(row.total_customers),
      total_orders: Number(row.total_orders),
      pending_orders: Number(row.pending_orders),
      completed_orders: Number(row.completed_orders),
      total_revenue: Number(row.total_revenue),
    };
  } catch (error) {
    console.error("Dashboard Metrics Repository Error:", error.message);
    throw error;
  }
};

export const getLowStockProductsRepository = async (
  threshold = 10,
  limit = 10,
) => {
  try {
    const [rows] = await pool.query(
      `SELECT
         p.id,
         p.name,
         p.price,
         p.stock,
         p.category_id,
         c.name AS category_name
       FROM products p
       LEFT JOIN categories c ON c.id = p.category_id
       WHERE p.stock IS NOT NULL AND p.stock <= ?
       ORDER BY p.stock ASC, p.id ASC
       LIMIT ?`,
      [threshold, limit],
    );

    return rows.map((r) => ({ ...r, price: Number(r.price) }));
  } catch (error) {
    console.error("Low Stock Products Repository Error:", error.message);
    throw error;
  }
};

export const getRecentOrdersRepository = async (limit = 10) => {
  try {
    const [rows] = await pool.query(
      `SELECT
         o.id,
         o.order_number,
         o.customer_id,
         c.name AS customer_name,
         c.email AS customer_email,
         o.total_amount,
         o.order_status,
         o.payment_status,
         o.created_at
       FROM orders o
       JOIN customers c ON c.id = o.customer_id
       ORDER BY o.id DESC
       LIMIT ?`,
      [limit],
    );

    return rows.map((r) => ({ ...r, total_amount: Number(r.total_amount) }));
  } catch (error) {
    console.error("Recent Orders Repository Error:", error.message);
    throw error;
  }
};

export const getMonthlySalesSummaryRepository = async (months = 12) => {
  try {
    const [rows] = await pool.query(
      `SELECT
         DATE_FORMAT(created_at, '%Y-%m') AS month,
         COUNT(*) AS order_count,
         COALESCE(SUM(CASE WHEN ${ELIGIBLE_REVENUE_CONDITION} THEN total_amount ELSE 0 END), 0) AS revenue
       FROM orders
       WHERE created_at >= DATE_SUB(UTC_TIMESTAMP(), INTERVAL ? MONTH)
       GROUP BY DATE_FORMAT(created_at, '%Y-%m')
       ORDER BY month ASC`,
      [months],
    );

    return rows.map((r) => ({
      month: r.month,
      order_count: Number(r.order_count),
      revenue: Number(r.revenue),
    }));
  } catch (error) {
    console.error("Monthly Sales Summary Repository Error:", error.message);
    throw error;
  }
};
