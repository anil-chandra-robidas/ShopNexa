import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import {
  getCartApi,
  addCartItemApi,
  updateCartItemApi,
  removeCartItemApi,
  clearCartApi,
} from "../../api/cart.api.js";
import { extractErrorMessage } from "../../utils/format.js";

export const fetchCart = createAsyncThunk(
  "cart/fetch",
  async (_, { rejectWithValue }) => {
    try {
      const res = await getCartApi();
      return res.data;
    } catch (error) {
      return rejectWithValue(extractErrorMessage(error, "Failed to load cart"));
    }
  },
);

export const addToCart = createAsyncThunk(
  "cart/addItem",
  async ({ product_id, quantity = 1 }, { rejectWithValue }) => {
    try {
      const res = await addCartItemApi({ product_id, quantity });
      return res.data;
    } catch (error) {
      return rejectWithValue(extractErrorMessage(error, "Failed to add item to cart"));
    }
  },
);

export const updateCartItemQty = createAsyncThunk(
  "cart/updateItem",
  async ({ itemId, quantity }, { rejectWithValue }) => {
    try {
      const res = await updateCartItemApi(itemId, { quantity });
      return res.data;
    } catch (error) {
      return rejectWithValue(extractErrorMessage(error, "Failed to update quantity"));
    }
  },
);

export const removeCartItem = createAsyncThunk(
  "cart/removeItem",
  async (itemId, { rejectWithValue }) => {
    try {
      const res = await removeCartItemApi(itemId);
      return res.data;
    } catch (error) {
      return rejectWithValue(extractErrorMessage(error, "Failed to remove item"));
    }
  },
);

export const clearCart = createAsyncThunk(
  "cart/clear",
  async (_, { rejectWithValue }) => {
    try {
      const res = await clearCartApi();
      return res.data;
    } catch (error) {
      return rejectWithValue(extractErrorMessage(error, "Failed to clear cart"));
    }
  },
);

const initialState = {
  id: null,
  status: "active",
  items: [],
  item_count: 0,
  subtotal: 0,
  couponCode: "",
  loading: false,
  updating: false,
  error: null,
};

const applyCartPayload = (state, cart) => {
  state.id = cart?.id ?? null;
  state.status = cart?.status ?? "active";
  state.items = Array.isArray(cart?.items) ? cart.items : [];
  state.item_count = Number(cart?.item_count ?? 0);
  state.subtotal = Number(cart?.subtotal ?? 0);
};

const cartSlice = createSlice({
  name: "cart",
  initialState,
  reducers: {
    setCouponCode(state, action) {
      state.couponCode = String(action.payload || "").trim().toUpperCase();
    },
    clearCouponCode(state) {
      state.couponCode = "";
    },
    resetCartState(state) {
      applyCartPayload(state, null);
      state.couponCode = "";
      state.error = null;
      state.loading = false;
      state.updating = false;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchCart.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchCart.fulfilled, (state, action) => {
        state.loading = false;
        applyCartPayload(state, action.payload);
      })
      .addCase(fetchCart.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      .addCase(addToCart.pending, (state) => {
        state.updating = true;
        state.error = null;
      })
      .addCase(addToCart.fulfilled, (state, action) => {
        state.updating = false;
        applyCartPayload(state, action.payload);
      })
      .addCase(addToCart.rejected, (state, action) => {
        state.updating = false;
        state.error = action.payload;
      })
      .addCase(updateCartItemQty.pending, (state) => {
        state.updating = true;
        state.error = null;
      })
      .addCase(updateCartItemQty.fulfilled, (state, action) => {
        state.updating = false;
        applyCartPayload(state, action.payload);
      })
      .addCase(updateCartItemQty.rejected, (state, action) => {
        state.updating = false;
        state.error = action.payload;
      })
      .addCase(removeCartItem.pending, (state) => {
        state.updating = true;
        state.error = null;
      })
      .addCase(removeCartItem.fulfilled, (state, action) => {
        state.updating = false;
        applyCartPayload(state, action.payload);
      })
      .addCase(removeCartItem.rejected, (state, action) => {
        state.updating = false;
        state.error = action.payload;
      })
      .addCase(clearCart.pending, (state) => {
        state.updating = true;
        state.error = null;
      })
      .addCase(clearCart.fulfilled, (state, action) => {
        state.updating = false;
        applyCartPayload(state, action.payload);
        state.couponCode = "";
      })
      .addCase(clearCart.rejected, (state, action) => {
        state.updating = false;
        state.error = action.payload;
      });
  },
});

export const { setCouponCode, clearCouponCode, resetCartState } = cartSlice.actions;
export default cartSlice.reducer;
