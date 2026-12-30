import {
  createProductRepository,
  findProductsRepository,
  getProductByIdRepository,
  updateProductRepository,
  deleteProductRepository,
} from "../repositories/products.repository.js";
import { findCategoryByIdRepository } from "../repositories/categories.repository.js";
import { AppError } from "../utils/appError.js";

const ensureActiveCategory = async (categoryId) => {
  const category = await findCategoryByIdRepository(categoryId);

  if (!category) {
    throw new AppError(404, "Category not found");
  }

  if (category.status !== "active") {
    throw new AppError(400, "Cannot assign product to an inactive category");
  }

  return category;
};

export const createProductService = async (productData) => {
  try {
    await ensureActiveCategory(productData.category_id);

    const product = await createProductRepository(productData);
    return product;
  } catch (error) {
    if (!(error instanceof AppError)) {
      console.error("Create Product Service Error:", error.message);
    }
    throw error;
  }
};

export const getAllProductsService = async ({
  categoryId = null,
  unassigned = false,
  includeInactiveCategories = false,
  page = null,
  limit = null,
} = {}) => {
  try {
    const offset = page !== null && limit !== null ? (page - 1) * limit : 0;

    const { items, total } = await findProductsRepository({
      categoryId,
      unassigned,
      includeInactiveCategories,
      limit,
      offset,
    });

    if (page !== null && limit !== null) {
      return {
        products: items,
        pagination: {
          page,
          limit,
          total,
          totalPages: total === 0 ? 0 : Math.ceil(total / limit),
        },
      };
    }

    return {
      products: items,
      pagination: {
        page: 1,
        limit: total,
        total,
        totalPages: total === 0 ? 0 : 1,
      },
    };
  } catch (error) {
    if (!(error instanceof AppError)) {
      console.error("Get All Products Service Error:", error.message);
    }
    throw error;
  }
};

export const getUnassignedProductsService = async ({
  page = null,
  limit = null,
} = {}) =>
  getAllProductsService({
    unassigned: true,
    includeInactiveCategories: true,
    page,
    limit,
  });

export const getProductByIdService = async (id, { isAdmin = false } = {}) => {
  try {
    const product = await getProductByIdRepository(id);

    if (!product) {
      return null;
    }

    if (
      !isAdmin &&
      product.category_id !== null &&
      product.category_status === "inactive"
    ) {
      return null;
    }

    return product;
  } catch (error) {
    if (!(error instanceof AppError)) {
      console.error("Get Product By ID Service Error:", error.message);
    }
    throw error;
  }
};

export const updateProductService = async (id, productData) => {
  try {
    const existingProduct = await getProductByIdRepository(id);

    if (!existingProduct) {
      return null;
    }

    let nextCategoryId = existingProduct.category_id;

    if (productData.category_id !== undefined) {
      if (productData.category_id !== existingProduct.category_id) {
        await ensureActiveCategory(productData.category_id);
      }
      nextCategoryId = productData.category_id;
    }

    const result = await updateProductRepository(id, {
      name: productData.name,
      price: productData.price,
      stock: productData.stock,
      category_id: nextCategoryId,
    });

    return {
      productExists: true,
      affectedRows: result.affectedRows,
      changedRows: result.changedRows,
    };
  } catch (error) {
    if (!(error instanceof AppError)) {
      console.error("Update Product Service Error:", error.message);
    }
    throw error;
  }
};

export const deleteProductService = async (id) => {
  try {
    const result = await deleteProductRepository(id);

    return {
      affectedRows: result.affectedRows,
    };
  } catch (error) {
    if (error?.code === "ER_ROW_IS_REFERENCED_2" || error?.errno === 1451) {
      throw new AppError(
        409,
        "Cannot delete product referenced by existing records",
      );
    }
    if (!(error instanceof AppError)) {
      console.error("Delete Product Service Error:", error.message);
    }
    throw error;
  }
};
