export const generateSlug = (input) => {
  if (typeof input !== "string") {
    return "";
  }

  return input
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/[\s_-]+/g, "-")
    .replace(/^-+|-+$/g, "");
};

export const escapeLikePattern = (value) =>
  value.replace(/[\\%_]/g, "\\$&");
