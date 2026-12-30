import api from "./axios.js";

export const getCategoriesApi = (params = {}) =>
  api.get("/categories", { params }).then((res) => res.data);

export const getCategoryByIdApi = (id) =>
  api.get(`/categories/${id}`).then((res) => res.data);

export const createCategoryApi = (payload) =>
  api.post("/categories", payload).then((res) => res.data);

export const updateCategoryApi = (id, payload) =>
  api.put(`/categories/${id}`, payload).then((res) => res.data);

export const updateCategoryStatusApi = (id, status) =>
  api.patch(`/categories/${id}/status`, { status }).then((res) => res.data);

export const deleteCategoryApi = (id) =>
  api.delete(`/categories/${id}`).then((res) => res.data);
