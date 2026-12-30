import api from "./axios.js";

export const getDashboardSummaryApi = (params = {}) =>
  api.get("/admin/dashboard/summary", { params }).then((res) => res.data);
