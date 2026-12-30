import api from "./axios.js";

export const getCustomerOrdersApi = (params = {}) =>
  api.get("/orders", { params }).then((res) => res.data);

export const getCustomerOrderByIdApi = (id) =>
  api.get(`/orders/${id}`).then((res) => res.data);

export const cancelCustomerOrderApi = (id) =>
  api.post(`/orders/${id}/cancel`).then((res) => res.data);

export const getAdminOrdersApi = (params = {}) =>
  api.get("/admin/orders", { params }).then((res) => res.data);

export const updateAdminOrderStatusApi = (id, payload) =>
  api.patch(`/admin/orders/${id}/status`, payload).then((res) => res.data);
