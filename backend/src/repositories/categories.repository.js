import pool from "../config/database.js";
import { escapeLikePattern } from "../utils/slug.js";

const CATEGORY_COLUMNS =
  "id, name, slug, description, status, created_at, updated_at";

export const createCategoryRepository = async (categoryData) => {
  try {
    const { name, slug, description = null, status = "active" } = categoryData;

    const [result] = await pool.query(
      "INSERT INTO categories (name, slug, description, status) VALUES (?, ?, ?, ?)",
      [name, slug, description, status],
    );

    return result;
  } catch (error) {
    console.error("Create Category Repository Error:", error.message);
    throw error;
  }
};

export const findCategoriesRepository = async ({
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
      conditions.push("(name LIKE ? ESCAPE '\\\\' OR slug LIKE ? ESCAPE '\\\\' OR description LIKE ? ESCAPE '\\\\')");
      params.push(pattern, pattern, pattern);
    }

    if (status) {
      conditions.push("status = ?");
      params.push(status);
    }

    const whereClause =
      conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

    const [[countRow]] = await pool.query(
      `SELECT COUNT(*) AS total FROM categories ${whereClause}`,
      params,
    );

    const [rows] = await pool.query(
      `SELECT ${CATEGORY_COLUMNS} FROM categories ${whereClause} ORDER BY id DESC LIMIT ? OFFSET ?`,
      [...params, limit, offset],
    );

    return {
      items: rows,
      total: Number(countRow.total),
    };
  } catch (error) {
    console.error("Find Categories Repository Error:", error.message);
    throw error;
  }
};

export const findCategoryByIdRepository = async (id) => {
  try {
    const [rows] = await pool.query(
      `SELECT ${CATEGORY_COLUMNS} FROM categories WHERE id = ?`,
      [id],
    );

    return rows[0] || null;
  } catch (error) {
    console.error("Find Category By ID Repository Error:", error.message);
    throw error;
  }
};

export const findCategoryByNameRepository = async (name, excludeId = null) => {
  try {
    let sql = `SELECT ${CATEGORY_COLUMNS} FROM categories WHERE name = ?`;
    const params = [name];

    if (excludeId !== null) {
      sql += " AND id <> ?";
      params.push(excludeId);
    }

    sql += " LIMIT 1";

    const [rows] = await pool.query(sql, params);
    return rows[0] || null;
  } catch (error) {
    console.error("Find Category By Name Repository Error:", error.message);
    throw error;
  }
};

export const findCategoryBySlugRepository = async (slug, excludeId = null) => {
  try {
    let sql = `SELECT ${CATEGORY_COLUMNS} FROM categories WHERE slug = ?`;
    const params = [slug];

    if (excludeId !== null) {
      sql += " AND id <> ?";
      params.push(excludeId);
    }

    sql += " LIMIT 1";

    const [rows] = await pool.query(sql, params);
    return rows[0] || null;
  } catch (error) {
    console.error("Find Category By Slug Repository Error:", error.message);
    throw error;
  }
};

export const findSlugsByPrefixRepository = async (
  baseSlug,
  excludeId = null,
) => {
  try {
    const pattern = `${escapeLikePattern(baseSlug)}-%`;
    let sql =
      "SELECT slug FROM categories WHERE (slug = ? OR slug LIKE ? ESCAPE '\\\\')";
    const params = [baseSlug, pattern];

    if (excludeId !== null) {
      sql += " AND id <> ?";
      params.push(excludeId);
    }

    const [rows] = await pool.query(sql, params);
    return rows.map((row) => row.slug);
  } catch (error) {
    console.error("Find Slugs By Prefix Repository Error:", error.message);
    throw error;
  }
};

export const updateCategoryRepository = async (id, fields) => {
  try {
    const allowedColumns = ["name", "slug", "description", "status"];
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
      `UPDATE categories SET ${setClauses.join(", ")} WHERE id = ?`,
      [...params, id],
    );

    return {
      affectedRows: result.affectedRows,
      changedRows: result.changedRows,
    };
  } catch (error) {
    console.error("Update Category Repository Error:", error.message);
    throw error;
  }
};

export const updateCategoryStatusRepository = async (id, status) => {
  try {
    const [result] = await pool.query(
      "UPDATE categories SET status = ? WHERE id = ?",
      [status, id],
    );

    return {
      affectedRows: result.affectedRows,
      changedRows: result.changedRows,
    };
  } catch (error) {
    console.error("Update Category Status Repository Error:", error.message);
    throw error;
  }
};

export const countProductsByCategoryIdRepository = async (categoryId) => {
  try {
    const [[row]] = await pool.query(
      "SELECT COUNT(*) AS product_count FROM products WHERE category_id = ?",
      [categoryId],
    );

    return Number(row.product_count);
  } catch (error) {
    console.error(
      "Count Products By Category Repository Error:",
      error.message,
    );
    throw error;
  }
};

export const deleteCategoryRepository = async (id) => {
  try {
    const [result] = await pool.query("DELETE FROM categories WHERE id = ?", [
      id,
    ]);

    return {
      affectedRows: result.affectedRows,
    };
  } catch (error) {
    console.error("Delete Category Repository Error:", error.message);
    throw error;
  }
};
