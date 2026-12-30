import api from "./axios.js";

export const getAdminCouponsApi = (params = {}) =>
  api.get("/admin/coupons", { params }).then((res) => res.data);

export const getAdminCouponByIdApi = (id) =>
  api.get(`/admin/coupons/${id}`).then((res) => res.data);

export const createAdminCouponApi = (payload) =>
  api.post("/admin/coupons", payload).then((res) => res.data);

export const updateAdminCouponApi = (id, payload) =>
  api.put(`/admin/coupons/${id}`, payload).then((res) => res.data);

export const updateAdminCouponStatusApi = (id, status) =>
  api.patch(`/admin/coupons/${id}/status`, { status }).then((res) => res.data);

export const deleteAdminCouponApi = (id) =>
  api.delete(`/admin/coupons/${id}`).then((res) => res.data);
