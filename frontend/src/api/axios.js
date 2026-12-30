import axios from "axios";
import { getStoredToken } from "../utils/token.js";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "/api";

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    "Content-Type": "application/json",
  },
  timeout: 15000,
});

let unauthorizedHandler = null;
let forbiddenHandler = null;

export const registerAuthHandlers = ({ onUnauthorized, onForbidden } = {}) => {
  unauthorizedHandler = onUnauthorized || null;
  forbiddenHandler = onForbidden || null;
};

api.interceptors.request.use(
  (config) => {
    const token = getStoredToken();
    if (token) {
      config.headers = config.headers || {};
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error),
);

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error?.response?.status;
    const url = error?.config?.url || "";
    const isAuthCredentialEndpoint =
      url.includes("/auth/login") || url.includes("/auth/register");

    if (status === 401 && !isAuthCredentialEndpoint && typeof unauthorizedHandler === "function") {
      unauthorizedHandler(error);
    }
    if (status === 403 && !isAuthCredentialEndpoint && typeof forbiddenHandler === "function") {
      forbiddenHandler(error);
    }
    return Promise.reject(error);
  },
);

export default api;
