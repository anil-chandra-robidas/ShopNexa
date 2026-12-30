import api from "./axios.js";

export const getAdminShipmentsApi = (params = {}) =>
  api.get("/admin/shipments", { params }).then((res) => res.data);

export const getAdminShipmentByIdApi = (id) =>
  api.get(`/admin/shipments/${id}`).then((res) => res.data);

export const createAdminShipmentApi = (payload) =>
  api.post("/admin/shipments", payload).then((res) => res.data);

export const updateAdminShipmentApi = (id, payload) =>
  api.put(`/admin/shipments/${id}`, payload).then((res) => res.data);

export const updateAdminShipmentStatusApi = (id, payload) =>
  api.patch(`/admin/shipments/${id}/status`, payload).then((res) => res.data);
