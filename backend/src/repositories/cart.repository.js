import pool from "../config/database.js";

const getRunner = (conn) => conn || pool;

export const lockCustomerRowRepository = async (customerId, conn) => {
  try {
    const [rows] = await getRunner(conn).query(
      "SELECT id FROM customers WHERE id = ? LIMIT 1 FOR UPDATE",
      [customerId],
    );
    return rows[0] || null;
  } catch (error) {
    console.error("Lock Customer Repository Error:", error.message);
    throw error;
  }
};

export const findActiveCartByCustomerRepository = async (
  customerId,
  conn = null,
  { forUpdate = false } = {},
) => {
  try {
    const lockClause = forUpdate ? " FOR UPDATE" : "";
    const [rows] = await getRunner(conn).query(
      `SELECT id, customer_id, status, created_at, updated_at
       FROM carts
       WHERE customer_id = ? AND status = 'active'
       ORDER BY id ASC
       LIMIT 1${lockClause}`,
      [customerId],
    );

    return rows[0] || null;
  } catch (error) {
    console.error("Find Active Cart Repository Error:", error.message);
    throw error;
  }
};

export const createActiveCartRepository = async (customerId, conn = null) => {
  try {
    const [result] = await getRunner(conn).query(
      "INSERT INTO carts (customer_id, status) VALUES (?, 'active')",
      [customerId],
    );

    return result.insertId;
  } catch (error) {
    console.error("Create Active Cart Repository Error:", error.message);
    throw error;
  }
};

export const findCartItemsWithProductRepository = async (
  cartId,
  conn = null,
  { forUpdate = false } = {},
) => {
  try {
    const lockClause = forUpdate ? " FOR UPDATE" : "";
    const [rows] = await getRunner(conn).query(
      `SELECT
         ci.id,
         ci.cart_id,
         ci.product_id,
         ci.quantity,
         ci.created_at,
         ci.updated_at,
         p.name AS product_name,
         p.price AS unit_price,
         p.stock AS available_stock,
         p.category_id,
         c.name AS category_name,
         c.status AS category_status
       FROM cart_items ci
       JOIN products p ON p.id = ci.product_id
       LEFT JOIN categories c ON c.id = p.category_id
       WHERE ci.cart_id = ?
       ORDER BY ci.product_id ASC${lockClause}`,
      [cartId],
    );

    return rows;
  } catch (error) {
    console.error("Find Cart Items Repository Error:", error.message);
    throw error;
  }
};

export const findCartItemByCartAndProductRepository = async (
  cartId,
  productId,
  conn = null,
  { forUpdate = false } = {},
) => {
  try {
    const lockClause = forUpdate ? " FOR UPDATE" : "";
    const [rows] = await getRunner(conn).query(
      `SELECT id, cart_id, product_id, quantity
       FROM cart_items
       WHERE cart_id = ? AND product_id = ?
       LIMIT 1${lockClause}`,
      [cartId, productId],
    );

    return rows[0] || null;
  } catch (error) {
    console.error(
      "Find Cart Item By Product Repository Error:",
      error.message,
    );
    throw error;
  }
};

export const findOwnedCartItemRepository = async (
  cartItemId,
  customerId,
  conn = null,
  { forUpdate = false } = {},
) => {
  try {
    const lockClause = forUpdate ? " FOR UPDATE" : "";
    const [rows] = await getRunner(conn).query(
      `SELECT ci.id, ci.cart_id, ci.product_id, ci.quantity
       FROM cart_items ci
       JOIN carts c ON c.id = ci.cart_id
       WHERE ci.id = ? AND c.customer_id = ? AND c.status = 'active'
       LIMIT 1${lockClause}`,
      [cartItemId, customerId],
    );

    return rows[0] || null;
  } catch (error) {
    console.error("Find Owned Cart Item Repository Error:", error.message);
    throw error;
  }
};

export const findProductForCartRepository = async (
  productId,
  conn = null,
  { forUpdate = false } = {},
) => {
  try {
    const lockClause = forUpdate ? " FOR UPDATE" : "";
    const [rows] = await getRunner(conn).query(
      `SELECT
         p.id,
         p.name,
         p.price,
         p.stock,
         p.category_id,
         c.status AS category_status
       FROM products p
       LEFT JOIN categories c ON c.id = p.category_id
       WHERE p.id = ?
       LIMIT 1${lockClause}`,
      [productId],
    );

    return rows[0] || null;
  } catch (error) {
    console.error("Find Product For Cart Repository Error:", error.message);
    throw error;
  }
};

export const upsertCartItemQuantityRepository = async (
  cartId,
  productId,
  quantity,
  conn = null,
) => {
  try {
    const [result] = await getRunner(conn).query(
      `INSERT INTO cart_items (cart_id, product_id, quantity)
       VALUES (?, ?, ?)
       ON DUPLICATE KEY UPDATE quantity = VALUES(quantity), updated_at = CURRENT_TIMESTAMP`,
      [cartId, productId, quantity],
    );

    return result;
  } catch (error) {
    console.error("Upsert Cart Item Repository Error:", error.message);
    throw error;
  }
};

export const updateCartItemQuantityRepository = async (
  cartItemId,
  quantity,
  conn = null,
) => {
  try {
    const [result] = await getRunner(conn).query(
      "UPDATE cart_items SET quantity = ? WHERE id = ?",
      [quantity, cartItemId],
    );

    return result;
  } catch (error) {
    console.error("Update Cart Item Quantity Repository Error:", error.message);
    throw error;
  }
};

export const deleteOwnedCartItemRepository = async (
  cartItemId,
  customerId,
  conn = null,
) => {
  try {
    const [result] = await getRunner(conn).query(
      `DELETE ci FROM cart_items ci
       JOIN carts c ON c.id = ci.cart_id
       WHERE ci.id = ? AND c.customer_id = ? AND c.status = 'active'`,
      [cartItemId, customerId],
    );

    return result;
  } catch (error) {
    console.error("Delete Owned Cart Item Repository Error:", error.message);
    throw error;
  }
};

export const clearCartItemsRepository = async (cartId, conn = null) => {
  try {
    const [result] = await getRunner(conn).query(
      "DELETE FROM cart_items WHERE cart_id = ?",
      [cartId],
    );

    return result;
  } catch (error) {
    console.error("Clear Cart Items Repository Error:", error.message);
    throw error;
  }
};
