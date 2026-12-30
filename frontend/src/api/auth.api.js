import api from "./axios.js";

export const registerApi = (payload) =>
  api.post("/auth/register", payload).then((res) => res.data);

export const loginApi = (payload) =>
  api.post("/auth/login", payload).then((res) => res.data);

export const getMeApi = () =>
  api.get("/auth/me").then((res) => res.data);

export const updateProfileApi = (payload) =>
  api.put("/auth/profile", payload).then((res) => res.data);

export const changePasswordApi = (payload) =>
  api.patch("/auth/change-password", payload).then((res) => res.data);

export const logoutApi = () =>
  api.post("/auth/logout").then((res) => res.data);
