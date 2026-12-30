import api from "./axios.js";

export const checkoutApi = (payload, idempotencyKey) => {
  const headers = idempotencyKey ? { "Idempotency-Key": idempotencyKey } : {};
  return api.post("/checkout", payload, { headers }).then((res) => res.data);
};
