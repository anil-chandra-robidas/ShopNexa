import api from "./axios.js";

export const getCartApi = () =>
  api.get("/cart").then((res) => res.data);

export const addCartItemApi = ({ product_id, quantity }) =>
  api.post("/cart/items", { product_id, quantity }).then((res) => res.data);

export const updateCartItemApi = (itemId, { quantity }) =>
  api.put(`/cart/items/${itemId}`, { quantity }).then((res) => res.data);

export const removeCartItemApi = (itemId) =>
  api.delete(`/cart/items/${itemId}`).then((res) => res.data);

export const clearCartApi = () =>
  api.delete("/cart").then((res) => res.data);
