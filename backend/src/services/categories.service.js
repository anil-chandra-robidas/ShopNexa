import {
  createCategoryRepository,
  findCategoriesRepository,
  findCategoryByIdRepository,
  findCategoryByNameRepository,
  findCategoryBySlugRepository,
  findSlugsByPrefixRepository,
  updateCategoryRepository,
  updateCategoryStatusRepository,
  countProductsByCategoryIdRepository,
  deleteCategoryRepository,
} from "../repositories/categories.repository.js";
import { AppError } from "../utils/appError.js";
import { generateSlug } from "../utils/slug.js";

const MAX_SLUG_LENGTH = 180;

const mapDuplicateKeyError = (error) => {
  if (error?.code !== "ER_DUP_ENTRY") {
    return null;
  }

  const msg = String(error.sqlMessage || error.message || "");
  if (msg.includes("uk_categories_name")) {
    return new AppError(409, "Category name already exists");
  }
  if (msg.includes("uk_categories_slug")) {
    return new AppError(409, "Category slug already exists");
  }

  return new AppError(409, "Category already exists");
};

const generateUniqueSlug = async (baseSlug, excludeId = null) => {
  const trimmedBase = baseSlug.slice(0, MAX_SLUG_LENGTH).replace(/-+$/g, "");
  const existingSlugs = new Set(
    await findSlugsByPrefixRepository(trimmedBase, excludeId),
  );

  if (!existingSlugs.has(trimmedBase)) {
    return trimmedBase;
  }

  let suffix = 2;
  while (suffix < 10000) {
    const suffixText = `-${suffix}`;
    const maxBaseLength = MAX_SLUG_LENGTH - suffixText.length;
    const candidate = `${trimmedBase.slice(0, maxBaseLength).replace(/-+$/g, "")}${suffixText}`;
    if (!existingSlugs.has(candidate)) {
      return candidate;
    }
    suffix += 1;
  }

  throw new AppError(409, "Unable to generate a unique category slug");
};

export const createCategoryService = async (categoryData) => {
  try {
    const existingName = await findCategoryByNameRepository(categoryData.name);
    if (existingName) {
      throw new AppError(409, "Category name already exists");
    }

    let finalSlug;
    if (categoryData.slug) {
      const existingSlug = await findCategoryBySlugRepository(
        categoryData.slug,
      );
      if (existingSlug) {
        throw new AppError(409, "Category slug already exists");
      }
      finalSlug = categoryData.slug;
    } else {
      const baseSlug = generateSlug(categoryData.name);
      if (!baseSlug) {
        throw new AppError(400, "Validation failed", [
          "Category name must contain alphanumeric characters to generate a slug",
        ]);
      }
      finalSlug = await generateUniqueSlug(baseSlug);
    }

    const insertResult = await createCategoryRepository({
      name: categoryData.name,
      slug: finalSlug,
      description: categoryData.description ?? null,
      status: categoryData.status ?? "active",
    });

    const createdCategory = await findCategoryByIdRepository(
      insertResult.insertId,
    );

    return createdCategory;
  } catch (error) {
    const mapped = mapDuplicateKeyError(error);
    if (mapped) {
      throw mapped;
    }
    if (!(error instanceof AppError)) {
      console.error("Create Category Service Error:", error.message);
    }
    throw error;
  }
};

export const getAllCategoriesService = async ({
  search = null,
  status = null,
  page = 1,
  limit = 20,
} = {}) => {
  try {
    const offset = (page - 1) * limit;
    const { items, total } = await findCategoriesRepository({
      search,
      status,
      limit,
      offset,
    });

    const totalPages = total === 0 ? 0 : Math.ceil(total / limit);

    return {
      categories: items,
      pagination: {
        page,
        limit,
        total,
        totalPages,
      },
    };
  } catch (error) {
    if (!(error instanceof AppError)) {
      console.error("Get All Categories Service Error:", error.message);
    }
    throw error;
  }
};

export const getCategoryByIdService = async (id) => {
  try {
    const category = await findCategoryByIdRepository(id);
    if (!category) {
      throw new AppError(404, "Category not found");
    }

    return category;
  } catch (error) {
    if (!(error instanceof AppError)) {
      console.error("Get Category By ID Service Error:", error.message);
    }
    throw error;
  }
};

export const updateCategoryService = async (id, updateData) => {
  try {
    const existing = await findCategoryByIdRepository(id);
    if (!existing) {
      throw new AppError(404, "Category not found");
    }

    if (updateData.name !== undefined) {
      const duplicateName = await findCategoryByNameRepository(
        updateData.name,
        id,
      );
      if (duplicateName) {
        throw new AppError(409, "Category name already exists");
      }
    }

    if (updateData.slug !== undefined) {
      const duplicateSlug = await findCategoryBySlugRepository(
        updateData.slug,
        id,
      );
      if (duplicateSlug) {
        throw new AppError(409, "Category slug already exists");
      }
    }

    const result = await updateCategoryRepository(id, updateData);
    const updated = await findCategoryByIdRepository(id);

    return {
      category: updated,
      changed: result.changedRows > 0,
    };
  } catch (error) {
    const mapped = mapDuplicateKeyError(error);
    if (mapped) {
      throw mapped;
    }
    if (!(error instanceof AppError)) {
      console.error("Update Category Service Error:", error.message);
    }
    throw error;
  }
};

export const updateCategoryStatusService = async (id, status) => {
  try {
    const existing = await findCategoryByIdRepository(id);
    if (!existing) {
      throw new AppError(404, "Category not found");
    }

    const result = await updateCategoryStatusRepository(id, status);
    const updated = await findCategoryByIdRepository(id);

    return {
      category: updated,
      changed: result.changedRows > 0,
    };
  } catch (error) {
    if (!(error instanceof AppError)) {
      console.error("Update Category Status Service Error:", error.message);
    }
    throw error;
  }
};

export const deleteCategoryService = async (id) => {
  try {
    const existing = await findCategoryByIdRepository(id);
    if (!existing) {
      throw new AppError(404, "Category not found");
    }

    const productCount = await countProductsByCategoryIdRepository(id);
    if (productCount > 0) {
      throw new AppError(
        409,
        "Cannot delete category that contains products",
      );
    }

    await deleteCategoryRepository(id);

    return {
      deletedCategoryId: Number(id),
    };
  } catch (error) {
    if (error?.code === "ER_ROW_IS_REFERENCED_2" || error?.errno === 1451) {
      throw new AppError(
        409,
        "Cannot delete category that contains products",
      );
    }
    if (!(error instanceof AppError)) {
      console.error("Delete Category Service Error:", error.message);
    }
    throw error;
  }
};
