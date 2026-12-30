import { configureStore } from "@reduxjs/toolkit";
import authReducer, { forceLogout } from "../features/auth/authSlice.js";
import cartReducer, { resetCartState } from "../features/cart/cartSlice.js";
import toastReducer, { addToast } from "../features/ui/toastSlice.js";
import { registerAuthHandlers } from "../api/axios.js";

export const store = configureStore({
  reducer: {
    auth: authReducer,
    cart: cartReducer,
    toast: toastReducer,
  },
});

// Wire Axios 401/403 handlers without circular dependencies.
registerAuthHandlers({
  onUnauthorized: () => {
    const wasAuth = store.getState().auth.isAuthenticated;
    store.dispatch(forceLogout());
    store.dispatch(resetCartState());
    if (wasAuth) {
      store.dispatch(
        addToast({
          type: "error",
          message: "Your session expired. Please sign in again.",
        }),
      );
    }
  },
  onForbidden: (error) => {
    const msg =
      error?.response?.data?.message || "You do not have permission for that action.";
    store.dispatch(addToast({ type: "error", message: msg }));
  },
});

export default store;
