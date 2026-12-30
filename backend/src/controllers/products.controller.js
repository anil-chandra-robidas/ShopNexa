import {
  createProductService,
  getAllProductsService,
  getUnassignedProductsService,
  getProductByIdService,
  updateProductService,
  deleteProductService,
} from "../services/products.service.js";
import {
  AppError,
  isPlainObject,
  parseNonNegativeInt,
  parsePositiveInt,
  parsePositiveNumber,
} from "../utils/appError.js";

const MAX_LIMIT = 100;
const MAX_PRODUCT_NAME_LENGTH = 255; // VARCHAR(255)
const MAX_PRODUCT_PRICE = 99999999.99; // DECIMAL(10,2)
const MAX_PRODUCT_STOCK = 2147483647; // INT signed max

const validateProductData = (productData, { requireCategory = false } = {}) => {
  if (!isPlainObject(productData)) {
    return {
      isValid: false,
      errors: ["Request body must be a JSON object"],
    };
  }

  const { name, price, stock, category_id } = productData;
  const errors = [];
  const data = {};

  // Name validation
  if (typeof name !== "string" || !name.trim()) {
    errors.push("Product name is required");
  } else {
    const trimmedName = name.trim();
    if (trimmedName.length > MAX_PRODUCT_NAME_LENGTH) {
      errors.push(
        `Product name must not exceed ${MAX_PRODUCT_NAME_LENGTH} characters`,
      );
    } else {
      data.name = trimmedName;
    }
  }

  // Price validation
  const parsedPrice = parsePositiveNumber(price);
  if (parsedPrice === null) {
    errors.push("Price must be a positive number");
  } else if (parsedPrice > MAX_PRODUCT_PRICE) {
    errors.push(`Price must not exceed ${MAX_PRODUCT_PRICE}`);
  } else {
    data.price = parsedPrice;
  }

  // Stock validation
  const parsedStock = parseNonNegativeInt(stock);
  if (parsedStock === null) {
    errors.push("Stock must be a non-negative integer");
  } else if (parsedStock > MAX_PRODUCT_STOCK) {
    errors.push(`Stock must not exceed ${MAX_PRODUCT_STOCK}`);
  } else {
    data.stock = parsedStock;
  }

  // Category validation
  const hasCategoryId = Object.prototype.hasOwnProperty.call(
    productData,
    "category_id",
  );

  if (requireCategory) {
    const parsedCategoryId = parsePositiveInt(category_id);
    if (parsedCategoryId === null) {
      errors.push("Valid category_id is required");
    } else {
      data.category_id = parsedCategoryId;
    }
  } else if (hasCategoryId) {
    const parsedCategoryId = parsePositiveInt(category_id);
    if (parsedCategoryId === null) {
      errors.push("Category ID must be a positive integer");
    } else {
      data.category_id = parsedCategoryId;
    }
  }

  return {
    isValid: errors.length === 0,
    errors,
    data,
  };
};

const parsePaginationQuery = (query = {}) => {
  const errors = [];
  let page = null;
  let limit = null;

  const hasPage = query.page !== undefined && query.page !== "";
  const hasLimit = query.limit !== undefined && query.limit !== "";

  if (hasPage || hasLimit) {
    page = hasPage ? parsePositiveInt(query.page) : 1;
    limit = hasLimit ? parsePositiveInt(query.limit) : 20;

    if (page === null) {
      errors.push("Page must be a positive integer");
    }
    if (limit === null || limit > MAX_LIMIT) {
      errors.push(`Limit must be an integer between 1 and ${MAX_LIMIT}`);
    }
  }

  return { isValid: errors.length === 0, errors, page, limit };
};

const handleProductError = (res, error, logLabel, fallbackMessage) => {
  if (error instanceof AppError) {
    const body = { message: error.message };
    if (error.errors) {
      body.errors = error.errors;
    }
    return res.status(error.statusCode).json(body);
  }

  console.error(`${logLabel}:`, error.message);
  return res.status(500).json({
    message: fallbackMessage,
  });
};

export const createProduct = async (req, res) => {
  try {
    const validation = validateProductData(req.body, {
      requireCategory: true,
    });

    if (!validation.isValid) {
      return res.status(400).json({
        message: "Validation failed",
        errors: validation.errors,
      });
    }

    const result = await createProductService(validation.data);

    return res.status(201).json({
      message: "Product created successfully!",
      productId: result.insertId,
    });
  } catch (error) {
    return handleProductError(
      res,
      error,
      "Create Product Error",
      "Failed to create product",
    );
  }
};

export const getAllProducts = async (req, res) => {
  try {
    const query = req.query || {};
    const errors = [];

    let categoryId = null;
    if (query.category_id !== undefined && query.category_id !== "") {
      categoryId = parsePositiveInt(query.category_id);
      if (categoryId === null) {
        errors.push("Invalid category_id filter");
      }
    }

    let unassigned = false;
    if (query.unassigned !== undefined && query.unassigned !== "") {
      if (query.unassigned === "true") {
        unassigned = true;
      } else if (query.unassigned === "false") {
        unassigned = false;
      } else {
        errors.push("unassigned filter must be 'true' or 'false'");
      }
    }

    const paginationCheck = parsePaginationQuery(query);
    if (!paginationCheck.isValid) {
      errors.push(...paginationCheck.errors);
    }

    if (errors.length > 0) {
      return res.status(400).json({
        message: "Validation failed",
        errors,
      });
    }

    if (unassigned) {
      if (!req.user) {
        return res.status(401).json({
          message: "Authentication required",
        });
      }
      if (req.user.role !== "admin") {
        return res.status(403).json({
          message: "Forbidden: insufficient permissions",
        });
      }
    }

    const isAdmin = req.user?.role === "admin";
    const result = await getAllProductsService({
      categoryId,
      unassigned,
      includeInactiveCategories: isAdmin,
      page: paginationCheck.page,
      limit: paginationCheck.limit,
    });

    return res.status(200).json({
      message: "Products fetched successfully!",
      data: result.products,
      pagination: result.pagination,
    });
  } catch (error) {
    return handleProductError(
      res,
      error,
      "Get Products Error",
      "Failed to fetch products",
    );
  }
};

export const getUnassignedProducts = async (req, res) => {
  try {
    const paginationCheck = parsePaginationQuery(req.query);
    if (!paginationCheck.isValid) {
      return res.status(400).json({
        message: "Validation failed",
        errors: paginationCheck.errors,
      });
    }

    const result = await getUnassignedProductsService({
      page: paginationCheck.page,
      limit: paginationCheck.limit,
    });

    return res.status(200).json({
      message: "Unassigned products fetched successfully!",
      data: result.products,
      pagination: result.pagination,
    });
  } catch (error) {
    return handleProductError(
      res,
      error,
      "Get Unassigned Products Error",
      "Failed to fetch unassigned products",
    );
  }
};

export const getProductById = async (req, res) => {
  try {
    const productId = parsePositiveInt(req.params.id);
    if (productId === null) {
      return res.status(400).json({
        message: "Invalid product ID",
      });
    }

    const product = await getProductByIdService(productId, {
      isAdmin: req.user?.role === "admin",
    });

    if (!product) {
      return res.status(404).json({
        message: "Product not found",
      });
    }

    return res.status(200).json({
      message: "Product fetched successfully!",
      data: product,
    });
  } catch (error) {
    return handleProductError(
      res,
      error,
      "Get Product Error",
      "Failed to fetch product",
    );
  }
};

export const updateProduct = async (req, res) => {
  try {
    const productId = parsePositiveInt(req.params.id);

    if (productId === null) {
      return res.status(400).json({
        message: "Invalid product ID",
      });
    }

    const validation = validateProductData(req.body, {
      requireCategory: false,
    });

    if (!validation.isValid) {
      return res.status(400).json({
        message: "Validation failed",
        errors: validation.errors,
      });
    }

    const result = await updateProductService(productId, validation.data);

    if (!result) {
      return res.status(404).json({
        message: "Product not found",
      });
    }

    if (result.changedRows === 0) {
      return res.status(200).json({
        message: "Product already up to date",
        data: {
          productId,
          changed: false,
        },
      });
    }

    return res.status(200).json({
      message: "Product updated successfully!",
      data: {
        productId,
        changed: true,
      },
    });
  } catch (error) {
    return handleProductError(
      res,
      error,
      "Update Product Error",
      "Failed to update product",
    );
  }
};

export const deleteProduct = async (req, res) => {
  try {
    const productId = parsePositiveInt(req.params.id);

    if (productId === null) {
      return res.status(400).json({
        message: "Invalid product ID",
      });
    }

    const result = await deleteProductService(productId);

    if (result.affectedRows === 0) {
      return res.status(404).json({
        message: "Product not found",
      });
    }

    return res.status(200).json({
      message: "Product deleted successfully!",
      deletedProductId: productId,
    });
  } catch (error) {
    return handleProductError(
      res,
      error,
      "Delete Product Error",
      "Failed to delete product",
    );
  }
};
