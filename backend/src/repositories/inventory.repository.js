import pool from "../config/database.js";

const getRunner = (conn) => conn || pool;

export const lockProductsForCheckoutRepository = async (productIds, conn) => {
  try {
    if (productIds.length === 0) {
      return [];
    }

    // Lock rows in ascending ID order to prevent deadlocks across concurrent checkouts.
    const sortedIds = [...new Set(productIds)].sort((a, b) => a - b);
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
       WHERE p.id IN (?)
       ORDER BY p.id ASC
       FOR UPDATE`,
      [sortedIds],
    );

    return rows;
  } catch (error) {
    console.error("Lock Products Repository Error:", error.message);
    throw error;
  }
};

export const deductProductStockAtomicRepository = async (
  productId,
  quantity,
  conn,
) => {
  try {
    const [result] = await getRunner(conn).query(
      `UPDATE products
       SET stock = stock - ?
       WHERE id = ? AND stock >= ?`,
      [quantity, productId, quantity],
    );

    return result;
  } catch (error) {
    console.error("Deduct Stock Repository Error:", error.message);
    throw error;
  }
};

export const restoreProductStockRepository = async (
  productId,
  quantity,
  conn,
) => {
  try {
    const [result] = await getRunner(conn).query(
      `UPDATE products
       SET stock = stock + ?
       WHERE id = ?`,
      [quantity, productId],
    );

    return result;
  } catch (error) {
    console.error("Restore Stock Repository Error:", error.message);
    throw error;
  }
};

export const createInventoryMovementRepository = async (
  { productId, movementType, quantity, referenceType, referenceId, note = null },
  conn,
) => {
  try {
    const [result] = await getRunner(conn).query(
      `INSERT INTO inventory_movements
         (product_id, movement_type, quantity, reference_type, reference_id, note)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [productId, movementType, quantity, referenceType, referenceId, note],
    );

    return result;
  } catch (error) {
    console.error("Create Inventory Movement Repository Error:", error.message);
    throw error;
  }
};

export const findInventoryMovementsByOrderRepository = async (
  orderId,
  conn = null,
) => {
  try {
    const [rows] = await getRunner(conn).query(
      `SELECT id, product_id, movement_type, quantity, reference_type, reference_id, note, created_at
       FROM inventory_movements
       WHERE reference_type = 'order' AND reference_id = ?
       ORDER BY id ASC`,
      [orderId],
    );

    return rows;
  } catch (error) {
    console.error("Find Inventory Movements Repository Error:", error.message);
    throw error;
  }
};
