import {
  createCategoryService,
  getAllCategoriesService,
  getCategoryByIdService,
  updateCategoryService,
  updateCategoryStatusService,
  deleteCategoryService,
} from "../services/categories.service.js";
import {
  validateCategoryId,
  validateCreateCategory,
  validateUpdateCategory,
  validateCategoryStatus,
  validateCategoryListQuery,
} from "../validators/categories.validator.js";
import { AppError } from "../utils/appError.js";

const handleControllerError = (res, error, logLabel, fallbackMessage) => {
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

export const createCategory = async (req, res) => {
  try {
    const validation = validateCreateCategory(req.body);

    if (!validation.isValid) {
      return res.status(400).json({
        message: "Validation failed",
        errors: validation.errors,
      });
    }

    const category = await createCategoryService(validation.data);

    return res.status(201).json({
      message: "Category created successfully!",
      categoryId: category.id,
      data: category,
    });
  } catch (error) {
    return handleControllerError(
      res,
      error,
      "Create Category Error",
      "Failed to create category",
    );
  }
};

export const getAllCategories = async (req, res) => {
  try {
    const validation = validateCategoryListQuery(req.query);

    if (!validation.isValid) {
      return res.status(400).json({
        message: "Validation failed",
        errors: validation.errors,
      });
    }

    const result = await getAllCategoriesService(validation.filters);

    return res.status(200).json({
      message: "Categories fetched successfully!",
      data: result.categories,
      pagination: result.pagination,
    });
  } catch (error) {
    return handleControllerError(
      res,
      error,
      "Get Categories Error",
      "Failed to fetch categories",
    );
  }
};

export const getCategoryById = async (req, res) => {
  try {
    const idCheck = validateCategoryId(req.params.id);

    if (!idCheck.isValid) {
      return res.status(400).json({
        message: idCheck.error,
      });
    }

    const category = await getCategoryByIdService(idCheck.value);

    return res.status(200).json({
      message: "Category fetched successfully!",
      data: category,
    });
  } catch (error) {
    return handleControllerError(
      res,
      error,
      "Get Category Error",
      "Failed to fetch category",
    );
  }
};

export const updateCategory = async (req, res) => {
  try {
    const idCheck = validateCategoryId(req.params.id);

    if (!idCheck.isValid) {
      return res.status(400).json({
        message: idCheck.error,
      });
    }

    const validation = validateUpdateCategory(req.body);

    if (!validation.isValid) {
      return res.status(400).json({
        message: "Validation failed",
        errors: validation.errors,
      });
    }

    const result = await updateCategoryService(idCheck.value, validation.data);

    if (!result.changed) {
      return res.status(200).json({
        message: "Category already up to date",
        data: result.category,
        changed: false,
      });
    }

    return res.status(200).json({
      message: "Category updated successfully!",
      data: result.category,
      changed: true,
    });
  } catch (error) {
    return handleControllerError(
      res,
      error,
      "Update Category Error",
      "Failed to update category",
    );
  }
};

export const updateCategoryStatus = async (req, res) => {
  try {
    const idCheck = validateCategoryId(req.params.id);

    if (!idCheck.isValid) {
      return res.status(400).json({
        message: idCheck.error,
      });
    }

    const validation = validateCategoryStatus(req.body);

    if (!validation.isValid) {
      return res.status(400).json({
        message: "Validation failed",
        errors: validation.errors,
      });
    }

    const result = await updateCategoryStatusService(
      idCheck.value,
      validation.status,
    );

    if (!result.changed) {
      return res.status(200).json({
        message: "Category status already up to date",
        data: result.category,
        changed: false,
      });
    }

    return res.status(200).json({
      message: "Category status updated successfully!",
      data: result.category,
      changed: true,
    });
  } catch (error) {
    return handleControllerError(
      res,
      error,
      "Update Category Status Error",
      "Failed to update category status",
    );
  }
};

export const deleteCategory = async (req, res) => {
  try {
    const idCheck = validateCategoryId(req.params.id);

    if (!idCheck.isValid) {
      return res.status(400).json({
        message: idCheck.error,
      });
    }

    const result = await deleteCategoryService(idCheck.value);

    return res.status(200).json({
      message: "Category deleted successfully!",
      deletedCategoryId: result.deletedCategoryId,
    });
  } catch (error) {
    return handleControllerError(
      res,
      error,
      "Delete Category Error",
      "Failed to delete category",
    );
  }
};
