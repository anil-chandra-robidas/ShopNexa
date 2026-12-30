import pool from "../config/database.js";

const PRODUCT_SELECT_FIELDS = `
  p.id,
  p.name,
  p.price,
  p.stock,
  p.category_id,
  c.name AS category_name,
  c.status AS category_status,
  p.created_at,
  p.updated_at
`;

export const createProductRepository = async (productData) => {
  try {
    const { name, price, stock, category_id = null } = productData;

    const [result] = await pool.query(
      "INSERT INTO products (name, price, stock, category_id) VALUES (?, ?, ?, ?)",
      [name, price, stock, category_id],
    );

    return result;
  } catch (error) {
    console.error("Create Product Repository Error:", error.message);
    throw error;
  }
};

export const findProductsRepository = async ({
  categoryId = null,
  unassigned = false,
  includeInactiveCategories = false,
  limit = null,
  offset = 0,
} = {}) => {
  try {
    const conditions = [];
    const params = [];

    if (unassigned) {
      conditions.push("p.category_id IS NULL");
    } else if (categoryId !== null) {
      conditions.push("p.category_id = ?");
      params.push(categoryId);
    }

    if (!unassigned && !includeInactiveCategories) {
      conditions.push("(p.category_id IS NULL OR c.status = 'active')");
    }

    const whereClause =
      conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

    const [[countRow]] = await pool.query(
      `SELECT COUNT(*) AS total
       FROM products p
       LEFT JOIN categories c ON c.id = p.category_id
       ${whereClause}`,
      params,
    );

    let dataSql = `
      SELECT ${PRODUCT_SELECT_FIELDS}
      FROM products p
      LEFT JOIN categories c ON c.id = p.category_id
      ${whereClause}
      ORDER BY p.id ASC
    `;
    const dataParams = [...params];

    if (limit !== null) {
      dataSql += " LIMIT ? OFFSET ?";
      dataParams.push(limit, offset);
    }

    const [rows] = await pool.query(dataSql, dataParams);

    return {
      items: rows,
      total: Number(countRow.total),
    };
  } catch (error) {
    console.error("Find Products Repository Error:", error.message);
    throw error;
  }
};

export const getAllProductsRepository = async () => {
  try {
    const { items } = await findProductsRepository({
      includeInactiveCategories: true,
    });

    return items;
  } catch (error) {
    console.error("Get All Products Repository Error:", error.message);
    throw error;
  }
};

export const getProductByIdRepository = async (id) => {
  try {
    const [rows] = await pool.query(
      `SELECT ${PRODUCT_SELECT_FIELDS}
       FROM products p
       LEFT JOIN categories c ON c.id = p.category_id
       WHERE p.id = ?`,
      [id],
    );

    return rows[0] || null;
  } catch (error) {
    console.error("Get Product By ID Repository Error:", error.message);
    throw error;
  }
};

export const updateProductRepository = async (id, productData) => {
  try {
    const { name, price, stock, category_id } = productData;

    const [result] = await pool.query(
      "UPDATE products SET name = ?, price = ?, stock = ?, category_id = ? WHERE id = ?",
      [name, price, stock, category_id, id],
    );

    return {
      affectedRows: result.affectedRows,
      changedRows: result.changedRows,
    };
  } catch (error) {
    console.error("Update Product Repository Error:", error.message);
    throw error;
  }
};

export const deleteProductRepository = async (id) => {
  try {
    const [result] = await pool.query("DELETE FROM products WHERE id = ?", [
      id,
    ]);

    return result;
  } catch (error) {
    console.error("Delete Product Repository Error:", error.message);
    throw error;
  }
};
