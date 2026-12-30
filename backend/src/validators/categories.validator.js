import { isPlainObject, parsePositiveInt } from "../utils/appError.js";
import { generateSlug } from "../utils/slug.js";

export const VALID_CATEGORY_STATUSES = ["active", "inactive"];
const MAX_NAME_LENGTH = 150;
const MAX_SLUG_LENGTH = 180;
const MAX_DESCRIPTION_LENGTH = 5000;
const MAX_SEARCH_LENGTH = 150;
const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 100;

export const validateCategoryId = (id) => {
  const parsedId = parsePositiveInt(id);
  if (parsedId === null) {
    return { isValid: false, error: "Invalid category ID" };
  }

  return { isValid: true, value: parsedId };
};

export const validateCreateCategory = (body) => {
  if (!isPlainObject(body)) {
    return {
      isValid: false,
      errors: ["Request body must be a JSON object"],
    };
  }

  const errors = [];
  const data = {};

  // name (required)
  if (typeof body.name !== "string" || !body.name.trim()) {
    errors.push("Category name is required");
  } else {
    const trimmedName = body.name.trim();
    if (trimmedName.length > MAX_NAME_LENGTH) {
      errors.push(`Category name must not exceed ${MAX_NAME_LENGTH} characters`);
    } else {
      data.name = trimmedName;
    }
  }

  // slug (optional — explicit slug validated strictly; omitted/blank triggers auto-generation)
  if (body.slug !== undefined && body.slug !== null) {
    if (typeof body.slug !== "string") {
      errors.push("Category slug must be a string");
    } else {
      const trimmedSlug = body.slug.trim();
      if (trimmedSlug.length > 0) {
        const normalizedSlug = generateSlug(trimmedSlug);
        if (!normalizedSlug) {
          errors.push("Category slug must contain alphanumeric characters");
        } else if (normalizedSlug.length > MAX_SLUG_LENGTH) {
          errors.push(
            `Category slug must not exceed ${MAX_SLUG_LENGTH} characters`,
          );
        } else {
          data.slug = normalizedSlug;
        }
      }
    }
  }

  // description (optional)
  if (body.description === undefined || body.description === null) {
    data.description = null;
  } else if (typeof body.description !== "string") {
    errors.push("Category description must be a string or null");
  } else {
    const trimmedDesc = body.description.trim();
    if (trimmedDesc.length > MAX_DESCRIPTION_LENGTH) {
      errors.push(
        `Category description must not exceed ${MAX_DESCRIPTION_LENGTH} characters`,
      );
    } else {
      data.description = trimmedDesc.length > 0 ? trimmedDesc : null;
    }
  }

  // status (optional, defaults to 'active')
  if (body.status === undefined) {
    data.status = "active";
  } else if (
    typeof body.status !== "string" ||
    !VALID_CATEGORY_STATUSES.includes(body.status)
  ) {
    errors.push("Category status must be either 'active' or 'inactive'");
  } else {
    data.status = body.status;
  }

  return {
    isValid: errors.length === 0,
    errors,
    data,
  };
};

export const validateUpdateCategory = (body) => {
  if (!isPlainObject(body)) {
    return {
      isValid: false,
      errors: ["Request body must be a JSON object"],
    };
  }

  const errors = [];
  const data = {};

  if (Object.prototype.hasOwnProperty.call(body, "name")) {
    if (typeof body.name !== "string" || !body.name.trim()) {
      errors.push("Category name must be a non-empty string");
    } else {
      const trimmedName = body.name.trim();
      if (trimmedName.length > MAX_NAME_LENGTH) {
        errors.push(
          `Category name must not exceed ${MAX_NAME_LENGTH} characters`,
        );
      } else {
        data.name = trimmedName;
      }
    }
  }

  if (Object.prototype.hasOwnProperty.call(body, "slug")) {
    if (typeof body.slug !== "string" || !body.slug.trim()) {
      errors.push("Category slug must be a non-empty string");
    } else {
      const normalizedSlug = generateSlug(body.slug);
      if (!normalizedSlug) {
        errors.push("Category slug must contain alphanumeric characters");
      } else if (normalizedSlug.length > MAX_SLUG_LENGTH) {
        errors.push(
          `Category slug must not exceed ${MAX_SLUG_LENGTH} characters`,
        );
      } else {
        data.slug = normalizedSlug;
      }
    }
  }

  if (Object.prototype.hasOwnProperty.call(body, "description")) {
    if (body.description === null) {
      data.description = null;
    } else if (typeof body.description !== "string") {
      errors.push("Category description must be a string or null");
    } else {
      const trimmedDesc = body.description.trim();
      if (trimmedDesc.length > MAX_DESCRIPTION_LENGTH) {
        errors.push(
          `Category description must not exceed ${MAX_DESCRIPTION_LENGTH} characters`,
        );
      } else {
        data.description = trimmedDesc.length > 0 ? trimmedDesc : null;
      }
    }
  }

  if (Object.prototype.hasOwnProperty.call(body, "status")) {
    if (
      typeof body.status !== "string" ||
      !VALID_CATEGORY_STATUSES.includes(body.status)
    ) {
      errors.push("Category status must be either 'active' or 'inactive'");
    } else {
      data.status = body.status;
    }
  }

  if (errors.length === 0 && Object.keys(data).length === 0) {
    errors.push(
      "At least one field (name, slug, description, status) is required to update",
    );
  }

  return {
    isValid: errors.length === 0,
    errors,
    data,
  };
};

export const validateCategoryStatus = (body) => {
  if (!isPlainObject(body)) {
    return {
      isValid: false,
      errors: ["Request body must be a JSON object"],
    };
  }

  if (
    typeof body.status !== "string" ||
    !VALID_CATEGORY_STATUSES.includes(body.status)
  ) {
    return {
      isValid: false,
      errors: ["Category status must be either 'active' or 'inactive'"],
    };
  }

  return {
    isValid: true,
    errors: [],
    status: body.status,
  };
};

export const validateCategoryListQuery = (query = {}) => {
  const errors = [];
  const filters = {
    search: null,
    status: null,
    page: DEFAULT_PAGE,
    limit: DEFAULT_LIMIT,
  };

  if (query.search !== undefined && query.search !== "") {
    if (typeof query.search !== "string") {
      errors.push("Search query must be a string");
    } else {
      const trimmedSearch = query.search.trim();
      if (trimmedSearch.length > MAX_SEARCH_LENGTH) {
        errors.push(`Search query must not exceed ${MAX_SEARCH_LENGTH} characters`);
      } else if (trimmedSearch.length > 0) {
        filters.search = trimmedSearch;
      }
    }
  }

  if (query.status !== undefined && query.status !== "") {
    if (
      typeof query.status !== "string" ||
      !VALID_CATEGORY_STATUSES.includes(query.status)
    ) {
      errors.push("Status filter must be either 'active' or 'inactive'");
    } else {
      filters.status = query.status;
    }
  }

  if (query.page !== undefined && query.page !== "") {
    const parsedPage = parsePositiveInt(query.page);
    if (parsedPage === null) {
      errors.push("Page must be a positive integer");
    } else {
      filters.page = parsedPage;
    }
  }

  if (query.limit !== undefined && query.limit !== "") {
    const parsedLimit = parsePositiveInt(query.limit);
    if (parsedLimit === null || parsedLimit > MAX_LIMIT) {
      errors.push(`Limit must be an integer between 1 and ${MAX_LIMIT}`);
    } else {
      filters.limit = parsedLimit;
    }
  }

  return {
    isValid: errors.length === 0,
    errors,
    filters,
  };
};
